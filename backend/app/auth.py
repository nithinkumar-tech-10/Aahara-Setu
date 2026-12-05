import os
from functools import lru_cache

import firebase_admin
from firebase_admin import auth, credentials, firestore, storage
from google.auth.credentials import AnonymousCredentials
from fastapi import Depends, Header

from .errors import api_error
from .settings import settings


class _EmulatorCredential(credentials.Base):
    """No production credentials are needed for local Firebase emulators."""
    def get_credential(self):
        return AnonymousCredentials()


@lru_cache
def firebase_app():
    if not firebase_admin._apps:
        options = {"projectId": settings.project_id, "storageBucket": settings.storage_bucket}
        credential = _EmulatorCredential() if settings.emulators else credentials.ApplicationDefault()
        firebase_admin.initialize_app(credential, options)
    return firebase_admin.get_app()


def db():
    firebase_app()
    return firestore.client()


def bucket():
    firebase_app()
    return storage.bucket()


def current_user(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise api_error(401, "unauthorized", "A Firebase ID token is required.")
    try:
        claims = auth.verify_id_token(authorization[7:], clock_skew_seconds=30)
    except Exception as exc:
        raise api_error(401, "invalid_token", f"The Firebase ID token is invalid or expired ({exc}).")
    if not claims.get("uid"):
        raise api_error(401, "invalid_token", "The Firebase ID token has no user ID.")
    return claims


def require_role(role: str):
    def check(user=Depends(current_user)):
        if user.get("role") != role:
            raise api_error(403, "forbidden", f"This route requires the {role} role.")
        return user
    return check


def public_profile(uid: str, data: dict):
    result = dict(data)
    result["id"] = uid
    gov_id = result.pop("govIdNumber", None)
    if gov_id:
        result["govIdMasked"] = "•" * max(0, len(str(gov_id)) - 4) + str(gov_id)[-4:]
    return result
