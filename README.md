# Fundi Kijanjani — Mwongozo wa Kufungua ZIP na Kuendesha Mradi

Mradi huu wa **Fundi Kijanjani** (HTML5, CSS3, Vanilla JavaScript ES6+ na Firebase) uko tayari kufunguliwa (extract) na kuendeshwa mara moja.

## Yaliyomo Kwenye Faili la ZIP
- **Kurasa za HTML (12):** `index.html`, `find-technician.html`, `technician-profile.html`, `technician-register.html`, `customer-register.html`, `login.html`, `service-request.html`, `customer-dashboard.html`, `technician-dashboard.html`, `admin-dashboard.html`, `privacy.html`, `terms.html`.
- **Faili za CSS (`css/`):**
  - `css/style.css` — Muonekano mkuu, rangi (royal blue/navy/white), dark mode, cards, fomu na footer.
  - `css/responsive.css` — Mpangilio wa simu, tablet na desktop.
  - `css/dashboard.css` — Mpangilio wa dashboard za Mteja, Fundi na Admin.
- **Faili za JavaScript (`js/`):** Moduli za ES6 za Firebase, uthibitishaji (auth), database, utafutaji, maombi, maoni, arifa na kurasa zote.
- **Folda ya `dist/`:** Toleo tayari la production lenye HTML, CSS na JS zilizokwishajengwa (compiled).
- **Backend / Firebase:** `firebase-applet-config.json`, `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`, na `functions/`.

## Hatua za Kufungua na Kuendesha (Kompyuta)
1. **Extract ZIP:** Bonyeza kulia faili la ZIP -> **Extract All** (Windows) au `unzip fundi-kijanjani-ready.zip` (Mac/Linux).
2. **Fungua kwenye VS Code au Terminal:**
   ```bash
   cd fundi-kijanjani
   npm install
   ```
3. **Endesha kwa majaribio (Development Server):**
   ```bash
   npm run dev
   ```
   Fungua anwani itakayoonekana (mfano `http://localhost:3000`).
4. **Jenga upya baada ya mabadiliko (Production Build):**
   ```bash
   npm run build
   ```
5. **Kuweka hewani (Firebase Hosting):**
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy --only firestore:rules,firestore:indexes,storage,hosting
   ```

## Vidokezo Muhimu
- **Usifungue HTML kwa double-click (`file://`):** Kwa sababu mradi unatumia ES6 modules (`type="module"`) na Firebase SDK, tumia `npm run dev`, `npx serve dist`, au kiendelezi cha **Live Server** kwenye VS Code.
- **CSS tayari:** Faili zote za CSS ziko kwenye `css/` (za kuhariri) na zimeshajengwa kwenye `dist/assets/` (za production).
- Kwa mipangilio ya ziada ya Firebase Console (kuwasha Email/Password, Storage na Cloud Functions), soma `DEPLOYMENT.md`.
