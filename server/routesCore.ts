import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import {
  getAuthUserFromRequest,
  hashPassword,
  requireAuth,
  requireModule,
  requireRole,
  signToken,
  verifyPassword,
  type UserRole,
} from './auth.ts';
import {db, logAudit, nowIso, pushNotification, uid, UPLOADS_DIR} from './db.ts';

const ALLOWED_IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const ALLOWED_DOC_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.doc', '.docx', '.txt']);

export function createUploader(allowDocs: boolean) {
  const allowed = allowDocs ? ALLOWED_DOC_EXT : ALLOWED_IMAGE_EXT;
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        const safeExt = allowed.has(ext) ? ext : '';
        cb(null, `${Date.now()}_${crypto.randomBytes(6).toString('hex')}${safeExt}`);
      },
    }),
    limits: {fileSize: 10 * 1024 * 1024},
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!allowed.has(ext)) {
        cb(new Error(`Unsupported file type: ${ext || 'unknown'}`));
        return;
      }
      cb(null, true);
    },
  });
}

export const imageUpload = createUploader(false);
export const materialUpload = createUploader(true);

export function registerCoreRoutes(app: express.Express): void {
  // 1. REAL Database Connection & Read/Write Health Probe
  app.get('/api/health', (_req, res) => {
    try {
      const start = Date.now();
      const row = db.prepare('SELECT id, name, academic_year, logo_version FROM institution_settings WHERE id = 1').get() as
        | {id: number; name: string; academic_year: string; logo_version: number}
        | undefined;
      const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as {c: number}).c;
      const latencyMs = Date.now() - start;
      if (!row) {
        res.status(503).json({connected: false, error: 'Institution settings row missing'});
        return;
      }
      res.json({
        connected: true,
        engine: 'SQLite WAL Centralized Database',
        latencyMs,
        institution: row.name,
        academicYear: row.academic_year,
        totalUsers: userCount,
        checkedAt: nowIso(),
      });
    } catch (err) {
      res.status(500).json({connected: false, error: err instanceof Error ? err.message : 'Database probe failed'});
    }
  });

  // 2. Public Bootstrap (No login required)
  app.get('/api/bootstrap', (_req, res) => {
    const inst = db.prepare('SELECT * FROM institution_settings WHERE id = 1').get() as Record<string, unknown>;
    const web = db.prepare('SELECT content_json FROM website_content WHERE id = 1').get() as {content_json: string};
    const classes = db.prepare("SELECT * FROM classes WHERE status = 'active' ORDER BY name").all();
    const sections = db.prepare("SELECT * FROM sections WHERE status = 'active' ORDER BY name").all();
    const subjects = db.prepare("SELECT * FROM subjects WHERE status = 'active' ORDER BY name").all();
    const today = nowIso().slice(0, 10);
    const announcements = db
      .prepare(
        `SELECT * FROM announcements
         WHERE status = 'Published' AND is_public = 1
           AND (expiry_date = '' OR expiry_date >= ?)
         ORDER BY publish_date DESC, created_at DESC LIMIT 20`
      )
      .all(today);
    const gallery = db
      .prepare('SELECT * FROM gallery WHERE is_published = 1 AND consent_verified = 1 ORDER BY created_at DESC LIMIT 30')
      .all();
    const modules = db.prepare('SELECT * FROM module_settings ORDER BY name').all() as Array<Record<string, unknown>>;
    const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as {c: number}).c;

    res.json({
      institution: {
        name: inst.name,
        shortName: inst.short_name,
        tagline: inst.tagline,
        academicYear: inst.academic_year,
        logoUrl: inst.logo_url,
        logoVersion: inst.logo_version,
        authorizedSignature: inst.authorized_signature,
        gradingRules: JSON.parse(String(inst.grading_rules_json || '[]')),
        notificationSettings: JSON.parse(String(inst.notification_settings_json || '{}')),
      },
      website: JSON.parse(web.content_json),
      classes,
      sections,
      subjects,
      publicAnnouncements: announcements,
      gallery,
      modules: modules.map((m) => ({
        key: m.module_key,
        name: m.name,
        description: m.description,
        isEnabled: m.is_enabled === 1,
        allowedRoles: JSON.parse(String(m.allowed_roles_json || '[]')),
        permissions: JSON.parse(String(m.permissions_json || '{}')),
        updatedAt: m.updated_at,
      })),
      hasAdmin: adminCount > 0,
      hasEnvAdminPasscode: Boolean(process.env.GTC_ADMIN_PASSCODE && process.env.GTC_ADMIN_PASSCODE.trim().length > 0),
    });
  });

  // 3. First-Run Admin Setup (One-time atomic claim when no Admin exists yet)
  app.post('/api/auth/setup-admin', (req, res) => {
    const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as {c: number}).c;
    if (adminCount > 0) {
      res.status(409).json({error: 'An Admin account is already configured. Please sign in.'});
      return;
    }
    const {username, fullName, email, password, envPasscode} = req.body || {};
    const requiredEnvPasscode = process.env.GTC_ADMIN_PASSCODE?.trim();
    if (requiredEnvPasscode && envPasscode !== requiredEnvPasscode) {
      res.status(403).json({error: 'Invalid server Admin setup passcode.'});
      return;
    }
    if (!username || typeof username !== 'string' || username.trim().length < 3) {
      res.status(400).json({error: 'Admin Login ID must be at least 3 characters.'});
      return;
    }
    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      res.status(400).json({error: 'Admin full name is required.'});
      return;
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      res.status(400).json({error: 'Password must be at least 6 characters.'});
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const {hash, salt} = hashPassword(password);
    const id = uid('usr');
    const now = nowIso();
    try {
      db.prepare(
        `INSERT INTO users (id, username, email, full_name, role, password_hash, password_salt, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', ?, ?, 'active', ?, ?)`
      ).run(id, cleanUsername, (email || '').trim(), fullName.trim(), hash, salt, now, now);

      logAudit({
        action: 'ADMIN_INITIAL_SETUP',
        module: 'authentication',
        actorId: id,
        actorName: fullName.trim(),
        actorRole: 'admin',
        targetId: id,
        details: {username: cleanUsername},
      });

      const {token, expiresAt} = signToken(id, 'admin');
      res.status(201).json({
        token,
        expiresAt,
        user: {
          id,
          username: cleanUsername,
          email: (email || '').trim(),
          fullName: fullName.trim(),
          role: 'admin',
          status: 'active',
          linkedEntityId: null,
        },
      });
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Unable to create Admin account.'});
    }
  });

  // 4. Role-Verified Login
  app.post('/api/auth/login', (req, res) => {
    const {username, password, portalRole} = req.body || {};
    if (!username || !password || !portalRole) {
      res.status(400).json({error: 'Login ID, password, and portal selection are required.'});
      return;
    }
    const cleanUsername = String(username).trim().toLowerCase();
    const row = db
      .prepare("SELECT * FROM users WHERE lower(username) = ? OR (email != '' AND lower(email) = ?)")
      .get(cleanUsername, cleanUsername) as Record<string, string> | undefined;

    if (!row || !verifyPassword(String(password), row.password_hash, row.password_salt)) {
      res.status(401).json({error: 'Invalid Login ID or password.'});
      return;
    }
    if (row.status !== 'active') {
      res.status(403).json({error: 'This account has been deactivated. Contact the GTC Administrator.'});
      return;
    }
    if (row.role !== portalRole) {
      res.status(403).json({
        error: `Account role mismatch. Please use the ${row.role.charAt(0).toUpperCase() + row.role.slice(1)} Login portal.`,
      });
      return;
    }

    const {token, expiresAt} = signToken(row.id, row.role as UserRole);
    logAudit({
      action: 'USER_LOGIN',
      module: 'authentication',
      actorId: row.id,
      actorName: row.full_name,
      actorRole: row.role,
    });

    res.json({
      token,
      expiresAt,
      user: {
        id: row.id,
        username: row.username,
        email: row.email || '',
        fullName: row.full_name,
        role: row.role,
        status: row.status,
        linkedEntityId: row.linked_entity_id || null,
      },
    });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({user: req.user});
  });

  app.post('/api/auth/change-password', requireAuth, (req, res) => {
    const {currentPassword, newPassword} = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      res.status(400).json({error: 'Current password and a new password (min 6 chars) are required.'});
      return;
    }
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as Record<string, string>;
    if (!verifyPassword(String(currentPassword), row.password_hash, row.password_salt)) {
      res.status(400).json({error: 'Current password is incorrect.'});
      return;
    }
    const {hash, salt} = hashPassword(String(newPassword));
    db.prepare('UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?').run(
      hash,
      salt,
      nowIso(),
      req.user!.id
    );
    logAudit({
      action: 'PASSWORD_CHANGED',
      module: 'authentication',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
    });
    res.json({ok: true, message: 'Password updated successfully.'});
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const {username, role} = req.body || {};
    if (!username) {
      res.status(400).json({error: 'Please enter your registered Login ID or Email.'});
      return;
    }
    pushNotification({
      recipientRole: 'admin',
      title: 'Password Reset Request',
      message: `Login ID "${String(username).trim()}" (${String(role || 'portal')}) requested a password reset.`,
      linkModule: 'user_management',
    });
    res.json({
      ok: true,
      message: 'Your password reset request has been sent to the GTC Administrator. They will issue temporary credentials shortly.',
    });
  });

  // 5. Public Online Admission Form & Enquiries (NEVER auto-creates student logins!)
  app.post('/api/public/admissions', imageUpload.single('photo'), (req, res) => {
    const b = req.body || {};
    const requiredFields = ['studentName', 'dob', 'applyingClass', 'parentName', 'parentMobile', 'address', 'learningMode'];
    for (const f of requiredFields) {
      if (!b[f] || String(b[f]).trim() === '') {
        res.status(400).json({error: `Missing required field: ${f}`});
        return;
      }
    }
    if (b.declarationAccepted !== 'true' && b.declarationAccepted !== true) {
      res.status(400).json({error: 'Parent declaration must be accepted before submitting.'});
      return;
    }
    let subjectsArr: string[] = [];
    try {
      subjectsArr = typeof b.subjects === 'string' ? JSON.parse(b.subjects) : Array.isArray(b.subjects) ? b.subjects : [];
    } catch {
      subjectsArr = String(b.subjects || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    if (subjectsArr.length === 0) {
      res.status(400).json({error: 'Please select at least one subject.'});
      return;
    }

    const id = uid('adm');
    const code = `GTC-ADM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : '';
    const now = nowIso();

    db.prepare(
      `INSERT INTO admission_applications
       (id, application_code, student_name, dob, photo_url, previous_school, applying_class, parent_name, parent_mobile, email, address, subjects_json, learning_mode, declaration_accepted, additional_info, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'Pending', ?, ?)`
    ).run(
      id,
      code,
      String(b.studentName).trim(),
      String(b.dob).trim(),
      photoUrl,
      String(b.previousSchool || '').trim(),
      String(b.applyingClass).trim(),
      String(b.parentName).trim(),
      String(b.parentMobile).trim(),
      String(b.email || '').trim(),
      String(b.address).trim(),
      JSON.stringify(subjectsArr),
      String(b.learningMode).trim(),
      String(b.additionalInfo || '').trim(),
      now,
      now
    );

    pushNotification({
      recipientRole: 'admin',
      title: 'New Online Admission Application',
      message: `${String(b.studentName).trim()} applied for ${String(b.applyingClass).trim()} (${code}).`,
      linkModule: 'admissions',
    });

    logAudit({
      action: 'ADMISSION_SUBMITTED',
      module: 'admissions',
      actorId: 'public_visitor',
      actorName: String(b.parentName).trim(),
      actorRole: 'public',
      targetId: id,
      details: {applicationCode: code, applyingClass: b.applyingClass},
    });

    res.status(201).json({
      id,
      applicationCode: code,
      status: 'Pending',
      submittedAt: now,
      message: 'Application submitted successfully. The GTC Admin office will review and contact you shortly.',
    });
  });

  app.post('/api/public/enquiries', (req, res) => {
    const {name, mobile, email, applyingClass, message} = req.body || {};
    if (!name || !mobile || !message) {
      res.status(400).json({error: 'Name, mobile number, and enquiry message are required.'});
      return;
    }
    const id = uid('enq');
    const now = nowIso();
    db.prepare(
      `INSERT INTO admission_enquiries (id, name, mobile, email, applying_class, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'New', ?)`
    ).run(id, String(name).trim(), String(mobile).trim(), String(email || '').trim(), String(applyingClass || '').trim(), String(message).trim(), now);

    pushNotification({
      recipientRole: 'admin',
      title: 'New Public Enquiry',
      message: `${String(name).trim()} (${String(mobile).trim()}) sent an enquiry.`,
      linkModule: 'admissions',
    });

    res.status(201).json({id, status: 'New', message: 'Enquiry received. We will contact you shortly.'});
  });

  // 6. Admin Admissions Management
  app.get('/api/admissions', requireAuth, requireRole('admin'), (_req, res) => {
    const applications = db.prepare('SELECT * FROM admission_applications ORDER BY created_at DESC').all() as Array<Record<string, unknown>>;
    const enquiries = db.prepare('SELECT * FROM admission_enquiries ORDER BY created_at DESC').all();
    res.json({
      applications: applications.map((a) => ({...a, subjects: JSON.parse(String(a.subjects_json || '[]'))})),
      enquiries,
    });
  });

  app.patch('/api/admissions/:id', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM admission_applications WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (!existing) {
      res.status(404).json({error: 'Admission application not found.'});
      return;
    }
    const {status, adminNotes, studentName, applyingClass, parentName, parentMobile, address, learningMode} =
      req.body || {};
    const validStatuses = ['Pending', 'Reviewed', 'Contacted', 'Approved', 'Rejected', 'Enrolled'];
    if (status && !validStatuses.includes(status)) {
      res.status(400).json({error: 'Invalid application status.'});
      return;
    }
    db.prepare(
      `UPDATE admission_applications SET
        status = COALESCE(?, status),
        admin_notes = COALESCE(?, admin_notes),
        student_name = COALESCE(?, student_name),
        applying_class = COALESCE(?, applying_class),
        parent_name = COALESCE(?, parent_name),
        parent_mobile = COALESCE(?, parent_mobile),
        address = COALESCE(?, address),
        learning_mode = COALESCE(?, learning_mode),
        updated_at = ?
       WHERE id = ?`
    ).run(
      status ?? null,
      adminNotes !== undefined ? String(adminNotes) : null,
      studentName ? String(studentName).trim() : null,
      applyingClass ? String(applyingClass).trim() : null,
      parentName ? String(parentName).trim() : null,
      parentMobile ? String(parentMobile).trim() : null,
      address !== undefined ? String(address).trim() : null,
      learningMode ? String(learningMode).trim() : null,
      nowIso(),
      req.params.id
    );
    logAudit({
      action: 'ADMISSION_UPDATED',
      module: 'admissions',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {status: status || existing.status, studentName: studentName || existing.student_name},
    });
    res.json({ok: true});
  });

  app.post('/api/admissions/:id/convert', requireAuth, requireRole('admin'), (req, res) => {
    const appRow = db.prepare('SELECT * FROM admission_applications WHERE id = ?').get(req.params.id) as Record<string, string> | undefined;
    if (!appRow) {
      res.status(404).json({error: 'Admission application not found.'});
      return;
    }
    if (appRow.converted_student_id) {
      res.status(409).json({error: 'This application has already been converted into a student record.'});
      return;
    }
    const {classId, sectionId, rollNumber, studentUsername, studentPassword, parentUsername, parentPassword, existingParentId} = req.body || {};
    if (!classId || !sectionId || !rollNumber || !studentUsername || !studentPassword) {
      res.status(400).json({error: 'Class, section, roll number, and student login credentials are required.'});
      return;
    }

    const inst = db.prepare('SELECT academic_year FROM institution_settings WHERE id = 1').get() as {academic_year: string};
    const now = nowIso();
    const studentId = uid('stu');
    const studentUserId = uid('usr');
    const studentCode = `GTC-STU-${Math.floor(1000 + Math.random() * 9000)}`;
    const stuCred = hashPassword(String(studentPassword));

    try {
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO users (id, username, email, full_name, role, password_hash, password_salt, status, linked_entity_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'student', ?, ?, 'active', ?, ?, ?)`
        ).run(studentUserId, String(studentUsername).trim().toLowerCase(), appRow.email || '', appRow.student_name, stuCred.hash, stuCred.salt, studentId, now, now);

        db.prepare(
          `INSERT INTO students (id, student_code, roll_number, full_name, photo_url, dob, class_id, section_id, academic_year, parent_contact, admission_date, address, previous_school, status, user_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`
        ).run(
          studentId,
          studentCode,
          String(rollNumber).trim(),
          appRow.photo_url || '',
          appRow.dob,
          classId,
          sectionId,
          inst.academic_year,
          appRow.parent_mobile,
          now.slice(0, 10),
          appRow.address,
          appRow.previous_school || '',
          studentUserId,
          now,
          now
        );

        let parentId = existingParentId || '';
        if (!parentId && parentUsername && parentPassword) {
          parentId = uid('par');
          const parentUserId = uid('usr');
          const parentCode = `GTC-PAR-${Math.floor(1000 + Math.random() * 9000)}`;
          const parCred = hashPassword(String(parentPassword));

          db.prepare(
            `INSERT INTO users (id, username, email, full_name, role, password_hash, password_salt, status, linked_entity_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'parent', ?, ?, 'active', ?, ?, ?)`
          ).run(parentUserId, String(parentUsername).trim().toLowerCase(), appRow.email || '', appRow.parent_name, parCred.hash, parCred.salt, parentId, now, now);

          db.prepare(
            `INSERT INTO parents (id, parent_code, full_name, mobile_number, email, address, status, user_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`
          ).run(parentId, parentCode, appRow.parent_name, appRow.parent_mobile, appRow.email || '', appRow.address, parentUserId, now, now);
        }

        if (parentId) {
          db.prepare(
            `INSERT INTO parent_student_links (id, parent_id, student_id, relationship_type, verification_status, active_status, created_by, created_at)
             VALUES (?, ?, ?, 'Parent', 'approved', 1, ?, ?)`
          ).run(uid('lnk'), parentId, studentId, req.user!.id, now);
        }

        db.prepare("UPDATE admission_applications SET status = 'Enrolled', converted_student_id = ?, updated_at = ? WHERE id = ?").run(
          studentId,
          now,
          appRow.id
        );
      });
      tx();

      logAudit({
        action: 'ADMISSION_CONVERTED_TO_STUDENT',
        module: 'admissions',
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'admin',
        targetId: studentId,
        details: {applicationId: appRow.id, studentCode},
      });

      res.status(201).json({ok: true, studentId, studentCode});
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Conversion failed (check unique Login IDs).'});
    }
  });

  app.patch('/api/enquiries/:id', requireAuth, requireRole('admin'), (req, res) => {
    const {status} = req.body || {};
    db.prepare('UPDATE admission_enquiries SET status = ? WHERE id = ?').run(String(status || 'Contacted'), req.params.id);
    res.json({ok: true});
  });

  // 7. Class, Section & Subject Management
  app.get('/api/classes', requireAuth, requireModule('class_management'), (req, res) => {
    const classes = db.prepare('SELECT * FROM classes ORDER BY name').all();
    const sections = db.prepare('SELECT * FROM sections ORDER BY name').all();
    const subjects = db.prepare('SELECT * FROM subjects ORDER BY name').all();
    res.json({classes, sections, subjects});
  });

  app.post('/api/classes', requireAuth, requireRole('admin'), (req, res) => {
    const {name, academicYear, description} = req.body || {};
    if (!name || String(name).trim() === '') {
      res.status(400).json({error: 'Class name is required.'});
      return;
    }
    const inst = db.prepare('SELECT academic_year FROM institution_settings WHERE id = 1').get() as {academic_year: string};
    const id = uid('cls');
    const now = nowIso();
    db.prepare("INSERT INTO classes (id, name, academic_year, description, status, created_at) VALUES (?, ?, ?, ?, 'active', ?)").run(
      id,
      String(name).trim(),
      String(academicYear || inst.academic_year),
      String(description || '').trim(),
      now
    );
    logAudit({
      action: 'CLASS_CREATED',
      module: 'class_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: id,
      details: {name},
    });
    res.status(201).json({id});
  });

  app.patch('/api/classes/:id', requireAuth, requireRole('admin'), (req, res) => {
    const {name, description, status} = req.body || {};
    db.prepare('UPDATE classes SET name = COALESCE(?, name), description = COALESCE(?, description), status = COALESCE(?, status) WHERE id = ?').run(
      name ?? null,
      description ?? null,
      status ?? null,
      req.params.id
    );
    res.json({ok: true});
  });

  app.post('/api/sections', requireAuth, requireRole('admin'), (req, res) => {
    const {classId, name} = req.body || {};
    if (!classId || !name) {
      res.status(400).json({error: 'Class and section name are required.'});
      return;
    }
    const id = uid('sec');
    db.prepare("INSERT INTO sections (id, class_id, name, status, created_at) VALUES (?, ?, ?, 'active', ?)").run(
      id,
      classId,
      String(name).trim(),
      nowIso()
    );
    res.status(201).json({id});
  });

  app.post('/api/subjects', requireAuth, requireRole('admin'), (req, res) => {
    const {classId, name, code} = req.body || {};
    if (!classId || !name) {
      res.status(400).json({error: 'Class and subject name are required.'});
      return;
    }
    const id = uid('sub');
    db.prepare("INSERT INTO subjects (id, class_id, name, code, status, created_at) VALUES (?, ?, ?, ?, 'active', ?)").run(
      id,
      classId,
      String(name).trim(),
      String(code || '').trim(),
      nowIso()
    );
    res.status(201).json({id});
  });

  // 8. Student Management (Strict RBAC Scoping)
  app.get('/api/students', requireAuth, requireModule('student_management'), (req, res) => {
    const user = req.user!;
    let rows: Array<Record<string, unknown>> = [];
    if (user.role === 'admin') {
      rows = db
        .prepare(
          `SELECT s.*, c.name as class_name, sec.name as section_name, u.username
           FROM students s
           LEFT JOIN classes c ON s.class_id = c.id
           LEFT JOIN sections sec ON s.section_id = sec.id
           LEFT JOIN users u ON s.user_id = u.id
           ORDER BY c.name, sec.name, s.roll_number`
        )
        .all() as Array<Record<string, unknown>>;
    } else if (user.role === 'teacher') {
      rows = db
        .prepare(
          `SELECT DISTINCT s.*, c.name as class_name, sec.name as section_name
           FROM students s
           JOIN teacher_assignments ta ON ta.class_id = s.class_id AND ta.section_id = s.section_id AND ta.status = 'active'
           LEFT JOIN classes c ON s.class_id = c.id
           LEFT JOIN sections sec ON s.section_id = sec.id
           WHERE ta.teacher_id = ? AND s.status = 'active'
           ORDER BY c.name, sec.name, s.roll_number`
        )
        .all(user.linkedEntityId || '') as Array<Record<string, unknown>>;
    } else if (user.role === 'student') {
      rows = db
        .prepare(
          `SELECT s.*, c.name as class_name, sec.name as section_name
           FROM students s
           LEFT JOIN classes c ON s.class_id = c.id
           LEFT JOIN sections sec ON s.section_id = sec.id
           WHERE s.id = ?`
        )
        .all(user.linkedEntityId || '') as Array<Record<string, unknown>>;
    } else if (user.role === 'parent') {
      rows = db
        .prepare(
          `SELECT s.*, c.name as class_name, sec.name as section_name, psl.relationship_type
           FROM parent_student_links psl
           JOIN students s ON s.id = psl.student_id
           LEFT JOIN classes c ON s.class_id = c.id
           LEFT JOIN sections sec ON s.section_id = sec.id
           WHERE psl.parent_id = ? AND psl.verification_status = 'approved' AND psl.active_status = 1`
        )
        .all(user.linkedEntityId || '') as Array<Record<string, unknown>>;
    }
    res.json({
      students: rows.map((r) => ({
        ...r,
        academicHistory: JSON.parse(String(r.academic_history_json || '[]')),
      })),
    });
  });

  app.post('/api/students', requireAuth, requireRole('admin'), imageUpload.single('photo'), (req, res) => {
    const b = req.body || {};
    if (!b.fullName || !b.rollNumber || !b.classId || !b.sectionId || !b.username || !b.password) {
      res.status(400).json({error: 'Full name, roll number, class, section, and login credentials are required.'});
      return;
    }
    const inst = db.prepare('SELECT academic_year FROM institution_settings WHERE id = 1').get() as {academic_year: string};
    const studentId = uid('stu');
    const userId = uid('usr');
    const studentCode = `GTC-STU-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = nowIso();
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : '';
    const {hash, salt} = hashPassword(String(b.password));

    try {
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO users (id, username, email, full_name, role, password_hash, password_salt, status, linked_entity_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'student', ?, ?, 'active', ?, ?, ?)`
        ).run(userId, String(b.username).trim().toLowerCase(), String(b.email || '').trim(), String(b.fullName).trim(), hash, salt, studentId, now, now);

        db.prepare(
          `INSERT INTO students (id, student_code, roll_number, full_name, photo_url, dob, gender, class_id, section_id, academic_year, parent_contact, admission_date, address, previous_school, status, user_id, academic_history_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`
        ).run(
          studentId,
          studentCode,
          String(b.rollNumber).trim(),
          String(b.fullName).trim(),
          photoUrl,
          String(b.dob || '').trim(),
          String(b.gender || '').trim(),
          b.classId,
          b.sectionId,
          String(b.academicYear || inst.academic_year),
          String(b.parentContact || '').trim(),
          String(b.admissionDate || now.slice(0, 10)),
          String(b.address || '').trim(),
          String(b.previousSchool || '').trim(),
          userId,
          JSON.stringify([{date: now.slice(0, 10), note: `Enrolled in Academic Year ${b.academicYear || inst.academic_year}`}]),
          now,
          now
        );

        if (b.parentId) {
          db.prepare(
            `INSERT OR IGNORE INTO parent_student_links (id, parent_id, student_id, relationship_type, verification_status, active_status, created_by, created_at)
             VALUES (?, ?, ?, 'Parent', 'approved', 1, ?, ?)`
          ).run(uid('lnk'), b.parentId, studentId, req.user!.id, now);
        }
      });
      tx();

      logAudit({
        action: 'STUDENT_CREATED',
        module: 'student_management',
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'admin',
        targetId: studentId,
        details: {studentCode, fullName: b.fullName},
      });
      res.status(201).json({id: studentId, studentCode});
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Unable to create student (Login ID may exist).'});
    }
  });

  app.patch('/api/students/:id', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id) as Record<string, string> | undefined;
    if (!existing) {
      res.status(404).json({error: 'Student not found.'});
      return;
    }
    const b = req.body || {};
    const history: Array<{date: string; note: string}> = JSON.parse(existing.academic_history_json || '[]');
    if (b.historyNote) {
      history.push({date: nowIso().slice(0, 10), note: String(b.historyNote)});
    }
    const now = nowIso();
    db.prepare(
      `UPDATE students SET
        full_name = COALESCE(?, full_name),
        roll_number = COALESCE(?, roll_number),
        dob = COALESCE(?, dob),
        gender = COALESCE(?, gender),
        class_id = COALESCE(?, class_id),
        section_id = COALESCE(?, section_id),
        academic_year = COALESCE(?, academic_year),
        parent_contact = COALESCE(?, parent_contact),
        address = COALESCE(?, address),
        status = COALESCE(?, status),
        academic_history_json = ?,
        updated_at = ?
       WHERE id = ?`
    ).run(
      b.fullName ?? null,
      b.rollNumber ?? null,
      b.dob ?? null,
      b.gender ?? null,
      b.classId ?? null,
      b.sectionId ?? null,
      b.academicYear ?? null,
      b.parentContact ?? null,
      b.address ?? null,
      b.status ?? null,
      JSON.stringify(history),
      now,
      req.params.id
    );

    if (b.status && existing.user_id) {
      const userStatus = b.status === 'active' ? 'active' : 'inactive';
      db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').run(userStatus, now, existing.user_id);
    }

    logAudit({
      action: 'STUDENT_UPDATED',
      module: 'student_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {status: b.status || existing.status},
    });
    res.json({ok: true});
  });

  // 9. Teacher Management (Strictly private to Admin + own profile for Teacher)
  app.get('/api/teachers', requireAuth, requireModule('teacher_management'), (req, res) => {
    const user = req.user!;
    if (user.role === 'admin') {
      const teachers = db
        .prepare(
          `SELECT t.*, u.username FROM teachers t
           LEFT JOIN users u ON t.user_id = u.id
           ORDER BY t.full_name`
        )
        .all();
      res.json({teachers});
      return;
    }
    if (user.role === 'teacher') {
      const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(user.linkedEntityId || '');
      res.json({teachers: teacher ? [teacher] : []});
      return;
    }
    res.status(403).json({error: 'Teacher profiles are private.'});
  });

  app.post('/api/teachers', requireAuth, requireRole('admin'), imageUpload.single('photo'), (req, res) => {
    const b = req.body || {};
    if (!b.fullName || !b.username || !b.password) {
      res.status(400).json({error: 'Full name, Login ID, and password are required.'});
      return;
    }
    const teacherId = uid('tch');
    const userId = uid('usr');
    const staffCode = `GTC-STF-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = nowIso();
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : '';
    const {hash, salt} = hashPassword(String(b.password));

    try {
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO users (id, username, email, full_name, role, password_hash, password_salt, status, linked_entity_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'teacher', ?, ?, 'active', ?, ?, ?)`
        ).run(userId, String(b.username).trim().toLowerCase(), String(b.email || '').trim(), String(b.fullName).trim(), hash, salt, teacherId, now, now);

        db.prepare(
          `INSERT INTO teachers (id, staff_code, full_name, photo_url, qualification, specialization, contact_number, email, address, joining_date, declaration_text, status, user_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`
        ).run(
          teacherId,
          staffCode,
          String(b.fullName).trim(),
          photoUrl,
          String(b.qualification || '').trim(),
          String(b.specialization || '').trim(),
          String(b.contactNumber || '').trim(),
          String(b.email || '').trim(),
          String(b.address || '').trim(),
          String(b.joiningDate || now.slice(0, 10)),
          String(b.declarationText || 'I hereby uphold the academic integrity, student privacy, and teaching standards of Geetha Tuition Centre (GTC).'),
          userId,
          now,
          now
        );
      });
      tx();

      logAudit({
        action: 'TEACHER_CREATED',
        module: 'teacher_management',
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'admin',
        targetId: teacherId,
        details: {staffCode, fullName: b.fullName},
      });
      res.status(201).json({id: teacherId, staffCode});
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Unable to create teacher account.'});
    }
  });

  app.patch('/api/teachers/:id', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM teachers WHERE id = ?').get(req.params.id) as Record<string, string> | undefined;
    if (!existing) {
      res.status(404).json({error: 'Teacher not found.'});
      return;
    }
    const b = req.body || {};
    const now = nowIso();
    db.prepare(
      `UPDATE teachers SET
        full_name = COALESCE(?, full_name),
        qualification = COALESCE(?, qualification),
        specialization = COALESCE(?, specialization),
        contact_number = COALESCE(?, contact_number),
        email = COALESCE(?, email),
        address = COALESCE(?, address),
        declaration_text = COALESCE(?, declaration_text),
        status = COALESCE(?, status),
        updated_at = ?
       WHERE id = ?`
    ).run(
      b.fullName ?? null,
      b.qualification ?? null,
      b.specialization ?? null,
      b.contactNumber ?? null,
      b.email ?? null,
      b.address ?? null,
      b.declarationText ?? null,
      b.status ?? null,
      now,
      req.params.id
    );
    if (b.status && existing.user_id) {
      db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').run(b.status, now, existing.user_id);
    }
    logAudit({
      action: 'TEACHER_UPDATED',
      module: 'teacher_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
    });
    res.json({ok: true});
  });

  // 10. Staff Class Allocation (teacher_assignments + allocation_history + Teacher Workload)
  app.get('/api/allocations', requireAuth, requireModule('staff_allocation'), (req, res) => {
    const user = req.user!;
    const params: unknown[] = [];
    let where = '';
    if (user.role === 'teacher') {
      where = "WHERE ta.teacher_id = ? AND ta.status = 'active'";
      params.push(user.linkedEntityId || '');
    } else if (user.role !== 'admin') {
      res.status(403).json({error: 'Access restricted to Admin and Faculty.'});
      return;
    }

    const allocations = db
      .prepare(
        `SELECT ta.*, t.full_name as teacher_name, t.staff_code, c.name as class_name, sec.name as section_name, sub.name as subject_name
         FROM teacher_assignments ta
         JOIN teachers t ON t.id = ta.teacher_id
         JOIN classes c ON c.id = ta.class_id
         JOIN sections sec ON sec.id = ta.section_id
         JOIN subjects sub ON sub.id = ta.subject_id
         ${where}
         ORDER BY ta.status ASC, t.full_name, c.name`
      )
      .all(...params);

    const history =
      user.role === 'admin'
        ? db.prepare('SELECT * FROM allocation_history ORDER BY created_at DESC LIMIT 100').all()
        : [];

    const workload =
      user.role === 'admin'
        ? db
            .prepare(
              `SELECT t.id as teacher_id, t.full_name, t.staff_code,
                 COUNT(DISTINCT CASE WHEN ta.status = 'active' THEN ta.id END) as active_allocations,
                 COUNT(DISTINCT CASE WHEN ta.status = 'active' THEN ta.class_id || '-' || ta.section_id END) as assigned_batches,
                 COUNT(DISTINCT CASE WHEN ta.status = 'active' THEN ta.subject_id END) as assigned_subjects
               FROM teachers t
               LEFT JOIN teacher_assignments ta ON ta.teacher_id = t.id
               GROUP BY t.id
               ORDER BY t.full_name`
            )
            .all()
        : [];

    res.json({allocations, history, workload});
  });

  app.post('/api/allocations', requireAuth, requireRole('admin'), (req, res) => {
    const {academicYear, teacherId, classId, sectionId, subjectId} = req.body || {};
    if (!teacherId || !classId || !sectionId || !subjectId) {
      res.status(400).json({error: 'Teacher, class, section, and subject are required.'});
      return;
    }
    const inst = db.prepare('SELECT academic_year FROM institution_settings WHERE id = 1').get() as {academic_year: string};
    const ay = String(academicYear || inst.academic_year);

    const dup = db
      .prepare(
        "SELECT id FROM teacher_assignments WHERE academic_year = ? AND teacher_id = ? AND class_id = ? AND section_id = ? AND subject_id = ? AND status = 'active'"
      )
      .get(ay, teacherId, classId, sectionId, subjectId);
    if (dup) {
      res.status(409).json({error: 'This exact active staff class allocation already exists.'});
      return;
    }

    const id = uid('alc');
    const now = nowIso();
    db.prepare(
      `INSERT INTO teacher_assignments (id, academic_year, teacher_id, class_id, section_id, subject_id, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`
    ).run(id, ay, teacherId, classId, sectionId, subjectId, req.user!.id, now, now);

    db.prepare(
      'INSERT INTO allocation_history (id, allocation_id, action, details_json, performed_by, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(uid('alh'), id, 'CREATED', JSON.stringify({academicYear: ay, teacherId, classId, sectionId, subjectId}), req.user!.fullName, now);

    logAudit({
      action: 'STAFF_ALLOCATION_CREATED',
      module: 'staff_allocation',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: id,
      details: {teacherId, classId, sectionId, subjectId},
    });
    res.status(201).json({id});
  });

  app.patch('/api/allocations/:id', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM teacher_assignments WHERE id = ?').get(req.params.id) as Record<string, string> | undefined;
    if (!existing) {
      res.status(404).json({error: 'Allocation not found.'});
      return;
    }
    const {academicYear, teacherId, classId, sectionId, subjectId, status} = req.body || {};
    const now = nowIso();
    db.prepare(
      `UPDATE teacher_assignments SET
        academic_year = COALESCE(?, academic_year),
        teacher_id = COALESCE(?, teacher_id),
        class_id = COALESCE(?, class_id),
        section_id = COALESCE(?, section_id),
        subject_id = COALESCE(?, subject_id),
        status = COALESCE(?, status),
        updated_at = ?
       WHERE id = ?`
    ).run(academicYear ?? null, teacherId ?? null, classId ?? null, sectionId ?? null, subjectId ?? null, status ?? null, now, req.params.id);

    const action = status === 'inactive' ? 'DEACTIVATED' : status === 'active' ? 'REACTIVATED' : 'UPDATED';
    db.prepare(
      'INSERT INTO allocation_history (id, allocation_id, action, details_json, performed_by, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(uid('alh'), req.params.id, action, JSON.stringify({academicYear, teacherId, classId, sectionId, subjectId, status}), req.user!.fullName, now);

    logAudit({
      action: `STAFF_ALLOCATION_${action}`,
      module: 'staff_allocation',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
    });
    res.json({ok: true});
  });

  // 11. Parent Management & Multi-Child Links
  app.get('/api/parents', requireAuth, requireRole('admin'), (_req, res) => {
    const parents = db
      .prepare(
        `SELECT p.*, u.username FROM parents p
         LEFT JOIN users u ON p.user_id = u.id
         ORDER BY p.full_name`
      )
      .all();
    const links = db
      .prepare(
        `SELECT psl.*, s.full_name as student_name, s.student_code, s.roll_number, c.name as class_name, sec.name as section_name
         FROM parent_student_links psl
         JOIN students s ON s.id = psl.student_id
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         ORDER BY psl.created_at DESC`
      )
      .all();
    res.json({parents, links});
  });

  app.post('/api/parents', requireAuth, requireRole('admin'), (req, res) => {
    const {fullName, mobileNumber, email, address, username, password, studentIds} = req.body || {};
    if (!fullName || !mobileNumber || !username || !password) {
      res.status(400).json({error: 'Parent name, mobile number, Login ID, and password are required.'});
      return;
    }
    const parentId = uid('par');
    const userId = uid('usr');
    const parentCode = `GTC-PAR-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = nowIso();
    const {hash, salt} = hashPassword(String(password));

    try {
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO users (id, username, email, full_name, role, password_hash, password_salt, status, linked_entity_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'parent', ?, ?, 'active', ?, ?, ?)`
        ).run(userId, String(username).trim().toLowerCase(), String(email || '').trim(), String(fullName).trim(), hash, salt, parentId, now, now);

        db.prepare(
          `INSERT INTO parents (id, parent_code, full_name, mobile_number, email, address, status, user_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`
        ).run(parentId, parentCode, String(fullName).trim(), String(mobileNumber).trim(), String(email || '').trim(), String(address || '').trim(), userId, now, now);

        if (Array.isArray(studentIds)) {
          for (const sid of studentIds) {
            db.prepare(
              `INSERT OR IGNORE INTO parent_student_links (id, parent_id, student_id, relationship_type, verification_status, active_status, created_by, created_at)
               VALUES (?, ?, ?, 'Parent', 'approved', 1, ?, ?)`
            ).run(uid('lnk'), parentId, sid, req.user!.id, now);
          }
        }
      });
      tx();

      logAudit({
        action: 'PARENT_CREATED',
        module: 'parent_management',
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'admin',
        targetId: parentId,
        details: {parentCode, fullName},
      });
      res.status(201).json({id: parentId, parentCode});
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Unable to create parent account.'});
    }
  });

  app.post('/api/parent-links', requireAuth, requireRole('admin'), (req, res) => {
    const {parentId, studentId, relationshipType} = req.body || {};
    if (!parentId || !studentId) {
      res.status(400).json({error: 'Parent and student are required.'});
      return;
    }
    const id = uid('lnk');
    const now = nowIso();
    try {
      db.prepare(
        `INSERT INTO parent_student_links (id, parent_id, student_id, relationship_type, verification_status, active_status, created_by, created_at)
         VALUES (?, ?, ?, ?, 'approved', 1, ?, ?)
         ON CONFLICT(parent_id, student_id) DO UPDATE SET active_status = 1, verification_status = 'approved', relationship_type = excluded.relationship_type`
      ).run(id, parentId, studentId, String(relationshipType || 'Parent'), req.user!.id, now);
      logAudit({
        action: 'PARENT_STUDENT_LINKED',
        module: 'parent_management',
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'admin',
        targetId: parentId,
        details: {studentId},
      });
      res.status(201).json({ok: true});
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Unable to link parent and student.'});
    }
  });

  app.patch('/api/parent-links/:id', requireAuth, requireRole('admin'), (req, res) => {
    const {activeStatus, verificationStatus} = req.body || {};
    db.prepare(
      'UPDATE parent_student_links SET active_status = COALESCE(?, active_status), verification_status = COALESCE(?, verification_status) WHERE id = ?'
    ).run(typeof activeStatus === 'boolean' ? (activeStatus ? 1 : 0) : null, verificationStatus ?? null, req.params.id);
    res.json({ok: true});
  });

  // Authorized Parent Portal Endpoints
  app.get('/api/parent/children', requireAuth, requireRole('parent'), (req, res) => {
    const parent = db.prepare('SELECT * FROM parents WHERE id = ?').get(req.user!.linkedEntityId || '');
    const children = db
      .prepare(
        `SELECT s.*, c.name as class_name, sec.name as section_name, psl.relationship_type
         FROM parent_student_links psl
         JOIN students s ON s.id = psl.student_id
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE psl.parent_id = ? AND psl.verification_status = 'approved' AND psl.active_status = 1
         ORDER BY s.full_name`
      )
      .all(req.user!.linkedEntityId || '');
    res.json({parent, children});
  });

  app.get('/api/parent/teachers', requireAuth, requireRole('parent'), (req, res) => {
    const studentId = String(req.query.studentId || '');
    const link = db
      .prepare("SELECT id FROM parent_student_links WHERE parent_id = ? AND student_id = ? AND verification_status = 'approved' AND active_status = 1")
      .get(req.user!.linkedEntityId || '', studentId);
    if (!link) {
      res.status(403).json({error: 'Unauthorized child selection.'});
      return;
    }
    const stu = db.prepare('SELECT class_id, section_id FROM students WHERE id = ?').get(studentId) as {class_id: string; section_id: string} | undefined;
    if (!stu) {
      res.json({teachers: []});
      return;
    }
    const teachers = db
      .prepare(
        `SELECT t.full_name, t.qualification, t.specialization, t.email, t.contact_number, sub.name as subject_name
         FROM teacher_assignments ta
         JOIN teachers t ON t.id = ta.teacher_id
         JOIN subjects sub ON sub.id = ta.subject_id
         WHERE ta.class_id = ? AND ta.section_id = ? AND ta.status = 'active'`
      )
      .all(stu.class_id, stu.section_id);
    res.json({teachers});
  });

  // 12. User Management
  app.get('/api/users', requireAuth, requireRole('admin'), (_req, res) => {
    const users = db
      .prepare('SELECT id, username, email, full_name, role, status, linked_entity_id, created_at, updated_at FROM users ORDER BY role, full_name')
      .all();
    res.json({users});
  });

  app.post('/api/users', requireAuth, requireRole('admin'), (req, res) => {
    const {username, email, fullName, role, password} = req.body || {};
    if (!username || !fullName || !role || !password || String(password).length < 6) {
      res.status(400).json({error: 'Username, full name, role, and password (min 6 chars) are required.'});
      return;
    }
    const {hash, salt} = hashPassword(String(password));
    const id = uid('usr');
    const now = nowIso();
    try {
      db.prepare(
        `INSERT INTO users (id, username, email, full_name, role, password_hash, password_salt, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
      ).run(id, String(username).trim().toLowerCase(), String(email || '').trim(), String(fullName).trim(), role, hash, salt, now, now);
      logAudit({
        action: 'USER_ACCOUNT_CREATED',
        module: 'user_management',
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'admin',
        targetId: id,
        details: {username, role},
      });
      res.status(201).json({id});
    } catch (err) {
      res.status(400).json({error: err instanceof Error ? err.message : 'Unable to create user.'});
    }
  });

  app.patch('/api/users/:id', requireAuth, requireRole('admin'), (req, res) => {
    const {status, newPassword, fullName, email} = req.body || {};
    const now = nowIso();
    if (req.params.id === req.user!.id && status === 'inactive') {
      res.status(400).json({error: 'You cannot deactivate your own active Admin account.'});
      return;
    }
    if (fullName || email !== undefined) {
      db.prepare(
        'UPDATE users SET full_name = COALESCE(?, full_name), email = COALESCE(?, email), updated_at = ? WHERE id = ?'
      ).run(fullName ? String(fullName).trim() : null, email !== undefined ? String(email).trim() : null, now, req.params.id);
    }
    if (status) {
      db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').run(status, now, req.params.id);
    }
    if (newPassword) {
      if (String(newPassword).length < 6) {
        res.status(400).json({error: 'New password must be at least 6 characters.'});
        return;
      }
      const {hash, salt} = hashPassword(String(newPassword));
      db.prepare('UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?').run(hash, salt, now, req.params.id);
    }
    logAudit({
      action: newPassword ? 'USER_PASSWORD_RESET' : 'USER_ACCOUNT_UPDATED',
      module: 'user_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {status: status || 'unchanged', fullName: fullName || undefined},
    });
    res.json({ok: true});
  });

  // 13. Master Control Panel — Module ON/OFF & Permanent Centralized GTC Logo
  app.patch('/api/modules/:key', requireAuth, requireRole('admin'), (req, res) => {
    const {isEnabled, allowedRoles, permissions} = req.body || {};
    const existing = db.prepare('SELECT * FROM module_settings WHERE module_key = ?').get(req.params.key) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({error: 'Module not found.'});
      return;
    }
    const now = nowIso();
    db.prepare(
      `UPDATE module_settings SET
        is_enabled = COALESCE(?, is_enabled),
        allowed_roles_json = COALESCE(?, allowed_roles_json),
        permissions_json = COALESCE(?, permissions_json),
        updated_at = ?
       WHERE module_key = ?`
    ).run(
      typeof isEnabled === 'boolean' ? (isEnabled ? 1 : 0) : null,
      Array.isArray(allowedRoles) ? JSON.stringify(allowedRoles) : null,
      permissions ? JSON.stringify(permissions) : null,
      now,
      req.params.key
    );

    logAudit({
      action: isEnabled === false ? 'MODULE_DISABLED' : isEnabled === true ? 'MODULE_ENABLED' : 'MODULE_PERMISSIONS_UPDATED',
      module: 'master_control',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.key,
      details: {moduleName: existing.name, isEnabled},
    });
    res.json({ok: true});
  });

  app.patch('/api/institution', requireAuth, requireRole('admin'), (req, res) => {
    const {name, shortName, tagline, academicYear, authorizedSignature, gradingRules, notificationSettings} = req.body || {};
    db.prepare(
      `UPDATE institution_settings SET
        name = COALESCE(?, name),
        short_name = COALESCE(?, short_name),
        tagline = COALESCE(?, tagline),
        academic_year = COALESCE(?, academic_year),
        authorized_signature = COALESCE(?, authorized_signature),
        grading_rules_json = COALESCE(?, grading_rules_json),
        notification_settings_json = COALESCE(?, notification_settings_json),
        updated_at = ?
       WHERE id = 1`
    ).run(
      name ?? null,
      shortName ?? null,
      tagline ?? null,
      academicYear ?? null,
      authorizedSignature ?? null,
      Array.isArray(gradingRules) ? JSON.stringify(gradingRules) : null,
      notificationSettings ? JSON.stringify(notificationSettings) : null,
      nowIso()
    );
    logAudit({
      action: 'INSTITUTION_SETTINGS_UPDATED',
      module: 'master_control',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
    });
    res.json({ok: true});
  });

  app.post('/api/institution/logo', requireAuth, requireRole('admin'), imageUpload.single('logo'), (req, res) => {
    if (!req.file) {
      res.status(400).json({error: 'Please select a PNG, JPG, or WEBP logo image.'});
      return;
    }
    const logoUrl = `/uploads/${req.file.filename}`;
    const now = nowIso();
    db.prepare('UPDATE institution_settings SET logo_url = ?, logo_version = logo_version + 1, updated_at = ? WHERE id = 1').run(
      logoUrl,
      now
    );
    const updated = db.prepare('SELECT logo_url, logo_version FROM institution_settings WHERE id = 1').get() as {
      logo_url: string;
      logo_version: number;
    };

    logAudit({
      action: 'CENTRAL_LOGO_UPDATED',
      module: 'master_control',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      details: {logoUrl: updated.logo_url, logoVersion: updated.logo_version},
    });
    res.json({ok: true, logoUrl: updated.logo_url, logoVersion: updated.logo_version});
  });

  // 14. Website & Gallery Management
  app.patch('/api/website', requireAuth, requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT content_json FROM website_content WHERE id = 1').get() as {content_json: string};
    const merged = {...JSON.parse(existing.content_json), ...(req.body || {})};
    db.prepare('UPDATE website_content SET content_json = ?, updated_at = ? WHERE id = 1').run(JSON.stringify(merged), nowIso());
    logAudit({
      action: 'WEBSITE_CONTENT_UPDATED',
      module: 'website_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
    });
    res.json({ok: true, website: merged});
  });

  app.get('/api/gallery', requireAuth, requireRole('admin'), (_req, res) => {
    const items = db.prepare('SELECT * FROM gallery ORDER BY created_at DESC').all();
    res.json({gallery: items});
  });

  app.post('/api/gallery', requireAuth, requireRole('admin'), imageUpload.single('image'), (req, res) => {
    const {title, category, caption, consentVerified, isPublished} = req.body || {};
    if (!title || !category || !req.file) {
      res.status(400).json({error: 'Title, category, and image file are required.'});
      return;
    }
    if (consentVerified !== 'true' && consentVerified !== true) {
      res.status(400).json({error: 'Consent verification is required before publishing identifiable student photographs.'});
      return;
    }
    const id = uid('gal');
    db.prepare(
      `INSERT INTO gallery (id, title, category, image_url, caption, consent_verified, is_published, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`
    ).run(
      id,
      String(title).trim(),
      String(category).trim(),
      `/uploads/${req.file.filename}`,
      String(caption || '').trim(),
      isPublished === 'false' || isPublished === false ? 0 : 1,
      req.user!.fullName,
      nowIso()
    );
    logAudit({
      action: 'GALLERY_IMAGE_ADDED',
      module: 'website_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: id,
    });
    res.status(201).json({id});
  });

  app.patch('/api/gallery/:id', requireAuth, requireRole('admin'), (req, res) => {
    const {isPublished, title, category, caption} = req.body || {};
    db.prepare(
      `UPDATE gallery SET
        is_published = COALESCE(?, is_published),
        title = COALESCE(?, title),
        category = COALESCE(?, category),
        caption = COALESCE(?, caption)
       WHERE id = ?`
    ).run(
      typeof isPublished === 'boolean' ? (isPublished ? 1 : 0) : null,
      title ? String(title).trim() : null,
      category ? String(category).trim() : null,
      caption !== undefined ? String(caption).trim() : null,
      req.params.id
    );
    logAudit({
      action: 'GALLERY_IMAGE_UPDATED',
      module: 'website_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
    });
    res.json({ok: true});
  });

  app.delete('/api/gallery/:id', requireAuth, requireRole('admin'), (req, res) => {
    const row = db.prepare('SELECT * FROM gallery WHERE id = ?').get(req.params.id) as
      | Record<string, string>
      | undefined;
    if (row?.image_url && row.image_url.startsWith('/uploads/')) {
      const safeName = path.basename(row.image_url);
      const resolved = path.resolve(UPLOADS_DIR, safeName);
      if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
        try {
          fs.unlinkSync(resolved);
        } catch {
          // ignore
        }
      }
    }
    db.prepare('DELETE FROM gallery WHERE id = ?').run(req.params.id);
    logAudit({
      action: 'GALLERY_IMAGE_DELETED',
      module: 'website_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: req.params.id,
      details: {title: row?.title},
    });
    res.json({ok: true});
  });

  // 15. Database Management, Backups, Audit Logs & Notifications
  app.get('/api/database/stats', requireAuth, requireRole('admin'), (_req, res) => {
    const tables = [
      'users',
      'students',
      'teachers',
      'parents',
      'parent_student_links',
      'classes',
      'sections',
      'subjects',
      'teacher_assignments',
      'allocation_history',
      'attendance',
      'attendance_locks',
      'examinations',
      'marks',
      'leave_requests',
      'announcements',
      'learning_materials',
      'certificates',
      'admission_applications',
      'admission_enquiries',
      'gallery',
      'audit_logs',
    ];
    const counts: Record<string, number> = {};
    let totalRecords = 0;
    for (const t of tables) {
      const c = (db.prepare(`SELECT COUNT(*) as c FROM ${t}`).get() as {c: number}).c;
      counts[t] = c;
      totalRecords += c;
    }
    const uploadFiles = fs.existsSync(UPLOADS_DIR) ? fs.readdirSync(UPLOADS_DIR) : [];
    let storageBytes = 0;
    for (const f of uploadFiles) {
      try {
        storageBytes += fs.statSync(path.join(UPLOADS_DIR, f)).size;
      } catch {
        // ignore missing
      }
    }
    const backups = db.prepare('SELECT id, label, record_count, created_by, created_at FROM backups ORDER BY created_at DESC').all();
    res.json({counts, totalRecords, uploadCount: uploadFiles.length, storageBytes, backups});
  });

  app.post('/api/database/backups', requireAuth, requireRole('admin'), (req, res) => {
    const label = String(req.body?.label || `Manual Backup ${nowIso().slice(0, 16).replace('T', ' ')}`);
    const snapshotTables = [
      'institution_settings',
      'website_content',
      'module_settings',
      'classes',
      'sections',
      'subjects',
      'students',
      'teachers',
      'parents',
      'parent_student_links',
      'teacher_assignments',
      'attendance',
      'attendance_locks',
      'examinations',
      'marks',
      'progress_cards',
      'leave_requests',
      'announcements',
      'learning_materials',
      'certificates',
      'admission_applications',
      'gallery',
    ];
    const snapshot: Record<string, unknown[]> = {};
    let recordCount = 0;
    for (const t of snapshotTables) {
      const rows = db.prepare(`SELECT * FROM ${t}`).all();
      snapshot[t] = rows;
      recordCount += rows.length;
    }
    const id = uid('bkp');
    const now = nowIso();
    db.prepare('INSERT INTO backups (id, label, record_count, snapshot_json, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      id,
      label,
      recordCount,
      JSON.stringify(snapshot),
      req.user!.fullName,
      now
    );
    logAudit({
      action: 'DATABASE_BACKUP_CREATED',
      module: 'database_management',
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      targetId: id,
      details: {recordCount},
    });
    res.status(201).json({id, label, recordCount, createdAt: now, snapshot});
  });

  app.get('/api/database/backups/:id/download', requireAuth, requireRole('admin'), (req, res) => {
    const row = db.prepare('SELECT * FROM backups WHERE id = ?').get(req.params.id) as Record<string, string> | undefined;
    if (!row) {
      res.status(404).json({error: 'Backup not found.'});
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="gtc-backup-${row.id}.json"`);
    res.send(row.snapshot_json);
  });

  app.get('/api/audit-logs', requireAuth, requireRole('admin'), (req, res) => {
    const limit = Math.min(Number(req.query.limit || 120), 500);
    const logs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?').all(limit);
    res.json({logs});
  });

  app.get('/api/notifications', requireAuth, (req, res) => {
    const user = req.user!;
    const notifications = db
      .prepare(
        `SELECT * FROM notifications
         WHERE (recipient_user_id = ? OR (recipient_user_id = '' AND (recipient_role = ? OR recipient_role = 'all')))
         ORDER BY created_at DESC LIMIT 40`
      )
      .all(user.id, user.role);
    res.json({notifications});
  });

  app.post('/api/notifications/read', requireAuth, (req, res) => {
    const user = req.user!;
    db.prepare(
      `UPDATE notifications SET is_read = 1
       WHERE recipient_user_id = ? OR (recipient_user_id = '' AND (recipient_role = ? OR recipient_role = 'all'))`
    ).run(user.id, user.role);
    res.json({ok: true});
  });

  // Safe authenticated file check helper (re-exported via req.user check)
  app.get('/api/session/check', (req, res) => {
    const user = getAuthUserFromRequest(req);
    res.json({authenticated: Boolean(user), user});
  });
}
