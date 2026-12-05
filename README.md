# AaharSetu

**AaharSetu** is a food-waste prevention and safe surplus-food rescue platform that helps kitchens (hotels, hostels, restaurants, caterers) predict daily food waste and dispatch safe surplus meals within a 2.5-hour window to nearby verified receivers (NGOs, Anathalayas / Orphanages, Old Age Homes).

## Tech Stack
- **Frontend:** Next.js 14 (App Router, React `.jsx`, Tailwind CSS)
- **Backend:** FastAPI (Python), Firebase Auth, Cloud Firestore, Firebase Storage
- **ML & AI:** scikit-learn waste prediction models (`backend/ml/`), Google Gemini REST API (server-side voice/text form-fill & tray photo inspection)

## Running Locally (Windows `cmd`)

### 1. Environment Setup
- Copy `frontend\.env.example` to `frontend\.env.local` and add your server-side `GEMINI_API_KEY` (and optional `GEMINI_MODEL`, e.g. `gemini-2.5-flash`) inside `frontend\.env.local`. Never prefix `GEMINI_API_KEY` with `NEXT_PUBLIC_`.
- Copy `backend\.env.example` to `backend\.env` and configure your Firebase project or emulator settings.

### 2. Start the Backend
```cmd
cd /d C:\Users\NITHIN\Downloads\FOOD\backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 3. Start the Frontend
```cmd
cd /d C:\Users\NITHIN\Downloads\FOOD\frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

## Important Disclaimers
- **Waste Prediction Model:** The ML waste prediction model in `backend/ml/` is trained on simulated kitchen data and provides planning estimates only.
- **Image Check:** The tray photo inspection (`/api/image-check`) is a visual estimate only—it cannot detect bacteria, toxins, or internal spoilage and is **not** a food-safety certification.
