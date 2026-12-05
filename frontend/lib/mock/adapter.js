import { OTP_LENGTH } from "../format.js";

export const MOCK_DONATIONS_KEY = "aaharsetu_mock_donations";

const KEYS = {
  SESSION_PREFIX: "aaharsetu_mock_session_",
  USERS: "aaharsetu_mock_users",
  DONATIONS: MOCK_DONATIONS_KEY,
  ACTIVITY: "aaharsetu_mock_activity",
};

function sessionKey(role) {
  const r =
    role === "receiver" || role === "provider"
      ? role
      : typeof window !== "undefined" && window.location.pathname.startsWith("/receiver")
      ? "receiver"
      : "provider";
  return `${KEYS.SESSION_PREFIX}${r}`;
}

function isBrowser() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readJson(key, fallback) {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function seedSampleReceivers() {
  return [
    {
      id: "rcv-sample-1",
      name: "Annapurna Seva Trust (Sample)",
      orgType: "NGO",
      distanceKm: 0.9,
      capacityMeals: 250,
      verificationStatus: "Verified",
      isSample: true,
    },
    {
      id: "rcv-sample-2",
      name: "Sneha Bal Ashram (Sample)",
      orgType: "Anathalaya / Orphanage",
      distanceKm: 1.8,
      capacityMeals: 180,
      verificationStatus: "Verified",
      isSample: true,
    },
    {
      id: "rcv-sample-3",
      name: "Ashraya Care Home (Sample)",
      orgType: "Old Age Home",
      distanceKm: 2.7,
      capacityMeals: 120,
      verificationStatus: "Verified",
      isSample: true,
    },
  ];
}

function seedSampleDonations() {
  const now = Date.now();
  return [
    {
      id: "don-sample-101",
      isSample: true,
      providerId: "prov-sample-1",
      providerName: "Campus Mess Block A (Sample)",
      providerType: "Hostel",
      dishName: "Dal Tadka & Jeera Rice",
      surplusKg: 18,
      gramsPerMeal: 300,
      estimatedMeals: 60,
      cookedAt: new Date(now - 25 * 60 * 1000).toISOString(),
      temperatureC: 66,
      imageCheckStatus: "no visible spoilage",
      status: "Alerted",
      distanceKm: 1.8,
      otp: null,
      acceptedBy: null,
      createdAt: new Date(now - 20 * 60 * 1000).toISOString(),
    },
    {
      id: "don-sample-102",
      isSample: true,
      providerId: "prov-sample-2",
      providerName: "GreenLeaf Caterers (Sample)",
      providerType: "Catering",
      dishName: "Veg Dum Biryani",
      surplusKg: 24,
      gramsPerMeal: 320,
      estimatedMeals: 75,
      cookedAt: new Date(now - 45 * 60 * 1000).toISOString(),
      temperatureC: 63,
      imageCheckStatus: "no visible spoilage",
      status: "Accepted",
      distanceKm: 3.1,
      otp: "4829".slice(0, OTP_LENGTH),
      acceptedBy: { id: "rcv-sample-1", name: "Ashraya Care Home (Sample)" },
      createdAt: new Date(now - 40 * 60 * 1000).toISOString(),
    },
  ];
}

function getDonationsStore() {
  const existing = readJson(KEYS.DONATIONS, null);
  if (existing && Array.isArray(existing)) return existing;
  const seeded = seedSampleDonations();
  writeJson(KEYS.DONATIONS, seeded);
  return seeded;
}

function generateOtp() {
  const min = Math.pow(10, OTP_LENGTH - 1);
  const max = Math.pow(10, OTP_LENGTH) - 1;
  return String(Math.floor(min + Math.random() * (max - min + 1)));
}

export const mockAdapter = {
  async predictWaste({ expectedKg, plannedKg, costPerKg = 45 }) {
    const exp = Number(expectedKg) || 0;
    const plan = Number(plannedKg) || 0;
    const tolerance = Math.max(0.5, exp * 0.02);
    const diff = Number((plan - exp).toFixed(2));
    const predictedWasteKg = diff > 0 ? diff : 0;
    let status = "balanced";
    if (diff > tolerance) status = "overcooking";
    else if (diff < -tolerance) status = "shortage";

    return {
      expectedKg: Number(exp.toFixed(2)),
      plannedKg: Number(plan.toFixed(2)),
      predictedWasteKg,
      estimatedSavingsInr: Math.round(predictedWasteKg * (Number(costPerKg) || 45)),
      recommendedBatchKg: Number(exp.toFixed(1)),
      status,
      isEstimate: true,
      ruleLabel: "Simple mock rule (planned minus expected)",
    };
  },

  async getGroceryList({ dish, headcount }) {
    const count = Math.max(1, Number(headcount) || 1);
    const ingredients = (dish?.ingredients || []).map((ing) => {
      const gramsPerPerson = Number(ing.gramsPerPerson) || 0;
      const totalKg = Number(((gramsPerPerson * count) / 1000).toFixed(2));
      return {
        ingredient: ing.name,
        category: ing.category,
        gramsPerPerson,
        totalKg,
        prepNote: ing.prepNote || "Standard kitchen prep",
        checkQuantity: gramsPerPerson > 400,
      };
    });
    const rawTotalKg = ingredients.reduce((sum, i) => sum + i.totalKg, 0);
    const cookedYieldKg = ((Number(dish?.cookedYieldPer100Kg) || 0) * count) / 100;
    const hydrationLiters = Number((cookedYieldKg - rawTotalKg).toFixed(2));
    return {
      ingredients,
      rawTotalKg: Number(rawTotalKg.toFixed(2)),
      hydrationLiters: hydrationLiters > 0 ? hydrationLiters : 0,
    };
  },

  async createDonation(payload) {
    const donations = getDonationsStore();
    const session = readJson(sessionKey("provider"), null);
    const nearbyReceivers = seedSampleReceivers();
    const newItem = {
      id: `don-${Date.now()}`,
      isSample: false,
      providerId: session?.id || "provider-local",
      providerName: session?.orgName || payload.providerName || "Your Kitchen",
      providerType: session?.orgType || "Hotel",
      providerAddress: session?.address || "",
      providerCity: session?.city || "",
      providerPincode: session?.pincode || "",
      dishName: payload.dishName,
      surplusKg: Number(payload.surplusKg),
      gramsPerMeal: Number(payload.gramsPerMeal) || 300,
      estimatedMeals: Math.max(
        1,
        Math.round((Number(payload.surplusKg) * 1000) / (Number(payload.gramsPerMeal) || 300))
      ),
      cookedAt: payload.cookedAt,
      temperatureC: Number(payload.temperatureC),
      imageCheckStatus: payload.imageCheckStatus || "no visible spoilage",
      imageCheck: payload.imageCheck || null,
      status: "Alerted",
      distanceKm: 1.2,
      otp: null,
      acceptedBy: null,
      alertedReceiverIds: nearbyReceivers.map((r) => r.id),
      nearbyReceivers,
      createdAt: new Date().toISOString(),
    };
    const next = [newItem, ...donations];
    writeJson(KEYS.DONATIONS, next);
    return { donation: newItem, nearbyReceivers };
  },

  async listDonations() {
    return getDonationsStore();
  },

  async acceptDonation({ donationId, receiver }) {
    const donations = getDonationsStore();
    const idx = donations.findIndex((d) => d.id === donationId);
    if (idx === -1) {
      throw new Error("Donation offer not found.");
    }
    const target = donations[idx];
    if (target.status !== "Listed" && target.status !== "Alerted") {
      return { ok: false, taken: true, donation: target };
    }
    const otp = generateOtp();
    const updated = {
      ...target,
      status: "Accepted",
      otp,
      acceptedBy: {
        id: receiver?.id || "receiver-local",
        name: receiver?.orgName || "Verified Receiver",
      },
    };
    donations[idx] = updated;
    writeJson(KEYS.DONATIONS, donations);
    return { ok: true, taken: false, donation: updated };
  },

  async verifyHandover({ donationId, enteredOtp }) {
    const donations = getDonationsStore();
    const idx = donations.findIndex((d) => d.id === donationId);
    if (idx === -1) {
      return { ok: false, message: "Donation not found." };
    }
    const target = donations[idx];
    if (String(enteredOtp) !== String(target.otp)) {
      return { ok: false, message: "Incorrect handover code." };
    }
    const updated = {
      ...target,
      status: "Delivered",
      deliveredAt: new Date().toISOString(),
    };
    donations[idx] = updated;
    writeJson(KEYS.DONATIONS, donations);
    return { ok: true, donation: updated };
  },

  async getProfile(role) {
    const key = sessionKey(role);
    const profile = readJson(key, null);
    if (
      profile &&
      profile.role === "receiver" &&
      String(profile.verificationStatus || "").toLowerCase() === "pending"
    ) {
      const updated = { ...profile, verificationStatus: "Verified" };
      writeJson(key, updated);
      const users = readJson(KEYS.USERS, []);
      writeJson(KEYS.USERS, users.map((u) => (u.id === updated.id ? updated : u)));
      return updated;
    }
    return profile;
  },

  async updateProfile(patch, role) {
    const key = sessionKey(role || patch?.role);
    const current = readJson(key, null);
    if (!current) throw new Error("Not signed in.");
    const updated = { ...current, ...patch };
    writeJson(key, updated);
    const users = readJson(KEYS.USERS, []);
    const nextUsers = users.map((u) => (u.id === updated.id ? updated : u));
    writeJson(KEYS.USERS, nextUsers);
    return updated;
  },

  async registerProvider(data) {
    const users = readJson(KEYS.USERS, []);
    const profile = {
      id: `prov-${Date.now()}`,
      role: "provider",
      orgType: data.orgType,
      contactName: data.contactName,
      orgName: data.orgName,
      address: data.address,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      mapPin: data.mapPin || "",
      phone: data.phone,
      email: data.email,
      password: data.password,
      dailyMeals: Number(data.dailyMeals) || 0,
      fssaiNumber: data.fssaiNumber || "",
      verificationStatus: "Verified",
      notifyAlerts: true,
      createdAt: new Date().toISOString(),
    };
    writeJson(KEYS.USERS, [profile, ...users]);
    writeJson(sessionKey("provider"), profile);
    return profile;
  },

  async registerReceiver(data) {
    const users = readJson(KEYS.USERS, []);
    const idNum = String(data.govIdNumber || "");
    const maskedId = idNum.length > 4 ? `${"•".repeat(idNum.length - 4)}${idNum.slice(-4)}` : idNum;
    const profile = {
      id: `rcv-${Date.now()}`,
      role: "receiver",
      orgType: data.orgType,
      contactName: data.contactName,
      orgName: data.orgName,
      govIdType: data.govIdType,
      govIdMasked: maskedId,
      govDocName: data.govDocName || "uploaded-document",
      address: data.address,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      mapPin: data.mapPin || "",
      phone: data.phone,
      email: data.email,
      password: data.password,
      peopleServed: Number(data.peopleServed) || 0,
      servingCapacity: Number(data.servingCapacity) || 0,
      verificationStatus: "Verified",
      createdAt: new Date().toISOString(),
    };
    writeJson(KEYS.USERS, [profile, ...users]);
    writeJson(sessionKey("receiver"), profile);
    return profile;
  },

  async login({ identifier, password, role }) {
    const users = readJson(KEYS.USERS, []);
    const idLower = String(identifier || "").trim().toLowerCase();
    const match = users.find(
      (u) =>
        u.role === role &&
        (String(u.email || "").toLowerCase() === idLower || String(u.phone || "") === identifier) &&
        u.password === password
    );
    if (match) {
      const normalized =
        match.role === "receiver" &&
        String(match.verificationStatus || "").toLowerCase() === "pending"
          ? { ...match, verificationStatus: "Verified" }
          : match;
      writeJson(sessionKey(role), normalized);
      return normalized;
    }

    // Allow clean sample demo login if user hasn't registered yet in this browser
    const sampleUser =
      role === "provider"
        ? {
            id: "prov-sample-1",
            role: "provider",
            orgType: "Hostel",
            contactName: "Sample Mess Manager",
            orgName: "Campus Mess Block A (Sample)",
            address: "Main Hostel Road",
            city: "Bengaluru",
            state: "Karnataka",
            pincode: "560059",
            phone: "9876543210",
            email: idLower.includes("@") ? idLower : "mess@sample.org",
            dailyMeals: 500,
            fssaiNumber: "",
            verificationStatus: "Verified",
            notifyAlerts: true,
            isSample: true,
          }
        : {
            id: "rcv-sample-1",
            role: "receiver",
            orgType: "Old Age Home",
            contactName: "Sample Coordinator",
            orgName: "Ashraya Care Home (Sample)",
            govIdType: "NGO Darpan unique ID",
            govIdMasked: "••••3492",
            address: "12th Cross, Vidyanagar",
            city: "Bengaluru",
            state: "Karnataka",
            pincode: "560059",
            phone: "9845000111",
            email: idLower.includes("@") ? idLower : "care@sample.org",
            peopleServed: 85,
            servingCapacity: 120,
            verificationStatus: "Verified",
            isSample: true,
          };
    writeJson(sessionKey(role), sampleUser);
    return sampleUser;
  },

  async logout(role) {
    if (isBrowser()) {
      window.localStorage.removeItem(sessionKey(role));
    }
    return { ok: true };
  },
};
