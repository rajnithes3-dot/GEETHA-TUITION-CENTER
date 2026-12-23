import {Archive, Megaphone, Pencil, Plus, Trash2} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {ConfirmDialog} from '../../components/ConfirmDialog';
import {useApp} from '../../contexts/AppContext';
import {apiFetch} from '../../services/api';
import type {AnnouncementItem} from '../../types/gtc';

export const AnnouncementsModule: React.FC = () => {
  const {user, bootstrap, refreshBootstrap, notify} = useApp();
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState('General');
  const [audience, setAudience] = useState('Everyone');
  const [classId, setClassId] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [publishDate, setPublishDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnnouncementItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const classes = bootstrap?.classes || [];

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{announcements: AnnouncementItem[]}>('/api/announcements');
      setAnnouncements(res.announcements || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load announcements.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setMessage('');
    setCategory('General');
    setAudience('Everyone');
    setClassId('');
    setIsPublic(false);
    setPublishDate(new Date().toISOString().slice(0, 10));
    setExpiryDate('');
  };

  const openEditAnnouncement = (a: AnnouncementItem) => {
    setEditingId(a.id);
    setTitle(a.title);
    setMessage(a.message);
    setCategory(a.category || 'General');
    setAudience(a.audience || 'Everyone');
    setClassId(a.class_id || '');
    setIsPublic(a.is_public === 1);
    setPublishDate(a.publish_date || new Date().toISOString().slice(0, 10));
    setExpiryDate(a.expiry_date || '');
    setShowForm(true);
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiFetch(`/api/announcements/${encodeURIComponent(editingId)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title,
            message,
            category,
            audience,
            classId: audience === 'Class' ? classId : '',
            isPublic,
            expiryDate,
          }),
        });
        notify('success', 'Announcement updated across authorized portals.');
      } else {
        await apiFetch('/api/announcements', {
          method: 'POST',
          body: JSON.stringify({
            title,
            message,
            category,
            audience,
            classId: audience === 'Class' ? classId : '',
            isPublic,
            status: 'Published',
            publishDate,
            expiryDate,
          }),
        });
        notify('success', 'Global announcement published across authorized portals.');
      }
      setShowForm(false);
      resetForm();
      await Promise.all([loadAnnouncements(), refreshBootstrap()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save announcement.');
    }
  };

  const handleStatusChange = async (id: string, status: 'Published' | 'Draft' | 'Archived') => {
    try {
      await apiFetch(`/api/announcements/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({status}),
      });
      notify('success', `Announcement marked as ${status}.`);
      await Promise.all([loadAnnouncements(), refreshBootstrap()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDeleteAnnouncement = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/announcements/${encodeURIComponent(deleteTarget.id)}`, {method: 'DELETE'});
      notify('success', `Announcement "${deleteTarget.title}" deleted.`);
      setDeleteTarget(null);
      await Promise.all([loadAnnouncements(), refreshBootstrap()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to delete announcement.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Global Announcements</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Centralized notices synced automatically to targeted portals, dashboards, and the public website.
          </p>
        </div>
        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                setShowForm(false);
                resetForm();
              } else {
                resetForm();
                setShowForm(true);
              }
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2.5 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
          >
            <Plus className="h-4 w-4" />
            <span>{showForm ? 'Close Form' : 'New Announcement'}</span>
          </button>
        )}
      </div>

      {user?.role === 'admin' && showForm && (
        <form onSubmit={handleSaveAnnouncement} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">
            {editingId ? 'Edit Announcement' : 'Create & Publish Announcement'}
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Announcement Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Unit Test Timetable Published"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#39C95A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="General">General</option>
                <option value="Academic">Academic</option>
                <option value="Holiday">Holiday</option>
                <option value="Examination">Examination</option>
                <option value="Important">Important</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Target Audience</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Everyone">Everyone (All Portals)</option>
                <option value="Teachers">Teachers Only</option>
                <option value="Students">Students Only</option>
                <option value="Parents">Parents Only</option>
                <option value="Class">Specific Class</option>
              </select>
            </div>
            {audience === 'Class' && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Select Class *</label>
                <select
                  required
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Choose Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Publication Date</label>
              <input
                type="date"
                value={publishDate}
                onChange={(e) => setPublishDate(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Expiry Date (Optional)</label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Message *</label>
            <textarea
              required
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write clear official notice details..."
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#39C95A] focus:outline-none"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#171717] cursor-pointer">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="accent-[#39C95A]" />
            <span>Also publish on Public Website Notice Board</span>
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-[#39C95A] px-5 py-2 text-xs font-bold text-[#171717]">
              {editingId ? 'Save Changes' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {loading ? (
          <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
            Loading announcements...
          </div>
        ) : announcements.length === 0 ? (
          <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
            No announcements available right now.
          </div>
        ) : (
          announcements.map((a) => (
            <div key={a.id} className="rounded-xl bg-white border border-neutral-200 p-5 flex flex-col sm:flex-row justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                  <Megaphone className="h-3.5 w-3.5 text-[#39C95A]" />
                  <span className="font-bold text-[#171717]">{a.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Audience: {a.audience}{a.class_name ? ` (${a.class_name})` : ''}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{a.publish_date}</span>
                  {a.is_public === 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#25A444] font-semibold">Public Website</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className={a.status === 'Published' ? 'text-[#25A444] font-semibold' : 'text-neutral-500'}>
                    {a.status}
                  </span>
                </div>
                <h2 className="text-base font-bold text-[#171717]">{a.title}</h2>
                <p className="text-sm text-neutral-600 whitespace-pre-line leading-relaxed">{a.message}</p>
              </div>

              {user?.role === 'admin' && (
                <div className="flex flex-wrap sm:flex-col items-end gap-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditAnnouncement(a)}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold text-[#171717] hover:bg-neutral-100"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(a)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#A31C1B]/40 px-2.5 py-1.5 text-xs font-semibold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
                      aria-label="Delete announcement"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  {a.status !== 'Published' ? (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(a.id, 'Published')}
                      className="rounded-lg bg-[#39C95A] px-3 py-1.5 text-xs font-bold text-[#171717]"
                    >
                      Publish
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(a.id, 'Draft')}
                      className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-neutral-700"
                    >
                      Unpublish
                    </button>
                  )}
                  {a.status !== 'Archived' && (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(a.id, 'Archived')}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-[#A31C1B]"
                    >
                      <Archive className="h-3 w-3" />
                      <span>Archive</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Announcement?"
        description={
          deleteTarget
            ? `Permanently delete announcement "${deleteTarget.title}" from the GTC database and public notice board? This action is recorded in the audit log.`
            : ''
        }
        confirmLabel="Delete Announcement"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDeleteAnnouncement()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
