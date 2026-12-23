import {
  Award,
  BookOpen,
  Briefcase,
  Cake,
  CalendarCheck,
  ClipboardList,
  Database,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  Shield,
  Sliders,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {useApp} from '../../contexts/AppContext';
import {PortalLayout, type NavItem} from '../../layouts/PortalLayout';
import {AnnouncementsModule} from '../../modules/announcements/AnnouncementsModule';
import {AttendanceRegisterModule} from '../../modules/attendance/AttendanceRegisterModule';
import {BirthdayModule} from '../../modules/birthdays/BirthdayModule';
import {CertificatesModule} from '../../modules/certificates/CertificatesModule';
import {ExamMarksModule} from '../../modules/exams/ExamMarksModule';
import {LeaveModule} from '../../modules/leaves/LeaveModule';
import {MaterialsModule} from '../../modules/materials/MaterialsModule';
import {StudentResultsModule} from '../../modules/results/StudentResultsModule';
import {apiFetch} from '../../services/api';
import {AccountSettingsPanel} from '../../components/common/AccountSettingsPanel';
import {
  AdminDatabaseView,
  AdminMasterControlView,
  AdminUsersView,
  AdminWebsiteView,
} from './AdminControlViews';
import {
  AdminAdmissionsView,
  AdminClassesView,
  AdminDashboardView,
  AdminParentsView,
  AdminStaffAllocationView,
  AdminStudentsView,
  AdminTeachersView,
} from './AdminCoreViews';

const AdminProgressCardsView: React.FC = () => {
  const {bootstrap, notify} = useApp();
  const [students, setStudents] = useState<Array<Record<string, string>>>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [examName, setExamName] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{students: Array<Record<string, string>>}>('/api/students')
      .then((res) => {
        const active = (res.students || []).filter((s) => s.status === 'active');
        setStudents(active);
        if (active.length) setSelectedStudentId(active[0].id);
      })
      .catch((err) => notify('error', err instanceof Error ? err.message : 'Unable to load students.'));
  }, [notify]);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  const handleSaveRemarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !examName.trim()) return;
    setSaving(true);
    try {
      await apiFetch('/api/progress-cards/remarks', {
        method: 'POST',
        body: JSON.stringify({
          studentId: selectedStudentId,
          examName: examName.trim(),
          academicYear: bootstrap?.institution.academicYear || '2026–2027',
          teacherRemarks: remarks.trim(),
        }),
      });
      notify('success', 'Progress card remarks saved and attached to the student rank card.');
      setRemarks('');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to save remarks.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-neutral-200 p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-[#171717]">Progress & Official Rank Cards</h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              Inspect any student&apos;s published Question-Wise Marks and Official GTC Marks &amp; Rank Card, download A4 PDFs, or record official remarks.
            </p>
          </div>
          <div className="min-w-[240px]">
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Select Student</label>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs bg-white"
            >
              {students.length === 0 ? (
                <option value="">No active students yet</option>
              ) : (
                students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} (Roll #{s.roll_number} · {s.class_name || ''} {s.section_name || ''})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {selectedStudent && (
          <form onSubmit={handleSaveRemarks} className="pt-4 border-t border-neutral-200 grid sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-neutral-600 mb-1">Examination Name (exact match)</label>
              <input
                type="text"
                required
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="e.g. Quarterly Examination"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="sm:col-span-6">
              <label className="block text-xs font-semibold text-neutral-600 mb-1">Official GTC / Principal Remarks</label>
              <input
                type="text"
                required
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Consistent conceptual clarity and disciplined performance."
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-[#39C95A] py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
              >
                {saving ? 'Saving...' : 'Save Remarks'}
              </button>
            </div>
          </form>
        )}
      </div>

      {selectedStudent ? (
        <StudentResultsModule
          studentId={selectedStudent.id}
          studentName={selectedStudent.full_name}
          rollNumber={selectedStudent.roll_number}
          initialSection="rank"
        />
      ) : (
        <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          Enroll students and publish examination marks to preview Progress &amp; Rank Cards.
        </div>
      )}
    </div>
  );
};

export const AdminPortal: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');

  const navItems: NavItem[] = [
    {id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />},
    {id: 'admissions', label: 'Online Admissions', icon: <UserPlus className="h-4 w-4" />, moduleKey: 'online_admissions'},
    {id: 'class_management', label: 'Classes & Subjects', icon: <BookOpen className="h-4 w-4" />, moduleKey: 'class_management'},
    {id: 'student_management', label: 'Students', icon: <GraduationCap className="h-4 w-4" />, moduleKey: 'student_management'},
    {id: 'teacher_management', label: 'Teachers', icon: <UserCheck className="h-4 w-4" />, moduleKey: 'teacher_management'},
    {id: 'staff_allocation', label: 'Staff Class Allocation', icon: <Briefcase className="h-4 w-4" />, moduleKey: 'staff_allocation'},
    {id: 'parent_management', label: 'Parents & Linking', icon: <Users className="h-4 w-4" />, moduleKey: 'parent_management'},
    {id: 'attendance', label: 'Attendance Register', icon: <CalendarCheck className="h-4 w-4" />, moduleKey: 'attendance'},
    {id: 'examinations', label: 'Examinations', icon: <ClipboardList className="h-4 w-4" />, moduleKey: 'examinations'},
    {id: 'marks', label: 'Marks Verification', icon: <FileCheck2 className="h-4 w-4" />, moduleKey: 'marks'},
    {id: 'progress_cards', label: 'Marks & Rank Cards', icon: <FileSpreadsheet className="h-4 w-4" />, moduleKey: 'progress_cards'},
    {id: 'leave_management', label: 'Leave Requests', icon: <CalendarCheck className="h-4 w-4" />, moduleKey: 'leave_management'},
    {id: 'announcements', label: 'Announcements', icon: <Megaphone className="h-4 w-4" />, moduleKey: 'announcements'},
    {id: 'learning_materials', label: 'Learning Materials', icon: <FileText className="h-4 w-4" />, moduleKey: 'learning_materials'},
    {id: 'birthday_management', label: 'Birthdays & Cards', icon: <Cake className="h-4 w-4" />, moduleKey: 'birthday_management'},
    {id: 'certificates', label: 'Certificates', icon: <Award className="h-4 w-4" />, moduleKey: 'certificates'},
    {id: 'website_management', label: 'Website & Gallery', icon: <Globe className="h-4 w-4" />, moduleKey: 'website_management'},
    {id: 'user_management', label: 'User Accounts', icon: <Shield className="h-4 w-4" />},
    {id: 'master_control', label: 'Master Control & Logo', icon: <Sliders className="h-4 w-4" />},
    {id: 'database_management', label: 'Database & Audits', icon: <Database className="h-4 w-4" />},
    {id: 'settings', label: 'Account & Password', icon: <KeyRound className="h-4 w-4" />},
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <AdminDashboardView onNavigate={setActiveTab} />;
      case 'admissions':
        return <AdminAdmissionsView />;
      case 'class_management':
        return <AdminClassesView />;
      case 'student_management':
        return <AdminStudentsView />;
      case 'teacher_management':
        return <AdminTeachersView />;
      case 'staff_allocation':
        return <AdminStaffAllocationView />;
      case 'parent_management':
        return <AdminParentsView />;
      case 'attendance':
        return <AttendanceRegisterModule />;
      case 'examinations':
      case 'marks':
        return <ExamMarksModule mode="admin" />;
      case 'progress_cards':
        return <AdminProgressCardsView />;
      case 'leave_management':
        return <LeaveModule />;
      case 'announcements':
        return <AnnouncementsModule />;
      case 'learning_materials':
        return <MaterialsModule />;
      case 'birthday_management':
        return <BirthdayModule />;
      case 'certificates':
        return <CertificatesModule />;
      case 'website_management':
        return <AdminWebsiteView />;
      case 'user_management':
        return <AdminUsersView />;
      case 'master_control':
        return <AdminMasterControlView />;
      case 'database_management':
        return <AdminDatabaseView />;
      case 'settings':
        return <AccountSettingsPanel />;
      default:
        return <AdminDashboardView onNavigate={setActiveTab} />;
    }
  };

  return (
    <PortalLayout
      portalTitle="Admin Control Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {renderContent()}
    </PortalLayout>
  );
};
