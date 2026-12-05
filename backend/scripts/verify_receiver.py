"""Admin helper to mark a receiver account as verified in Firestore for testing."""

import argparse
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app import auth  # noqa: E402


def verify_receiver_by_email(email: str) -> int:
    db = auth.db()
    normalized = email.strip().lower()
    matches = list(db.collection("users").where("email", "==", normalized).stream())
    if not matches:
        # Also try case-insensitive scan if email was stored with mixed case
        matches = [
            doc
            for doc in db.collection("users").where("role", "==", "receiver").stream()
            if str(doc.to_dict().get("email", "")).strip().lower() == normalized
        ]
    if not matches:
        print(f"No receiver document found for email: {email}")
        return 1

    updated = 0
    for doc in matches:
        data = doc.to_dict() or {}
        if data.get("role") != "receiver":
            continue
        doc.reference.update({"verificationStatus": "verified"})
        print(f"Verified receiver {doc.id} ({data.get('email')})")
        updated += 1

    if updated == 0:
        print(f"Found user for {email}, but role is not 'receiver'.")
        return 1
    return 0


def main():
    parser = argparse.ArgumentParser(description="Mark a receiver account as verified in Firestore.")
    parser.add_argument("email", help="Receiver email address to verify")
    args = parser.parse_args()
    raise SystemExit(verify_receiver_by_email(args.email))


if __name__ == "__main__":
    main()
