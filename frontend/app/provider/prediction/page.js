"use client";

import { useEffect, useMemo, useState } from "react";
import dishesData from "@/data/dishes.json";
import { RoleGuard } from "@/components/auth/AuthContext";
import { PortalShell } from "@/components/layout/PortalShell";
import { BarChart } from "@/components/charts/BarChart";
import { SampleChip } from "@/components/ui/SampleChip";
import { AlertIcon, CheckIcon, DownloadIcon, SearchIcon } from "@/components/icons";
import { getGroceryList, predictWaste } from "@/lib/api";
import { downloadCsv, formatInr } from "@/lib/format";

const PRESETS = [50, 100, 500, 1000, 5000];
const CATEGORIES = ["All", ...Array.from(new Set(dishesData.map((d) => d.category)))];

export default function ProviderPredictionPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedDish, setSelectedDish] = useState(dishesData[0]);
  const [headcount, setHeadcount] = useState(500);
  const [plannedKg, setPlannedKg] = useState(175);
  const [costPerKg, setCostPerKg] = useState(45);
  const [eventMode, setEventMode] = useState("normal"); // normal | weekend | exam | fest

  const [prediction, setPrediction] = useState(null);
  const [grocery, setGrocery] = useState({ ingredients: [], rawTotalKg: 0, hydrationLiters: 0 });
  const [apiError, setApiError] = useState("");

  const filteredDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dishesData.filter((d) => {
      if (category !== "All" && d.category !== category) return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [search, category]);

  const expectedConsumptionKg = useMemo(() => {
    const base = (headcount * (Number(selectedDish?.servingGrams) || 250)) / 1000;
    const mod =
      eventMode === "weekend"
        ? 0.85
        : eventMode === "exam"
        ? 0.9
        : eventMode === "fest"
        ? 1.15
        : 1;
    return Number((base * mod).toFixed(2));
  }, [headcount, selectedDish, eventMode]);

  useEffect(() => {
    let active = true;
    setApiError("");
    Promise.all([
      predictWaste({ expectedKg: expectedConsumptionKg, plannedKg, costPerKg }),
      getGroceryList({ dish: selectedDish, headcount }),
    ])
      .then(([predRes, grocRes]) => {
        if (!active) return;
        setPrediction(predRes);
        setGrocery(grocRes);
      })
      .catch((err) => {
        if (!active) return;
        setApiError(err?.message || "Failed to load prediction.");
      });
    return () => {
      active = false;
    };
  }, [expectedConsumptionKg, plannedKg, costPerKg, selectedDish, headcount]);

  function handleExportCsv() {
    downloadCsv(
      `aaharsetu-grocery-${selectedDish.id}-${headcount}.csv`,
      ["Ingredient", "Category", "Grams Per Person", "Total Kg", "Prep Note", "Flag"],
      grocery.ingredients.map((i) => [
        i.ingredient,
        i.category,
        i.gramsPerPerson,
        i.totalKg,
        i.prepNote,
        i.checkQuantity ? "Check quantity (>400g)" : "OK",
      ])
    );
  }

  return (
    <RoleGuard requiredRole="provider">
      <PortalShell role="provider">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
                Food Prediction &amp; Grocery BOM
              </h1>
              <p className="text-sm text-secondary mt-1">
                Standard estimates, adjust to your kitchen.
              </p>
            </div>
            <SampleChip label="Mock rule estimate" />
          </div>

          {/* Controls */}
          <section className="saas-card p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label htmlFor="pred-headcount" className="block text-xs font-medium text-charcoal mb-1.5">
                  Headcount (1 – 50,000)
                </label>
                <input
                  id="pred-headcount"
                  type="number"
                  min={1}
                  max={50000}
                  value={headcount}
                  onChange={(e) => setHeadcount(Math.max(1, Math.min(50000, Number(e.target.value) || 1)))}
                  className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm tabular-nums-strict"
                />
              </div>

              <div>
                <label htmlFor="pred-planned" className="block text-xs font-medium text-charcoal mb-1.5">
                  Planned Cooked Batch (kg)
                </label>
                <input
                  id="pred-planned"
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={10000}
                  value={plannedKg}
                  onChange={(e) => setPlannedKg(Math.max(0.1, Math.min(10000, Number(e.target.value) || 0.1)))}
                  className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm tabular-nums-strict"
                />
              </div>

              <div>
                <label htmlFor="pred-cost" className="block text-xs font-medium text-charcoal mb-1.5">
                  Avg. Raw Grocery Cost (₹/kg)
                </label>
                <input
                  id="pred-cost"
                  type="number"
                  min={1}
                  value={costPerKg}
                  onChange={(e) => setCostPerKg(Math.max(1, Number(e.target.value) || 45))}
                  className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm tabular-nums-strict"
                />
              </div>

              <div>
                <label htmlFor="pred-event" className="block text-xs font-medium text-charcoal mb-1.5">
                  Event Modifier
                </label>
                <select
                  id="pred-event"
                  value={eventMode}
                  onChange={(e) => setEventMode(e.target.value)}
                  className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm bg-white"
                >
                  <option value="normal">Regular Day (1.0x)</option>
                  <option value="weekend">Weekend (0.85x)</option>
                  <option value="exam">Exam Week (0.90x)</option>
                  <option value="fest">College Fest (1.15x)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-secondary mr-1">Headcount presets:</span>
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setHeadcount(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    headcount === p
                      ? "bg-emerald-primary text-white border-emerald-primary"
                      : "bg-white text-charcoal border-border-subtle hover:border-emerald-primary"
                  }`}
                >
                  {p.toLocaleString("en-IN")}
                </button>
              ))}
            </div>

            {/* Searchable 100-dish picker */}
            <div className="pt-2 border-t border-border-subtle space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs font-semibold text-charcoal">
                  Select Dish ({dishesData.length} Indian Dishes) — Selected:{" "}
                  <span className="text-emerald-primary">{selectedDish?.name}</span>
                </p>
                <div className="relative w-full sm:w-64">
                  <SearchIcon className="w-4 h-4 text-secondary absolute left-3 top-3.5" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search 100 dishes..."
                    aria-label="Search dishes"
                    className="w-full touch-target pl-9 pr-3 py-2 rounded-xl border border-border-subtle text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      category === c
                        ? "bg-emerald-deep text-white"
                        : "bg-grey-light text-secondary hover:text-charcoal"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
                {filteredDishes.map((dish) => {
                  const active = selectedDish?.id === dish.id;
                  return (
                    <button
                      key={dish.id}
                      type="button"
                      onClick={() => setSelectedDish(dish)}
                      className={`text-left p-2.5 rounded-xl border text-xs transition-colors ${
                        active
                          ? "bg-mint-soft border-emerald-primary text-emerald-deep font-semibold"
                          : "bg-white border-border-subtle text-charcoal hover:border-emerald-primary"
                      }`}
                    >
                      <span className="block truncate">{dish.name}</span>
                      <span className="text-[11px] text-secondary font-normal">
                        {dish.category} · {dish.servingGrams}g/srv
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Alert Banner */}
          {apiError ? (
            <div role="alert" className="p-4 rounded-card border bg-red-50 border-red-200 text-red-800 text-sm">
              {apiError}
            </div>
          ) : null}
          {prediction ? (
            <div
              className={`p-4 rounded-card border flex items-start gap-3 ${
                prediction.status === "overcooking"
                  ? "bg-amber-50 border-amber-200 text-amber-900"
                  : prediction.status === "shortage"
                  ? "bg-red-50 border-red-200 text-red-900"
                  : "bg-mint-soft border-emerald-primary/30 text-emerald-deep"
              }`}
            >
              {prediction.status === "balanced" ? (
                <CheckIcon className="w-5 h-5 shrink-0 mt-0.5 text-emerald-primary" />
              ) : (
                <AlertIcon className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div className="text-sm">
                {prediction.status === "overcooking" ? (
                  <p>
                    <strong>Overcooking Alert (estimate):</strong> Planned batch is{" "}
                    <strong>{prediction.predictedWasteKg} kg</strong> above expected consumption. Recommended batch:{" "}
                    <strong>{prediction.recommendedBatchKg} kg</strong> (estimated saving:{" "}
                    <strong>{formatInr(prediction.estimatedSavingsInr)}</strong>).
                  </p>
                ) : prediction.status === "shortage" ? (
                  <p>
                    <strong>Shortage Warning (estimate):</strong> Planned batch is below expected consumption ({prediction.expectedKg} kg). Consider increasing to {prediction.recommendedBatchKg} kg.
                  </p>
                ) : (
                  <p>
                    <strong>Balanced Batch (estimate):</strong> Planned weight is within tolerance (max 0.5 kg or 2%) of expected consumption.
                  </p>
                )}
              </div>
            </div>
          ) : null}

          {/* Result KPIs + Chart */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="saas-card p-5">
              <p className="text-xs text-secondary">Expected Consumption (est.)</p>
              <p className="font-heading text-2xl font-bold text-charcoal mt-1 tabular-nums-strict">
                {expectedConsumptionKg} kg
              </p>
            </div>
            <div className="saas-card p-5">
              <p className="text-xs text-secondary">Predicted Waste (mock rule)</p>
              <p className="font-heading text-2xl font-bold text-emerald-primary mt-1 tabular-nums-strict">
                {prediction?.predictedWasteKg ?? 0} kg
              </p>
            </div>
            <div className="saas-card p-5">
              <p className="text-xs text-secondary">Estimated Savings</p>
              <p className="font-heading text-2xl font-bold text-charcoal mt-1 tabular-nums-strict">
                {formatInr(prediction?.estimatedSavingsInr ?? 0)}
              </p>
            </div>
            <div className="saas-card p-5">
              <p className="text-xs text-secondary">Batch Status</p>
              <p className="font-heading text-xl font-bold text-charcoal mt-1 capitalize">
                {prediction?.status || "—"}
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 saas-card p-6 space-y-4">
              <h2 className="font-heading text-lg font-bold text-charcoal">Batch Comparison</h2>
              <BarChart
                data={[
                  { label: "Planned", kg: plannedKg },
                  { label: "Expected", kg: expectedConsumptionKg },
                  { label: "Waste (est.)", kg: prediction?.predictedWasteKg ?? 0 },
                ]}
                series={[{ key: "kg", label: "Weight (kg)", color: "#168568" }]}
                unit=" kg"
                ariaLabel="Planned versus expected versus predicted waste chart"
              />
              {grocery.hydrationLiters > 0 ? (
                <div className="p-4 rounded-xl bg-mint-soft border border-emerald-primary/20 text-xs text-emerald-deep">
                  <strong>Hydration Box (estimate):</strong> Add approximately{" "}
                  <strong>{grocery.hydrationLiters} L</strong> of cooking water to{" "}
                  {grocery.rawTotalKg} kg dry groceries to reach cooked yield.
                </div>
              ) : null}
            </div>

            <div className="lg:col-span-7 saas-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading text-lg font-bold text-charcoal">Grocery List</h2>
                  <p className="text-xs text-secondary">Exact calculation from dish recipe &amp; headcount</p>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="touch-target px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold text-charcoal hover:border-emerald-primary inline-flex items-center gap-1.5"
                >
                  <DownloadIcon className="w-4 h-4" />
                  Download CSV
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border-subtle text-xs text-secondary uppercase">
                      <th className="py-2 pr-3">Ingredient</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3">g / person</th>
                      <th className="py-2 pr-3">Total (kg)</th>
                      <th className="py-2">Prep Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {grocery.ingredients.map((item) => (
                      <tr key={item.ingredient}>
                        <td className="py-2.5 pr-3 font-medium text-charcoal">
                          {item.ingredient}
                          {item.checkQuantity ? (
                            <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">
                              Check quantity (&gt;400g)
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-secondary">{item.category}</td>
                        <td className="py-2.5 pr-3 tabular-nums-strict">{item.gramsPerPerson} g</td>
                        <td className="py-2.5 pr-3 font-semibold text-emerald-primary tabular-nums-strict">
                          {item.totalKg} kg
                        </td>
                        <td className="py-2.5 text-xs text-secondary">{item.prepNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
