"""
Workforce Insight — Overworked Employee Prediction Model
=========================================================
Trains multiple classifiers, evaluates them, picks the best,
and saves the final model + preprocessor for production use.

Usage:
    python train_model.py --data workforce_dataset.xlsx
    python train_model.py --data workforce_dataset.xlsx --threshold 0.35
"""

import argparse
import os
import warnings
import joblib
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import seaborn as sns

from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.svm import SVC
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import LabelEncoder, StandardScaler, OrdinalEncoder
from sklearn.compose import ColumnTransformer
from sklearn.model_selection import (
    StratifiedKFold, cross_val_score, train_test_split, learning_curve
)
from sklearn.metrics import (
    classification_report, confusion_matrix, roc_auc_score,
    ConfusionMatrixDisplay, RocCurveDisplay
)
from sklearn.inspection import permutation_importance
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline as ImbPipeline
from xgboost import XGBClassifier

warnings.filterwarnings('ignore')

# ─── Config ───────────────────────────────────────────────────────────────────

SEED = 42
OUTPUT_DIR = "model_output"
os.makedirs(OUTPUT_DIR, exist_ok=True)

# Features to DROP (identifiers, leakage, or redundant)
DROP_COLS = [
    'Employee Id', 'Employee Name', 'Snapshot Date', 'Last Leave Date',
    'Leave Balance Total',          # constant = 21 for all
    'Total Risk Score',             # direct leakage (it IS the score)
    'Attendance Score',             # sub-score leakage
    'Leave Score',                  # sub-score leakage
    'Performance Proxy Score',      # sub-score leakage
    'Previous Period Score',        # derived from score
    'Score Delta',                  # derived from score
    'Period Days',                  # constant in dataset
    'Total Working Days',           # constant in dataset
]

TARGET = 'Risk Label'

CATEGORICAL_COLS = ['Department', 'Employment Type', 'Job Title', 'Role Level']

NUMERIC_COLS = [
    'Tenure Months', 'Team Size',
    'Days Present', 'Days Absent', 'Days Late Checkin', 'Days Late Checkout',
    'Avg Hours Per Day', 'Overtime Days', 'Presence Ratio',
    'Leave Balance Remaining', 'Leave Balance Ratio',
    'Leave Days Approved', 'Leave Days Rejected', 'Leave Days Pending',
    'Consecutive Days Without Leave',
    'Training Sessions Assigned', 'Training Sessions Attended',
    'Training Completions', 'Training Attendance Rate',
    'Training Completion Rate', 'Avg Training Score',
    'Has Training Data',
]

# ─── Helpers ──────────────────────────────────────────────────────────────────

def load_data(path: str) -> pd.DataFrame:
    df = pd.read_excel(path, header=1)
    print(f"\n✅ Loaded {len(df):,} rows × {len(df.columns)} columns")
    return df


def preprocess(df: pd.DataFrame):
    df = df.drop(columns=[c for c in DROP_COLS if c in df.columns], errors='ignore')

    # Encode boolean
    df['Has Training Data'] = df['Has Training Data'].astype(int)

    # Target encoding
    le = LabelEncoder()
    y = le.fit_transform(df[TARGET])          # Low=0, Medium=1, High=2
    X = df.drop(columns=[TARGET])

    print(f"   Classes  : {list(le.classes_)}")
    print(f"   Distribution: { {k: int(v) for k,v in zip(le.classes_, np.bincount(y))} }")
    print(f"   Features : {X.shape[1]}")
    return X, y, le


def build_preprocessor(X: pd.DataFrame):
    num_cols  = [c for c in NUMERIC_COLS  if c in X.columns]
    cat_cols  = [c for c in CATEGORICAL_COLS if c in X.columns]

    preprocessor = ColumnTransformer(transformers=[
        ('num', StandardScaler(), num_cols),
        ('cat', OrdinalEncoder(handle_unknown='use_encoded_value', unknown_value=-1), cat_cols),
    ], remainder='drop')
    return preprocessor, num_cols, cat_cols


def make_models(n_classes: int):
    xgb_objective = 'binary:logistic' if n_classes == 2 else 'multi:softprob'
    xgb_eval     = 'logloss'

    return {
        'Logistic Regression': LogisticRegression(
            max_iter=1000, class_weight='balanced', random_state=SEED),
        'Random Forest': RandomForestClassifier(
            n_estimators=200, class_weight='balanced', random_state=SEED),
        'Gradient Boosting': GradientBoostingClassifier(
            n_estimators=200, learning_rate=0.05, max_depth=4, random_state=SEED),
        'XGBoost': XGBClassifier(
            n_estimators=200, learning_rate=0.05, max_depth=4,
            objective=xgb_objective, eval_metric=xgb_eval,
            use_label_encoder=False, random_state=SEED, verbosity=0),
        'KNN': KNeighborsClassifier(n_neighbors=7),
        'SVM': SVC(probability=True, class_weight='balanced', random_state=SEED),
    }

# ─── Plots ────────────────────────────────────────────────────────────────────

PALETTE = {'Low': '#70AD47', 'Medium': '#ED7D31', 'High': '#C00000'}

def plot_class_distribution(y, le):
    counts = pd.Series(y).map(dict(enumerate(le.classes_))).value_counts()
    fig, ax = plt.subplots(figsize=(6, 4))
    bars = ax.bar(counts.index, counts.values,
                  color=[PALETTE.get(c, '#2E75B6') for c in counts.index], edgecolor='white')
    for bar, val in zip(bars, counts.values):
        ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 2,
                str(val), ha='center', fontweight='bold', fontsize=11)
    ax.set_title('Class Distribution', fontsize=13, fontweight='bold', pad=12)
    ax.set_ylabel('Count')
    ax.set_xlabel('Risk Label')
    ax.spines[['top', 'right']].set_visible(False)
    plt.tight_layout()
    plt.savefig(f"{OUTPUT_DIR}/01_class_distribution.png", dpi=150)
    plt.close()


def plot_cv_comparison(cv_results: dict):
    names  = list(cv_results.keys())
    means  = [cv_results[n]['mean'] for n in names]
    stds   = [cv_results[n]['std']  for n in names]
    colors = ['#2E75B6' if m < max(means) else '#1F3864' for m in means]

    fig, ax = plt.subplots(figsize=(9, 5))
    bars = ax.barh(names, means, xerr=stds, color=colors, edgecolor='white',
                   error_kw=dict(ecolor='gray', capsize=4))
    for bar, m in zip(bars, means):
        ax.text(m + 0.005, bar.get_y() + bar.get_height()/2,
                f'{m:.3f}', va='center', fontsize=9)
    ax.set_xlim(0, 1.08)
    ax.set_xlabel('CV Accuracy (mean ± std)')
    ax.set_title('Model Comparison — 5-Fold Cross-Validation', fontsize=13, fontweight='bold')
    ax.spines[['top', 'right']].set_visible(False)
    plt.tight_layout()
    plt.savefig(f"{OUTPUT_DIR}/02_cv_comparison.png", dpi=150)
    plt.close()


def plot_confusion_matrix(y_true, y_pred, le, model_name):
    cm = confusion_matrix(y_true, y_pred)
    disp = ConfusionMatrixDisplay(cm, display_labels=le.classes_)
    fig, ax = plt.subplots(figsize=(6, 5))
    disp.plot(ax=ax, colorbar=False, cmap='Blues')
    ax.set_title(f'Confusion Matrix — {model_name}', fontsize=12, fontweight='bold')
    plt.tight_layout()
    plt.savefig(f"{OUTPUT_DIR}/03_confusion_matrix.png", dpi=150)
    plt.close()


def plot_feature_importance(model_name, feature_names, importances):
    idx = np.argsort(importances)[-20:]  # top 20
    fig, ax = plt.subplots(figsize=(9, 6))
    bars = ax.barh(np.array(feature_names)[idx], importances[idx],
                   color='#2E75B6', edgecolor='white')
    ax.set_xlabel('Importance Score')
    ax.set_title(f'Top Feature Importances — {model_name}', fontsize=13, fontweight='bold')
    ax.spines[['top', 'right']].set_visible(False)
    plt.tight_layout()
    plt.savefig(f"{OUTPUT_DIR}/04_feature_importance.png", dpi=150)
    plt.close()


def plot_learning_curve(pipeline, X, y, model_name):
    train_sizes, train_scores, val_scores = learning_curve(
        pipeline, X, y, cv=5, scoring='accuracy',
        train_sizes=np.linspace(0.1, 1.0, 10), n_jobs=-1)

    fig, ax = plt.subplots(figsize=(8, 5))
    ax.plot(train_sizes, train_scores.mean(axis=1), 'o-', color='#2E75B6', label='Training')
    ax.fill_between(train_sizes,
                    train_scores.mean(1) - train_scores.std(1),
                    train_scores.mean(1) + train_scores.std(1), alpha=0.1, color='#2E75B6')
    ax.plot(train_sizes, val_scores.mean(axis=1), 'o-', color='#ED7D31', label='Validation')
    ax.fill_between(train_sizes,
                    val_scores.mean(1) - val_scores.std(1),
                    val_scores.mean(1) + val_scores.std(1), alpha=0.1, color='#ED7D31')
    ax.set_xlabel('Training Set Size')
    ax.set_ylabel('Accuracy')
    ax.set_title(f'Learning Curve — {model_name}', fontsize=13, fontweight='bold')
    ax.legend()
    ax.spines[['top', 'right']].set_visible(False)
    plt.tight_layout()
    plt.savefig(f"{OUTPUT_DIR}/05_learning_curve.png", dpi=150)
    plt.close()


def plot_correlation_heatmap(X):
    num_cols = X.select_dtypes(include='number').columns.tolist()
    corr = X[num_cols].corr()
    mask = np.triu(np.ones_like(corr, dtype=bool))
    fig, ax = plt.subplots(figsize=(14, 11))
    sns.heatmap(corr, mask=mask, cmap='RdYlGn', center=0,
                annot=True, fmt='.1f', annot_kws={'size': 6},
                linewidths=0.3, ax=ax, square=True)
    ax.set_title('Feature Correlation Heatmap', fontsize=13, fontweight='bold', pad=12)
    plt.tight_layout()
    plt.savefig(f"{OUTPUT_DIR}/06_correlation_heatmap.png", dpi=150)
    plt.close()

# ─── Main ─────────────────────────────────────────────────────────────────────

def main(data_path: str, threshold: float = 0.5):
    print("\n" + "="*60)
    print("  WORKFORCE OVERWORK PREDICTION — MODEL TRAINING")
    print("="*60)

    # 1. Load & preprocess
    df = load_data(data_path)
    X, y, le = preprocess(df)
    preprocessor, num_cols, cat_cols = build_preprocessor(X)
    feature_names = num_cols + cat_cols
    n_classes = len(le.classes_)

    plot_class_distribution(y, le)
    plot_correlation_heatmap(X)

    # 2. Train / test split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=SEED)
    print(f"\n📊 Split: {len(X_train)} train | {len(X_test)} test")

    # 3. Cross-validation across all models
    print("\n🔁 Cross-Validating models (5-fold)...")
    models = make_models(n_classes)
    cv_results = {}
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)

    for name, clf in models.items():
        pipe = ImbPipeline([
            ('preprocessor', preprocessor),
            ('smote', SMOTE(random_state=SEED, k_neighbors=min(5, min(np.bincount(y_train)) - 1))),
            ('classifier', clf),
        ])
        scores = cross_val_score(pipe, X_train, y_train, cv=skf,
                                 scoring='accuracy', n_jobs=-1)
        cv_results[name] = {'mean': scores.mean(), 'std': scores.std(), 'scores': scores}
        print(f"   {name:<25} Acc: {scores.mean():.3f} ± {scores.std():.3f}")

    plot_cv_comparison(cv_results)

    # 4. Pick best model
    best_name = max(cv_results, key=lambda n: cv_results[n]['mean'])
    print(f"\n🏆 Best model: {best_name}  (CV Acc: {cv_results[best_name]['mean']:.3f})")

    # 5. Train best model on full training set
    best_clf = models[best_name]
    best_pipeline = ImbPipeline([
        ('preprocessor', preprocessor),
        ('smote', SMOTE(random_state=SEED, k_neighbors=min(5, min(np.bincount(y_train)) - 1))),
        ('classifier', best_clf),
    ])
    best_pipeline.fit(X_train, y_train)

    # 6. Evaluate on test set
    y_pred = best_pipeline.predict(X_test)
    y_prob = best_pipeline.predict_proba(X_test)

    print(f"\n📋 Test Set Evaluation — {best_name}")
    print("-" * 50)
    print(classification_report(y_test, y_pred, target_names=le.classes_))

    if n_classes == 2:
        auc = roc_auc_score(y_test, y_prob[:, 1])
    else:
        auc = roc_auc_score(y_test, y_prob, multi_class='ovr', average='weighted')
    print(f"   ROC-AUC (weighted): {auc:.4f}")

    plot_confusion_matrix(y_test, y_pred, le, best_name)
    plot_learning_curve(best_pipeline, X_train, y_train, best_name)

    # 7. Feature importance
    try:
        inner_clf = best_pipeline.named_steps['classifier']
        if hasattr(inner_clf, 'feature_importances_'):
            importances = inner_clf.feature_importances_
        else:
            # Permutation importance fallback
            X_test_t = best_pipeline.named_steps['preprocessor'].transform(X_test)
            r = permutation_importance(inner_clf, X_test_t, y_test, n_repeats=10, random_state=SEED)
            importances = r.importances_mean
        plot_feature_importance(best_name, feature_names, importances)
    except Exception as e:
        print(f"   ⚠ Feature importance skipped: {e}")

    # 8. Save artifacts
    model_path = f"{OUTPUT_DIR}/overwork_model.pkl"
    meta = {
        'model_name': best_name,
        'label_encoder': le,
        'feature_names': feature_names,
        'num_cols': num_cols,
        'cat_cols': cat_cols,
        'cv_results': cv_results,
        'test_accuracy': (y_pred == y_test).mean(),
        'roc_auc': auc,
        'threshold': threshold,
    }
    joblib.dump({'pipeline': best_pipeline, 'meta': meta}, model_path)
    print(f"\n💾 Model saved → {model_path}")

    # 9. Print summary table
    print("\n" + "="*60)
    print("  FINAL SUMMARY")
    print("="*60)
    print(f"  {'Model':<25} {'CV Acc':>8}  {'Std':>6}")
    print(f"  {'-'*42}")
    for name, res in sorted(cv_results.items(), key=lambda x: -x[1]['mean']):
        marker = " ← BEST" if name == best_name else ""
        print(f"  {name:<25} {res['mean']:>8.3f}  {res['std']:>6.3f}{marker}")
    print(f"\n  Test Accuracy : {(y_pred == y_test).mean():.4f}")
    print(f"  Test ROC-AUC  : {auc:.4f}")
    print(f"\n  Charts saved to: {OUTPUT_DIR}/")
    print("="*60)

    return best_pipeline, meta


# ─── Predict helper ───────────────────────────────────────────────────────────

def predict_employees(model_path: str, new_data_path: str):
    """Load saved model and predict on new data."""
    artifact = joblib.load(model_path)
    pipeline = artifact['pipeline']
    meta     = artifact['meta']
    le       = meta['label_encoder']

    df = pd.read_excel(new_data_path, header=1)
    df['Has Training Data'] = df['Has Training Data'].astype(int)

    # Drop target if present
    X = df.drop(columns=[c for c in DROP_COLS + [TARGET] if c in df.columns], errors='ignore')

    probs = pipeline.predict_proba(X)
    preds = pipeline.predict(X)

    results = df[['Employee Id', 'Employee Name', 'Department']].copy() if 'Employee Id' in df.columns else pd.DataFrame()
    results['Predicted Risk'] = le.inverse_transform(preds)
    for i, cls in enumerate(le.classes_):
        results[f'P({cls})'] = (probs[:, i] * 100).round(1)

    results = results.sort_values('Predicted Risk', ascending=False)
    print(results.head(20).to_string(index=False))
    results.to_csv(f"{OUTPUT_DIR}/predictions.csv", index=False)
    print(f"\nPredictions saved -> {OUTPUT_DIR}/predictions.csv")
    return results


# ─── Entry point ──────────────────────────────────────────────────────────────

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Train overworked employee prediction model')
    parser.add_argument('--data',      default='workforce_dataset.xlsx', help='Path to Excel dataset')
    parser.add_argument('--threshold', type=float, default=0.5,          help='Classification threshold')
    parser.add_argument('--predict',   default=None,                      help='Path to new data for prediction')
    args = parser.parse_args()

    if args.predict:
        predict_employees(f"{OUTPUT_DIR}/overwork_model.pkl", args.predict)
    else:
        main(args.data, args.threshold)
