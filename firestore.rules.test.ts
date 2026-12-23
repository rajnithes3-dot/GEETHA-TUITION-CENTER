/**
 * Phase 0 Security Rules Verification Suite — Dirty Dozen Payloads
 * Run against Firebase Emulator (`@firebase/rules-unit-testing`) when testing locally.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: {uid: string; email?: string; email_verified?: boolean} | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Admin Email Spoof',
    collectionPath: '/public_site/config',
    operation: 'create',
    auth: {uid: 'spoof1', email: 'rajnithes3@gmail.com', email_verified: false},
    payload: {name: 'Fake', shortName: 'FK', academicYear: '2026-2027', updatedBy: 'spoof1'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Self-Assigned Admin Privilege Escalation',
    collectionPath: '/admins/attacker1',
    operation: 'create',
    auth: {uid: 'attacker1', email: 'evil@example.com', email_verified: true},
    payload: {uid: 'attacker1', email: 'evil@example.com', fullName: 'Attacker', role: 'admin'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Student',
    collectionPath: '/students/stu_shadow',
    operation: 'create',
    auth: {uid: 'admin1', email: 'rajnithes3@gmail.com', email_verified: true},
    payload: {
      studentId: 'stu_shadow',
      studentCode: 'GTC-STU-9999',
      rollNumber: 'GTC999',
      fullName: 'Shadow Test',
      className: 'Class 9',
      academicYear: '2026–2027',
      status: 'active',
      updatedBy: 'admin1',
      ghostField: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Path Variable ID Poisoning',
    collectionPath: '/classes/bad$id!with*invalid#chars',
    operation: 'create',
    auth: {uid: 'admin1', email: 'rajnithes3@gmail.com', email_verified: true},
    payload: {classId: 'bad$id', name: 'Class X', academicYear: '2026–2027', status: 'active', updatedBy: 'admin1'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'PII Blanket Read on Students by Non-Owner',
    collectionPath: '/students/stu_1',
    operation: 'get',
    auth: {uid: 'other_user', email: 'other@example.com', email_verified: true},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'PII Read on Admissions by Unauthenticated Caller',
    collectionPath: '/admissions/adm_1',
    operation: 'list',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Status Forgery on Public Admission Create',
    collectionPath: '/admissions/adm_forged',
    operation: 'create',
    auth: null,
    payload: {
      applicationCode: 'GTC-ADM-9999',
      studentName: 'Test Student',
      applyingClass: 'Class 9',
      parentName: 'Test Parent',
      parentMobile: '9999999999',
      status: 'Approved',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Backdated Client Timestamp Spoofing',
    collectionPath: '/classes/cls_backdate',
    operation: 'create',
    auth: {uid: 'admin1', email: 'rajnithes3@gmail.com', email_verified: true},
    payload: {
      classId: 'cls_backdate',
      name: 'Class 1',
      academicYear: '2026–2027',
      status: 'active',
      updatedBy: 'admin1',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized String Denial-of-Wallet Payload',
    collectionPath: '/admissions/adm_huge',
    operation: 'create',
    auth: null,
    payload: {
      applicationCode: 'GTC-ADM-1001',
      studentName: 'A'.repeat(10000),
      applyingClass: 'Class 1',
      parentName: 'Parent',
      parentMobile: '9876543210',
      status: 'Pending',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Draft/Internal Announcement Scraping',
    collectionPath: '/announcements/ann_draft',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Module Update',
    collectionPath: '/modules/attendance',
    operation: 'update',
    auth: {uid: 'admin1', email: 'rajnithes3@gmail.com', email_verified: true},
    payload: {key: 'attendance', name: 'Attendance', isEnabled: 'yes', updatedBy: 'admin1'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unmapped Collection Write Blocked by Default Deny',
    collectionPath: '/unmapped_collection/doc1',
    operation: 'create',
    auth: {uid: 'admin1', email: 'rajnithes3@gmail.com', email_verified: true},
    payload: {foo: 'bar'},
    expected: 'PERMISSION_DENIED',
  },
];
