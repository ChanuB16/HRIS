import { useState, useEffect } from "react";
import { toast } from "react-toastify";
import TrainingList from "./TrainingList";
import CreateTrainingForm from "./CreateTrainingForm";
import TrainingDetails from "./TrainingDetails";

const API = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/training`;

// ── Shared styles ─────────────────────────────────────────────────────────────
const inputCls =
  "w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-white outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all placeholder-gray-400";
const labelCls = "block text-xs font-medium text-gray-500 mb-1";

// ── External Trainers Panel ───────────────────────────────────────────────────
const ExternalTrainersPanel = () => {
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingTrainer, setEditingTrainer] = useState(null);
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: "" });
  const [form, setForm] = useState({ name: "", email: "", phone: "", designation: "", organization: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const fetchTrainers = async () => {
    setLoading(true);
    try {
      const params = search ? `?search=${encodeURIComponent(search)}` : "";
      const r = await fetch(`${API}/external-trainers${params}`);
      const d = await r.json();
      if (d.success) setTrainers(d.data);
    } catch {
      toast.error("Failed to fetch external trainers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTrainers(); }, [search]);

  const openCreate = () => {
    setEditingTrainer(null);
    setForm({ name: "", email: "", phone: "", designation: "", organization: "", notes: "" });
    setShowForm(true);
  };

  const openEdit = (t) => {
    setEditingTrainer(t);
    setForm({ name: t.name || "", email: t.email || "", phone: t.phone || "", designation: t.designation || "", organization: t.organization || "", notes: t.notes || "" });
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.warning("Name is required"); return; }
    setSaving(true);
    try {
      const url = editingTrainer ? `${API}/external-trainers/${editingTrainer.id}` : `${API}/external-trainers`;
      const method = editingTrainer ? "PUT" : "POST";
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await r.json();
      if (d.success) {
        toast.success(editingTrainer ? "Trainer updated!" : "External trainer added!");
        setShowForm(false);
        fetchTrainers();
      } else toast.error(d.message);
    } catch {
      toast.error("Failed to save trainer");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      const r = await fetch(`${API}/external-trainers/${deleteModal.id}`, { method: "DELETE" });
      const d = await r.json();
      if (d.success) { toast.success("Trainer deleted"); fetchTrainers(); }
      else toast.error(d.message);
    } catch {
      toast.error("Failed to delete trainer");
    } finally {
      setDeleteModal({ open: false, id: null, name: "" });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-gray-800">External Trainers</h2>
          <p className="text-xs text-gray-400 mt-0.5">Manage your pool of external trainers &amp; facilitators</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Add Trainer
        </button>
      </div>

      {/* Search */}
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name, designation, or organisation…"
        className={inputCls}
      />

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Loading…</div>
        ) : trainers.length === 0 ? (
          <div className="py-16 text-center">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <p className="text-sm font-semibold text-gray-500">No external trainers yet</p>
            <p className="text-xs text-gray-400 mt-1">Click "Add Trainer" to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {trainers.map((t) => (
              <div key={t.id} className="flex items-center justify-between px-5 py-4 hover:bg-purple-50/30 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center text-white font-bold text-sm shrink-0">
                    {t.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">{t.name}</p>
                    <p className="text-xs text-gray-400 truncate">
                      {t.designation || "—"}{t.organization ? " · " + t.organization : ""}
                    </p>
                    <div className="flex gap-3 mt-0.5">
                      {t.email && <span className="text-xs text-blue-500">{t.email}</span>}
                      {t.phone && <span className="text-xs text-gray-500">📞 {t.phone}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-4">
                  <button
                    onClick={() => openEdit(t)}
                    className="px-3 py-1.5 text-xs font-medium bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setDeleteModal({ open: true, id: t.id, name: t.name })}
                    className="px-3 py-1.5 text-xs font-medium bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-lg" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-lg font-bold text-gray-800">{editingTrainer ? "Edit External Trainer" : "Add External Trainer"}</h2>
                  <p className="text-xs text-gray-400 mt-0.5">Fill in the trainer details below</p>
                </div>
                <button onClick={() => setShowForm(false)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 transition-colors">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <form onSubmit={handleSave} className="space-y-3">
                <div>
                  <label className={labelCls}>Full Name <span className="text-red-400">*</span></label>
                  <input type="text" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g., Dr. Amal Perera" className={inputCls} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Designation</label>
                    <input type="text" value={form.designation} onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))}
                      placeholder="e.g., Senior Consultant" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Organisation</label>
                    <input type="text" value={form.organization} onChange={(e) => setForm((p) => ({ ...p, organization: e.target.value }))}
                      placeholder="e.g., SLIM" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Email</label>
                    <input type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="trainer@example.com" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Phone</label>
                    <input type="text" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+94 77 000 0000" className={inputCls} />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Notes (optional)</label>
                  <textarea rows={2} value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Any additional information…" className={`${inputCls} resize-none`} />
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowForm(false)}
                    className="flex-1 py-3 text-sm font-semibold rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-all">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving}
                    className="flex-1 py-3 text-sm font-semibold rounded-xl bg-purple-600 hover:bg-purple-700 text-white transition-all disabled:opacity-50">
                    {saving ? "Saving…" : editingTrainer ? "Save Changes" : "Add Trainer"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteModal.open && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-md p-8">
            <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-gray-800 text-center mb-2">Delete Trainer</h3>
            <p className="text-sm text-gray-500 text-center mb-6">
              Remove <span className="font-semibold text-gray-700">"{deleteModal.name}"</span> from the external trainers list?
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteModal({ open: false, id: null, name: "" })}
                className="flex-1 py-3 text-sm font-semibold rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-all">
                Cancel
              </button>
              <button onClick={handleDelete}
                className="flex-1 py-3 text-sm font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-all">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Main TrainingManagement ───────────────────────────────────────────────────
const TrainingManagement = () => {
  const [programs, setPrograms] = useState([]);
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, programId: null, programTitle: "" });
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ type: "", status: "", search: "" });
  const [activeSection, setActiveSection] = useState("programs"); // "programs" | "external-trainers"

  const fetchPrograms = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.type) params.append("type", filters.type);
      if (filters.status) params.append("status", filters.status);
      if (filters.search) params.append("search", filters.search);
      const response = await fetch(`${API}/programs?${params}`);
      const data = await response.json();
      if (data.success) setPrograms(data.data);
      else toast.error(data.message);
    } catch {
      toast.error("Failed to fetch training programs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPrograms(); }, [filters]);

  const handleCreateProgram = async (formData) => {
    const response = await fetch(`${API}/programs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });
    const data = await response.json();
    if (data.success) {
      toast.success("Training program created successfully!");
      setShowCreateModal(false);
      fetchPrograms();
    } else {
      toast.error(data.message);
      throw new Error(data.message);
    }
  };

  const handleUpdateProgram = async (programId, updateData) => {
    try {
      const response = await fetch(`${API}/programs/${programId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updateData),
      });
      const data = await response.json();
      if (data.success) { toast.success("Program updated!"); fetchPrograms(); return true; }
      else { toast.error(data.message); return false; }
    } catch {
      toast.error("Failed to update program");
      return false;
    }
  };

  const confirmDelete = async () => {
    try {
      const response = await fetch(`${API}/programs/${deleteModal.programId}`, { method: "DELETE" });
      const data = await response.json();
      if (data.success) { toast.success("Program deleted"); fetchPrograms(); }
      else toast.error(data.message);
    } catch {
      toast.error("Failed to delete program");
    } finally {
      setDeleteModal({ isOpen: false, programId: null, programTitle: "" });
    }
  };

  return (
    <div style={{ fontFamily: "'Inter', system-ui, sans-serif" }} className="h-full flex flex-col px-6 py-6">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-5 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Training Management</h1>
          <p className="text-sm text-gray-400 mt-0.5">Manage programs, sessions, and trainers</p>
        </div>
        {activeSection === "programs" && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-all duration-200 shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            New Program
          </button>
        )}
      </div>

      {/* Section Tabs */}
      <div className="flex gap-1 mb-5 bg-gray-100 rounded-xl p-1 shrink-0 w-fit">
        {[
          { key: "programs", label: "📋 Programs" },
          { key: "external-trainers", label: "🌐 External Trainers" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveSection(tab.key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
              activeSection === tab.key
                ? "bg-white text-gray-800 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-1 pb-6">
        {activeSection === "programs" && (
          <TrainingList
            programs={programs}
            loading={loading}
            filters={filters}
            onFilterChange={setFilters}
            onSelectProgram={setSelectedProgram}
            onDeleteProgram={(id, title) =>
              setDeleteModal({ isOpen: true, programId: id, programTitle: title })
            }
          />
        )}
        {activeSection === "external-trainers" && <ExternalTrainersPanel />}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <CreateTrainingForm onSubmit={handleCreateProgram} onCancel={() => setShowCreateModal(false)} />
        </div>
      )}

      {/* Details Modal */}
      {selectedProgram && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <TrainingDetails
            program={selectedProgram}
            onUpdate={handleUpdateProgram}
            onClose={() => setSelectedProgram(null)}
            onProgramsChange={fetchPrograms}
          />
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-md p-8">
            <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-gray-800 text-center mb-2">Delete Program</h3>
            <p className="text-sm text-gray-500 text-center mb-6">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-gray-700">"{deleteModal.programTitle}"</span>? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteModal({ isOpen: false, programId: null, programTitle: "" })}
                className="flex-1 py-3 text-sm font-semibold rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 py-3 text-sm font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-all"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TrainingManagement;
