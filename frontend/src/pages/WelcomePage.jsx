import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";

const WelcomePage = () => {
  const navigate = useNavigate();
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e) => {
      setMousePosition({ x: e.clientX, y: e.clientY });
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 right-0 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl animate-pulse delay-500" />
      </div>

      {/* Grid Pattern Overlay */}
      <div
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage:
            "linear-gradient(0deg, transparent 24%, rgba(255,255,255,.05) 25%, rgba(255,255,255,.05) 26%, transparent 27%, transparent 74%, rgba(255,255,255,.05) 75%, rgba(255,255,255,.05) 76%, transparent 77%, transparent), linear-gradient(90deg, transparent 24%, rgba(255,255,255,.05) 25%, rgba(255,255,255,.05) 26%, transparent 27%, transparent 74%, rgba(255,255,255,.05) 75%, rgba(255,255,255,.05) 76%, transparent 77%, transparent)",
          backgroundSize: "50px 50px",
        }}
      />

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-12">
        {/* Header Section */}
        <div className="text-center mb-16 max-w-2xl mx-auto">
          {/* Logo */}
          <div className="mb-8 inline-block">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center shadow-2xl">
              <svg
                className="w-12 h-12 text-white"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </div>
          </div>

          {/* Title */}
          <h1 className="text-5xl md:text-6xl font-bold text-white mb-6 tracking-tight">
            iris<span className="text-blue-300">HR</span>
          </h1>

          {/* Subtitle */}
          <p className="text-xl text-blue-100/80 font-light mb-8">
            Modern Human Resources Management Platform
          </p>

          {/* Description */}
          <p className="text-lg text-blue-100/60 leading-relaxed">
            Manage your workforce efficiently with our comprehensive HR
            solution.
            <br />
            Choose your role to get started.
          </p>
        </div>

        {/* Portal Selection Cards */}
        <div className="grid md:grid-cols-2 gap-8 max-w-4xl w-full mb-12">
          {/* Admin Portal Card */}
          <div
            className="group relative"
            onMouseMove={(e) => {
              const card = e.currentTarget;
              const rect = card.getBoundingClientRect();
              card.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
              card.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-indigo-600/10 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

            <div className="relative backdrop-blur-xl bg-white/10 border border-white/20 rounded-3xl p-8 hover:border-white/40 transition-all duration-300 hover:shadow-2xl hover:shadow-blue-500/20 cursor-pointer transform hover:scale-105">
              {/* Icon */}
              <div className="mb-6 inline-block p-4 rounded-2xl bg-gradient-to-br from-blue-500/20 to-indigo-600/20 group-hover:from-blue-500/30 group-hover:to-indigo-600/30 transition-all duration-300">
                <svg
                  className="w-8 h-8 text-blue-300"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
              </div>

              {/* Content */}
              <h2 className="text-2xl font-bold text-white mb-3">
                Admin Portal
              </h2>
              <p className="text-blue-100/70 mb-8 text-sm leading-relaxed">
                Access the admin dashboard to manage employees, payroll,
                training, attendance, and generate comprehensive reports.
              </p>

              {/* Features List */}
              <ul className="space-y-2 mb-8">
                <li className="flex items-center gap-2 text-blue-100/60 text-sm">
                  <svg
                    className="w-4 h-4 text-blue-400"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Employee Management
                </li>
                <li className="flex items-center gap-2 text-blue-100/60 text-sm">
                  <svg
                    className="w-4 h-4 text-blue-400"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Payroll Processing
                </li>
                <li className="flex items-center gap-2 text-blue-100/60 text-sm">
                  <svg
                    className="w-4 h-4 text-blue-400"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Analytics & Reports
                </li>
              </ul>

              {/* Button */}
              <button
                onClick={() => navigate("/login")}
                className="w-full py-3 px-6 rounded-xl font-semibold bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700 transition-all duration-300 shadow-lg hover:shadow-blue-500/50 transform hover:scale-105"
              >
                Admin Login
              </button>
            </div>
          </div>

          {/* Employee Portal Card */}
          <div
            className="group relative"
            onMouseMove={(e) => {
              const card = e.currentTarget;
              const rect = card.getBoundingClientRect();
              card.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
              card.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-teal-600/10 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

            <div className="relative backdrop-blur-xl bg-white/10 border border-white/20 rounded-3xl p-8 hover:border-white/40 transition-all duration-300 hover:shadow-2xl hover:shadow-emerald-500/20 cursor-pointer transform hover:scale-105">
              {/* Icon */}
              <div className="mb-6 inline-block p-4 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-600/20 group-hover:from-emerald-500/30 group-hover:to-teal-600/30 transition-all duration-300">
                <svg
                  className="w-8 h-8 text-emerald-300"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
              </div>

              {/* Content */}
              <h2 className="text-2xl font-bold text-white mb-3">
                Employee Portal
              </h2>
              <p className="text-blue-100/70 mb-8 text-sm leading-relaxed">
                Access your personal dashboard to view attendance, apply for
                leave, check payroll information, and manage your profile.
              </p>

              {/* Features List */}
              <ul className="space-y-2 mb-8">
                <li className="flex items-center gap-2 text-blue-100/60 text-sm">
                  <svg
                    className="w-4 h-4 text-emerald-400"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  View Attendance Records
                </li>
                <li className="flex items-center gap-2 text-blue-100/60 text-sm">
                  <svg
                    className="w-4 h-4 text-emerald-400"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Request Leave
                </li>
                <li className="flex items-center gap-2 text-blue-100/60 text-sm">
                  <svg
                    className="w-4 h-4 text-emerald-400"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Update Your Profile
                </li>
              </ul>

              {/* Button */}
              <button
                onClick={() => navigate("/employee-login")}
                className="w-full py-3 px-6 rounded-xl font-semibold bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:from-emerald-600 hover:to-teal-700 transition-all duration-300 shadow-lg hover:shadow-emerald-500/50 transform hover:scale-105"
              >
                Employee Login
              </button>
            </div>
          </div>
        </div>

        {/* Footer Info */}
        <div className="text-center text-blue-100/50 text-sm">
          <p>© 2026 irisHR. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
};

export default WelcomePage;
