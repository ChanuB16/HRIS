import argparse
import json
import sys

import joblib
import pandas as pd


def main():
    parser = argparse.ArgumentParser(description="Predict overwork risk from JSON records")
    parser.add_argument("--model", required=True, help="Path to trained model artifact (.pkl)")
    args = parser.parse_args()

    payload = json.load(sys.stdin)
    records = payload.get("records", [])

    artifact = joblib.load(args.model)
    pipeline = artifact["pipeline"]
    meta = artifact["meta"]
    label_encoder = meta["label_encoder"]

    frame = pd.DataFrame(records)
    probabilities = pipeline.predict_proba(frame)
    predicted_indices = pipeline.predict(frame)
    predicted_labels = label_encoder.inverse_transform(predicted_indices)
    classes = [str(label) for label in label_encoder.classes_]

    results = []
    for i in range(len(records)):
        probs = {}
        max_probability = 0.0
        for class_index, class_label in enumerate(classes):
            value = float(probabilities[i][class_index])
            probs[class_label] = value
            if value > max_probability:
                max_probability = value

        results.append({
            "predicted_risk": str(predicted_labels[i]),
            "probabilities": probs,
            "confidence": max_probability
        })

    print(json.dumps({"results": results}))


if __name__ == "__main__":
    main()
