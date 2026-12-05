"use client";

import { useEffect, useRef, useState } from "react";
import { RoleGuard } from "@/components/auth/AuthContext";
import { PortalShell } from "@/components/layout/PortalShell";
import { ProgressRing } from "@/components/charts/ProgressRing";
import { SampleChip } from "@/components/ui/SampleChip";
import {
  VoiceDonationInput,
  MUTE_KEY,
  isSpeechSynthesisSupported,
} from "@/components/provider/VoiceDonationInput";
import { UploadIcon, DownloadIcon, CheckIcon, AlertIcon } from "@/components/icons";
import { createDonation, listDonations, verifyHandover } from "@/lib/api";
import { MOCK_DONATIONS_KEY } from "@/lib/mock/adapter";
import { deriveSafetyCountdown, downloadCsv, OTP_LENGTH } from "@/lib/format";
import { cancelSpeech, speakText } from "@/lib/speech";
import { validateUploadFile } from "@/lib/validation";
import {
  canSendDonationAlert,
  mapFreshnessToLegacyStatus,
} from "@/lib/imageCheckValidation";

const DEMO_CONTROLS_ENABLED = process.env.NEXT_PUBLIC_DEMO_CONTROLS === "1";

function resizeImageToJpegDataUrl(file, maxSide = 1024, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image"));
    };
    img.src = objectUrl;
  });
}

function toLocalDatetimeInput(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function resolveCookedAtFromParsed(minutesAgo, clockTime) {
  if (typeof minutesAgo === "number") {
    return toLocalDatetimeInput(new Date(Date.now() - minutesAgo * 60_000));
  }
  if (typeof clockTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(clockTime)) {
    const [hh, mm] = clockTime.split(":").map(Number);
    const d = new Date();
    d.setHours(hh, mm, 0, 0);
    if (d.getTime() > Date.now()) {
      d.setDate(d.getDate() - 1);
    }
    return toLocalDatetimeInput(d);
  }
  return "";
}

const STEPS = ["Listed", "Alerted", "Accepted", "Picked up", "Delivered"];

export default function ProviderDonatePage() {
  const [dishName, setDishName] = useState("Dal Tadka & Rice");
  const [surplusKg, setSurplusKg] = useState(15);
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [gramsPerMeal, setGramsPerMeal] = useState(300);
  const [cookedAt, setCookedAt] = useState(() =>
    toLocalDatetimeInput(new Date(Date.now() - 20 * 60 * 1000))
  );
  const [missingFields, setMissingFields] = useState([]);
  const [muted, setMuted] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const dishInputRef = useRef(null);
  const [temperatureC, setTemperatureC] = useState(64);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const [imageCheck, setImageCheck] = useState(null);
  const [imageChecking, setImageChecking] = useState(false);
  const [cautionConfirmed, setCautionConfirmed] = useState(false);
  const [manualConfirmed, setManualConfirmed] = useState(false);
  const [scrapDiverted, setScrapDiverted] = useState(false);

  const [donations, setDonations] = useState([]);
  const [nearbyReceivers, setNearbyReceivers] = useState([]);
  const [otpValues, setOtpValues] = useState({});
  const [otpAttempts, setOtpAttempts] = useState({});
  const [otpFeedback, setOtpFeedback] = useState({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    listDonations().then(setDonations).catch(() => {});
    setSpeechSupported(isSpeechSynthesisSupported());
    try {
      setMuted(window.localStorage.getItem(MUTE_KEY) === "1");
    } catch {
      // Ignore
    }
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    const pollId = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        listDonations().then(setDonations).catch(() => {});
      }
    }, 5000);
    function onStorage(e) {
      if (!e.key || e.key === MOCK_DONATIONS_KEY) {
        listDonations().then(setDonations).catch(() => {});
      }
    }
    window.addEventListener("storage", onStorage);
    return () => {
      clearInterval(id);
      clearInterval(pollId);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const hasCookedTime = Boolean(cookedAt);
  const autoMeals = Math.max(1, Math.round((Number(surplusKg) || 0) * 1000 / (Number(gramsPerMeal) || 300)));
  const countdown = hasCookedTime
    ? deriveSafetyCountdown(new Date(cookedAt).toISOString(), nowMs)
    : { progress: 1, zone: "green", formatted: "--:--:--", expired: false, minutesLeft: 150 };

  function handleToggleMute() {
    setMuted((prev) => {
      const next = !prev;
      if (next) cancelSpeech();
      try {
        window.localStorage.setItem(MUTE_KEY, next ? "1" : "0");
      } catch {
        // Ignore
      }
      return next;
    });
  }

  function handleApplyParsed(parsed) {
    const names = (parsed.items || []).map((i) => i.name).filter(Boolean);
    if (names.length > 0) setDishName(names.join(" + "));

    const kgItems = (parsed.items || []).filter((i) => typeof i.quantity_kg === "number");
    if (kgItems.length > 0) {
      const totalKg = kgItems.reduce((sum, i) => sum + i.quantity_kg, 0);
      setSurplusKg(Number(totalKg.toFixed(2)));
    } else {
      setSurplusKg("");
    }

    const firstCat = (parsed.items || []).find((i) => i.category)?.category || "";
    setCategory(firstCat);

    const nextCooked = resolveCookedAtFromParsed(
      parsed.cooked_minutes_ago,
      parsed.cooked_clock_time
    );
    setCookedAt(nextCooked);
    if (parsed.description) setDescription(parsed.description);
    setMissingFields(parsed.missing || []);
  }

  async function handlePhoto(file) {
    if (!file) return;
    const check = validateUploadFile(file, { allowPdf: false });
    if (!check.valid) {
      setPhotoError(check.message);
      return;
    }
    setPhotoError("");
    setImageCheck(null);
    setCautionConfirmed(false);
    setManualConfirmed(false);
    setScrapDiverted(false);
    try {
      const resizedDataUrl = await resizeImageToJpegDataUrl(file);
      setPhotoPreview(resizedDataUrl);
    } catch {
      setPhotoError("Could not read this image. Please try another JPG or PNG file.");
      setPhotoPreview(null);
    }
  }

  async function runImageCheck(simulatedFreshness) {
    setScrapDiverted(false);
    setCautionConfirmed(false);
    setManualConfirmed(false);

    if (simulatedFreshness) {
      setImageCheck({
        freshness: simulatedFreshness,
        visibleSigns:
          simulatedFreshness === "UNSAFE"
            ? ["Simulated mold/spoilage override"]
            : ["Simulated caution override"],
        confidence: null,
        method: "demo",
      });
      return;
    }

    if (!photoPreview) {
      setPhotoError("Please upload a JPG or PNG tray photo first.");
      return;
    }

    setPhotoError("");
    setImageChecking(true);
    try {
      const res = await fetch("/api/image-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl: photoPreview }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error?.message || "Image check unavailable");
      }
      setImageCheck({
        freshness: data.freshness,
        visibleSigns: Array.isArray(data.visible_signs) ? data.visible_signs : [],
        confidence: typeof data.confidence === "number" ? data.confidence : null,
        isFoodTray: Boolean(data.is_food_tray),
        method: "gemini",
      });
    } catch (err) {
      setImageCheck({
        freshness: "UNCLEAR",
        visibleSigns: [],
        confidence: null,
        method: "manual",
        unavailableMessage: err?.message || "Image check unavailable",
      });
    } finally {
      setImageChecking(false);
    }
  }

  async function handleSendAlert(e) {
    e.preventDefault();
    if (!canSendAlert) return;

    try {
      const res = await createDonation({
        dishName,
        surplusKg,
        gramsPerMeal,
        cookedAt: new Date(cookedAt).toISOString(),
        temperatureC,
        imageCheckStatus: mapFreshnessToLegacyStatus(imageCheck.freshness),
        imageCheck: {
          freshness: imageCheck.freshness,
          visibleSigns: imageCheck.visibleSigns || [],
          method: imageCheck.method,
          confidence: imageCheck.confidence ?? null,
        },
        selfCheckConfirmed:
          imageCheck.method === "manual" ? manualConfirmed : cautionConfirmed,
        category,
        description,
      });
      setNearbyReceivers(res.nearbyReceivers || []);
      setDonations(await listDonations());
      if (!muted) speakText("Alert sent to nearby receivers.");
    } catch {
      if (!muted) speakText("Could not send alert. Please check the form.");
    }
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
    Number(surplusKg) > 0 &&
    canSendDonationAlert({
      hasCookedTime,
      expired: countdown.expired,
      imageCheck,
      cautionConfirmed,
      manualConfirmed,
      hasPhoto: Boolean(photoPreview),
    });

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
          </div>

          <VoiceDonationInput
            onApplyParsed={handleApplyParsed}
            onEditItemRequest={() => dishInputRef.current?.focus()}
            muted={muted}
            onToggleMute={handleToggleMute}
            speechSupported={speechSupported}
          />

          <form onSubmit={handleSendAlert} className="saas-card p-6 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="don-dish" className="block text-xs font-medium text-charcoal mb-1">Dish Name</label>
                  <input ref={dishInputRef} id="don-dish" type="text" value={dishName} onChange={(e) => setDishName(e.target.value)} required className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
                </div>
                <div>
                  <label htmlFor="don-kg" className="block text-xs font-medium text-charcoal mb-1">
                    Surplus Weight (kg) — <span className="text-emerald-primary font-semibold">~{autoMeals} meals</span>
                  </label>
                  <input
                    id="don-kg"
                    type="number"
                    step="0.1"
                    min={0.1}
                    value={surplusKg}
                    onChange={(e) => {
                      setSurplusKg(e.target.value);
                      setMissingFields((p) => p.filter((f) => f !== "quantity_kg"));
                    }}
                    className={`w-full touch-target px-3 py-2 rounded-xl border text-sm tabular-nums-strict ${
                      missingFields.includes("quantity_kg") ? "border-amber-500 ring-2 ring-amber-200" : "border-border-subtle"
                    }`}
                  />
                </div>
                <div>
                  <label htmlFor="don-cat" className="block text-xs font-medium text-charcoal mb-1">Category</label>
                  <select
                    id="don-cat"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setMissingFields((p) => p.filter((f) => f !== "category"));
                    }}
                    className={`w-full touch-target px-3 py-2 rounded-xl border bg-white text-sm ${
                      missingFields.includes("category") ? "border-amber-500 ring-2 ring-amber-200" : "border-border-subtle"
                    }`}
                  >
                    <option value="">Select Veg / Non-Veg</option>
                    <option value="Veg">Veg</option>
                    <option value="Non-Veg">Non-Veg</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="don-grams" className="block text-xs font-medium text-charcoal mb-1">Grams per Meal</label>
                  <input id="don-grams" type="number" min={100} max={1000} value={gramsPerMeal} onChange={(e) => setGramsPerMeal(Math.max(100, Number(e.target.value) || 300))} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm tabular-nums-strict" />
                </div>
                <div>
                  <label htmlFor="don-temp" className="block text-xs font-medium text-charcoal mb-1">Current Temperature (°C)</label>
                  <input id="don-temp" type="number" value={temperatureC} onChange={(e) => setTemperatureC(Number(e.target.value) || 0)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm tabular-nums-strict" />
                </div>
                <div>
                  <label htmlFor="don-cooked" className="block text-xs font-medium text-charcoal mb-1">Cooked Time</label>
                  <input
                    id="don-cooked"
                    type="datetime-local"
                    value={cookedAt}
                    onChange={(e) => {
                      setCookedAt(e.target.value);
                      setMissingFields((p) => p.filter((f) => f !== "cooked_time"));
                    }}
                    className={`w-full touch-target px-3 py-2 rounded-xl border text-sm ${
                      missingFields.includes("cooked_time") ? "border-amber-500 ring-2 ring-amber-200" : "border-border-subtle"
                    }`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="don-desc" className="block text-xs font-medium text-charcoal mb-1">Short Description</label>
                  <input id="don-desc" type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional note for receivers" className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
                </div>
              </div>

              {/* Safety Countdown Ring */}
              <div className="lg:col-span-4 p-4 rounded-xl bg-bg-alt border border-border-subtle flex flex-col items-center text-center gap-2">
                <ProgressRing
                  progress={countdown.progress}
                  zone={countdown.zone}
                  centerText={!hasCookedTime ? "SET TIME" : countdown.expired ? "EXPIRED" : countdown.formatted}
                  subText="2h 30m window"
                />
                <p className="text-xs font-semibold text-charcoal">
                  {!hasCookedTime
                    ? "Enter cooked time to start 2.5h timer"
                    : countdown.expired
                    ? "Safety window expired — dispatch blocked"
                    : "Time remaining from cooked time"}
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
                    disabled={!photoPreview || imageChecking}
                    className="touch-target px-4 py-2 rounded-xl bg-emerald-deep text-white text-xs sm:text-sm font-semibold hover:bg-emerald-primary disabled:opacity-50 inline-flex items-center gap-2 transition-colors"
                  >
                    {imageChecking ? (
                      <>
                        <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                        Checking photo...
                      </>
                    ) : (
                      "Run image check"
                    )}
                  </button>
                </div>

                {DEMO_CONTROLS_ENABLED ? (
                  <div className="p-2.5 rounded-xl border border-dashed border-border-subtle bg-bg-alt flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-secondary uppercase tracking-wide">
                      Demo controls:
                    </span>
                    <button
                      type="button"
                      onClick={() => runImageCheck("CAUTION")}
                      className="px-2.5 py-1 rounded-lg border border-border-subtle text-xs text-amber-700 hover:bg-amber-50"
                    >
                      Caution
                    </button>
                    <button
                      type="button"
                      onClick={() => runImageCheck("UNSAFE")}
                      className="px-2.5 py-1 rounded-lg border border-border-subtle text-xs text-red-700 hover:bg-red-50"
                    >
                      Spoiled
                    </button>
                  </div>
                ) : null}

                <p className="text-[11px] text-secondary">
                  AI image analysis (Gemini). Photo is sent to Google&apos;s Gemini API.
                </p>

                {imageCheck ? (
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      imageCheck.method === "manual" ||
                      imageCheck.freshness === "CAUTION" ||
                      imageCheck.freshness === "UNCLEAR"
                        ? "bg-amber-50 border-amber-200 text-amber-900"
                        : imageCheck.freshness === "SAFE"
                        ? "bg-mint-soft border-emerald-primary/30 text-emerald-deep"
                        : "bg-red-50 border-red-200 text-red-900"
                    }`}
                  >
                    {imageCheck.method === "demo" ? (
                      <span className="inline-block px-2 py-0.5 rounded-full bg-white/80 border border-border-subtle text-[10px] font-semibold uppercase tracking-wide">
                        Demo override (simulated)
                      </span>
                    ) : null}

                    {imageCheck.method === "manual" ? (
                      <>
                        <p className="font-semibold uppercase tracking-wide">
                          Image check unavailable
                        </p>
                        {imageCheck.unavailableMessage ? (
                          <p>{imageCheck.unavailableMessage}</p>
                        ) : null}
                        <label className="flex items-center gap-2 cursor-pointer font-medium pt-1">
                          <input
                            type="checkbox"
                            checked={manualConfirmed}
                            onChange={(e) => setManualConfirmed(e.target.checked)}
                            className="accent-emerald-primary"
                          />
                          I have personally inspected this food
                        </label>
                      </>
                    ) : imageCheck.freshness === "UNSAFE" ? (
                      <>
                        <p className="font-semibold uppercase tracking-wide">
                          Suspected spoilage
                        </p>
                        {imageCheck.visibleSigns?.length > 0 ? (
                          <ul className="list-disc pl-4 space-y-0.5">
                            {imageCheck.visibleSigns.map((sign, idx) => (
                              <li key={idx}>{sign}</li>
                            ))}
                          </ul>
                        ) : null}
                        <div className="pt-1 space-y-2">
                          <p className="font-semibold">Donation blocked</p>
                          <button
                            type="button"
                            onClick={() => setScrapDiverted(true)}
                            className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-semibold text-xs"
                          >
                            Send to scrap diversion
                          </button>
                          {scrapDiverted ? (
                            <p className="font-semibold text-emerald-deep">
                              Batch logged for scrap diversion.
                            </p>
                          ) : null}
                        </div>
                      </>
                    ) : imageCheck.freshness === "UNCLEAR" ? (
                      <>
                        <p className="font-semibold uppercase tracking-wide">
                          Photo unclear, retake it in good light
                        </p>
                        {imageCheck.visibleSigns?.length > 0 ? (
                          <ul className="list-disc pl-4 space-y-0.5">
                            {imageCheck.visibleSigns.map((sign, idx) => (
                              <li key={idx}>{sign}</li>
                            ))}
                          </ul>
                        ) : null}
                      </>
                    ) : imageCheck.freshness === "CAUTION" ? (
                      <>
                        <p className="font-semibold uppercase tracking-wide">
                          Caution — inspect before dispatching
                        </p>
                        {imageCheck.visibleSigns?.length > 0 ? (
                          <ul className="list-disc pl-4 space-y-0.5">
                            {imageCheck.visibleSigns.map((sign, idx) => (
                              <li key={idx}>{sign}</li>
                            ))}
                          </ul>
                        ) : null}
                        <p>Visual estimate only, not a food-safety certification.</p>
                        <label className="flex items-center gap-2 cursor-pointer font-medium pt-1">
                          <input
                            type="checkbox"
                            checked={cautionConfirmed}
                            onChange={(e) => setCautionConfirmed(e.target.checked)}
                            className="accent-emerald-primary"
                          />
                          I have personally checked smell, texture and temperature
                        </label>
                      </>
                    ) : (
                      <>
                        <p className="font-semibold uppercase tracking-wide">
                          No visible spoilage
                        </p>
                        {imageCheck.visibleSigns?.length > 0 ? (
                          <ul className="list-disc pl-4 space-y-0.5">
                            {imageCheck.visibleSigns.map((sign, idx) => (
                              <li key={idx}>{sign}</li>
                            ))}
                          </ul>
                        ) : null}
                        <p>Visual estimate only, not a food-safety certification.</p>
                      </>
                    )}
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
                const norm = String(don.status || "").toLowerCase();
                const stepIdx = Math.max(0, STEPS.findIndex((s) => s.toLowerCase().replace(" ", "_") === norm || s.toLowerCase() === norm));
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

                    {String(don.status || "").toLowerCase() === "accepted" ? (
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
