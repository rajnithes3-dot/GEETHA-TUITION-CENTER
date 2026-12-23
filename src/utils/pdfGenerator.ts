import {jsPDF} from 'jspdf';
import type {InstitutionSettings} from '../types/gtc';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function drawGtcHeader(doc: jsPDF, institution: InstitutionSettings, logoUrl: string, subtitle: string) {
  const pageWidth = doc.internal.pageSize.getWidth();
  // Charcoal header bar
  doc.setFillColor(23, 23, 23);
  doc.rect(0, 0, pageWidth, 34, 'F');
  // Aurora Green accent strip
  doc.setFillColor(57, 201, 90);
  doc.rect(0, 34, pageWidth, 2, 'F');

  const logoData = await loadImageAsDataUrl(logoUrl);
  if (logoData) {
    try {
      doc.addImage(logoData, 14, 5, 24, 24);
    } catch {
      // skip if unsupported image format
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(institution.name.toUpperCase(), 44, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(212, 212, 212);
  doc.text(institution.tagline, 44, 22);
  doc.setFontSize(8.5);
  doc.setTextColor(57, 201, 90);
  doc.text(`${subtitle}  |  Academic Year ${institution.academicYear}`, 44, 29);
}

function drawSignatureFooter(doc: jsPDF, signatureText: string, pageWidth: number, y: number) {
  doc.setDrawColor(200, 200, 200);
  doc.line(14, y - 6, pageWidth - 14, y - 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated officially by Geetha Tuition Centre (GTC) on ${new Date().toLocaleDateString()}`, 14, y + 6);

  // Custom Authorized Signature "GEETHA"
  doc.setFont('times', 'italic');
  doc.setFontSize(18);
  doc.setTextColor(23, 23, 23);
  doc.text(signatureText || 'GEETHA', pageWidth - 52, y + 4);
  doc.setDrawColor(23, 23, 23);
  doc.line(pageWidth - 62, y + 7, pageWidth - 14, y + 7);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('AUTHORIZED SIGNATURE', pageWidth - 58, y + 12);
}

export async function downloadQuestionWisePdf(params: {
  institution: InstitutionSettings;
  logoUrl: string;
  studentName: string;
  rollNumber: string;
  className: string;
  sectionName: string;
  examName: string;
  subjectName: string;
  examDate: string;
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  breakdown: Array<{label: string; part: string; maxMarks: number; obtainedMarks: number; counted: boolean}>;
}) {
  const doc = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});
  const pw = doc.internal.pageSize.getWidth();
  await drawGtcHeader(doc, params.institution, params.logoUrl, 'QUESTION-WISE EXAMINATION RESULT');

  doc.setTextColor(23, 23, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`${params.examName} — ${params.subjectName}`, 14, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Student: ${params.studentName}   |   Roll No: ${params.rollNumber}   |   Class: ${params.className} ${params.sectionName}`, 14, 53);
  doc.text(`Exam Date: ${params.examDate}   |   Result: ${params.totalMarks} / ${params.maxMarks} (${params.percentage}%)   |   Grade: ${params.grade}`, 14, 59);

  // Table header
  let y = 69;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 5, pw - 28, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(23, 23, 23);
  doc.text('Question No.', 18, y);
  doc.text('Section / Part', 62, y);
  doc.text('Maximum Marks', 112, y);
  doc.text('Obtained Marks', 155, y);

  y += 8;
  doc.setFont('helvetica', 'normal');
  for (const row of params.breakdown) {
    if (y > 255) {
      doc.addPage();
      y = 24;
    }
    doc.setTextColor(row.counted ? 23 : 148, row.counted ? 23 : 163, row.counted ? 23 : 184);
    doc.text(row.label, 18, y);
    doc.text(row.counted ? row.part : `${row.part} (Alt - Not Counted)`, 62, y);
    doc.text(String(row.maxMarks), 120, y);
    doc.text(String(row.obtainedMarks), 162, y);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, y + 2.5, pw - 14, y + 2.5);
    y += 7.5;
  }

  // Total row
  y += 2;
  doc.setFillColor(23, 23, 23);
  doc.rect(14, y - 5, pw - 28, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text('TOTAL', 18, y + 1);
  doc.text(String(params.maxMarks), 120, y + 1);
  doc.text(`${params.totalMarks} (${params.grade})`, 155, y + 1);

  drawSignatureFooter(doc, params.institution.authorizedSignature, pw, Math.max(y + 32, 265));
  doc.save(`GTC-QuestionMarks-${params.studentName.replace(/\s+/g, '_')}-${params.subjectName.replace(/\s+/g, '_')}.pdf`);
}

export async function downloadMarksRankCardPdf(params: {
  institution: InstitutionSettings;
  logoUrl: string;
  card: {
    examName: string;
    academicYear: string;
    student: {fullName: string; rollNumber: string; studentCode: string; className: string; sectionName: string};
    subjects: Array<{subjectName: string; examDate: string; obtained: number; max: number; percentage: number; grade: string}>;
    totalObtained: number;
    totalMax: number;
    percentage: number;
    grade: string;
    classRank: number | null;
    totalRankedStudents: number;
    rankBasis: string;
    teacherRemarks: string;
  };
}) {
  const doc = new jsPDF({orientation: 'portrait', unit: 'mm', format: 'a4'});
  const pw = doc.internal.pageSize.getWidth();
  const {card} = params;

  await drawGtcHeader(doc, params.institution, params.logoUrl, 'OFFICIAL MARKS & RANK CARD');

  // Outer institutional border
  doc.setDrawColor(23, 23, 23);
  doc.setLineWidth(0.5);
  doc.rect(10, 42, pw - 20, 242);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(23, 23, 23);
  doc.text(card.examName.toUpperCase(), pw / 2, 53, {align: 'center'});
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Academic Year ${card.academicYear}`, pw / 2, 59, {align: 'center'});

  // Student info box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.rect(16, 65, pw - 32, 24, 'FD');
  doc.setTextColor(23, 23, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Student Name: ${card.student.fullName}`, 21, 74);
  doc.text(`Roll Number: ${card.student.rollNumber}`, 130, 74);
  doc.setFont('helvetica', 'normal');
  doc.text(`Class & Section: ${card.student.className} — ${card.student.sectionName}`, 21, 82);
  doc.text(`Student ID: ${card.student.studentCode}`, 130, 82);

  // Subject marks table
  let y = 102;
  doc.setFillColor(23, 23, 23);
  doc.rect(16, y - 6, pw - 32, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Subject', 20, y);
  doc.text('Exam Date', 78, y);
  doc.text('Max Marks', 112, y);
  doc.text('Obtained', 140, y);
  doc.text('Grade', 170, y);

  y += 9;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(23, 23, 23);
  for (const sub of card.subjects) {
    doc.text(sub.subjectName, 20, y);
    doc.text(sub.examDate, 78, y);
    doc.text(String(sub.max), 118, y);
    doc.text(String(sub.obtained), 144, y);
    doc.setFont('helvetica', 'bold');
    doc.text(sub.grade, 172, y);
    doc.setFont('helvetica', 'normal');
    doc.setDrawColor(226, 232, 240);
    doc.line(16, y + 3, pw - 16, y + 3);
    y += 9;
  }

  // Summary strip
  y += 6;
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(57, 201, 90);
  doc.rect(16, y, pw - 32, 24, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(23, 23, 23);
  doc.text(`Grand Total: ${card.totalObtained} / ${card.totalMax}`, 22, y + 9);
  doc.text(`Percentage: ${card.percentage}%`, 88, y + 9);
  doc.text(`Overall Grade: ${card.grade}`, 142, y + 9);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(card.classRank ? 23 : 163, card.classRank ? 23 : 28, card.classRank ? 23 : 27);
  doc.text(
    card.classRank ? `Class Rank: #${card.classRank} of ${card.totalRankedStudents}` : 'Class Rank: Pending Full Class Publication',
    22,
    y + 18
  );

  y += 32;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const basisLines = doc.splitTextToSize(`Ranking Basis: ${card.rankBasis}`, pw - 32);
  doc.text(basisLines, 16, y);

  y += basisLines.length * 4.5 + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(23, 23, 23);
  doc.text('Teacher Remarks:', 16, y);
  doc.setFont('helvetica', 'normal');
  const remarkLines = doc.splitTextToSize(card.teacherRemarks || '—', pw - 32);
  doc.text(remarkLines, 16, y + 6);

  drawSignatureFooter(doc, params.institution.authorizedSignature, pw, 265);
  doc.save(`GTC-MarksRankCard-${card.student.fullName.replace(/\s+/g, '_')}-${card.examName.replace(/\s+/g, '_')}.pdf`);
}

export async function downloadCertificatePdf(params: {
  institution: InstitutionSettings;
  logoUrl: string;
  certCode: string;
  studentName: string;
  className: string;
  sectionName: string;
  title: string;
  templateType: string;
  description: string;
  issueDate: string;
  academicYear: string;
}) {
  const doc = new jsPDF({orientation: 'landscape', unit: 'mm', format: 'a4'});
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();

  // Elegant Charcoal & Aurora Green certificate border
  doc.setDrawColor(23, 23, 23);
  doc.setLineWidth(2);
  doc.rect(10, 10, pw - 20, ph - 20);
  doc.setDrawColor(57, 201, 90);
  doc.setLineWidth(0.7);
  doc.rect(14, 14, pw - 28, ph - 28);

  const logoData = await loadImageAsDataUrl(params.logoUrl);
  if (logoData) {
    try {
      doc.addImage(logoData, pw / 2 - 14, 22, 28, 28);
    } catch {
      // ignore
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(23, 23, 23);
  doc.text(params.institution.name.toUpperCase(), pw / 2, 60, {align: 'center'});

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(params.institution.tagline, pw / 2, 67, {align: 'center'});

  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(163, 28, 27);
  doc.text(params.title.toUpperCase(), pw / 2, 86, {align: 'center'});

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text('This certificate is proudly presented to', pw / 2, 100, {align: 'center'});

  doc.setFont('times', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(23, 23, 23);
  doc.text(params.studentName, pw / 2, 116, {align: 'center'});

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text(`Class ${params.className} ${params.sectionName}  ·  Academic Year ${params.academicYear}`, pw / 2, 125, {align: 'center'});

  const lines = doc.splitTextToSize(params.description, pw - 76);
  doc.setFontSize(12);
  doc.setTextColor(23, 23, 23);
  doc.text(lines, pw / 2, 140, {align: 'center'});

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Certificate No: ${params.certCode}`, 24, ph - 26);
  doc.text(`Date of Issue: ${params.issueDate}`, 24, ph - 20);

  doc.setFont('times', 'italic');
  doc.setFontSize(22);
  doc.setTextColor(23, 23, 23);
  doc.text(params.institution.authorizedSignature || 'GEETHA', pw - 58, ph - 28);
  doc.setDrawColor(23, 23, 23);
  doc.line(pw - 74, ph - 24, pw - 22, ph - 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('AUTHORIZED SIGNATURE · GTC', pw - 68, ph - 19);

  doc.save(`GTC-Certificate-${params.certCode}.pdf`);
}

export async function downloadBirthdayCardPdf(params: {
  institution: InstitutionSettings;
  logoUrl: string;
  studentName: string;
  className: string;
  sectionName: string;
  dob: string;
  greetingText: string;
  accentColor: string;
}) {
  const doc = new jsPDF({orientation: 'landscape', unit: 'mm', format: 'a5'});
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();

  doc.setFillColor(23, 23, 23);
  doc.rect(0, 0, pw, 36, 'F');
  doc.setFillColor(57, 201, 90);
  doc.rect(0, 36, pw, 3, 'F');

  const logoData = await loadImageAsDataUrl(params.logoUrl);
  if (logoData) {
    try {
      doc.addImage(logoData, 14, 6, 24, 24);
    } catch {
      // ignore
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(params.institution.name.toUpperCase(), 44, 17);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(212, 212, 212);
  doc.text(params.institution.tagline, 44, 24);

  doc.setFont('times', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(163, 28, 27);
  doc.text('Happy Birthday!', pw / 2, 62, {align: 'center'});

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(23, 23, 23);
  doc.text(params.studentName, pw / 2, 78, {align: 'center'});

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Class ${params.className || 'GTC'} ${params.sectionName || ''} · Celebrating ${params.dob}`, pw / 2, 87, {align: 'center'});

  const lines = doc.splitTextToSize(params.greetingText, pw - 42);
  doc.setFontSize(11.5);
  doc.setTextColor(23, 23, 23);
  doc.text(lines, pw / 2, 104, {align: 'center'});

  doc.setFont('times', 'italic');
  doc.setFontSize(16);
  doc.setTextColor(23, 23, 23);
  doc.text(`With warm wishes — ${params.institution.authorizedSignature || 'GEETHA'}`, pw / 2, ph - 16, {align: 'center'});

  doc.save(`GTC-Birthday-${params.studentName.replace(/\s+/g, '_')}.pdf`);
}
