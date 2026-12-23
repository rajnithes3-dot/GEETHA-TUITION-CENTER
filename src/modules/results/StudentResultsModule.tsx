import {Award, Download, FileSpreadsheet} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {GtcLogo} from '../../components/GtcLogo';
import {useApp} from '../../contexts/AppContext';
import {apiFetch} from '../../services/api';
import {downloadMarksRankCardPdf, downloadQuestionWisePdf} from '../../utils/pdfGenerator';

interface QuestionWiseResult {
  markId: string;
  examId: string;
  examName: string;
  academicYear: string;
  examDate: string;
  subjectName: string;
  className: string;
  sectionName: string;
  partATotal: number;
  partBTotal: number;
  partCTotal: number;
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  teacherRemarks: string;
  breakdown: Array<{
    id: string;
    label: string;
    part: string;
    maxMarks: number;
    obtainedMarks: number;
    counted: boolean;
  }>;
}

interface RankCardData {
  examName: string;
  academicYear: string;
  student: {
    id: string;
    studentCode: string;
    fullName: string;
    rollNumber: string;
    className: string;
    sectionName: string;
    photoUrl: string;
  };
  subjects: Array<{
    subjectName: string;
    examDate: string;
    obtained: number;
    max: number;
    percentage: number;
    grade: string;
  }>;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  classRank: number | null;
  totalRankedStudents: number;
  allPublished: boolean;
  rankBasis: string;
  teacherRemarks: string;
}

export const StudentResultsModule: React.FC<{
  studentId: string;
  studentName?: string;
  rollNumber?: string;
  initialSection?: 'question' | 'rank';
}> = ({studentId, studentName, rollNumber, initialSection = 'question'}) => {
  const {bootstrap, resolvedLogoUrl, notify} = useApp();
  const [section, setSection] = useState<'question' | 'rank'>(initialSection);
  const [qResults, setQResults] = useState<QuestionWiseResult[]>([]);
  const [selectedMarkId, setSelectedMarkId] = useState('');
  const [rankCards, setRankCards] = useState<RankCardData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    setLoading(true);
    Promise.all([
      apiFetch<{results: QuestionWiseResult[]}>(`/api/results/question-wise?studentId=${encodeURIComponent(studentId)}`),
      apiFetch<{cards: RankCardData[]}>(`/api/results/rank-card?studentId=${encodeURIComponent(studentId)}`),
    ])
      .then(([qRes, rRes]) => {
        if (!active) return;
        setQResults(qRes.results || []);
        if (qRes.results?.length) setSelectedMarkId(qRes.results[0].markId);
        setRankCards(rRes.cards || []);
      })
      .catch((err) => notify('error', err instanceof Error ? err.message : 'Unable to load published results.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [studentId, notify]);

  const activeQ = qResults.find((r) => r.markId === selectedMarkId) || qResults[0];
  const inst = bootstrap?.institution;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">
            {studentName ? `${studentName} — Published Results` : 'Examination Results'}
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Only Admin-verified and published official results appear in these two dedicated sections.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-neutral-200/80 rounded-lg">
          <button
            type="button"
            onClick={() => setSection('question')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition whitespace-nowrap ${
              section === 'question' ? 'bg-[#171717] text-white' : 'text-neutral-700'
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Section 1: Question-Wise Marks</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('rank')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition whitespace-nowrap ${
              section === 'rank' ? 'bg-[#171717] text-white' : 'text-neutral-700'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            <span>Section 2: Marks & Rank Card</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          Loading official published results...
        </div>
      ) : section === 'question' ? (
        qResults.length === 0 ? (
          <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
            No published question-wise marks available yet. Results appear automatically once verified and published by GTC Administration.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-xl bg-white border border-neutral-200 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex-1 min-w-[240px]">
                <label className="block text-xs font-semibold text-neutral-600 mb-1">Select Examination & Subject</label>
                <select
                  value={activeQ?.markId || ''}
                  onChange={(e) => setSelectedMarkId(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:border-[#39C95A] focus:outline-none"
                >
                  {qResults.map((r) => (
                    <option key={r.markId} value={r.markId}>
                      {r.examName} — {r.subjectName} ({r.examDate})
                    </option>
                  ))}
                </select>
              </div>
              {activeQ && inst && (
                <button
                  type="button"
                  onClick={() =>
                    void downloadQuestionWisePdf({
                      institution: inst,
                      logoUrl: resolvedLogoUrl,
                      studentName: studentName || 'Student',
                      rollNumber: rollNumber || '—',
                      className: activeQ.className || '',
                      sectionName: activeQ.sectionName || '',
                      examName: activeQ.examName,
                      subjectName: activeQ.subjectName,
                      examDate: activeQ.examDate,
                      totalMarks: activeQ.totalMarks,
                      maxMarks: activeQ.maxMarks,
                      percentage: activeQ.percentage,
                      grade: activeQ.grade,
                      breakdown: activeQ.breakdown,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2.5 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Question-Wise PDF</span>
                </button>
              )}
            </div>

            {activeQ && (
              <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
                <div className="px-5 py-4 bg-[#F8FAFC] border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[#171717]">
                      {activeQ.examName} — {activeQ.subjectName}
                    </h2>
                    <p className="text-xs text-neutral-500 font-mono">
                      Exam Date: {activeQ.examDate} · AY {activeQ.academicYear}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-lg font-extrabold text-[#171717]">
                      {activeQ.totalMarks} / {activeQ.maxMarks} ({activeQ.percentage}%)
                    </p>
                    <p className="text-xs font-bold text-[#25A444]">Grade: {activeQ.grade}</p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#171717] text-white text-xs">
                        <th className="py-3 px-5">Question No.</th>
                        <th className="py-3 px-5">Section / Part</th>
                        <th className="py-3 px-5 text-right">Maximum Marks</th>
                        <th className="py-3 px-5 text-right">Obtained Marks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 text-xs">
                      {activeQ.breakdown.map((q) => (
                        <tr key={q.id} className={q.counted ? '' : 'bg-neutral-50 text-neutral-400'}>
                          <td className="py-3 px-5 font-mono font-bold">{q.label}</td>
                          <td className="py-3 px-5">
                            {q.part}
                            {!q.counted && ' (Either/Or Alternate — Not Counted)'}
                          </td>
                          <td className="py-3 px-5 text-right font-mono tabular-nums">{q.maxMarks}</td>
                          <td className="py-3 px-5 text-right font-mono font-bold tabular-nums">{q.obtainedMarks}</td>
                        </tr>
                      ))}
                      <tr className="bg-[#171717] text-white font-bold">
                        <td className="py-3 px-5" colSpan={2}>
                          Total
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums">{activeQ.maxMarks}</td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums text-[#39C95A]">{activeQ.totalMarks}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )
      ) : rankCards.length === 0 ? (
        <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
          No published Marks & Rank Cards available yet.
        </div>
      ) : (
        <div className="space-y-8">
          {rankCards.map((card) => (
            <div
              key={`${card.examName}-${card.academicYear}`}
              className="rounded-2xl bg-white border-2 border-[#171717] overflow-hidden shadow-sm"
            >
              {/* Official GTC Header */}
              <div className="bg-[#171717] text-white px-6 py-5 border-b-4 border-[#39C95A] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <GtcLogo size="md" />
                  <div>
                    <h2 className="text-lg font-extrabold tracking-tight text-white">
                      {inst?.name || 'GEETHA TUITION CENTRE'}
                    </h2>
                    <p className="text-xs text-neutral-300">{inst?.tagline}</p>
                    <p className="text-xs text-[#39C95A] font-mono mt-0.5">
                      Official Marks & Rank Card · Academic Year {card.academicYear}
                    </p>
                  </div>
                </div>
                {inst && (
                  <button
                    type="button"
                    onClick={() => void downloadMarksRankCardPdf({institution: inst, logoUrl: resolvedLogoUrl, card})}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2.5 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download A4 PDF</span>
                  </button>
                )}
              </div>

              {/* Card Body */}
              <div className="p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-200">
                  <div>
                    <p className="text-xs text-neutral-500">Examination</p>
                    <h3 className="text-xl font-extrabold text-[#171717]">{card.examName}</h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                    <div>
                      <span className="text-neutral-500 block">Student Name</span>
                      <strong className="text-[#171717]">{card.student.fullName}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 block">Roll Number</span>
                      <strong className="font-mono text-[#171717]">{card.student.rollNumber}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 block">Class & Section</span>
                      <strong className="text-[#171717]">
                        {card.student.className} {card.student.sectionName}
                      </strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 block">Student ID</span>
                      <strong className="font-mono text-[#171717]">{card.student.studentCode}</strong>
                    </div>
                  </div>
                </div>

                {/* Subject Table */}
                <div className="overflow-x-auto border border-neutral-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-neutral-100 text-[#171717]">
                        <th className="py-3 px-4 font-bold">Subject</th>
                        <th className="py-3 px-4 font-bold">Exam Date</th>
                        <th className="py-3 px-4 font-bold text-right">Maximum</th>
                        <th className="py-3 px-4 font-bold text-right">Obtained</th>
                        <th className="py-3 px-4 font-bold text-right">Percentage</th>
                        <th className="py-3 px-4 font-bold text-center">Grade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200">
                      {card.subjects.map((sub, i) => (
                        <tr key={`${sub.subjectName}-${i}`}>
                          <td className="py-3 px-4 font-semibold text-[#171717]">{sub.subjectName}</td>
                          <td className="py-3 px-4 font-mono text-neutral-600">{sub.examDate}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">{sub.max}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{sub.obtained}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">{sub.percentage}%</td>
                          <td className="py-3 px-4 text-center font-bold text-[#25A444]">{sub.grade}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Performance & Rank Strip */}
                <div className="grid sm:grid-cols-4 gap-4 rounded-xl bg-[#F8FAFC] border border-neutral-200 p-4">
                  <div>
                    <span className="text-xs text-neutral-500 block">Grand Total</span>
                    <span className="text-lg font-extrabold font-mono tabular-nums text-[#171717]">
                      {card.totalObtained} / {card.totalMax}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-neutral-500 block">Overall Percentage</span>
                    <span className="text-lg font-extrabold font-mono tabular-nums text-[#171717]">{card.percentage}%</span>
                  </div>
                  <div>
                    <span className="text-xs text-neutral-500 block">Overall Grade</span>
                    <span className="text-lg font-extrabold text-[#25A444]">{card.grade}</span>
                  </div>
                  <div>
                    <span className="text-xs text-neutral-500 block">Official Class Rank</span>
                    {card.classRank ? (
                      <span className="text-lg font-extrabold font-mono text-[#171717]">
                        #{card.classRank} <span className="text-xs font-normal text-neutral-500">of {card.totalRankedStudents}</span>
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-[#A31C1B]">Pending Full Class Publication</span>
                    )}
                  </div>
                </div>

                <p className="text-xs text-neutral-500 italic">Ranking Basis: {card.rankBasis}</p>

                {/* Remarks & Custom Authorized Signature "GEETHA" */}
                <div className="pt-4 border-t border-neutral-200 flex flex-wrap items-end justify-between gap-6">
                  <div className="max-w-xl">
                    <p className="text-xs font-bold text-[#171717]">Teacher Remarks</p>
                    <p className="mt-1 text-sm text-neutral-600">{card.teacherRemarks}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-serif italic text-2xl font-bold tracking-wider text-[#171717]">
                      {inst?.authorizedSignature || 'GEETHA'}
                    </p>
                    <div className="mt-1 border-t border-[#171717] pt-1">
                      <p className="text-[10px] font-bold tracking-wider text-neutral-500 uppercase">Authorized Signature · GTC</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
