import {
  collection,
  doc,
  documentId,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  where,
  writeBatch,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import {apiFetch} from '../api';
import {auth, db, handleFirestoreError, OperationType} from './config';

function sanitizeId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return clean || 'doc_default';
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  return String(val ?? fallback).trim().slice(0, maxLen);
}

// Spark-plan free-tier pagination helper (bounded reads with deterministic cursor)
export async function fetchCollectionPage(
  collectionName: string,
  pageSize = 25,
  cursorDoc?: QueryDocumentSnapshot | null
): Promise<{items: Array<Record<string, unknown>>; lastDoc: QueryDocumentSnapshot | null; hasMore: boolean}> {
  const safeLimit = Math.max(1, Math.min(pageSize, 50));
  const constraints = cursorDoc
    ? [orderBy(documentId()), startAfter(cursorDoc), limit(safeLimit)]
    : [orderBy(documentId()), limit(safeLimit)];
  try {
    const snap = await getDocs(query(collection(db, collectionName), ...constraints));
    const items = snap.docs.map((d) => ({id: d.id, ...d.data()}));
    const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return {items, lastDoc, hasMore: snap.docs.length === safeLimit};
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

// Real-time bounded listener for Public Site Config
export function subscribePublicSiteConfig(
  onData: (data: Record<string, unknown> | null) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const path = 'public_site/config';
  return onSnapshot(
    doc(db, 'public_site', 'config'),
    (snap) => {
      onData(snap.exists() ? (snap.data() as Record<string, unknown>) : null);
    },
    (error) => {
      if (onError) {
        onError(error);
        return;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

// Real-time bounded listener for Public Published Announcements (Spark-plan bounded)
export function subscribePublicAnnouncements(
  onData: (items: Array<Record<string, unknown>>) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const path = 'announcements';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    where('status', '==', 'Published'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({id: d.id, ...d.data()})));
    },
    (error) => {
      if (onError) {
        onError(error);
        return;
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// Sync public online admission application metadata directly to Firestore (both active collections)
export async function syncAdmissionToFirestore(params: {
  applicationCode: string;
  studentName: string;
  applyingClass: string;
  parentName: string;
  parentMobile: string;
}): Promise<void> {
  const docId = sanitizeId(params.applicationCode);
  const payload = {
    applicationCode: docId.slice(0, 48),
    studentName: clampStr(params.studentName, 120),
    applyingClass: clampStr(params.applyingClass, 60),
    parentName: clampStr(params.parentName, 120),
    parentMobile: clampStr(params.parentMobile, 24),
    status: 'Pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admissions', docId), payload);
    batch.set(doc(db, 'admission_applications', docId), payload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admission_applications/${docId}`);
  }
}

export interface FirestoreSyncReport {
  snapshotId: string;
  syncedClasses: number;
  syncedStudents: number;
  syncedTeachers: number;
  syncedAnnouncements: number;
  syncedModules: number;
  verifiedReadBack: boolean;
  syncedAtIso: string;
}

export async function syncPublicSiteConfigToFirestore(): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Sign in with your verified Google Admin account to sync website settings to Firestore.');
  }
  const uid = sanitizeId(currentUser.uid);
  const boot = await apiFetch<{
    institution: {
      name: string;
      shortName: string;
      tagline: string;
      academicYear: string;
      logoUrl: string;
      logoVersion: number;
    };
    website: {
      heroTitle: string;
      heroSubtitle: string;
      phone?: string;
      whatsapp?: string;
      email?: string;
      officeHours?: string;
      address?: string;
      mapsUrl?: string;
    };
  }>('/api/bootstrap');

  const payload = {
    name: clampStr(boot.institution.name, 140, 'Geetha Tuition Centre'),
    shortName: clampStr(boot.institution.shortName, 24, 'GTC'),
    tagline: clampStr(boot.institution.tagline, 240),
    academicYear: clampStr(boot.institution.academicYear, 32, '2026–2027'),
    logoUrl: clampStr(boot.institution.logoUrl, 500),
    logoVersion: Math.max(1, Number(boot.institution.logoVersion || 1)),
    heroTitle: clampStr(boot.website.heroTitle, 200),
    heroSubtitle: clampStr(boot.website.heroSubtitle, 400),
    phone: clampStr(boot.website.phone, 40, '+91 9578145092'),
    whatsapp: clampStr(boot.website.whatsapp, 30, '919578145092'),
    email: clampStr(boot.website.email, 160, 'geethatuitoncenter@gmail.com'),
    officeHours: clampStr(boot.website.officeHours, 120, '6:00 PM – 8:30 PM'),
    address: clampStr(boot.website.address, 240, 'Kalapatti, Coimbatore, Tamil Nadu, India'),
    mapsUrl: clampStr(boot.website.mapsUrl, 500),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'public_site', 'config'), payload);
    batch.set(doc(db, 'website_content', 'config'), payload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'public_site/config');
  }
}

// Full Admin-authorized sync from GTC centralized backend -> Production Firestore
// Spark-plan optimized: compact metadata only (no base64 blobs), strictly <= 450 ops per batch
export async function syncAllGtcToFirestore(): Promise<FirestoreSyncReport> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Sign in with your verified Google Admin account before syncing to production Firestore.');
  }

  const uid = sanitizeId(currentUser.uid);

  const [boot, stuRes, teaRes, annRes] = await Promise.all([
    apiFetch<{
      institution: {
        name: string;
        shortName: string;
        tagline: string;
        academicYear: string;
        logoUrl: string;
        logoVersion: number;
      };
      website: {
        heroTitle: string;
        heroSubtitle: string;
        phone?: string;
        whatsapp?: string;
        email?: string;
        officeHours?: string;
        address?: string;
        mapsUrl?: string;
      };
      classes: Array<{id: string; name: string; academic_year: string; description: string; status: string}>;
      sections?: Array<{id: string; class_id: string; name: string; status?: string}>;
      modules: Array<{key: string; name: string; isEnabled: boolean}>;
    }>('/api/bootstrap'),
    apiFetch<{students: Array<Record<string, string>>}>('/api/students'),
    apiFetch<{teachers: Array<Record<string, string>>}>('/api/teachers'),
    apiFetch<{announcements: Array<Record<string, unknown>>}>('/api/announcements'),
  ]);

  const batch = writeBatch(db);

  // 1. Public Site Config & Website Content mirror
  const sitePayload = {
    name: clampStr(boot.institution.name, 140, 'Geetha Tuition Centre'),
    shortName: clampStr(boot.institution.shortName, 24, 'GTC'),
    tagline: clampStr(boot.institution.tagline, 240),
    academicYear: clampStr(boot.institution.academicYear, 32, '2026–2027'),
    logoUrl: clampStr(boot.institution.logoUrl, 500),
    logoVersion: Math.max(1, Number(boot.institution.logoVersion || 1)),
    heroTitle: clampStr(boot.website.heroTitle, 200),
    heroSubtitle: clampStr(boot.website.heroSubtitle, 400),
    phone: clampStr(boot.website.phone, 40, '+91 9578145092'),
    whatsapp: clampStr(boot.website.whatsapp, 30, '919578145092'),
    email: clampStr(boot.website.email, 160, 'geethatuitoncenter@gmail.com'),
    officeHours: clampStr(boot.website.officeHours, 120, '6:00 PM – 8:30 PM'),
    address: clampStr(boot.website.address, 240, 'Kalapatti, Coimbatore, Tamil Nadu, India'),
    mapsUrl: clampStr(boot.website.mapsUrl, 500),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };
  batch.set(doc(db, 'public_site', 'config'), sitePayload);
  batch.set(doc(db, 'website_content', 'config'), sitePayload);

  // 2. Active Academic Classes & Sections
  const classes = (boot.classes || []).slice(0, 40);
  const validClassIds = new Set<string>();
  for (const c of classes) {
    const cid = sanitizeId(c.id);
    validClassIds.add(cid);
    batch.set(doc(db, 'classes', cid), {
      classId: cid,
      name: clampStr(c.name, 80),
      academicYear: clampStr(c.academic_year || boot.institution.academicYear, 32),
      description: clampStr(c.description, 300),
      status: c.status === 'archived' ? 'archived' : 'active',
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  }

  // 3. Teachers / Staff Directory (compact PII-safe record)
  const teachers = (teaRes.teachers || []).slice(0, 40);
  for (const t of teachers) {
    const tid = sanitizeId(t.id || 'teacher');
    batch.set(doc(db, 'teachers', tid), {
      teacherId: tid,
      staffCode: clampStr(t.staff_code || 'GTC-STF', 40),
      fullName: clampStr(t.full_name, 120),
      qualification: clampStr(t.qualification, 120),
      specialization: clampStr(t.specialization, 120),
      status: t.status === 'archived' ? 'archived' : 'active',
      ownerUid: '',
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  }

  // 4. Enrolled Students
  const students = (stuRes.students || []).slice(0, 200);
  for (const s of students) {
    const sid = sanitizeId(s.id);
    batch.set(doc(db, 'students', sid), {
      studentId: sid,
      studentCode: clampStr(s.student_code, 40, 'GTC-STU-0000'),
      rollNumber: sanitizeId(s.roll_number).slice(0, 40),
      fullName: clampStr(s.full_name, 120),
      className: clampStr(s.class_name || 'Class', 60),
      sectionName: clampStr(s.section_name || 'A', 40),
      academicYear: clampStr(s.academic_year || boot.institution.academicYear, 32),
      status: s.status === 'archived' ? 'archived' : 'active',
      ownerUid: '',
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  }

  // 5. Announcements
  const announcements = (annRes.announcements || []).slice(0, 40);
  const validAudiences = new Set(['Everyone', 'Public', 'Students', 'Parents', 'Teachers']);
  const validStatuses = new Set(['Draft', 'Published', 'Archived']);
  for (const a of announcements) {
    const aid = sanitizeId(String(a.id || 'ann'));
    const audience = validAudiences.has(String(a.audience)) ? String(a.audience) : 'Everyone';
    const status = validStatuses.has(String(a.status)) ? String(a.status) : 'Published';
    batch.set(doc(db, 'announcements', aid), {
      announcementId: aid,
      title: clampStr(a.title, 180, 'Announcement'),
      message: clampStr(a.message, 2000, 'Notice'),
      category: clampStr(a.category, 60, 'General'),
      audience,
      isPublic: Boolean(a.is_public),
      status,
      publishDate: clampStr(a.publish_date, 20, new Date().toISOString().slice(0, 10)),
      createdBy: uid,
      updatedAt: serverTimestamp(),
    });
  }

  // 6. Master Control Module Switches (synced to both /modules and /module_settings)
  const modules = (boot.modules || []).slice(0, 25);
  for (const m of modules) {
    const mKey = sanitizeId(m.key).slice(0, 64);
    const modPayload = {
      key: mKey,
      name: clampStr(m.name, 100),
      isEnabled: Boolean(m.isEnabled),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'modules', mKey), modPayload);
    batch.set(doc(db, 'module_settings', mKey), modPayload);
  }

  // 7. Verified Sync Checkpoint Snapshot & Audit Log Entry
  const snapshotId = sanitizeId(`sync_${Date.now()}`);
  batch.set(doc(db, 'sync_snapshots', snapshotId), {
    snapshotId,
    totalStudents: students.length,
    totalClasses: classes.length,
    totalTeachers: teachers.length,
    academicYear: clampStr(boot.institution.academicYear, 32, '2026–2027'),
    syncedBy: uid,
    syncedAt: serverTimestamp(),
  });

  const auditId = sanitizeId(`audit_sync_${Date.now()}`);
  batch.set(doc(db, 'audit_logs', auditId), {
    logId: auditId,
    action: 'FIRESTORE_FULL_SYNC',
    module: 'database_management',
    actorUid: uid,
    actorRole: 'admin',
    summary: clampStr(`Synced ${students.length} students, ${classes.length} classes, ${teachers.length} staff.`, 300),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_sync');
  }

  // Read-back verification directly from Firestore server
  let verifiedReadBack = false;
  try {
    const verifySnap = await getDocFromServer(doc(db, 'sync_snapshots', snapshotId));
    verifiedReadBack = verifySnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `sync_snapshots/${snapshotId}`);
  }

  return {
    snapshotId,
    syncedClasses: classes.length,
    syncedStudents: students.length,
    syncedTeachers: teachers.length,
    syncedAnnouncements: announcements.length,
    syncedModules: modules.length,
    verifiedReadBack,
    syncedAtIso: new Date().toISOString(),
  };
}
