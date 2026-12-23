import {Calendar, ChevronLeft, ChevronRight, PieChart as PieIcon} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {Cell, Pie, PieChart, ResponsiveContainer, Tooltip} from 'recharts';
import {useApp} from '../../contexts/AppContext';
import {apiFetch} from '../../services/api';

interface AttendanceRecord {
  date: string;
  status: 'P' | 'A' | 'L';
  is_finalized: number;
  marked_by: string;
}

interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  leave: number;
  presentPct: number;
  absentPct: number;
  leavePct: number;
  presentDates: string[];
  absentDates: string[];
  leaveDates: string[];
}

function formatDayLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {weekday: 'long', day: '2-digit', month: 'short', year: 'numeric'});
}

export const StudentAttendanceView: React.FC<{studentId: string; studentName?: string}> = ({
  studentId,
  studentName,
}) => {
  const {notify} = useApp();
  const [format, setFormat] = useState<'calendar' | 'pie'>('calendar');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlice, setSelectedSlice] = useState<'P' | 'A' | 'L'>('A');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    setLoading(true);
    apiFetch<{records: AttendanceRecord[]; summary: AttendanceSummary}>(
      `/api/attendance/student/${encodeURIComponent(studentId)}?month=${encodeURIComponent(month)}`
    )
      .then((res) => {
        if (!active) return;
        setRecords(res.records || []);
        setSummary(res.summary);
        setSelectedDate('');
      })
      .catch((err) => notify('error', err instanceof Error ? err.message : 'Unable to load attendance.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [studentId, month, notify]);

  const shiftMonth = (delta: number) => {
    const [y, m] = month.split('-').map(Number);
    const dt = new Date(y, m - 1 + delta, 1);
    setMonth(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  };

  const [yearNum, monthNum] = month.split('-').map(Number);
  const firstDayOfWeek = new Date(yearNum, monthNum - 1, 1).getDay();
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const monthTitle = new Date(yearNum, monthNum - 1, 1).toLocaleDateString('en-IN', {month: 'long', year: 'numeric'});

  const recordMap = new Map(records.map((r) => [r.date, r]));
  const selectedRec = selectedDate ? recordMap.get(selectedDate) : null;

  const pieData = summary
    ? [
        {name: 'Present', code: 'P' as const, value: summary.present, pct: summary.presentPct, color: '#39C95A'},
        {name: 'Absent', code: 'A' as const, value: summary.absent, pct: summary.absentPct, color: '#A31C1B'},
        {name: 'Leave', code: 'L' as const, value: summary.leave, pct: summary.leavePct, color: '#171717'},
      ].filter((d) => d.value > 0)
    : [];

  const activeSliceDates =
    selectedSlice === 'A'
      ? summary?.absentDates || []
      : selectedSlice === 'P'
        ? summary?.presentDates || []
        : summary?.leaveDates || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">
            {studentName ? `${studentName} — Attendance` : 'My Attendance'}
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Switch between Monthly Calendar View and Interactive Pie Chart View to inspect exact attendance dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2 py-1">
            <button type="button" onClick={() => shiftMonth(-1)} className="p-1 hover:bg-neutral-100 rounded" aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 text-xs font-bold font-mono">{monthTitle}</span>
            <button type="button" onClick={() => shiftMonth(1)} className="p-1 hover:bg-neutral-100 rounded" aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-neutral-200/80 rounded-lg">
            <button
              type="button"
              onClick={() => setFormat('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                format === 'calendar' ? 'bg-[#171717] text-white' : 'text-neutral-700'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Calendar View</span>
            </button>
            <button
              type="button"
              onClick={() => setFormat('pie')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                format === 'pie' ? 'bg-[#171717] text-white' : 'text-neutral-700'
              }`}
            >
              <PieIcon className="h-3.5 w-3.5" />
              <span>Pie Chart View</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-neutral-200 p-4">
          <p className="text-xs text-neutral-500">Attendance Rate</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#171717]">{summary?.presentPct ?? 0}%</p>
        </div>
        <div className="rounded-xl bg-white border border-neutral-200 p-4">
          <p className="text-xs text-neutral-500">Present Days (P)</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#25A444]">{summary?.present ?? 0}</p>
        </div>
        <div className="rounded-xl bg-white border border-neutral-200 p-4">
          <p className="text-xs text-neutral-500">Absent Days (A)</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#A31C1B]">{summary?.absent ?? 0}</p>
        </div>
        <div className="rounded-xl bg-white border border-neutral-200 p-4">
          <p className="text-xs text-neutral-500">Leave Days (L)</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#171717]">{summary?.leave ?? 0}</p>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          Loading attendance data...
        </div>
      ) : format === 'calendar' ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-xl bg-white border border-neutral-200 p-5">
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-neutral-500 mb-3">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {Array.from({length: firstDayOfWeek}).map((_, i) => (
                <div key={`empty-${i}`} className="h-14 rounded-lg bg-neutral-50/50" />
              ))}
              {Array.from({length: daysInMonth}).map((_, i) => {
                const day = i + 1;
                const iso = `${month}-${String(day).padStart(2, '0')}`;
                const rec = recordMap.get(iso);
                const selected = selectedDate === iso;
                const cellStyle = !rec
                  ? 'bg-neutral-50 text-neutral-500 border-neutral-200'
                  : rec.status === 'P'
                    ? 'bg-[#39C95A]/15 text-[#171717] border-[#39C95A]'
                    : rec.status === 'A'
                      ? 'bg-[#A31C1B]/15 text-[#A31C1B] border-[#A31C1B]'
                      : 'bg-[#171717] text-white border-[#171717]';
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className={`h-14 rounded-lg border p-1.5 flex flex-col items-center justify-center transition ${cellStyle} ${
                      selected ? 'ring-2 ring-offset-1 ring-[#171717]' : ''
                    }`}
                  >
                    <span className="text-xs font-mono font-bold tabular-nums">{day}</span>
                    <span className="text-[10px] font-bold mt-0.5">{rec ? rec.status : '—'}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 pt-4 border-t border-neutral-200 flex flex-wrap gap-5 text-xs text-neutral-600">
              <span><strong className="text-[#25A444]">P</strong> · Present</span>
              <span><strong className="text-[#A31C1B]">A</strong> · Absent</span>
              <span><strong className="text-[#171717]">L</strong> · Leave</span>
              <span><strong>—</strong> · Not Marked / Holiday</span>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl bg-white border border-neutral-200 p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#171717]">Selected Date Details</h2>
              {selectedDate ? (
                <div className="mt-4 space-y-3 text-sm">
                  <p className="font-semibold text-[#171717]">{formatDayLabel(selectedDate)}</p>
                  {selectedRec ? (
                    <div className="rounded-lg bg-[#F8FAFC] border border-neutral-200 p-4 space-y-2 text-xs">
                      <p>
                        Status:{' '}
                        <strong
                          className={
                            selectedRec.status === 'P'
                              ? 'text-[#25A444]'
                              : selectedRec.status === 'A'
                                ? 'text-[#A31C1B]'
                                : 'text-[#171717]'
                          }
                        >
                          {selectedRec.status === 'P' ? 'Present (P)' : selectedRec.status === 'A' ? 'Absent (A)' : 'Approved Leave (L)'}
                        </strong>
                      </p>
                      <p className="text-neutral-600">Marked By: {selectedRec.marked_by}</p>
                      <p className="text-neutral-600">Record State: {selectedRec.is_finalized ? 'Finalized Permanently' : 'Draft'}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-neutral-500">No attendance record was marked on this date.</p>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-xs text-neutral-500">Select any date on the monthly calendar to view its attendance details.</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl bg-white border border-neutral-200 p-6">
            <h2 className="text-sm font-bold text-[#171717]">Monthly Attendance Distribution</h2>
            <p className="text-xs text-neutral-500 mt-1">
              Click any slice (Present, Absent, or Leave) to inspect the exact dates and days of the month.
            </p>
            {pieData.length === 0 ? (
              <div className="py-16 text-center text-sm text-neutral-500">No attendance recorded for {monthTitle} yet.</div>
            ) : (
              <div className="h-72 mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={95}
                      paddingAngle={3}
                      onClick={(entry: {payload?: {code?: 'P' | 'A' | 'L'}; code?: 'P' | 'A' | 'L'}) => {
                        const code = entry?.payload?.code ?? entry?.code;
                        if (code) setSelectedSlice(code);
                      }}
                      className="cursor-pointer"
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.code} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => [`${val} day(s)`, String(name)]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Accessible Clickable Slice Legend Buttons */}
            <div className="mt-4 flex flex-wrap gap-2">
              {([
                {code: 'P' as const, label: `Present (${summary?.presentPct ?? 0}%)`, cls: 'border-[#39C95A] text-[#171717]'},
                {code: 'A' as const, label: `Absent (${summary?.absentPct ?? 0}%)`, cls: 'border-[#A31C1B] text-[#A31C1B]'},
                {code: 'L' as const, label: `Leave (${summary?.leavePct ?? 0}%)`, cls: 'border-[#171717] text-[#171717]'},
              ]).map((btn) => (
                <button
                  key={btn.code}
                  type="button"
                  onClick={() => setSelectedSlice(btn.code)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    selectedSlice === btn.code
                      ? btn.code === 'P'
                        ? 'bg-[#39C95A] text-[#171717] border-[#39C95A]'
                        : btn.code === 'A'
                          ? 'bg-[#A31C1B] text-white border-[#A31C1B]'
                          : 'bg-[#171717] text-white border-[#171717]'
                      : `bg-white ${btn.cls}`
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl bg-white border border-neutral-200 p-6">
            <h2 className="text-sm font-bold text-[#171717]">
              {selectedSlice === 'A'
                ? 'Exact Absent Dates'
                : selectedSlice === 'P'
                  ? 'Exact Present Dates'
                  : 'Exact Approved Leave Dates'}{' '}
              ({activeSliceDates.length})
            </h2>
            <p className="text-xs text-neutral-500 mt-1">Showing exact calendar dates and weekdays for {monthTitle}.</p>

            {activeSliceDates.length === 0 ? (
              <div className="mt-6 rounded-lg bg-[#F8FAFC] border border-neutral-200 p-6 text-center text-xs text-neutral-500">
                No {selectedSlice === 'A' ? 'absent' : selectedSlice === 'P' ? 'present' : 'leave'} dates recorded in {monthTitle}.
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-neutral-200 border border-neutral-200 rounded-lg max-h-80 overflow-y-auto">
                {activeSliceDates.map((d) => (
                  <li key={d} className="px-4 py-3 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#171717]">{formatDayLabel(d)}</span>
                    <span
                      className={`font-mono font-bold ${
                        selectedSlice === 'A' ? 'text-[#A31C1B]' : selectedSlice === 'P' ? 'text-[#25A444]' : 'text-[#171717]'
                      }`}
                    >
                      {d}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
