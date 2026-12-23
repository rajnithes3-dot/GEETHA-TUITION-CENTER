import {Download, FileText, Pencil, Trash2, Upload} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {ConfirmDialog} from '../../components/ConfirmDialog';
import {useApp} from '../../contexts/AppContext';
import {apiFetch, getSafeAssetUrl} from '../../services/api';

interface MaterialItem {
  id: string;
  title: string;
  description: string;
  material_type: string;
  class_id: string;
  section_id: string;
  subject_id: string;
  class_name: string;
  section_name: string;
  subject_name: string;
  file_url: string;
  file_name: string;
  file_size: number;
  publish_date: string;
  status: string;
  uploaded_by: string;
  uploaded_by_name: string;
  uploaded_by_role: string;
}

export const MaterialsModule: React.FC<{
  studentId?: string;
  teacherAllocations?: Array<{class_id: string; section_id: string; subject_id: string; class_name: string; section_name: string; subject_name: string}>;
}> = ({studentId, teacherAllocations}) => {
  const {user, bootstrap, notify} = useApp();
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState('All');

  // Upload form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [materialType, setMaterialType] = useState('Notes');
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [publishDate, setPublishDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState('Published');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Edit & Delete state
  const [editingMaterial, setEditingMaterial] = useState<MaterialItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editMaterialType, setEditMaterialType] = useState('Notes');
  const [editStatus, setEditStatus] = useState('Published');
  const [deleteTarget, setDeleteTarget] = useState<MaterialItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canUpload = user?.role === 'admin' || user?.role === 'teacher';

  const classes =
    user?.role === 'teacher' && teacherAllocations
      ? Array.from(new Map(teacherAllocations.map((a) => [a.class_id, {id: a.class_id, name: a.class_name}])).values())
      : bootstrap?.classes || [];

  const sections =
    user?.role === 'teacher' && teacherAllocations
      ? Array.from(
          new Map(
            teacherAllocations
              .filter((a) => a.class_id === classId)
              .map((a) => [a.section_id, {id: a.section_id, name: a.section_name}])
          ).values()
        )
      : (bootstrap?.sections || []).filter((s) => s.class_id === classId);

  const subjects =
    user?.role === 'teacher' && teacherAllocations
      ? Array.from(
          new Map(
            teacherAllocations
              .filter((a) => a.class_id === classId)
              .map((a) => [a.subject_id, {id: a.subject_id, name: a.subject_name}])
          ).values()
        )
      : (bootstrap?.subjects || []).filter((s) => s.class_id === classId);

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const qs = studentId ? `?studentId=${encodeURIComponent(studentId)}` : '';
      const res = await apiFetch<{materials: MaterialItem[]}>(`/api/materials${qs}`);
      setMaterials(res.materials || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load learning materials.');
    } finally {
      setLoading(false);
    }
  }, [studentId, notify]);

  useEffect(() => {
    void loadMaterials();
  }, [loadMaterials]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      notify('error', 'Please choose a PDF, document, or image file (max 10MB).');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('description', description);
      fd.append('materialType', materialType);
      fd.append('classId', classId);
      fd.append('sectionId', sectionId);
      fd.append('subjectId', subjectId);
      fd.append('publishDate', publishDate);
      fd.append('status', status);
      fd.append('file', file);

      await apiFetch('/api/materials', {method: 'POST', body: fd});
      notify('success', 'Learning material uploaded successfully.');
      setShowUpload(false);
      setTitle('');
      setDescription('');
      setFile(null);
      await loadMaterials();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleToggleStatus = async (m: MaterialItem) => {
    const next = m.status === 'Published' ? 'Draft' : 'Published';
    try {
      await apiFetch(`/api/materials/${encodeURIComponent(m.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({status: next}),
      });
      notify('success', `Material set to ${next}.`);
      await loadMaterials();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const openEditMaterial = (m: MaterialItem) => {
    setEditingMaterial(m);
    setEditTitle(m.title);
    setEditDescription(m.description || '');
    setEditMaterialType(m.material_type || 'Notes');
    setEditStatus(m.status || 'Published');
  };

  const handleSaveEditMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMaterial) return;
    try {
      await apiFetch(`/api/materials/${encodeURIComponent(editingMaterial.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          description: editDescription,
          materialType: editMaterialType,
          status: editStatus,
        }),
      });
      notify('success', `Material "${editTitle}" updated.`);
      setEditingMaterial(null);
      await loadMaterials();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update material.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/materials/${encodeURIComponent(deleteTarget.id)}`, {method: 'DELETE'});
      notify('success', `Material "${deleteTarget.title}" removed.`);
      setDeleteTarget(null);
      await loadMaterials();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to remove material.');
    } finally {
      setDeleting(false);
    }
  };

  const uniqueSubjects = Array.from(new Set(materials.map((m) => m.subject_name))).sort();
  const filtered = materials.filter((m) => subjectFilter === 'All' || m.subject_name === subjectFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Learning Materials</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            {canUpload
              ? 'Upload PDFs, notes, worksheets, question papers, and revision materials scoped by class and subject.'
              : 'Download official notes, worksheets, and study materials assigned to your class.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {uniqueSubjects.length > 0 && (
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="All">All Subjects</option>
              {uniqueSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
          {canUpload && (
            <button
              type="button"
              onClick={() => setShowUpload((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2.5 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
            >
              <Upload className="h-4 w-4" />
              <span>{showUpload ? 'Close Upload' : 'Upload Material'}</span>
            </button>
          )}
        </div>
      </div>

      {canUpload && showUpload && (
        <form onSubmit={handleUpload} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">Upload Study Material</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Material Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 4 Trigonometry Worksheet"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Category *</label>
              <select
                value={materialType}
                onChange={(e) => setMaterialType(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Notes">Subject Notes</option>
                <option value="Worksheet">Worksheet</option>
                <option value="Question Paper">Question Paper</option>
                <option value="Revision">Revision Material</option>
                <option value="Practice">Practice Questions</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Class *</label>
              <select
                required
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  setSectionId('');
                  setSubjectId('');
                }}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Select Class</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Section (Optional)</label>
              <select
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">All Sections</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    Section {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Subject *</label>
              <select
                required
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Select Subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Publish Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Published">Published Immediately</option>
                <option value="Draft">Save as Draft</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief study notes or instructions"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Upload File (PDF, DOC, DOCX, TXT, PNG, JPG · Max 10MB) *
              </label>
              <input
                type="file"
                required
                accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-xs bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowUpload(false)} className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="rounded-lg bg-[#39C95A] px-5 py-2 text-xs font-bold text-[#171717]"
            >
              {uploading ? 'Uploading...' : 'Save Material'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          Loading learning materials...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          No learning materials uploaded yet for this selection.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((m) => (
            <div key={m.id} className="rounded-xl bg-white border border-neutral-200 p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                  <span className="font-bold text-[#171717]">{m.subject_name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{m.class_name} ({m.section_name})</span>
                  <span aria-hidden="true">·</span>
                  <span>{m.material_type}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{m.publish_date}</span>
                </div>
                <h3 className="mt-2 text-base font-bold text-[#171717] flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#39C95A] shrink-0" />
                  <span>{m.title}</span>
                </h3>
                {m.description && <p className="mt-1 text-xs text-neutral-600">{m.description}</p>}
                <p className="mt-2 text-[11px] text-neutral-500">
                  Uploaded by {m.uploaded_by_name} · {m.file_name} ({Math.max(1, Math.round(m.file_size / 1024))} KB)
                  {m.status !== 'Published' && <span className="ml-2 font-bold text-[#A31C1B]">· {m.status}</span>}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-neutral-200">
                <a
                  href={getSafeAssetUrl(m.file_url)}
                  download={m.file_name}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#39C95A] hover:text-[#171717] transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>

                {canUpload && (user?.role === 'admin' || m.uploaded_by === user?.id) && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditMaterial(m)}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold text-[#171717] hover:bg-neutral-100"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus(m)}
                      className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                    >
                      {m.status === 'Published' ? 'Unpublish' : 'Publish'}
                    </button>
                    {(user?.role === 'admin' || m.status !== 'Published') && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(m)}
                        className="p-1.5 rounded-lg text-[#A31C1B] hover:bg-[#A31C1B]/10"
                        aria-label="Remove material"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Learning Material?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" (${deleteTarget.file_name}) and remove its uploaded file from storage? This action is recorded in the GTC audit log.`
            : ''
        }
        confirmLabel="Delete Material"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      {editingMaterial && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveEditMaterial}
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-neutral-200 space-y-4"
          >
            <h3 className="text-base font-bold text-[#171717]">Edit Learning Material</h3>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Title *</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Category</label>
                <select
                  value={editMaterialType}
                  onChange={(e) => setEditMaterialType(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="Notes">Subject Notes</option>
                  <option value="Worksheet">Worksheet</option>
                  <option value="Question Paper">Question Paper</option>
                  <option value="Revision">Revision Material</option>
                  <option value="Practice">Practice Questions</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="Published">Published</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMaterial(null)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
