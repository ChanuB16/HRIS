import { useState, useEffect } from "react";
import { toast } from "react-toastify";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

const inputCls =
  "w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-white outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all placeholder-gray-400 disabled:opacity-50 disabled:bg-gray-50";
const selectCls =
  "w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-white outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all disabled:opacity-50 disabled:bg-gray-50";
const labelCls = "block text-xs font-medium text-gray-500 mb-1";

const SessionForm = ({ program, onSubmit, onCancel }) => {
  const [loading, setLoading] = useState(false);
  const [durationStats, setDurationStats] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const [showFacilitatorDropdown, setShowFacilitatorDropdown] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    program_id: program.id,
    session_number: "",
    title: "",
    description: "",
    scheduled_date: "",
    start_time: "",
    end_time: "",
    duration_hours: "",
    location: "",
    facilitator_id: "",
    facilitator_name: "",
    max_capacity: "",
    status: "Scheduled",
  });

  const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/training`;

  useEffect(() => {
    fetchDurationStats();
    fetchEmployees();
  }, [program.id]);

  const fetchDurationStats = async () => {
    try {
      const r = await fetch(`${API_URL}/programs/${program.id}/duration-stats`);
      const d = await r.json();
      if (d.success) {
        setDurationStats(d.data);
      }
    } catch (err) {
      console.error("Failed to fetch duration stats:", err);
    }
  };

  const fetchEmployees = async () => {
    try {
      const r = await fetch(
        `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/employees`,
      );
      const d = await r.json();
      if (d.success) setEmployees(d.data);
    } catch (err) {
      console.error("Failed to fetch employees:", err);
    }
  };

  const calculateDurationFromTime = (startTime, endTime) => {
    if (!startTime || !endTime) return "";

    try {
      const [startHour, startMin] = startTime.split(":").map(Number);
      const [endHour, endMin] = endTime.split(":").map(Number);

      let duration = endHour - startHour + (endMin - startMin) / 60;

      // Handle case where end time is next day
      if (duration < 0) {
        duration += 24;
      }

      return duration > 0 ? duration.toFixed(2) : "";
    } catch {
      return "";
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setErrors((prev) => {
      const newErrors = { ...prev };
      delete newErrors[name];
      return newErrors;
    });

    setFormData((prev) => {
      const updated = { ...prev, [name]: value };

      // Auto-calculate duration if start_time or end_time changes
      if (name === "start_time" || name === "end_time") {
        const calculatedDuration = calculateDurationFromTime(
          name === "start_time" ? value : updated.start_time,
          name === "end_time" ? value : updated.end_time,
        );
        if (calculatedDuration) {
          updated.duration_hours = calculatedDuration;
        }
      }

      // Filter employees as user searches for facilitator
      if (name === "facilitator_name") {
        if (value) {
          setFilteredEmployees(
            employees.filter(
              (emp) =>
                emp.employee_id.toLowerCase().includes(value.toLowerCase()) ||
                emp.name?.toLowerCase().includes(value.toLowerCase()),
            ),
          );
          setShowFacilitatorDropdown(true);
        } else {
          setFilteredEmployees([]);
          setShowFacilitatorDropdown(false);
          updated.facilitator_id = "";
        }
      }

      return updated;
    });
  };

  const handleSelectFacilitator = (employee) => {
    setFormData((prev) => ({
      ...prev,
      facilitator_id: employee.id,
      facilitator_name: `${employee.employee_id} - ${employee.name}`,
    }));
    setShowFacilitatorDropdown(false);
    setFilteredEmployees([]);
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.title.trim()) {
      newErrors.title = "Session title is required";
    }

    if (!formData.scheduled_date) {
      newErrors.scheduled_date = "Session date is required";
    }

    if (!formData.start_time) {
      newErrors.start_time = "Start time is required";
    }

    if (!formData.end_time) {
      newErrors.end_time = "End time is required";
    }

    // Validate duration
    if (!formData.duration_hours || parseFloat(formData.duration_hours) <= 0) {
      newErrors.duration_hours =
        "Session must have a duration greater than 0 hours";
    }

    // Check if start_time is before end_time
    if (formData.start_time && formData.end_time) {
      const [startH, startM] = formData.start_time.split(":").map(Number);
      const [endH, endM] = formData.end_time.split(":").map(Number);
      const startMinutes = startH * 60 + startM;
      const endMinutes = endH * 60 + endM;

      if (startMinutes >= endMinutes) {
        newErrors.end_time = "End time must be after start time";
      }
    }

    // Check if adding this session would exceed program duration
    if (durationStats && formData.duration_hours) {
      const sessionDuration = parseFloat(formData.duration_hours);
      if (sessionDuration > durationStats.remaining_hours) {
        newErrors.duration_hours =
          `This session (${sessionDuration}h) exceeds available capacity. ` +
          `Remaining: ${durationStats.remaining_hours}h of ${durationStats.program_duration}h`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix the validation errors");
      return;
    }

    setLoading(true);
    try {
      const sessionData = {
        program_id: formData.program_id,
        session_number: formData.session_number
          ? parseInt(formData.session_number)
          : null,
        title: formData.title,
        description: formData.description,
        scheduled_date: formData.scheduled_date,
        start_time: formData.start_time,
        end_time: formData.end_time,
        duration_hours: parseFloat(formData.duration_hours),
        location: formData.location,
        facilitator_id: formData.facilitator_id
          ? parseInt(formData.facilitator_id)
          : null,
        max_capacity: formData.max_capacity
          ? parseInt(formData.max_capacity)
          : null,
        status: formData.status,
      };

      await onSubmit(sessionData);

      // Reset form
      setFormData({
        program_id: program.id,
        session_number: "",
        title: "",
        description: "",
        scheduled_date: "",
        start_time: "",
        end_time: "",
        duration_hours: "",
        location: "",
        facilitator_id: "",
        facilitator_name: "",
        max_capacity: "",
        status: "Scheduled",
      });
    } catch (err) {
      // Error handled by parent
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
      style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
    >
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-xl font-bold text-gray-800">
              Create Training Session
            </h2>
            <p className="text-sm text-gray-400 mt-0.5">
              Program: {program.title}
            </p>
          </div>
          {onCancel && (
            <button
              onClick={onCancel}
              className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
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
          )}
        </div>

        {/* Duration Stats Card */}
        {durationStats && (
          <div className="bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-200 rounded-xl p-4 mb-6">
            <div className="grid grid-cols-4 gap-3">
              <div>
                <p className="text-xs font-medium text-blue-600 mb-0.5">
                  Program Duration
                </p>
                <p className="text-lg font-bold text-blue-900">
                  {durationStats.program_duration}h
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-blue-600 mb-0.5">
                  Sessions Used
                </p>
                <p className="text-lg font-bold text-blue-900">
                  {durationStats.used_hours}h ({durationStats.session_count})
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-blue-600 mb-0.5">
                  Remaining
                </p>
                <p className="text-lg font-bold text-blue-900">
                  {durationStats.remaining_hours}h
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-blue-600 mb-0.5">
                  Utilization
                </p>
                <div className="flex items-center gap-2">
                  <div className="w-12 h-2 bg-blue-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-300"
                      style={{
                        width: `${Math.min(durationStats.utilization_percent, 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-sm font-bold text-blue-900">
                    {durationStats.utilization_percent}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Warning if low remaining capacity */}
        {durationStats && durationStats.remaining_hours < 5 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 mb-4 flex gap-2">
            <svg
              className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
            <p className="text-sm text-yellow-800">
              <span className="font-semibold">Limited capacity:</span> Only{" "}
              {durationStats.remaining_hours}h available. Plan remaining
              sessions carefully.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            {/* Session Number */}
            <div>
              <label className={labelCls}>Session Number</label>
              <input
                type="number"
                name="session_number"
                value={formData.session_number}
                onChange={handleChange}
                placeholder="1, 2, 3…"
                min="1"
                disabled={loading}
                className={inputCls}
              />
            </div>

            {/* Session Title */}
            <div>
              <label className={labelCls}>
                Session Title <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="e.g., Module 1: Introduction"
                disabled={loading}
                className={`${inputCls} ${errors.title ? "border-red-400 focus:ring-red-50" : ""}`}
              />
              {errors.title && (
                <p className="text-xs text-red-500 mt-1">{errors.title}</p>
              )}
            </div>

            {/* Session Date */}
            <div>
              <label className={labelCls}>
                Session Date <span className="text-red-400">*</span>
              </label>
              <DatePicker
                selected={
                  formData.scheduled_date
                    ? new Date(formData.scheduled_date)
                    : null
                }
                onChange={(date) => {
                  const val = date ? date.toISOString().split("T")[0] : "";
                  setFormData((prev) => ({ ...prev, scheduled_date: val }));
                  setErrors((prev) => {
                    const newErrors = { ...prev };
                    delete newErrors.scheduled_date;
                    return newErrors;
                  });
                }}
                onChangeRaw={(e) => e.preventDefault()}
                minDate={new Date()}
                dateFormat="yyyy-MM-dd"
                placeholderText="Select session date"
                disabled={loading}
                className={`${inputCls} ${
                  errors.scheduled_date
                    ? "border-red-400 focus:ring-red-50"
                    : ""
                }`}
                wrapperClassName="w-full"
                calendarClassName="shadow-xl rounded-xl border border-gray-200"
                showPopperArrow={false}
                autoComplete="off"
              />
              {errors.scheduled_date && (
                <p className="text-xs text-red-500 mt-1">
                  {errors.scheduled_date}
                </p>
              )}
            </div>

            {/* Start Time */}
            <div>
              <label className={labelCls}>
                Start Time <span className="text-red-400">*</span>
              </label>
              <input
                type="time"
                name="start_time"
                value={formData.start_time}
                onChange={handleChange}
                disabled={loading}
                className={`${inputCls} ${
                  errors.start_time ? "border-red-400 focus:ring-red-50" : ""
                }`}
              />
              {errors.start_time && (
                <p className="text-xs text-red-500 mt-1">{errors.start_time}</p>
              )}
            </div>

            {/* End Time */}
            <div>
              <label className={labelCls}>
                End Time <span className="text-red-400">*</span>
              </label>
              <input
                type="time"
                name="end_time"
                value={formData.end_time}
                onChange={handleChange}
                disabled={loading}
                className={`${inputCls} ${
                  errors.end_time ? "border-red-400 focus:ring-red-50" : ""
                }`}
              />
              {errors.end_time && (
                <p className="text-xs text-red-500 mt-1">{errors.end_time}</p>
              )}
            </div>

            {/* Duration Hours */}
            <div>
              <label className={labelCls}>
                Duration (Hours) <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                name="duration_hours"
                value={formData.duration_hours}
                onChange={handleChange}
                placeholder="Auto-calculated from times"
                step="0.5"
                min="0"
                disabled={loading}
                className={`${inputCls} ${errors.duration_hours ? "border-red-400 focus:ring-red-50" : ""}`}
              />
              {errors.duration_hours && (
                <p className="text-xs text-red-500 mt-1">
                  {errors.duration_hours}
                </p>
              )}
              {durationStats && formData.duration_hours && (
                <p className="text-xs text-gray-400 mt-1">
                  Remaining after:{" "}
                  {(
                    durationStats.remaining_hours -
                    parseFloat(formData.duration_hours)
                  ).toFixed(2)}
                  h
                </p>
              )}
            </div>

            {/* Location */}
            <div>
              <label className={labelCls}>Location</label>
              <input
                type="text"
                name="location"
                value={formData.location}
                onChange={handleChange}
                placeholder="Training venue or room"
                disabled={loading}
                className={inputCls}
              />
            </div>

            {/* Max Capacity */}
            <div>
              <label className={labelCls}>Max Participants</label>
              <input
                type="number"
                name="max_capacity"
                value={formData.max_capacity}
                onChange={handleChange}
                placeholder="50"
                min="1"
                disabled={loading}
                className={inputCls}
              />
            </div>

            {/* Status */}
            <div>
              <label className={labelCls}>Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                disabled={loading}
                className={selectCls}
              >
                <option value="Scheduled">Scheduled</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            {/* Facilitator Search */}
            <div className="col-span-2">
              <label className={labelCls}>Facilitator / Trainer</label>
              <div className="relative">
                <input
                  type="text"
                  name="facilitator_name"
                  value={formData.facilitator_name}
                  onChange={handleChange}
                  onFocus={() => {
                    if (formData.facilitator_name)
                      setShowFacilitatorDropdown(true);
                  }}
                  placeholder="Search by Employee ID or name…"
                  disabled={loading}
                  className={inputCls}
                />
                {showFacilitatorDropdown && filteredEmployees.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-10 max-h-40 overflow-y-auto">
                    {filteredEmployees.map((emp) => (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => handleSelectFacilitator(emp)}
                        className="w-full text-left px-4 py-2.5 hover:bg-blue-50 border-b border-gray-50 last:border-0 transition-colors"
                      >
                        <p className="text-sm font-semibold text-gray-800">
                          {emp.employee_id} — {emp.name}
                        </p>
                        <p className="text-xs text-gray-400">
                          {emp.position} · {emp.department}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Description */}
            <div className="col-span-2">
              <label className={labelCls}>Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Session description or agenda…"
                rows={2}
                disabled={loading}
                className={`${inputCls} resize-none`}
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex gap-3 pt-2">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                disabled={loading}
                className="flex-1 py-3 text-sm font-semibold rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-all disabled:opacity-50"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 text-sm font-semibold rounded-xl bg-green-600 hover:bg-green-700 text-white transition-all disabled:opacity-50"
            >
              {loading ? "Creating…" : "Create Session"}
            </button>
          </div>
        </form>

        <p className="text-xs text-gray-400 mt-3">
          <span className="text-red-400">*</span> Required fields
        </p>
      </div>
    </div>
  );
};

export default SessionForm;
