import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'gtc.db');

fs.mkdirSync(UPLOADS_DIR, {recursive: true});

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function uid(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export const DEFAULT_LOGO_PATH = '/src/assets/images/gtc_default_emblem_1796659776315.jpg';

export const DEFAULT_MODULES = [
  {
    key: 'student_management',
    name: 'Student Management',
    description: 'Official student profiles, enrollment, promotions, sections, and archival.',
    allowed_roles: ['admin', 'teacher'],
    is_enabled: 1,
  },
  {
    key: 'teacher_management',
    name: 'Teacher Management',
    description: 'Faculty profiles, qualifications, staff declarations, and account status.',
    allowed_roles: ['admin'],
    is_enabled: 1,
  },
  {
    key: 'staff_allocation',
    name: 'Staff Class Allocation',
    description: 'Assign teachers to classes, sections, and subjects with workload & history.',
    allowed_roles: ['admin', 'teacher'],
    is_enabled: 1,
  },
  {
    key: 'parent_management',
    name: 'Parent Management',
    description: 'Parent accounts and verified multi-child linking relationships.',
    allowed_roles: ['admin'],
    is_enabled: 1,
  },
  {
    key: 'class_management',
    name: 'Class Management',
    description: 'Classes, sections, subjects, and academic year configuration.',
    allowed_roles: ['admin', 'teacher'],
    is_enabled: 1,
  },
  {
    key: 'attendance',
    name: 'Attendance Management',
    description: 'Daily register, draft/permanent finalization locks, calendar & pie chart views.',
    allowed_roles: ['admin', 'teacher', 'student', 'parent'],
    is_enabled: 1,
  },
  {
    key: 'examinations',
    name: 'Examination Management',
    description: 'Test creation, Parts A/B/C, question-wise max marks, either/or config.',
    allowed_roles: ['admin', 'teacher', 'student', 'parent'],
    is_enabled: 1,
  },
  {
    key: 'marks',
    name: 'Marks & Results',
    description: 'Question-wise marks entry, Admin verification, publication & rank cards.',
    allowed_roles: ['admin', 'teacher', 'student', 'parent'],
    is_enabled: 1,
  },
  {
    key: 'progress_cards',
    name: 'Progress & Rank Cards',
    description: 'Official GTC progress cards, class ranks, remarks, and A4 PDF downloads.',
    allowed_roles: ['admin', 'teacher', 'student', 'parent'],
    is_enabled: 1,
  },
  {
    key: 'leave_management',
    name: 'Leave Management',
    description: 'Student, parent, and teacher leave applications, approval workflow & history.',
    allowed_roles: ['admin', 'teacher', 'student', 'parent'],
    is_enabled: 1,
  },
  {
    key: 'announcements',
    name: 'Global Announcements',
    description: 'System-wide notices targeted by role, class, section, or public website.',
    allowed_roles: ['admin', 'teacher', 'student', 'parent'],
    is_enabled: 1,
  },
  {
    key: 'learning_materials',
    name: 'Learning Materials',
    description: 'Class & subject PDFs, notes, worksheets, and question paper uploads.',
    allowed_roles: ['admin', 'teacher', 'student', 'parent'],
    is_enabled: 1,
  },
  {
    key: 'birthday_management',
    name: 'Birthday Cards & Wishes',
    description: 'Automated birthday detection, GTC card templates, and downloads.',
    allowed_roles: ['admin', 'student', 'parent'],
    is_enabled: 1,
  },
  {
    key: 'certificates',
    name: 'Certificate Management',
    description: 'Official GTC achievement & completion certificates with A4 PDF generation.',
    allowed_roles: ['admin', 'student', 'parent'],
    is_enabled: 1,
  },
  {
    key: 'admissions',
    name: 'Online Admissions',
    description: 'Public online admission applications, enquiries, review, and conversion.',
    allowed_roles: ['admin'],
    is_enabled: 1,
  },
  {
    key: 'website_management',
    name: 'Website Management',
    description: 'Public website content editor, contact details, and gallery publication.',
    allowed_roles: ['admin'],
    is_enabled: 1,
  },
  {
    key: 'user_management',
    name: 'User Management',
    description: 'All portal user accounts, role assignment, activation, and password resets.',
    allowed_roles: ['admin'],
    is_enabled: 1,
  },
  {
    key: 'database_management',
    name: 'Database Management',
    description: 'Live database health, collection stats, backups, restore, and audit logs.',
    allowed_roles: ['admin'],
    is_enabled: 1,
  },
];

export const DEFAULT_GRADING_RULES = [
  {min: 90, max: 100, grade: 'A+', label: 'Outstanding'},
  {min: 80, max: 89.99, grade: 'A', label: 'Excellent'},
  {min: 70, max: 79.99, grade: 'B+', label: 'Very Good'},
  {min: 60, max: 69.99, grade: 'B', label: 'Good'},
  {min: 50, max: 59.99, grade: 'C', label: 'Satisfactory'},
  {min: 35, max: 49.99, grade: 'D', label: 'Pass'},
  {min: 0, max: 34.99, grade: 'Needs Improvement', label: 'Needs Improvement'},
];

export const DEFAULT_WEBSITE_CONTENT = {
  heroTitle: 'Committed to Academic Excellence & Conceptual Clarity',
  heroSubtitle:
    'Structured classroom coaching, personalized mentoring, and disciplined question-wise evaluation for students building strong foundations for Academic Year 2026–2027.',
  welcomeTitle: 'Welcome to Geetha Tuition Centre (GTC)',
  welcomeMessage:
    'At Geetha Tuition Centre, every learner receives focused guidance rooted in conceptual understanding rather than rote memorization. Our faculty combines regular diagnostic tests, transparent parent communication, and structured revision plans to help every student perform with confidence.',
  aboutGtc:
    'Geetha Tuition Centre (GTC) is a dedicated academic learning institution committed to nurturing analytical thinking, steady study habits, and strong board and school examination readiness across primary, middle, and secondary grades.',
  vision:
    'To become the most trusted neighbourhood academic centre where every student develops clarity of thought, discipline in practice, and measurable mastery in core subjects.',
  mission:
    'To deliver structured, concept-first teaching backed by transparent attendance tracking, question-wise assessment feedback, and close collaboration with parents.',
  objectives:
    'Build rock-solid fundamentals in Mathematics, Science, English, and Languages; identify learning gaps early through question-wise testing; and keep parents continuously informed through real-time academic progress records.',
  teachingMethodology:
    'Every topic progresses through four disciplined stages: Core Concept Derivation, Guided Classroom Problem Solving, Question-Wise Practice Assessments, and Individual Doubt Resolution.',
  academicExcellence:
    'We track progress down to every individual question in every test, enabling faculty to target exact areas of improvement before major examinations.',
  conceptualClarity:
    'Students learn why formulas and scientific principles work—not just how to repeat steps—creating durable confidence across school exams and competitive milestones.',
  learningFacilities:
    'Focused small-batch classrooms, curated printed and digital worksheets, regular unit tests, supervised doubt-clearing sessions, and parent-teacher academic reviews.',
  academicActivities:
    'Weekly concept quizzes, monthly cumulative assessments, Science & Mathematics problem-solving clinics, and structured holiday revision camps.',
  examPreparation:
    'Blueprint-aligned test papers with Part A, Part B, and Part C patterns, Either/Or practice, time-management coaching, and detailed performance rank cards.',
  admissionInfo:
    'Admissions are open for Academic Year 2026–2027 across Regular Classroom, Hybrid, and Online batches. Submit your online application below; our Admin office reviews every application personally and contacts parents before confirming enrollment.',
  eligibilityInfo:
    'Open to students across Classes 1 through 12 (CBSE, State Board, and ICSE streams). Subject selection can be customized per learner during counseling.',
  address: 'Kalapatti, Coimbatore, Tamil Nadu, India',
  phone: '+91 9578145092',
  whatsapp: '919578145092',
  email: 'geethatuitoncenter@gmail.com',
  officeHours: '6:00 PM – 8:30 PM',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Kalapatti%2C+Coimbatore%2C+Tamil+Nadu%2C+India',
  footerNote: 'Geetha Tuition Centre (GTC) · Academic Year 2026–2027 · All Rights Reserved.',
};

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'teacher', 'student', 'parent')),
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      linked_entity_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS institution_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      logo_url TEXT NOT NULL,
      logo_version INTEGER NOT NULL DEFAULT 1,
      authorized_signature TEXT NOT NULL DEFAULT 'GEETHA',
      grading_rules_json TEXT NOT NULL,
      notification_settings_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS website_content (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      content_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS module_settings (
      module_key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      allowed_roles_json TEXT NOT NULL,
      permissions_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sections (
      id TEXT PRIMARY KEY,
      class_id TEXT NOT NULL,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      FOREIGN KEY (class_id) REFERENCES classes(id)
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      class_id TEXT NOT NULL,
      name TEXT NOT NULL,
      code TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      FOREIGN KEY (class_id) REFERENCES classes(id)
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      student_code TEXT UNIQUE NOT NULL,
      roll_number TEXT NOT NULL,
      full_name TEXT NOT NULL,
      photo_url TEXT DEFAULT '',
      dob TEXT NOT NULL,
      gender TEXT DEFAULT '',
      class_id TEXT,
      section_id TEXT,
      academic_year TEXT NOT NULL,
      parent_contact TEXT DEFAULT '',
      admission_date TEXT NOT NULL,
      address TEXT DEFAULT '',
      previous_school TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'archived')),
      user_id TEXT,
      academic_history_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      staff_code TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      photo_url TEXT DEFAULT '',
      qualification TEXT DEFAULT '',
      specialization TEXT DEFAULT '',
      contact_number TEXT DEFAULT '',
      email TEXT DEFAULT '',
      address TEXT DEFAULT '',
      joining_date TEXT NOT NULL,
      declaration_text TEXT DEFAULT '',
      documents_json TEXT DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      user_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parents (
      id TEXT PRIMARY KEY,
      parent_code TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      mobile_number TEXT NOT NULL,
      email TEXT DEFAULT '',
      address TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      user_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parent_student_links (
      id TEXT PRIMARY KEY,
      parent_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      relationship_type TEXT NOT NULL DEFAULT 'Parent',
      verification_status TEXT NOT NULL DEFAULT 'approved' CHECK(verification_status IN ('pending', 'approved', 'revoked')),
      active_status INTEGER NOT NULL DEFAULT 1,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(parent_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS teacher_assignments (
      id TEXT PRIMARY KEY,
      academic_year TEXT NOT NULL,
      teacher_id TEXT NOT NULL,
      class_id TEXT NOT NULL,
      section_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS allocation_history (
      id TEXT PRIMARY KEY,
      allocation_id TEXT NOT NULL,
      action TEXT NOT NULL,
      details_json TEXT NOT NULL,
      performed_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      class_id TEXT NOT NULL,
      section_id TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('P', 'A', 'L')),
      is_finalized INTEGER NOT NULL DEFAULT 0,
      marked_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(student_id, date)
    );

    CREATE TABLE IF NOT EXISTS attendance_locks (
      id TEXT PRIMARY KEY,
      class_id TEXT NOT NULL,
      section_id TEXT NOT NULL,
      date TEXT NOT NULL,
      is_locked INTEGER NOT NULL DEFAULT 1,
      locked_by TEXT NOT NULL,
      locked_at TEXT NOT NULL,
      unlocked_by TEXT,
      unlocked_at TEXT,
      unlock_reason TEXT,
      UNIQUE(class_id, section_id, date)
    );

    CREATE TABLE IF NOT EXISTS examinations (
      id TEXT PRIMARY KEY,
      exam_name TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      class_id TEXT NOT NULL,
      section_id TEXT DEFAULT '',
      subject_id TEXT NOT NULL,
      exam_date TEXT NOT NULL,
      max_marks REAL NOT NULL,
      total_questions INTEGER NOT NULL,
      question_config_json TEXT NOT NULL,
      assigned_teacher_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Draft' CHECK(status IN ('Draft', 'Submitted', 'Correction Required', 'Verified', 'Published')),
      correction_note TEXT DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marks (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      question_marks_json TEXT NOT NULL,
      either_or_selection_json TEXT DEFAULT '{}',
      part_a_total REAL NOT NULL DEFAULT 0,
      part_b_total REAL NOT NULL DEFAULT 0,
      part_c_total REAL NOT NULL DEFAULT 0,
      total_marks REAL NOT NULL DEFAULT 0,
      max_marks REAL NOT NULL DEFAULT 100,
      percentage REAL NOT NULL DEFAULT 0,
      grade TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'Draft' CHECK(verification_status IN ('Draft', 'Submitted', 'Correction Required', 'Verified', 'Published')),
      published_status INTEGER NOT NULL DEFAULT 0,
      teacher_remarks TEXT DEFAULT '',
      created_by TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(exam_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS marks_history (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      previous_total REAL,
      new_total REAL,
      previous_status TEXT,
      new_status TEXT,
      note TEXT DEFAULT '',
      changed_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS progress_cards (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      exam_name TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      teacher_remarks TEXT DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      updated_by TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(student_id, exam_name, academic_year)
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id TEXT PRIMARY KEY,
      leave_code TEXT UNIQUE NOT NULL,
      applicant_role TEXT NOT NULL CHECK(applicant_role IN ('student', 'teacher', 'parent')),
      applicant_user_id TEXT NOT NULL,
      student_id TEXT,
      teacher_id TEXT,
      from_date TEXT NOT NULL,
      num_days INTEGER NOT NULL,
      to_date TEXT NOT NULL,
      reason TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Approved', 'Rejected')),
      admin_remarks TEXT DEFAULT '',
      reviewed_by TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      audience TEXT NOT NULL DEFAULT 'Everyone',
      class_id TEXT DEFAULT '',
      section_id TEXT DEFAULT '',
      is_public INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Published' CHECK(status IN ('Draft', 'Published', 'Archived')),
      publish_date TEXT NOT NULL,
      expiry_date TEXT DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS learning_materials (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      material_type TEXT NOT NULL DEFAULT 'Notes',
      class_id TEXT NOT NULL,
      section_id TEXT DEFAULT '',
      subject_id TEXT NOT NULL,
      file_url TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      mime_type TEXT NOT NULL DEFAULT '',
      publish_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Published' CHECK(status IN ('Draft', 'Published', 'Archived')),
      uploaded_by TEXT NOT NULL,
      uploaded_by_name TEXT NOT NULL,
      uploaded_by_role TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id TEXT PRIMARY KEY,
      cert_code TEXT UNIQUE NOT NULL,
      student_id TEXT NOT NULL,
      template_type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      issued_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admission_applications (
      id TEXT PRIMARY KEY,
      application_code TEXT UNIQUE NOT NULL,
      student_name TEXT NOT NULL,
      dob TEXT NOT NULL,
      photo_url TEXT DEFAULT '',
      previous_school TEXT DEFAULT '',
      applying_class TEXT NOT NULL,
      parent_name TEXT NOT NULL,
      parent_mobile TEXT NOT NULL,
      email TEXT DEFAULT '',
      address TEXT NOT NULL,
      subjects_json TEXT NOT NULL,
      learning_mode TEXT NOT NULL,
      declaration_accepted INTEGER NOT NULL DEFAULT 1,
      additional_info TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Reviewed', 'Contacted', 'Approved', 'Rejected', 'Enrolled')),
      admin_notes TEXT DEFAULT '',
      converted_student_id TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admission_enquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      email TEXT DEFAULT '',
      applying_class TEXT DEFAULT '',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'New' CHECK(status IN ('New', 'Contacted', 'Closed')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gallery (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      image_url TEXT NOT NULL,
      caption TEXT DEFAULT '',
      consent_verified INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 1,
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS birthday_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      accent_color TEXT NOT NULL DEFAULT '#39C95A',
      greeting_text TEXT NOT NULL,
      background_url TEXT DEFAULT '',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      action TEXT NOT NULL,
      module TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      target_id TEXT DEFAULT '',
      details_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipient_role TEXT NOT NULL,
      recipient_user_id TEXT DEFAULT '',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_module TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS backups (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      record_count INTEGER NOT NULL DEFAULT 0,
      snapshot_json TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const now = nowIso();

  // Seed ONLY institutional system defaults — ZERO dummy student/teacher/marks/attendance records!
  const inst = db.prepare('SELECT id FROM institution_settings WHERE id = 1').get();
  if (!inst) {
    db.prepare(
      `INSERT INTO institution_settings (id, name, short_name, tagline, academic_year, logo_url, logo_version, authorized_signature, grading_rules_json, notification_settings_json, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, 1, 'GEETHA', ?, ?, ?)`
    ).run(
      'Geetha Tuition Centre',
      'GTC',
      'Committed to Academic Excellence & Conceptual Clarity',
      '2026–2027',
      DEFAULT_LOGO_PATH,
      JSON.stringify(DEFAULT_GRADING_RULES),
      JSON.stringify({emailAlerts: true, portalBanners: true, birthdayWishes: true}),
      now
    );
  }

  const web = db.prepare('SELECT id, content_json FROM website_content WHERE id = 1').get() as
    | {id: number; content_json: string}
    | undefined;
  if (!web) {
    db.prepare('INSERT INTO website_content (id, content_json, updated_at) VALUES (1, ?, ?)').run(
      JSON.stringify(DEFAULT_WEBSITE_CONTENT),
      now
    );
  } else {
    try {
      const parsed = JSON.parse(web.content_json) as Record<string, string>;
      const needsContactUpgrade =
        !parsed.mapsUrl ||
        (parsed.email || '').endsWith('.edu') ||
        (parsed.address || '').includes('Main Academic Complex');
      if (needsContactUpgrade) {
        const updated = {
          ...parsed,
          address: DEFAULT_WEBSITE_CONTENT.address,
          phone: DEFAULT_WEBSITE_CONTENT.phone,
          whatsapp: DEFAULT_WEBSITE_CONTENT.whatsapp,
          email: DEFAULT_WEBSITE_CONTENT.email,
          officeHours: DEFAULT_WEBSITE_CONTENT.officeHours,
          mapsUrl: DEFAULT_WEBSITE_CONTENT.mapsUrl,
        };
        db.prepare('UPDATE website_content SET content_json = ?, updated_at = ? WHERE id = 1').run(
          JSON.stringify(updated),
          now
        );
      }
    } catch {
      // ignore malformed JSON
    }
  }

  const insertModule = db.prepare(
    `INSERT OR IGNORE INTO module_settings (module_key, name, description, is_enabled, allowed_roles_json, permissions_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  for (const mod of DEFAULT_MODULES) {
    insertModule.run(
      mod.key,
      mod.name,
      mod.description,
      mod.is_enabled,
      JSON.stringify(mod.allowed_roles),
      JSON.stringify({admin: 'full', teacher: 'assigned', student: 'own', parent: 'linked'}),
      now
    );
  }

  const tplCount = (db.prepare('SELECT COUNT(*) as c FROM birthday_templates').get() as {c: number}).c;
  if (tplCount === 0) {
    const insertTpl = db.prepare(
      `INSERT INTO birthday_templates (id, name, accent_color, greeting_text, background_url, is_default, created_by, created_at)
       VALUES (?, ?, ?, ?, '', ?, 'system', ?)`
    );
    insertTpl.run(
      'btpl_classic',
      'GTC Aurora Classic',
      '#39C95A',
      'Wishing you a joyful birthday filled with curiosity, confidence, and bright academic achievements ahead!',
      1,
      now
    );
    insertTpl.run(
      'btpl_charcoal',
      'GTC Scholar Gold & Charcoal',
      '#171717',
      'Warmest birthday wishes from everyone at Geetha Tuition Centre. May this year bring clarity, growth, and success!',
      0,
      now
    );
    insertTpl.run(
      'btpl_crimson',
      'GTC Honours Celebration',
      '#A31C1B',
      'Happy Birthday! Keep striving for conceptual clarity and academic excellence every single day.',
      0,
      now
    );
  }
}

export function logAudit(params: {
  action: string;
  module: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  targetId?: string;
  details?: Record<string, unknown>;
}): void {
  db.prepare(
    `INSERT INTO audit_logs (id, action, module, actor_id, actor_name, actor_role, target_id, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    uid('aud'),
    params.action,
    params.module,
    params.actorId,
    params.actorName,
    params.actorRole,
    params.targetId || '',
    JSON.stringify(params.details || {}),
    nowIso()
  );
}

export function pushNotification(params: {
  recipientRole: string;
  recipientUserId?: string;
  title: string;
  message: string;
  linkModule?: string;
}): void {
  db.prepare(
    `INSERT INTO notifications (id, recipient_role, recipient_user_id, title, message, link_module, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    uid('ntf'),
    params.recipientRole,
    params.recipientUserId || '',
    params.title,
    params.message,
    params.linkModule || '',
    nowIso()
  );
}

export function computeGrade(percentage: number): string {
  const row = db.prepare('SELECT grading_rules_json FROM institution_settings WHERE id = 1').get() as
    | {grading_rules_json: string}
    | undefined;
  const rules: Array<{min: number; max: number; grade: string}> = row
    ? JSON.parse(row.grading_rules_json)
    : DEFAULT_GRADING_RULES;
  for (const r of rules) {
    if (percentage >= r.min && percentage <= r.max) {
      return r.grade;
    }
  }
  return percentage >= 90 ? 'A+' : percentage < 35 ? 'Needs Improvement' : 'C';
}
