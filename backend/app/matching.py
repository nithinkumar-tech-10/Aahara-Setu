import math
from datetime import datetime, timezone

import geohash2 as geohash


def haversine_km(lat_a, lng_a, lat_b, lng_b):
    radius = 6371.0088
    phi_a, phi_b = math.radians(lat_a), math.radians(lat_b)
    d_phi = math.radians(lat_b - lat_a)
    d_lam = math.radians(lng_b - lng_a)
    value = math.sin(d_phi / 2) ** 2 + math.cos(phi_a) * math.cos(phi_b) * math.sin(d_lam / 2) ** 2
    return radius * 2 * math.atan2(math.sqrt(value), math.sqrt(1 - value))


def radius_for_elapsed_minutes(minutes):
    return 1 if minutes < 15 else 3 if minutes < 30 else 5


def is_expired(expires_at, now=None):
    now = now or datetime.now(timezone.utc)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    return expires_at <= now


def priority_score(distance_km, hours_since_received, need, max_need):
    return (.4 * min(distance_km / 5, 1) - .3 * min(hours_since_received / 72, 1)
            - .3 * min(need / max(max_need, 1), 1))


def geohash_neighborhood(lat, lng):
    center = geohash.encode(lat, lng, precision=5)
    center_lat, center_lng, lat_error, lng_error = geohash.decode_exactly(center)
    cells = set()
    for lat_step in (-1, 0, 1):
        for lng_step in (-1, 0, 1):
            neighbor_lat = max(-90, min(90, center_lat + lat_step * 2 * lat_error))
            neighbor_lng = max(-180, min(180, center_lng + lng_step * 2 * lng_error))
            cells.add(geohash.encode(neighbor_lat, neighbor_lng, precision=5))
    return cells


def nearby_receivers(db, lat, lng):
    cells = geohash_neighborhood(lat, lng)
    candidates = []
    docs = db.collection("users").where("role", "==", "receiver").where("verificationStatus", "==", "verified").stream()
    for doc in docs:
        data = doc.to_dict()
        if not data.get("geohash") or data["geohash"][:5] not in cells:
            continue
        distance = haversine_km(lat, lng, float(data.get("lat", 91)), float(data.get("lng", 181)))
        if distance > 5:
            continue
        last_received = data.get("lastReceivedAt")
        if last_received is None:
            hours = 72.0
        else:
            hours = max(0.0, (datetime.now(timezone.utc) - last_received.astimezone(timezone.utc)).total_seconds() / 3600)
        candidates.append({"id": doc.id, "name": data.get("orgName"), "orgType": data.get("orgType"),
                           "distanceKm": round(distance, 2), "capacityMeals": data.get("capacityMeals", 0),
                           "peopleServed": data.get("peopleServed", 0), "hoursSinceLastReceived": hours,
                           "verified": True, "_need": float(data.get("peopleServed", 0))})
    max_need = max((item["_need"] for item in candidates), default=1)
    for item in candidates:
        item["priorityScore"] = priority_score(item["distanceKm"], item["hoursSinceLastReceived"], item["_need"], max_need)
        item.pop("_need")
    return sorted(candidates, key=lambda item: item["priorityScore"])
