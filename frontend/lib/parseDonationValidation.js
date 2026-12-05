/**
 * Strict server-side validation and field stripping for Gemini /api/parse-donation output.
 */

const ALLOWED_CATEGORIES = new Set(["Veg", "Non-Veg"]);
const ALLOWED_MISSING = new Set(["quantity_kg", "category", "cooked_time"]);

export function validateParsedDonation(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Response must be a JSON object." };
  }

  if (!Array.isArray(raw.items) || raw.items.length < 1 || raw.items.length > 10) {
    return { ok: false, error: "items must be an array of 1 to 10 entries." };
  }

  const cleanItems = [];
  for (const item of raw.items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, error: "Each item must be an object." };
    }
    const name = typeof item.name === "string" ? item.name.trim().slice(0, 120) : "";
    if (!name) {
      return { ok: false, error: "Each item must have a non-empty name." };
    }

    let quantity_kg = null;
    if (item.quantity_kg !== null && item.quantity_kg !== undefined) {
      const n = Number(item.quantity_kg);
      if (!Number.isFinite(n) || n < 0.1 || n > 10000) {
        return { ok: false, error: "quantity_kg must be between 0.1 and 10000 or null." };
      }
      quantity_kg = Number(n.toFixed(2));
    }

    let category = null;
    if (item.category !== null && item.category !== undefined) {
      if (!ALLOWED_CATEGORIES.has(item.category)) {
        return { ok: false, error: "category must be 'Veg', 'Non-Veg', or null." };
      }
      category = item.category;
    }

    const note =
      typeof item.note === "string" && item.note.trim()
        ? item.note.trim().slice(0, 160)
        : null;

    cleanItems.push({ name, quantity_kg, category, note });
  }

  let cooked_minutes_ago = null;
  if (raw.cooked_minutes_ago !== null && raw.cooked_minutes_ago !== undefined) {
    const mins = Number(raw.cooked_minutes_ago);
    if (!Number.isFinite(mins) || mins < 0 || mins > 1440) {
      return { ok: false, error: "cooked_minutes_ago must be between 0 and 1440 or null." };
    }
    cooked_minutes_ago = Math.round(mins);
  }

  let cooked_clock_time = null;
  if (raw.cooked_clock_time !== null && raw.cooked_clock_time !== undefined) {
    const str = String(raw.cooked_clock_time).trim();
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(str)) {
      return { ok: false, error: "cooked_clock_time must be HH:MM 24-hour format or null." };
    }
    cooked_clock_time = str;
  }

  const description =
    typeof raw.description === "string" ? raw.description.trim().slice(0, 240) : "";

  const missing = Array.isArray(raw.missing)
    ? Array.from(new Set(raw.missing.filter((m) => ALLOWED_MISSING.has(m))))
    : [];

  return {
    ok: true,
    data: {
      items: cleanItems,
      cooked_minutes_ago,
      cooked_clock_time,
      description,
      missing,
    },
  };
}
