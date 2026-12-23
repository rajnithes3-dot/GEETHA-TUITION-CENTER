# Geetha Tuition Centre (GTC) — Zero-Cost Free-Tier Limits, Testing & Maintenance Guide

> **Important Honesty Notice:** No cloud provider guarantees that a free tier will remain permanently free forever. Always monitor usage in the Firebase Console and GitHub Billing dashboards. Free-tier quotas, features, and pricing policies can change at any time.

---

## 1. Free-Tier Services & Possible Charges

| Service | Plan Used | Typical Free-Tier Limits (verify current pricing) | Possible Charges / Gotchas |
| --- | --- | --- | --- |
| **Firebase Authentication** | Spark (Free) | Google Sign-In works without billing | SMS/phone OTP has strict limits and can incur charges on Blaze |
| **Cloud Firestore** | Spark (Free) | Daily capped reads/writes/real-time pushes (reset midnight Pacific); no credit card on Spark | Requests fail with `"Quota exceeded"` once daily cap is hit. Upgrading to Blaze enables pay-as-you-go billing. |
| **Firebase Hosting** | Spark (Free) | Serves static SPA (`dist/`) on a free `*.web.app` HTTPS URL within storage/bandwidth caps | Excess bandwidth requires upgrading; Express/SQLite server (`server.ts`) is **not** hosted on static Firebase Hosting |
| **GitHub Free** | Free | Free private/public repositories for source code version control | Large media/CI minutes above free allowance |
| **Client-Side PDFs (`jsPDF`)** | MIT (₹0) | Unlimited local PDF generation for Progress Cards, Rank Cards, Certificates & Birthday Cards | Zero server cost |
| **WhatsApp / Phone / Email Links** | Native URI (`wa.me`, `tel:`, `mailto:`) | Zero API fees | Opens user's installed app instead of paid automated SMS/email gateways |

*Official Firebase Pricing Reference:* https://firebase.google.com/pricing#cloud-firestore

---

## 2. Spark-Plan Optimization Rules Applied in GTC
- **Zero Cloud Functions required** (keeps project eligible for Spark Free Plan without Blaze billing).
- **Bounded queries (`limit(20–50)`)** and cursor pagination (`fetchCollectionPage` in `src/services/firebase/firestore.ts`).
- **No base64 image blobs** stored inside Firestore 1 MB documents (URLs/paths only).
- **Single Firebase initialization** (`src/services/firebase/config.ts`) preventing duplicate SDK connections.
- **No background polling loops** or `onSnapshot` writes.
- **CSV & JSON backup exports** generated directly on demand in the browser / Admin panel.

---

## 3. GitHub Setup Steps (Zero Secrets)
1. Confirm `.gitignore` excludes `node_modules/`, `dist/`, `.env*`, `data/`, `*.db*`, `uploads/`, and `*.log`.
2. Initialize Git (if not already connected via AI Studio's GitHub panel):
   ```bash
   git init
   git add .
   git commit -m "Organize GTC zero-cost management system"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. Verify `.env` and `data/gtc.db` do **not** appear in your GitHub repository.

---

## 4. Testing Checklist
- [ ] **Public Site (`index.html`)**: Home, About Us, Courses & Classes, Admissions, Announcements, Gallery, Contact Us load cleanly on mobile, tablet & desktop.
- [ ] **Official Contact Details**: Clickable `+91 9578145092`, WhatsApp enquiry link, `geethatuitoncenter@gmail.com`, `6:00 PM – 8:30 PM`, Kalapatti, Coimbatore Google Maps link work.
- [ ] **Online & Offline Tuition Info**: Both classroom and hybrid/digital portal sections display clearly on Home.
- [ ] **Admissions Form**: Validates inputs, rejects missing declaration/subjects, generates an application code, and syncs `Pending` status to Firestore.
- [ ] **Admin Security**: Unauthenticated users cannot read/list private collections (`users`, `students`, `teachers`, `attendance`, `marks`, `progress_cards`, `leave_requests`, `certificates`, `admissions`, `admission_applications`, `audit_logs`, `sync_snapshots`).
- [ ] **Admin CRUD**: Edit & Delete confirmations work across all modules and log audit records.
- [ ] **Backup & Export**: Both **Create & Download Backup (JSON)** and **Export Students CSV** download valid files.
- [ ] **Firestore Rules**: `npx eslint firestore.rules` passes with zero errors.
- [ ] **Production Build**: `npm run lint` and `npm run build` succeed with zero errors and produce `dist/index.html`, `dist/sw.js`, and `dist/manifest.webmanifest`.

---

## 5. Ongoing Maintenance Guide
- **Monthly:** Download a full JSON backup and CSV student export from **Admin → Database & Audits**.
- **Term / Year End:** Update Academic Year (`2026–2027` → next year) in **Admin → Master Control & Logo**, archive old batches (never delete prematurely), and verify Firestore rules before adding new features.
- **Security Review:** Periodically review `firestore.rules` and `audit_logs` to ensure only authorized Admin emails retain write permissions.
