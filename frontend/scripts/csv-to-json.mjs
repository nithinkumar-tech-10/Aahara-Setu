/**
 * Plain Node CSV-to-JSON converter for AaharSetu dishes.
 * Handles quoted commas without any external CSV library.
 * Usage: node scripts/csv-to-json.mjs
 */
import fs from "fs";
import path from "path";

const CSV_PATH = path.join(process.cwd(), "data", "indian_food_ingredient_breakdown_100.csv");
const OUT_PATH = path.join(process.cwd(), "data", "dishes.json");

function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function main() {
  if (!fs.existsSync(CSV_PATH)) {
    console.error(`CSV file not found at ${CSV_PATH}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(CSV_PATH, "utf-8");
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    console.error("CSV has no data rows.");
    process.exit(1);
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dishesMap = new Map();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? "";
    });

    const dishName = row.dish_name || row.dish || row.name;
    if (!dishName) continue;

    const id = dishName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    if (!dishesMap.has(id)) {
      dishesMap.set(id, {
        id,
        name: dishName,
        category: row.category || "Curries",
        servingGrams: Number(row.serving_portion_grams || row.serving_grams || row.serving_g || 250),
        cookedYieldPer100Kg: Number(row.cooked_yield_100_diners_kg || row.cooked_yield_per_100_kg || 28),
        ingredients: [],
      });
    }

    const dish = dishesMap.get(id);
    const ingName = row.ingredient_name || row.ingredient;
    if (ingName) {
      dish.ingredients.push({
        name: ingName,
        category: row.ingredient_category || "Grocery",
        gramsPerPerson: Number(row.raw_grams_per_person || row.grams_per_person || row.grams || 20),
        prepNote: row.catering_preparation_notes || row.prep_note || "Standard prep",
      });
    }
  }

  const output = Array.from(dishesMap.values());
  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2), "utf-8");
  console.log(`Generated ${output.length} dishes in ${OUT_PATH}`);
}

main();
