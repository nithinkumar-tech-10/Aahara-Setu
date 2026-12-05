import hashlib
import json
from datetime import datetime, timezone

from firebase_admin import firestore


def append_trace(db, donation_id, event, actor_id):
    transaction = db.transaction()
    @firestore.transactional
    def commit(tx):
        append_trace_tx(db, tx, donation_id, event, actor_id)
    commit(transaction)


def append_trace_tx(db, tx, donation_id, event, actor_id):
    head_ref = db.collection("ledger").document("head")
    entry_ref = db.collection("traceLog").document()
    head = head_ref.get(transaction=tx)
    previous = head.get("hash") if head.exists else "0" * 64
    body = {"donationId": donation_id, "event": event, "actorId": actor_id,
            "timestamp": datetime.now(timezone.utc).isoformat(), "prevHash": previous}
    canonical = json.dumps(body, sort_keys=True, separators=(",", ":"))
    digest = hashlib.sha256((previous + canonical).encode()).hexdigest()
    tx.set(entry_ref, {**body, "hash": digest})
    tx.set(head_ref, {"hash": digest, "traceId": entry_ref.id})


def verify_chain(entries):
    previous = "0" * 64
    for entry in entries:
        if entry.get("prevHash") != previous:
            return False
        body = {key: entry[key] for key in ("donationId", "event", "actorId", "timestamp", "prevHash")}
        canonical = json.dumps(body, sort_keys=True, separators=(",", ":"))
        digest = hashlib.sha256((previous + canonical).encode()).hexdigest()
        if digest != entry.get("hash"):
            return False
        previous = digest
    return True
