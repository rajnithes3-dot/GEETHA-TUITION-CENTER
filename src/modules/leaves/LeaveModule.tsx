import {Calendar, CheckCircle2, Pencil, Trash2, XCircle} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {ConfirmDialog} from '../../components/ConfirmDialog';
import {useApp} from '../../contexts/AppContext';
import {apiFetch} from '../../services/api';

interface LeaveItem {
  id: string;
  leave_code: string;
  applicant_role: string;
  student_id: string | null;
  teacher_id: string | null;
  student_name?: string;
  teacher_name?: string;
  applicant_name?: string;
  class_name?: string;
  section_name?: string;
  from_date: string;
  num_days: number;
  to_date: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  admin_remarks: string;
  reviewed_by: string | null;
  created_at: string;
}

function calcToDate(fromDate: string, days: number): string {
  if (!fromDate || days < 1) return '';
  const [y, m, d] = fromDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days - 1);
  return dt.toISOString().slice(0, 10);
}

export const LeaveModule: React.FC<{
  linkedChildren?: Array<{id: string; full_name: string; class_name?: string; section_name?: string}>;
  selectedChildId?: string;
}> = ({linkedChildren, selectedChildId}) => {
  const {user, notify} = useApp();
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [filter, setFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');
  const [loading, setLoading] = useState(true);

  // Application form
  const [fromDate, setFromDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [numDays, setNumDays] = useState(1);
  const [reason, setReason] = useState('');
  const [childId, setChildId] = useState(selectedChildId || '');
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<{leaveCode: string; fromDate: string; toDate: string} | null>(null);

  // Admin review remarks map & Edit/Delete state
  const [remarksById, setRemarksById] = useState<Record<string, string>>({});
  const [editingLeave, setEditingLeave] = useState<LeaveItem | null>(null);
  const [editFromDate, setEditFromDate] = useState('');
  const [editNumDays, setEditNumDays] = useState(1);
  const [editReason, setEditReason] = useState('');
  const [editAdminRemarks, setEditAdminRemarks] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<LeaveItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (selectedChildId) setChildId(selectedChildId);
    else if (linkedChildren?.length && !childId) setChildId(linkedChildren[0].id);
  }, [selectedChildId, linkedChildren, childId]);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{leaves: LeaveItem[]}>('/api/leaves');
      setLeaves(res.leaves || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load leave records.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadLeaves();
  }, [loadLeaves]);

  const computedToDate = calcToDate(fromDate, numDays);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{leaveCode: string; fromDate: string; toDate: string}>('/api/leaves', {
        method: 'POST',
        body: JSON.stringify({
          fromDate,
          numDays,
          reason,
          studentId: user?.role === 'parent' ? childId : undefined,
        }),
      });
      setConfirmation(res);
      notify('success', `Leave request ${res.leaveCode} submitted permanently.`);
      setReason('');
      setNumDays(1);
      await loadLeaves();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to submit leave request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id: string, status: 'Approved' | 'Rejected') => {
    try {
      await apiFetch(`/api/leaves/${encodeURIComponent(id)}/review`, {
        method: 'PATCH',
        body: JSON.stringify({status, adminRemarks: remarksById[id] || ''}),
      });
      notify('success', `Leave application ${status.toLowerCase()}.`);
      await loadLeaves();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update leave status.');
    }
  };

  const openEditLeave = (item: LeaveItem) => {
    setEditingLeave(item);
    setEditFromDate(item.from_date);
    setEditNumDays(item.num_days);
    setEditReason(item.reason || '');
    setEditAdminRemarks(item.admin_remarks || '');
  };

  const handleSaveEditLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLeave) return;
    try {
      await apiFetch(`/api/leaves/${encodeURIComponent(editingLeave.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fromDate: editFromDate,
          numDays: editNumDays,
          reason: editReason,
          adminRemarks: editAdminRemarks,
        }),
      });
      notify('success', `Leave request ${editingLeave.leave_code} updated.`);
      setEditingLeave(null);
      await loadLeaves();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update leave request.');
    }
  };

  const handleDeleteLeave = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/leaves/${encodeURIComponent(deleteTarget.id)}`, {method: 'DELETE'});
      notify('success', `Leave request ${deleteTarget.leave_code} deleted.`);
      setDeleteTarget(null);
      await loadLeaves();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to delete leave request.');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = leaves.filter((l) => filter === 'All' || l.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Leave Management</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            {user?.role === 'admin'
              ? 'Review student, parent, and teacher leave requests. Approved student leaves reflect automatically in Attendance.'
              : 'Submit leave applications and track permanent approval status and history.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-neutral-200/80 rounded-lg">
          {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                filter === tab ? 'bg-[#171717] text-white' : 'text-neutral-700'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Application Form (Student / Parent / Teacher) */}
      {user?.role !== 'admin' && (
        <form onSubmit={handleApply} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">
            {user?.role === 'parent' ? 'Apply Leave for Linked Child' : 'Apply for Leave'}
          </h2>

          {confirmation && (
            <div className="rounded-lg bg-[#39C95A]/15 border border-[#39C95A] px-4 py-3 text-xs text-[#171717] flex items-center justify-between gap-3">
              <span>
                Submitted! Leave Request ID: <strong className="font-mono">{confirmation.leaveCode}</strong> · Period:{' '}
                <strong className="font-mono">
                  {confirmation.fromDate} to {confirmation.toDate}
                </strong>
              </span>
              <button type="button" onClick={() => setConfirmation(null)} className="font-bold underline">
                Dismiss
              </button>
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4">
            {user?.role === 'parent' && linkedChildren && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Select Child *</label>
                <select
                  required
                  value={childId}
                  onChange={(e) => setChildId(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:border-[#39C95A] focus:outline-none"
                >
                  {linkedChildren.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.full_name} ({ch.class_name} {ch.section_name})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">From Date *</label>
              <input
                type="date"
                required
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Number of Days *</label>
              <input
                type="number"
                required
                min={1}
                max={60}
                value={numDays}
                onChange={(e) => setNumDays(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
              />
            </div>
          </div>

          {/* Calculated Leave Period Banner */}
          <div className="rounded-lg bg-[#F8FAFC] border border-neutral-200 px-4 py-2.5 flex items-center gap-2 text-xs text-neutral-700">
            <Calendar className="h-4 w-4 text-[#39C95A]" />
            <span>
              Calculated Leave Period:{' '}
              <strong className="font-mono text-[#171717]">
                {fromDate} → {computedToDate}
              </strong>{' '}
              ({numDays} {numDays === 1 ? 'day' : 'days'})
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Reason for Leave (Optional)</label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional reason or note for faculty/admin"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#39C95A] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#39C95A] px-5 py-2.5 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
          >
            {submitting ? 'Submitting...' : 'Submit Leave Application'}
          </button>
        </form>
      )}

      {/* Permanent Leave History Table */}
      <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-neutral-500">Loading leave applications...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500">No leave records found in this category.</div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {filtered.map((item) => (
              <div key={item.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                    <span className="font-mono font-bold text-[#171717]">{item.leave_code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{item.applicant_role} Request</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-bold ${
                        item.status === 'Approved'
                          ? 'text-[#25A444]'
                          : item.status === 'Rejected'
                            ? 'text-[#A31C1B]'
                            : 'text-amber-700'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <p className="text-sm font-bold text-[#171717]">
                    {item.student_name || item.teacher_name || item.applicant_name || 'Applicant'}
                    {item.class_name ? ` (${item.class_name} ${item.section_name || ''})` : ''}
                  </p>

                  <p className="text-xs font-mono text-neutral-700">
                    {item.from_date} to {item.to_date} ({item.num_days} day{item.num_days > 1 ? 's' : ''})
                  </p>
                  {item.reason && <p className="text-xs text-neutral-600">Reason: {item.reason}</p>}
                  {item.admin_remarks && (
                    <p className="text-xs text-[#171717] font-medium">
                      Admin Remarks ({item.reviewed_by}): {item.admin_remarks}
                    </p>
                  )}
                </div>

                {user?.role === 'admin' && (
                  <div className="flex flex-wrap items-center gap-2">
                    {item.status === 'Pending' && (
                      <>
                        <input
                          type="text"
                          value={remarksById[item.id] || ''}
                          onChange={(e) => setRemarksById((prev) => ({...prev, [item.id]: e.target.value}))}
                          placeholder="Optional Admin remarks..."
                          className="rounded-lg border border-neutral-300 px-3 py-2 text-xs w-48 focus:border-[#39C95A] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleReview(item.id, 'Approved')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#39C95A] px-3 py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReview(item.id, 'Rejected')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#A31C1B] px-3 py-2 text-xs font-bold text-white hover:bg-[#821514] transition"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditLeave(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-2.5 py-2 text-xs font-semibold text-[#171717] hover:bg-neutral-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#A31C1B]/40 px-2.5 py-2 text-xs font-semibold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
                      aria-label="Delete leave request"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Leave Request?"
        description={
          deleteTarget
            ? `Permanently delete leave request ${deleteTarget.leave_code} (${deleteTarget.student_name || deleteTarget.teacher_name || deleteTarget.applicant_name || 'Applicant'}, ${deleteTarget.from_date} to ${deleteTarget.to_date})? This action is logged.`
            : ''
        }
        confirmLabel="Delete Leave"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDeleteLeave()}
        onCancel={() => setDeleteTarget(null)}
      />

      {user?.role === 'admin' && editingLeave && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveEditLeave}
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-neutral-200 space-y-4"
          >
            <h3 className="text-base font-bold text-[#171717]">Edit Leave Request ({editingLeave.leave_code})</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">From Date *</label>
                <input
                  type="date"
                  required
                  value={editFromDate}
                  onChange={(e) => setEditFromDate(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Days *</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={60}
                  value={editNumDays}
                  onChange={(e) => setEditNumDays(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Reason</label>
              <textarea
                rows={2}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Admin Remarks</label>
              <input
                type="text"
                value={editAdminRemarks}
                onChange={(e) => setEditAdminRemarks(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingLeave(null)}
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
