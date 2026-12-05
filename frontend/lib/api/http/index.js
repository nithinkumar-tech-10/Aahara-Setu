const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const FIREBASE_API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const AUTH_EMULATOR_HOST = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;

function inferRoleFromPath(explicitRole) {
  if (explicitRole === "provider" || explicitRole === "receiver") return explicitRole;
  if (typeof window !== "undefined") {
    if (window.location.pathname.startsWith("/receiver")) return "receiver";
    if (window.location.pathname.startsWith("/provider")) return "provider";
  }
  return "provider";
}

function tokenKeys(role) {
  const r = inferRoleFromPath(role);
  return {
    token: `aaharsetu_firebase_id_token_${r}`,
    refresh: `aaharsetu_firebase_refresh_token_${r}`,
    expiry: `aaharsetu_firebase_token_expiry_${r}`,
  };
}
const pendingPredictionContexts = [];
const pendingPredictionWaiters = [];

function providePredictionContext(context) {
  const waiter = pendingPredictionWaiters.shift();
  if (waiter) waiter.resolve(context);
  else pendingPredictionContexts.push(context);
}

function rejectPredictionContext(error) {
  const waiter = pendingPredictionWaiters.shift();
  if (waiter) waiter.reject(error);
}

function waitForPredictionContext() {
  if (pendingPredictionContexts.length) {
    return Promise.resolve(pendingPredictionContexts.shift());
  }
  return new Promise((resolve, reject) => pendingPredictionWaiters.push({ resolve, reject }));
}

function token(role) {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(tokenKeys(role).token);
}

async function freshToken(role) {
  const keys = tokenKeys(role);
  const current = token(role);
  if (!current || typeof window === "undefined") return current;
  const expiry = Number(window.localStorage.getItem(keys.expiry) || 0);
  if (Date.now() < expiry - 60_000) return current;
  const refreshToken = window.localStorage.getItem(keys.refresh);
  if (!refreshToken) return current;
  const refreshUrl = AUTH_EMULATOR_HOST
    ? `http://${AUTH_EMULATOR_HOST}/securetoken.googleapis.com/v1/token?key=demo-api-key`
    : `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_API_KEY}`;
  const response = await fetch(refreshUrl, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error("Firebase session expired. Please sign in again.");
  window.localStorage.setItem(keys.token, result.id_token);
  window.localStorage.setItem(keys.refresh, result.refresh_token);
  window.localStorage.setItem(keys.expiry, String(Date.now() + Number(result.expires_in) * 1000));
  return result.id_token;
}

async function request(path, { method = "GET", body, formData, role } = {}) {
  const headers = {};
  if (!formData && body !== undefined) headers["Content-Type"] = "application/json";
  const idToken = await freshToken(role);
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  const response = await fetch(`${API_URL}${path}`, {
    method, headers, body: formData || (body === undefined ? undefined : JSON.stringify(body)),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result?.error?.message || result?.detail?.error?.message || "Backend request failed.");
  return result;
}

async function firebaseSignIn(email, password, role) {
  if (!FIREBASE_API_KEY && !AUTH_EMULATOR_HOST) throw new Error("Set NEXT_PUBLIC_FIREBASE_API_KEY to use Firebase Authentication.");
  const authUrl = AUTH_EMULATOR_HOST
    ? `http://${AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key`
    : `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`;
  const response = await fetch(authUrl, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || "Firebase sign-in failed.");
  const keys = tokenKeys(role);
  window.localStorage.setItem(keys.token, result.idToken);
  window.localStorage.setItem(keys.refresh, result.refreshToken);
  window.localStorage.setItem(keys.expiry, String(Date.now() + Number(result.expiresIn) * 1000));
  return result.idToken;
}

function saveTokens(result, role) {
  const keys = tokenKeys(role);
  window.localStorage.setItem(keys.token, result.idToken || result.id_token);
  window.localStorage.setItem(keys.refresh, result.refreshToken || result.refresh_token);
  window.localStorage.setItem(keys.expiry, String(Date.now() + Number(result.expiresIn || result.expires_in) * 1000));
}

function coordinates(mapPin) {
  const [lat, lng] = String(mapPin || "").split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : {};
}

function publicUser(user) {
  return { ...user, id: user.id || user.uid, verificationStatus: user.verificationStatus };
}

export const httpAdapter = {
  async predictWaste({ expectedKg, plannedKg, costPerKg = 45 }) {
    const context = await waitForPredictionContext();
    const baseExpectedKg = (context.diners * (Number(context.dish?.servingGrams) || 0)) / 1000;
    const expectedFactor = baseExpectedKg > 0 ? Number(expectedKg) / baseExpectedKg : 1;
    const isWeekend = Math.abs(expectedFactor - 0.85) < 0.03;
    const isSpecialEvent = !isWeekend && Math.abs(expectedFactor - 1) >= 0.03;
    const result = await request("/predict-waste", { method: "POST", body: {
      dish: context.name,
      diners: context.diners,
      planned_kg: Number(plannedKg),
      temperature: 28,
      is_weekend: isWeekend,
      is_special_event: isSpecialEvent,
      price_per_raw_kg: Number(costPerKg) || 45,
    } });
    return {
      expectedKg: Number(result.expected_consumption_kg),
      plannedKg: Number(plannedKg),
      predictedWasteKg: Number(result.predicted_waste_kg),
      estimatedSavingsInr: Math.round(result.estimated_savings_inr),
      recommendedBatchKg: Number(result.recommended_batch_kg),
      status: result.status,
      isEstimate: true,
      ruleLabel: result.method === "rule-based"
        ? "Rule-based estimate"
        : "Standard estimate from a model trained on simulated data",
      extrapolated: result.extrapolated,
      disclaimer: result.disclaimer,
      model_trained_on: result.model_trained_on,
    };
  },
  async getGroceryList({ dish, headcount }) {
    const name = dish?.name || dish?.dish || dish;
    const context = { name, dish, diners: Number(headcount) };
    try {
      const result = await request("/grocery-list", { method: "POST", body: { dish: name, diners: context.diners } });
      providePredictionContext({ ...context, name: result.dish || name });
      return {
        ingredients: result.ingredients.map((item) => ({
          ingredient: item.ingredient_name,
          category: item.category,
          gramsPerPerson: item.grams_per_person,
          totalKg: item.total_kg,
          prepNote: item.prep_note,
          checkQuantity: item.check_quantity,
        })),
        rawTotalKg: result.raw_total_kg,
        hydrationLiters: result.hydration_liters,
      };
    } catch (error) {
      rejectPredictionContext(error);
      throw error;
    }
  },
  async createDonation(payload) {
    const status = payload.imageCheckStatus === "caution" ? "caution" : payload.imageCheckStatus === "suspected spoilage" ? "suspected spoilage" : "no visible spoilage";
    const result = await request("/donations", { method: "POST", body: {
      dishName: payload.dishName, surplusKg: Number(payload.surplusKg), gramsPerMeal: Number(payload.gramsPerMeal),
      cookedAt: payload.cookedAt, temperatureC: Number(payload.temperatureC), imageCheckStatus: status,
      imageCheck: payload.imageCheck || null,
      // The existing donation form calls this function only after its caution confirmation gate.
      selfCheckConfirmed: status === "caution" ? true : Boolean(payload.selfCheckConfirmed),
    } });
    await request(`/donations/${result.donation.id}/alert`, { method: "POST", body: {} });
    return result;
  },
  async listDonations() { return request("/donations"); },
  async acceptDonation({ donationId }) { return request(`/donations/${donationId}/accept`, { method: "POST", body: {} }); },
  async verifyHandover({ donationId, enteredOtp }) { return request(`/donations/${donationId}/verify-handover`, { method: "POST", body: { otp: enteredOtp } }); },
  async getProfile(role) {
    if (!token(role)) return null;
    try { return publicUser(await request("/profile", { role })); } catch { return null; }
  },
  async updateProfile(patch, role) {
    const values = { ...patch };
    if (values.password) {
      if (!FIREBASE_API_KEY && !AUTH_EMULATOR_HOST) throw new Error("Set Firebase Authentication configuration to update the password.");
      const authUrl = AUTH_EMULATOR_HOST
        ? `http://${AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-api-key`
        : `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${FIREBASE_API_KEY}`;
      const response = await fetch(authUrl, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: await freshToken(role), password: values.password, returnSecureToken: true }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Password update failed.");
      saveTokens(result, role);
      delete values.password;
    }
    return publicUser(await request("/profile", { method: "PATCH", body: values, role }));
  },
  async registerProvider(data) {
    const latlng = coordinates(data.mapPin);
    await request("/auth/register-provider", { method: "POST", body: { ...data, ...latlng, fssaiNo: data.fssaiNumber }, role: "provider" });
    await firebaseSignIn(data.email, data.password, "provider");
    return publicUser(await request("/profile", { role: "provider" }));
  },
  async registerReceiver(data) {
    const file = typeof document !== "undefined" ? document.querySelector('input[type="file"]')?.files?.[0] : null;
    if (!file) throw new Error("Select the government ID document before registering.");
    const formData = new FormData();
    formData.append("payload_json", JSON.stringify({ ...data, ...coordinates(data.mapPin) }));
    formData.append("gov_id_doc", file);
    await request("/auth/register-receiver", { method: "POST", formData, role: "receiver" });
    await firebaseSignIn(data.email, data.password, "receiver");
    return publicUser(await request("/profile", { role: "receiver" }));
  },
  async login({ identifier, password, role }) {
    await firebaseSignIn(identifier, password, role);
    const profile = publicUser(await request("/profile", { role }));
    if (role && profile.role !== role) throw new Error(`This account is registered as a ${profile.role}.`);
    return profile;
  },
  async logout(role) {
    if (typeof window !== "undefined") {
      const keys = tokenKeys(role);
      window.localStorage.removeItem(keys.token);
      window.localStorage.removeItem(keys.refresh);
      window.localStorage.removeItem(keys.expiry);
    }
    return { ok: true };
  },
};
