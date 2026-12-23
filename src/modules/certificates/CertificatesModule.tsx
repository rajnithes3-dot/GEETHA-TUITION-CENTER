import {Award, Download, Pencil, Plus, Trash2} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {ConfirmDialog} from '../../components/ConfirmDialog';
import {GtcLogo} from '../../components/GtcLogo';
import {useApp} from '../../contexts/AppContext';
import {apiFetch} from '../../services/api';
import {downloadCertificatePdf} from '../../utils/pdfGenerator';

interface CertItem {
  id: string;
  cert_code: string;
  student_id: string;
  student_name: string;
  roll_number: string;
  class_name: string;
  section_name: string;
  template_type: string;
  title: string;
  description: string;
  issue_date: string;
  academic_year: string;
  issued_by: string;
}

export const CertificatesModule: React.FC = () => {
  const {user, bootstrap, resolvedLogoUrl, notify} = useApp();
  const [certs, setCerts] = useState<CertItem[]>([]);
  const [students, setStudents] = useState<Array<{id: string; full_name: string; roll_number: string; class_name?: string}>>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [previewCert, setPreviewCert] = useState<CertItem | null>(null);

  const [studentId, setStudentId] = useState('');
  const [templateType, setTemplateType] = useState('Academic Excellence');
  const [title, setTitle] = useState('Certificate of Academic Excellence');
  const [description, setDescription] = useState(
    'In recognition of outstanding dedication, conceptual clarity, and exemplary academic achievement at Geetha Tuition Centre.'
  );
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [editingCert, setEditingCert] = useState<CertItem | null>(null);
  const [editTemplateType, setEditTemplateType] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editIssueDate, setEditIssueDate] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CertItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{certificates: CertItem[]}>('/api/certificates');
      setCerts(res.certificates || []);
      if (user?.role === 'admin') {
        const sRes = await apiFetch<{students: Array<{id: string; full_name: string; roll_number: string; class_name?: string}>}>('/api/students');
        setStudents(sRes.students || []);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load certificates.');
    } finally {
      setLoading(false);
    }
  }, [user?.role, notify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/certificates', {
        method: 'POST',
        body: JSON.stringify({studentId, templateType, title, description, issueDate}),
      });
      notify('success', 'Official GTC certificate generated and issued.');
      setShowCreate(false);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to issue certificate.');
    }
  };

  const openEditCert = (c: CertItem) => {
    setEditingCert(c);
    setEditTemplateType(c.template_type);
    setEditTitle(c.title);
    setEditDescription(c.description);
    setEditIssueDate(c.issue_date);
  };

  const handleSaveEditCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCert) return;
    try {
      await apiFetch(`/api/certificates/${encodeURIComponent(editingCert.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          templateType: editTemplateType,
          title: editTitle,
          description: editDescription,
          issueDate: editIssueDate,
        }),
      });
      notify('success', `Certificate ${editingCert.cert_code} updated.`);
      setEditingCert(null);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update certificate.');
    }
  };

  const handleDeleteCert = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/certificates/${encodeURIComponent(deleteTarget.id)}`, {method: 'DELETE'});
      notify('success', `Certificate ${deleteTarget.cert_code} deleted.`);
      if (previewCert?.id === deleteTarget.id) setPreviewCert(null);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to delete certificate.');
    } finally {
      setDeleting(false);
    }
  };

  const inst = bootstrap?.institution;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Certificates</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Official GTC certificates branded with the permanent GTC logo and authorized signature.
          </p>
        </div>
        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]"
          >
            <Plus className="h-4 w-4" />
            <span>{showCreate ? 'Close Form' : 'Create Certificate'}</span>
          </button>
        )}
      </div>

      {user?.role === 'admin' && showCreate && (
        <form onSubmit={handleIssue} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">Generate Official GTC Certificate</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Select Student *</label>
              <select
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Choose Student</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} (Roll {s.roll_number} · {s.class_name || ''})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Certificate Template</label>
              <select
                value={templateType}
                onChange={(e) => {
                  setTemplateType(e.target.value);
                  setTitle(`Certificate of ${e.target.value}`);
                }}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Academic Excellence">Academic Excellence</option>
                <option value="Merit">Merit & Distinction</option>
                <option value="Course Completion">Course Completion</option>
                <option value="Participation">Academic Participation</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Issue Date *</label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Certificate Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Citation Text *</label>
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-lg bg-[#39C95A] px-5 py-2 text-xs font-bold text-[#171717]">
            Issue & Save Certificate
          </button>
        </form>
      )}

      {previewCert && inst && (
        <div className="rounded-2xl bg-white border-4 border-[#171717] p-8 text-center space-y-4 shadow-md">
          <div className="flex justify-center">
            <GtcLogo size="lg" />
          </div>
          <p className="text-lg font-extrabold tracking-wide text-[#171717] uppercase">{inst.name}</p>
          <p className="text-xs text-neutral-500">{inst.tagline}</p>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#A31C1B] pt-2">{previewCert.title}</h2>
          <p className="text-xs text-neutral-500">This certificate is proudly presented to</p>
          <p className="text-2xl font-extrabold text-[#171717]">{previewCert.student_name}</p>
          <p className="text-xs font-mono text-neutral-500">
            Class {previewCert.class_name} {previewCert.section_name} · Academic Year {previewCert.academic_year}
          </p>
          <p className="text-sm text-neutral-700 max-w-xl mx-auto leading-relaxed">{previewCert.description}</p>
          <div className="pt-6 flex flex-wrap items-end justify-between gap-4 border-t border-neutral-200 max-w-2xl mx-auto text-xs">
            <div className="text-left font-mono text-neutral-500">
              <p>Certificate No: {previewCert.cert_code}</p>
              <p>Issued: {previewCert.issue_date}</p>
            </div>
            <div className="text-right">
              <p className="font-serif italic text-2xl font-bold text-[#171717]">{inst.authorizedSignature || 'GEETHA'}</p>
              <p className="text-[10px] font-bold uppercase text-neutral-500 border-t border-[#171717] pt-1">
                Authorized Signature · GTC
              </p>
            </div>
          </div>
          <div className="pt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                void downloadCertificatePdf({
                  institution: inst,
                  logoUrl: resolvedLogoUrl,
                  certCode: previewCert.cert_code,
                  studentName: previewCert.student_name,
                  className: previewCert.class_name,
                  sectionName: previewCert.section_name,
                  title: previewCert.title,
                  templateType: previewCert.template_type,
                  description: previewCert.description,
                  issueDate: previewCert.issue_date,
                  academicYear: previewCert.academic_year,
                })
              }
              className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]"
            >
              <Download className="h-4 w-4" />
              <span>Download A4 PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewCert(null)}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          Loading certificates...
        </div>
      ) : certs.length === 0 ? (
        <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          No certificates issued yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {certs.map((c) => (
            <div key={c.id} className="rounded-xl bg-white border border-neutral-200 p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-neutral-500">
                  {c.cert_code} · {c.issue_date}
                </p>
                <h3 className="mt-1 text-base font-bold text-[#171717] flex items-center gap-2">
                  <Award className="h-4 w-4 text-[#A31C1B]" />
                  <span>{c.title}</span>
                </h3>
                <p className="text-xs text-neutral-600 mt-0.5">
                  {c.student_name} ({c.class_name} {c.section_name})
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewCert(c)}
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-[#171717]"
                >
                  Preview
                </button>
                {inst && (
                  <button
                    type="button"
                    onClick={() =>
                      void downloadCertificatePdf({
                        institution: inst,
                        logoUrl: resolvedLogoUrl,
                        certCode: c.cert_code,
                        studentName: c.student_name,
                        className: c.class_name,
                        sectionName: c.section_name,
                        title: c.title,
                        templateType: c.template_type,
                        description: c.description,
                        issueDate: c.issue_date,
                        academicYear: c.academic_year,
                      })
                    }
                    className="rounded-lg bg-[#171717] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#39C95A] hover:text-[#171717] transition"
                  >
                    PDF
                  </button>
                )}
                {user?.role === 'admin' && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditCert(c)}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold text-[#171717] hover:bg-neutral-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(c)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#A31C1B]/40 px-2.5 py-1.5 text-xs font-semibold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
                      aria-label="Delete certificate"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Issued Certificate?"
        description={
          deleteTarget
            ? `Permanently delete certificate ${deleteTarget.cert_code} ("${deleteTarget.title}" issued to ${deleteTarget.student_name})? This action is recorded in the GTC audit log.`
            : ''
        }
        confirmLabel="Delete Certificate"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDeleteCert()}
        onCancel={() => setDeleteTarget(null)}
      />

      {user?.role === 'admin' && editingCert && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveEditCert}
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-neutral-200 space-y-4"
          >
            <h3 className="text-base font-bold text-[#171717]">Edit Certificate ({editingCert.cert_code})</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Template</label>
                <select
                  value={editTemplateType}
                  onChange={(e) => setEditTemplateType(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="Academic Excellence">Academic Excellence</option>
                  <option value="Merit">Merit & Distinction</option>
                  <option value="Course Completion">Course Completion</option>
                  <option value="Participation">Academic Participation</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Issue Date *</label>
                <input
                  type="date"
                  required
                  value={editIssueDate}
                  onChange={(e) => setEditIssueDate(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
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
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Citation Text *</label>
              <textarea
                required
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCert(null)}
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
