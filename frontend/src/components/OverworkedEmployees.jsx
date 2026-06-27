import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const RISK_STYLES = {
  High: {
    pill: "bg-rose-100 text-rose-700 border border-rose-200",
    bar: "from-rose-500 to-red-500",
  },
  Medium: {
    pill: "bg-amber-100 text-amber-700 border border-amber-200",
    bar: "from-amber-400 to-orange-400",
  },
  Low: {
    pill: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    bar: "from-emerald-500 to-green-500",
  },
};

const PERIOD_OPTIONS = [30, 60, 90, 120];

const SummaryCard = ({ label, value, sub, tone = "blue" }) => {
  const tones = {
    blue: "bg-blue-50 border-blue-100 text-blue-700",
    rose: "bg-rose-50 border-rose-100 text-rose-700",
    amber: "bg-amber-50 border-amber-100 text-amber-700",
    emerald: "bg-emerald-50 border-emerald-100 text-emerald-700",
  };

  return (
    <div className={`rounded-2xl border p-5 shadow-sm ${tones[tone] || tones.blue}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] opacity-70">
        {label}
      </p>
      <p className="mt-2 text-3xl font-extrabold">{value}</p>
      <p className="mt-1 text-sm opacity-75">{sub}</p>
    </div>
  );
};

const ScoreBar = ({ value, tone }) => (
  <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
    <div
      className={`h-full rounded-full bg-gradient-to-r ${tone}`}
      style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
    />
  </div>
);

const getModelConfidence = (employee) => {
  if (!employee?.model_probabilities) return null;
  const values = Object.values(employee.model_probabilities).map((value) =>
    Number(value),
  );
  if (values.length === 0) return null;
  return Math.round(Math.max(...values) * 100);
};

export default function OverworkedEmployees() {
  const [periodDays, setPeriodDays] = useState(90);
  const [riskFilter, setRiskFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [report, setReport] = useState(null);

  useEffect(() => {
    loadReport(periodDays);
  }, [periodDays]);

  const loadReport = async (days) => {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `${API}/api/attendance/overworked-risk?days=${days}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load overwork risk report");
      }

      setReport(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const data = report?.data || [];
  const departments = [
    "All",
    ...new Set(data.map((employee) => employee.department).filter(Boolean)),
  ];

  const filteredEmployees = data.filter((employee) => {
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      employee.name?.toLowerCase().includes(term) ||
      employee.employee_id?.toLowerCase().includes(term) ||
      employee.designation?.toLowerCase().includes(term);
    const matchesRisk =
      riskFilter === "All" || employee.risk_level === riskFilter;
    const matchesDepartment =
      departmentFilter === "All" || employee.department === departmentFilter;

    return matchesSearch && matchesRisk && matchesDepartment;
  });

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div
        className="rounded-[28px] p-6 lg:p-8 text-white overflow-hidden relative"
        style={{
          background:
            "linear-gradient(135deg, #0f766e 0%, #0f9f8f 45%, #34d399 100%)",
        }}
      >
        <div className="absolute -top-10 -right-8 w-48 h-48 rounded-full bg-white/10" />
        <div className="absolute -bottom-12 left-24 w-40 h-40 rounded-full bg-white/10" />
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-emerald-100 font-semibold">
              Workforce Insight
            </p>
            <h2 className="mt-2 text-3xl font-extrabold">
              Overworked Employee Prediction
            </h2>
            <p className="mt-2 max-w-3xl text-sm text-emerald-50/90">
              This score combines attendance pressure, recent leave behaviour,
              and a performance proxy from training completion and training
              attendance. The goal is to surface employees who may need a
              workload check-in before burnout becomes visible.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={periodDays}
              onChange={(e) => setPeriodDays(Number(e.target.value))}
              className="bg-white/95 text-gray-800 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none"
            >
              {PERIOD_OPTIONS.map((days) => (
                <option key={days} value={days}>
                  Last {days} days
                </option>
              ))}
            </select>
            <button
              onClick={() => loadReport(periodDays)}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-sm font-semibold transition-colors"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div
        className={`rounded-2xl border px-4 py-3 text-sm ${
          report?.model_availability?.available
            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
            : "bg-amber-50 border-amber-200 text-amber-700"
        }`}
      >
        <span className="font-semibold">Model availability:</span>{" "}
        {report?.model_availability?.available ? "Available" : "Unavailable"}{" "}
        <span className="opacity-80">
          ({report?.model_availability?.source || "heuristic-fallback"})
        </span>
        {report?.model_availability?.message ? ` - ${report.model_availability.message}` : ""}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <SummaryCard
          label="Employees"
          value={report?.summary?.total_employees ?? 0}
          sub="Active employees analysed"
          tone="blue"
        />
        <SummaryCard
          label="High Risk"
          value={report?.summary?.high_risk ?? 0}
          sub="Need immediate workload review"
          tone="rose"
        />
        <SummaryCard
          label="Medium Risk"
          value={report?.summary?.medium_risk ?? 0}
          sub="Worth monitoring closely"
          tone="amber"
        />
        <SummaryCard
          label="Average Score"
          value={report?.summary?.average_risk_score ?? 0}
          sub={`${report?.period?.start_date || "-"} to ${report?.period?.end_date || "-"}`}
          tone="emerald"
        />
      </div>

      <div className="bg-white rounded-[28px] border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-100 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-800">Risk Breakdown</h3>
            <p className="text-sm text-gray-500 mt-1">
              Search employees, narrow by department, or focus only on the
              highest-risk predictions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full lg:w-auto">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee, ID, or role"
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
            />
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
            >
              {departments.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
            >
              {["All", "High", "Medium", "Low"].map((level) => (
                <option key={level} value={level}>
                  {level} Risk
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="px-6 py-16 text-center text-gray-500">
            Loading overwork predictions...
          </div>
        ) : error ? (
          <div className="px-6 py-10">
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-700">
              {error}
            </div>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="px-6 py-16 text-center text-gray-500">
            No employees matched the current filters.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredEmployees.map((employee) => {
              const riskStyle =
                RISK_STYLES[employee.risk_level] || RISK_STYLES.Low;
              const modelConfidence = getModelConfidence(employee);
              return (
                <div key={employee.id} className="px-6 py-5">
                  <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                    <div className="min-w-0 xl:w-[24%]">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center font-bold">
                          {employee.name?.charAt(0)?.toUpperCase() || "E"}
                        </div>
                        <div className="min-w-0">
                          <p className="text-base font-bold text-gray-800 truncate">
                            {employee.name}
                          </p>
                          <p className="text-sm text-gray-500 truncate">
                            {employee.employee_id} | {employee.designation}
                          </p>
                          <p className="text-xs text-gray-400 mt-1">
                            {employee.department || "No department"} |{" "}
                            {employee.employment_status}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 xl:w-[52%]">
                      <div className="rounded-2xl bg-gray-50 border border-gray-100 p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500">
                            Total Risk
                          </span>
                          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${riskStyle.pill}`}>
                            {employee.risk_level}
                          </span>
                        </div>
                        <p className="text-2xl font-extrabold text-gray-800">
                          {employee.risk_score}
                        </p>
                        <div className="mt-3">
                          <ScoreBar value={employee.risk_score} tone={riskStyle.bar} />
                        </div>
                      </div>

                      <div className="rounded-2xl bg-blue-50 border border-blue-100 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700/70">
                          Attendance
                        </p>
                        <p className="mt-2 text-2xl font-extrabold text-blue-700">
                          {employee.attendance_score}
                        </p>
                        <p className="mt-2 text-xs text-blue-700/80">
                          {employee.attendance.present_days} present |{" "}
                          {employee.attendance.late_checkout_days} late check-outs
                        </p>
                      </div>

                      <div className="rounded-2xl bg-amber-50 border border-amber-100 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700/70">
                          Leave
                        </p>
                        <p className="mt-2 text-2xl font-extrabold text-amber-700">
                          {employee.leave_score}
                        </p>
                        <p className="mt-2 text-xs text-amber-700/80">
                          {employee.leave.balance_days} balance days left |{" "}
                          {employee.leave.approved_leave_days} approved days
                        </p>
                      </div>

                      <div className="rounded-2xl bg-violet-50 border border-violet-100 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-700/70">
                          Performance Proxy
                        </p>
                        <p className="mt-2 text-2xl font-extrabold text-violet-700">
                          {employee.performance_score}
                        </p>
                        <p className="mt-2 text-xs text-violet-700/80">
                          {employee.performance_proxy.hasData
                            ? `${employee.performance_proxy.completed_assignments}/${employee.performance_proxy.totalAssignments} training completions`
                            : "No training performance data"}
                        </p>
                      </div>
                    </div>

                    <div className="xl:w-[24%]">
                      <div className="rounded-2xl border border-gray-100 bg-white p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 mb-3">
                          Why Flagged
                        </p>
                        <div className="space-y-2">
                          {employee.reasons.map((reason) => (
                            <div
                              key={reason}
                              className="rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-600"
                            >
                              {reason}
                            </div>
                          ))}
                        </div>
                        <div className="mt-4 pt-4 border-t border-gray-100 text-xs text-gray-500 space-y-1">
                          {employee.prediction_source && (
                            <p>
                              Prediction source:{" "}
                              <span className="font-semibold text-gray-700">
                                {employee.prediction_source === "trained-model"
                                  ? "Trained Model"
                                  : "Heuristic Fallback"}
                              </span>
                            </p>
                          )}
                          {modelConfidence !== null && (
                            <p>
                              Model confidence:{" "}
                              <span className="font-semibold text-gray-700">
                                {modelConfidence}%
                              </span>
                            </p>
                          )}
                          <p>
                            Avg hours/day:{" "}
                            <span className="font-semibold text-gray-700">
                              {employee.attendance.avg_worked_hours || 0}
                            </span>
                          </p>
                          <p>
                            Presence ratio:{" "}
                            <span className="font-semibold text-gray-700">
                              {Math.round((employee.attendance.presence_ratio || 0) * 100)}%
                            </span>
                          </p>
                          <p>
                            Leave balance ratio:{" "}
                            <span className="font-semibold text-gray-700">
                              {Math.round((employee.leave.balance_ratio || 0) * 100)}%
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
