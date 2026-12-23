import {AlertCircle, CheckCircle2, FileCheck2, Pencil, Plus, Send, ShieldCheck, Trash2} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {ConfirmDialog} from '../../components/ConfirmDialog';
import {useApp} from '../../contexts/AppContext';
import {apiFetch} from '../../services/api';
import type {QuestionConfig} from '../../types/gtc';

interface ExamItem {
  id: string;
  exam_name: string;
  academic_year: string;
  class_id: string;
  section_id: string;
  subject_id: string;
  class_name: string;
  section_name: string;
  subject_name: string;
  teacher_name: string;
  assigned_teacher_id: string;
  exam_date: string;
  max_marks: number;
  total_questions: number;
  status: string;
  correction_note: string;
  questions: QuestionConfig[];
}

interface MarksRow {
  studentId: string;
  rollNumber: string;
  fullName: string;
  questionMarks: Record<string, number>;
  eitherOrSelection: Record<string, string>;
  totalMarks: number;
  percentage: number;
  grade: string;
  verificationStatus: string;
  teacherRemarks: string;
}

export const ExamMarksModule: React.FC<{mode: 'admin' | 'teacher'}> = ({mode}) => {
  const {bootstrap, notify} = useApp();
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [teachers, setTeachers] = useState<Array<{id: string; full_name: string; staff_code: string}>>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  // Create Exam form state
  const [examName, setExamName] = useState('');
  const [academicYear, setAcademicYear] = useState(bootstrap?.institution.academicYear || '2026–2027');
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [examDate, setExamDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [assignedTeacherId, setAssignedTeacherId] = useState('');
  const [totalQuestions, setTotalQuestions] = useState(4);
  const [questions, setQuestions] = useState<QuestionConfig[]>([
    {id: 'q1', label: 'Q1', part: 'Part A', maxMarks: 5, eitherOrGroup: ''},
    {id: 'q2', label: 'Q2', part: 'Part A', maxMarks: 5, eitherOrGroup: ''},
    {id: 'q3', label: 'Q3', part: 'Part B', maxMarks: 10, eitherOrGroup: ''},
    {id: 'q4', label: 'Q4', part: 'Part C', maxMarks: 10, eitherOrGroup: ''},
  ]);

  // Active Marks Entry / Verification State
  const [selectedExam, setSelectedExam] = useState<ExamItem | null>(null);
  const [markRows, setMarkRows] = useState<MarksRow[]>([]);
  const [marksHistory, setMarksHistory] = useState<Array<Record<string, unknown>>>([]);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [savingMarks, setSavingMarks] = useState(false);
  const [correctionNote, setCorrectionNote] = useState('');
  const [confirmPublish, setConfirmPublish] = useState(false);

  // Admin Edit & Delete Exam State
  const [editingExam, setEditingExam] = useState<ExamItem | null>(null);
  const [editExamName, setEditExamName] = useState('');
  const [editExamDate, setEditExamDate] = useState('');
  const [editTeacherId, setEditTeacherId] = useState('');
  const [deleteExamTarget, setDeleteExamTarget] = useState<ExamItem | null>(null);
  const [deletingExam, setDeletingExam] = useState(false);

  const classes = bootstrap?.classes || [];
  const sections = (bootstrap?.sections || []).filter((s) => s.class_id === classId);
  const subjects = (bootstrap?.subjects || []).filter((s) => s.class_id === classId);

  const loadExams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{examinations: ExamItem[]}>('/api/examinations');
      setExams(res.examinations || []);
      if (mode === 'admin') {
        const tRes = await apiFetch<{teachers: Array<{id: string; full_name: string; staff_code: string}>}>('/api/teachers');
        setTeachers(tRes.teachers || []);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load examinations.');
    } finally {
      setLoading(false);
    }
  }, [mode, notify]);

  useEffect(() => {
    void loadExams();
  }, [loadExams]);

  const handleQuestionCountChange = (count: number) => {
    const safe = Math.max(1, Math.min(40, count));
    setTotalQuestions(safe);
    setQuestions((prev) => {
      const next: QuestionConfig[] = [];
      for (let i = 0; i < safe; i++) {
        next.push(
          prev[i] || {
            id: `q${i + 1}`,
            label: `Q${i + 1}`,
            part: i < Math.ceil(safe / 3) ? 'Part A' : i < Math.ceil((safe * 2) / 3) ? 'Part B' : 'Part C',
            maxMarks: 5,
            eitherOrGroup: '',
          }
        );
      }
      return next;
    });
  };

  const computedMaxMarks = questions.reduce((sum, q, idx) => {
    if (q.eitherOrGroup) {
      const firstIdx = questions.findIndex((x) => x.eitherOrGroup === q.eitherOrGroup);
      if (firstIdx !== idx) return sum;
    }
    return sum + Number(q.maxMarks || 0);
  }, 0);

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const preparedQuestions = questions.map((q, idx) => {
        const isAlt = Boolean(q.eitherOrGroup && questions.findIndex((x) => x.eitherOrGroup === q.eitherOrGroup) !== idx);
        return {...q, isAlt};
      });
      await apiFetch('/api/examinations', {
        method: 'POST',
        body: JSON.stringify({
          examName,
          academicYear,
          classId,
          sectionId,
          subjectId,
          examDate,
          maxMarks: computedMaxMarks,
          questions: preparedQuestions,
          assignedTeacherId,
        }),
      });
      notify('success', `Examination "${examName}" created and assigned to staff.`);
      setShowCreate(false);
      setExamName('');
      await loadExams();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to create examination.');
    }
  };

  const openMarksSheet = async (exam: ExamItem) => {
    setSelectedExam(exam);
    setLoadingMarks(true);
    try {
      const data = await apiFetch<{exam: ExamItem; rows: MarksRow[]; history: Array<Record<string, unknown>>}>(
        `/api/marks/exam/${encodeURIComponent(exam.id)}`
      );
      setSelectedExam(data.exam);
      setMarkRows(data.rows || []);
      setMarksHistory(data.history || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to open marks sheet.');
    } finally {
      setLoadingMarks(false);
    }
  };

  const updateStudentMark = (studentId: string, qId: string, maxMarks: number, raw: string) => {
    const num = raw === '' ? 0 : Number(raw);
    if (Number.isNaN(num) || num < 0) return;
    if (num > maxMarks) {
      notify('error', `Marks cannot exceed maximum ${maxMarks} for ${qId.toUpperCase()}.`);
      return;
    }
    setMarkRows((prev) =>
      prev.map((row) => {
        if (row.studentId !== studentId) return row;
        const nextQ = {...row.questionMarks, [qId]: num};
        const total = (selectedExam?.questions || []).reduce((acc, q) => {
          if (q.eitherOrGroup && row.eitherOrSelection[q.eitherOrGroup] && row.eitherOrSelection[q.eitherOrGroup] !== q.id) {
            return acc;
          }
          return acc + Number(nextQ[q.id] || 0);
        }, 0);
        return {...row, questionMarks: nextQ, totalMarks: total};
      })
    );
  };

  const setEitherOrChoice = (studentId: string, group: string, chosenQId: string) => {
    setMarkRows((prev) =>
      prev.map((row) => {
        if (row.studentId !== studentId) return row;
        const nextEo = {...row.eitherOrSelection, [group]: chosenQId};
        const total = (selectedExam?.questions || []).reduce((acc, q) => {
          if (q.eitherOrGroup && nextEo[q.eitherOrGroup] && nextEo[q.eitherOrGroup] !== q.id) {
            return acc;
          }
          return acc + Number(row.questionMarks[q.id] || 0);
        }, 0);
        return {...row, eitherOrSelection: nextEo, totalMarks: total};
      })
    );
  };

  const handleSaveMarks = async (submitForVerification: boolean) => {
    if (!selectedExam) return;
    setSavingMarks(true);
    try {
      const res = await apiFetch<{message: string}>('/api/marks/save', {
        method: 'POST',
        body: JSON.stringify({
          examId: selectedExam.id,
          submitForVerification,
          entries: markRows,
        }),
      });
      notify('success', res.message);
      await loadExams();
      await openMarksSheet(selectedExam);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save marks.');
    } finally {
      setSavingMarks(false);
    }
  };

  const handleAdminVerify = async (action: 'verify' | 'request_correction' | 'publish' | 'revoke') => {
    if (!selectedExam) return;
    try {
      await apiFetch('/api/marks/verify', {
        method: 'POST',
        body: JSON.stringify({examId: selectedExam.id, action, correctionNote}),
      });
      notify('success', `Examination status updated (${action.replace('_', ' ')}).`);
      setCorrectionNote('');
      setConfirmPublish(false);
      await loadExams();
      await openMarksSheet(selectedExam);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update verification status.');
    }
  };

  const openEditExam = (ex: ExamItem) => {
    setEditingExam(ex);
    setEditExamName(ex.exam_name);
    setEditExamDate(ex.exam_date);
    setEditTeacherId(ex.assigned_teacher_id || '');
  };

  const handleSaveEditExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExam) return;
    try {
      await apiFetch(`/api/examinations/${encodeURIComponent(editingExam.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          examName: editExamName,
          examDate: editExamDate,
          assignedTeacherId: editTeacherId || null,
        }),
      });
      notify('success', `Examination "${editExamName}" updated.`);
      setEditingExam(null);
      await loadExams();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update examination.');
    }
  };

  const handleDeleteExam = async () => {
    if (!deleteExamTarget) return;
    setDeletingExam(true);
    try {
      await apiFetch(`/api/examinations/${encodeURIComponent(deleteExamTarget.id)}`, {method: 'DELETE'});
      notify('success', `Examination "${deleteExamTarget.exam_name}" deleted.`);
      if (selectedExam?.id === deleteExamTarget.id) setSelectedExam(null);
      setDeleteExamTarget(null);
      await loadExams();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to delete examination.');
    } finally {
      setDeletingExam(false);
    }
  };

  const eitherOrGroups = Array.from(
    new Set((selectedExam?.questions || []).map((q) => q.eitherOrGroup).filter(Boolean) as string[])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">
            {mode === 'admin' ? 'Examinations & Marks Verification' : 'Assigned Examinations & Question-Wise Marks Entry'}
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            {mode === 'admin'
              ? 'Configure tests with question-wise max marks, Parts A/B/C, Either/Or rules, assign teachers, and verify/publish results.'
              : 'Enter question-by-question marks for your assigned examinations and submit to Admin for verification.'}
          </p>
        </div>
        {mode === 'admin' && !selectedExam && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2.5 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
          >
            <Plus className="h-4 w-4" />
            <span>{showCreate ? 'Close Form' : 'Create New Test'}</span>
          </button>
        )}
        {selectedExam && (
          <button
            type="button"
            onClick={() => setSelectedExam(null)}
            className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-neutral-50"
          >
            ← Back to Examinations
          </button>
        )}
      </div>

      {/* Admin Create New Test Form */}
      {mode === 'admin' && showCreate && !selectedExam && (
        <form onSubmit={handleCreateExam} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-5">
          <h2 className="text-base font-bold text-[#171717]">Create New Examination & Question Blueprint</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Test / Examination Name *</label>
              <input
                type="text"
                required
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="e.g. Unit Test 1"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#39C95A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Academic Year *</label>
              <input
                type="text"
                required
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Class *</label>
              <select
                required
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  setSectionId('');
                  setSubjectId('');
                }}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:border-[#39C95A] focus:outline-none"
              >
                <option value="">Select Class</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Section (Optional)</label>
              <select
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:border-[#39C95A] focus:outline-none"
              >
                <option value="">All Sections</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    Section {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Subject *</label>
              <select
                required
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:border-[#39C95A] focus:outline-none"
              >
                <option value="">Select Subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Examination Date *</label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Assigned Teacher (Marks Entry) *</label>
              <select
                required
                value={assignedTeacherId}
                onChange={(e) => setAssignedTeacherId(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:border-[#39C95A] focus:outline-none"
              >
                <option value="">Select Staff</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name} ({t.staff_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Total Number of Questions *</label>
              <input
                type="number"
                min={1}
                max={40}
                required
                value={totalQuestions}
                onChange={(e) => handleQuestionCountChange(Number(e.target.value))}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
              />
            </div>
          </div>

          {/* Question-Wise Max Marks Configurator */}
          <div className="border-t border-neutral-200 pt-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-[#171717]">Question-Wise Maximum Marks Configuration</h3>
                <p className="text-xs text-neutral-500">
                  Assign Part A / B / C, max marks per question, and optional Either/Or group tag (e.g. "EO-1") for choice pairs.
                </p>
              </div>
              <p className="text-sm font-bold font-mono tabular-nums text-[#171717]">
                Calculated Max Marks: <span className="text-[#25A444]">{computedMaxMarks}</span>
              </p>
            </div>

            <div className="overflow-x-auto border border-neutral-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-neutral-100 text-neutral-700">
                    <th className="py-2 px-3">Question Label</th>
                    <th className="py-2 px-3">Part (A / B / C)</th>
                    <th className="py-2 px-3">Max Marks</th>
                    <th className="py-2 px-3">Either/Or Group (Optional)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {questions.map((q, idx) => (
                    <tr key={q.id}>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={q.label}
                          onChange={(e) =>
                            setQuestions((prev) => prev.map((x, i) => (i === idx ? {...x, label: e.target.value} : x)))
                          }
                          className="w-24 rounded border border-neutral-300 px-2 py-1 font-mono"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={q.part}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((x, i) => (i === idx ? {...x, part: e.target.value as QuestionConfig['part']} : x))
                            )
                          }
                          className="rounded border border-neutral-300 px-2 py-1 bg-white"
                        >
                          <option value="Part A">Part A</option>
                          <option value="Part B">Part B</option>
                          <option value="Part C">Part C</option>
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={q.maxMarks}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((x, i) => (i === idx ? {...x, maxMarks: Number(e.target.value)} : x))
                            )
                          }
                          className="w-24 rounded border border-neutral-300 px-2 py-1 font-mono"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          placeholder="e.g. EO-1"
                          value={q.eitherOrGroup || ''}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((x, i) => (i === idx ? {...x, eitherOrGroup: e.target.value.trim()} : x))
                            )
                          }
                          className="w-32 rounded border border-neutral-300 px-2 py-1 font-mono"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold text-neutral-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#39C95A] px-5 py-2.5 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
            >
              Save & Assign Examination
            </button>
          </div>
        </form>
      )}

      {/* Selected Examination Marks Sheet */}
      {selectedExam ? (
        <div className="space-y-5">
          <div className="rounded-xl bg-white border border-neutral-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                <span className="font-mono">{selectedExam.exam_date}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedExam.class_name} ({selectedExam.section_name})</span>
                <span aria-hidden="true">·</span>
                <span>{selectedExam.subject_name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#171717]">Status: {selectedExam.status}</span>
              </div>
              <h2 className="mt-1 text-lg font-bold text-[#171717]">
                {selectedExam.exam_name} — Question-Wise Marks Entry (Max: {selectedExam.max_marks})
              </h2>
              {selectedExam.correction_note && (
                <p className="mt-1.5 text-xs font-semibold text-[#A31C1B] flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>Admin Correction Note: {selectedExam.correction_note}</span>
                </p>
              )}
            </div>

            {mode === 'admin' && (
              <div className="flex flex-wrap items-center gap-2">
                {selectedExam.status !== 'Published' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleAdminVerify('verify')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#171717] px-3.5 py-2 text-xs font-bold text-[#171717] hover:bg-[#171717] hover:text-white transition"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Verify Marks</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPublish(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Publish Results</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleAdminVerify('revoke')}
                    className="rounded-lg bg-[#A31C1B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#821514]"
                  >
                    Revoke Publication
                  </button>
                )}
              </div>
            )}
          </div>

          {mode === 'admin' && selectedExam.status !== 'Published' && (
            <div className="rounded-xl bg-white border border-neutral-200 p-4 flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={correctionNote}
                onChange={(e) => setCorrectionNote(e.target.value)}
                placeholder="Enter correction note if returning marks to staff..."
                className="flex-1 min-w-[220px] rounded-lg border border-neutral-300 px-3 py-2 text-xs focus:border-[#A31C1B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleAdminVerify('request_correction')}
                className="rounded-lg border border-[#A31C1B] px-3.5 py-2 text-xs font-bold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
              >
                Request Correction from Staff
              </button>
            </div>
          )}

          <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
            {loadingMarks ? (
              <div className="p-10 text-center text-sm text-neutral-500">Loading marks sheet...</div>
            ) : markRows.length === 0 ? (
              <div className="p-10 text-center text-sm text-neutral-500">No students enrolled in this class/section yet.</div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#171717] text-white">
                        <th className="py-3 px-3">Roll</th>
                        <th className="py-3 px-3 min-w-[150px]">Student Name</th>
                        {selectedExam.questions.map((q) => (
                          <th key={q.id} className="py-3 px-2 text-center font-mono">
                            <div>{q.label}</div>
                            <div className="text-[10px] text-[#39C95A]">/{q.maxMarks}</div>
                            {q.eitherOrGroup && <div className="text-[9px] text-neutral-400">{q.eitherOrGroup}</div>}
                          </th>
                        ))}
                        {eitherOrGroups.map((g) => (
                          <th key={g} className="py-3 px-2 text-center">
                            Choice ({g})
                          </th>
                        ))}
                        <th className="py-3 px-3 text-right font-mono">Total</th>
                        <th className="py-3 px-3 text-center">Grade</th>
                        <th className="py-3 px-3 min-w-[140px]">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200">
                      {markRows.map((row) => {
                        const lockedForTeacher =
                          mode === 'teacher' && (selectedExam.status === 'Verified' || selectedExam.status === 'Published');
                        return (
                          <tr key={row.studentId} className="hover:bg-neutral-50">
                            <td className="py-2 px-3 font-mono font-bold tabular-nums">{row.rollNumber}</td>
                            <td className="py-2 px-3 font-medium text-[#171717]">{row.fullName}</td>
                            {selectedExam.questions.map((q) => (
                              <td key={q.id} className="py-2 px-1.5 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={q.maxMarks}
                                  step="0.5"
                                  disabled={lockedForTeacher}
                                  value={row.questionMarks[q.id] ?? ''}
                                  onChange={(e) => updateStudentMark(row.studentId, q.id, q.maxMarks, e.target.value)}
                                  className="w-14 rounded border border-neutral-300 px-1.5 py-1 text-center font-mono tabular-nums focus:border-[#39C95A] focus:outline-none disabled:bg-neutral-100"
                                />
                              </td>
                            ))}
                            {eitherOrGroups.map((g) => {
                              const opts = selectedExam.questions.filter((q) => q.eitherOrGroup === g);
                              return (
                                <td key={g} className="py-2 px-2 text-center">
                                  <select
                                    disabled={lockedForTeacher}
                                    value={row.eitherOrSelection[g] || opts[0]?.id || ''}
                                    onChange={(e) => setEitherOrChoice(row.studentId, g, e.target.value)}
                                    className="rounded border border-neutral-300 px-1.5 py-1 bg-white text-[11px]"
                                  >
                                    {opts.map((o) => (
                                      <option key={o.id} value={o.id}>
                                        {o.label}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                              );
                            })}
                            <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-[#171717]">
                              {row.totalMarks} / {selectedExam.max_marks}
                            </td>
                            <td className="py-2 px-3 text-center font-bold text-[#25A444]">{row.grade || '—'}</td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                disabled={lockedForTeacher}
                                value={row.teacherRemarks}
                                onChange={(e) =>
                                  setMarkRows((prev) =>
                                    prev.map((r) => (r.studentId === row.studentId ? {...r, teacherRemarks: e.target.value} : r))
                                  )
                                }
                                placeholder="Optional remark"
                                className="w-full rounded border border-neutral-300 px-2 py-1 text-xs"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {!(mode === 'teacher' && (selectedExam.status === 'Verified' || selectedExam.status === 'Published')) && (
                  <div className="px-5 py-4 bg-[#F8FAFC] border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-neutral-500">
                      {mode === 'teacher'
                        ? 'Save Draft while grading, then Submit to Admin for verification. Staff cannot publish final results.'
                        : 'Save authorized corrections directly or Publish verified results to Student & Parent portals.'}
                    </p>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={savingMarks}
                        onClick={() => void handleSaveMarks(false)}
                        className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-bold text-[#171717] hover:bg-neutral-100"
                      >
                        Save Draft
                      </button>
                      {mode === 'teacher' && (
                        <button
                          type="button"
                          disabled={savingMarks}
                          onClick={() => void handleSaveMarks(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>Submit to Admin for Verification</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {mode === 'admin' && marksHistory.length > 0 && (
            <div className="rounded-xl bg-white border border-neutral-200 p-5">
              <h3 className="text-sm font-bold text-[#171717]">Verification & Correction Audit History</h3>
              <ul className="mt-3 divide-y divide-neutral-200 text-xs">
                {marksHistory.map((h) => (
                  <li key={String(h.id)} className="py-2 flex flex-wrap justify-between gap-2">
                    <span className="text-neutral-700">
                      <strong>{String(h.changed_by)}</strong>: {String(h.previous_status || '')} → <strong>{String(h.new_status)}</strong>
                      {h.note ? ` — ${String(h.note)}` : ''}
                    </span>
                    <span className="font-mono text-neutral-400">{new Date(String(h.created_at)).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        /* Examinations List */
        <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-neutral-500">Loading examinations...</div>
          ) : exams.length === 0 ? (
            <div className="p-10 text-center text-sm text-neutral-500">
              {mode === 'admin'
                ? 'No examinations created yet. Click "Create New Test" to set up a question-wise examination.'
                : 'No examinations have been assigned to you yet.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#171717] text-white text-xs">
                    <th className="py-3 px-4">Examination</th>
                    <th className="py-3 px-4">Class & Subject</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Blueprint</th>
                    <th className="py-3 px-4">Assigned Staff</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-xs">
                  {exams.map((ex) => (
                    <tr key={ex.id} className="hover:bg-neutral-50">
                      <td className="py-3 px-4 font-bold text-[#171717]">
                        <div>{ex.exam_name}</div>
                        <div className="font-mono text-[11px] font-normal text-neutral-500">{ex.academic_year}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#171717]">{ex.class_name} ({ex.section_name})</div>
                        <div className="text-neutral-500">{ex.subject_name}</div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">{ex.exam_date}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        {ex.total_questions} Qs · Max {ex.max_marks}
                      </td>
                      <td className="py-3 px-4">{ex.teacher_name || '—'}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-bold ${
                            ex.status === 'Published'
                              ? 'text-[#25A444]'
                              : ex.status === 'Correction Required'
                                ? 'text-[#A31C1B]'
                                : 'text-[#171717]'
                          }`}
                        >
                          {ex.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openMarksSheet(ex)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#39C95A] hover:text-[#171717] transition"
                          >
                            <FileCheck2 className="h-3.5 w-3.5" />
                            <span>{mode === 'admin' ? 'Review / Marks' : 'Enter Marks'}</span>
                          </button>
                          {mode === 'admin' && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditExam(ex)}
                                title="Edit Examination"
                                className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold text-[#171717] hover:bg-neutral-100"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteExamTarget(ex)}
                                title="Delete Examination"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#A31C1B]/40 px-2.5 py-1.5 text-xs font-semibold text-[#A31C1B] hover:bg-[#A31C1B] hover:text-white transition"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmPublish}
        title="Publish Official Examination Results?"
        description="Publishing makes these verified question-wise marks and Marks & Rank Cards immediately visible to authorized students and linked parents."
        confirmLabel="Publish Now"
        onConfirm={() => void handleAdminVerify('publish')}
        onCancel={() => setConfirmPublish(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteExamTarget)}
        title="Delete Examination & Marks?"
        description={
          deleteExamTarget
            ? `Permanently delete "${deleteExamTarget.exam_name}" (${deleteExamTarget.class_name} · ${deleteExamTarget.subject_name}) along with its entered marks? This action is recorded in the GTC audit log.`
            : ''
        }
        confirmLabel="Delete Examination"
        variant="danger"
        loading={deletingExam}
        onConfirm={() => void handleDeleteExam()}
        onCancel={() => setDeleteExamTarget(null)}
      />

      {mode === 'admin' && editingExam && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveEditExam}
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-neutral-200 space-y-4"
          >
            <h3 className="text-base font-bold text-[#171717]">Edit Examination Details</h3>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Examination Name *</label>
              <input
                type="text"
                required
                value={editExamName}
                onChange={(e) => setEditExamName(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#39C95A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Examination Date *</label>
              <input
                type="date"
                required
                value={editExamDate}
                onChange={(e) => setEditExamDate(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Assigned Staff</label>
              <select
                value={editTeacherId}
                onChange={(e) => setEditTeacherId(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Unassigned</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name} ({t.staff_code})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingExam(null)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
