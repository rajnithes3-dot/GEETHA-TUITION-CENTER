import {
  BookOpen,
  Calendar,
  CalendarCheck,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  ShieldCheck,
} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {AccountSettingsPanel} from '../../components/common/AccountSettingsPanel';
import {useApp} from '../../contexts/AppContext';
import {PortalLayout, type NavItem} from '../../layouts/PortalLayout';
import {AnnouncementsModule} from '../../modules/announcements/AnnouncementsModule';
import {AttendanceRegisterModule} from '../../modules/attendance/AttendanceRegisterModule';
import {StudentAttendanceView} from '../../modules/attendance/StudentAttendanceView';
import {ExamMarksModule} from '../../modules/exams/ExamMarksModule';
import {LeaveModule} from '../../modules/leaves/LeaveModule';
import {MaterialsModule} from '../../modules/materials/MaterialsModule';
import {StudentResultsModule} from '../../modules/results/StudentResultsModule';
import {apiFetch} from '../../services/api';

// Teacher Portal — strictly scoped to Admin-allocated classes, sections, and subjects
export const TeacherPortal: React.FC = () => {
  const {bootstrap, notify} = useApp();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [summary, setSummary] = useState<{
    stats: {assignedClasses: number; assignedStudents: number; todayMarked: number; pendingExams: number};
    assignedBatches: Array<{class_id: string; section_id: string; class_name: string; section_name: string}>;
  } | null>(null);
  const [allocations, setAllocations] = useState<
    Array<{
      id: string;
      academic_year: string;
      class_id: string;
      section_id: string;
      subject_id: string;
      class_name: string;
      section_name: string;
      subject_name: string;
      status: string;
    }>
  >([]);
  const [students, setStudents] = useState<Array<Record<string, string>>>([]);
  const [profile, setProfile] = useState<Record<string, string> | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [remarkExam, setRemarkExam] = useState('');
  const [remarkText, setRemarkText] = useState('');

  const loadTeacherData = useCallback(async () => {
    try {
      const [sumRes, allocRes, stuRes, tRes] = await Promise.all([
        apiFetch<typeof summary>('/api/dashboard/summary'),
        apiFetch<{allocations: typeof allocations}>('/api/allocations'),
        apiFetch<{students: Array<Record<string, string>>}>('/api/students'),
        apiFetch<{teachers: Array<Record<string, string>>}>('/api/teachers'),
      ]);
      setSummary(sumRes);
      setAllocations((allocRes.allocations || []).filter((a) => a.status === 'active'));
      const activeStus = (stuRes.students || []).filter((s) => s.status === 'active');
      setStudents(activeStus);
      if (activeStus.length && !selectedStudentId) setSelectedStudentId(activeStus[0].id);
      if (tRes.teachers?.length) setProfile(tRes.teachers[0]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load teacher workspace.');
    }
  }, [notify, selectedStudentId]);

  useEffect(() => {
    void loadTeacherData();
  }, [loadTeacherData]);

  const handleSaveRemark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !remarkExam.trim()) return;
    try {
      await apiFetch('/api/progress-cards/remarks', {
        method: 'POST',
        body: JSON.stringify({
          studentId: selectedStudentId,
          examName: remarkExam.trim(),
          academicYear: bootstrap?.institution.academicYear || '2026–2027',
          teacherRemarks: remarkText.trim(),
        }),
      });
      notify('success', 'Student progress remarks saved.');
      setRemarkText('');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save remarks.');
    }
  };

  const navItems: NavItem[] = [
    {id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />},
    {id: 'classes', label: 'My Classes & Students', icon: <BookOpen className="h-4 w-4" />},
    {id: 'attendance', label: 'Attendance Register', icon: <CalendarCheck className="h-4 w-4" />, moduleKey: 'attendance'},
    {id: 'marks', label: 'Exams & Marks Entry', icon: <ClipboardCheck className="h-4 w-4" />, moduleKey: 'marks'},
    {id: 'progress', label: 'Student Progress', icon: <FileSpreadsheet className="h-4 w-4" />, moduleKey: 'progress_cards'},
    {id: 'materials', label: 'Learning Materials', icon: <FileText className="h-4 w-4" />, moduleKey: 'learning_materials'},
    {id: 'leave_management', label: 'My Leave Requests', icon: <Calendar className="h-4 w-4" />, moduleKey: 'leave_management'},
    {id: 'announcements', label: 'Announcements', icon: <Megaphone className="h-4 w-4" />, moduleKey: 'announcements'},
    {id: 'declaration', label: 'Profile & Declaration', icon: <ShieldCheck className="h-4 w-4" />},
    {id: 'settings', label: 'Password & Account', icon: <KeyRound className="h-4 w-4" />},
  ];

  const selectedStu = students.find((s) => s.id === selectedStudentId);

  return (
    <PortalLayout
      portalTitle="Teacher Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold text-[#171717]">Teacher Dashboard</h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              Access is strictly scoped to your Admin-allocated classes, sections, and subjects.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {label: 'Assigned Batches', value: summary?.stats.assignedClasses ?? 0, tab: 'classes'},
              {label: 'Assigned Students', value: summary?.stats.assignedStudents ?? 0, tab: 'classes'},
              {label: "Today's Attendance Marked", value: summary?.stats.todayMarked ?? 0, tab: 'attendance'},
              {
                label: 'Pending Marks Entry',
                value: summary?.stats.pendingExams ?? 0,
                tab: 'marks',
                alert: (summary?.stats.pendingExams ?? 0) > 0,
              },
            ].map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={() => setActiveTab(k.tab)}
                className="text-left rounded-xl bg-white border border-neutral-200 p-4 hover:border-[#39C95A] transition"
              >
                <p className="text-xs text-neutral-500">{k.label}</p>
                <p className={`mt-1.5 text-2xl font-extrabold font-mono tabular-nums ${k.alert ? 'text-[#A31C1B]' : 'text-[#171717]'}`}>
                  {k.value}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-[#25A444]">Open →</p>
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-white border border-neutral-200 p-5">
            <h2 className="text-sm font-bold text-[#171717]">Your Active Class &amp; Subject Allocations</h2>
            {allocations.length === 0 ? (
              <p className="mt-3 text-xs text-neutral-500">
                No classes have been allocated to your account yet. Please contact the GTC Administrator.
              </p>
            ) : (
              <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {allocations.map((a) => (
                  <div key={a.id} className="rounded-lg border border-neutral-200 bg-[#F8FAFC] p-3.5 text-xs">
                    <p className="font-mono text-[11px] text-neutral-500">{a.academic_year}</p>
                    <p className="mt-1 font-bold text-[#171717] text-sm">
                      {a.class_name} · Section {a.section_name}
                    </p>
                    <p className="mt-0.5 text-[#25A444] font-semibold">{a.subject_name}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'classes' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold text-[#171717]">My Assigned Classes &amp; Students</h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              Only students belonging to your allocated classes and sections are visible here.
            </p>
          </div>
          <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
            {students.length === 0 ? (
              <div className="p-10 text-center text-sm text-neutral-500">No students found in your assigned batches.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#171717] text-white">
                      <th className="py-3 px-4">Roll No.</th>
                      <th className="py-3 px-4">Student ID</th>
                      <th className="py-3 px-4">Full Name</th>
                      <th className="py-3 px-4">Class &amp; Section</th>
                      <th className="py-3 px-4">DOB</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {students.map((s) => (
                      <tr key={s.id} className="hover:bg-neutral-50">
                        <td className="py-3 px-4 font-mono font-bold">#{s.roll_number}</td>
                        <td className="py-3 px-4 font-mono text-neutral-500">{s.student_code}</td>
                        <td className="py-3 px-4 font-semibold text-[#171717]">{s.full_name}</td>
                        <td className="py-3 px-4">
                          {s.class_name} · Section {s.section_name}
                        </td>
                        <td className="py-3 px-4 font-mono">{s.dob}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <AttendanceRegisterModule allowedBatches={summary?.assignedBatches || []} />
      )}

      {activeTab === 'marks' && <ExamMarksModule mode="teacher" />}

      {activeTab === 'progress' && (
        <div className="space-y-6">
          <div className="rounded-xl bg-white border border-neutral-200 p-5 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#171717]">Student Academic Progress &amp; Remarks</h1>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Review attendance, published marks, and enter subject-teacher progress remarks for your assigned students.
                </p>
              </div>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="rounded-lg border border-neutral-300 px-3 py-2 text-xs bg-white min-w-[240px]"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} (#{s.roll_number} · {s.class_name} {s.section_name})
                  </option>
                ))}
              </select>
            </div>
            {selectedStu && (
              <form onSubmit={handleSaveRemark} className="pt-4 border-t border-neutral-200 grid sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">Exam Name</label>
                  <input
                    required
                    value={remarkExam}
                    onChange={(e) => setRemarkExam(e.target.value)}
                    placeholder="e.g. Unit Test 1"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">Teacher Remarks</label>
                  <input
                    required
                    value={remarkText}
                    onChange={(e) => setRemarkText(e.target.value)}
                    placeholder="Constructive academic feedback..."
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" className="w-full rounded-lg bg-[#39C95A] py-2 text-xs font-bold text-[#171717]">
                    Save Remark
                  </button>
                </div>
              </form>
            )}
          </div>
          {selectedStu && (
            <>
              <StudentAttendanceView studentId={selectedStu.id} studentName={selectedStu.full_name} />
              <StudentResultsModule
                studentId={selectedStu.id}
                studentName={selectedStu.full_name}
                rollNumber={selectedStu.roll_number}
              />
            </>
          )}
        </div>
      )}

      {activeTab === 'materials' && <MaterialsModule teacherAllocations={allocations} />}
      {activeTab === 'leave_management' && <LeaveModule />}
      {activeTab === 'announcements' && <AnnouncementsModule />}

      {activeTab === 'declaration' && (
        <div className="max-w-3xl space-y-6">
          <h1 className="text-2xl font-extrabold text-[#171717]">Faculty Profile &amp; Staff Declaration</h1>
          <div className="rounded-xl bg-white border border-neutral-200 p-6 grid sm:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-neutral-500">Staff ID</p>
              <p className="mt-1 font-mono font-bold text-sm">{profile?.staff_code || '—'}</p>
            </div>
            <div>
              <p className="text-neutral-500">Full Name</p>
              <p className="mt-1 font-bold text-sm">{profile?.full_name || '—'}</p>
            </div>
            <div>
              <p className="text-neutral-500">Qualification</p>
              <p className="mt-1 font-semibold">{profile?.qualification || '—'}</p>
            </div>
            <div>
              <p className="text-neutral-500">Subject Specialization</p>
              <p className="mt-1 font-semibold">{profile?.specialization || '—'}</p>
            </div>
          </div>

          <div className="rounded-xl bg-white border border-neutral-200 p-6 space-y-3">
            <h2 className="text-base font-bold text-[#171717]">Official GTC Staff Confidentiality &amp; Conduct Declaration</h2>
            <p className="text-sm text-neutral-700 leading-relaxed">
              {profile?.staff_declaration ||
                'I hereby declare my commitment to upholding academic excellence, conceptual clarity, student data confidentiality, and the official evaluation integrity standards of Geetha Tuition Centre (GTC).'}
            </p>
            <p className="text-xs font-mono text-neutral-500 pt-2 border-t border-neutral-200">
              Verified Faculty Record · Geetha Tuition Centre · AY {bootstrap?.institution.academicYear}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'settings' && <AccountSettingsPanel />}
    </PortalLayout>
  );
};
