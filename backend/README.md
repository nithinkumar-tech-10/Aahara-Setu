# AaharSetu backend

FastAPI service for the Next.js client. The saved waste model, model feature list, training CSV, recipe CSV, and training script are kept flat in `backend/ml/`. The copies came from `AaharSetu-Original-Files/`; that source folder remains untouched. Startup stops with a readable error if a required runtime file is missing.

## Layout

- `app/`: FastAPI routes, Firebase token checks, calculations, and validation
- `ml/`: saved model and source data files (flat; no `models/` subfolder)
- `scripts/evaluate.py`: scores the saved model on a deterministic held-out split; it does not train a model
- `scripts/seed.py`: clearly marked emulator sample records
- `firestore.rules`: client access rules; the backend uses the Firebase Admin SDK

## Local emulator setup (Windows cmd)

Install Java and the Firebase CLI, then open one `cmd.exe` window:

```cmd
cd /d C:\Users\NITHIN\Downloads\FOOD\backend
copy .env.example .env
firebase emulators:start --only auth,firestore,storage --project demo-aaharsetu --config firebase.json
```

In a second `cmd.exe` window, set up and run the API:

```cmd
cd /d C:\Users\NITHIN\Downloads\FOOD\backend
py -3.11 -m venv .venv
.venv\Scripts\activate.bat
python -m pip install -r requirements.txt
copy .env.example .env
set FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
set FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
set FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199
uvicorn app.main:app --reload --env-file .env --host 127.0.0.1 --port 8000
```

For sample records, run in another activated backend window:

```cmd
cd /d C:\Users\NITHIN\Downloads\FOOD\backend
.venv\Scripts\activate.bat
python scripts\seed.py
```

## Connect the existing frontend

Set the following in `frontend/.env.local`, then restart Next.js:

```text
NEXT_PUBLIC_USE_MOCK=0
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
```

For a real Firebase project, remove `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` and set `NEXT_PUBLIC_FIREBASE_API_KEY` to the public Firebase web API key. Real service-account credentials belong in the server environment and must not be committed.

The frontend's prediction adapter calls `POST /predict-waste` and `POST /grocery-list` with the Firebase ID token. Both endpoints require the provider role. `GET /dishes` returns the 100 recipes from the CSV, including each recipe's model support status.

## Model files and training

The saved model is already present, so **do not retrain it** for normal startup. If a required file needs to be recopied, use Command Prompt from the backend directory:

```cmd
copy AaharSetu-Original-Files\food_waste_model.pkl ml\food_waste_model.pkl
copy AaharSetu-Original-Files\model_features.pkl ml\model_features.pkl
copy AaharSetu-Original-Files\food_waste_training_dataset.csv ml\food_waste_training_dataset.csv
copy AaharSetu-Original-Files\indian_food_ingredient_breakdown_100.csv ml\indian_food_ingredient_breakdown_100.csv
copy AaharSetu-Original-Files\train.py ml\train.py
```

Only if `ml\food_waste_model.pkl` is missing, and after activating the backend virtual environment, recreate the model from the training CSV:

```cmd
cd /d C:\Users\NITHIN\Downloads\FOOD\backend\ml
..\.venv\Scripts\python.exe train.py
cd ..
```

## Run and evaluate on Windows

From Command Prompt, start the API after the Firebase emulators are running and the required `ml` files are present:

```cmd
cd /d C:\Users\NITHIN\Downloads\FOOD\backend
.venv\Scripts\activate.bat
uvicorn app.main:app --reload --env-file .env --host 127.0.0.1 --port 8000
```

In another activated backend Command Prompt, run the held-out evaluation:

```cmd
cd /d C:\Users\NITHIN\Downloads\FOOD\backend
.venv\Scripts\activate.bat
python scripts\evaluate.py
```

The evaluator uses the saved artifact and the same 80/20 split (`random_state=42`) and one-hot feature construction as `ml\train.py`; it does not retrain. The results are MAE and R-squared for both the saved model and the clipped `preparation_kg - expected_demand` baseline. The source data is simulated, so these scores are not real-world accuracy guarantees.

## Tests

From `backend` with the virtual environment active:

```cmd
python -m pytest -q
python scripts\evaluate.py
```

## What is simulated

The supplied waste training dataset is simulated; every waste result reports that fact. The image route is a low-reliability Pillow/HSV colour check in test mode. It only reports visible colour patterns, needs human confirmation, and is not a food-safety certification. No external AI service is called.

## Billing and scope

The emulator workflow requires no paid Firebase service. A real Firebase project needs Cloud Storage enabled and may require the Blaze plan. SMS and push messages are out of scope; notification delivery remains a no-op interface. The log is tamper-evident and supports FSSAI-aligned traceability.
