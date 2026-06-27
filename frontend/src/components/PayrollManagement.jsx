import { useState, useEffect, useCallback, useRef, forwardRef } from "react";
import { toast } from "react-toastify";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// ── Constants ────────────────────────────────────────────────────────────────
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const STATUS_CFG = {
  Draft: {
    bg: "bg-gray-100",
    text: "text-gray-600",
    dot: "bg-gray-400",
    border: "border-gray-200",
  },
  Processed: {
    bg: "bg-amber-100",
    text: "text-amber-700",
    dot: "bg-amber-500",
    border: "border-amber-200",
  },
  Paid: {
    bg: "bg-green-100",
    text: "text-green-700",
    dot: "bg-green-500",
    border: "border-green-200",
  },
};

const API = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/payroll`;
const token = () => localStorage.getItem("token");
const headers = () => ({
  Authorization: `Bearer ${token()}`,
  "Content-Type": "application/json",
});
const fmt = (n) =>
  parseFloat(n || 0).toLocaleString("en-LK", { minimumFractionDigits: 2 });
const now = new Date();

// ── Generic field input ──────────────────────────────────────────────────────
const Field = ({ label, children }) => (
  <div>
    <label className="block text-xs font-semibold text-gray-500 mb-1">
      {label}
    </label>
    {children}
  </div>
);

const Input = forwardRef(
  ({ value, onChange, type = "number", className = "", ...rest }, ref) => (
    <input
      ref={ref}
      type={type}
      value={value}
      onChange={onChange}
      {...rest}
      className={`w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all ${className}`}
    />
  ),
);

// ── Salary Slip PDF ──────────────────────────────────────────────────────────
function generateSlipPDF(rec) {
  const doc = new jsPDF();
  const pageW = doc.internal.pageSize.width;

  // Header
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageW, 42, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text("SALARY SLIP", pageW / 2, 17, { align: "center" });
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `${MONTHS[rec.pay_period_month - 1]} ${rec.pay_period_year}`,
    pageW / 2,
    27,
    { align: "center" },
  );
  doc.setFontSize(8);
  doc.text(`Status: ${rec.status}`, pageW / 2, 35, { align: "center" });

  // Employee card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 50, pageW - 28, 30, 3, 3, "FD");
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text(rec.employee_name || "", 20, 62);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  const detail = [rec.emp_code, rec.designation, rec.department]
    .filter(Boolean)
    .join("  ·  ");
  doc.text(detail, 20, 71);
  doc.setFontSize(8);
  if (rec.email) doc.text(rec.email, 20, 78);

  // Earnings
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Earnings", 14, 94);

  autoTable(doc, {
    head: [["Component", "Amount (LKR)"]],
    body: [
      ["Basic Salary", fmt(rec.basic_salary)],
      ["Housing Allowance", fmt(rec.housing_allowance)],
      ["Transport Allowance", fmt(rec.transport_allowance)],
      ["Medical Allowance", fmt(rec.medical_allowance)],
      ["Other Allowances", fmt(rec.other_allowances)],
      ["GROSS SALARY", fmt(rec.gross_salary)],
    ],
    startY: 97,
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: "bold" },
    columnStyles: { 1: { halign: "right" } },
    didParseCell(d) {
      if (d.section === "body" && d.row.index === 5) {
        d.cell.styles.fontStyle = "bold";
        d.cell.styles.fillColor = [239, 246, 255];
      }
    },
    alternateRowStyles: { fillColor: [249, 250, 251] },
    margin: { left: 14, right: 14 },
  });

  // Deductions
  const afterEarnings = doc.lastAutoTable.finalY + 8;
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Deductions", 14, afterEarnings);

  // Calculate actual income tax amount from percentage
  const grossSalary =
    rec.basic_salary +
    (rec.housing_allowance || 0) +
    (rec.transport_allowance || 0) +
    (rec.medical_allowance || 0) +
    (rec.other_allowances || 0);
  const incomeTaxAmount = (grossSalary * rec.income_tax) / 100;

  autoTable(doc, {
    head: [["Component", "Amount (LKR)"]],
    body: [
      ["EPF (Employee 8%)", fmt(rec.epf_employee)],
      [`Income Tax (${rec.income_tax}%)`, fmt(incomeTaxAmount)],
      ["Other Deductions", fmt(rec.other_deductions)],
      ["TOTAL DEDUCTIONS", fmt(rec.total_deductions)],
    ],
    startY: afterEarnings + 3,
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [239, 68, 68], textColor: 255, fontStyle: "bold" },
    columnStyles: { 1: { halign: "right" } },
    didParseCell(d) {
      if (d.section === "body" && d.row.index === 3) {
        d.cell.styles.fontStyle = "bold";
        d.cell.styles.fillColor = [254, 242, 242];
      }
    },
    alternateRowStyles: { fillColor: [249, 250, 251] },
    margin: { left: 14, right: 14 },
  });

  // Net salary box
  const afterDed = doc.lastAutoTable.finalY + 10;
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(14, afterDed, pageW - 28, 22, 3, 3, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("NET SALARY", 20, afterDed + 10);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(`LKR ${fmt(rec.net_salary)}`, pageW - 20, afterDed + 13, {
    align: "right",
  });

  // EPF / ETF employer contributions note
  const noteY = afterDed + 38;
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.setFont("helvetica", "italic");
  doc.text(
    `Employer Contributions — EPF (12%): LKR ${fmt(rec.epf_employer)}   ETF (3%): LKR ${fmt(rec.etf)}`,
    pageW / 2,
    noteY,
    { align: "center" },
  );

  // Attendance
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Working Days: ${rec.working_days || 0}   Present Days: ${rec.present_days || 0}`,
    pageW / 2,
    noteY + 8,
    { align: "center" },
  );

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Generated: ${new Date().toLocaleString("en-US")}   ·   Page ${i} of ${pageCount}`,
      pageW / 2,
      doc.internal.pageSize.height - 8,
      { align: "center" },
    );
  }

  doc.save(
    `Salary_Slip_${rec.emp_code}_${MONTHS_SHORT[rec.pay_period_month - 1]}${rec.pay_period_year}.pdf`,
  );
}

// ── Edit Payroll Modal ────────────────────────────────────────────────────────
function EditPayrollModal({ record, onClose, onSaved }) {
  const employeeRole = record.position || record.designation || "-";
  const employmentStatus = record.employment_status || record.employee_status || "-";
  const isIntern = employmentStatus.toLowerCase() === "internship";
  const [form, setForm] = useState({
    basic_salary: record.basic_salary || 0,
    housing_allowance: record.housing_allowance || 0,
    transport_allowance: record.transport_allowance || 0,
    medical_allowance: record.medical_allowance || 0,
    other_allowances: record.other_allowances || 0,
    epf_employee_pct:
      record.epf_employee > 0 && record.basic_salary > 0
        ? ((record.epf_employee / record.basic_salary) * 100).toFixed(2)
        : 8,
    epf_employer_pct:
      record.epf_employer > 0 && record.basic_salary > 0
        ? ((record.epf_employer / record.basic_salary) * 100).toFixed(2)
        : 12,
    etf_pct:
      record.etf > 0 && record.basic_salary > 0
        ? ((record.etf / record.basic_salary) * 100).toFixed(2)
        : 3,
    income_tax: record.income_tax || 0,
    other_deductions: record.other_deductions || 0,
    working_days: record.working_days || 0,
    present_days: record.present_days || 0,
    status: record.status || "Draft",
    payment_date: record.payment_date ? record.payment_date.split("T")[0] : "",
    notes: record.notes || "",
  });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const n = (v) => parseFloat(v) || 0;
  const gross =
    n(form.basic_salary) +
    n(form.housing_allowance) +
    n(form.transport_allowance) +
    n(form.medical_allowance) +
    n(form.other_allowances);

  const FIXED_EPF_EMPLOYEE = isIntern ? 0 : 8;
  const FIXED_EPF_EMPLOYER = isIntern ? 0 : 12;
  const FIXED_ETF = isIntern ? 0 : 3;

  // Income tax calculated as percentage of gross
  const epf_emp = (n(form.basic_salary) * FIXED_EPF_EMPLOYEE) / 100;
  const income_tax_amount = (gross * n(form.income_tax)) / 100;
  const total_ded = epf_emp + income_tax_amount + n(form.other_deductions);
  const net = gross - total_ded;

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/${record.id}`, {
        method: "PUT",
        headers: headers(),
        body: JSON.stringify({
          ...form,
          employment_status: employmentStatus,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Payroll record updated");
        onSaved();
        onClose();
      } else toast.error(data.message);
    } catch {
      toast.error("Failed to update");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.45)" }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-bold text-gray-800">
              Edit Payroll Record
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {record.employee_name} · {MONTHS[record.pay_period_month - 1]}{" "}
              {record.pay_period_year}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-all"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Field label="Employee">
              <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-gray-50">
                {record.employee_name}
              </div>
            </Field>
            <Field label="Position">
              <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-gray-50">
                {employeeRole}
              </div>
            </Field>
            <Field label="Employment Status">
              <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-gray-50">
                {employmentStatus}
              </div>
            </Field>
            <Field label="Payroll Rule">
              <div
                className={`w-full border rounded-xl px-3 py-2 text-sm ${
                  isIntern
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-gray-200 bg-gray-50 text-gray-700"
                }`}
              >
                {isIntern
                  ? "Intern: EPF/ETF fixed at 0%"
                  : "Standard: EPF/ETF applied"}
              </div>
            </Field>
          </div>

          {/* Earnings */}
          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
              Earnings
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Basic Salary (LKR)">
                <Input
                  value={form.basic_salary}
                  onChange={set("basic_salary")}
                />
              </Field>
              <Field label="Housing Allowance (LKR)">
                <Input
                  value={form.housing_allowance}
                  onChange={set("housing_allowance")}
                />
              </Field>
              <Field label="Transport Allowance (LKR)">
                <Input
                  value={form.transport_allowance}
                  onChange={set("transport_allowance")}
                />
              </Field>
              <Field label="Medical Allowance (LKR)">
                <Input
                  value={form.medical_allowance}
                  onChange={set("medical_allowance")}
                />
              </Field>
              <Field label="Other Allowances (LKR)">
                <Input
                  value={form.other_allowances}
                  onChange={set("other_allowances")}
                />
              </Field>
            </div>
          </div>

          {/* EPF / ETF */}
          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
              EPF / ETF Rates
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <Field label="EPF Employee %">
                <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-600 bg-gray-50 cursor-not-allowed">
                  {FIXED_EPF_EMPLOYEE}%
                </div>
              </Field>
              <Field label="EPF Employer %">
                <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-600 bg-gray-50 cursor-not-allowed">
                  {FIXED_EPF_EMPLOYER}%
                </div>
              </Field>
              <Field label="ETF %">
                <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-600 bg-gray-50 cursor-not-allowed">
                  {FIXED_ETF}%
                </div>
              </Field>
            </div>
            {isIntern && (
              <p className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                This employee is marked as an intern, so EPF and ETF remain 0.
              </p>
            )}
          </div>

          {/* Other deductions */}
          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
              Deductions
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Income Tax (%)">
                <Input value={form.income_tax} onChange={set("income_tax")} />
              </Field>
              <Field label="Other Deductions (LKR)">
                <Input
                  value={form.other_deductions}
                  onChange={set("other_deductions")}
                />
              </Field>
            </div>
          </div>

          {/* Attendance & Status */}
          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
              Attendance & Status
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Working Days">
                <Input
                  value={form.working_days}
                  onChange={set("working_days")}
                />
              </Field>
              <Field label="Present Days">
                <Input
                  value={form.present_days}
                  onChange={set("present_days")}
                />
              </Field>
              <Field label="Status">
                <select
                  value={form.status}
                  onChange={set("status")}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                >
                  <option>Draft</option>
                  <option>Processed</option>
                  <option>Paid</option>
                </select>
              </Field>
              <Field label="Payment Date">
                <div className="relative">
                  <Input
                    type="date"
                    value={form.payment_date}
                    onChange={set("payment_date")}
                    className="pr-10"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                  </span>
                </div>
              </Field>
            </div>
          </div>

          <Field label="Notes">
            <textarea
              value={form.notes}
              onChange={set("notes")}
              rows={2}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all resize-none"
            />
          </Field>

          {/* Live summary */}
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="text-xs text-gray-500">Gross</p>
              <p className="text-sm font-bold text-blue-700">
                LKR {fmt(gross)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Deductions</p>
              <p className="text-sm font-bold text-red-600">
                LKR {fmt(total_ded)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Net</p>
              <p className="text-sm font-bold text-green-700">LKR {fmt(net)}</p>
            </div>
          </div>
        </div>

        {/* footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-all flex items-center gap-2"
          >
            {saving && (
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Edit Salary Structure Modal ──────────────────────────────────────────────
function EditStructureModal({ structure, employees, onClose, onSaved }) {
  const effectiveFromInputRef = useRef(null);
  const [form, setForm] = useState(
    structure
      ? {
          employee_id: structure.employee_id,
          basic_salary: structure.basic_salary || 0,
          housing_allowance: structure.housing_allowance || 0,
          transport_allowance: structure.transport_allowance || 0,
          medical_allowance: structure.medical_allowance || 0,
          other_allowances: structure.other_allowances || 0,
          income_tax: structure.income_tax || 0,
          other_deductions: structure.other_deductions || 0,
          effective_from: structure.effective_from
            ? structure.effective_from.split("T")[0]
            : now.toISOString().split("T")[0],
        }
      : {
          employee_id: "",
          basic_salary: 0,
          housing_allowance: 0,
          transport_allowance: 0,
          medical_allowance: 0,
          other_allowances: 0,
          income_tax: 0,
          other_deductions: 0,
          effective_from: now.toISOString().split("T")[0],
        },
  );
  const [saving, setSaving] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [designationFilter, setDesignationFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const departmentOptions = Array.from(
    new Set(employees.map((e) => e.department).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  const designationOptions = Array.from(
    new Set(employees.map((e) => e.designation || e.position).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  const statusOptions = Array.from(
    new Set(employees.map((e) => e.status).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  // Filter employees based on search and filter selections
  const filteredEmployees = employees.filter((e) => {
    const search = employeeSearch.toLowerCase();
    const matchesSearch =
      e.name.toLowerCase().includes(search) ||
      e.employee_id.toLowerCase().includes(search) ||
      (e.department && e.department.toLowerCase().includes(search)) ||
      ((e.designation || e.position) &&
        (e.designation || e.position).toLowerCase().includes(search)) ||
      (e.email && e.email.toLowerCase().includes(search));
    const matchesDepartment =
      departmentFilter === "all" || e.department === departmentFilter;
    const matchesDesignation =
      designationFilter === "all" ||
      (e.designation || e.position) === designationFilter;
    const matchesStatus = statusFilter === "all" || e.status === statusFilter;

    return (
      matchesSearch &&
      matchesDepartment &&
      matchesDesignation &&
      matchesStatus
    );
  });

  const selectedEmployee = employees.find((e) => e.id == form.employee_id);
  const selectedEmployeeRole =
    selectedEmployee?.position || selectedEmployee?.designation || "-";
  const selectedEmploymentStatus = selectedEmployee?.status || "-";
  const isIntern = selectedEmploymentStatus.toLowerCase() === "internship";
  const activeFilterCount = [
    departmentFilter,
    designationFilter,
    statusFilter,
  ].filter((value) => value !== "all").length;

  const clearEmployeeFilters = () => {
    setEmployeeSearch("");
    setDepartmentFilter("all");
    setDesignationFilter("all");
    setStatusFilter("all");
  };

  const n = (v) => parseFloat(v) || 0;
  const gross =
    n(form.basic_salary) +
    n(form.housing_allowance) +
    n(form.transport_allowance) +
    n(form.medical_allowance) +
    n(form.other_allowances);
  const epfEmployeeRate = isIntern ? 0 : 8;
  const epfEmployerRate = isIntern ? 0 : 12;
  const etfRate = isIntern ? 0 : 3;

  const handleSave = async () => {
    if (!form.employee_id) {
      toast.error("Please select an employee");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API}/salary-structure`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Salary structure saved");
        onSaved();
        onClose();
      } else toast.error(data.message);
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showEmployeeDropdown && !e.target.closest(".employee-dropdown-container")) {
        setShowEmployeeDropdown(false);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showEmployeeDropdown]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.45)" }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-bold text-gray-800">
            {structure ? "Edit Salary Structure" : "New Salary Structure"}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-all"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">
          {/* Employee select with search */}
          <Field label="Employee">
            {structure ? (
              <div className="px-3 py-2 text-sm font-semibold text-gray-700 bg-gray-50 rounded-xl border border-gray-200">
                {structure.employee_name} ({structure.emp_code})
              </div>
            ) : (
              <div className="relative employee-dropdown-container">
                <div
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-white outline-none focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 transition-all cursor-pointer flex items-center gap-2"
                  onClick={() => setShowEmployeeDropdown(!showEmployeeDropdown)}
                >
                  {selectedEmployee ? (
                    <div className="flex items-center gap-2 flex-1">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-xs font-bold">
                        {selectedEmployee.name?.charAt(0)?.toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">
                          {selectedEmployee.name}
                        </p>
                        <p className="text-xs text-gray-400">
                          {selectedEmployee.employee_id}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {selectedEmployee.position ||
                            selectedEmployee.designation ||
                            "No position"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <span className="text-gray-400">Select employee…</span>
                  )}
                  <svg
                    className={`w-4 h-4 text-gray-400 transition-transform ${
                      showEmployeeDropdown ? "rotate-180" : ""
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 14l-7 7m0 0l-7-7m7 7V3"
                    />
                  </svg>
                </div>

                {showEmployeeDropdown && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden">
                    {/* Search input */}
                    <div className="sticky top-0 p-3 border-b border-gray-200 bg-white space-y-3">
                      <input
                        type="text"
                        placeholder="Search by name, ID, or department…"
                        value={employeeSearch}
                        onChange={(e) => setEmployeeSearch(e.target.value)}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-gray-50 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                        autoFocus
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={departmentFilter}
                          onChange={(e) => setDepartmentFilter(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-gray-50 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                        >
                          <option value="all">All departments</option>
                          {departmentOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>

                        <select
                          value={designationFilter}
                          onChange={(e) => setDesignationFilter(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-gray-50 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                        >
                          <option value="all">All designations</option>
                          {designationOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>

                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-gray-50 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                        >
                          <option value="all">All statuses</option>
                          {statusOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-500">
                          {filteredEmployees.length} employee
                          {filteredEmployees.length !== 1 ? "s" : ""} found
                          {activeFilterCount > 0
                            ? ` with ${activeFilterCount} filter${
                                activeFilterCount !== 1 ? "s" : ""
                              } applied`
                            : ""}
                        </span>
                        {(employeeSearch || activeFilterCount > 0) && (
                          <button
                            type="button"
                            onClick={clearEmployeeFilters}
                            className="text-blue-600 font-semibold hover:text-blue-700 transition-colors"
                          >
                            Clear filters
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Dropdown options */}
                    <div className="max-h-60 overflow-y-auto">
                      {filteredEmployees.length === 0 ? (
                        <div className="px-4 py-8 text-center text-sm text-gray-400">
                          No employees found
                        </div>
                      ) : (
                        filteredEmployees.map((e) => (
                          <button
                            key={e.id}
                            onClick={() => {
                              setForm((p) => ({ ...p, employee_id: e.id }));
                              setShowEmployeeDropdown(false);
                              setEmployeeSearch("");
                            }}
                            className={`w-full px-4 py-3 text-left flex items-center gap-3 hover:bg-blue-50 transition-colors border-b border-gray-100 last:border-b-0 ${
                              form.employee_id == e.id ? "bg-blue-50" : ""
                            }`}
                          >
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                              {e.name?.charAt(0)?.toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-gray-800">
                                {e.name}
                              </p>
                              <p className="text-xs text-gray-400">
                                {e.employee_id} • {e.department || "—"}
                              </p>
                            </div>
                            {form.employee_id == e.id && (
                              <svg
                                className="w-4 h-4 text-blue-600 flex-shrink-0"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </Field>

          {selectedEmployee && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <Field label="Position">
                <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-gray-50">
                  {selectedEmployeeRole}
                </div>
              </Field>
              <Field label="Department">
                <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-gray-50">
                  {selectedEmployee.department || "-"}
                </div>
              </Field>
              <Field label="Employment Status">
                <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-gray-50">
                  {selectedEmploymentStatus}
                </div>
              </Field>
              <Field label="Payroll Rule">
                <div
                  className={`w-full border rounded-xl px-3 py-2 text-sm ${
                    isIntern
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : "border-gray-200 bg-gray-50 text-gray-700"
                  }`}
                >
                  {isIntern
                    ? "Intern: EPF/ETF fixed at 0%"
                    : "Standard: EPF/ETF applied"}
                </div>
              </Field>
            </div>
          )}

          {/* Earnings */}
          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
              Salary Components
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Basic Salary (LKR)">
                <Input
                  value={form.basic_salary}
                  onChange={set("basic_salary")}
                />
              </Field>
              <Field label="Housing Allowance (LKR)">
                <Input
                  value={form.housing_allowance}
                  onChange={set("housing_allowance")}
                />
              </Field>
              <Field label="Transport Allowance (LKR)">
                <Input
                  value={form.transport_allowance}
                  onChange={set("transport_allowance")}
                />
              </Field>
              <Field label="Medical Allowance (LKR)">
                <Input
                  value={form.medical_allowance}
                  onChange={set("medical_allowance")}
                />
              </Field>
              <Field label="Other Allowances (LKR)">
                <Input
                  value={form.other_allowances}
                  onChange={set("other_allowances")}
                />
              </Field>
              <Field label="Effective From">
                <div className="relative">
                  <Input
                    ref={effectiveFromInputRef}
                    type="date"
                    value={form.effective_from}
                    onChange={set("effective_from")}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label="Open effective from date picker"
                    onClick={() => {
                      const input = effectiveFromInputRef.current;
                      if (!input) return;
                      if (typeof input.showPicker === "function") {
                        input.showPicker();
                        return;
                      }
                      input.focus();
                    }}
                    className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-blue-500 transition-colors"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                  </button>
                </div>
              </Field>
            </div>
          </div>

          {/* Statutory */}
          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
              EPF / ETF / Tax
            </h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Field label="EPF Employee % (Fixed)">
                <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-600 bg-gray-50 cursor-not-allowed">
                  {epfEmployeeRate}%
                </div>
              </Field>
              <Field label="EPF Employer % (Fixed)">
                <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-600 bg-gray-50 cursor-not-allowed">
                  {epfEmployerRate}%
                </div>
              </Field>
              <Field label="ETF % (Fixed)">
                <div className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-600 bg-gray-50 cursor-not-allowed">
                  {etfRate}%
                </div>
              </Field>
              <Field label="Income Tax (%)">
                <Input value={form.income_tax} onChange={set("income_tax")} />
              </Field>
              <Field label="Other Deductions (LKR)">
                <Input
                  value={form.other_deductions}
                  onChange={set("other_deductions")}
                />
              </Field>
            </div>
            {isIntern && (
              <p className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Intern employees do not contribute to EPF or ETF. Those values
                will be saved as 0 for this salary structure.
              </p>
            )}
          </div>

          {/* Summary */}
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-500 mb-0.5">
              Expected Gross Salary
            </p>
            <p className="text-xl font-bold text-blue-700">LKR {fmt(gross)}</p>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-all flex items-center gap-2"
          >
            {saving && (
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            Save Structure
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Generate Payroll Modal ────────────────────────────────────────────────────
function GenerateModal({ month, year, onClose, onGenerated }) {
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await fetch(`${API}/generate`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ month, year }),
      });
      const data = await res.json();
      if (data.success) {
        const { generated, skipped, errors } = data.data;
        toast.success(
          `Generated ${generated} records${skipped ? `, ${skipped} skipped (already exist)` : ""}`,
        );
        if (errors?.length)
          toast.warn(`${errors.length} employee(s) had errors`);
        onGenerated();
        onClose();
      } else toast.error(data.message);
    } catch {
      toast.error("Failed to generate payroll");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.45)" }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center mx-auto mb-4">
          <svg
            className="w-6 h-6 text-blue-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 11h.01M12 11h.01M15 11h.01M4 19h16a2 2 0 002-2V7a2 2 0 00-2-2H4a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
        </div>
        <h2 className="text-base font-bold text-gray-800 text-center mb-1">
          Generate Payroll
        </h2>
        <p className="text-sm text-gray-500 text-center mb-5">
          This will create Draft payroll records for all employees with a salary
          structure for
          <br />
          <span className="font-semibold text-gray-700">
            {MONTHS[month - 1]} {year}
          </span>
          .<br />
          Existing records will be skipped.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-all flex items-center justify-center gap-2"
          >
            {generating && (
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            Generate
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Delete Confirm Modal ─────────────────────────────────────────────────────
function DeleteModal({ record, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`${API}/${record.id}`, {
        method: "DELETE",
        headers: headers(),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Record deleted");
        onDeleted();
        onClose();
      } else toast.error(data.message);
    } catch {
      toast.error("Failed to delete");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.45)" }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
          <svg
            className="w-6 h-6 text-red-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </div>
        <h2 className="text-base font-bold text-gray-800 text-center mb-1">
          Delete Payroll Record
        </h2>
        <p className="text-sm text-gray-500 text-center mb-5">
          Delete payroll record for{" "}
          <span className="font-semibold text-gray-700">
            {record.employee_name}
          </span>
          ?<br />
          This action cannot be undone.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold transition-all flex items-center justify-center gap-2"
          >
            {deleting && (
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function PayrollManagement() {
  const [tab, setTab] = useState("runs");
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  // Payroll runs state
  const [payrollList, setPayrollList] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loadingRuns, setLoadingRuns] = useState(false);

  // Salary structures state
  const [structures, setStructures] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loadingStructures, setLoadingStructures] = useState(false);

  // Modals
  const [generateModal, setGenerateModal] = useState(false);
  const [editRecord, setEditRecord] = useState(null);
  const [deleteRecord, setDeleteRecord] = useState(null);
  const [editStructure, setEditStructure] = useState(null); // null = closed; {} = new; obj = edit
  const [structureModalOpen, setStructureModalOpen] = useState(false);

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i);

  // ── Loaders ────────────────────────────────────────────────────────────────
  const loadRuns = useCallback(async () => {
    setLoadingRuns(true);
    try {
      const res = await fetch(`${API}?month=${month}&year=${year}`, {
        headers: headers(),
      });
      const data = await res.json();
      if (data.success) {
        setPayrollList(data.data || []);
        setSummary(data.summary || null);
      }
    } catch {
      toast.error("Failed to load payroll records");
    } finally {
      setLoadingRuns(false);
    }
  }, [month, year]);

  const loadStructures = useCallback(async () => {
    setLoadingStructures(true);
    try {
      const [sRes, eRes] = await Promise.all([
        fetch(`${API}/salary-structures`, { headers: headers() }),
        fetch(
          `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/employees`,
          { headers: headers() },
        ),
      ]);
      const [sData, eData] = await Promise.all([sRes.json(), eRes.json()]);
      if (sData.success) setStructures(sData.data || []);
      if (eData.success || Array.isArray(eData.data))
        setEmployees(eData.data || []);
    } catch {
      toast.error("Failed to load salary structures");
    } finally {
      setLoadingStructures(false);
    }
  }, []);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);
  useEffect(() => {
    if (tab === "structures") loadStructures();
  }, [tab, loadStructures]);

  // ── Status badge ───────────────────────────────────────────────────────────
  const StatusBadge = ({ status }) => {
    const cfg = STATUS_CFG[status] || STATUS_CFG.Draft;
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.bg} ${cfg.text} ${cfg.border}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
        {status}
      </span>
    );
  };

  // ── Payroll Runs Tab ───────────────────────────────────────────────────────
  const RunsTab = () => (
    <div className="flex flex-col gap-5 h-full">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 shrink-0">
        <select
          value={month}
          onChange={(e) => setMonth(Number(e.target.value))}
          className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-700 bg-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all shadow-sm"
        >
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-700 bg-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all shadow-sm"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={loadRuns}
            className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 bg-white text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50 shadow-sm transition-all"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Refresh
          </button>
          <button
            onClick={() => setGenerateModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-all"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4v16m8-8H4"
              />
            </svg>
            Generate Payroll
          </button>
        </div>
      </div>

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 shrink-0">
          {[
            {
              label: "Total Records",
              value: summary.total_records,
              color: "text-gray-800",
              bg: "bg-white",
              border: "border-gray-200",
            },
            {
              label: "Gross Payroll",
              value: `LKR ${fmt(summary.total_gross)}`,
              color: "text-blue-700",
              bg: "bg-blue-50",
              border: "border-blue-100",
            },
            {
              label: "Total Deductions",
              value: `LKR ${fmt(summary.total_deductions)}`,
              color: "text-red-700",
              bg: "bg-red-50",
              border: "border-red-100",
            },
            {
              label: "EPF (Employee)",
              value: `LKR ${fmt(summary.total_epf_employee)}`,
              color: "text-purple-700",
              bg: "bg-purple-50",
              border: "border-purple-100",
            },
            {
              label: "EPF (Employer)",
              value: `LKR ${fmt(summary.total_epf_employer)}`,
              color: "text-pink-700",
              bg: "bg-pink-50",
              border: "border-pink-100",
            },
            {
              label: "ETF",
              value: `LKR ${fmt(summary.total_etf)}`,
              color: "text-amber-700",
              bg: "bg-amber-50",
              border: "border-amber-100",
            },
            {
              label: "Net Payroll",
              value: `LKR ${fmt(summary.total_net)}`,
              color: "text-green-700",
              bg: "bg-green-50",
              border: "border-green-100",
            },
            {
              label: "Status",
              value: `${summary.draft_count ?? 0}D / ${summary.processed_count ?? 0}P / ${summary.paid_count ?? 0}✓`,
              color: "text-gray-700",
              bg: "bg-gray-50",
              border: "border-gray-200",
            },
          ].map((s) => (
            <div
              key={s.label}
              className={`${s.bg} border ${s.border} rounded-xl p-3 shadow-sm`}
            >
              <p className="text-xs text-gray-500 mb-1">{s.label}</p>
              <p className={`text-sm font-bold ${s.color} leading-tight`}>
                {s.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="h-full overflow-y-auto">
          <table className="w-full border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gray-50 border-b border-gray-200">
                {[
                  "#",
                  "Employee",
                  "Department",
                  "Basic",
                  "Gross",
                  "EPF (8%)",
                  "Income Tax",
                  "Other Ded.",
                  "Total Ded.",
                  "Net",
                  "Status",
                  "Actions",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loadingRuns ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      <p className="text-sm text-gray-400">
                        Loading payroll records…
                      </p>
                    </div>
                  </td>
                </tr>
              ) : payrollList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <svg
                        className="w-10 h-10 text-gray-300"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 11h.01M12 11h.01M15 11h.01M4 19h16a2 2 0 002-2V7a2 2 0 00-2-2H4a2 2 0 00-2 2v10a2 2 0 002 2z"
                        />
                      </svg>
                      <p className="text-sm font-medium text-gray-500">
                        No payroll records for this period
                      </p>
                      <p className="text-xs text-gray-400">
                        Click "Generate Payroll" to create records
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                payrollList.map((rec, idx) => (
                  <tr
                    key={rec.id}
                    className="hover:bg-blue-50/30 transition-colors"
                  >
                    <td className="px-4 py-3 text-xs text-gray-400 font-mono">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
                          {rec.employee_name?.charAt(0)?.toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-800 leading-tight">
                            {rec.employee_name}
                          </p>
                          <p className="text-xs text-gray-400 font-mono">
                            {rec.emp_code}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {rec.department || "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 font-mono whitespace-nowrap">
                      {fmt(rec.basic_salary)}
                    </td>
                    <td className="px-4 py-3 text-sm text-blue-700 font-semibold font-mono whitespace-nowrap">
                      {fmt(rec.gross_salary)}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 font-mono whitespace-nowrap">
                      {fmt(rec.epf_employee)}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 font-mono whitespace-nowrap">
                      {fmt((rec.gross_salary * rec.income_tax) / 100)}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 font-mono whitespace-nowrap">
                      {fmt(rec.other_deductions)}
                    </td>
                    <td
                      className="px-4 py-3 text-sm text-red-600 font-semibold font-mono whitespace-nowrap"
                      title={`Breakdown: EPF ${fmt(rec.epf_employee)} + Tax ${fmt((rec.gross_salary * rec.income_tax) / 100)} + Other ${fmt(rec.other_deductions)} = Total ${fmt(rec.total_deductions)}`}
                    >
                      {fmt(rec.total_deductions)}
                    </td>
                    <td className="px-4 py-3 text-sm text-green-700 font-bold font-mono whitespace-nowrap">
                      {fmt(rec.net_salary)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {/* Salary Slip */}
                        <button
                          onClick={() => generateSlipPDF(rec)}
                          title="Download Salary Slip"
                          className="p-1.5 rounded-lg text-gray-400 hover:bg-blue-50 hover:text-blue-600 transition-all"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                            />
                          </svg>
                        </button>
                        {/* Edit */}
                        <button
                          onClick={() => setEditRecord(rec)}
                          title="Edit"
                          className="p-1.5 rounded-lg text-gray-400 hover:bg-amber-50 hover:text-amber-600 transition-all"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                        </button>
                        {/* Delete — only for Draft */}
                        {rec.status === "Draft" && (
                          <button
                            onClick={() => setDeleteRecord(rec)}
                            title="Delete"
                            className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 transition-all"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  // ── Salary Structures Tab ─────────────────────────────────────────────────
  const StructuresTab = () => {
    // Identify new employees (without salary structures)
    const structureEmployeeIds = new Set(structures.map((s) => s.employee_id));
    const newEmployees = employees.filter(
      (e) => !structureEmployeeIds.has(e.id),
    );

    return (
      <div className="flex flex-col gap-5 h-full">
        {/* New Employees Section */}
        {newEmployees.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-amber-200 flex items-center justify-between bg-amber-100/40">
              <div>
                <h3 className="text-sm font-bold text-amber-900">
                  🆕 New Employees Without Salary Structure
                </h3>
                <p className="text-xs text-amber-700 mt-1">
                  {newEmployees.length} employee
                  {newEmployees.length !== 1 ? "s" : ""} need salary structure
                  setup
                </p>
              </div>
            </div>
            <div className="overflow-y-auto max-h-64">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-amber-50 border-b border-amber-200">
                    {["Employee", "Department", "Designation", "Action"].map(
                      (h) => (
                        <th
                          key={h}
                          className="px-4 py-3 text-left text-xs font-semibold text-amber-900 uppercase tracking-wider whitespace-nowrap"
                        >
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-200">
                  {newEmployees.map((e) => (
                    <tr
                      key={e.id}
                      className="hover:bg-amber-100/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
                            {e.name?.charAt(0)?.toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-800 leading-tight">
                              {e.name}
                            </p>
                            <p className="text-xs text-gray-400 font-mono">
                              {e.employee_id}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {e.department || "—"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {e.designation || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => {
                            setEditStructure({
                              employee_id: e.id,
                              employee_name: e.name,
                              emp_code: e.employee_id,
                            });
                            setStructureModalOpen(true);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg transition-all"
                        >
                          <svg
                            className="w-3.5 h-3.5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M12 4v16m8-8H4"
                            />
                          </svg>
                          Create
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Existing Structures Section */}
        <div className="flex items-center justify-between shrink-0">
          <p className="text-sm text-gray-500">
            {structures.length} salary structure
            {structures.length !== 1 ? "s" : ""} defined
          </p>
          <button
            onClick={() => {
              setEditStructure(null);
              setStructureModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-all"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4v16m8-8H4"
              />
            </svg>
            Add Structure
          </button>
        </div>

        <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="h-full overflow-y-auto">
            <table className="w-full border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-gray-50 border-b border-gray-200">
                  {[
                    "Employee",
                    "Department",
                    "Basic Salary",
                    "Housing",
                    "Transport",
                    "Medical",
                    "Other",
                    "EPF Ee%",
                    "EPF Er%",
                    "ETF%",
                    "Effective From",
                    "Actions",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loadingStructures ? (
                  <tr>
                    <td colSpan={12} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        <p className="text-sm text-gray-400">
                          Loading structures…
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : structures.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-16 text-center">
                      <p className="text-sm text-gray-400">
                        No salary structures defined yet
                      </p>
                    </td>
                  </tr>
                ) : (
                  structures.map((s) => (
                    <tr
                      key={s.id}
                      className="hover:bg-blue-50/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
                            {s.employee_name?.charAt(0)?.toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-800 leading-tight">
                              {s.employee_name}
                            </p>
                            <p className="text-xs text-gray-400 font-mono">
                              {s.emp_code}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {s.department || "—"}
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-gray-800 font-mono whitespace-nowrap">
                        {fmt(s.basic_salary)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 font-mono whitespace-nowrap">
                        {fmt(s.housing_allowance)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 font-mono whitespace-nowrap">
                        {fmt(s.transport_allowance)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 font-mono whitespace-nowrap">
                        {fmt(s.medical_allowance)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 font-mono whitespace-nowrap">
                        {fmt(s.other_allowances)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 text-center">
                        {s.epf_employee_pct}%
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 text-center">
                        {s.epf_employer_pct}%
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 text-center">
                        {s.etf_pct}%
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                        {s.effective_from
                          ? new Date(s.effective_from).toLocaleDateString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => {
                            setEditStructure(s);
                            setStructureModalOpen(true);
                          }}
                          title="Edit Structure"
                          className="p-1.5 rounded-lg text-gray-400 hover:bg-amber-50 hover:text-amber-600 transition-all"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div
      className="h-full flex flex-col px-6 py-6"
      style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Payroll & Benefits
          </h1>
          <p className="text-sm text-gray-400 mt-0.5">
            Manage salary administration and pay periods
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-5 bg-gray-100 p-1 rounded-xl w-fit shrink-0">
        {[
          { key: "runs", label: "Payroll Runs" },
          { key: "structures", label: "Salary Structures" },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
              tab === key
                ? "bg-white text-blue-700 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 min-h-0">
        {tab === "runs" && <RunsTab />}
        {tab === "structures" && <StructuresTab />}
      </div>

      {/* Modals */}
      {generateModal && (
        <GenerateModal
          month={month}
          year={year}
          onClose={() => setGenerateModal(false)}
          onGenerated={loadRuns}
        />
      )}
      {editRecord && (
        <EditPayrollModal
          record={editRecord}
          onClose={() => setEditRecord(null)}
          onSaved={loadRuns}
        />
      )}
      {deleteRecord && (
        <DeleteModal
          record={deleteRecord}
          onClose={() => setDeleteRecord(null)}
          onDeleted={loadRuns}
        />
      )}
      {structureModalOpen && (
        <EditStructureModal
          structure={editStructure}
          employees={employees}
          onClose={() => {
            setStructureModalOpen(false);
            setEditStructure(null);
          }}
          onSaved={loadStructures}
        />
      )}
    </div>
  );
}
