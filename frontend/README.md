# AaharSetu Frontend

Food waste reduction and safe surplus redistribution platform — **Emerald Minimal SaaS** frontend built strictly with static HTML5 (`public/index.html`), Next.js 14 App Router (plain JavaScript), and Tailwind CSS 3.4.

## How `/` Serves the HTML Page
- `next.config.js` configures a rewrite from `/` to `/index.html`, so visiting `http://localhost:3000/` serves the zero-JS static HTML5 landing page (`public/index.html`).
- Its stylesheet (`public/landing.css`) is built from `styles/landing.css` using the shared `tailwind.config.js` via `npm run build:landing` (run automatically by `predev` and `prebuild`).
- Both forms on `public/index.html` use native HTML5 validation and submit via `GET` to the Next.js `/thanks` page.
- For the full app, run `npm run dev` and open `http://localhost:3000`. A static preview can display the landing page, but it cannot serve the `/login`, provider, receiver, or `/thanks` routes itself.

## Mock Mode & Swapping to a Real Backend
- All data access goes through `/lib/api/index.js` (`predictWaste`, `getGroceryList`, `createDonation`, `listDonations`, `acceptDonation`, `verifyHandover`, `getProfile`, `updateProfile`, `registerProvider`, `registerReceiver`, `login`, `logout`).
- When `NEXT_PUBLIC_USE_MOCK=1` (default), `/lib/mock/adapter.js` handles persistence in `localStorage` and displays clearly labelled `"Sample data"` / `"Estimate"` chips.
- To connect a real backend later, implement a REST adapter with the same JSDoc signatures and swap it inside `/lib/api/index.js` without modifying any page components.

## Running Locally

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the landing page, or [http://localhost:3000/login](http://localhost:3000/login) for the two-portal chooser.

## Connect Firebase locally

The frontend defaults to mock data. To use the FastAPI backend with Firebase emulators:

1. Install the Firebase CLI and a Java JDK (required by Firestore and Storage emulators).
2. In PowerShell, start the emulators from the `backend` folder:

   ```powershell
   cd ..\backend
   Copy-Item .env.example .env
   firebase emulators:start --only auth,firestore,storage --project demo-aaharsetu --config firebase.json
   ```

3. In another PowerShell window from the repository root, run `Copy-Item frontend\.env.example frontend\.env.local`. Keep the emulator values shown in that file.
4. Start the API from `backend` using the Python environment steps in [backend/README.md](../backend/README.md), then restart the frontend with `npm run dev` from `frontend`.

The frontend uses Firebase Auth's email/password REST endpoints; the backend verifies Firebase ID tokens and writes profiles to Firestore. Receiver document uploads use Cloud Storage. Keep the Firebase project ID the same in the emulator command and `backend/.env`.

## Connect a real Firebase project

Create a Firebase project and Web app, enable Email/Password in Authentication, create a Firestore database and a Storage bucket, then configure:

- `frontend/.env.local`: set `NEXT_PUBLIC_USE_MOCK=0`, `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000`, and `NEXT_PUBLIC_FIREBASE_API_KEY` to the Web app's Firebase API key. Remove `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST`.
- `backend/.env`: set `USE_FIREBASE_EMULATORS=0`, `FIREBASE_PROJECT_ID` to the project ID, `FIREBASE_STORAGE_BUCKET` to the exact bucket name, and `FRONTEND_ORIGIN=http://localhost:3000`. Provide `GOOGLE_APPLICATION_CREDENTIALS` pointing to a service account JSON kept outside the repository, or use another supported Application Default Credentials setup.
- From `backend`, deploy the rules with `firebase deploy --only firestore:rules,storage --project YOUR_PROJECT_ID`.

Do not commit service account credentials. Firebase web API keys identify the project and are intended for client configuration; authorization must still be enforced by Firebase Security Rules and the backend. Cloud Storage for Firebase currently requires the Blaze plan, even if usage remains within no-cost allowances.

**Backend data requirement:** this repository currently has no `backend/ml/` directory. The API loads model and ingredient files at startup, so the files listed in [backend/README.md](../backend/README.md) must be supplied before the API can start and serve the app.

## CSV to JSON Dishes Script
Place `indian_food_ingredient_breakdown_100.csv` in `data/` and run:

```bash
cd frontend
node scripts/csv-to-json.mjs
```

## Voice + AI Form Fill (`/provider/donate`)
- Get a free Gemini API key at https://aistudio.google.com/apikey.
- Add `GEMINI_API_KEY` (and optional `GEMINI_MODEL=gemini-2.5-flash`) to `frontend/.env.local` (never use `NEXT_PUBLIC_`), then restart `npm run dev` or `npm run build` + `npm run start`.
- **Browser Support**: Web Speech API (`SpeechRecognition`) works best in Chrome and Edge. Browsers without speech recognition (such as Firefox) automatically fall back to typing in the description box.
- **Privacy**: Your typed or transcribed text is sent to Google's Gemini API to fill the form; audio is processed by your browser's speech service. Always review all fields before clicking Send Alert.

## AI Image Check (`/provider/donate`)
- Uses `GEMINI_API_KEY` and `GEMINI_MODEL` on the server (`POST /api/image-check`) to inspect a resized JPEG/PNG tray photo (max 1024 px on the longest side, up to 4 MB).
- **What it does**: Checks only for visible surface signs such as mold-like patches, slime, strong discoloration, crusting, or liquid separation, and gates dispatch (`UNSAFE` blocks donation, `UNCLEAR` requires retaking in good light, `CAUTION` requires manual inspection confirmation).
- **What it does not do**: It is a visual estimate only—it cannot detect bacteria, toxins, temperature, or internal spoilage, and is not a food-safety check or certification.
- **Privacy**: Photos are sent to Google's Gemini API for analysis and are not stored or logged by AaharSetu.
- Set `NEXT_PUBLIC_DEMO_CONTROLS=1` in `frontend/.env.local` only if you want simulated `Demo controls` buttons (`Caution` / `Spoiled`) visible.

## Two-Tab Provider & Receiver Verification Checklist
1. Open Tab 1 at `http://localhost:3000/provider/login` and sign in as a Food Provider.
2. Open Tab 2 at `http://localhost:3000/receiver/login` and sign in as a Receiver (note: in real backend mode, the receiver account must have `verificationStatus: "verified"` in Firestore).
3. In Tab 1 (`/provider/donate`), fill a dish, run image check, and click **Send alert to nearby receivers**.
4. In Tab 2 (`/receiver/donations`), the new offer appears automatically within 5 seconds (or immediately on clicking **Refresh**). Click **Accept Pickup** to generate the 4-digit OTP.
5. In Tab 1 (`/provider/donate`), the offer updates to **Accepted** within 5 seconds; enter the 4-digit OTP and click **Verify Handover**.
