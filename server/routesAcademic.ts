import express from 'express';
import fs from 'fs';
import path from 'path';
import {requireAuth, requireModule, requireRole, type AuthUser} from './auth.ts';
import {computeGrade, db, logAudit, nowIso, pushNotification, uid, UPLOADS_DIR} from './db.ts';
import {imageUpload, materialUpload} from './routesCore.ts';

function isTeacherAssignedToBatch(teacherId: string, classId: string, sectionId?: string, subjectId?: string): boolean {
  let sql = "SELECT id FROM teacher_assignments WHERE teacher_id = ? AND class_id = ? AND status = 'active'";
  const params: unknown[] = [teacherId, classId];
  if (sectionId) {
    sql += ' AND section_id = ?';
    params.push(sectionId);
  }
  if (subjectId) {
    sql += ' AND subject_id = ?';
    params.push(subjectId);
  }
  return Boolean(db.prepare(sql).get(...params));
}

function canAccessStudent(user: AuthUser, studentId: string): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'student') return user.linkedEntityId === studentId;
  if (user.role === 'parent') {
    const link = db
      .prepare("SELECT id FROM parent_student_links WHERE parent_id = ? AND student_id = ? AND verification_status = 'approved' AND active_status = 1")
      .get(user.linkedEntityId || '', studentId);
    return Boolean(link);
  }
  if (user.role === 'teacher') {
    const stu = db.prepare('SELECT class_id, section_id FROM students WHERE id = ?').get(studentId) as
      | {class_id: string; section_id: string}
      | undefined;
    if (!stu) return false;
    return isTeacherAssignedToBatch(user.linkedEntityId || '', stu.class_id, stu.section_id);
  }
  return false;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function registerAcademicRoutes(app: express.Express): void {
  // 1. Role-Specific Dashboard Summary
  app.get('/api/dashboard/summary', requireAuth, (req, res) => {
    const user = req.user!;
    const today = nowIso().slice(0, 10);
    const todayMmDd = today.slice(5, 10);

    if (user.role === 'admin') {
      const totalStudents = (db.prepare("SELECT COUNT(*) as c FROM students WHERE status = 'active'").get() as {c: number}).c;
      const totalTeachers = (db.prepare("SELECT COUNT(*) as c FROM teachers WHERE status = 'active'").get() as {c: number}).c;
      const totalParents = (db.prepare("SELECT COUNT(*) as c FROM parents WHERE status = 'active'").get() as {c: number}).c;
      const activeClasses = (db.prepare("SELECT COUNT(*) as c FROM classes WHERE status = 'active'").get() as {c: number}).c;
      const todayPresent = (db.prepare("SELECT COUNT(*) as c FROM attendance WHERE date = ? AND status = 'P'").get(today) as {c: number}).c;
      const todayMarked = (db.prepare('SELECT COUNT(*) as c FROM attendance WHERE date = ?').get(today) as {c: number}).c;
      const pendingLeaves = (db.prepare("SELECT COUNT(*) as c FROM leave_requests WHERE status = 'Pending'").get() as {c: number}).c;
      const pendingAdmissions = (db.prepare("SELECT COUNT(*) as c FROM admission_applications WHERE status = 'Pending'").get() as {c: number}).c;
      const pendingMarks = (db.prepare("SELECT COUNT(*) as c FROM examinations WHERE status = 'Submitted'").get() as {c: number}).c;

      const todayBirthdays = db
        .prepare(
          `SELECT s.id, s.full_name, s.dob, s.photo_url, s.roll_number, c.name as class_name, sec.name as section_name
           FROM students s
           LEFT JOIN classes c ON s.class_id = c.id
           LEFT JOIN sections sec ON s.section_id = sec.id
           WHERE s.status = 'active' AND substr(s.dob, 6, 5) = ?`
        )
        .all(todayMmDd);

      const recentAnnouncements = db
        .prepare("SELECT * FROM announcements WHERE status = 'Published' ORDER BY created_at DESC LIMIT 5")
        .all();
      const recentActivities = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 8').all();

      res.json({
        stats: {
          totalStudents,
          totalTeachers,
          totalParents,
          activeClasses,
          todayPresent,
          todayMarked,
          pendingLeaves,
          pendingAdmissions,
          pendingMarks,
        },
        todayBirthdays,
        recentAnnouncements,
        recentActivities,
      });
      return;
    }

    if (user.role === 'teacher') {
      const tid = user.linkedEntityId || '';
      const assignedBatches = db
        .prepare(
          `SELECT DISTINCT ta.class_id, ta.section_id, c.name as class_name, sec.name as section_name
           FROM teacher_assignments ta
           JOIN classes c ON c.id = ta.class_id
           JOIN sections sec ON sec.id = ta.section_id
           WHERE ta.teacher_id = ? AND ta.status = 'active'`
        )
        .all(tid);
      const assignedStudents = (
        db
          .prepare(
            `SELECT COUNT(DISTINCT s.id) as c FROM students s
             JOIN teacher_assignments ta ON ta.class_id = s.class_id AND ta.section_id = s.section_id AND ta.status = 'active'
             WHERE ta.teacher_id = ? AND s.status = 'active'`
          )
          .get(tid) as {c: number}
      ).c;
      const pendingExams = (
        db
          .prepare("SELECT COUNT(*) as c FROM examinations WHERE assigned_teacher_id = ? AND status IN ('Draft', 'Correction Required')")
          .get(tid) as {c: number}
      ).c;
      const todayMarked = (
        db
          .prepare(
            `SELECT COUNT(DISTINCT a.student_id) as c FROM attendance a
             JOIN teacher_assignments ta ON ta.class_id = a.class_id AND ta.section_id = a.section_id AND ta.status = 'active'
             WHERE ta.teacher_id = ? AND a.date = ?`
          )
          .get(tid, today) as {c: number}
      ).c;
      res.json({
        stats: {
          assignedClasses: assignedBatches.length,
          assignedStudents,
          todayMarked,
          pendingExams,
        },
        assignedBatches,
      });
      return;
    }

    if (user.role === 'student') {
      const sid = user.linkedEntityId || '';
      const student = db
        .prepare(
          `SELECT s.*, c.name as class_name, sec.name as section_name
           FROM students s
           LEFT JOIN classes c ON s.class_id = c.id
           LEFT JOIN sections sec ON s.section_id = sec.id
           WHERE s.id = ?`
        )
        .get(sid) as Record<string, string> | undefined;
      const att = db
        .prepare(
          `SELECT
             SUM(CASE WHEN status = 'P' THEN 1 ELSE 0 END) as present,
             SUM(CASE WHEN status = 'A' THEN 1 ELSE 0 END) as absent,
             SUM(CASE WHEN status = 'L' THEN 1 ELSE 0 END) as leaveDays,
             COUNT(*) as total
           FROM attendance WHERE student_id = ?`
        )
        .get(sid) as {present: number; absent: number; leaveDays: number; total: number};
      const latestMarks = db
        .prepare(
          `SELECT m.*, e.exam_name, e.exam_date, sub.name as subject_name
           FROM marks m
           JOIN examinations e ON e.id = m.exam_id
           JOIN subjects sub ON sub.id = m.subject_id
           WHERE m.student_id = ? AND m.published_status = 1
           ORDER BY e.exam_date DESC LIMIT 5`
        )
        .all(sid);
      const isBirthday = Boolean(student && student.dob && student.dob.slice(5, 10) === todayMmDd);
      res.json({student, attendanceSummary: att, latestMarks, isBirthday});
      return;
    }

    // Parent summary
    const pid = user.linkedEntityId || '';
    const children = db
      .prepare(
        `SELECT s.*, c.name as class_name, sec.name as section_name
         FROM parent_student_links psl
         JOIN students s ON s.id = psl.student_id
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE psl.parent_id = ? AND psl.verification_status = 'approved' AND psl.active_status = 1`
      )
      .all(pid) as Array<Record<string, string>>;
    const birthdayChildren = children.filter((ch) => ch.dob && ch.dob.slice(5, 10) === todayMmDd);
    res.json({children, birthdayChildren});
  });

  // 2. Attendance Management (Draft -> Review -> Save Permanently -> Admin Unlock)
  app.get('/api/attendance/register', requireAuth, requireRole('admin', 'teacher'), requireModule('attendance'), (req, res) => {
    const classId = String(req.query.classId || '');
    const sectionId = String(req.query.sectionId || '');
    const date = String(req.query.date || nowIso().slice(0, 10));

    if (!classId || !sectionId) {
      res.status(400).json({error: 'Class and section are required.'});
      return;
    }
    if (req.user!.role === 'teacher' && !isTeacherAssignedToBatch(req.user!.linkedEntityId || '', classId, sectionId)) {
      res.status(403).json({error: 'You are not assigned to this class and section.'});
      return;
    }

    const students = db
      .prepare("SELECT id, student_code, roll_number, full_name FROM students WHERE class_id = ? AND section_id = ? AND status = 'active' ORDER BY CAST(roll_number AS INTEGER), roll_number, full_name")
      .all(classId, sectionId) as Array<{id: string; student_code: string; roll_number: string; full_name: string}>;

    const existingRows = db
      .prepare('SELECT student_id, status, is_finalized, marked_by, updated_at FROM attendance WHERE class_id = ? AND section_id = ? AND date = ?')
      .all(classId, sectionId, date) as Array<{student_id: string; status: string; is_finalized: number; marked_by: string; updated_at: string}>;

    const existingMap = new Map(existingRows.map((r) => [r.student_id, r]));

    // Also check approved leave requests covering this date
    const approvedLeaves = db
      .prepare("SELECT student_id FROM leave_requests WHERE status = 'Approved' AND student_id IS NOT NULL AND from_date <= ? AND to_date >= ?")
      .all(date, date) as Array<{student_id: string}>;
    const leaveSet = new Set(approvedLeaves.map((l) => l.student_id));

    const lock = db
      .prepare('SELECT * FROM attendance_locks WHERE class_id = ? AND section_id = ? AND date = ?')
      .get(classId, sectionId, date) as Record<string, unknown> | undefined;

    const register = students.map((s, idx) => {
      const rec = existingMap.get(s.id);
      return {
        sNo: idx + 1,
        studentId: s.id,
        studentCode: s.student_code,
        rollNumber: s.roll_number,
        fullName: s.full_name,
        status: rec ? rec.status : leaveSet.has(s.id) ? 'L' : 'P',
        saved: Boolean(rec),
        hasApprovedLeave: leaveSet.has(s.id),
      };
    });

    res.json({
      date,
      classId,
      sectionId,
      isLocked: Boolean(lock && lock.is_locked === 1),
      lockInfo: lock || null,
      hasDraft: existingRows.length > 0 && !(lock && lock.is_locked === 1),
      register,
    });
  });

  app.post('/api/attendance/save', requireAuth, requireRole('admin', 'teacher'), requireModule('attendance'), (req, res) => {
    const {classId, sectionId, date, entries, finalize} = req.body || {};
    if (!classId || !sectionId || !date || !Array.isArray(entries)) {
      res.status(400).json({error: 'Class, section, date, and attendance entries are required.'});
      return;
    }
    if (req.user!.role === 'teacher' && !isTeacherAssignedToBatch(req.user!.linkedEntityId || '', classId, sectionId)) {
      res.status(403).json({error: 'You are not authorized to mark attendance for this class/section.'});
      return;
    }

    const lock = db
      .prepare('SELECT * FROM attendance_locks WHERE class_id = ? AND section_id = ? AND date = ?')
      .get(classId, sectionId, date) as {is_locked: number} | undefined;
    if (lock && lock.is_locked === 1 && req.user!.role !== 'admin') {
      res.status(403).json({error: 'Attendance for this date is permanently finalized. Only Admin can unlock it.'});
      return;
    }

    const now = nowIso();
    const isFinalized = finalize ? 1 : 0;

    const tx = db.transaction(() => {
      const upsert = db.prepare(
        `INSERT INTO attendance (id, student_id, class_id, section_id, date, status, is_finalized, marked_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(student_id, date) DO UPDATE SET
           status = excluded.status,
           is_finalized = excluded.is_finalized,
           marked_by = excluded.marked_by,
           updated_at = excluded.updated_at`
      );
      for (const entry of entries) {
        if (!['P', 'A', 'L'].includes(entry.status)) continue;
        upsert.run(uid('att'), entry.studentId, classId, sectionId, date, entry.status, isFinalized, req.user!.fullName, now, now);
      }

      if (finalize) {
        db.prepare(
          `INSERT INTO attendance_locks (id, class_id, section_id, date, is_locked, locked_by, locked_at)
           VALUES (?, ?, ?, ?, 1, ?, ?)
           ON CONFLICT(class_id, section_id, date) DO UPDATE SET
             is_locked = 1, locked_by = excluded.locked_by, locked_at = excluded.locked_at`
        ).run(uid('lck'), classId, sectionId, date, req.user!.fullName, now);
      }
    });
    tx();

    logAudit({
      action: finalize ? 'ATTENDANCE_FINALIZED_LOCKED' : 'ATTENDANCE_DRAFT_SAVED',
      module: 'attendance',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      targetId: `${classId}:${sectionId}:${date}`,
      details: {count: entries.length, finalize: Boolean(finalize)},
    });

    res.json({
      ok: true,
      isLocked: Boolean(finalize),
      message: finalize ? 'Attendance saved permanently and locked.' : 'Attendance saved as editable draft.',
    });
  });

  app.post('/api/attendance/unlock', requireAuth, requireRole('admin'), requireModule('attendance'), (req, res) => {
    const {classId, sectionId, date, reason} = req.body || {};
    if (!classId || !sectionId || !date) {
      res.status(400).json({error: 'Class, section, and date are required.'});
      return;
    }
    const now = nowIso();
    db.prepare(
      'UPDATE attendance_locks SET is_locked = 0, unlocked_by = ?, unlocked_at = ?, unlock_reason = ? WHERE class_id = ? AND section_id = ? AND date = ?'
    ).run(req.user!.fullName, now, String(reason || 'Admin unlocked for correction'), classId, sectionId, date);
    db.prepare('UPDATE attendance SET is_finalized = 0, updated_at = ? WHERE class_id = ? AND section_id = ? AND date = ?').run(
      now,
      classId,
      sectionId,
      date
    );
    logAudit({
      action: 'ATTENDANCE_UNLOCKED',
      module: 'attendance',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: `${classId}:${sectionId}:${date}`,
      details: {reason: reason || 'Admin override'},
    });
    res.json({ok: true, message: 'Attendance register unlocked for editing.'});
  });

  app.get('/api/attendance/monthly', requireAuth, requireRole('admin', 'teacher'), requireModule('attendance'), (req, res) => {
    const classId = String(req.query.classId || '');
    const sectionId = String(req.query.sectionId || '');
    const month = String(req.query.month || nowIso().slice(0, 7)); // YYYY-MM

    if (!classId || !sectionId) {
      res.status(400).json({error: 'Class and section are required.'});
      return;
    }
    if (req.user!.role === 'teacher' && !isTeacherAssignedToBatch(req.user!.linkedEntityId || '', classId, sectionId)) {
      res.status(403).json({error: 'Unauthorized class/section.'});
      return;
    }

    const students = db
      .prepare("SELECT id, roll_number, full_name FROM students WHERE class_id = ? AND section_id = ? AND status = 'active' ORDER BY CAST(roll_number AS INTEGER), roll_number")
      .all(classId, sectionId) as Array<{id: string; roll_number: string; full_name: string}>;

    const records = db
      .prepare("SELECT student_id, date, status FROM attendance WHERE class_id = ? AND section_id = ? AND date LIKE ? ORDER BY date")
      .all(classId, sectionId, `${month}-%`) as Array<{student_id: string; date: string; status: string}>;

    const dates = Array.from(new Set(records.map((r) => r.date))).sort();
    const byStudent = new Map<string, Record<string, string>>();
    for (const r of records) {
      if (!byStudent.has(r.student_id)) byStudent.set(r.student_id, {});
      byStudent.get(r.student_id)![r.date] = r.status;
    }

    const rows = students.map((s, idx) => {
      const map = byStudent.get(s.id) || {};
      let p = 0;
      let a = 0;
      let l = 0;
      for (const st of Object.values(map)) {
        if (st === 'P') p++;
        else if (st === 'A') a++;
        else if (st === 'L') l++;
      }
      const total = p + a + l;
      return {
        sNo: idx + 1,
        studentId: s.id,
        rollNumber: s.roll_number,
        fullName: s.full_name,
        days: map,
        present: p,
        absent: a,
        leave: l,
        percentage: total > 0 ? Math.round((p / total) * 1000) / 10 : 0,
      };
    });

    res.json({month, dates, rows});
  });

  // Student & Parent Attendance Calendar + Interactive Pie Chart Data
  app.get('/api/attendance/student/:studentId', requireAuth, requireModule('attendance'), (req, res) => {
    const studentId = req.params.studentId;
    if (!canAccessStudent(req.user!, studentId)) {
      res.status(403).json({error: 'You are not authorized to view this student attendance.'});
      return;
    }
    const month = String(req.query.month || nowIso().slice(0, 7));
    const records = db
      .prepare('SELECT date, status, is_finalized, marked_by FROM attendance WHERE student_id = ? AND date LIKE ? ORDER BY date')
      .all(studentId, `${month}-%`) as Array<{date: string; status: 'P' | 'A' | 'L'; is_finalized: number; marked_by: string}>;

    const presentDates: string[] = [];
    const absentDates: string[] = [];
    const leaveDates: string[] = [];
    for (const r of records) {
      if (r.status === 'P') presentDates.push(r.date);
      else if (r.status === 'A') absentDates.push(r.date);
      else if (r.status === 'L') leaveDates.push(r.date);
    }
    const total = records.length;
    res.json({
      month,
      records,
      summary: {
        total,
        present: presentDates.length,
        absent: absentDates.length,
        leave: leaveDates.length,
        presentPct: total > 0 ? Math.round((presentDates.length / total) * 1000) / 10 : 0,
        absentPct: total > 0 ? Math.round((absentDates.length / total) * 1000) / 10 : 0,
        leavePct: total > 0 ? Math.round((leaveDates.length / total) * 1000) / 10 : 0,
        presentDates,
        absentDates,
        leaveDates,
      },
    });
  });

  // 3. Examination Management (Create Test with Question Config, Parts A/B/C, Either/Or & Staff Assignment)
  app.get('/api/examinations', requireAuth, requireModule('examinations'), (req, res) => {
    const user = req.user!;
    let sql = `
      SELECT e.*, c.name as class_name, COALESCE(sec.name, 'All Sections') as section_name,
             sub.name as subject_name, t.full_name as teacher_name
      FROM examinations e
      JOIN classes c ON c.id = e.class_id
      LEFT JOIN sections sec ON sec.id = e.section_id
      JOIN subjects sub ON sub.id = e.subject_id
      LEFT JOIN teachers t ON t.id = e.assigned_teacher_id
    `;
    const params: unknown[] = [];
    if (user.role === 'teacher') {
      sql += ' WHERE e.assigned_teacher_id = ?';
      params.push(user.linkedEntityId || '');
    } else if (user.role === 'student') {
      const stu = db.prepare('SELECT class_id, section_id FROM students WHERE id = ?').get(user.linkedEntityId || '') as
        | {class_id: string; section_id: string}
        | undefined;
      if (!stu) {
        res.json({examinations: []});
        return;
      }
      sql += " WHERE e.status = 'Published' AND e.class_id = ? AND (e.section_id = '' OR e.section_id = ?)";
      params.push(stu.class_id, stu.section_id);
    } else if (user.role === 'parent') {
      const studentId = String(req.query.studentId || '');
      if (studentId && canAccessStudent(user, studentId)) {
        const stu = db.prepare('SELECT class_id, section_id FROM students WHERE id = ?').get(studentId) as
          | {class_id: string; section_id: string}
          | undefined;
        if (!stu) {
          res.json({examinations: []});
          return;
        }
        sql += " WHERE e.status = 'Published' AND e.class_id = ? AND (e.section_id = '' OR e.section_id = ?)";
        params.push(stu.class_id, stu.section_id);
      } else {
        sql += " WHERE e.status = 'Published'";
      }
    }
    sql += ' ORDER BY e.exam_date DESC, e.created_at DESC';
    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    res.json({
      examinations: rows.map((r) => ({
        ...r,
        questions: JSON.parse(String(r.question_config_json || '[]')),
      })),
    });
  });

  app.post('/api/examinations', requireAuth, requireRole('admin'), requireModule('examinations'), (req, res) => {
    const {examName, academicYear, classId, sectionId, subjectId, examDate, maxMarks, questions, assignedTeacherId} = req.body || {};
    if (!examName || !classId || !subjectId || !examDate || !assignedTeacherId || !Array.isArray(questions) || questions.length === 0) {
      res.status(400).json({error: 'Exam name, class, subject, date, assigned teacher, and question-wise max marks configuration are required.'});
      return;
    }
    const inst = db.prepare('SELECT academic_year FROM institution_settings WHERE id = 1').get() as {academic_year: string};
    const id = uid('exm');
    const now = nowIso();
    const computedMax = Number(maxMarks) || questions.reduce((acc: number, q: {maxMarks: number; eitherOrGroup?: string; isAlt?: boolean}) => {
      if (q.eitherOrGroup && q.isAlt) return acc;
      return acc + Number(q.maxMarks || 0);
    }, 0);

    db.prepare(
      `INSERT INTO examinations
       (id, exam_name, academic_year, class_id, section_id, subject_id, exam_date, max_marks, total_questions, question_config_json, assigned_teacher_id, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Draft', ?, ?, ?)`
    ).run(
      id,
      String(examName).trim(),
      String(academicYear || inst.academic_year),
      classId,
      String(sectionId || ''),
      subjectId,
      String(examDate),
      computedMax,
      questions.length,
      JSON.stringify(questions),
      assignedTeacherId,
      req.user!.id,
      now,
      now
    );

    const teacherUser = db.prepare('SELECT user_id FROM teachers WHERE id = ?').get(assignedTeacherId) as {user_id: string} | undefined;
    if (teacherUser?.user_id) {
      pushNotification({
        recipientRole: 'teacher',
        recipientUserId: teacherUser.user_id,
        title: 'New Examination Assigned for Marks Entry',
        message: `You have been assigned "${String(examName).trim()}" (${questions.length} questions, Max ${computedMax}).`,
        linkModule: 'marks',
      });
    }

    logAudit({
      action: 'EXAMINATION_CREATED',
      module: 'examinations',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: id,
      details: {examName, totalQuestions: questions.length, maxMarks: computedMax, assignedTeacherId},
    });
    res.status(201).json({id});
  });

  // 4. Question-Wise Marks Entry, Verification & Publication
  app.get('/api/marks/exam/:examId', requireAuth, requireRole('admin', 'teacher'), requireModule('marks'), (req, res) => {
    const exam = db
      .prepare(
        `SELECT e.*, c.name as class_name, COALESCE(sec.name, 'All Sections') as section_name, sub.name as subject_name, t.full_name as teacher_name
         FROM examinations e
         JOIN classes c ON c.id = e.class_id
         LEFT JOIN sections sec ON sec.id = e.section_id
         JOIN subjects sub ON sub.id = e.subject_id
         LEFT JOIN teachers t ON t.id = e.assigned_teacher_id
         WHERE e.id = ?`
      )
      .get(req.params.examId) as Record<string, unknown> | undefined;

    if (!exam) {
      res.status(404).json({error: 'Examination not found.'});
      return;
    }
    if (req.user!.role === 'teacher' && exam.assigned_teacher_id !== req.user!.linkedEntityId) {
      res.status(403).json({error: 'You can only enter marks for examinations assigned to you.'});
      return;
    }

    const students = exam.section_id
      ? (db
          .prepare("SELECT id, roll_number, full_name FROM students WHERE class_id = ? AND section_id = ? AND status = 'active' ORDER BY CAST(roll_number AS INTEGER), roll_number")
          .all(exam.class_id, exam.section_id) as Array<{id: string; roll_number: string; full_name: string}>)
      : (db
          .prepare("SELECT id, roll_number, full_name FROM students WHERE class_id = ? AND status = 'active' ORDER BY CAST(roll_number AS INTEGER), roll_number")
          .all(exam.class_id) as Array<{id: string; roll_number: string; full_name: string}>);

    const existingMarks = db.prepare('SELECT * FROM marks WHERE exam_id = ?').all(exam.id) as Array<Record<string, unknown>>;
    const markMap = new Map(existingMarks.map((m) => [String(m.student_id), m]));

    const rows = students.map((s) => {
      const m = markMap.get(s.id);
      return {
        studentId: s.id,
        rollNumber: s.roll_number,
        fullName: s.full_name,
        questionMarks: m ? JSON.parse(String(m.question_marks_json || '{}')) : {},
        eitherOrSelection: m ? JSON.parse(String(m.either_or_selection_json || '{}')) : {},
        partATotal: m ? Number(m.part_a_total) : 0,
        partBTotal: m ? Number(m.part_b_total) : 0,
        partCTotal: m ? Number(m.part_c_total) : 0,
        totalMarks: m ? Number(m.total_marks) : 0,
        percentage: m ? Number(m.percentage) : 0,
        grade: m ? String(m.grade) : '',
        verificationStatus: m ? String(m.verification_status) : 'Draft',
        publishedStatus: m ? m.published_status === 1 : false,
        teacherRemarks: m ? String(m.teacher_remarks || '') : '',
      };
    });

    const history =
      req.user!.role === 'admin'
        ? db.prepare('SELECT * FROM marks_history WHERE exam_id = ? ORDER BY created_at DESC LIMIT 50').all(exam.id)
        : [];

    res.json({
      exam: {...exam, questions: JSON.parse(String(exam.question_config_json || '[]'))},
      rows,
      history,
    });
  });

  app.post('/api/marks/save', requireAuth, requireRole('admin', 'teacher'), requireModule('marks'), (req, res) => {
    const {examId, entries, submitForVerification} = req.body || {};
    const exam = db.prepare('SELECT * FROM examinations WHERE id = ?').get(examId) as Record<string, unknown> | undefined;
    if (!exam) {
      res.status(404).json({error: 'Examination not found.'});
      return;
    }
    if (req.user!.role === 'teacher') {
      if (exam.assigned_teacher_id !== req.user!.linkedEntityId) {
        res.status(403).json({error: 'Unauthorized examination.'});
        return;
      }
      if (exam.status === 'Verified' || exam.status === 'Published') {
        res.status(403).json({error: 'Verified or Published examination marks cannot be edited by staff.'});
        return;
      }
    }

    const questions: Array<{id: string; label: string; part: string; maxMarks: number; eitherOrGroup?: string}> = JSON.parse(
      String(exam.question_config_json || '[]')
    );
    const maxExamMarks = Number(exam.max_marks || 100);
    const nextStatus = submitForVerification ? 'Submitted' : req.user!.role === 'admin' && exam.status === 'Published' ? 'Published' : 'Draft';
    const now = nowIso();

    // Server-side validation of question-wise maximum marks
    for (const row of entries || []) {
      const qm: Record<string, number | string> = row.questionMarks || {};
      for (const q of questions) {
        const raw = qm[q.id];
        if (raw !== undefined && raw !== '') {
          const val = Number(raw);
          if (Number.isNaN(val) || val < 0 || val > Number(q.maxMarks)) {
            res.status(400).json({
              error: `Invalid mark for ${row.fullName || row.studentId} in ${q.label}: must be between 0 and ${q.maxMarks}.`,
            });
            return;
          }
        }
      }
    }

    const tx = db.transaction(() => {
      for (const row of entries || []) {
        const qm: Record<string, number> = {};
        const eo: Record<string, string> = row.eitherOrSelection || {};
        let partA = 0;
        let partB = 0;
        let partC = 0;
        let total = 0;

        for (const q of questions) {
          const val = Number(row.questionMarks?.[q.id] ?? 0);
          qm[q.id] = Number.isNaN(val) ? 0 : val;
          // If Either/Or group exists, only count the selected question in that group
          if (q.eitherOrGroup && eo[q.eitherOrGroup] && eo[q.eitherOrGroup] !== q.id) {
            continue;
          }
          total += qm[q.id];
          if (q.part === 'Part A') partA += qm[q.id];
          else if (q.part === 'Part B') partB += qm[q.id];
          else if (q.part === 'Part C') partC += qm[q.id];
        }

        const pct = maxExamMarks > 0 ? Math.round((total / maxExamMarks) * 1000) / 10 : 0;
        const grade = computeGrade(pct);
        const existing = db.prepare('SELECT total_marks, verification_status, published_status FROM marks WHERE exam_id = ? AND student_id = ?').get(
          examId,
          row.studentId
        ) as {total_marks: number; verification_status: string; published_status: number} | undefined;

        const keepPublished = req.user!.role === 'admin' && existing?.published_status === 1 ? 1 : 0;
        const finalStatus = keepPublished ? 'Published' : nextStatus;

        db.prepare(
          `INSERT INTO marks
           (id, exam_id, student_id, subject_id, question_marks_json, either_or_selection_json, part_a_total, part_b_total, part_c_total, total_marks, max_marks, percentage, grade, verification_status, published_status, teacher_remarks, created_by, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(exam_id, student_id) DO UPDATE SET
             question_marks_json = excluded.question_marks_json,
             either_or_selection_json = excluded.either_or_selection_json,
             part_a_total = excluded.part_a_total,
             part_b_total = excluded.part_b_total,
             part_c_total = excluded.part_c_total,
             total_marks = excluded.total_marks,
             percentage = excluded.percentage,
             grade = excluded.grade,
             verification_status = excluded.verification_status,
             teacher_remarks = excluded.teacher_remarks,
             updated_at = excluded.updated_at`
        ).run(
          uid('mrk'),
          examId,
          row.studentId,
          exam.subject_id,
          JSON.stringify(qm),
          JSON.stringify(eo),
          partA,
          partB,
          partC,
          total,
          maxExamMarks,
          pct,
          grade,
          finalStatus,
          keepPublished,
          String(row.teacherRemarks || ''),
          req.user!.fullName,
          now
        );

        if (existing && (existing.total_marks !== total || existing.verification_status !== finalStatus)) {
          db.prepare(
            'INSERT INTO marks_history (id, exam_id, student_id, previous_total, new_total, previous_status, new_status, note, changed_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          ).run(
            uid('mkh'),
            examId,
            row.studentId,
            existing.total_marks,
            total,
            existing.verification_status,
            finalStatus,
            submitForVerification ? 'Submitted by staff for verification' : 'Marks updated',
            req.user!.fullName,
            now
          );
        }
      }

      if (submitForVerification) {
        db.prepare("UPDATE examinations SET status = 'Submitted', updated_at = ? WHERE id = ?").run(now, examId);
      }
    });
    tx();

    if (submitForVerification) {
      pushNotification({
        recipientRole: 'admin',
        title: 'Marks Submitted for Verification',
        message: `${req.user!.fullName} submitted marks for "${exam.exam_name}".`,
        linkModule: 'marks',
      });
    }

    logAudit({
      action: submitForVerification ? 'MARKS_SUBMITTED_FOR_VERIFICATION' : 'MARKS_DRAFT_SAVED',
      module: 'marks',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      targetId: String(examId),
    });

    res.json({
      ok: true,
      message: submitForVerification ? 'Marks submitted to Admin for verification.' : 'Marks saved as draft.',
    });
  });

  app.post('/api/marks/verify', requireAuth, requireRole('admin'), requireModule('marks'), (req, res) => {
    const {examId, action, correctionNote} = req.body || {};
    const exam = db.prepare('SELECT * FROM examinations WHERE id = ?').get(examId) as Record<string, string> | undefined;
    if (!exam) {
      res.status(404).json({error: 'Examination not found.'});
      return;
    }

    const now = nowIso();
    let newStatus = exam.status;
    let publishedFlag = 0;

    if (action === 'request_correction') {
      newStatus = 'Correction Required';
      publishedFlag = 0;
    } else if (action === 'verify') {
      newStatus = 'Verified';
      publishedFlag = 0;
    } else if (action === 'publish') {
      newStatus = 'Published';
      publishedFlag = 1;
    } else if (action === 'revoke') {
      newStatus = 'Verified';
      publishedFlag = 0;
    } else {
      res.status(400).json({error: 'Invalid verification action.'});
      return;
    }

    const tx = db.transaction(() => {
      db.prepare('UPDATE examinations SET status = ?, correction_note = ?, updated_at = ? WHERE id = ?').run(
        newStatus,
        String(correctionNote || ''),
        now,
        examId
      );
      db.prepare('UPDATE marks SET verification_status = ?, published_status = ?, updated_at = ? WHERE exam_id = ?').run(
        newStatus,
        publishedFlag,
        now,
        examId
      );
      db.prepare(
        'INSERT INTO marks_history (id, exam_id, student_id, previous_status, new_status, note, changed_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(uid('mkh'), examId, 'ALL', exam.status, newStatus, String(correctionNote || `Admin action: ${action}`), req.user!.fullName, now);
    });
    tx();

    if (action === 'request_correction') {
      const teacher = db.prepare('SELECT user_id FROM teachers WHERE id = ?').get(exam.assigned_teacher_id) as {user_id: string} | undefined;
      if (teacher?.user_id) {
        pushNotification({
          recipientRole: 'teacher',
          recipientUserId: teacher.user_id,
          title: 'Marks Correction Requested',
          message: `Admin requested corrections on "${exam.exam_name}": ${correctionNote || 'Please review.'}`,
          linkModule: 'marks',
        });
      }
    } else if (action === 'publish') {
      pushNotification({
        recipientRole: 'student',
        title: 'Examination Results Published',
        message: `Official results for "${exam.exam_name}" are now published.`,
        linkModule: 'marks',
      });
      pushNotification({
        recipientRole: 'parent',
        title: 'Examination Results Published',
        message: `Official results for "${exam.exam_name}" are now available in the Parent Portal.`,
        linkModule: 'marks',
      });
    }

    logAudit({
      action: `MARKS_${action.toUpperCase()}`,
      module: 'marks',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: String(examId),
      details: {newStatus, correctionNote},
    });
    res.json({ok: true, status: newStatus});
  });

  // 5. Student & Parent Two Separate Result Sections
  // Section 1: Question-Wise Marks (Published ONLY!)
  app.get('/api/results/question-wise', requireAuth, requireModule('marks'), (req, res) => {
    const studentId = String(req.query.studentId || (req.user!.role === 'student' ? req.user!.linkedEntityId : ''));
    if (!studentId || !canAccessStudent(req.user!, studentId)) {
      res.status(403).json({error: 'Unauthorized student results access.'});
      return;
    }

    const rows = db
      .prepare(
        `SELECT m.*, e.exam_name, e.academic_year, e.exam_date, e.question_config_json, sub.name as subject_name,
                c.name as class_name, sec.name as section_name
         FROM marks m
         JOIN examinations e ON e.id = m.exam_id
         JOIN subjects sub ON sub.id = m.subject_id
         JOIN students s ON s.id = m.student_id
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE m.student_id = ? AND m.published_status = 1 AND e.status = 'Published'
         ORDER BY e.exam_date DESC, sub.name`
      )
      .all(studentId) as Array<Record<string, unknown>>;

    const results = rows.map((r) => {
      const questions: Array<{id: string; label: string; part: string; maxMarks: number; eitherOrGroup?: string}> = JSON.parse(
        String(r.question_config_json || '[]')
      );
      const qMarks: Record<string, number> = JSON.parse(String(r.question_marks_json || '{}'));
      const eoSel: Record<string, string> = JSON.parse(String(r.either_or_selection_json || '{}'));

      const breakdown = questions.map((q) => ({
        id: q.id,
        label: q.label,
        part: q.part,
        maxMarks: Number(q.maxMarks),
        obtainedMarks: Number(qMarks[q.id] ?? 0),
        eitherOrGroup: q.eitherOrGroup || '',
        counted: !q.eitherOrGroup || !eoSel[q.eitherOrGroup] || eoSel[q.eitherOrGroup] === q.id,
      }));

      return {
        markId: r.id,
        examId: r.exam_id,
        examName: r.exam_name,
        academicYear: r.academic_year,
        examDate: r.exam_date,
        subjectName: r.subject_name,
        className: r.class_name,
        sectionName: r.section_name,
        partATotal: r.part_a_total,
        partBTotal: r.part_b_total,
        partCTotal: r.part_c_total,
        totalMarks: r.total_marks,
        maxMarks: r.max_marks,
        percentage: r.percentage,
        grade: r.grade,
        teacherRemarks: r.teacher_remarks,
        breakdown,
      };
    });

    res.json({results});
  });

  // Section 2: Automatic Official GTC Marks & Rank Card (with Tie-Aware Class Rank!)
  app.get('/api/results/rank-card', requireAuth, requireModule('progress_cards'), (req, res) => {
    const studentId = String(req.query.studentId || (req.user!.role === 'student' ? req.user!.linkedEntityId : ''));
    if (!studentId || !canAccessStudent(req.user!, studentId)) {
      res.status(403).json({error: 'Unauthorized access to Marks & Rank Card.'});
      return;
    }

    const student = db
      .prepare(
        `SELECT s.*, c.name as class_name, sec.name as section_name
         FROM students s
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE s.id = ?`
      )
      .get(studentId) as Record<string, string> | undefined;
    if (!student) {
      res.status(404).json({error: 'Student not found.'});
      return;
    }

    // Group published marks by exam_name + academic_year
    const publishedRows = db
      .prepare(
        `SELECT m.*, e.exam_name, e.academic_year, e.exam_date, e.class_id, sub.name as subject_name
         FROM marks m
         JOIN examinations e ON e.id = m.exam_id
         JOIN subjects sub ON sub.id = m.subject_id
         WHERE m.student_id = ? AND m.published_status = 1 AND e.status = 'Published'
         ORDER BY e.exam_date DESC, sub.name`
      )
      .all(studentId) as Array<Record<string, unknown>>;

    const groups = new Map<string, {examName: string; academicYear: string; subjects: Array<Record<string, unknown>>}>();
    for (const r of publishedRows) {
      const key = `${r.exam_name}__${r.academic_year}`;
      if (!groups.has(key)) {
        groups.set(key, {examName: String(r.exam_name), academicYear: String(r.academic_year), subjects: []});
      }
      groups.get(key)!.subjects.push(r);
    }

    const cards = Array.from(groups.values()).map((grp) => {
      const totalObtained = grp.subjects.reduce((acc, s) => acc + Number(s.total_marks || 0), 0);
      const totalMax = grp.subjects.reduce((acc, s) => acc + Number(s.max_marks || 0), 0);
      const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
      const overallGrade = computeGrade(percentage);

      // Check if ALL exams of this exam_name & academic_year for student's class are published before showing Rank!
      const allClassExams = db
        .prepare('SELECT id, status FROM examinations WHERE exam_name = ? AND academic_year = ? AND class_id = ?')
        .all(grp.examName, grp.academicYear, student.class_id) as Array<{id: string; status: string}>;

      const allPublished = allClassExams.length > 0 && allClassExams.every((ex) => ex.status === 'Published');
      let classRank: number | null = null;
      let totalRankedStudents = 0;
      let rankBasis = 'Rank withheld until all class subject results for this examination are verified and published.';

      if (allPublished) {
        const classTotals = db
          .prepare(
            `SELECT m.student_id, SUM(m.total_marks) as grand_total
             FROM marks m
             JOIN examinations e ON e.id = m.exam_id
             WHERE e.exam_name = ? AND e.academic_year = ? AND e.class_id = ? AND m.published_status = 1 AND e.status = 'Published'
             GROUP BY m.student_id
             ORDER BY grand_total DESC`
          )
          .all(grp.examName, grp.academicYear, student.class_id) as Array<{student_id: string; grand_total: number}>;

        totalRankedStudents = classTotals.length;
        // Standard competition ranking: equal totals receive equal rank (e.g., 1, 1, 3)
        let currentRank = 0;
        let prevScore: number | null = null;
        for (let i = 0; i < classTotals.length; i++) {
          const item = classTotals[i];
          if (prevScore === null || item.grand_total < prevScore) {
            currentRank = i + 1;
            prevScore = item.grand_total;
          }
          if (item.student_id === studentId) {
            classRank = currentRank;
            break;
          }
        }
        rankBasis = `Standard competition ranking across ${totalRankedStudents} published student(s) in ${student.class_name} (${allClassExams.length} subject(s)); equal totals receive equal rank.`;
      }

      const cardMeta = db
        .prepare('SELECT teacher_remarks FROM progress_cards WHERE student_id = ? AND exam_name = ? AND academic_year = ?')
        .get(studentId, grp.examName, grp.academicYear) as {teacher_remarks: string} | undefined;

      const fallbackRemarks = grp.subjects
        .map((s) => String(s.teacher_remarks || '').trim())
        .filter(Boolean)
        .join(' · ');

      return {
        examName: grp.examName,
        academicYear: grp.academicYear,
        student: {
          id: student.id,
          studentCode: student.student_code,
          fullName: student.full_name,
          rollNumber: student.roll_number,
          className: student.class_name,
          sectionName: student.section_name,
          photoUrl: student.photo_url,
        },
        subjects: grp.subjects.map((s) => ({
          subjectName: s.subject_name,
          examDate: s.exam_date,
          obtained: Number(s.total_marks),
          max: Number(s.max_marks),
          percentage: Number(s.percentage),
          grade: String(s.grade),
        })),
        totalObtained,
        totalMax,
        percentage,
        grade: overallGrade,
        classRank,
        totalRankedStudents,
        allPublished,
        rankBasis,
        teacherRemarks: cardMeta?.teacher_remarks || fallbackRemarks || 'Consistent effort demonstrated. Keep strengthening conceptual clarity.',
      };
    });

    res.json({cards});
  });

  app.post('/api/progress-cards/remarks', requireAuth, requireRole('admin', 'teacher'), requireModule('progress_cards'), (req, res) => {
    const {studentId, examName, academicYear, teacherRemarks} = req.body || {};
    if (!studentId || !examName || !academicYear) {
      res.status(400).json({error: 'Student, examination name, and academic year are required.'});
      return;
    }
    if (!canAccessStudent(req.user!, studentId)) {
      res.status(403).json({error: 'Unauthorized student.'});
      return;
    }
    db.prepare(
      `INSERT INTO progress_cards (id, student_id, exam_name, academic_year, teacher_remarks, published, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)
       ON CONFLICT(student_id, exam_name, academic_year) DO UPDATE SET
         teacher_remarks = excluded.teacher_remarks, updated_by = excluded.updated_by, updated_at = excluded.updated_at`
    ).run(uid('pgc'), studentId, examName, academicYear, String(teacherRemarks || '').trim(), req.user!.fullName, nowIso());
    res.json({ok: true});
  });

  // 6. Leave Management (Student, Parent for Linked Child, Teacher -> Admin Approve/Reject -> Attendance Sync)
  app.get('/api/leaves', requireAuth, requireModule('leave_management'), (req, res) => {
    const user = req.user!;
    let rows: Array<Record<string, unknown>> = [];
    if (user.role === 'admin') {
      rows = db
        .prepare(
          `SELECT l.*, s.full_name as student_name, s.roll_number, c.name as class_name, sec.name as section_name,
                  t.full_name as teacher_name, u.full_name as applicant_name
           FROM leave_requests l
           LEFT JOIN students s ON s.id = l.student_id
           LEFT JOIN classes c ON c.id = s.class_id
           LEFT JOIN sections sec ON sec.id = s.section_id
           LEFT JOIN teachers t ON t.id = l.teacher_id
           LEFT JOIN users u ON u.id = l.applicant_user_id
           ORDER BY l.created_at DESC`
        )
        .all() as Array<Record<string, unknown>>;
    } else if (user.role === 'teacher') {
      rows = db
        .prepare(
          `SELECT DISTINCT l.*, s.full_name as student_name, s.roll_number, c.name as class_name, sec.name as section_name, t.full_name as teacher_name
           FROM leave_requests l
           LEFT JOIN students s ON s.id = l.student_id
           LEFT JOIN classes c ON c.id = s.class_id
           LEFT JOIN sections sec ON sec.id = s.section_id
           LEFT JOIN teachers t ON t.id = l.teacher_id
           LEFT JOIN teacher_assignments ta ON ta.class_id = s.class_id AND ta.section_id = s.section_id AND ta.status = 'active'
           WHERE l.teacher_id = ? OR ta.teacher_id = ?
           ORDER BY l.created_at DESC`
        )
        .all(user.linkedEntityId || '', user.linkedEntityId || '') as Array<Record<string, unknown>>;
    } else if (user.role === 'student') {
      rows = db
        .prepare('SELECT * FROM leave_requests WHERE student_id = ? ORDER BY created_at DESC')
        .all(user.linkedEntityId || '') as Array<Record<string, unknown>>;
    } else if (user.role === 'parent') {
      rows = db
        .prepare(
          `SELECT l.*, s.full_name as student_name, s.roll_number
           FROM leave_requests l
           JOIN parent_student_links psl ON psl.student_id = l.student_id
           JOIN students s ON s.id = l.student_id
           WHERE psl.parent_id = ? AND psl.verification_status = 'approved' AND psl.active_status = 1
           ORDER BY l.created_at DESC`
        )
        .all(user.linkedEntityId || '') as Array<Record<string, unknown>>;
    }
    res.json({leaves: rows});
  });

  app.post('/api/leaves', requireAuth, requireModule('leave_management'), (req, res) => {
    const user = req.user!;
    const {fromDate, numDays, reason, studentId} = req.body || {};
    const days = Number(numDays);
    if (!fromDate || !Number.isInteger(days) || days < 1 || days > 60) {
      res.status(400).json({error: 'From Date and a valid Number of Days (1–60) are required.'});
      return;
    }

    let targetStudentId: string | null = null;
    let targetTeacherId: string | null = null;

    if (user.role === 'student') {
      targetStudentId = user.linkedEntityId;
    } else if (user.role === 'parent') {
      if (!studentId || !canAccessStudent(user, studentId)) {
        res.status(403).json({error: 'Please select a verified linked child.'});
        return;
      }
      targetStudentId = studentId;
    } else if (user.role === 'teacher') {
      targetTeacherId = user.linkedEntityId;
    } else {
      res.status(400).json({error: 'Admins review leave requests rather than submitting them.'});
      return;
    }

    const toDate = addDays(String(fromDate), days - 1);
    const id = uid('lv');
    const leaveCode = `GTC-LV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = nowIso();

    db.prepare(
      `INSERT INTO leave_requests (id, leave_code, applicant_role, applicant_user_id, student_id, teacher_id, from_date, num_days, to_date, reason, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`
    ).run(id, leaveCode, user.role, user.id, targetStudentId, targetTeacherId, String(fromDate), days, toDate, String(reason || '').trim(), now);

    pushNotification({
      recipientRole: 'admin',
      title: `New Leave Application (${leaveCode})`,
      message: `${user.fullName} requested ${days} day(s) leave from ${fromDate} to ${toDate}.`,
      linkModule: 'leave_management',
    });

    logAudit({
      action: 'LEAVE_APPLIED',
      module: 'leave_management',
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      targetId: id,
      details: {leaveCode, fromDate, toDate, days},
    });

    res.status(201).json({id, leaveCode, fromDate, toDate, numDays: days, status: 'Pending'});
  });

  app.patch('/api/leaves/:id/review', requireAuth, requireRole('admin'), requireModule('leave_management'), (req, res) => {
    const {status, adminRemarks} = req.body || {};
    if (!['Approved', 'Rejected'].includes(status)) {
      res.status(400).json({error: 'Status must be Approved or Rejected.'});
      return;
    }
    const leave = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!leave) {
      res.status(404).json({error: 'Leave request not found.'});
      return;
    }
    const now = nowIso();

    const tx = db.transaction(() => {
      db.prepare('UPDATE leave_requests SET status = ?, admin_remarks = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?').run(
        status,
        String(adminRemarks || '').trim(),
        req.user!.fullName,
        now,
        req.params.id
      );

      // Automatically reflect Approved Student Leave in Attendance register as 'L'
      if (status === 'Approved' && leave.student_id) {
        const stu = db.prepare('SELECT class_id, section_id FROM students WHERE id = ?').get(leave.student_id) as
          | {class_id: string; section_id: string}
          | undefined;
        if (stu && stu.class_id && stu.section_id) {
          const days = Number(leave.num_days || 1);
          const upsert = db.prepare(
            `INSERT INTO attendance (id, student_id, class_id, section_id, date, status, is_finalized, marked_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 'L', 0, ?, ?, ?)
             ON CONFLICT(student_id, date) DO UPDATE SET status = 'L', updated_at = excluded.updated_at`
          );
          for (let i = 0; i < days; i++) {
            const d = addDays(String(leave.from_date), i);
            upsert.run(uid('att'), leave.student_id, stu.class_id, stu.section_id, d, `Leave Approved (${req.user!.fullName})`, now, now);
          }
        }
      }
    });
    tx();

    pushNotification({
      recipientRole: String(leave.applicant_role),
      recipientUserId: String(leave.applicant_user_id),
      title: `Leave Request ${status}`,
      message: `Your leave request ${leave.leave_code} (${leave.from_date} to ${leave.to_date}) was ${status}.${adminRemarks ? ` Note: ${adminRemarks}` : ''}`,
      linkModule: 'leave_management',
    });

    logAudit({
      action: `LEAVE_${status.toUpperCase()}`,
      module: 'leave_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {leaveCode: leave.leave_code, status, adminRemarks},
    });
    res.json({ok: true});
  });

  // 7. Global Announcements (Targeted Across All Portals & Public Website)
  app.get('/api/announcements', requireAuth, requireModule('announcements'), (req, res) => {
    const user = req.user!;
    if (user.role === 'admin') {
      const announcements = db
        .prepare(
          `SELECT a.*, c.name as class_name, sec.name as section_name
           FROM announcements a
           LEFT JOIN classes c ON c.id = a.class_id
           LEFT JOIN sections sec ON sec.id = a.section_id
           ORDER BY a.created_at DESC`
        )
        .all();
      res.json({announcements});
      return;
    }

    const today = nowIso().slice(0, 10);
    const allPublished = db
      .prepare(
        `SELECT a.*, c.name as class_name, sec.name as section_name
         FROM announcements a
         LEFT JOIN classes c ON c.id = a.class_id
         LEFT JOIN sections sec ON sec.id = a.section_id
         WHERE a.status = 'Published' AND (a.expiry_date = '' OR a.expiry_date >= ?)
         ORDER BY a.publish_date DESC, a.created_at DESC`
      )
      .all(today) as Array<Record<string, unknown>>;

    let allowedClassIds = new Set<string>();
    if (user.role === 'student') {
      const stu = db.prepare('SELECT class_id FROM students WHERE id = ?').get(user.linkedEntityId || '') as {class_id: string} | undefined;
      if (stu?.class_id) allowedClassIds.add(stu.class_id);
    } else if (user.role === 'parent') {
      const kids = db
        .prepare(
          `SELECT s.class_id FROM parent_student_links psl
           JOIN students s ON s.id = psl.student_id
           WHERE psl.parent_id = ? AND psl.verification_status = 'approved' AND psl.active_status = 1`
        )
        .all(user.linkedEntityId || '') as Array<{class_id: string}>;
      kids.forEach((k) => k.class_id && allowedClassIds.add(k.class_id));
    } else if (user.role === 'teacher') {
      const batches = db
        .prepare("SELECT DISTINCT class_id FROM teacher_assignments WHERE teacher_id = ? AND status = 'active'")
        .all(user.linkedEntityId || '') as Array<{class_id: string}>;
      batches.forEach((b) => b.class_id && allowedClassIds.add(b.class_id));
    }

    const roleAudienceMap: Record<string, string> = {
      teacher: 'Teachers',
      student: 'Students',
      parent: 'Parents',
    };

    const filtered = allPublished.filter((a) => {
      const aud = String(a.audience || 'Everyone');
      if (aud === 'Everyone') return true;
      if (aud === roleAudienceMap[user.role]) return true;
      if (aud === 'Class' && a.class_id && allowedClassIds.has(String(a.class_id))) return true;
      return false;
    });

    res.json({announcements: filtered});
  });

  app.post('/api/announcements', requireAuth, requireRole('admin'), requireModule('announcements'), (req, res) => {
    const {title, message, category, audience, classId, sectionId, isPublic, status, publishDate, expiryDate} = req.body || {};
    if (!title || !message) {
      res.status(400).json({error: 'Announcement title and message are required.'});
      return;
    }
    const id = uid('ann');
    const now = nowIso();
    db.prepare(
      `INSERT INTO announcements
       (id, title, message, category, audience, class_id, section_id, is_public, status, publish_date, expiry_date, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(title).trim(),
      String(message).trim(),
      String(category || 'General'),
      String(audience || 'Everyone'),
      String(classId || ''),
      String(sectionId || ''),
      isPublic ? 1 : 0,
      String(status || 'Published'),
      String(publishDate || now.slice(0, 10)),
      String(expiryDate || ''),
      req.user!.fullName,
      now,
      now
    );

    if ((status || 'Published') === 'Published') {
      pushNotification({
        recipientRole: audience === 'Teachers' ? 'teacher' : audience === 'Students' ? 'student' : audience === 'Parents' ? 'parent' : 'all',
        title: `Announcement: ${String(title).trim()}`,
        message: String(message).trim().slice(0, 140),
        linkModule: 'announcements',
      });
    }

    logAudit({
      action: 'ANNOUNCEMENT_CREATED',
      module: 'announcements',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: id,
      details: {title, audience, isPublic: Boolean(isPublic)},
    });
    res.status(201).json({id});
  });

  app.patch('/api/announcements/:id', requireAuth, requireRole('admin'), requireModule('announcements'), (req, res) => {
    const b = req.body || {};
    db.prepare(
      `UPDATE announcements SET
        title = COALESCE(?, title),
        message = COALESCE(?, message),
        category = COALESCE(?, category),
        audience = COALESCE(?, audience),
        class_id = COALESCE(?, class_id),
        is_public = COALESCE(?, is_public),
        status = COALESCE(?, status),
        expiry_date = COALESCE(?, expiry_date),
        updated_at = ?
       WHERE id = ?`
    ).run(
      b.title ?? null,
      b.message ?? null,
      b.category ?? null,
      b.audience ?? null,
      b.classId ?? null,
      typeof b.isPublic === 'boolean' ? (b.isPublic ? 1 : 0) : null,
      b.status ?? null,
      b.expiryDate ?? null,
      nowIso(),
      req.params.id
    );
    res.json({ok: true});
  });

  // 8. Learning Materials Upload & Scoped Download
  app.get('/api/materials', requireAuth, requireModule('learning_materials'), (req, res) => {
    const user = req.user!;
    let sql = `
      SELECT lm.*, c.name as class_name, COALESCE(sec.name, 'All Sections') as section_name, sub.name as subject_name
      FROM learning_materials lm
      JOIN classes c ON c.id = lm.class_id
      LEFT JOIN sections sec ON sec.id = lm.section_id
      JOIN subjects sub ON sub.id = lm.subject_id
    `;
    const params: unknown[] = [];

    if (user.role === 'teacher') {
      sql += ` WHERE lm.uploaded_by = ? OR EXISTS (
        SELECT 1 FROM teacher_assignments ta
        WHERE ta.teacher_id = ? AND ta.class_id = lm.class_id AND ta.subject_id = lm.subject_id AND ta.status = 'active'
      )`;
      params.push(user.id, user.linkedEntityId || '');
    } else if (user.role === 'student') {
      const stu = db.prepare('SELECT class_id, section_id FROM students WHERE id = ?').get(user.linkedEntityId || '') as
        | {class_id: string; section_id: string}
        | undefined;
      if (!stu) {
        res.json({materials: []});
        return;
      }
      sql += " WHERE lm.status = 'Published' AND lm.class_id = ? AND (lm.section_id = '' OR lm.section_id = ?)";
      params.push(stu.class_id, stu.section_id);
    } else if (user.role === 'parent') {
      const studentId = String(req.query.studentId || '');
      if (!studentId || !canAccessStudent(user, studentId)) {
        res.json({materials: []});
        return;
      }
      const stu = db.prepare('SELECT class_id, section_id FROM students WHERE id = ?').get(studentId) as
        | {class_id: string; section_id: string}
        | undefined;
      if (!stu) {
        res.json({materials: []});
        return;
      }
      sql += " WHERE lm.status = 'Published' AND lm.class_id = ? AND (lm.section_id = '' OR lm.section_id = ?)";
      params.push(stu.class_id, stu.section_id);
    }

    sql += ' ORDER BY lm.publish_date DESC, lm.created_at DESC';
    const materials = db.prepare(sql).all(...params);
    res.json({materials});
  });

  app.post(
    '/api/materials',
    requireAuth,
    requireRole('admin', 'teacher'),
    requireModule('learning_materials'),
    materialUpload.single('file'),
    (req, res) => {
      const b = req.body || {};
      if (!b.title || !b.classId || !b.subjectId || !req.file) {
        res.status(400).json({error: 'Title, class, subject, and a valid file (PDF, DOC, TXT, or Image up to 10MB) are required.'});
        return;
      }
      if (req.user!.role === 'teacher') {
        if (!isTeacherAssignedToBatch(req.user!.linkedEntityId || '', b.classId, b.sectionId || undefined, b.subjectId)) {
          res.status(403).json({error: 'Teachers can only upload learning materials for their assigned classes and subjects.'});
          return;
        }
      }

      const id = uid('mat');
      const now = nowIso();
      db.prepare(
        `INSERT INTO learning_materials
         (id, title, description, material_type, class_id, section_id, subject_id, file_url, file_name, file_size, mime_type, publish_date, status, uploaded_by, uploaded_by_name, uploaded_by_role, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(b.title).trim(),
        String(b.description || '').trim(),
        String(b.materialType || 'Notes'),
        b.classId,
        String(b.sectionId || ''),
        b.subjectId,
        `/uploads/${req.file.filename}`,
        req.file.originalname,
        req.file.size,
        req.file.mimetype,
        String(b.publishDate || now.slice(0, 10)),
        b.status === 'Draft' ? 'Draft' : 'Published',
        req.user!.id,
        req.user!.fullName,
        req.user!.role,
        now
      );

      logAudit({
        action: 'LEARNING_MATERIAL_UPLOADED',
        module: 'learning_materials',
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        targetId: id,
        details: {title: b.title, fileName: req.file.originalname},
      });
      res.status(201).json({id});
    }
  );

  app.patch('/api/materials/:id', requireAuth, requireRole('admin', 'teacher'), requireModule('learning_materials'), (req, res) => {
    const mat = db.prepare('SELECT * FROM learning_materials WHERE id = ?').get(req.params.id) as Record<string, string> | undefined;
    if (!mat) {
      res.status(404).json({error: 'Material not found.'});
      return;
    }
    if (req.user!.role === 'teacher' && mat.uploaded_by !== req.user!.id) {
      res.status(403).json({error: 'Teachers can only modify their own uploads.'});
      return;
    }
    const {title, description, materialType, status} = req.body || {};
    db.prepare(
      'UPDATE learning_materials SET title = COALESCE(?, title), description = COALESCE(?, description), material_type = COALESCE(?, material_type), status = COALESCE(?, status) WHERE id = ?'
    ).run(title ?? null, description ?? null, materialType ?? null, status ?? null, req.params.id);
    logAudit({
      action: 'LEARNING_MATERIAL_UPDATED',
      module: 'learning_materials',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      targetId: req.params.id,
      details: {title: title || mat.title},
    });
    res.json({ok: true});
  });

  app.delete('/api/materials/:id', requireAuth, requireRole('admin', 'teacher'), requireModule('learning_materials'), (req, res) => {
    const mat = db.prepare('SELECT * FROM learning_materials WHERE id = ?').get(req.params.id) as Record<string, string> | undefined;
    if (!mat) {
      res.status(404).json({error: 'Material not found.'});
      return;
    }
    if (req.user!.role === 'teacher' && (mat.uploaded_by !== req.user!.id || mat.status === 'Published')) {
      res.status(403).json({error: 'Teachers can only remove their own unpublished drafts.'});
      return;
    }
    if (mat.file_url && mat.file_url.startsWith('/uploads/')) {
      const safeName = path.basename(mat.file_url);
      const resolved = path.resolve(UPLOADS_DIR, safeName);
      if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
        try {
          fs.unlinkSync(resolved);
        } catch {
          // ignore
        }
      }
    }
    db.prepare('DELETE FROM learning_materials WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'LEARNING_MATERIAL_DELETED',
      module: 'learning_materials',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      targetId: req.params.id,
      details: {title: mat.title, fileName: mat.file_name},
    });
    res.json({ok: true});
  });

  // 9. Birthday Management & Templates
  app.get('/api/birthdays', requireAuth, requireModule('birthday_management'), (req, res) => {
    const today = nowIso().slice(0, 10);
    const todayMmDd = today.slice(5, 10);
    const todayMonth = today.slice(5, 7);
    const templates = db.prepare('SELECT * FROM birthday_templates ORDER BY is_default DESC, created_at DESC').all();

    if (req.user!.role === 'admin') {
      const students = db
        .prepare(
          `SELECT s.id, s.full_name, s.dob, s.photo_url, s.roll_number, c.name as class_name, sec.name as section_name
           FROM students s
           LEFT JOIN classes c ON s.class_id = c.id
           LEFT JOIN sections sec ON s.section_id = sec.id
           WHERE s.status = 'active'
           ORDER BY substr(s.dob, 6, 5)`
        )
        .all() as Array<Record<string, string>>;
      const todayList = students.filter((s) => s.dob && s.dob.slice(5, 10) === todayMmDd);
      const monthList = students.filter((s) => s.dob && s.dob.slice(5, 7) === todayMonth);
      res.json({today: todayList, thisMonth: monthList, allStudents: students, templates});
      return;
    }

    if (req.user!.role === 'student') {
      const stu = db
        .prepare(
          `SELECT s.id, s.full_name, s.dob, s.photo_url, s.roll_number, c.name as class_name, sec.name as section_name
           FROM students s
           LEFT JOIN classes c ON s.class_id = c.id
           LEFT JOIN sections sec ON s.section_id = sec.id
           WHERE s.id = ?`
        )
        .get(req.user!.linkedEntityId || '') as Record<string, string> | undefined;
      const isToday = Boolean(stu && stu.dob && stu.dob.slice(5, 10) === todayMmDd);
      res.json({today: isToday && stu ? [stu] : [], templates});
      return;
    }

    if (req.user!.role === 'parent') {
      const kids = db
        .prepare(
          `SELECT s.id, s.full_name, s.dob, s.photo_url, s.roll_number, c.name as class_name, sec.name as section_name
           FROM parent_student_links psl
           JOIN students s ON s.id = psl.student_id
           LEFT JOIN classes c ON s.class_id = c.id
           LEFT JOIN sections sec ON s.section_id = sec.id
           WHERE psl.parent_id = ? AND psl.verification_status = 'approved' AND psl.active_status = 1`
        )
        .all(req.user!.linkedEntityId || '') as Array<Record<string, string>>;
      res.json({today: kids.filter((k) => k.dob && k.dob.slice(5, 10) === todayMmDd), templates});
      return;
    }

    res.json({today: [], templates});
  });

  app.post('/api/birthdays/templates', requireAuth, requireRole('admin'), imageUpload.single('background'), (req, res) => {
    const {name, accentColor, greetingText} = req.body || {};
    if (!name || !greetingText) {
      res.status(400).json({error: 'Template name and greeting text are required.'});
      return;
    }
    const id = uid('btpl');
    const bgUrl = req.file ? `/uploads/${req.file.filename}` : '';
    db.prepare(
      `INSERT INTO birthday_templates (id, name, accent_color, greeting_text, background_url, is_default, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(id, String(name).trim(), String(accentColor || '#39C95A'), String(greetingText).trim(), bgUrl, req.user!.fullName, nowIso());
    res.status(201).json({id});
  });

  // 10. Certificate Management
  app.get('/api/certificates', requireAuth, requireModule('certificates'), (req, res) => {
    const user = req.user!;
    let sql = `
      SELECT cert.*, s.full_name as student_name, s.roll_number, s.student_code, c.name as class_name, sec.name as section_name
      FROM certificates cert
      JOIN students s ON s.id = cert.student_id
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
    `;
    const params: unknown[] = [];
    if (user.role === 'student') {
      sql += ' WHERE cert.student_id = ?';
      params.push(user.linkedEntityId || '');
    } else if (user.role === 'parent') {
      sql += ` WHERE EXISTS (
        SELECT 1 FROM parent_student_links psl
        WHERE psl.parent_id = ? AND psl.student_id = cert.student_id AND psl.verification_status = 'approved' AND psl.active_status = 1
      )`;
      params.push(user.linkedEntityId || '');
    } else if (user.role !== 'admin') {
      res.status(403).json({error: 'Access denied.'});
      return;
    }
    sql += ' ORDER BY cert.created_at DESC';
    res.json({certificates: db.prepare(sql).all(...params)});
  });

  app.post('/api/certificates', requireAuth, requireRole('admin'), requireModule('certificates'), (req, res) => {
    const {studentId, templateType, title, description, issueDate} = req.body || {};
    if (!studentId || !title || !description) {
      res.status(400).json({error: 'Student, certificate title, and citation description are required.'});
      return;
    }
    const inst = db.prepare('SELECT academic_year FROM institution_settings WHERE id = 1').get() as {academic_year: string};
    const id = uid('crt');
    const certCode = `GTC-CERT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = nowIso();
    db.prepare(
      `INSERT INTO certificates (id, cert_code, student_id, template_type, title, description, issue_date, academic_year, issued_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      certCode,
      studentId,
      String(templateType || 'Academic Excellence'),
      String(title).trim(),
      String(description).trim(),
      String(issueDate || now.slice(0, 10)),
      inst.academic_year,
      req.user!.fullName,
      now
    );

    const stu = db.prepare('SELECT user_id FROM students WHERE id = ?').get(studentId) as {user_id: string} | undefined;
    if (stu?.user_id) {
      pushNotification({
        recipientRole: 'student',
        recipientUserId: stu.user_id,
        title: 'New Certificate Issued',
        message: `You have been awarded "${String(title).trim()}" (${certCode}).`,
        linkModule: 'certificates',
      });
    }

    logAudit({
      action: 'CERTIFICATE_ISSUED',
      module: 'certificates',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: id,
      details: {certCode, studentId, title},
    });
    res.status(201).json({id, certCode});
  });
}
