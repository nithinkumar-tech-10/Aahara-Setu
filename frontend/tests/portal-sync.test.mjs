import test from "node:test";
import assert from "node:assert/strict";
import { mockAdapter } from "../lib/mock/adapter.js";

test("mockAdapter keeps provider and receiver sessions separate and shares donations", async () => {
  const store = new Map();
  globalThis.window = {
    location: { pathname: "/provider/donate" },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  };

  const prov = await mockAdapter.login({
    identifier: "prov@test.org",
    password: "Password1",
    role: "provider",
  });
  const rcv = await mockAdapter.login({
    identifier: "rcv@test.org",
    password: "Password1",
    role: "receiver",
  });

  // Both sessions coexist without overwriting each other
  const pCheck = await mockAdapter.getProfile("provider");
  const rCheck = await mockAdapter.getProfile("receiver");
  assert.equal(pCheck.id, prov.id);
  assert.equal(rCheck.id, rcv.id);
  assert.equal(rCheck.verificationStatus, "Verified");

  // Provider creates donation -> Receiver sees it in shared listDonations -> Accepts -> Provider sees Accepted
  const created = await mockAdapter.createDonation({
    dishName: "Veg Pulao",
    surplusKg: 12,
    gramsPerMeal: 300,
    cookedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    temperatureC: 65,
    imageCheckStatus: "no visible spoilage",
  });
  assert.equal(created.donation.status, "Alerted");
  assert.equal(created.nearbyReceivers.length, 3);

  const feed = await mockAdapter.listDonations();
  assert.ok(feed.some((d) => d.id === created.donation.id));

  const acc = await mockAdapter.acceptDonation({
    donationId: created.donation.id,
    receiver: rCheck,
  });
  assert.equal(acc.ok, true);
  assert.equal(acc.donation.status, "Accepted");
  assert.match(acc.donation.otp, /^\d{4}$/);

  const afterAccept = await mockAdapter.listDonations();
  const updated = afterAccept.find((d) => d.id === created.donation.id);
  assert.equal(updated.status, "Accepted");
});

test("mockAdapter lets a Pending registered receiver be marked Verified via updateProfile", async () => {
  const store = new Map();
  globalThis.window = {
    location: { pathname: "/receiver/profile" },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  };

  const rcv = await mockAdapter.registerReceiver({
    orgType: "NGO",
    contactName: "Asha",
    orgName: "Asha Trust",
    govIdType: "NGO Darpan",
    govIdNumber: "KA123456",
    address: "100 Main Rd",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560059",
    phone: "9876543211",
    email: "asha@trust.org",
    password: "Password1",
    peopleServed: 100,
    servingCapacity: 120,
  });
  assert.equal(rcv.verificationStatus, "Pending");

  const verified = await mockAdapter.updateProfile({ verificationStatus: "verified" }, "receiver");
  assert.equal(verified.verificationStatus, "verified");

  const reloaded = await mockAdapter.getProfile("receiver");
  assert.equal(reloaded.verificationStatus, "verified");
});
