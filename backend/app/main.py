import io
import os
import secrets
import hashlib
import hmac
import json
import time
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

import numpy as np
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from PIL import Image

from . import auth
from .auth import current_user, require_role
from .errors import api_error
from .matching import geohash_neighborhood, haversine_km, is_expired, nearby_receivers, priority_score, radius_for_elapsed_minutes
from .notifications import notifications
from .ml import INGREDIENT_FILE, WasteModel
from .schemas import DonationInput, GroceryInput, PredictionInput
from .settings import settings
from .trace import append_trace, append_trace_tx

@asynccontextmanager
async def lifespan(_app):
    load_assets()
    yield


app = FastAPI(title="AaharSetu API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[settings.frontend_origin], allow_credentials=True,
                   allow_methods=["GET", "POST", "PATCH", "DELETE"], allow_headers=["Authorization", "Content-Type"])
model: WasteModel | None = None
_rate_windows: dict[tuple[str, str], list[float]] = {}


def load_assets():
    global model
    auth.firebase_app()
    model = WasteModel()


def store():
    return auth.db()


def role(user, expected):
    if user.get("role") != expected:
        raise api_error(403, "forbidden", f"This route requires the {expected} role.")


@app.exception_handler(Exception)
async def unexpected_error(_request, exc):
    from fastapi.responses import JSONResponse
    if hasattr(exc, "status_code"):
        detail = getattr(exc, "detail", None)
        return JSONResponse(status_code=exc.status_code, content=detail if isinstance(detail, dict) else {"error": {"code": "request_error", "message": str(detail)}})
    return JSONResponse(status_code=500, content={"error": {"code": "internal_error", "message": "An internal error occurred."}})


@app.exception_handler(HTTPException)
async def http_error(_request, exc):
    from fastapi.responses import JSONResponse
    if isinstance(exc.detail, dict) and isinstance(exc.detail.get("error"), dict):
        content = exc.detail
    else:
        content = {"error": {"code": "request_error", "message": str(exc.detail)}}
    return JSONResponse(status_code=exc.status_code, content=content, headers=exc.headers)


@app.exception_handler(RequestValidationError)
async def validation_error(_request, exc):
    from fastapi.responses import JSONResponse
    return JSONResponse(status_code=422, content={"error": {"code": "validation_error", "message": "The request fields are invalid."}})


def rate_limit(request, bucket_name, limit, period_seconds):
    now = time.monotonic()
    key = (bucket_name, request.client.host if request.client else "unknown")
    entries = [stamp for stamp in _rate_windows.get(key, []) if now - stamp < period_seconds]
    if len(entries) >= limit:
        raise api_error(429, "rate_limited", "Too many attempts. Please try again later.")
    entries.append(now)
    _rate_windows[key] = entries


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": model is not None}


@app.get("/model-info")
def model_info(_user=Depends(require_role("provider"))):
    if model is None:
        raise api_error(503, "model_unavailable", "Model assets have not loaded.")
    from scripts.evaluate import evaluate
    return {**model.info(), **evaluate(model.model)}


@app.get("/dishes")
def dishes(_user=Depends(require_role("provider"))):
    if model is None:
        raise api_error(503, "model_unavailable", "Model assets have not loaded.")
    return model.dishes()


@app.post("/predict-waste")
def predict_waste(payload: PredictionInput, _user=Depends(require_role("provider"))):
    if model is None:
        raise api_error(503, "model_unavailable", "Model assets have not loaded.")
    return model.predict(payload)


@app.post("/grocery-list")
def grocery_list(payload: GroceryInput, _user=Depends(require_role("provider"))):
    if model is None:
        raise api_error(503, "model_unavailable", "Model assets have not loaded.")
    return model.grocery(payload)


@app.get("/me")
@app.get("/profile")
def get_profile(user=Depends(current_user)):
    doc = store().collection("users").document(user["uid"]).get()
    if not doc.exists:
        raise api_error(404, "profile_not_found", "No profile is registered for this account.")
    profile = auth.public_profile(doc.id, doc.to_dict())
    if settings.demo_auto_verify and profile.get("role") == "receiver":
        profile["demoAutoVerified"] = True
    return profile


@app.patch("/profile")
def patch_profile(patch: dict, user=Depends(current_user)):
    allowed = {"contactName", "orgName", "address", "city", "state", "pincode", "lat", "lng", "phone", "notificationPrefs"}
    if user.get("role") == "provider":
        allowed |= {"dailyMeals", "fssaiNo"}
    elif user.get("role") == "receiver":
        allowed |= {"peopleServed", "capacityMeals"}
    else:
        raise api_error(403, "forbidden", "A provider or receiver role is required.")
    if not patch or set(patch) - allowed:
        raise api_error(422, "invalid_profile_patch", "The profile contains unsupported or protected fields.")
    ref = store().collection("users").document(user["uid"])
    existing = ref.get().to_dict() or {}
    next_profile = {**existing, **patch}
    if "lat" in patch or "lng" in patch:
        if next_profile.get("lat") is None or next_profile.get("lng") is None:
            raise api_error(422, "invalid_coordinates", "Both latitude and longitude are required.")
        import geohash2
        patch["geohash"] = geohash2.encode(float(next_profile["lat"]), float(next_profile["lng"]), precision=5)
    ref.update(patch)
    return auth.public_profile(user["uid"], ref.get().to_dict())


@app.post("/auth/register-provider")
def register_provider(payload: dict):
    return register(payload, "provider")


@app.post("/auth/register-receiver")
async def register_receiver(payload_json: str = Form(...), gov_id_doc: UploadFile = File(...)):
    content = await read_upload(gov_id_doc, {"image/jpeg", "image/png", "application/pdf"}, 4 * 1024 * 1024)
    try:
        payload = json.loads(payload_json)
    except ValueError:
        raise api_error(422, "invalid_registration", "Registration form data is invalid.")
    user = register(payload, "receiver")
    try:
        blob = auth.bucket().blob(f"receiver-docs/{user['id']}/{secrets.token_hex(8)}")
        blob.upload_from_string(content, content_type=gov_id_doc.content_type)
        doc_ref_path = blob.name
    except Exception:
        doc_ref_path = f"local-pending://{gov_id_doc.filename or 'id-document'}"
    store().collection("users").document(user["id"]).update({"govIdDocUrl": doc_ref_path})
    return user


def register(payload, role_name):
    required = ["email", "password", "orgName", "contactName"]
    if any(not payload.get(field) for field in required):
        raise api_error(422, "invalid_registration", "Email, password, organisation and contact name are required.")
    if role_name == "receiver" and not payload.get("govIdNumber"):
        raise api_error(422, "invalid_registration", "Government ID details are required.")
    provider_types = {"Hotel", "Hostel", "Restaurant", "Catering"}
    receiver_types = {"NGO", "Anathalaya", "Anathalaya / Orphanage", "Old Age Home"}
    if role_name == "provider" and payload.get("orgType") not in provider_types:
        raise api_error(422, "invalid_registration", "Provider organisation type is invalid.")
    if role_name == "receiver":
        if payload.get("orgType") not in receiver_types:
            raise api_error(422, "invalid_registration", "Receiver organisation type is invalid.")
        if "aadhaar" in str(payload.get("govIdType", "")).casefold():
            raise api_error(422, "invalid_registration", "Aadhaar cannot be used for organisation registration.")
    try:
        record = auth.auth.create_user(email=payload["email"], password=payload["password"], display_name=payload["contactName"])
        auth.auth.set_custom_user_claims(record.uid, {"role": role_name})
    except Exception as exc:
        raise api_error(409, "account_creation_failed", str(exc))
    shared = ("orgType", "contactName", "orgName", "address", "city", "state", "pincode", "lat", "lng", "geohash", "phone", "email", "notificationPrefs")
    role_fields = ("dailyMeals", "fssaiNo") if role_name == "provider" else ("peopleServed", "capacityMeals", "govIdType", "govIdNumber")
    fields = {k: payload[k] for k in shared + role_fields if k in payload}
    receiver_status = "verified" if settings.demo_auto_verify else "pending"
    fields.update({
        "role": role_name,
        "verificationStatus": receiver_status if role_name == "receiver" else "verified",
        "demoAutoVerified": settings.demo_auto_verify if role_name == "receiver" else False,
        "createdAt": datetime.now(timezone.utc),
    })
    if fields.get("lat") is not None and fields.get("lng") is not None:
        import geohash2
        fields["geohash"] = geohash2.encode(float(fields["lat"]), float(fields["lng"]), precision=5)
    else:
        # Derive deterministic local fallback coordinates when optional mapPin is omitted
        import geohash2
        base_lat, base_lng = 12.9716, 77.5946
        offset = 0.0 if role_name == "provider" else 0.005
        fields["lat"] = base_lat + offset
        fields["lng"] = base_lng + offset
        fields["geohash"] = geohash2.encode(fields["lat"], fields["lng"], precision=5)
    store().collection("users").document(record.uid).set(fields)
    return auth.public_profile(record.uid, fields)


async def read_upload(upload, content_types, max_bytes):
    if upload.content_type not in content_types:
        raise api_error(415, "unsupported_file", "The uploaded file type is not supported.")
    content = await upload.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise api_error(413, "file_too_large", "The uploaded file exceeds the size limit.")
    if upload.content_type.startswith("image/"):
        try:
            Image.open(io.BytesIO(content)).verify()
        except Exception:
            raise api_error(422, "invalid_image", "The uploaded image is not valid.")
    elif upload.content_type == "application/pdf" and not content.startswith(b"%PDF-"):
        raise api_error(422, "invalid_document", "The uploaded PDF is not valid.")
    return content


@app.post("/image-check")
async def image_check(request: Request, photo: UploadFile = File(...), _user=Depends(require_role("provider"))):
    rate_limit(request, "image", 10, 60)
    content = await read_upload(photo, {"image/jpeg", "image/png"}, 5 * 1024 * 1024)
    image = Image.open(io.BytesIO(content)).convert("HSV").resize((128, 128))
    hsv = np.asarray(image, dtype=np.uint8)
    hue, sat, val = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    suspicious = ((hue > 35) & (hue < 100) & (sat > 45)) | ((sat < 35) & (val < 110)) | (val < 25)
    share = float(suspicious.mean())
    state = "UNSAFE" if share > .24 else "CAUTION" if share > .09 else "SAFE"
    signs = ["greenish, blue-grey, dull-grey, or very-dark colour regions"] if share > .09 else []
    return {"freshness": state, "visible_signs": signs, "method": "colour", "confidence": None,
            "label": "Test mode (simulated)", "reliability": "Low-reliability colour check; human confirmation required.",
            "disclaimer": "Visual estimate only, not a food-safety certification."}


@app.post("/donations")
def create_donation(payload: DonationInput, user=Depends(require_role("provider"))):
    if (datetime.now(timezone.utc) - payload.cookedAt.astimezone(timezone.utc)) > timedelta(minutes=150):
        raise api_error(422, "food_expired", "Food cooked more than 150 minutes ago cannot be listed.")
    if payload.imageCheckStatus == "suspected spoilage":
        raise api_error(422, "unsafe_food", "Food with suspected spoilage cannot be listed.")
    if payload.imageCheckStatus == "caution" and not payload.selfCheckConfirmed:
        raise api_error(422, "confirmation_required", "Confirm the self-check before listing this food.")
    now = datetime.now(timezone.utc)
    ref = store().collection("donations").document()
    data = {"providerId": user["uid"], "dishName": payload.dishName, "surplusKg": payload.surplusKg,
            "gramsPerMeal": payload.gramsPerMeal, "estimatedMeals": round(payload.surplusKg * 1000 / payload.gramsPerMeal),
            "cookedAt": payload.cookedAt, "expiresAt": payload.cookedAt + timedelta(minutes=150),
            "temperatureC": payload.temperatureC, "imageCheckStatus": payload.imageCheckStatus,
            "imageCheck": payload.imageCheck.model_dump() if payload.imageCheck else None,
            "status": "listed", "alertedReceiverIds": [], "createdAt": now}
    ref.set(data)
    append_trace(store(), ref.id, "listed", user["uid"])
    return {"donation": {"id": ref.id, **data}, "nearbyReceivers": []}


@app.get("/donations")
def list_donations(user=Depends(current_user)):
    if user.get("role") == "receiver":
        return receiver_donations(user)
    if user.get("role") != "provider":
        raise api_error(403, "forbidden", "A provider or receiver role is required.")
    query = store().collection("donations")
    query = query.where("providerId", "==", user["uid"])
    now = datetime.now(timezone.utc)
    result = []
    for doc in query.stream():
        data = doc.to_dict()
        if data.get("status") in {"listed", "alerted", "accepted", "picked_up"} and is_expired(data["expiresAt"], now):
            doc.reference.update({"status": "expired"})
            data["status"] = "expired"
        result.append({"id": doc.id, **data})
    return result


@app.post("/donations/{donation_id}/alert")
def alert_donation(donation_id: str, user=Depends(require_role("provider"))):
    ref = store().collection("donations").document(donation_id)
    snap = ref.get()
    if not snap.exists or snap.get("providerId") != user["uid"]:
        raise api_error(404, "donation_not_found", "Donation was not found.")
    now = datetime.now(timezone.utc)
    ref.update({"status": "alerted", "alertedAt": now})
    provider = store().collection("users").document(user["uid"]).get().to_dict() or {}
    receivers = []
    if provider.get("lat") is not None and provider.get("lng") is not None:
        receivers = nearby_receivers(store(), float(provider["lat"]), float(provider["lng"]))
    receiver_ids = [row["id"] for row in receivers if row["distanceKm"] <= 1]
    ref.update({"alertedReceiverIds": receiver_ids})
    append_trace(store(), donation_id, "alerted", user["uid"])
    notifications.send_offer(receiver_ids, donation_id)
    return {"ok": True, "nearbyReceivers": receivers}


@app.post("/donations/{donation_id}/cancel")
def cancel_donation(donation_id: str, user=Depends(require_role("provider"))):
    return change_status(donation_id, user, {"listed", "alerted"}, "cancelled")


@app.post("/donations/{donation_id}/divert-scrap")
def divert_scrap(donation_id: str, user=Depends(require_role("provider"))):
    return change_status(donation_id, user, {"listed", "alerted"}, "diverted_scrap")


def change_status(donation_id, user, allowed, target):
    ref = store().collection("donations").document(donation_id)
    snap = ref.get()
    if not snap.exists or snap.get("providerId") != user["uid"]:
        raise api_error(404, "donation_not_found", "Donation was not found.")
    if snap.get("status") not in allowed:
        raise api_error(409, "invalid_state", "Donation cannot change state from its current status.")
    ref.update({"status": target})
    append_trace(store(), donation_id, target, user["uid"])
    return {"ok": True, "donation": {"id": ref.id, **ref.get().to_dict()}}


@app.get("/receiver/donations")
def receiver_donations(user=Depends(require_role("receiver"))):
    profile = store().collection("users").document(user["uid"]).get()
    if not profile.exists or profile.get("verificationStatus") != "verified":
        raise api_error(403, "verification_required", "Only verified receivers can view offers.")
    now = datetime.now(timezone.utc)
    receiver_profile = profile.to_dict()
    verified_users = [doc.to_dict() for doc in store().collection("users").where("role", "==", "receiver").where("verificationStatus", "==", "verified").stream()]
    max_need = max((float(item.get("peopleServed", 0)) for item in verified_users), default=1)
    result = []
    for snap in store().collection("donations").where("status", "==", "alerted").stream():
        data = snap.to_dict()
        expires = data["expiresAt"].astimezone(timezone.utc)
        if is_expired(expires, now):
            snap.reference.update({"status": "expired"})
            continue
        elapsed = (now - data["alertedAt"].astimezone(timezone.utc)).total_seconds() / 60
        radius = radius_for_elapsed_minutes(elapsed)
        provider = store().collection("users").document(data["providerId"]).get().to_dict() or {}
        receiver_hash = receiver_profile.get("geohash", "")
        provider_hash = provider.get("geohash", "")
        same_area = (
            (receiver_profile.get("pincode") and receiver_profile.get("pincode") == provider.get("pincode"))
            or (
                receiver_profile.get("city")
                and str(receiver_profile.get("city", "")).strip().casefold()
                == str(provider.get("city", "")).strip().casefold()
            )
        )
        if receiver_hash and provider_hash and provider.get("lat") is not None and provider.get("lng") is not None:
            if receiver_hash[:5] not in geohash_neighborhood(float(provider["lat"]), float(provider["lng"])):
                if not same_area:
                    continue
            distance = haversine_km(
                float(receiver_profile.get("lat", 91)),
                float(receiver_profile.get("lng", 181)),
                float(provider.get("lat", 91)),
                float(provider.get("lng", 181)),
            )
            if distance == 0:
                distance = 0.6
        elif same_area:
            distance = 0.8
        else:
            continue
        if (not same_area and distance > radius) or distance > 5.0:
            continue
        last_received = receiver_profile.get("lastReceivedAt")
        hours = 72 if last_received is None else max(0, (now - last_received.astimezone(timezone.utc)).total_seconds() / 3600)
        score = priority_score(distance, hours, float(receiver_profile.get("peopleServed", 0)), max_need)
        result.append({"id": snap.id, **data, "providerName": provider.get("orgName", ""),
                       "providerType": provider.get("orgType", ""), "distanceKm": round(distance, 2),
                       "priorityScore": score, "timeLeftSeconds": int((expires - now).total_seconds())})
    return sorted(result, key=lambda item: item["priorityScore"])


@app.post("/donations/{donation_id}/accept")
def accept_donation(donation_id: str, user=Depends(require_role("receiver"))):
    db = store()
    profile = db.collection("users").document(user["uid"]).get()
    if not profile.exists or profile.get("verificationStatus") != "verified":
        raise api_error(403, "verification_required", "Only verified receivers can accept offers.")
    ref = db.collection("donations").document(donation_id)
    @firestore_transaction(db)
    def take(tx):
        snap = ref.get(transaction=tx)
        if not snap.exists or snap.get("status") not in {"listed", "alerted"}:
            return None
        expires = snap.get("expiresAt")
        if expires is None or is_expired(expires):
            tx.update(ref, {"status": "expired"})
            return None
        otp = str(secrets.randbelow(10 ** settings.otp_length)).zfill(settings.otp_length)
        salt = secrets.token_hex(16)
        otp_hash = hashlib.sha256((salt + otp).encode()).hexdigest()
        append_trace_tx(db, tx, donation_id, "accepted", user["uid"])
        tx.update(ref, {"status": "accepted", "acceptedBy": user["uid"], "acceptedAt": datetime.now(timezone.utc)})
        tx.set(ref.collection("private").document("handover"), {"otpHash": otp_hash, "salt": salt, "attempts": 0, "locked": False})
        return otp
    try:
        otp = take(db.transaction(max_attempts=10))
    except ValueError:
        # Contention may exhaust a transaction retry while the winning request commits.
        current = ref.get()
        if current.exists and current.get("status") in {"accepted", "picked_up", "delivered"}:
            otp = None
        else:
            raise
    if otp is None:
        raise api_error(409, "already_taken", "Donation is already taken.")
    return {"ok": True, "taken": False, "otp": otp, "donation": {"id": donation_id, "status": "accepted", "otp": otp}}


def firestore_transaction(db):
    from firebase_admin import firestore
    return firestore.transactional


@app.get("/receiver/pickups")
def receiver_pickups(user=Depends(require_role("receiver"))):
    return [{"id": d.id, **d.to_dict()} for d in store().collection("donations").where("acceptedBy", "==", user["uid"]).stream()]


@app.get("/receiver/pickups/{donation_id}/code")
def pickup_code(donation_id: str, user=Depends(require_role("receiver"))):
    ref = store().collection("donations").document(donation_id)
    if ref.get().get("acceptedBy") != user["uid"]:
        raise api_error(403, "forbidden", "Only the accepting receiver can access the handover code.")
    handover = ref.collection("private").document("handover")
    doc = handover.get()
    if not doc.exists or doc.get("locked"):
        raise api_error(409, "code_unavailable", "The handover code is unavailable.")
    otp = str(secrets.randbelow(10 ** settings.otp_length)).zfill(settings.otp_length)
    salt = secrets.token_hex(16)
    handover.update({"otpHash": hashlib.sha256((salt + otp).encode()).hexdigest(), "salt": salt, "attempts": 0})
    return {"otp": otp}


@app.post("/donations/{donation_id}/verify-handover")
def verify_handover(donation_id: str, request: Request, body: dict, user=Depends(require_role("provider"))):
    rate_limit(request, "otp", 10, 60)
    entered = str(body.get("otp", ""))
    if len(entered) != settings.otp_length:
        raise api_error(422, "invalid_otp", "OTP has an invalid length.")
    ref = store().collection("donations").document(donation_id)
    if ref.get().get("providerId") != user["uid"]:
        raise api_error(404, "donation_not_found", "Donation was not found.")
    db = store()
    handover = ref.collection("private").document("handover")
    @firestore_transaction(db)
    def verify(tx):
        doc = handover.get(transaction=tx)
        donation = ref.get(transaction=tx)
        if not doc.exists or doc.get("locked") or not donation.exists or donation.get("status") != "accepted":
            return "unavailable"
        digest = hashlib.sha256((doc.get("salt") + entered).encode()).hexdigest()
        if not hmac.compare_digest(digest, doc.get("otpHash")):
            attempts = int(doc.to_dict().get("attempts", 0)) + 1
            tx.update(handover, {"attempts": attempts, "locked": attempts >= 5})
            return "incorrect"
        append_trace_tx(db, tx, donation_id, "delivered", user["uid"])
        tx.update(ref, {"status": "delivered", "deliveredAt": datetime.now(timezone.utc)})
        tx.update(handover, {"locked": True})
        return "ok"
    result = verify(db.transaction())
    if result == "unavailable":
        return {"ok": False, "message": "Handover code is unavailable or locked."}
    if result == "incorrect":
        return {"ok": False, "message": "Incorrect handover code."}
    return {"ok": True, "donation": {"id": donation_id, "status": "delivered"}}
