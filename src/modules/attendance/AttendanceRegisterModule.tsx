import {Download, Lock, Save, ShieldCheck, Trash2, Unlock} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {ConfirmDialog} from '../../components/ConfirmDialog';
import {useApp} from '../../contexts/AppContext';
import {apiFetch} from '../../services/api';
import type {ClassItem, SectionItem} from '../../types/gtc';

interface RegisterRow {
  sNo: number;
  studentId: string;
  studentCode: string;
  rollNumber: string;
  fullName: string;
  status: 'P' | 'A' | 'L';
  saved: boolean;
  hasApprovedLeave: boolean;
}

interface MonthlyRow {
  sNo: number;
  studentId: string;
  rollNumber: string;
  fullName: string;
  days: Record<string, string>;
  present: number;
  absent: number;
  leave: number;
  percentage: number;
}

export const AttendanceRegisterModule: React.FC<{
  allowedBatches?: Array<{class_id: string; section_id: string; class_name: string; section_name: string}>;
}> = ({allowedBatches}) => {
  const {user, bootstrap, notify} = useApp();
  const [view, setView] = useState<'daily' | 'monthly'>('daily');

  const allClasses: ClassItem[] = bootstrap?.classes || [];
  const allSections: SectionItem[] = bootstrap?.sections || [];

  const availableClasses =
    user?.role === 'teacher' && allowedBatches
      ? Array.from(new Map(allowedBatches.map((b) => [b.class_id, {id: b.class_id, name: b.class_name}])).values())
      : allClasses;

  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const [register, setRegister] = useState<RegisterRow[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [lockInfo, setLockInfo] = useState<Record<string, string> | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [confirmDeleteDay, setConfirmDeleteDay] = useState(false);
  const [deletingDay, setDeletingDay] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');
  const [showUnlock, setShowUnlock] = useState(false);

  const [monthlyDates, setMonthlyDates] = useState<string[]>([]);
  const [monthlyRows, setMonthlyRows] = useState<MonthlyRow[]>([]);

  const availableSections =
    user?.role === 'teacher' && allowedBatches
      ? allowedBatches
          .filter((b) => b.class_id === classId)
          .map((b) => ({id: b.section_id, name: b.section_name}))
      : allSections.filter((s) => s.class_id === classId);

  useEffect(() => {
    if (!classId && availableClasses.length > 0) {
      setClassId(availableClasses[0].id);
    }
  }, [availableClasses, classId]);

  useEffect(() => {
    if (classId && availableSections.length > 0 && !availableSections.some((s) => s.id === sectionId)) {
      setSectionId(availableSections[0].id);
    }
  }, [classId, availableSections, sectionId]);

  const loadDailyRegister = useCallback(async () => {
    if (!classId || !sectionId || !date) return;
    setLoading(true);
    try {
      const data = await apiFetch<{
        register: RegisterRow[];
        isLocked: boolean;
        hasDraft: boolean;
        lockInfo: Record<string, string> | null;
      }>(`/api/attendance/register?classId=${encodeURIComponent(classId)}&sectionId=${encodeURIComponent(sectionId)}&date=${encodeURIComponent(date)}`);
      setRegister(data.register || []);
      setIsLocked(data.isLocked);
      setHasDraft(data.hasDraft);
      setLockInfo(data.lockInfo);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load attendance register.');
    } finally {
      setLoading(false);
    }
  }, [classId, sectionId, date, notify]);

  const loadMonthlyRegister = useCallback(async () => {
    if (!classId || !sectionId || !month) return;
    setLoading(true);
    try {
      const data = await apiFetch<{dates: string[]; rows: MonthlyRow[]}>(
        `/api/attendance/monthly?classId=${encodeURIComponent(classId)}&sectionId=${encodeURIComponent(sectionId)}&month=${encodeURIComponent(month)}`
      );
      setMonthlyDates(data.dates || []);
      setMonthlyRows(data.rows || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load monthly register.');
    } finally {
      setLoading(false);
    }
  }, [classId, sectionId, month, notify]);

  useEffect(() => {
    if (view === 'daily') void loadDailyRegister();
    else void loadMonthlyRegister();
  }, [view, loadDailyRegister, loadMonthlyRegister]);

  const setRowStatus = (studentId: string, status: 'P' | 'A' | 'L') => {
    if (isLocked && user?.role !== 'admin') return;
    setRegister((prev) => prev.map((r) => (r.studentId === studentId ? {...r, status} : r)));
  };

  const handleSave = async (finalize: boolean) => {
    setSaving(true);
    try {
      const res = await apiFetch<{message: string}>('/api/attendance/save', {
        method: 'POST',
        body: JSON.stringify({
          classId,
          sectionId,
          date,
          finalize,
          entries: register.map((r) => ({studentId: r.studentId, status: r.status})),
        }),
      });
      notify('success', res.message);
      setConfirmFinalize(false);
      await loadDailyRegister();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/attendance/unlock', {
        method: 'POST',
        body: JSON.stringify({classId, sectionId, date, reason: unlockReason}),
      });
      notify('success', 'Attendance register unlocked for authorized editing.');
      setShowUnlock(false);
      setUnlockReason('');
      await loadDailyRegister();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to unlock register.');
    }
  };

  const handleDeleteDay = async () => {
    setDeletingDay(true);
    try {
      await apiFetch(
        `/api/attendance/day?classId=${encodeURIComponent(classId)}&sectionId=${encodeURIComponent(sectionId)}&date=${encodeURIComponent(date)}`,
        {method: 'DELETE'}
      );
      notify('success', `Attendance register cleared for ${date}.`);
      setConfirmDeleteDay(false);
      await loadDailyRegister();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to delete attendance register.');
    } finally {
      setDeletingDay(false);
    }
  };

  const exportMonthlyCsv = () => {
    const header = ['S.No', 'Roll No', 'Student Name', ...monthlyDates, 'Present', 'Absent', 'Leave', 'Percentage'];
    const lines = [
      header.join(','),
      ...monthlyRows.map((r) =>
        [
          r.sNo,
          `"${r.rollNumber}"`,
          `"${r.fullName.replace(/"/g, '""')}"`,
          ...monthlyDates.map((d) => r.days[d] || '-'),
          r.present,
          r.absent,
          r.leave,
          `${r.percentage}%`,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GTC-Attendance-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const presentCount = register.filter((r) => r.status === 'P').length;
  const absentCount = register.filter((r) => r.status === 'A').length;
  const leaveCount = register.filter((r) => r.status === 'L').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Attendance Register</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Spreadsheet-style attendance register with editable draft saving and permanent finalization locks.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-neutral-200/80 rounded-lg">
          <button
            type="button"
            onClick={() => setView('daily')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition ${
              view === 'daily' ? 'bg-[#171717] text-white' : 'text-neutral-700'
            }`}
          >
            Daily Register
          </button>
          <button
            type="button"
            onClick={() => setView('monthly')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition ${
              view === 'monthly' ? 'bg-[#171717] text-white' : 'text-neutral-700'
            }`}
          >
            Monthly Register
          </button>
        </div>
      </div>

      {/* Selector Bar */}
      <div className="rounded-xl bg-white border border-neutral-200 p-4 grid sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1">1. Select Class</label>
          <select
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:border-[#39C95A] focus:outline-none"
          >
            <option value="">Choose Class</option>
            {availableClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1">2. Select Section</label>
          <select
            value={sectionId}
            onChange={(e) => setSectionId(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:border-[#39C95A] focus:outline-none"
          >
            <option value="">Choose Section</option>
            {availableSections.map((s) => (
              <option key={s.id} value={s.id}>
                Section {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1">
            {view === 'daily' ? '3. Select Date' : '3. Select Month'}
          </label>
          {view === 'daily' ? (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
            />
          ) : (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
            />
          )}
        </div>
      </div>

      {view === 'daily' ? (
        <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
          {/* Status & Summary Bar */}
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="font-semibold text-[#171717] font-mono tabular-nums">
                Total: {register.length}
              </span>
              <span className="text-[#25A444] font-semibold font-mono tabular-nums">Present (P): {presentCount}</span>
              <span className="text-[#A31C1B] font-semibold font-mono tabular-nums">Absent (A): {absentCount}</span>
              <span className="text-amber-700 font-semibold font-mono tabular-nums">Leave (L): {leaveCount}</span>
            </div>

            <div className="flex items-center gap-2 text-xs">
              {isLocked ? (
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#A31C1B]">
                    <Lock className="h-3.5 w-3.5" />
                    <span>Finalized Permanently {lockInfo?.locked_by ? `by ${lockInfo.locked_by}` : ''}</span>
                  </span>
                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setShowUnlock(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#A31C1B] px-3 py-1.5 text-xs font-semibold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      <span>Admin Unlock</span>
                    </button>
                  )}
                </div>
              ) : hasDraft ? (
                <span className="font-semibold text-neutral-700">Status: Saved Draft (Editable)</span>
              ) : (
                <span className="text-neutral-500">Status: Not Yet Saved</span>
              )}
              {user?.role === 'admin' && (hasDraft || isLocked) && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteDay(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#A31C1B]/40 px-2.5 py-1.5 text-xs font-semibold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Day</span>
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-neutral-500">Loading attendance register...</div>
          ) : register.length === 0 ? (
            <div className="p-10 text-center text-sm text-neutral-500">
              No active students found in the selected Class and Section. Add students in Student Management to display the register.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#171717] text-white text-xs">
                      <th className="py-3 px-4 font-semibold w-16">S.No</th>
                      <th className="py-3 px-4 font-semibold w-28">Roll No</th>
                      <th className="py-3 px-4 font-semibold">Student Name</th>
                      <th className="py-3 px-4 font-semibold text-right w-56">Attendance (P / A / L)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {register.map((row) => (
                      <tr key={row.studentId} className="hover:bg-neutral-50">
                        <td className="py-2.5 px-4 font-mono tabular-nums text-neutral-500">{row.sNo}</td>
                        <td className="py-2.5 px-4 font-mono tabular-nums font-semibold text-[#171717]">{row.rollNumber}</td>
                        <td className="py-2.5 px-4">
                          <span className="font-medium text-[#171717]">{row.fullName}</span>
                          {row.hasApprovedLeave && (
                            <span className="ml-2 text-xs text-amber-700 font-medium">· Approved Leave</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            {(['P', 'A', 'L'] as const).map((code) => {
                              const active = row.status === code;
                              const disabled = isLocked && user?.role !== 'admin';
                              const activeStyles =
                                code === 'P'
                                  ? 'bg-[#39C95A] text-[#171717] border-[#39C95A]'
                                  : code === 'A'
                                    ? 'bg-[#A31C1B] text-white border-[#A31C1B]'
                                    : 'bg-[#171717] text-white border-[#171717]';
                              return (
                                <button
                                  key={code}
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => setRowStatus(row.studentId, code)}
                                  className={`h-9 w-11 rounded-lg border text-xs font-bold font-mono transition ${
                                    active
                                      ? activeStyles
                                      : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-100'
                                  } disabled:opacity-60 disabled:cursor-not-allowed`}
                                >
                                  {code}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(!isLocked || user?.role === 'admin') && (
                <div className="px-5 py-4 bg-[#F8FAFC] border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-neutral-500">
                    Click <strong>Save Draft</strong> to review later, or <strong>Save Permanently</strong> to lock this register.
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSave(false)}
                      className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-bold text-[#171717] hover:bg-neutral-100 transition"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Save (Editable Draft)</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmFinalize(true)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Save Permanently</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-neutral-200 flex items-center justify-between">
            <p className="text-xs font-semibold text-[#171717] font-mono">
              Monthly Attendance Sheet · {month} ({monthlyDates.length} recorded day(s))
            </p>
            <button
              type="button"
              onClick={exportMonthlyCsv}
              disabled={monthlyRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-[#39C95A]" />
              <span>Export CSV</span>
            </button>
          </div>
          {loading ? (
            <div className="p-10 text-center text-sm text-neutral-500">Loading monthly register...</div>
          ) : monthlyRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-neutral-500">No attendance records recorded for this month yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#171717] text-white">
                    <th className="py-2.5 px-3">S.No</th>
                    <th className="py-2.5 px-3">Roll</th>
                    <th className="py-2.5 px-3 min-w-[160px]">Student Name</th>
                    {monthlyDates.map((d) => (
                      <th key={d} className="py-2.5 px-2 text-center font-mono">
                        {d.slice(8, 10)}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right">P</th>
                    <th className="py-2.5 px-3 text-right">A</th>
                    <th className="py-2.5 px-3 text-right">L</th>
                    <th className="py-2.5 px-3 text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {monthlyRows.map((r) => (
                    <tr key={r.studentId} className="hover:bg-neutral-50">
                      <td className="py-2 px-3 font-mono tabular-nums text-neutral-500">{r.sNo}</td>
                      <td className="py-2 px-3 font-mono tabular-nums font-semibold">{r.rollNumber}</td>
                      <td className="py-2 px-3 font-medium">{r.fullName}</td>
                      {monthlyDates.map((d) => {
                        const st = r.days[d] || '-';
                        return (
                          <td
                            key={d}
                            className={`py-2 px-2 text-center font-mono font-bold ${
                              st === 'P' ? 'text-[#25A444]' : st === 'A' ? 'text-[#A31C1B]' : st === 'L' ? 'text-amber-700' : 'text-neutral-300'
                            }`}
                          >
                            {st}
                          </td>
                        );
                      })}
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-[#25A444] font-semibold">{r.present}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-[#A31C1B] font-semibold">{r.absent}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-amber-700 font-semibold">{r.leave}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-bold">{r.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmFinalize}
        title="Save Attendance Permanently?"
        description={`Once finalized for ${date}, this register will be locked permanently in the GTC database. Teachers will have view-only access unless unlocked by the Administrator.`}
        confirmLabel="Yes, Save Permanently"
        loading={saving}
        onConfirm={() => void handleSave(true)}
        onCancel={() => setConfirmFinalize(false)}
      />

      <ConfirmDialog
        open={confirmDeleteDay}
        title="Delete Attendance Register?"
        description={`Permanently delete all saved attendance entries and lock status for the selected class/section on ${date}? This action is recorded in the GTC audit log.`}
        confirmLabel="Delete Day Register"
        variant="danger"
        loading={deletingDay}
        onConfirm={() => void handleDeleteDay()}
        onCancel={() => setConfirmDeleteDay(false)}
      />

      {showUnlock && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={handleUnlock} className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-neutral-200 space-y-4">
            <h3 className="text-base font-bold text-[#171717]">Admin Unlock Attendance Register</h3>
            <p className="text-xs text-neutral-600">
              Provide an audit reason for unlocking attendance on <span className="font-mono font-semibold">{date}</span>.
            </p>
            <input
              type="text"
              required
              value={unlockReason}
              onChange={(e) => setUnlockReason(e.target.value)}
              placeholder="e.g. Correcting late arrival mark"
              className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm focus:border-[#39C95A] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUnlock(false)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium text-neutral-700"
              >
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#A31C1B] px-4 py-2 text-xs font-bold text-white">
                Unlock Register
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
