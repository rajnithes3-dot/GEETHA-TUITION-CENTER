# Geetha Tuition Centre (GTC) — VS Code Setup & Zero-Cost Deployment Guide

This guide explains how to run, customize, and host the **Geetha Tuition Centre (GTC) Management System** independently in VS Code on a **₹0 (free-tier)** setup.

---

## 1. Prerequisites
Install these free tools on your computer:
1. **Node.js (LTS v20 or newer)** — https://nodejs.org
2. **Visual Studio Code** — https://code.visualstudio.com
3. *(Optional for Firebase CLI deployment)* **Firebase CLI**:
   ```bash
   npm install -g firebase-tools
   ```

---

## 2. Running Locally in VS Code
1. Open the extracted `GTC-MANAGEMENT-SYSTEM` folder in VS Code.
2. Open the VS Code integrated terminal (`Ctrl + \``).
3. Copy the environment template:
   ```bash
   cp .env.example .env
   ```
4. Install dependencies:
   ```bash
   npm install
   ```
5. Start the full-stack GTC server (Express API + SQLite database + React Vite frontend on port `3000`):
   ```bash
   npm run dev
   ```
6. Open your browser at:
   **http://localhost:3000**

---

## 3. Building for Production
To verify TypeScript types and generate the production `dist/` bundle (including the installable PWA `sw.js` and `manifest.webmanifest`):
```bash
npm run lint
npm run build
```

To run the production Express server locally:
```bash
NODE_ENV=production npm start
```

---

## 4. Connecting Your Own Firebase Project (Spark Free Plan — ₹0)
The app uses a **single centralized Firebase initialization** in `src/services/firebase/config.ts`.

1. Go to https://console.firebase.google.com and create a Firebase project on the **Spark (Free)** plan (no credit card or billing required).
2. Enable **Authentication → Sign-in method → Google**.
3. Create a **Cloud Firestore** database in production mode.
4. Register a **Web App** in Firebase Project Settings and copy its config keys into your `.env` file:
   ```env
   VITE_FIREBASE_API_KEY="your-api-key"
   VITE_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
   VITE_FIREBASE_PROJECT_ID="your-project-id"
   VITE_FIREBASE_STORAGE_BUCKET="your-project.firebasestorage.app"
   VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
   VITE_FIREBASE_APP_ID="your-app-id"
   VITE_FIREBASE_DATABASE_ID="(default)"
   ```
5. Deploy security rules and indexes from the project root:
   ```bash
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules,firestore:indexes
   ```

---

## 5. Free Hosting Options (₹0 Budget)

### Option A — Firebase Hosting (Static Frontend + PWA)
Deploy the built frontend (`dist/`) directly to your free `*.web.app` HTTPS URL:
```bash
npm run build
firebase deploy --only hosting
```
> **Note:** Firebase Hosting on the Spark free plan serves static frontend files (`dist/`). The Express + SQLite API (`server.ts`) requires a Node.js host if you want the full Express backend hosted alongside Firebase.

### Option B — Full-Stack Node.js Hosting (Express + SQLite + Frontend)
Deploy the repository directly to any free-tier Node.js hosting provider (e.g., Render Free Web Service, Railway Free Trial, or Fly.io):
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Port:** `3000` (reads `process.env.PORT` automatically)

---

## 6. Installing GTC as a Mobile App (PWA)
Once hosted on HTTPS:
- **Android (Chrome):** Open the GTC URL → tap the **Install App** banner (or Chrome menu → *Add to Home screen*).
- **iPhone / iPad (Safari):** Tap **Share** → *Add to Home Screen*.

---

## 7. Official GTC Contact Details
- **Phone / WhatsApp:** +91 9578145092
- **Email:** geethatuitoncenter@gmail.com
- **Tuition Timings:** 6:00 PM – 8:30 PM
- **Location:** Kalapatti, Coimbatore, Tamil Nadu, India
