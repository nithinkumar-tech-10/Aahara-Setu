"""Create clearly labelled sample records in the configured Firebase project."""
from datetime import datetime, timedelta, timezone

from firebase_admin import auth, firestore
import geohash2

from app.auth import db, firebase_app


def main():
    firebase_app()
    client = db()
    samples = [
        ("sample-provider@aaharsetu.local", "provider", {"orgType": "Hostel", "dailyMeals": 250}),
        ("sample-verified@aaharsetu.local", "receiver", {"orgType": "NGO", "peopleServed": 80, "capacityMeals": 120, "verificationStatus": "verified"}),
        ("sample-pending@aaharsetu.local", "receiver", {"orgType": "Old Age Home", "peopleServed": 35, "capacityMeals": 60, "verificationStatus": "pending"}),
    ]
    ids = {}
    for email, role, extra in samples:
        try:
            user = auth.get_user_by_email(email)
        except auth.UserNotFoundError:
            user = auth.create_user(email=email, password="SampleOnly123!", display_name="Sample organisation")
        auth.set_custom_user_claims(user.uid, {"role": role})
        lat, lng = 12.9716, 77.5946
        client.collection("users").document(user.uid).set({
            "role": role, "orgType": extra.pop("orgType"), "contactName": "Sample contact",
            "orgName": f"Sample {role}", "address": "Sample address", "city": "Bengaluru",
            "state": "Karnataka", "pincode": "560001", "lat": 12.9716, "lng": 77.5946,
            "phone": "9000000000", "email": email, "lat": lat, "lng": lng,
            "geohash": geohash2.encode(lat, lng, precision=5), "createdAt": datetime.now(timezone.utc),
            "sample": True, **extra,
        }, merge=True)
        ids[role] = user.uid
    now = datetime.now(timezone.utc)
    client.collection("donations").document("sample-donation").set({
        "providerId": ids["provider"], "dishName": "Sample Rice", "surplusKg": 12,
        "gramsPerMeal": 300, "estimatedMeals": 40, "cookedAt": now - timedelta(minutes=10),
        "expiresAt": now + timedelta(minutes=140), "temperatureC": 65,
        "status": "alerted", "alertedAt": now, "alertedReceiverIds": [], "sample": True,
    }, merge=True)
    print("Created sample provider, receivers, and donation in Firebase. Remove sample records before real use.")


if __name__ == "__main__":
    main()
