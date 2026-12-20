# Fundi Kiganjani — Production Deployment & Configuration Guide

## 1. Architecture Overview
- **Frontend**: Pure HTML5, CSS3, and Vanilla JavaScript (ES6+ modules) bundled with Vite as a multi-page application (zero frontend frameworks).
- **Backend Services**: Firebase Authentication, Cloud Firestore (named database configured in `firebase-applet-config.json`), Firebase Storage, Firebase Cloud Functions (`functions/index.js`), and Firebase Hosting.
- **Security**: Hardened `firestore.rules` (Eight Pillars, PII split collections, terminal-state locking, verified 1:1 reviews, immutable audit logs) and `storage.rules` (image MIME type & 5 MB size limits).

## 2. Manual Firebase Console Configuration Required
Before opening to the general public:
1. **Authentication Providers**:
   - **Google Sign-In** is already enabled and works immediately.
   - To enable **Email/Password Registration, Login, and Password Reset**, go to:
     `Firebase Console → Authentication → Sign-in method → Enable Email/Password`.
2. **Firebase Storage**:
   - Enable Cloud Storage in Firebase Console and deploy `storage.rules`:
     ```bash
     firebase deploy --only storage
     ```
3. **Seed Official 13 Categories**:
   - Sign in as the bootstrapped admin (`magembemaduhu624@gmail.com`), open `admin-dashboard.html`, and click **Seed 13 Official Categories**.
4. **Cloud Functions (Requires Blaze Plan)**:
   - Set `FIRESTORE_DATABASE_ID` to your Firestore database ID (`ai-studio-5ba9b393-6aca-4dc0-baea-9cdfbbc88afd`) and run:
     ```bash
     cd functions && npm install
     firebase deploy --only functions
     ```
   - `aggregateTechnicianRating` automatically updates `ratingAvg` and `reviewCount` on technician documents whenever a review is submitted or moderated.

## 3. Deploying Rules, Indexes & Hosting
```bash
npm run build
firebase deploy --only firestore:rules,firestore:indexes,storage,hosting
```

## 4. Custom Domain & Backups
- Configure your custom domain under **Firebase Console → Hosting → Add custom domain** and verify DNS A/TXT records.
- Enable **Scheduled Firestore Backups** (Cloud Storage export or managed PITR) in **Google Cloud Console → Firestore → Backups**.

## 5. Testing Checklist
- Run ESLint security check: `npx eslint firestore.rules`
- Test all 20 workflows listed in the project brief against live Firebase (registration, login, verification, availability toggle, search/filters, service request, live messages, status tracking, notifications, verified reviews, admin panel, unauthorized access denial, mobile responsiveness).
