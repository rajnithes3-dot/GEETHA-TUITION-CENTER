import express from 'express';
import fs from 'fs';
import path from 'path';
import {requireAuth, requireModule, requireRole} from './auth.ts';
import {db, logAudit, nowIso, uid, UPLOADS_DIR} from './db.ts';

function safeUnlinkUpload(urlPath?: string | null): void {
  if (!urlPath || typeof urlPath !== 'string' || !urlPath.startsWith('/uploads/')) return;
  const safeName = path.basename(urlPath);
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // ignore filesystem race
    }
  }
}

function calcToDate(fromDate: string, numDays: number): string {
  const [y, m, d] = fromDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + Math.max(1, numDays) - 1);
  return dt.toISOString().slice(0, 10);
}

/**
 * Global Admin-Only Edit & Delete Controls across all GTC modules.
 * Every route strictly verifies Admin role, handles linked records safely,
 * removes orphaned uploaded files inside UPLOADS_DIR, and writes immutable audit logs.
 */
export function registerAdminCrudRoutes(app: express.Express): void {
  // 1. Admissions & Enquiries Delete
  app.delete('/api/admissions/:id', requireAuth, requireRole('admin'), (req, res) => {
    const row = db.prepare('SELECT * FROM admission_applications WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!row) {
      res.status(404).json({error: 'Admission application not found.'});
      return;
    }
    safeUnlinkUpload(row.photo_url);
    db.prepare('DELETE FROM admission_applications WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'ADMISSION_DELETED',
      module: 'admissions',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {applicationCode: row.application_code, studentName: row.student_name},
    });
    res.json({ok: true});
  });

  app.delete('/api/enquiries/:id', requireAuth, requireRole('admin'), (req, res) => {
    const row = db.prepare('SELECT * FROM admission_enquiries WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!row) {
      res.status(404).json({error: 'Enquiry not found.'});
      return;
    }
    db.prepare('DELETE FROM admission_enquiries WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'ENQUIRY_DELETED',
      module: 'admissions',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {name: row.name, mobile: row.mobile},
    });
    res.json({ok: true});
  });

  // 2. Classes, Sections & Subjects Edit / Delete (protects active student records)
  app.delete('/api/classes/:id', requireAuth, requireRole('admin'), (req, res) => {
    const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!cls) {
      res.status(404).json({error: 'Class not found.'});
      return;
    }
    const activeStudents = (
      db.prepare("SELECT COUNT(*) as c FROM students WHERE class_id = ? AND status = 'active'").get(req.params.id) as {
        c: number;
      }
    ).c;
    if (activeStudents > 0) {
      res.status(409).json({
        error: `Cannot delete "${cls.name}" while ${activeStudents} active student(s) are enrolled. Reassign or archive students first.`,
      });
      return;
    }
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM sections WHERE class_id = ?').run(req.params.id);
      db.prepare('DELETE FROM subjects WHERE class_id = ?').run(req.params.id);
      db.prepare('DELETE FROM teacher_assignments WHERE class_id = ?').run(req.params.id);
      db.prepare('DELETE FROM classes WHERE id = ?').run(req.params.id);
    });
    tx();
    logAudit({
      action: 'CLASS_DELETED',
      module: 'class_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {name: cls.name},
    });
    res.json({ok: true});
  });

  app.patch('/api/sections/:id', requireAuth, requireRole('admin'), (req, res) => {
    const {name, status} = req.body || {};
    const existing = db.prepare('SELECT * FROM sections WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Section not found.'});
      return;
    }
    db.prepare('UPDATE sections SET name = COALESCE(?, name), status = COALESCE(?, status) WHERE id = ?').run(
      name ? String(name).trim() : null,
      status ?? null,
      req.params.id
    );
    logAudit({
      action: 'SECTION_UPDATED',
      module: 'class_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {name: name || existing.name},
    });
    res.json({ok: true});
  });

  app.delete('/api/sections/:id', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM sections WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Section not found.'});
      return;
    }
    const activeStudents = (
      db
        .prepare("SELECT COUNT(*) as c FROM students WHERE section_id = ? AND status = 'active'")
        .get(req.params.id) as {c: number}
    ).c;
    if (activeStudents > 0) {
      res.status(409).json({
        error: `Cannot delete Section "${existing.name}" while ${activeStudents} active student(s) are assigned.`,
      });
      return;
    }
    db.prepare('DELETE FROM teacher_assignments WHERE section_id = ?').run(req.params.id);
    db.prepare('DELETE FROM sections WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'SECTION_DELETED',
      module: 'class_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {name: existing.name},
    });
    res.json({ok: true});
  });

  app.patch('/api/subjects/:id', requireAuth, requireRole('admin'), (req, res) => {
    const {name, code, status} = req.body || {};
    const existing = db.prepare('SELECT * FROM subjects WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Subject not found.'});
      return;
    }
    db.prepare(
      'UPDATE subjects SET name = COALESCE(?, name), code = COALESCE(?, code), status = COALESCE(?, status) WHERE id = ?'
    ).run(
      name ? String(name).trim() : null,
      code !== undefined ? String(code).trim() : null,
      status ?? null,
      req.params.id
    );
    logAudit({
      action: 'SUBJECT_UPDATED',
      module: 'class_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {name: name || existing.name},
    });
    res.json({ok: true});
  });

  app.delete('/api/subjects/:id', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM subjects WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Subject not found.'});
      return;
    }
    const examCount = (
      db.prepare('SELECT COUNT(*) as c FROM examinations WHERE subject_id = ?').get(req.params.id) as {c: number}
    ).c;
    if (examCount > 0) {
      res.status(409).json({
        error: `Cannot delete "${existing.name}" because ${examCount} examination record(s) reference it. Delete or archive those exams first.`,
      });
      return;
    }
    db.prepare('DELETE FROM teacher_assignments WHERE subject_id = ?').run(req.params.id);
    db.prepare('DELETE FROM subjects WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'SUBJECT_DELETED',
      module: 'class_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {name: existing.name},
    });
    res.json({ok: true});
  });

  // 3. Student Deliberate Permanent Delete (Safe: preserves audit log, cleans photo & user login)
  app.delete('/api/students/:id', requireAuth, requireRole('admin'), (req, res) => {
    const stu = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!stu) {
      res.status(404).json({error: 'Student not found.'});
      return;
    }
    const force = req.query.force === 'true';
    if (stu.status === 'active' && !force) {
      res.status(409).json({
        error: 'Archive the student first or confirm deliberate permanent deletion.',
      });
      return;
    }
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM parent_student_links WHERE student_id = ?').run(req.params.id);
      db.prepare('DELETE FROM attendance WHERE student_id = ?').run(req.params.id);
      db.prepare('DELETE FROM marks WHERE student_id = ?').run(req.params.id);
      db.prepare('DELETE FROM progress_cards WHERE student_id = ?').run(req.params.id);
      db.prepare('DELETE FROM leave_requests WHERE student_id = ?').run(req.params.id);
      db.prepare('DELETE FROM certificates WHERE student_id = ?').run(req.params.id);
      db.prepare('DELETE FROM students WHERE id = ?').run(req.params.id);
      if (stu.user_id) {
        db.prepare('DELETE FROM users WHERE id = ?').run(stu.user_id);
      }
    });
    tx();
    safeUnlinkUpload(stu.photo_url);
    logAudit({
      action: 'STUDENT_PERMANENTLY_DELETED',
      module: 'student_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {studentCode: stu.student_code, rollNumber: stu.roll_number, fullName: stu.full_name},
    });
    res.json({ok: true});
  });

  // 4. Teacher Safe Delete (Preserves student marks & attendance history!)
  app.delete('/api/teachers/:id', requireAuth, requireRole('admin'), (req, res) => {
    const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!teacher) {
      res.status(404).json({error: 'Teacher not found.'});
      return;
    }
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM teacher_assignments WHERE teacher_id = ?').run(req.params.id);
      db.prepare('UPDATE examinations SET assigned_teacher_id = NULL WHERE assigned_teacher_id = ?').run(req.params.id);
      db.prepare('DELETE FROM leave_requests WHERE teacher_id = ?').run(req.params.id);
      db.prepare('DELETE FROM teachers WHERE id = ?').run(req.params.id);
      if (teacher.user_id) {
        db.prepare('DELETE FROM users WHERE id = ?').run(teacher.user_id);
      }
    });
    tx();
    safeUnlinkUpload(teacher.photo_url);
    logAudit({
      action: 'TEACHER_DELETED',
      module: 'teacher_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {staffCode: teacher.staff_code, fullName: teacher.full_name},
    });
    res.json({ok: true});
  });

  // 5. Staff Allocation Delete
  app.delete('/api/allocations/:id', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM teacher_assignments WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Staff allocation not found.'});
      return;
    }
    const now = nowIso();
    db.prepare(
      'INSERT INTO allocation_history (id, allocation_id, action, details_json, performed_by, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(uid('alh'), req.params.id, 'DELETED', JSON.stringify(existing), req.user!.fullName, now);
    db.prepare('DELETE FROM teacher_assignments WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'STAFF_ALLOCATION_DELETED',
      module: 'staff_allocation',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {teacherId: existing.teacher_id, classId: existing.class_id, subjectId: existing.subject_id},
    });
    res.json({ok: true});
  });

  // 6. Parent Edit & Safe Delete (Never deletes linked students' academic history!)
  app.patch('/api/parents/:id', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM parents WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Parent not found.'});
      return;
    }
    const {fullName, mobileNumber, email, address, status} = req.body || {};
    const now = nowIso();
    db.prepare(
      `UPDATE parents SET
        full_name = COALESCE(?, full_name),
        mobile_number = COALESCE(?, mobile_number),
        email = COALESCE(?, email),
        address = COALESCE(?, address),
        status = COALESCE(?, status),
        updated_at = ?
       WHERE id = ?`
    ).run(
      fullName ? String(fullName).trim() : null,
      mobileNumber ? String(mobileNumber).trim() : null,
      email !== undefined ? String(email).trim() : null,
      address !== undefined ? String(address).trim() : null,
      status ?? null,
      now,
      req.params.id
    );
    if (existing.user_id && (fullName || status)) {
      db.prepare(
        'UPDATE users SET full_name = COALESCE(?, full_name), status = COALESCE(?, status), updated_at = ? WHERE id = ?'
      ).run(fullName ? String(fullName).trim() : null, status ?? null, now, existing.user_id);
    }
    logAudit({
      action: 'PARENT_UPDATED',
      module: 'parent_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {fullName: fullName || existing.full_name},
    });
    res.json({ok: true});
  });

  app.delete('/api/parents/:id', requireAuth, requireRole('admin'), (req, res) => {
    const parent = db.prepare('SELECT * FROM parents WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!parent) {
      res.status(404).json({error: 'Parent not found.'});
      return;
    }
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM parent_student_links WHERE parent_id = ?').run(req.params.id);
      db.prepare('DELETE FROM parents WHERE id = ?').run(req.params.id);
      if (parent.user_id) {
        db.prepare('DELETE FROM users WHERE id = ?').run(parent.user_id);
      }
    });
    tx();
    logAudit({
      action: 'PARENT_DELETED',
      module: 'parent_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {parentCode: parent.parent_code, fullName: parent.full_name},
    });
    res.json({ok: true});
  });

  // 7. User Account Safe Delete (Protects own account, last active admin, and student history)
  app.delete('/api/users/:id', requireAuth, requireRole('admin'), (req, res) => {
    if (req.params.id === req.user!.id) {
      res.status(400).json({error: 'You cannot delete your own active Administrator account.'});
      return;
    }
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!target) {
      res.status(404).json({error: 'User account not found.'});
      return;
    }
    if (target.role === 'admin') {
      const activeAdmins = (
        db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND status = 'active'").get() as {c: number}
      ).c;
      if (activeAdmins <= 1) {
        res.status(400).json({error: 'Cannot delete the last active Administrator account.'});
        return;
      }
    }
    const tx = db.transaction(() => {
      // Unlink login reference cleanly without wiping academic history
      db.prepare('UPDATE students SET user_id = NULL WHERE user_id = ?').run(req.params.id);
      db.prepare('UPDATE teachers SET user_id = NULL WHERE user_id = ?').run(req.params.id);
      db.prepare('UPDATE parents SET user_id = NULL WHERE user_id = ?').run(req.params.id);
      db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
    });
    tx();
    logAudit({
      action: 'USER_ACCOUNT_DELETED',
      module: 'user_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {username: target.username, role: target.role, fullName: target.full_name},
    });
    res.json({ok: true});
  });

  // 8. Attendance Day Clear/Delete (Admin-only deliberate removal of a batch+date register)
  app.delete('/api/attendance/day', requireAuth, requireRole('admin'), requireModule('attendance'), (req, res) => {
    const classId = String(req.query.classId || '');
    const sectionId = String(req.query.sectionId || '');
    const date = String(req.query.date || '');
    if (!classId || !sectionId || !date) {
      res.status(400).json({error: 'Class, section, and date are required.'});
      return;
    }
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM attendance WHERE class_id = ? AND section_id = ? AND date = ?').run(
        classId,
        sectionId,
        date
      );
      db.prepare('DELETE FROM attendance_locks WHERE class_id = ? AND section_id = ? AND date = ?').run(
        classId,
        sectionId,
        date
      );
    });
    tx();
    logAudit({
      action: 'ATTENDANCE_REGISTER_DELETED',
      module: 'attendance',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      details: {classId, sectionId, date},
    });
    res.json({ok: true});
  });

  // 9. Examination Edit & Delete
  app.patch('/api/examinations/:id', requireAuth, requireRole('admin'), requireModule('examinations'), (req, res) => {
    const existing = db.prepare('SELECT * FROM examinations WHERE id = ?').get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Examination not found.'});
      return;
    }
    const {examName, examDate, assignedTeacherId, questions, maxMarks} = req.body || {};
    const parsedQuestions = Array.isArray(questions) ? questions : null;
    const computedMax =
      parsedQuestions && parsedQuestions.length > 0
        ? Number(maxMarks) ||
          parsedQuestions.reduce((acc: number, q: {maxMarks: number; eitherOrGroup?: string; isAlt?: boolean}) => {
            if (q.eitherOrGroup && q.isAlt) return acc;
            return acc + Number(q.maxMarks || 0);
          }, 0)
        : null;

    db.prepare(
      `UPDATE examinations SET
        exam_name = COALESCE(?, exam_name),
        exam_date = COALESCE(?, exam_date),
        assigned_teacher_id = COALESCE(?, assigned_teacher_id),
        question_config_json = COALESCE(?, question_config_json),
        total_questions = COALESCE(?, total_questions),
        max_marks = COALESCE(?, max_marks),
        updated_at = ?
       WHERE id = ?`
    ).run(
      examName ? String(examName).trim() : null,
      examDate ? String(examDate) : null,
      assignedTeacherId ?? null,
      parsedQuestions ? JSON.stringify(parsedQuestions) : null,
      parsedQuestions ? parsedQuestions.length : null,
      computedMax,
      nowIso(),
      req.params.id
    );
    logAudit({
      action: 'EXAMINATION_UPDATED',
      module: 'examinations',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {examName: examName || existing.exam_name},
    });
    res.json({ok: true});
  });

  app.delete('/api/examinations/:id', requireAuth, requireRole('admin'), requireModule('examinations'), (req, res) => {
    const existing = db.prepare('SELECT * FROM examinations WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Examination not found.'});
      return;
    }
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM marks WHERE exam_id = ?').run(req.params.id);
      db.prepare('DELETE FROM examinations WHERE id = ?').run(req.params.id);
    });
    tx();
    logAudit({
      action: 'EXAMINATION_DELETED',
      module: 'examinations',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {examName: existing.exam_name},
    });
    res.json({ok: true});
  });

  // 10. Leave Request Edit & Delete
  app.patch('/api/leaves/:id', requireAuth, requireRole('admin'), requireModule('leave_management'), (req, res) => {
    const existing = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Leave request not found.'});
      return;
    }
    const {fromDate, numDays, reason, adminRemarks} = req.body || {};
    const nextFrom = fromDate ? String(fromDate) : String(existing.from_date);
    const nextDays = numDays ? Math.max(1, Number(numDays)) : Number(existing.num_days || 1);
    const nextTo = calcToDate(nextFrom, nextDays);

    db.prepare(
      `UPDATE leave_requests SET
        from_date = ?,
        num_days = ?,
        to_date = ?,
        reason = COALESCE(?, reason),
        admin_remarks = COALESCE(?, admin_remarks)
       WHERE id = ?`
    ).run(
      nextFrom,
      nextDays,
      nextTo,
      reason !== undefined ? String(reason).trim() : null,
      adminRemarks !== undefined ? String(adminRemarks).trim() : null,
      req.params.id
    );
    logAudit({
      action: 'LEAVE_REQUEST_EDITED',
      module: 'leave_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {leaveCode: existing.leave_code, fromDate: nextFrom, numDays: nextDays},
    });
    res.json({ok: true});
  });

  app.delete('/api/leaves/:id', requireAuth, requireRole('admin'), requireModule('leave_management'), (req, res) => {
    const existing = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Leave request not found.'});
      return;
    }
    db.prepare('DELETE FROM leave_requests WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'LEAVE_REQUEST_DELETED',
      module: 'leave_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {leaveCode: existing.leave_code},
    });
    res.json({ok: true});
  });

  // 11. Announcements Delete
  app.delete('/api/announcements/:id', requireAuth, requireRole('admin'), requireModule('announcements'), (req, res) => {
    const existing = db.prepare('SELECT * FROM announcements WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Announcement not found.'});
      return;
    }
    db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'ANNOUNCEMENT_DELETED',
      module: 'announcements',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {title: existing.title},
    });
    res.json({ok: true});
  });

  // 12. Birthday Template Edit & Delete
  app.patch('/api/birthdays/templates/:id', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM birthday_templates WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Birthday template not found.'});
      return;
    }
    const {name, accentColor, greetingText} = req.body || {};
    db.prepare(
      `UPDATE birthday_templates SET
        name = COALESCE(?, name),
        accent_color = COALESCE(?, accent_color),
        greeting_text = COALESCE(?, greeting_text)
       WHERE id = ?`
    ).run(
      name ? String(name).trim() : null,
      accentColor ? String(accentColor).trim() : null,
      greetingText ? String(greetingText).trim() : null,
      req.params.id
    );
    logAudit({
      action: 'BIRTHDAY_TEMPLATE_UPDATED',
      module: 'birthday_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {name: name || existing.name},
    });
    res.json({ok: true});
  });

  app.delete('/api/birthdays/templates/:id', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM birthday_templates WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Birthday template not found.'});
      return;
    }
    safeUnlinkUpload(existing.background_url);
    db.prepare('DELETE FROM birthday_templates WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'BIRTHDAY_TEMPLATE_DELETED',
      module: 'birthday_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {name: existing.name},
    });
    res.json({ok: true});
  });

  // 13. Certificate Edit & Delete
  app.patch('/api/certificates/:id', requireAuth, requireRole('admin'), requireModule('certificates'), (req, res) => {
    const existing = db.prepare('SELECT * FROM certificates WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Certificate not found.'});
      return;
    }
    const {templateType, title, description, issueDate} = req.body || {};
    db.prepare(
      `UPDATE certificates SET
        template_type = COALESCE(?, template_type),
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        issue_date = COALESCE(?, issue_date)
       WHERE id = ?`
    ).run(
      templateType ? String(templateType).trim() : null,
      title ? String(title).trim() : null,
      description ? String(description).trim() : null,
      issueDate ? String(issueDate) : null,
      req.params.id
    );
    logAudit({
      action: 'CERTIFICATE_UPDATED',
      module: 'certificates',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {certCode: existing.cert_code, title: title || existing.title},
    });
    res.json({ok: true});
  });

  app.delete('/api/certificates/:id', requireAuth, requireRole('admin'), requireModule('certificates'), (req, res) => {
    const existing = db.prepare('SELECT * FROM certificates WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Certificate not found.'});
      return;
    }
    db.prepare('DELETE FROM certificates WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'CERTIFICATE_DELETED',
      module: 'certificates',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {certCode: existing.cert_code, title: existing.title},
    });
    res.json({ok: true});
  });
}
