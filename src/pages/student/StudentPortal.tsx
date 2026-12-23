import {
  Award,
  Cake,
  Calendar,
  CalendarCheck,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  User,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {AccountSettingsPanel} from '../../components/common/AccountSettingsPanel';
import {useApp} from '../../contexts/AppContext';
import {PortalLayout, type NavItem} from '../../layouts/PortalLayout';
import {AnnouncementsModule} from '../../modules/announcements/AnnouncementsModule';
import {StudentAttendanceView} from '../../modules/attendance/StudentAttendanceView';
import {BirthdayModule} from '../../modules/birthdays/BirthdayModule';
import {CertificatesModule} from '../../modules/certificates/CertificatesModule';
import {LeaveModule} from '../../modules/leaves/LeaveModule';
import {MaterialsModule} from '../../modules/materials/MaterialsModule';
import {StudentResultsModule} from '../../modules/results/StudentResultsModule';
import {apiFetch, getSafeAssetUrl} from '../../services/api';

// Student Portal — attendance calendar/charts, question-wise marks, official rank card, leave, materials & birthdays
export const StudentPortal: React.FC = () => {
  const {user, notify} = useApp();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [data, setData] = useState<{
    student?: Record<string, string>;
    attendanceSummary?: {present: number; absent: number; leaveDays: number; total: number};
    latestMarks?: Array<Record<string, unknown>>;
    isBirthday?: boolean;
  } | null>(null);

  useEffect(() => {
    apiFetch<typeof data>('/api/dashboard/summary')
      .then((res) => setData(res))
      .catch((err) => notify('error', err instanceof Error ? err.message : 'Unable to load student dashboard.'));
  }, [notify]);

  const student = data?.student;
  const studentId = student?.id || user?.linkedEntityId || '';
  const att = data?.attendanceSummary;
  const attPct = att && att.total > 0 ? Math.round(((att.present || 0) / att.total) * 1000) / 10 : 0;

  const navItems: NavItem[] = [
    {id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />},
    {id: 'profile', label: 'My Profile', icon: <User className="h-4 w-4" />},
    {id: 'attendance', label: 'My Attendance', icon: <CalendarCheck className="h-4 w-4" />, moduleKey: 'attendance'},
    {id: 'question_marks', label: 'Question-Wise Marks', icon: <FileSpreadsheet className="h-4 w-4" />, moduleKey: 'marks'},
    {id: 'rank_card', label: 'Marks & Rank Card', icon: <Award className="h-4 w-4" />, moduleKey: 'progress_cards'},
    {id: 'leave_management', label: 'Leave Application', icon: <Calendar className="h-4 w-4" />, moduleKey: 'leave_management'},
    {id: 'learning_materials', label: 'Learning Materials', icon: <FileText className="h-4 w-4" />, moduleKey: 'learning_materials'},
    {id: 'announcements', label: 'Announcements', icon: <Megaphone className="h-4 w-4" />, moduleKey: 'announcements'},
    {id: 'birthday_management', label: 'Birthday Wishes', icon: <Cake className="h-4 w-4" />, moduleKey: 'birthday_management'},
    {id: 'certificates', label: 'Certificates', icon: <GraduationCap className="h-4 w-4" />, moduleKey: 'certificates'},
    {id: 'settings', label: 'Account & Password', icon: <KeyRound className="h-4 w-4" />},
  ];

  return (
    <PortalLayout
      portalTitle="Student Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {data?.isBirthday && (
            <div className="rounded-xl bg-[#171717] text-white p-6 border-l-4 border-[#39C95A] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Cake className="h-8 w-8 text-[#39C95A] shrink-0" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#39C95A]">Happy Birthday from GTC</p>
                  <h2 className="text-xl font-extrabold">Wishing you a wonderful birthday, {student?.full_name}!</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('birthday_management')}
                className="rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]"
              >
                View &amp; Download Birthday Card
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold text-[#171717]">Welcome, {student?.full_name || user?.fullName}</h1>
              <p className="text-xs text-neutral-500 mt-0.5">
                {student?.class_name || '—'} · Section {student?.section_name || '—'} · Roll #{student?.roll_number || '—'} · ID {student?.student_code || '—'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className="text-left rounded-xl bg-white border border-neutral-200 p-4 hover:border-[#39C95A] transition"
            >
              <p className="text-xs text-neutral-500">Attendance Percentage</p>
              <p className="mt-1.5 text-2xl font-extrabold font-mono tabular-nums text-[#25A444]">{attPct}%</p>
              <p className="mt-1 text-[11px] text-neutral-500">
                P: {att?.present || 0} · A: {att?.absent || 0} · L: {att?.leaveDays || 0}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('question_marks')}
              className="text-left rounded-xl bg-white border border-neutral-200 p-4 hover:border-[#39C95A] transition"
            >
              <p className="text-xs text-neutral-500">Question-Wise Marks</p>
              <p className="mt-1.5 text-2xl font-extrabold font-mono tabular-nums text-[#171717]">
                {data?.latestMarks?.length || 0}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-[#25A444]">View breakdown →</p>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rank_card')}
              className="text-left rounded-xl bg-white border border-neutral-200 p-4 hover:border-[#39C95A] transition"
            >
              <p className="text-xs text-neutral-500">Marks &amp; Rank Card</p>
              <p className="mt-1.5 text-base font-extrabold text-[#171717]">Official A4 PDF</p>
              <p className="mt-1 text-[11px] font-semibold text-[#25A444]">Open Rank Card →</p>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('leave_management')}
              className="text-left rounded-xl bg-white border border-neutral-200 p-4 hover:border-[#39C95A] transition"
            >
              <p className="text-xs text-neutral-500">Leave Application</p>
              <p className="mt-1.5 text-base font-extrabold text-[#171717]">Apply / Track</p>
              <p className="mt-1 text-[11px] font-semibold text-[#25A444]">Open Leave →</p>
            </button>
          </div>

          <div className="rounded-xl bg-white border border-neutral-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#171717]">Latest Published Examination Marks</h2>
              <button type="button" onClick={() => setActiveTab('question_marks')} className="text-xs font-semibold text-[#25A444]">
                Full Breakdown →
              </button>
            </div>
            {!data?.latestMarks?.length ? (
              <p className="text-xs text-neutral-500">No published examination results yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 text-neutral-500">
                      <th className="py-2 pr-4">Exam</th>
                      <th className="py-2 pr-4">Subject</th>
                      <th className="py-2 pr-4">Marks</th>
                      <th className="py-2 pr-4">%</th>
                      <th className="py-2">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {data.latestMarks.map((m) => (
                      <tr key={String(m.id)}>
                        <td className="py-2.5 pr-4 font-semibold text-[#171717]">{String(m.exam_name)}</td>
                        <td className="py-2.5 pr-4">{String(m.subject_name)}</td>
                        <td className="py-2.5 pr-4 font-mono">
                          {String(m.total_marks)} / {String(m.max_marks)}
                        </td>
                        <td className="py-2.5 pr-4 font-mono">{String(m.percentage)}%</td>
                        <td className="py-2.5 font-mono font-bold text-[#25A444]">{String(m.grade)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="max-w-2xl rounded-xl bg-white border border-neutral-200 p-6 space-y-5">
          <div className="flex items-center gap-4">
            {student?.photo_url ? (
              <img
                src={getSafeAssetUrl(student.photo_url)}
                alt={student.full_name}
                className="h-16 w-16 rounded-xl object-cover border border-neutral-200"
              />
            ) : (
              <div className="h-16 w-16 rounded-xl bg-[#171717] text-[#39C95A] flex items-center justify-center text-xl font-extrabold">
                {(student?.full_name || 'S').charAt(0)}
              </div>
            )}
            <div>
              <h1 className="text-xl font-extrabold text-[#171717]">{student?.full_name || user?.fullName}</h1>
              <p className="text-xs font-mono text-neutral-500">
                {student?.student_code} · Roll #{student?.roll_number}
              </p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-neutral-200 text-xs">
            <div>
              <p className="text-neutral-500">Class &amp; Section</p>
              <p className="mt-1 font-bold text-[#171717]">
                {student?.class_name || '—'} · Section {student?.section_name || '—'}
              </p>
            </div>
            <div>
              <p className="text-neutral-500">Date of Birth</p>
              <p className="mt-1 font-mono font-semibold">{student?.dob || '—'}</p>
            </div>
            <div>
              <p className="text-neutral-500">Parent Contact</p>
              <p className="mt-1 font-mono">{student?.parent_contact || '—'}</p>
            </div>
            <div>
              <p className="text-neutral-500">Academic Year</p>
              <p className="mt-1 font-mono">{student?.academic_year || '—'}</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <StudentAttendanceView studentId={studentId} studentName={student?.full_name} />
      )}
      {activeTab === 'question_marks' && (
        <StudentResultsModule
          studentId={studentId}
          studentName={student?.full_name}
          rollNumber={student?.roll_number}
          initialSection="question"
        />
      )}
      {activeTab === 'rank_card' && (
        <StudentResultsModule
          studentId={studentId}
          studentName={student?.full_name}
          rollNumber={student?.roll_number}
          initialSection="rank"
        />
      )}
      {activeTab === 'leave_management' && <LeaveModule />}
      {activeTab === 'learning_materials' && <MaterialsModule studentId={studentId} />}
      {activeTab === 'announcements' && <AnnouncementsModule />}
      {activeTab === 'birthday_management' && <BirthdayModule />}
      {activeTab === 'certificates' && <CertificatesModule />}
      {activeTab === 'settings' && <AccountSettingsPanel />}
    </PortalLayout>
  );
};
