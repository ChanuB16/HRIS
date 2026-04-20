import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";

const NewlyAddedEmployees = () => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { token } = useAuth();

  useEffect(() => {
    const fetchNewlyAdded = async () => {
      try {
        setLoading(true);
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/api/employees`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          },
        );

        if (!response.ok) throw new Error("Failed to fetch employees");

        const data = await response.json();

        // Filter employees added in the last 1 day
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const newlyAdded = (data.employees || [])
          .filter((emp) => new Date(emp.created_at) > oneDayAgo)
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .slice(0, 5); // Show top 5

        setEmployees(newlyAdded);
        setError(null);
      } catch (err) {
        console.error("Error fetching newly added employees:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchNewlyAdded();
    }
  }, [token]);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-gray-900">
            🎉 Newly Added Employees
          </h3>
        </div>
        <div className="flex items-center justify-center py-8">
          <div className="text-gray-400">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-lg font-bold text-gray-900">
          🎉 Newly Added Employees
        </h3>
        <span className="px-3 py-1 text-xs font-semibold bg-green-100 text-green-700 rounded-full">
          Last 24 hours
        </span>
      </div>

      {/* List */}
      {employees.length === 0 ? (
        <div className="py-8 text-center text-gray-400">
          <p className="text-sm">No new employees added in the last 24 hours</p>
        </div>
      ) : (
        <div className="space-y-3">
          {employees.map((employee) => {
            const createdAt = new Date(employee.created_at);
            const now = new Date();
            const hoursAgo = Math.floor((now - createdAt) / (1000 * 60 * 60));
            const minutesAgo = Math.floor((now - createdAt) / (1000 * 60));

            let timeLabel = "";
            if (hoursAgo === 0) {
              timeLabel = `${minutesAgo}m ago`;
            } else if (hoursAgo === 1) {
              timeLabel = "1h ago";
            } else {
              timeLabel = `${hoursAgo}h ago`;
            }

            return (
              <div
                key={employee.id}
                className="flex items-center gap-3 p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border border-green-100/50 hover:border-green-200 transition-all hover:shadow-sm"
              >
                {/* Avatar */}
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-br from-green-400 to-emerald-500 text-white font-semibold text-sm flex-shrink-0">
                  {employee.name?.charAt(0).toUpperCase() || "?"}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {employee.name}
                    </p>
                    {/* "NEW" badge */}
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-green-500 text-white whitespace-nowrap">
                      NEW
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 truncate mt-0.5">
                    {employee.position || employee.department || "Employee"} •{" "}
                    {employee.employee_id}
                  </p>
                </div>

                {/* Time badge */}
                <div className="text-xs font-medium text-gray-500 whitespace-nowrap px-2 py-1 bg-white rounded-lg border border-gray-100">
                  {timeLabel}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default NewlyAddedEmployees;
