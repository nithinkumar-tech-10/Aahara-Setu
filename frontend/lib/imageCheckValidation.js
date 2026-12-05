export const ALLOWED_FRESHNESS = ["SAFE", "CAUTION", "UNSAFE", "UNCLEAR"];
export const ALLOWED_METHODS = ["gemini", "manual", "demo"];

export function validateImageCheckResult(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false };
  }

  if (typeof raw.is_food_tray !== "boolean") {
    return { ok: false };
  }

  if (typeof raw.freshness !== "string" || !ALLOWED_FRESHNESS.includes(raw.freshness)) {
    return { ok: false };
  }

  if (typeof raw.confidence !== "number" || !Number.isFinite(raw.confidence) || raw.confidence < 0 || raw.confidence > 1) {
    return { ok: false };
  }

  if (!Array.isArray(raw.visible_signs)) {
    return { ok: false };
  }

  const visible_signs = raw.visible_signs
    .filter((item) => typeof item === "string")
    .map((item) => item.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, 6);

  return {
    ok: true,
    data: {
      is_food_tray: raw.is_food_tray,
      freshness: raw.freshness,
      visible_signs,
      confidence: Number(raw.confidence.toFixed(3)),
    },
  };
}

export function mapFreshnessToLegacyStatus(freshness) {
  if (freshness === "UNSAFE") return "suspected spoilage";
  if (freshness === "CAUTION" || freshness === "UNCLEAR") return "caution";
  return "no visible spoilage";
}

export function canSendDonationAlert({
  hasCookedTime,
  expired,
  imageCheck,
  cautionConfirmed,
  manualConfirmed,
  hasPhoto,
}) {
  if (!hasCookedTime || expired) return false;
  if (!imageCheck) return false;

  if (imageCheck.method === "manual") {
    return Boolean(manualConfirmed);
  }

  if (imageCheck.method === "gemini" && !hasPhoto) {
    return false;
  }

  if (imageCheck.freshness === "UNSAFE" || imageCheck.freshness === "UNCLEAR") {
    return false;
  }

  if (imageCheck.freshness === "CAUTION") {
    return Boolean(cautionConfirmed);
  }

  return imageCheck.freshness === "SAFE";
}
