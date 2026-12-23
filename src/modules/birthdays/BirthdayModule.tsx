import {Cake, Download, Pencil, Plus, Trash2} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {ConfirmDialog} from '../../components/ConfirmDialog';
import {GtcLogo} from '../../components/GtcLogo';
import {useApp} from '../../contexts/AppContext';
import {apiFetch, getSafeAssetUrl} from '../../services/api';
import {downloadBirthdayCardPdf} from '../../utils/pdfGenerator';

interface BirthdayStudent {
  id: string;
  full_name: string;
  dob: string;
  photo_url: string;
  roll_number: string;
  class_name: string;
  section_name: string;
}

interface BirthdayTemplate {
  id: string;
  name: string;
  accent_color: string;
  greeting_text: string;
  background_url: string;
}

export const BirthdayModule: React.FC = () => {
  const {user, bootstrap, resolvedLogoUrl, notify} = useApp();
  const [todayList, setTodayList] = useState<BirthdayStudent[]>([]);
  const [monthList, setMonthList] = useState<BirthdayStudent[]>([]);
  const [allStudents, setAllStudents] = useState<BirthdayStudent[]>([]);
  const [templates, setTemplates] = useState<BirthdayTemplate[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedTplId, setSelectedTplId] = useState('');
  const [loading, setLoading] = useState(true);

  // Admin template create / edit / delete state
  const [showTplForm, setShowTplForm] = useState(false);
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplColor, setTplColor] = useState('#39C95A');
  const [tplGreeting, setTplGreeting] = useState('');
  const [deleteTplTarget, setDeleteTplTarget] = useState<BirthdayTemplate | null>(null);
  const [deletingTpl, setDeletingTpl] = useState(false);

  const loadBirthdays = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        today: BirthdayStudent[];
        thisMonth?: BirthdayStudent[];
        allStudents?: BirthdayStudent[];
        templates: BirthdayTemplate[];
      }>('/api/birthdays');
      setTodayList(res.today || []);
      setMonthList(res.thisMonth || []);
      setAllStudents(res.allStudents || []);
      setTemplates(res.templates || []);
      if (res.templates?.length) setSelectedTplId(res.templates[0].id);
      if (res.today?.length) setSelectedStudentId(res.today[0].id);
      else if (res.allStudents?.length) setSelectedStudentId(res.allStudents[0].id);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load birthday data.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadBirthdays();
  }, [loadBirthdays]);

  const openEditTemplate = (tpl: BirthdayTemplate) => {
    setEditingTplId(tpl.id);
    setTplName(tpl.name);
    setTplColor(tpl.accent_color || '#39C95A');
    setTplGreeting(tpl.greeting_text || '');
    setShowTplForm(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingTplId) {
        await apiFetch(`/api/birthdays/templates/${encodeURIComponent(editingTplId)}`, {
          method: 'PATCH',
          body: JSON.stringify({name: tplName, accentColor: tplColor, greetingText: tplGreeting}),
        });
        notify('success', `Template "${tplName}" updated.`);
      } else {
        const fd = new FormData();
        fd.append('name', tplName);
        fd.append('accentColor', tplColor);
        fd.append('greetingText', tplGreeting);
        await apiFetch('/api/birthdays/templates', {method: 'POST', body: fd});
        notify('success', 'Birthday card template added.');
      }
      setShowTplForm(false);
      setEditingTplId(null);
      setTplName('');
      setTplGreeting('');
      await loadBirthdays();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save template.');
    }
  };

  const handleDeleteTemplate = async () => {
    if (!deleteTplTarget) return;
    setDeletingTpl(true);
    try {
      await apiFetch(`/api/birthdays/templates/${encodeURIComponent(deleteTplTarget.id)}`, {method: 'DELETE'});
      notify('success', `Birthday template "${deleteTplTarget.name}" deleted.`);
      setDeleteTplTarget(null);
      await loadBirthdays();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to delete template.');
    } finally {
      setDeletingTpl(false);
    }
  };

  const activeTemplate = templates.find((t) => t.id === selectedTplId) || templates[0];
  const candidatePool = user?.role === 'admin' ? allStudents : todayList;
  const activeStudent = candidatePool.find((s) => s.id === selectedStudentId) || todayList[0] || allStudents[0];
  const inst = bootstrap?.institution;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Birthday Cards & Wishes</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Automatic birthday detection from student dates of birth using the centrally managed GTC logo.
          </p>
        </div>
        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={() => {
              if (showTplForm) {
                setShowTplForm(false);
                setEditingTplId(null);
              } else {
                setEditingTplId(null);
                setTplName('');
                setTplColor('#39C95A');
                setTplGreeting('');
                setShowTplForm(true);
              }
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]"
          >
            <Plus className="h-4 w-4" />
            <span>{showTplForm ? 'Close Template Form' : 'Add Card Template'}</span>
          </button>
        )}
      </div>

      {user?.role === 'admin' && showTplForm && (
        <form onSubmit={handleSaveTemplate} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">
            {editingTplId ? 'Edit Birthday Card Template' : 'Create Custom GTC Birthday Card Template'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Template Name *</label>
              <input
                type="text"
                required
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="e.g. GTC Star Achiever Wishes"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Accent Colour</label>
              <select
                value={tplColor}
                onChange={(e) => setTplColor(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="#39C95A">Aurora Green (#39C95A)</option>
                <option value="#171717">Charcoal Black (#171717)</option>
                <option value="#A31C1B">Crimson Red (#A31C1B)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Birthday Greeting Message *</label>
            <textarea
              required
              rows={2}
              value={tplGreeting}
              onChange={(e) => setTplGreeting(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-lg bg-[#171717] px-5 py-2 text-xs font-bold text-white">
            Save Template
          </button>
        </form>
      )}

      {loading ? (
        <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          Checking student birthdays...
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: Today's & Monthly Birthdays */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-xl bg-white border border-neutral-200 p-5">
              <h2 className="text-sm font-bold text-[#171717] flex items-center gap-2">
                <Cake className="h-4 w-4 text-[#39C95A]" />
                <span>Today&apos;s Birthdays ({todayList.length})</span>
              </h2>
              {todayList.length === 0 ? (
                <p className="mt-3 text-xs text-neutral-500">No student birthdays fall on today&apos;s date.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {todayList.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedStudentId(s.id)}
                      className={`w-full text-left rounded-lg border p-3 transition flex items-center justify-between ${
                        activeStudent?.id === s.id ? 'border-[#39C95A] bg-[#39C95A]/10' : 'border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-[#171717]">{s.full_name}</p>
                        <p className="text-xs text-neutral-500">
                          {s.class_name} {s.section_name} · DOB {s.dob}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#25A444]">Preview</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {user?.role === 'admin' && (
              <div className="rounded-xl bg-white border border-neutral-200 p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#171717]">Generate Card for Any Student</h2>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">Student</label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Select Student</option>
                    {allStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} ({s.class_name} {s.section_name} · {s.dob})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">GTC Birthday Template</label>
                  <select
                    value={selectedTplId}
                    onChange={(e) => setSelectedTplId(e.target.value)}
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                {monthList.length > 0 && (
                  <p className="text-xs text-neutral-500 pt-2 border-t border-neutral-200">
                    Birthdays this month: {monthList.map((s) => `${s.full_name} (${s.dob.slice(5)})`).join(' · ')}
                  </p>
                )}
                {templates.length > 0 && (
                  <div className="pt-3 border-t border-neutral-200 space-y-2">
                    <p className="text-xs font-bold text-[#171717]">Manage Templates ({templates.length})</p>
                    {templates.map((t) => (
                      <div key={t.id} className="flex items-center justify-between gap-2 text-xs py-1">
                        <span className="font-medium text-neutral-700 truncate">{t.name}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditTemplate(t)}
                            className="inline-flex items-center gap-1 rounded border border-neutral-300 px-2 py-1 text-[11px] font-semibold text-[#171717] hover:bg-neutral-100"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTplTarget(t)}
                            className="inline-flex items-center rounded border border-[#A31C1B]/40 px-2 py-1 text-[11px] font-semibold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
                            aria-label={`Delete template ${t.name}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Live GTC Birthday Card Preview & Download */}
          <div className="lg:col-span-7">
            {activeStudent && activeTemplate && inst ? (
              <div className="rounded-2xl bg-white border-2 border-[#171717] overflow-hidden shadow-md">
                <div className="bg-[#171717] text-white px-6 py-5 flex items-center justify-between border-b-4 border-[#39C95A]">
                  <div className="flex items-center gap-3">
                    <GtcLogo size="md" />
                    <div>
                      <p className="text-base font-extrabold">{inst.name}</p>
                      <p className="text-xs text-neutral-300">{inst.tagline}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void downloadBirthdayCardPdf({
                        institution: inst,
                        logoUrl: resolvedLogoUrl,
                        studentName: activeStudent.full_name,
                        className: activeStudent.class_name,
                        sectionName: activeStudent.section_name,
                        dob: activeStudent.dob,
                        greetingText: activeTemplate.greeting_text,
                        accentColor: activeTemplate.accent_color,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download Card PDF</span>
                  </button>
                </div>

                <div className="p-8 text-center space-y-4">
                  {activeStudent.photo_url && (
                    <img
                      src={getSafeAssetUrl(activeStudent.photo_url)}
                      alt={activeStudent.full_name}
                      referrerPolicy="no-referrer"
                      className="h-24 w-24 rounded-full object-cover mx-auto border-4 border-[#39C95A]"
                    />
                  )}
                  <p className="text-xs font-bold tracking-widest uppercase text-[#A31C1B]">GTC Celebration Wishes</p>
                  <h2 className="text-3xl font-extrabold text-[#171717]">Happy Birthday, {activeStudent.full_name}!</h2>
                  <p className="text-xs font-mono text-neutral-500">
                    Class {activeStudent.class_name} {activeStudent.section_name} · Roll No {activeStudent.roll_number}
                  </p>
                  <p className="text-sm text-neutral-700 max-w-md mx-auto leading-relaxed pt-2">
                    {activeTemplate.greeting_text}
                  </p>
                  <p className="pt-4 font-serif italic text-xl font-bold text-[#171717]">
                    With warm wishes — {inst.authorizedSignature || 'GEETHA'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
                {user?.role === 'admin'
                  ? 'Add students with dates of birth to preview and download official GTC Birthday Cards.'
                  : 'Your personalized GTC Birthday Card will appear automatically on your birthday.'}
              </div>
            )}
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteTplTarget)}
        title="Delete Birthday Card Template?"
        description={
          deleteTplTarget
            ? `Permanently delete template "${deleteTplTarget.name}"? This action is recorded in the GTC audit log.`
            : ''
        }
        confirmLabel="Delete Template"
        variant="danger"
        loading={deletingTpl}
        onConfirm={() => void handleDeleteTemplate()}
        onCancel={() => setDeleteTplTarget(null)}
      />
    </div>
  );
};
