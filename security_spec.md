# GTC Firestore Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Data Invariants & Relationship Mapping
- **Master Source of Truth for Admin Access**: A caller is an Admin ONLY if `request.auth != null`, `request.auth.token.email_verified == true`, AND either:
  1. `request.auth.token.email == 'rajnithes3@gmail.com'` (bootstrapped GTC owner email), OR
  2. `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`.
- **PII Isolation**: `/students/{studentId}`, `/admissions/{applicationId}`, `/admins/{adminUid}`, and `/sync_snapshots/{snapshotId}` MUST NEVER be publicly readable or readable by unrelated authenticated users.
- **Public Read Boundaries**: Only `/public_site/{docId}`, `/classes/{classId}` (where `status == 'active'`), `/modules/{moduleKey}`, and `/announcements/{announcementId}` (STRICTLY where `isPublic == true && status == 'Published'`) allow unauthenticated reads.
- **Strict Timestamps & Keys**: Every write validates exact key sets (`hasAll` + `hasOnly`), string/integer bounds, regex document IDs (`isValidId`), and `request.time` server timestamps.
- **Terminal State Locking**: Once an `/admissions/{applicationId}` reaches `status == 'Enrolled'` or `'Rejected'`, non-admin mutations are impossible (and all admission updates are restricted to verified Admins).

## 2. The "Dirty Dozen" Attack Payloads (Must All Return `PERMISSION_DENIED`)
1. **Unverified Admin Email Spoof**: Caller claims email `rajnithes3@gmail.com` with `email_verified: false` attempting `set` on `/public_site/config`.
2. **Self-Assigned Admin Escalation**: Non-admin authenticated user attempting `create` on `/admins/{theirUid}` with `role: 'admin'`.
3. **Shadow Field Injection on Student**: Admin attempting `create` on `/students/stu_1` with an extra ghost key `isSuperAdmin: true`.
4. **ID Poisoning Attack**: Admin attempting `create` on `/classes/../../etc$bad!id` or a 200-char document ID.
5. **PII Blanket Read on Students**: Authenticated non-admin user attempting `list` or `get` on `/students/stu_1` where `ownerUid != request.auth.uid`.
6. **PII Read on Admissions**: Unauthenticated or non-admin user attempting `get` or `list` on `/admissions/adm_1`.
7. **Status Forgery on Public Admission Create**: Public applicant attempting `create` on `/admissions/adm_2` with `status: 'Approved'` instead of `'Pending'`.
8. **Backdated Timestamp Spoofing**: Admin attempting `create` on `/classes/cls_1` with a client-forged `updatedAt` instead of `request.time`.
9. **Oversized String DoW Attack**: Public applicant attempting `create` on `/admissions/adm_3` with a 10,000-character `studentName`.
10. **Non-Public Announcement Scraping**: Unauthenticated client attempting `get` or `list` on `/announcements/ann_internal` where `isPublic == false` or `status == 'Draft'`.
11. **Value Poisoning on Update**: Caller attempting `update` on `/modules/attendance` setting `isEnabled: "yes"` (string instead of bool).
12. **Unmapped Collection Write**: Any user (even Admin) attempting write on `/unregistered_collection/doc1` — blocked by global default-deny `match /{document=**}`.
