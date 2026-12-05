import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import hashlib
import pytest
import httpx
from firebase_admin import auth as admin_auth, firestore as admin_firestore
from app.auth import firebase_app
from fastapi import HTTPException
from types import SimpleNamespace
from app import main as api


@pytest.mark.skipif(not os.getenv("FIRESTORE_EMULATOR_HOST"), reason="set FIRESTORE_EMULATOR_HOST to run Firestore rules checks")
def test_firestore_rules_deny_anonymous_user_read():
    host = os.environ["FIRESTORE_EMULATOR_HOST"]
    project = os.getenv("FIREBASE_PROJECT_ID", "demo-aaharsetu")
    try:
        response = httpx.get(
            f"http://{host}/v1/projects/{project}/databases/(default)/documents/users/rules-test-user",
            timeout=5,
        )
    except httpx.ConnectError:
        pytest.skip("Firestore emulator is not running")
    assert response.status_code == 403


@pytest.mark.skipif(not (os.getenv("FIRESTORE_EMULATOR_HOST") and os.getenv("FIREBASE_AUTH_EMULATOR_HOST")),
                    reason="set Auth and Firestore emulator hosts to run role rules checks")
def test_user_role_and_receiver_verification_rules():
    project = os.getenv("FIREBASE_PROJECT_ID", "demo-aaharsetu")
    auth_host = os.environ["FIREBASE_AUTH_EMULATOR_HOST"]
    firestore_host = os.environ["FIRESTORE_EMULATOR_HOST"]
    try:
        httpx.get(f"http://{auth_host}/", timeout=2)
        httpx.get(f"http://{firestore_host}/", timeout=2)
    except httpx.ConnectError:
        pytest.skip("Firebase Auth and Firestore emulators are not running")
    app = firebase_app()
    uid = f"rules-{uuid.uuid4().hex}"
    user = admin_auth.create_user(uid=uid, email=f"{uid}@example.test", password="Test-password-123", app=app)
    admin_auth.set_custom_user_claims(user.uid, {"role": "receiver"}, app=app)
    exchange = httpx.post(
        f"http://{auth_host}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
        json={"email": f"{uid}@example.test", "password": "Test-password-123", "returnSecureToken": True}, timeout=10,
    )
    assert exchange.status_code == 200, exchange.text
    id_token = exchange.json()["idToken"]
    headers = {"Authorization": f"Bearer {id_token}"}
    base = f"http://{firestore_host}/v1/projects/{project}/databases/(default)/documents"

    self_verified_create = httpx.post(
        f"{base}/users?documentId={uid}", headers=headers,
        json={"fields": {"role": {"stringValue": "receiver"},
                         "verificationStatus": {"stringValue": "verified"}}}, timeout=5,
    )
    assert self_verified_create.status_code == 403

    client = admin_firestore.client(app=app)
    client.collection("users").document(uid).set({"role": "receiver", "verificationStatus": "pending"})
    client.collection("donations").document(f"rules-{uid}").set({"providerId": "some-provider", "dishName": "Test"})

    own_profile = httpx.get(f"{base}/users/{uid}", headers=headers, timeout=5)
    assert own_profile.status_code == 200
    pending_offer = httpx.get(f"{base}/donations/rules-{uid}", headers=headers, timeout=5)
    assert pending_offer.status_code == 403

    role_change = httpx.patch(
        f"{base}/users/{uid}?updateMask.fieldPaths=role",
        headers=headers,
        json={"fields": {"role": {"stringValue": "provider"}}}, timeout=5,
    )
    assert role_change.status_code == 403

    client.collection("users").document(uid).update({"verificationStatus": "verified"})
    verified_offer = httpx.get(f"{base}/donations/rules-{uid}", headers=headers, timeout=5)
    assert verified_offer.status_code == 200


@pytest.mark.skipif(not os.getenv("FIRESTORE_EMULATOR_HOST"), reason="set FIRESTORE_EMULATOR_HOST to run transaction checks")
def test_first_accept_race_has_one_winner_and_otp_locks_after_five_attempts():
    app = firebase_app()
    db = admin_firestore.client(app=app)
    suffix = uuid.uuid4().hex
    receiver_ids = [f"receiver-{suffix}-{index}" for index in range(2)]
    provider_id = f"provider-{suffix}"
    for uid in receiver_ids:
        db.collection("users").document(uid).set({"role": "receiver", "verificationStatus": "verified"})
    db.collection("users").document(provider_id).set({"role": "provider"})
    donation_id = f"accept-{suffix}"
    db.collection("donations").document(donation_id).set({
        "providerId": provider_id, "status": "listed", "expiresAt": datetime.now(timezone.utc) + timedelta(minutes=30),
    })

    def accept(uid):
        try:
            return api.accept_donation(donation_id, {"uid": uid, "role": "receiver"})
        except HTTPException as exc:
            return exc.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(accept, receiver_ids))
    assert sum(isinstance(result, dict) and result.get("ok") is True for result in outcomes) == 1
    assert sum(result == 409 for result in outcomes) == 1

    handover = db.collection("donations").document(donation_id).collection("private").document("handover")
    salt, correct_otp = "test-salt", "1234"
    handover.set({"salt": salt, "otpHash": hashlib.sha256((salt + correct_otp).encode()).hexdigest(),
                  "attempts": 0, "locked": False})
    request = SimpleNamespace(client=SimpleNamespace(host=f"otp-test-{suffix}"))
    actor = {"uid": provider_id, "role": "provider"}
    for _ in range(5):
        result = api.verify_handover(donation_id, request, {"otp": "9999"}, actor)
        assert result["ok"] is False
    doc = handover.get()
    assert doc.get("attempts") == 5 and doc.get("locked") is True
    final = api.verify_handover(donation_id, request, {"otp": correct_otp}, actor)
    assert final["ok"] is False
