import {
  BookOpen,
  Briefcase,
  Cake,
  Database,
  Link2,
  Pencil,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {ConfirmDialog} from '../../components/ConfirmDialog';
import {useApp} from '../../contexts/AppContext';
import {apiFetch, getSafeAssetUrl} from '../../services/api';

// ============================================================================
// 1. ADMIN DASHBOARD
// ============================================================================
export const AdminDashboardView: React.FC<{onNavigate: (tab: string) => void}> = ({onNavigate}) => {
  const {notify} = useApp();
  const [summary, setSummary] = useState<{
    stats: Record<string, number>;
    todayBirthdays: Array<Record<string, string>>;
    recentAnnouncements: Array<Record<string, string>>;
    recentActivities: Array<Record<string, string>>;
  } | null>(null);
  const [health, setHealth] = useState<{connected: boolean; latencyMs?: number; engine?: string; error?: string} | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<typeof summary>('/api/dashboard/summary'),
      apiFetch<typeof health>('/api/health'),
    ])
      .then(([s, h]) => {
        setSummary(s);
        setHealth(h);
      })
      .catch((err) => notify('error', err instanceof Error ? err.message : 'Unable to load dashboard.'));
  }, [notify]);

  const st = summary?.stats || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Admin Control Dashboard</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Real-time metrics, pending actions, today&apos;s birthdays, and live centralized database health.
          </p>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-xs flex items-center gap-2">
          <Database className={`h-3.5 w-3.5 ${health?.connected ? 'text-[#25A444]' : 'text-[#A31C1B]'}`} />
          <span className="font-semibold text-[#171717]">
            {health?.connected ? `Database Connected (${health.latencyMs}ms)` : 'Verifying Database...'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {label: 'Total Students', value: st.totalStudents ?? 0, tab: 'student_management'},
          {label: 'Total Teachers', value: st.totalTeachers ?? 0, tab: 'teacher_management'},
          {label: 'Total Parents', value: st.totalParents ?? 0, tab: 'parent_management'},
          {label: 'Active Classes', value: st.activeClasses ?? 0, tab: 'class_management'},
          {label: "Today's Present", value: `${st.todayPresent ?? 0}/${st.todayMarked ?? 0}`, tab: 'attendance'},
          {label: 'Pending Leaves', value: st.pendingLeaves ?? 0, tab: 'leave_management', alert: (st.pendingLeaves ?? 0) > 0},
          {label: 'Pending Admissions', value: st.pendingAdmissions ?? 0, tab: 'admissions', alert: (st.pendingAdmissions ?? 0) > 0},
          {label: 'Marks Awaiting Verify', value: st.pendingMarks ?? 0, tab: 'marks', alert: (st.pendingMarks ?? 0) > 0},
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigate(card.tab)}
            className="text-left rounded-xl bg-white border border-neutral-200 p-4 hover:border-[#39C95A] transition"
          >
            <p className="text-xs text-neutral-500">{card.label}</p>
            <p className={`mt-1.5 text-2xl font-extrabold font-mono tabular-nums ${card.alert ? 'text-[#A31C1B]' : 'text-[#171717]'}`}>
              {card.value}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-[#25A444]">Open module →</p>
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl bg-white border border-neutral-200 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#171717] flex items-center gap-2">
              <Cake className="h-4 w-4 text-[#39C95A]" />
              <span>Today&apos;s Birthdays</span>
            </h2>
            <button type="button" onClick={() => onNavigate('birthday_management')} className="text-xs font-semibold text-[#25A444]">
              Manage →
            </button>
          </div>
          {!summary?.todayBirthdays?.length ? (
            <p className="mt-4 text-xs text-neutral-500">No active student birthdays today.</p>
          ) : (
            <ul className="mt-3 divide-y divide-neutral-200">
              {summary.todayBirthdays.map((b) => (
                <li key={b.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#171717]">{b.full_name}</p>
                    <p className="text-neutral-500">
                      {b.class_name} {b.section_name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('birthday_management')}
                    className="rounded bg-[#39C95A] px-2.5 py-1 text-[11px] font-bold text-[#171717]"
                  >
                    Card
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-4 rounded-xl bg-white border border-neutral-200 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#171717]">Recent Announcements</h2>
            <button type="button" onClick={() => onNavigate('announcements')} className="text-xs font-semibold text-[#25A444]">
              All →
            </button>
          </div>
          {!summary?.recentAnnouncements?.length ? (
            <p className="mt-4 text-xs text-neutral-500">No published announcements yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-neutral-200">
              {summary.recentAnnouncements.map((a) => (
                <li key={a.id} className="py-2.5">
                  <p className="text-xs font-bold text-[#171717] truncate">{a.title}</p>
                  <p className="text-[11px] text-neutral-500">
                    {a.audience} · {a.publish_date}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-4 rounded-xl bg-white border border-neutral-200 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#171717]">Recent Audit Activities</h2>
            <button type="button" onClick={() => onNavigate('database_management')} className="text-xs font-semibold text-[#25A444]">
              Logs →
            </button>
          </div>
          {!summary?.recentActivities?.length ? (
            <p className="mt-4 text-xs text-neutral-500">Audit events will appear as operations occur.</p>
          ) : (
            <ul className="mt-3 divide-y divide-neutral-200 text-xs">
              {summary.recentActivities.map((log) => (
                <li key={log.id} className="py-2">
                  <p className="font-mono text-[11px] font-semibold text-[#171717]">{log.action}</p>
                  <p className="text-[11px] text-neutral-500">
                    {log.actor_name} ({log.actor_role}) · {new Date(log.created_at).toLocaleTimeString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. ONLINE ADMISSIONS & ENQUIRIES MANAGER (Edit, Review, Convert & Delete)
// ============================================================================
export const AdminAdmissionsView: React.FC = () => {
  const {bootstrap, notify} = useApp();
  const [applications, setApplications] = useState<Array<Record<string, unknown>>>([]);
  const [enquiries, setEnquiries] = useState<Array<Record<string, string>>>([]);
  const [tab, setTab] = useState<'applications' | 'enquiries'>('applications');
  const [convertingApp, setConvertingApp] = useState<Record<string, unknown> | null>(null);
  const [editingApp, setEditingApp] = useState<{
    id: string;
    applicationCode: string;
    studentName: string;
    applyingClass: string;
    parentName: string;
    parentMobile: string;
    address: string;
    status: string;
    adminNotes: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{type: 'application' | 'enquiry'; id: string; label: string} | null>(null);

  const [convClassId, setConvClassId] = useState('');
  const [convSectionId, setConvSectionId] = useState('');
  const [convRoll, setConvRoll] = useState('');
  const [convStuUser, setConvStuUser] = useState('');
  const [convStuPass, setConvStuPass] = useState('');
  const [convParUser, setConvParUser] = useState('');
  const [convParPass, setConvParPass] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{applications: Array<Record<string, unknown>>; enquiries: Array<Record<string, string>>}>('/api/admissions');
      setApplications(res.applications || []);
      setEnquiries(res.enquiries || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load admissions.');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/admissions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({status}),
      });
      notify('success', `Application updated to ${status}.`);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleSaveEditApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApp) return;
    try {
      await apiFetch(`/api/admissions/${encodeURIComponent(editingApp.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          studentName: editingApp.studentName,
          applyingClass: editingApp.applyingClass,
          parentName: editingApp.parentName,
          parentMobile: editingApp.parentMobile,
          address: editingApp.address,
          status: editingApp.status,
          adminNotes: editingApp.adminNotes,
        }),
      });
      notify('success', `Application ${editingApp.applicationCode} updated.`);
      setEditingApp(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to update application.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const endpoint =
        deleteTarget.type === 'application'
          ? `/api/admissions/${encodeURIComponent(deleteTarget.id)}`
          : `/api/enquiries/${encodeURIComponent(deleteTarget.id)}`;
      await apiFetch(endpoint, {method: 'DELETE'});
      notify('success', `${deleteTarget.label} deleted and recorded in audit log.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Delete failed.');
      setDeleteTarget(null);
    }
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertingApp) return;
    try {
      await apiFetch(`/api/admissions/${encodeURIComponent(String(convertingApp.id))}/convert`, {
        method: 'POST',
        body: JSON.stringify({
          classId: convClassId,
          sectionId: convSectionId,
          rollNumber: convRoll,
          studentUsername: convStuUser,
          studentPassword: convStuPass,
          parentUsername: convParUser || undefined,
          parentPassword: convParPass || undefined,
        }),
      });
      notify('success', 'Official Student & Parent accounts created and linked.');
      setConvertingApp(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Conversion failed.');
    }
  };

  const classes = bootstrap?.classes || [];
  const sections = (bootstrap?.sections || []).filter((s) => s.class_id === convClassId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Online Admissions &amp; Enquiries</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Review, edit, approve, convert into official accounts, or delete admission applications and public enquiries.
          </p>
        </div>
        <div className="inline-flex p-1 bg-neutral-200/80 rounded-lg gap-1">
          <button
            type="button"
            onClick={() => setTab('applications')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${tab === 'applications' ? 'bg-[#171717] text-white' : 'text-neutral-700'}`}
          >
            Applications ({applications.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('enquiries')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${tab === 'enquiries' ? 'bg-[#171717] text-white' : 'text-neutral-700'}`}
          >
            Enquiries ({enquiries.length})
          </button>
        </div>
      </div>

      {editingApp && (
        <form onSubmit={handleSaveEditApp} className="rounded-xl bg-white border-2 border-[#39C95A] p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#171717]">Edit Application: {editingApp.applicationCode}</h2>
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <input required value={editingApp.studentName} onChange={(e) => setEditingApp({...editingApp, studentName: e.target.value})} placeholder="Student Name" className="rounded-lg border border-neutral-300 px-3 py-2" />
            <input required value={editingApp.applyingClass} onChange={(e) => setEditingApp({...editingApp, applyingClass: e.target.value})} placeholder="Applying Class" className="rounded-lg border border-neutral-300 px-3 py-2" />
            <select value={editingApp.status} onChange={(e) => setEditingApp({...editingApp, status: e.target.value})} className="rounded-lg border border-neutral-300 px-3 py-2 bg-white">
              {['Pending', 'Reviewed', 'Contacted', 'Approved', 'Rejected', 'Enrolled'].map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <input required value={editingApp.parentName} onChange={(e) => setEditingApp({...editingApp, parentName: e.target.value})} placeholder="Parent Name" className="rounded-lg border border-neutral-300 px-3 py-2" />
            <input required value={editingApp.parentMobile} onChange={(e) => setEditingApp({...editingApp, parentMobile: e.target.value})} placeholder="Parent Mobile" className="rounded-lg border border-neutral-300 px-3 py-2 font-mono" />
            <input value={editingApp.address} onChange={(e) => setEditingApp({...editingApp, address: e.target.value})} placeholder="Address" className="rounded-lg border border-neutral-300 px-3 py-2" />
            <input value={editingApp.adminNotes} onChange={(e) => setEditingApp({...editingApp, adminNotes: e.target.value})} placeholder="Admin Notes" className="sm:col-span-3 rounded-lg border border-neutral-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingApp(null)} className="rounded-lg border border-neutral-300 px-4 py-1.5 text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-[#39C95A] px-4 py-1.5 text-xs font-bold text-[#171717]">
              Save Application
            </button>
          </div>
        </form>
      )}

      {convertingApp && (
        <form onSubmit={handleConvert} className="rounded-xl bg-white border-2 border-[#39C95A] p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">
            Enroll Approved Applicant: {String(convertingApp.student_name)} ({String(convertingApp.application_code)})
          </h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <select
              required
              value={convClassId}
              onChange={(e) => {
                setConvClassId(e.target.value);
                setConvSectionId('');
              }}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Select Class *</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select required value={convSectionId} onChange={(e) => setConvSectionId(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white">
              <option value="">Select Section *</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>Section {s.name}</option>
              ))}
            </select>
            <input type="text" required value={convRoll} onChange={(e) => setConvRoll(e.target.value)} placeholder="Official Roll No. *" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <input type="text" required value={convStuUser} onChange={(e) => setConvStuUser(e.target.value)} placeholder="Student Login ID *" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <input type="password" required minLength={6} value={convStuPass} onChange={(e) => setConvStuPass(e.target.value)} placeholder="Student Password *" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-200">
            <input type="text" value={convParUser} onChange={(e) => setConvParUser(e.target.value)} placeholder="Parent Login ID (optional)" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <input type="password" minLength={6} value={convParPass} onChange={(e) => setConvParPass(e.target.value)} placeholder="Parent Password" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConvertingApp(null)} className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-[#39C95A] px-5 py-2 text-xs font-bold text-[#171717]">
              Create Official Student &amp; Parent Record
            </button>
          </div>
        </form>
      )}

      {tab === 'applications' ? (
        <div className="space-y-4">
          {applications.length === 0 ? (
            <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
              No online admission applications submitted yet.
            </div>
          ) : (
            applications.map((a) => (
              <div key={String(a.id)} className="rounded-xl bg-white border border-neutral-200 p-5 flex flex-col lg:flex-row justify-between gap-4">
                <div className="flex items-start gap-4">
                  {a.photo_url ? (
                    <img src={getSafeAssetUrl(String(a.photo_url))} alt={String(a.student_name)} className="h-14 w-14 rounded-lg object-cover border border-neutral-200 shrink-0" />
                  ) : null}
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-neutral-500">
                      <span className="font-mono font-bold text-[#171717]">{String(a.application_code)}</span>
                      <span>·</span>
                      <span>Applying: <strong>{String(a.applying_class)}</strong></span>
                      <span>·</span>
                      <span className={`font-bold ${a.status === 'Approved' || a.status === 'Enrolled' ? 'text-[#25A444]' : a.status === 'Rejected' ? 'text-[#A31C1B]' : 'text-[#171717]'}`}>
                        {String(a.status)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#171717]">{String(a.student_name)}</h3>
                    <p className="text-neutral-600">
                      Parent: {String(a.parent_name)} ({String(a.parent_mobile)})
                    </p>
                    <p className="text-neutral-500">Address: {String(a.address || '—')}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingApp({
                        id: String(a.id),
                        applicationCode: String(a.application_code),
                        studentName: String(a.student_name),
                        applyingClass: String(a.applying_class),
                        parentName: String(a.parent_name),
                        parentMobile: String(a.parent_mobile),
                        address: String(a.address || ''),
                        status: String(a.status),
                        adminNotes: String(a.admin_notes || ''),
                      })
                    }
                    className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-50"
                  >
                    Edit
                  </button>
                  {a.status !== 'Enrolled' && (
                    <>
                      <button type="button" onClick={() => void updateStatus(String(a.id), 'Approved')} className="rounded-lg bg-[#39C95A] px-3 py-1.5 text-xs font-bold text-[#171717]">
                        Approve
                      </button>
                      {a.status === 'Approved' && (
                        <button type="button" onClick={() => setConvertingApp(a)} className="rounded-lg bg-[#171717] px-3.5 py-1.5 text-xs font-bold text-[#39C95A]">
                          Enroll →
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        type: 'application',
                        id: String(a.id),
                        label: `Application ${String(a.application_code)} (${String(a.student_name)})`,
                      })
                    }
                    className="rounded-lg border border-[#A31C1B] px-3 py-1.5 text-xs font-semibold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-white border border-neutral-200 divide-y divide-neutral-200">
          {enquiries.length === 0 ? (
            <div className="p-10 text-center text-sm text-neutral-500">No public enquiries yet.</div>
          ) : (
            enquiries.map((e) => (
              <div key={e.id} className="p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-bold text-sm text-[#171717]">
                    {e.name} · <span className="font-mono">{e.mobile}</span>
                  </p>
                  <p className="text-neutral-600 mt-1">{e.message}</p>
                  <p className="text-neutral-400 mt-1">
                    {e.applying_class ? `Class: ${e.applying_class} · ` : ''}Status: {e.status}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {e.status !== 'Closed' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/enquiries/${encodeURIComponent(e.id)}`, {
                          method: 'PATCH',
                          body: JSON.stringify({status: e.status === 'New' ? 'Contacted' : 'Closed'}),
                        });
                        await load();
                      }}
                      className="rounded-lg bg-[#171717] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Mark {e.status === 'New' ? 'Contacted' : 'Closed'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({type: 'enquiry', id: e.id, label: `Enquiry from ${e.name}`})}
                    className="rounded-lg border border-[#A31C1B] px-3 py-1.5 text-xs font-semibold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Confirm Deletion"
        description={`Permanently delete ${deleteTarget?.label || ''}? Any associated admission photograph will also be removed and this deletion will be logged in the audit trail.`}
        confirmLabel="Delete Permanently"
        variant="danger"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

// ============================================================================
// 3. CLASS, SECTION & SUBJECT MANAGEMENT (Full Create, Edit & Safe Delete)
// ============================================================================
export const AdminClassesView: React.FC = () => {
  const {bootstrap, refreshBootstrap, notify} = useApp();
  const [className, setClassName] = useState('');
  const [classDesc, setClassDesc] = useState('');
  const [secClassId, setSecClassId] = useState('');
  const [secName, setSecName] = useState('');
  const [subClassId, setSubClassId] = useState('');
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');

  const [editItem, setEditItem] = useState<{
    kind: 'class' | 'section' | 'subject';
    id: string;
    name: string;
    extra: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'class' | 'section' | 'subject';
    id: string;
    label: string;
  } | null>(null);

  const classes = bootstrap?.classes || [];
  const sections = bootstrap?.sections || [];
  const subjects = bootstrap?.subjects || [];

  const createClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/classes', {method: 'POST', body: JSON.stringify({name: className, description: classDesc})});
      notify('success', `Class "${className}" created.`);
      setClassName('');
      setClassDesc('');
      await refreshBootstrap();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to create class.');
    }
  };

  const createSection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/sections', {method: 'POST', body: JSON.stringify({classId: secClassId, name: secName})});
      notify('success', `Section "${secName}" added.`);
      setSecName('');
      await refreshBootstrap();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to add section.');
    }
  };

  const createSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/subjects', {method: 'POST', body: JSON.stringify({classId: subClassId, name: subName, code: subCode})});
      notify('success', `Subject "${subName}" added.`);
      setSubName('');
      setSubCode('');
      await refreshBootstrap();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to add subject.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    try {
      if (editItem.kind === 'class') {
        await apiFetch(`/api/classes/${encodeURIComponent(editItem.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({name: editItem.name, description: editItem.extra}),
        });
      } else if (editItem.kind === 'section') {
        await apiFetch(`/api/sections/${encodeURIComponent(editItem.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({name: editItem.name}),
        });
      } else {
        await apiFetch(`/api/subjects/${encodeURIComponent(editItem.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({name: editItem.name, code: editItem.extra}),
        });
      }
      notify('success', `${editItem.kind.charAt(0).toUpperCase() + editItem.kind.slice(1)} updated.`);
      setEditItem(null);
      await refreshBootstrap();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const pathMap = {class: '/api/classes/', section: '/api/sections/', subject: '/api/subjects/'};
      await apiFetch(`${pathMap[deleteTarget.kind]}${encodeURIComponent(deleteTarget.id)}`, {method: 'DELETE'});
      notify('success', `${deleteTarget.label} deleted.`);
      setDeleteTarget(null);
      await refreshBootstrap();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Delete blocked or failed.');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#171717]">Class, Section &amp; Subject Management</h1>
        <p className="text-xs text-neutral-500 mt-0.5">
          Create, edit, or safely delete classes, sections, and subjects. Classes with enrolled active students are protected from accidental deletion.
        </p>
      </div>

      {editItem && (
        <form onSubmit={handleSaveEdit} className="rounded-xl bg-white border-2 border-[#39C95A] p-5 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-semibold text-neutral-600 mb-1 capitalize">Edit {editItem.kind} Name</label>
            <input required value={editItem.name} onChange={(e) => setEditItem({...editItem, name: e.target.value})} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs" />
          </div>
          {editItem.kind !== 'section' && (
            <div className="flex-1 min-w-[180px]">
              <label className="block text-xs font-semibold text-neutral-600 mb-1">
                {editItem.kind === 'class' ? 'Description' : 'Subject Code'}
              </label>
              <input value={editItem.extra} onChange={(e) => setEditItem({...editItem, extra: e.target.value})} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs" />
            </div>
          )}
          <button type="submit" className="rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]">
            Save
          </button>
          <button type="button" onClick={() => setEditItem(null)} className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-semibold">
            Cancel
          </button>
        </form>
      )}

      <div className="grid lg:grid-cols-3 gap-5">
        <form onSubmit={createClass} className="rounded-xl bg-white border border-neutral-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#171717] flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#39C95A]" />
            <span>Add New Class</span>
          </h2>
          <input type="text" required value={className} onChange={(e) => setClassName(e.target.value)} placeholder="e.g. Class 10" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          <input type="text" value={classDesc} onChange={(e) => setClassDesc(e.target.value)} placeholder="Description (e.g. CBSE / State Board)" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-[#39C95A] py-2 text-xs font-bold text-[#171717]">
            Create Class
          </button>
        </form>

        <form onSubmit={createSection} className="rounded-xl bg-white border border-neutral-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#171717]">Add Section to Class</h2>
          <select required value={secClassId} onChange={(e) => setSecClassId(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white">
            <option value="">Select Class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input type="text" required value={secName} onChange={(e) => setSecName(e.target.value)} placeholder="Section Name (e.g. A, B, Morning)" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-[#171717] py-2 text-xs font-bold text-white">
            Add Section
          </button>
        </form>

        <form onSubmit={createSubject} className="rounded-xl bg-white border border-neutral-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#171717]">Add Subject to Class</h2>
          <select required value={subClassId} onChange={(e) => setSubClassId(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white">
            <option value="">Select Class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <div className="grid grid-cols-3 gap-2">
            <input type="text" required value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="Mathematics" className="col-span-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            <input type="text" value={subCode} onChange={(e) => setSubCode(e.target.value)} placeholder="Code" className="rounded-lg border border-neutral-300 px-2 py-2 text-sm font-mono" />
          </div>
          <button type="submit" className="w-full rounded-lg bg-[#171717] py-2 text-xs font-bold text-white">
            Add Subject
          </button>
        </form>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {classes.map((c) => {
          const cSecs = sections.filter((s) => s.class_id === c.id);
          const cSubs = subjects.filter((s) => s.class_id === c.id);
          return (
            <div key={c.id} className="rounded-xl bg-white border border-neutral-200 p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#171717]">{c.name}</h3>
                  <p className="text-xs text-neutral-500">{c.description || c.academic_year}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditItem({kind: 'class', id: c.id, name: c.name, extra: c.description || ''})}
                    className="p-1 text-neutral-600 hover:text-[#25A444]"
                    aria-label={`Edit ${c.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({kind: 'class', id: c.id, label: `Class "${c.name}"`})}
                    className="p-1 text-[#A31C1B]"
                    aria-label={`Delete ${c.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="text-xs text-neutral-600 pt-2 border-t border-neutral-200 space-y-2">
                <div>
                  <p className="font-semibold text-[#171717] mb-1">Sections ({cSecs.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {cSecs.length === 0 ? (
                      <span className="text-neutral-400">None yet</span>
                    ) : (
                      cSecs.map((s) => (
                        <span key={s.id} className="inline-flex items-center gap-1.5 rounded border border-neutral-200 bg-[#F8FAFC] px-2 py-0.5 font-medium">
                          <span>Sec {s.name}</span>
                          <button type="button" onClick={() => setEditItem({kind: 'section', id: s.id, name: s.name, extra: ''})} className="text-neutral-500 hover:text-[#25A444]">
                            <Pencil className="h-2.5 w-2.5" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget({kind: 'section', id: s.id, label: `Section "${s.name}" of ${c.name}`})} className="text-[#A31C1B]">
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <p className="font-semibold text-[#171717] mb-1">Subjects ({cSubs.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {cSubs.length === 0 ? (
                      <span className="text-neutral-400">None yet</span>
                    ) : (
                      cSubs.map((sub) => (
                        <span key={sub.id} className="inline-flex items-center gap-1.5 rounded border border-neutral-200 bg-[#F8FAFC] px-2 py-0.5 font-medium">
                          <span>{sub.name}</span>
                          <button type="button" onClick={() => setEditItem({kind: 'subject', id: sub.id, name: sub.name, extra: sub.code || ''})} className="text-neutral-500 hover:text-[#25A444]">
                            <Pencil className="h-2.5 w-2.5" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget({kind: 'subject', id: sub.id, label: `Subject "${sub.name}"`})} className="text-[#A31C1B]">
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Confirm Academic Structure Deletion"
        description={`Delete ${deleteTarget?.label || ''}? Active students or referenced exams are protected automatically. This action will be recorded in the audit log.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

// ============================================================================
// 4. STUDENT MANAGEMENT (View, Edit, Archive/Restore & Deliberate Delete)
// ============================================================================
export const AdminStudentsView: React.FC = () => {
  const {bootstrap, notify} = useApp();
  const [students, setStudents] = useState<Array<Record<string, unknown>>>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [showAdd, setShowAdd] = useState(false);

  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [parentContact, setParentContact] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);

  const [editStudent, setEditStudent] = useState<{
    id: string;
    fullName: string;
    rollNumber: string;
    dob: string;
    gender: string;
    classId: string;
    sectionId: string;
    parentContact: string;
    address: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, unknown> | null>(null);

  const classes = bootstrap?.classes || [];
  const sections = (bootstrap?.sections || []).filter((s) => s.class_id === classId);
  const editSections = (bootstrap?.sections || []).filter((s) => s.class_id === (editStudent?.classId || ''));

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{students: Array<Record<string, unknown>>}>('/api/students');
      setStudents(res.students || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load students.');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('fullName', fullName);
      fd.append('rollNumber', rollNumber);
      fd.append('dob', dob);
      fd.append('gender', gender);
      fd.append('classId', classId);
      fd.append('sectionId', sectionId);
      fd.append('parentContact', parentContact);
      fd.append('username', username);
      fd.append('password', password);
      if (photo) fd.append('photo', photo);
      await apiFetch('/api/students', {method: 'POST', body: fd});
      notify('success', `Official student record created for ${fullName}.`);
      setShowAdd(false);
      setFullName('');
      setRollNumber('');
      setDob('');
      setUsername('');
      setPassword('');
      setPhoto(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to add student.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudent) return;
    try {
      await apiFetch(`/api/students/${encodeURIComponent(editStudent.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editStudent.fullName,
          rollNumber: editStudent.rollNumber,
          dob: editStudent.dob,
          gender: editStudent.gender,
          classId: editStudent.classId,
          sectionId: editStudent.sectionId,
          parentContact: editStudent.parentContact,
          address: editStudent.address,
          historyNote: 'Profile details edited by Admin',
        }),
      });
      notify('success', `Student "${editStudent.fullName}" updated.`);
      setEditStudent(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save student changes.');
    }
  };

  const updateStudent = async (id: string, payload: Record<string, unknown>, msg: string) => {
    try {
      await apiFetch(`/api/students/${encodeURIComponent(id)}`, {method: 'PATCH', body: JSON.stringify(payload)});
      notify('success', msg);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const confirmDeleteStudent = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/students/${encodeURIComponent(String(deleteTarget.id))}?force=true`, {method: 'DELETE'});
      notify('success', `Student "${String(deleteTarget.full_name)}" permanently deleted and logged in audit trail.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Delete failed.');
      setDeleteTarget(null);
    }
  };

  const filtered = students.filter((s) => {
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    const q = search.toLowerCase();
    const matchesQuery =
      !q ||
      String(s.full_name).toLowerCase().includes(q) ||
      String(s.student_code).toLowerCase().includes(q) ||
      String(s.roll_number).toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Student Management</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Create, edit, archive/restore, or permanently delete official student records.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]"
        >
          <UserPlus className="h-4 w-4" />
          <span>{showAdd ? 'Close Form' : 'Add Official Student'}</span>
        </button>
      </div>

      {editStudent && (
        <form onSubmit={handleSaveEdit} className="rounded-xl bg-white border-2 border-[#39C95A] p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">Edit Student Record: {editStudent.fullName}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <input required value={editStudent.fullName} onChange={(e) => setEditStudent({...editStudent, fullName: e.target.value})} placeholder="Full Name *" className="rounded-lg border border-neutral-300 px-3 py-2" />
            <input required value={editStudent.rollNumber} onChange={(e) => setEditStudent({...editStudent, rollNumber: e.target.value})} placeholder="Roll Number *" className="rounded-lg border border-neutral-300 px-3 py-2 font-mono" />
            <input type="date" value={editStudent.dob} onChange={(e) => setEditStudent({...editStudent, dob: e.target.value})} className="rounded-lg border border-neutral-300 px-3 py-2 font-mono" />
            <select value={editStudent.gender} onChange={(e) => setEditStudent({...editStudent, gender: e.target.value})} className="rounded-lg border border-neutral-300 px-3 py-2 bg-white">
              <option value="">Gender</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
            <select
              required
              value={editStudent.classId}
              onChange={(e) => setEditStudent({...editStudent, classId: e.target.value, sectionId: ''})}
              className="rounded-lg border border-neutral-300 px-3 py-2 bg-white"
            >
              <option value="">Select Class *</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select required value={editStudent.sectionId} onChange={(e) => setEditStudent({...editStudent, sectionId: e.target.value})} className="rounded-lg border border-neutral-300 px-3 py-2 bg-white">
              <option value="">Select Section *</option>
              {editSections.map((s) => (
                <option key={s.id} value={s.id}>Section {s.name}</option>
              ))}
            </select>
            <input value={editStudent.parentContact} onChange={(e) => setEditStudent({...editStudent, parentContact: e.target.value})} placeholder="Parent Contact" className="rounded-lg border border-neutral-300 px-3 py-2 font-mono" />
            <input value={editStudent.address} onChange={(e) => setEditStudent({...editStudent, address: e.target.value})} placeholder="Address" className="rounded-lg border border-neutral-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditStudent(null)} className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-[#39C95A] px-5 py-2 text-xs font-bold text-[#171717]">
              Save Student Changes
            </button>
          </div>
        </form>
      )}

      {showAdd && (
        <form onSubmit={handleAdd} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">Enroll Official Student &amp; Create Portal Login</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input required placeholder="Full Name *" value={fullName} onChange={(e) => setFullName(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            <input required placeholder="Roll Number *" value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <select
              required
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId('');
              }}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Select Class *</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select required value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white">
              <option value="">Select Section *</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>Section {s.name}</option>
              ))}
            </select>
            <input placeholder="Parent Contact Mobile" value={parentContact} onChange={(e) => setParentContact(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <input required placeholder="Student Login ID *" value={username} onChange={(e) => setUsername(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <input required type="password" minLength={6} placeholder="Student Password (min 6) *" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            <select value={gender} onChange={(e) => setGender(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white">
              <option value="">Gender (Optional)</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Student Photograph (Optional)</label>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          <button type="submit" className="rounded-lg bg-[#39C95A] px-5 py-2 text-xs font-bold text-[#171717]">
            Save Official Student
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, Student ID, or Roll No..."
            className="w-full rounded-lg border border-neutral-300 bg-white pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <div className="inline-flex p-1 bg-neutral-200/80 rounded-lg gap-1">
          {(['active', 'archived', 'all'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold capitalize rounded-md ${statusFilter === st ? 'bg-[#171717] text-white' : 'text-neutral-700'}`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500">No student records match your current filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#171717] text-white">
                  <th className="py-3 px-4">Roll / ID</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Class &amp; Section</th>
                  <th className="py-3 px-4">DOB</th>
                  <th className="py-3 px-4">Login ID</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {filtered.map((s) => (
                  <tr key={String(s.id)} className="hover:bg-neutral-50">
                    <td className="py-3 px-4 font-mono">
                      <div className="font-bold text-[#171717]">{String(s.roll_number)}</div>
                      <div className="text-[11px] text-neutral-500">{String(s.student_code)}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#171717]">{String(s.full_name)}</td>
                    <td className="py-3 px-4">
                      {String(s.class_name || '—')} {String(s.section_name || '')}
                    </td>
                    <td className="py-3 px-4 font-mono">{String(s.dob || '—')}</td>
                    <td className="py-3 px-4 font-mono text-neutral-600">{String(s.username || '—')}</td>
                    <td className="py-3 px-4 font-bold capitalize">
                      <span className={s.status === 'active' ? 'text-[#25A444]' : 'text-[#A31C1B]'}>{String(s.status)}</span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setEditStudent({
                            id: String(s.id),
                            fullName: String(s.full_name || ''),
                            rollNumber: String(s.roll_number || ''),
                            dob: String(s.dob || ''),
                            gender: String(s.gender || ''),
                            classId: String(s.class_id || ''),
                            sectionId: String(s.section_id || ''),
                            parentContact: String(s.parent_contact || ''),
                            address: String(s.address || ''),
                          })
                        }
                        className="text-[#171717] font-semibold hover:text-[#25A444]"
                      >
                        Edit
                      </button>
                      {s.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => void updateStudent(String(s.id), {status: 'archived', historyNote: 'Archived by Admin'}, 'Student archived.')}
                          className="text-neutral-600 font-semibold hover:underline"
                        >
                          Archive
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void updateStudent(String(s.id), {status: 'active', historyNote: 'Restored by Admin'}, 'Student restored.')}
                          className="text-[#25A444] font-semibold hover:underline"
                        >
                          Restore
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(s)}
                        className="text-[#A31C1B] font-semibold hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Permanently Delete Student Record"
        description={`Are you sure you want to permanently delete "${String(deleteTarget?.full_name || '')}" (Roll: ${String(deleteTarget?.roll_number || '')}) along with their login account and associated records? Consider using Archive if you wish to preserve academic history.`}
        confirmLabel="Delete Student"
        variant="danger"
        onConfirm={() => void confirmDeleteStudent()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

// ============================================================================
// 5. TEACHER MANAGEMENT (Edit, Activate/Deactivate & Safe Delete)
// ============================================================================
export const AdminTeachersView: React.FC = () => {
  const {notify} = useApp();
  const [teachers, setTeachers] = useState<Array<Record<string, string>>>([]);
  const [showAdd, setShowAdd] = useState(false);

  const [fullName, setFullName] = useState('');
  const [qualification, setQualification] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [editTeacher, setEditTeacher] = useState<{
    id: string;
    fullName: string;
    qualification: string;
    specialization: string;
    contactNumber: string;
    email: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, string> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{teachers: Array<Record<string, string>>}>('/api/teachers');
      setTeachers(res.teachers || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load teachers.');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('fullName', fullName);
      fd.append('qualification', qualification);
      fd.append('specialization', specialization);
      fd.append('contactNumber', contactNumber);
      fd.append('email', email);
      fd.append('username', username);
      fd.append('password', password);
      await apiFetch('/api/teachers', {method: 'POST', body: fd});
      notify('success', `Teacher account created for ${fullName}.`);
      setShowAdd(false);
      setFullName('');
      setUsername('');
      setPassword('');
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to add teacher.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTeacher) return;
    try {
      await apiFetch(`/api/teachers/${encodeURIComponent(editTeacher.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editTeacher.fullName,
          qualification: editTeacher.qualification,
          specialization: editTeacher.specialization,
          contactNumber: editTeacher.contactNumber,
          email: editTeacher.email,
        }),
      });
      notify('success', `Teacher "${editTeacher.fullName}" updated.`);
      setEditTeacher(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const toggleStatus = async (id: string, current: string) => {
    const next = current === 'active' ? 'inactive' : 'active';
    await apiFetch(`/api/teachers/${encodeURIComponent(id)}`, {method: 'PATCH', body: JSON.stringify({status: next})});
    notify('success', `Teacher marked ${next}.`);
    await load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/teachers/${encodeURIComponent(deleteTarget.id)}`, {method: 'DELETE'});
      notify('success', `Teacher "${deleteTarget.full_name}" deleted safely (student marks & attendance preserved).`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Delete failed.');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Teacher Management</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Register, edit, deactivate, or safely remove faculty accounts without affecting student academic history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]"
        >
          <UserCheck className="h-4 w-4" />
          <span>{showAdd ? 'Close Form' : 'Add Teacher'}</span>
        </button>
      </div>

      {editTeacher && (
        <form onSubmit={handleSaveEdit} className="rounded-xl bg-white border-2 border-[#39C95A] p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#171717]">Edit Teacher Profile</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <input required value={editTeacher.fullName} onChange={(e) => setEditTeacher({...editTeacher, fullName: e.target.value})} placeholder="Full Name *" className="rounded-lg border border-neutral-300 px-3 py-2" />
            <input value={editTeacher.qualification} onChange={(e) => setEditTeacher({...editTeacher, qualification: e.target.value})} placeholder="Qualification" className="rounded-lg border border-neutral-300 px-3 py-2" />
            <input value={editTeacher.specialization} onChange={(e) => setEditTeacher({...editTeacher, specialization: e.target.value})} placeholder="Specialization" className="rounded-lg border border-neutral-300 px-3 py-2" />
            <input value={editTeacher.contactNumber} onChange={(e) => setEditTeacher({...editTeacher, contactNumber: e.target.value})} placeholder="Contact Number" className="rounded-lg border border-neutral-300 px-3 py-2 font-mono" />
            <input type="email" value={editTeacher.email} onChange={(e) => setEditTeacher({...editTeacher, email: e.target.value})} placeholder="Email" className="rounded-lg border border-neutral-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditTeacher(null)} className="rounded-lg border border-neutral-300 px-4 py-1.5 text-xs font-semibold">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#39C95A] px-4 py-1.5 text-xs font-bold text-[#171717]">Save Teacher</button>
          </div>
        </form>
      )}

      {showAdd && (
        <form onSubmit={handleAdd} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">Register New Faculty Member</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input required placeholder="Full Name *" value={fullName} onChange={(e) => setFullName(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            <input placeholder="Qualification (e.g. M.Sc., B.Ed.)" value={qualification} onChange={(e) => setQualification(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            <input placeholder="Specialization (e.g. Mathematics)" value={specialization} onChange={(e) => setSpecialization(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            <input placeholder="Contact Number" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <input type="email" placeholder="Official Email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            <input required placeholder="Teacher Login ID *" value={username} onChange={(e) => setUsername(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <input required type="password" minLength={6} placeholder="Password (min 6) *" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="rounded-lg bg-[#39C95A] px-5 py-2 text-xs font-bold text-[#171717]">
            Create Teacher Account
          </button>
        </form>
      )}

      <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
        {teachers.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500">No teachers registered yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#171717] text-white">
                  <th className="py-3 px-4">Staff ID</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Qualification &amp; Subject</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Login ID</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {teachers.map((t) => (
                  <tr key={t.id} className="hover:bg-neutral-50">
                    <td className="py-3 px-4 font-mono font-bold">{t.staff_code}</td>
                    <td className="py-3 px-4 font-semibold text-[#171717]">{t.full_name}</td>
                    <td className="py-3 px-4">
                      {t.qualification || '—'} · {t.specialization || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono">{t.contact_number || '—'}</td>
                    <td className="py-3 px-4 font-mono text-neutral-600">{t.username}</td>
                    <td className="py-3 px-4 font-bold capitalize">
                      <span className={t.status === 'active' ? 'text-[#25A444]' : 'text-[#A31C1B]'}>{t.status}</span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setEditTeacher({
                            id: t.id,
                            fullName: t.full_name || '',
                            qualification: t.qualification || '',
                            specialization: t.specialization || '',
                            contactNumber: t.contact_number || '',
                            email: t.email || '',
                          })
                        }
                        className="font-semibold text-[#171717] hover:text-[#25A444]"
                      >
                        Edit
                      </button>
                      <button type="button" onClick={() => void toggleStatus(t.id, t.status)} className="font-semibold text-neutral-600 hover:underline">
                        {t.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(t)} className="font-semibold text-[#A31C1B] hover:underline">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Teacher Record"
        description={`Delete teacher "${deleteTarget?.full_name || ''}" (${deleteTarget?.staff_code || ''}) and remove their portal login & class allocations? Existing student marks and attendance history will be preserved.`}
        confirmLabel="Delete Teacher"
        variant="danger"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

// ============================================================================
// 6. DEDICATED ADMIN STAFF CLASS ALLOCATION MODULE (Create, Edit & Delete)
// ============================================================================
export const AdminStaffAllocationView: React.FC = () => {
  const {bootstrap, notify} = useApp();
  const [allocations, setAllocations] = useState<Array<Record<string, string>>>([]);
  const [history, setHistory] = useState<Array<Record<string, string>>>([]);
  const [workload, setWorkload] = useState<Array<Record<string, unknown>>>([]);
  const [teachers, setTeachers] = useState<Array<Record<string, string>>>([]);
  const [tab, setTab] = useState<'active' | 'workload' | 'history'>('active');

  const [academicYear, setAcademicYear] = useState(bootstrap?.institution.academicYear || '2026–2027');
  const [teacherId, setTeacherId] = useState('');
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [subjectId, setSubjectId] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, string> | null>(null);

  const classes = bootstrap?.classes || [];
  const sections = (bootstrap?.sections || []).filter((s) => s.class_id === classId);
  const subjects = (bootstrap?.subjects || []).filter((s) => s.class_id === classId);

  const load = useCallback(async () => {
    try {
      const [aRes, tRes] = await Promise.all([
        apiFetch<{allocations: Array<Record<string, string>>; history: Array<Record<string, string>>; workload: Array<Record<string, unknown>>}>('/api/allocations'),
        apiFetch<{teachers: Array<Record<string, string>>}>('/api/teachers'),
      ]);
      setAllocations(aRes.allocations || []);
      setHistory(aRes.history || []);
      setWorkload(aRes.workload || []);
      setTeachers(tRes.teachers || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load allocations.');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiFetch(`/api/allocations/${encodeURIComponent(editingId)}`, {
          method: 'PATCH',
          body: JSON.stringify({academicYear, teacherId, classId, sectionId, subjectId}),
        });
        notify('success', 'Staff class allocation updated.');
        setEditingId(null);
      } else {
        await apiFetch('/api/allocations', {
          method: 'POST',
          body: JSON.stringify({academicYear, teacherId, classId, sectionId, subjectId}),
        });
        notify('success', 'Staff class allocation saved and enforced in permissions.');
      }
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save allocation.');
    }
  };

  const toggleAlloc = async (id: string, current: string) => {
    const next = current === 'active' ? 'inactive' : 'active';
    await apiFetch(`/api/allocations/${encodeURIComponent(id)}`, {method: 'PATCH', body: JSON.stringify({status: next})});
    notify('success', `Allocation ${next === 'active' ? 'reactivated' : 'deactivated'}.`);
    await load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/allocations/${encodeURIComponent(deleteTarget.id)}`, {method: 'DELETE'});
      notify('success', 'Staff allocation deleted and logged in allocation history.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Delete failed.');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Staff Class Allocation</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Assign, edit, deactivate, or delete teacher class/section/subject allocations.
          </p>
        </div>
        <div className="inline-flex p-1 bg-neutral-200/80 rounded-lg gap-1">
          {[
            {id: 'active' as const, label: 'Allocations'},
            {id: 'workload' as const, label: 'Teacher Workload'},
            {id: 'history' as const, label: 'Allocation History'},
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${tab === t.id ? 'bg-[#171717] text-white' : 'text-neutral-700'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSave} className={`rounded-xl bg-white p-5 space-y-4 ${editingId ? 'border-2 border-[#39C95A]' : 'border border-neutral-200'}`}>
        <h2 className="text-sm font-bold text-[#171717] flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-[#39C95A]" />
          <span>{editingId ? 'Edit Staff Allocation' : 'Assign Teacher to Class, Section & Subject'}</span>
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input required value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} placeholder="Academic Year" className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-mono" />
          <select required value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-xs bg-white">
            <option value="">Select Teacher *</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>{t.full_name} ({t.staff_code})</option>
            ))}
          </select>
          <select
            required
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              setSectionId('');
              setSubjectId('');
            }}
            className="rounded-lg border border-neutral-300 px-3 py-2 text-xs bg-white"
          >
            <option value="">Select Class *</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select required value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-xs bg-white">
            <option value="">Select Section *</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>Section {s.name}</option>
            ))}
          </select>
          <select required value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-xs bg-white">
            <option value="">Select Subject *</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className="rounded-lg bg-[#39C95A] px-5 py-2 text-xs font-bold text-[#171717]">
            {editingId ? 'Update Allocation' : 'Save Allocation'}
          </button>
          {editingId && (
            <button type="button" onClick={() => setEditingId(null)} className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold">
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {tab === 'active' && (
        <div className="rounded-xl bg-white border border-neutral-200 overflow-x-auto">
          {allocations.length === 0 ? (
            <div className="p-10 text-center text-sm text-neutral-500">No staff allocations created yet.</div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#171717] text-white">
                  <th className="py-3 px-4">AY</th>
                  <th className="py-3 px-4">Teacher</th>
                  <th className="py-3 px-4">Class &amp; Section</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {allocations.map((a) => (
                  <tr key={a.id} className="hover:bg-neutral-50">
                    <td className="py-3 px-4 font-mono">{a.academic_year}</td>
                    <td className="py-3 px-4 font-bold text-[#171717]">
                      {a.teacher_name} <span className="font-mono font-normal text-neutral-500">({a.staff_code})</span>
                    </td>
                    <td className="py-3 px-4">{a.class_name} · Section {a.section_name}</td>
                    <td className="py-3 px-4 font-semibold">{a.subject_name}</td>
                    <td className="py-3 px-4 font-bold capitalize">
                      <span className={a.status === 'active' ? 'text-[#25A444]' : 'text-[#A31C1B]'}>{a.status}</span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(a.id);
                          setAcademicYear(a.academic_year);
                          setTeacherId(a.teacher_id);
                          setClassId(a.class_id);
                          setSectionId(a.section_id);
                          setSubjectId(a.subject_id);
                        }}
                        className="font-semibold text-[#171717] hover:text-[#25A444]"
                      >
                        Edit
                      </button>
                      <button type="button" onClick={() => void toggleAlloc(a.id, a.status)} className="font-semibold text-neutral-600 hover:underline">
                        {a.status === 'active' ? 'Deactivate' : 'Reactivate'}
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(a)} className="font-semibold text-[#A31C1B] hover:underline">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'workload' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {workload.map((w) => (
            <div key={String(w.teacher_id)} className="rounded-xl bg-white border border-neutral-200 p-5">
              <p className="text-xs font-mono text-neutral-500">{String(w.staff_code)}</p>
              <h3 className="mt-1 text-base font-bold text-[#171717]">{String(w.full_name)}</h3>
              <div className="mt-4 pt-3 border-t border-neutral-200 grid grid-cols-3 gap-2 text-center font-mono">
                <div>
                  <span className="text-lg font-extrabold text-[#171717]">{String(w.active_allocations)}</span>
                  <span className="block text-[10px] text-neutral-500">Allocations</span>
                </div>
                <div>
                  <span className="text-lg font-extrabold text-[#25A444]">{String(w.assigned_batches)}</span>
                  <span className="block text-[10px] text-neutral-500">Batches</span>
                </div>
                <div>
                  <span className="text-lg font-extrabold text-[#171717]">{String(w.assigned_subjects)}</span>
                  <span className="block text-[10px] text-neutral-500">Subjects</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'history' && (
        <div className="rounded-xl bg-white border border-neutral-200 divide-y divide-neutral-200 text-xs">
          {history.length === 0 ? (
            <div className="p-8 text-center text-neutral-500">No allocation history recorded yet.</div>
          ) : (
            history.map((h) => (
              <div key={h.id} className="p-4 flex flex-wrap justify-between gap-2">
                <span>
                  <strong className="font-mono">{h.action}</strong> · Allocation {h.allocation_id} · By {h.performed_by}
                </span>
                <span className="font-mono text-neutral-400">{new Date(h.created_at).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Staff Allocation"
        description={`Remove allocation for ${deleteTarget?.teacher_name || ''} (${deleteTarget?.class_name || ''} Sec ${deleteTarget?.section_name || ''} · ${deleteTarget?.subject_name || ''})?`}
        confirmLabel="Delete Allocation"
        variant="danger"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

// ============================================================================
// 7. PARENT MANAGEMENT & MULTI-CHILD LINKING (Edit & Safe Delete)
// ============================================================================
export const AdminParentsView: React.FC = () => {
  const {notify} = useApp();
  const [parents, setParents] = useState<Array<Record<string, string>>>([]);
  const [links, setLinks] = useState<Array<Record<string, unknown>>>([]);
  const [students, setStudents] = useState<Array<Record<string, string>>>([]);
  const [showAdd, setShowAdd] = useState(false);

  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [linkParentId, setLinkParentId] = useState('');
  const [linkStudentId, setLinkStudentId] = useState('');
  const [relationshipType, setRelationshipType] = useState('Parent');

  const [editParent, setEditParent] = useState<{
    id: string;
    fullName: string;
    mobileNumber: string;
    email: string;
    status: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, string> | null>(null);

  const load = useCallback(async () => {
    try {
      const [pRes, sRes] = await Promise.all([
        apiFetch<{parents: Array<Record<string, string>>; links: Array<Record<string, unknown>>}>('/api/parents'),
        apiFetch<{students: Array<Record<string, string>>}>('/api/students'),
      ]);
      setParents(pRes.parents || []);
      setLinks(pRes.links || []);
      setStudents(sRes.students || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load parents.');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddParent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/parents', {
        method: 'POST',
        body: JSON.stringify({fullName, mobileNumber, email, username, password}),
      });
      notify('success', `Parent account created for ${fullName}.`);
      setShowAdd(false);
      setFullName('');
      setMobileNumber('');
      setUsername('');
      setPassword('');
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to create parent.');
    }
  };

  const handleSaveEditParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editParent) return;
    try {
      await apiFetch(`/api/parents/${encodeURIComponent(editParent.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(editParent),
      });
      notify('success', `Parent "${editParent.fullName}" updated.`);
      setEditParent(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const confirmDeleteParent = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/parents/${encodeURIComponent(deleteTarget.id)}`, {method: 'DELETE'});
      notify('success', `Parent "${deleteTarget.full_name}" deleted safely (linked students preserved).`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Delete failed.');
      setDeleteTarget(null);
    }
  };

  const handleLinkChild = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/parent-links', {
        method: 'POST',
        body: JSON.stringify({parentId: linkParentId, studentId: linkStudentId, relationshipType}),
      });
      notify('success', 'Parent–child relationship verified and linked.');
      setLinkStudentId('');
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to link student.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Parent Management &amp; Multi-Child Linking</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Create, edit, link multiple children, or safely delete parent accounts without affecting student records.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]"
        >
          <Users className="h-4 w-4" />
          <span>{showAdd ? 'Close Form' : 'Add Parent Account'}</span>
        </button>
      </div>

      {editParent && (
        <form onSubmit={handleSaveEditParent} className="rounded-xl bg-white border-2 border-[#39C95A] p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#171717]">Edit Parent Details</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <input required value={editParent.fullName} onChange={(e) => setEditParent({...editParent, fullName: e.target.value})} placeholder="Full Name" className="rounded-lg border border-neutral-300 px-3 py-2" />
            <input required value={editParent.mobileNumber} onChange={(e) => setEditParent({...editParent, mobileNumber: e.target.value})} placeholder="Mobile" className="rounded-lg border border-neutral-300 px-3 py-2 font-mono" />
            <input type="email" value={editParent.email} onChange={(e) => setEditParent({...editParent, email: e.target.value})} placeholder="Email" className="rounded-lg border border-neutral-300 px-3 py-2" />
            <select value={editParent.status} onChange={(e) => setEditParent({...editParent, status: e.target.value})} className="rounded-lg border border-neutral-300 px-3 py-2 bg-white">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditParent(null)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#39C95A] px-4 py-1.5 text-xs font-bold text-[#171717]">Save Parent</button>
          </div>
        </form>
      )}

      {showAdd && (
        <form onSubmit={handleAddParent} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">Create Parent Account</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input required placeholder="Parent Full Name *" value={fullName} onChange={(e) => setFullName(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            <input required placeholder="Mobile Number *" value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <input type="email" placeholder="Email (Optional)" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            <input required placeholder="Parent Login ID *" value={username} onChange={(e) => setUsername(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            <input required type="password" minLength={6} placeholder="Password (min 6) *" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="rounded-lg bg-[#39C95A] px-5 py-2 text-xs font-bold text-[#171717]">
            Save Parent Account
          </button>
        </form>
      )}

      <form onSubmit={handleLinkChild} className="rounded-xl bg-white border border-neutral-200 p-5 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs font-semibold text-neutral-600 mb-1">Parent Account *</label>
          <select required value={linkParentId} onChange={(e) => setLinkParentId(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs bg-white">
            <option value="">Select Parent</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>{p.full_name} ({p.mobile_number})</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs font-semibold text-neutral-600 mb-1">Student (Child) *</label>
          <select required value={linkStudentId} onChange={(e) => setLinkStudentId(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs bg-white">
            <option value="">Select Student</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name} (Roll {s.roll_number})</option>
            ))}
          </select>
        </div>
        <div className="w-36">
          <label className="block text-xs font-semibold text-neutral-600 mb-1">Relationship</label>
          <select value={relationshipType} onChange={(e) => setRelationshipType(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs bg-white">
            <option value="Father">Father</option>
            <option value="Mother">Mother</option>
            <option value="Guardian">Guardian</option>
            <option value="Parent">Parent</option>
          </select>
        </div>
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-4 py-2 text-xs font-bold text-white hover:bg-[#39C95A] hover:text-[#171717] transition">
          <Link2 className="h-3.5 w-3.5" />
          <span>Link Child</span>
        </button>
      </form>

      <div className="grid md:grid-cols-2 gap-4">
        {parents.map((p) => {
          const pLinks = links.filter((l) => l.parent_id === p.id && l.active_status === 1);
          return (
            <div key={p.id} className="rounded-xl bg-white border border-neutral-200 p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-neutral-500">
                    {p.parent_code} · @{p.username}
                  </p>
                  <h3 className="text-base font-bold text-[#171717]">{p.full_name}</h3>
                  <p className="text-xs font-mono text-neutral-600">{p.mobile_number}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setEditParent({
                        id: p.id,
                        fullName: p.full_name || '',
                        mobileNumber: p.mobile_number || '',
                        email: p.email || '',
                        status: p.status || 'active',
                      })
                    }
                    className="font-semibold text-[#171717] hover:text-[#25A444]"
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => setDeleteTarget(p)} className="font-semibold text-[#A31C1B] hover:underline">
                    Delete
                  </button>
                </div>
              </div>
              <div className="pt-3 border-t border-neutral-200">
                <p className="text-xs font-semibold text-neutral-500">Linked Children ({pLinks.length})</p>
                {pLinks.length === 0 ? (
                  <p className="text-xs text-neutral-400 mt-1">No children linked yet.</p>
                ) : (
                  <ul className="mt-1.5 space-y-1 text-xs">
                    {pLinks.map((l) => (
                      <li key={String(l.id)} className="flex items-center justify-between">
                        <span className="font-medium text-[#171717]">
                          {String(l.student_name)} ({String(l.class_name || '')} {String(l.section_name || '')}) · {String(l.relationship_type)}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/parent-links/${encodeURIComponent(String(l.id))}`, {
                              method: 'PATCH',
                              body: JSON.stringify({activeStatus: false, verificationStatus: 'revoked'}),
                            });
                            notify('success', 'Parent-child link revoked.');
                            await load();
                          }}
                          className="text-[#A31C1B] font-semibold hover:underline"
                        >
                          Unlink
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Parent Account"
        description={`Delete parent "${deleteTarget?.full_name || ''}" (${deleteTarget?.parent_code || ''}) and unlink their children? All student academic records remain safely preserved.`}
        confirmLabel="Delete Parent"
        variant="danger"
        onConfirm={() => void confirmDeleteParent()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
