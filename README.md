# Geetha Tuition Centre (GTC) — Management System

Complete institutional website, 4-role academic management portal (Admin, Teacher, Student, Parent), centralized database, Firebase Firestore sync, PDF document engine, and installable PWA for **Geetha Tuition Centre (GTC)**, Kalapatti, Coimbatore, Tamil Nadu.

---

## Main Entry Points
- **`index.html`** — Main HTML entry file & PWA metadata.
- **`src/main.tsx`** — React application mount point.
- **`src/App.tsx`** — Top-level application shell, authentication gate, and portal router.
- **`server.ts`** — Full-stack Express + SQLite (WAL) API server and Vite middleware host (port `3000`).

---

## Project Structure
```text
GTC-MANAGEMENT-SYSTEM/
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── firebase.json
├── firestore.rules
├── firestore.indexes.json
├── storage.rules
├── .env.example
├── README.md
├── server.ts
├── server/
│   ├── auth.ts
│   ├── db.ts
│   ├── routesCore.ts
│   ├── routesAcademic.ts
│   └── routesAdminCrud.ts
├── deployment/
│   ├── deployment-guide.md
│   └── firebase.json
├── public/
│   ├── apple-touch-icon.png
│   ├── icon.svg
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   └── pwa-maskable-512x512.png
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css
    ├── assets/
    │   └── images/
    │       ├── gtc_classroom_learning_1796659774453.jpg
    │       ├── gtc_concept_study_1796659775387.jpg
    │       ├── gtc_default_emblem_1796659776315.jpg
    │       └── gtc_hero_campus_1796659773727.jpg
    ├── components/
    │   ├── ConfirmDialog.tsx
    │   ├── ErrorBoundary.tsx
    │   ├── GtcLogo.tsx
    │   ├── PWAInstallButton.tsx
    │   └── common/
    │       └── AccountSettingsPanel.tsx
    ├── contexts/
    │   └── AppContext.tsx
    ├── layouts/
    │   └── PortalLayout.tsx
    ├── pages/
    │   ├── public/PublicSite.tsx
    │   ├── auth/LoginPage.tsx
    │   ├── admin/
    │   │   ├── AdminPortal.tsx
    │   │   ├── AdminCoreViews.tsx
    │   │   └── AdminControlViews.tsx
    │   ├── teacher/TeacherPortal.tsx
    │   ├── student/StudentPortal.tsx
    │   └── parent/ParentPortal.tsx
    ├── modules/
    │   ├── announcements/AnnouncementsModule.tsx
    │   ├── attendance/
    │   │   ├── AttendanceRegisterModule.tsx
    │   │   └── StudentAttendanceView.tsx
    │   ├── birthdays/BirthdayModule.tsx
    │   ├── certificates/CertificatesModule.tsx
    │   ├── exams/ExamMarksModule.tsx
    │   ├── leaves/LeaveModule.tsx
    │   ├── materials/MaterialsModule.tsx
    │   └── results/StudentResultsModule.tsx
    ├── permissions/
    │   └── rbac.ts
    ├── routes/
    │   └── portalRoutes.ts
    ├── services/
    │   ├── api.ts
    │   ├── api/client.ts
    │   ├── firebase.ts
    │   ├── firestoreSync.ts
    │   ├── firebase/
    │   │   ├── config.ts
    │   │   ├── auth.ts
    │   │   ├── firestore.ts
    │   │   └── storage.ts
    │   └── pdf/index.ts
    ├── types/
    │   ├── gtc.ts
    │   └── index.ts
    └── utils/
        └── pdfGenerator.ts
```

---

## Quick Start in VS Code
```bash
cp .env.example .env
npm install
npm run dev
```
Open **http://localhost:3000** in your browser.

For production builds and independent zero-cost hosting instructions, see [`deployment/deployment-guide.md`](deployment/deployment-guide.md).

---

## Contact Geetha Tuition Centre
- **Phone / WhatsApp:** +91 9578145092
- **Email:** geethatuitoncenter@gmail.com
- **Tuition Timings:** 6:00 PM – 8:30 PM
- **Location:** Kalapatti, Coimbatore, Tamil Nadu, India
