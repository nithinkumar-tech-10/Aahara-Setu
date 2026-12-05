/**
 * Hand-written regex fallback parser for surplus food descriptions when offline or AI unavailable.
 * Clearly labelled as basic non-AI fill.
 */

const NON_VEG_WORDS = ["non-veg", "non veg", "chicken", "mutton", "egg", "fish", "prawn", "meat"];
const VEG_WORDS = ["veg", "vegetarian", "dal", "paneer", "rice", "roti", "chapati", "idli", "dosa", "pulao", "khichdi", "sabzi", "sambhar", "curd"];

function detectCategory(text) {
  const lower = text.toLowerCase();
  if (NON_VEG_WORDS.some((w) => lower.includes(w))) return "Non-Veg";
  if (VEG_WORDS.some((w) => lower.includes(w))) return "Veg";
  return null;
}

function parseCookedMinutesAgo(text) {
  const lower = text.toLowerCase();
  if (/\bhalf\s+(?:an\s+)?hour\s+(?:ago|back)\b/.test(lower)) return 30;

  const minMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:min|mins|minute|minutes)\s*(?:ago|back)/);
  if (minMatch) return Math.min(1440, Math.round(Number(minMatch[1])));

  const hrMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\s*(?:ago|back)/);
  if (hrMatch) return Math.min(1440, Math.round(Number(hrMatch[1]) * 60));

  return null;
}

function parseClockTime(text) {
  const match = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!match) return null;
  const hh = String(match[1]).padStart(2, "0");
  const mm = match[2];
  return `${hh}:${mm}`;
}

export function parseDonationLocal(rawText) {
  const text = String(rawText ?? "").trim();
  const category = detectCategory(text);
  const cooked_minutes_ago = parseCookedMinutesAgo(text);
  const cooked_clock_time = cooked_minutes_ago === null ? parseClockTime(text) : null;

  const qtyMatches = [];
  const qtyRegex = /(\d+(?:\.\d+)?)\s*(kg|kgs|kilo|kilos|quintal|quintals|g|gm|gms|grams)\b(?:\s+(?:of\s+)?([a-zA-Z][a-zA-Z\s]{1,30}?))?(?=,|\band\b|\bcooked\b|$)/gi;
  let m;
  while ((m = qtyRegex.exec(text)) !== null) {
    const val = Number(m[1]);
    const unit = m[2].toLowerCase();
    let kg = val;
    if (unit.startsWith("quintal")) kg = val * 100;
    else if (unit === "g" || unit === "gm" || unit === "gms" || unit === "grams") kg = val / 1000;

    const dishPart = (m[3] || "").trim().replace(/\s+/g, " ");
    qtyMatches.push({
      name: dishPart || "Surplus meal",
      quantity_kg: Number(kg.toFixed(2)),
      category,
      note: null,
    });
  }

  const items =
    qtyMatches.length > 0
      ? qtyMatches.slice(0, 10)
      : [
          {
            name: text.slice(0, 60) || "Surplus food",
            quantity_kg: null,
            category,
            note: null,
          },
        ];

  const missing = [];
  if (!items.some((i) => typeof i.quantity_kg === "number")) missing.push("quantity_kg");
  if (!category) missing.push("category");
  if (cooked_minutes_ago === null && cooked_clock_time === null) missing.push("cooked_time");

  return {
    items,
    cooked_minutes_ago,
    cooked_clock_time,
    description: text.slice(0, 160),
    missing,
  };
}
