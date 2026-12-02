"use client";

import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/auth/AuthContext";
import { PortalShell } from "@/components/layout/PortalShell";
import { ProgressRing } from "@/components/charts/ProgressRing";
import { SampleChip } from "@/components/ui/SampleChip";
import { UploadIcon, DownloadIcon, CheckIcon, AlertIcon } from "@/components/icons";
import { createDonation, listDonations, verifyHandover } from "@/lib/api";
import { deriveSafetyCountdown, downloadCsv, OTP_LENGTH } from "@/lib/format";
import { validateUploadFile } from "@/lib/validation";

const STEPS = ["Listed", "Alerted", "Accepted", "Picked up", "Delivered"];

export default function ProviderDonatePage() {
  const [dishName, setDishName] = useState("Dal Tadka & Rice");
  const [surplusKg, setSurplusKg] = useState(15);
  const [gramsPerMeal, setGramsPerMeal] = useState(300);
  const [cookedAt, setCookedAt] = useState(() =>
    new Date(Date.now() - 20 * 60 * 1000).toISOString().slice(0, 16)
  );
  const [temperatureC, setTemperatureC] = useState(64);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const [imageCheck, setImageCheck] = useState(null); // null | { state, disclaimer }
  const [cautionConfirmed, setCautionConfirmed] = useState(false);
  const [scrapDiverted, setScrapDiverted] = useState(false);

  const [donations, setDonations] = useState([]);
  const [nearbyReceivers, setNearbyReceivers] = useState([]);
  const [otpValues, setOtpValues] = useState({});
  const [otpAttempts, setOtpAttempts] = useState({});
  const [otpFeedback, setOtpFeedback] = useState({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    listDonations().then(setDonations);
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const autoMeals = Math.max(1, Math.round((Number(surplusKg) * 1000) / (Number(gramsPerMeal) || 300)));
  const countdown = deriveSafetyCountdown(new Date(cookedAt).toISOString(), nowMs);

  function handlePhoto(file) {
    if (!file) return;
    const check = validateUploadFile(file, { allowPdf: false });
    if (!check.valid) {
      setPhotoError(check.message);
      return;
    }
    setPhotoError("");
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(reader.result);
    reader.readAsDataURL(file);
  }

  function runImageCheck(simulatedState) {
    setScrapDiverted(false);
    setCautionConfirmed(false);
    const state =
      simulatedState ||
      (temperatureC >= 15 && temperatureC <= 45
        ? "caution"
        : "no visible spoilage");
    setImageCheck({
      state,
      disclaimer: "Visual estimate only, not a food-safety certification.",
    });
  }

  async function handleSendAlert(e) {
    e.preventDefault();
    if (countdown.expired) return;
    if (imageCheck?.state === "suspected spoilage") return;
    if (imageCheck?.state === "caution" && !cautionConfirmed) return;

    const res = await createDonation({
      dishName,
      surplusKg,
      gramsPerMeal,
      cookedAt: new Date(cookedAt).toISOString(),
      temperatureC,
      imageCheckStatus: imageCheck?.state || "no visible spoilage",
    });
    setNearbyReceivers(res.nearbyReceivers || []);
    setDonations(await listDonations());
  }

  async function handleVerifyOtp(donationId) {
    const attempts = otpAttempts[donationId] || 0;
    if (attempts >= 5) return;

    const enteredOtp = otpValues[donationId] || "";
    const res = await verifyHandover({ donationId, enteredOtp });
    if (!res.ok) {
      const nextAttempts = attempts + 1;
      setOtpAttempts((p) => ({ ...p, [donationId]: nextAttempts }));
      setOtpFeedback((p) => ({
        ...p,
        [donationId]:
          nextAttempts >= 5
            ? "Handover locked after 5 failed attempts."
            : `${res.message} (${5 - nextAttempts} attempts remaining)`,
      }));
      return;
    }

    setOtpFeedback((p) => ({
      ...p,
      [donationId]: "Handover verified! Tamper-evident log updated.",
    }));
    setDonations(await listDonations());
  }

  function exportHistoryCsv() {
    downloadCsv(
      "aaharsetu-donation-history.csv",
      ["Dish", "Kg", "Est. Meals", "Status", "Image Check", "Cooked At"],
      donations.map((d) => [
        d.dishName,
        d.surplusKg,
        d.estimatedMeals,
        d.status,
        d.imageCheckStatus,
        d.cookedAt,
      ])
    );
  }

  const canSendAlert =
    !countdown.expired &&
    imageCheck &&
    imageCheck.state !== "suspected spoilage" &&
    (imageCheck.state === "no visible spoilage" || cautionConfirmed);

  return (
    <RoleGuard requiredRole="provider">
      <PortalShell role="provider">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
                Food Donation &amp; 2.5-Hour Safety Dispatch
              </h1>
              <p className="text-sm text-secondary mt-1">
                Log surplus food, run a visual check, alert nearby receivers within 5 km, and verify OTP handover.
              </p>
            </div>
            <SampleChip label="Sample data" />
          </div>

          <form onSubmit={handleSendAlert} className="saas-card p-6 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="don-dish" className="block text-xs font-medium text-charcoal mb-1">Dish Name</label>
                  <input id="don-dish" type="text" value={dishName} onChange={(e) => setDishName(e.target.value)} required className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
                </div>
                <div>
                  <label htmlFor="don-kg" className="block text-xs font-medium text-charcoal mb-1">
                    Surplus Weight (kg) — <span className="text-emerald-primary font-semibold">~{autoMeals} meals</span>
                  </label>
                  <input id="don-kg" type="number" step="0.5" min={0.5} value={surplusKg} onChange={(e) => setSurplusKg(Math.max(0.5, Number(e.target.value) || 0.5))} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm tabular-nums-strict" />
                </div>
                <div>
                  <label htmlFor="don-grams" className="block text-xs font-medium text-charcoal mb-1">Grams per Meal</label>
                  <input id="don-grams" type="number" min={100} max={1000} value={gramsPerMeal} onChange={(e) => setGramsPerMeal(Math.max(100, Number(e.target.value) || 300))} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm tabular-nums-strict" />
                </div>
                <div>
                  <label htmlFor="don-temp" className="block text-xs font-medium text-charcoal mb-1">Current Temperature (°C)</label>
                  <input id="don-temp" type="number" value={temperatureC} onChange={(e) => setTemperatureC(Number(e.target.value) || 0)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm tabular-nums-strict" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="don-cooked" className="block text-xs font-medium text-charcoal mb-1">Cooked Time</label>
                  <input id="don-cooked" type="datetime-local" value={cookedAt} onChange={(e) => setCookedAt(e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
                </div>
              </div>

              {/* Safety Countdown Ring */}
              <div className="lg:col-span-4 p-4 rounded-xl bg-bg-alt border border-border-subtle flex flex-col items-center text-center gap-2">
                <ProgressRing
                  progress={countdown.progress}
                  zone={countdown.zone}
                  centerText={countdown.expired ? "EXPIRED" : countdown.formatted}
                  subText="2h 30m window"
                />
                <p className="text-xs font-semibold text-charcoal">
                  {countdown.expired ? "Safety window expired — dispatch blocked" : "Time remaining from cooked time"}
                </p>
                <span className="sr-only" aria-live="polite">
                  {countdown.expired ? "Safety window expired" : `${countdown.minutesLeft} minutes remaining`}
                </span>
              </div>
            </div>

            {/* Photo Drag-and-Drop + Run Image Check */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center pt-2 border-t border-border-subtle">
              <div className="md:col-span-5">
                <label
                  htmlFor="don-photo"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handlePhoto(e.dataTransfer.files[0]);
                  }}
                  className="relative flex flex-col items-center justify-center h-40 rounded-xl border-2 border-dashed border-border-subtle bg-bg-alt hover:border-emerald-primary cursor-pointer overflow-hidden text-center p-4"
                >
                  {photoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photoPreview} alt="Tray preview" className="absolute inset-0 w-full h-full object-cover" />
                  ) : (
                    <>
                      <UploadIcon className="w-6 h-6 text-emerald-primary mb-1" />
                      <span className="text-xs font-medium text-charcoal">Drop tray photo or click to upload</span>
                      <span className="text-[11px] text-secondary">JPG or PNG, max 4 MB</span>
                    </>
                  )}
                  <input id="don-photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => handlePhoto(e.target.files?.[0])} />
                </label>
                {photoError ? <p className="text-xs text-red-600 mt-1">{photoError}</p> : null}
              </div>

              <div className="md:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => runImageCheck()}
                    className="touch-target px-4 py-2 rounded-xl bg-emerald-deep text-white text-xs sm:text-sm font-semibold hover:bg-emerald-primary transition-colors"
                  >
                    Run image check
                  </button>
                  <span className="text-[11px] text-secondary">Mock test states:</span>
                  <button type="button" onClick={() => runImageCheck("caution")} className="px-2.5 py-1 rounded-lg border border-border-subtle text-xs text-amber-700 hover:bg-amber-50">
                    Caution
                  </button>
                  <button type="button" onClick={() => runImageCheck("suspected spoilage")} className="px-2.5 py-1 rounded-lg border border-border-subtle text-xs text-red-700 hover:bg-red-50">
                    Spoiled
                  </button>
                </div>

                {imageCheck ? (
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      imageCheck.state === "no visible spoilage"
                        ? "bg-mint-soft border-emerald-primary/30 text-emerald-deep"
                        : imageCheck.state === "caution"
                        ? "bg-amber-50 border-amber-200 text-amber-900"
                        : "bg-red-50 border-red-200 text-red-900"
                    }`}
                  >
                    <p className="font-semibold uppercase tracking-wide">
                      Result: {imageCheck.state}
                    </p>
                    <p>{imageCheck.disclaimer}</p>

                    {imageCheck.state === "caution" ? (
                      <label className="flex items-center gap-2 cursor-pointer font-medium pt-1">
                        <input
                          type="checkbox"
                          checked={cautionConfirmed}
                          onChange={(e) => setCautionConfirmed(e.target.checked)}
                          className="accent-emerald-primary"
                        />
                        I have personally checked smell, texture and temperature
                      </label>
                    ) : null}

                    {imageCheck.state === "suspected spoilage" ? (
                      <div className="pt-1 space-y-2">
                        <p>Human donation is blocked.</p>
                        <button
                          type="button"
                          onClick={() => setScrapDiverted(true)}
                          className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-semibold text-xs"
                        >
                          Send to scrap diversion
                        </button>
                        {scrapDiverted ? (
                          <p className="font-semibold text-emerald-deep">
                            Batch logged for scrap diversion (mock).
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={!canSendAlert}
                  className="touch-target px-5 py-2.5 rounded-xl bg-emerald-primary text-white text-sm font-semibold hover:bg-emerald-hover disabled:opacity-45 transition-colors"
                >
                  Send alert to nearby receivers
                </button>
              </div>
            </div>
          </form>

          {/* Nearby Receivers */}
          {nearbyReceivers.length > 0 ? (
            <section className="saas-card p-6 space-y-3">
              <h2 className="font-heading text-lg font-bold text-charcoal">
                Nearby Verified Receivers (within 5 km · Sample)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {nearbyReceivers.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl bg-bg-alt border border-border-subtle text-xs space-y-1">
                    <p className="font-semibold text-charcoal">{r.name}</p>
                    <p className="text-secondary">{r.orgType} · {r.distanceKm} km away</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Active & History Offers with Stepper + OTP Handover */}
          <section className="saas-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-heading text-lg font-bold text-charcoal">
                Donation History &amp; OTP Handover
              </h2>
              <button
                type="button"
                onClick={exportHistoryCsv}
                className="touch-target px-3.5 py-2 rounded-xl border border-border-subtle text-xs font-semibold text-charcoal hover:border-emerald-primary inline-flex items-center gap-1.5"
              >
                <DownloadIcon className="w-4 h-4" />
                Export CSV
              </button>
            </div>

            <div className="space-y-4">
              {donations.map((don) => {
                const stepIdx = Math.max(0, STEPS.indexOf(don.status));
                const attempts = otpAttempts[don.id] || 0;
                const locked = attempts >= 5;

                return (
                  <div key={don.id} className="p-4 rounded-xl border border-border-subtle bg-bg-alt space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-heading font-bold text-charcoal">
                          {don.dishName}{" "}
                          {don.isSample ? <SampleChip label="Sample" /> : null}
                        </p>
                        <p className="text-xs text-secondary">
                          {don.surplusKg} kg · ~{don.estimatedMeals} meals · {don.imageCheckStatus}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-mint-soft text-emerald-deep text-xs font-semibold">
                        {don.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {STEPS.map((st, idx) => (
                        <div
                          key={st}
                          className={`py-1 px-2 rounded-lg text-center text-[11px] font-medium border ${
                            idx <= stepIdx
                              ? "bg-mint-soft border-emerald-primary/30 text-emerald-deep"
                              : "bg-white border-border-subtle text-secondary"
                          }`}
                        >
                          {st}
                        </div>
                      ))}
                    </div>

                    {don.status === "Accepted" ? (
                      <div className="p-3 rounded-xl bg-white border border-border-subtle flex flex-wrap items-center gap-3">
                        <span className="text-xs font-medium text-charcoal">
                          Accepted by {don.acceptedBy?.name}. Enter {OTP_LENGTH}-digit driver OTP:
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={OTP_LENGTH}
                          disabled={locked}
                          value={otpValues[don.id] || ""}
                          onChange={(e) =>
                            setOtpValues((p) => ({
                              ...p,
                              [don.id]: e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH),
                            }))
                          }
                          placeholder={"0".repeat(OTP_LENGTH)}
                          aria-label={`Enter ${OTP_LENGTH}-digit handover OTP`}
                          className="w-28 touch-target px-3 py-1.5 rounded-xl border border-border-subtle text-center font-heading font-bold tracking-widest text-sm"
                        />
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => handleVerifyOtp(don.id)}
                          className="touch-target px-4 py-2 rounded-xl bg-emerald-primary text-white text-xs font-semibold hover:bg-emerald-hover disabled:opacity-45 inline-flex items-center gap-1.5"
                        >
                          <CheckIcon className="w-4 h-4" />
                          Verify Handover
                        </button>
                        {otpFeedback[don.id] ? (
                          <span className="text-xs font-medium text-emerald-deep flex items-center gap-1">
                            <AlertIcon className="w-3.5 h-3.5" />
                            {otpFeedback[don.id]}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
