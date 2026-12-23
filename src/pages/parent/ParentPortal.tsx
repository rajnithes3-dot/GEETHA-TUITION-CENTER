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
  UserCheck,
  Users,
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
import {apiFetch} from '../../services/api';

// Parent Portal — multi-child switcher scoped strictly to verified linked children
export const ParentPortal: React.FC = () => {
  const {user, notify} = useApp();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [parentInfo, setParentInfo] = useState<Record<string, string> | null>(null);
  const [children, setChildren] = useState<Array<Record<string, string>>>([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [birthdayChildren, setBirthdayChildren] = useState<Array<Record<string, string>>>([]);
  const [assignedTeachers, setAssignedTeachers] = useState<Array<Record<string, string>>>([]);

  useEffect(() => {
    Promise.all([
      apiFetch<{parent: Record<string, string>; children: Array<Record<string, string>>}>('/api/parent/children'),
      apiFetch<{birthdayChildren: Array<Record<string, string>>}>('/api/dashboard/summary'),
    ])
      .then(([cRes, sumRes]) => {
        setParentInfo(cRes.parent || null);
        const list = cRes.children || [];
        setChildren(list);
        if (list.length) setSelectedChildId(list[0].id);
        setBirthdayChildren(sumRes.birthdayChildren || []);
      })
      .catch((err) => notify('error', err instanceof Error ? err.message : 'Unable to load linked children.'));
  }, [notify]);

  useEffect(() => {
    if (!selectedChildId) return;
    apiFetch<{teachers: Array<Record<string, string>>}>(`/api/parent/teachers?studentId=${encodeURIComponent(selectedChildId)}`)
      .then((res) => setAssignedTeachers(res.teachers || []))
      .catch(() => setAssignedTeachers([]));
  }, [selectedChildId]);

  const selectedChild = children.find((c) => c.id === selectedChildId) || null;

  const navItems: NavItem[] = [
    {id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />},
    {id: 'child_profile', label: 'Child Profile', icon: <User className="h-4 w-4" />},
    {id: 'attendance', label: 'Child Attendance', icon: <CalendarCheck className="h-4 w-4" />, moduleKey: 'attendance'},
    {id: 'question_marks', label: 'Question-Wise Marks', icon: <FileSpreadsheet className="h-4 w-4" />, moduleKey: 'marks'},
    {id: 'rank_card', label: 'Marks & Rank Card', icon: <Award className="h-4 w-4" />, moduleKey: 'progress_cards'},
    {id: 'leave_management', label: 'Child Leave', icon: <Calendar className="h-4 w-4" />, moduleKey: 'leave_management'},
    {id: 'learning_materials', label: 'Learning Materials', icon: <FileText className="h-4 w-4" />, moduleKey: 'learning_materials'},
    {id: 'teachers', label: 'Assigned Teachers', icon: <UserCheck className="h-4 w-4" />},
    {id: 'announcements', label: 'Announcements', icon: <Megaphone className="h-4 w-4" />, moduleKey: 'announcements'},
    {id: 'birthday_management', label: 'Birthday Wishes', icon: <Cake className="h-4 w-4" />, moduleKey: 'birthday_management'},
    {id: 'certificates', label: 'Certificates', icon: <GraduationCap className="h-4 w-4" />, moduleKey: 'certificates'},
    {id: 'settings', label: 'Account & Password', icon: <KeyRound className="h-4 w-4" />},
  ];

  const childSwitcher = children.length > 0 ? (
    <div className="flex items-center gap-2">
      <Users className="h-3.5 w-3.5 text-[#39C95A] hidden sm:block" />
      <select
        aria-label="Switch active child"
        value={selectedChildId}
        onChange={(e) => setSelectedChildId(e.target.value)}
        className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171717] max-w-[190px]"
      >
        {children.map((ch) => (
          <option key={ch.id} value={ch.id}>
            {ch.full_name} ({ch.class_name || ''})
          </option>
        ))}
      </select>
    </div>
  ) : null;

  const noChildMessage = (
    <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
      No verified children are currently linked to your parent account. Please contact the GTC Administrator to link your child&apos;s student profile.
    </div>
  );

  return (
    <PortalLayout
      portalTitle="Parent Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      topExtra={childSwitcher}
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {birthdayChildren.length > 0 && (
            <div className="rounded-xl bg-[#171717] text-white p-5 border-l-4 border-[#39C95A] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Cake className="h-7 w-7 text-[#39C95A]" />
                <div>
                  <p className="text-xs font-bold text-[#39C95A] uppercase">Today&apos;s Birthday at GTC</p>
                  <p className="text-base font-extrabold">
                    Warm birthday wishes to {birthdayChildren.map((b) => b.full_name).join(', ')}!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('birthday_management')}
                className="rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]"
              >
                Open Birthday Card
              </button>
            </div>
          )}

          <div>
            <h1 className="text-2xl font-extrabold text-[#171717]">
              Parent Portal · {parentInfo?.full_name || user?.fullName}
            </h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              Monitor verified linked children&apos;s attendance, question-wise marks, official rank cards, and leave requests.
            </p>
          </div>

          {children.length === 0 ? (
            noChildMessage
          ) : (
            <>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {children.map((ch) => {
                  const isActive = ch.id === selectedChildId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setSelectedChildId(ch.id)}
                      className={`text-left rounded-xl bg-white p-5 border-2 transition ${
                        isActive ? 'border-[#39C95A]' : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] text-neutral-500">
                          {ch.student_code} · Roll #{ch.roll_number}
                        </span>
                        {isActive && <span className="text-[11px] font-bold text-[#25A444]">Selected</span>}
                      </div>
                      <h2 className="mt-1 text-base font-bold text-[#171717]">{ch.full_name}</h2>
                      <p className="text-xs text-neutral-600 mt-0.5">
                        {ch.class_name || '—'} · Section {ch.section_name || '—'} · {ch.relationship_type || 'Parent'}
                      </p>
                    </button>
                  );
                })}
              </div>

              {selectedChild && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    {label: 'Child Attendance', desc: 'Calendar & Pie Chart', tab: 'attendance'},
                    {label: 'Question-Wise Marks', desc: 'Detailed Breakdown & PDF', tab: 'question_marks'},
                    {label: 'Marks & Rank Card', desc: 'Official GTC Rank Card', tab: 'rank_card'},
                    {label: 'Apply Child Leave', desc: 'Submit & Track Status', tab: 'leave_management'},
                  ].map((item) => (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => setActiveTab(item.tab)}
                      className="text-left rounded-xl bg-white border border-neutral-200 p-4 hover:border-[#39C95A] transition"
                    >
                      <p className="text-sm font-bold text-[#171717]">{item.label}</p>
                      <p className="text-xs text-neutral-500 mt-0.5">{item.desc}</p>
                      <p className="mt-2 text-[11px] font-semibold text-[#25A444]">
                        For {selectedChild.full_name} →
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'child_profile' &&
        (selectedChild ? (
          <div className="max-w-2xl rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
            <h1 className="text-xl font-extrabold text-[#171717]">{selectedChild.full_name}</h1>
            <div className="grid sm:grid-cols-2 gap-4 text-xs pt-3 border-t border-neutral-200">
              <div>
                <p className="text-neutral-500">Student ID / Roll</p>
                <p className="mt-1 font-mono font-bold">
                  {selectedChild.student_code} · Roll #{selectedChild.roll_number}
                </p>
              </div>
              <div>
                <p className="text-neutral-500">Class &amp; Section</p>
                <p className="mt-1 font-bold">
                  {selectedChild.class_name} · Section {selectedChild.section_name}
                </p>
              </div>
              <div>
                <p className="text-neutral-500">Date of Birth</p>
                <p className="mt-1 font-mono">{selectedChild.dob}</p>
              </div>
              <div>
                <p className="text-neutral-500">Relationship</p>
                <p className="mt-1 font-semibold">{selectedChild.relationship_type || 'Parent'}</p>
              </div>
            </div>
          </div>
        ) : (
          noChildMessage
        ))}

      {activeTab === 'attendance' &&
        (selectedChild ? (
          <StudentAttendanceView studentId={selectedChild.id} studentName={selectedChild.full_name} />
        ) : (
          noChildMessage
        ))}

      {activeTab === 'question_marks' &&
        (selectedChild ? (
          <StudentResultsModule
            studentId={selectedChild.id}
            studentName={selectedChild.full_name}
            rollNumber={selectedChild.roll_number}
            initialSection="question"
          />
        ) : (
          noChildMessage
        ))}

      {activeTab === 'rank_card' &&
        (selectedChild ? (
          <StudentResultsModule
            studentId={selectedChild.id}
            studentName={selectedChild.full_name}
            rollNumber={selectedChild.roll_number}
            initialSection="rank"
          />
        ) : (
          noChildMessage
        ))}

      {activeTab === 'leave_management' &&
        (selectedChild ? (
          <LeaveModule
            linkedChildren={children.map((c) => ({
              id: c.id,
              full_name: c.full_name,
              class_name: c.class_name,
              section_name: c.section_name,
            }))}
            selectedChildId={selectedChild.id}
          />
        ) : (
          noChildMessage
        ))}

      {activeTab === 'learning_materials' &&
        (selectedChild ? <MaterialsModule studentId={selectedChild.id} /> : noChildMessage)}

      {activeTab === 'teachers' && (
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-extrabold text-[#171717]">
              Assigned Teachers {selectedChild ? `· ${selectedChild.full_name}` : ''}
            </h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              Subject teachers currently allocated to your child&apos;s class and section.
            </p>
          </div>
          {assignedTeachers.length === 0 ? (
            <div className="rounded-xl bg-white border border-neutral-200 p-8 text-center text-sm text-neutral-500">
              No teachers have been allocated to this batch yet.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {assignedTeachers.map((t, idx) => (
                <div key={`${t.full_name}_${idx}`} className="rounded-xl bg-white border border-neutral-200 p-5 text-xs space-y-1.5">
                  <p className="font-bold text-[#25A444]">{t.subject_name}</p>
                  <h2 className="text-base font-bold text-[#171717]">{t.full_name}</h2>
                  <p className="text-neutral-600">{t.qualification || 'GTC Faculty'}</p>
                  {t.email && <p className="font-mono text-neutral-500">{t.email}</p>}
                  {t.contact_number && <p className="font-mono text-neutral-500">{t.contact_number}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'announcements' && <AnnouncementsModule />}
      {activeTab === 'birthday_management' && <BirthdayModule />}
      {activeTab === 'certificates' && <CertificatesModule />}
      {activeTab === 'settings' && <AccountSettingsPanel />}
    </PortalLayout>
  );
};
