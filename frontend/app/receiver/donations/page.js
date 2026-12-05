"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RoleGuard, useAuth } from "@/components/auth/AuthContext";
import { PortalShell } from "@/components/layout/PortalShell";
import { ProgressRing } from "@/components/charts/ProgressRing";
import { acceptDonation, listDonations } from "@/lib/api";
import { MOCK_DONATIONS_KEY } from "@/lib/mock/adapter";
import { deriveSafetyCountdown } from "@/lib/format";

const IS_MOCK_MODE = process.env.NEXT_PUBLIC_USE_MOCK === "1";

function normStatus(s) {
  return String(s || "").toLowerCase();
}

export default function ReceiverDonationsPage() {
  const { user } = useAuth();
  const [donations, setDonations] = useState([]);
  const [maxDistance, setMaxDistance] = useState("all");
  const [minTimeLeft, setMinTimeLeft] = useState("all");
  const [providerType, setProviderType] = useState("all");
  const [notice, setNotice] = useState("");
  const [fetchError, setFetchError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isPendingAccount =
    !IS_MOCK_MODE &&
    String(user?.verificationStatus || "").toLowerCase() === "pending";

  const refreshFeed = useCallback(async () => {
    setRefreshing(true);
    try {
      const list = await listDonations();
      setDonations(Array.isArray(list) ? list : []);
      setFetchError("");
    } catch (err) {
      setFetchError(err?.message || "Could not load offers.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refreshFeed();

    const clockId = setInterval(() => setNowMs(Date.now()), 1000);

    // Light 5-second polling when tab is visible (mock and real backend)
    const pollId = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        refreshFeed();
      }
    }, 5000);

    // Instant cross-tab sync for shared localStorage donations
    function onStorage(e) {
      if (!e.key || e.key === MOCK_DONATIONS_KEY) {
        refreshFeed();
      }
    }
    window.addEventListener("storage", onStorage);

    return () => {
      clearInterval(clockId);
      clearInterval(pollId);
      window.removeEventListener("storage", onStorage);
    };
  }, [refreshFeed]);

  const filtered = useMemo(() => {
    return donations.filter((d) => {
      const dist = Number(d.distanceKm) || 0;
      if (!IS_MOCK_MODE) {
        if (maxDistance === "2" && dist > 2) return false;
        if (maxDistance === "5" && dist > 5) return false;
      }

      const cd = deriveSafetyCountdown(d.cookedAt, nowMs);
      if (minTimeLeft === "60" && cd.minutesLeft < 60) return false;
      if (minTimeLeft === "30" && cd.minutesLeft < 30) return false;

      if (providerType !== "all" && d.providerType !== providerType) return false;
      return true;
    });
  }, [donations, maxDistance, minTimeLeft, providerType, nowMs]);

  async function handleAccept(donationId) {
    setNotice("");
    try {
      const res = await acceptDonation({ donationId, receiver: user });
      if (res.taken) {
        setNotice("This offer was already taken by another receiver.");
      } else if (res.ok || res.otp) {
        const otpCode = res.otp || res.donation?.otp;
        setNotice(
          `Accepted! Handover OTP ${otpCode ? `${otpCode} ` : ""}is ready in Pickups & Handover.`
        );
      }
      await refreshFeed();
    } catch (err) {
      setNotice(err?.message || "Could not accept this offer.");
    }
  }

  return (
    <RoleGuard requiredRole="receiver">
      <PortalShell role="receiver">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
                Available Donations
              </h1>
              <p className="text-sm text-secondary mt-1">
                First-to-accept wins. Updates automatically every 5 seconds and across tabs.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={refreshFeed}
                disabled={refreshing}
                className="touch-target px-4 py-2 rounded-xl border border-border-subtle bg-white text-xs font-semibold text-charcoal hover:border-emerald-primary disabled:opacity-60"
              >
                {refreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </div>

          {isPendingAccount ? (
            <div
              role="status"
              className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 font-medium"
            >
              Your receiver account is currently <strong>Pending</strong> verification. Only verified receivers can view and accept live surplus offers.
            </div>
          ) : null}

          {fetchError && !isPendingAccount ? (
            <div role="alert" className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              {fetchError}
            </div>
          ) : null}

          {/* Filters */}
          <div className="saas-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="flt-dist" className="block text-xs font-medium text-charcoal mb-1">Distance</label>
              <select id="flt-dist" value={maxDistance} onChange={(e) => setMaxDistance(e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm bg-white">
                <option value="all">All distances</option>
                <option value="2">Within 2 km</option>
                <option value="5">Within 5 km</option>
              </select>
            </div>
            <div>
              <label htmlFor="flt-time" className="block text-xs font-medium text-charcoal mb-1">Time Left</label>
              <select id="flt-time" value={minTimeLeft} onChange={(e) => setMinTimeLeft(e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm bg-white">
                <option value="all">Any remaining time</option>
                <option value="30">At least 30 min</option>
                <option value="60">At least 60 min</option>
              </select>
            </div>
            <div>
              <label htmlFor="flt-type" className="block text-xs font-medium text-charcoal mb-1">Provider Type</label>
              <select id="flt-type" value={providerType} onChange={(e) => setProviderType(e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm bg-white">
                <option value="all">All providers</option>
                <option value="Hostel">Hostel</option>
                <option value="Hotel">Hotel</option>
                <option value="Restaurant">Restaurant</option>
                <option value="Catering">Catering</option>
              </select>
            </div>
          </div>

          {notice ? (
            <div role="status" className="p-3.5 rounded-xl bg-mint-soft border border-emerald-primary/30 text-xs font-semibold text-emerald-deep">
              {notice}
            </div>
          ) : null}

          {filtered.length === 0 ? (
            <div className="saas-card p-8 text-center space-y-2">
              <p className="font-heading text-base font-bold text-charcoal">
                No offers visible right now
              </p>
              <p className="text-sm text-secondary max-w-md mx-auto">
                {isPendingAccount
                  ? "Your account is still Pending document verification, so live offers are hidden until verified."
                  : "There are no alerted offers within your current radius/filters, or they have already been accepted."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filtered.map((offer) => {
                const cd = deriveSafetyCountdown(offer.cookedAt, nowMs);
                const st = normStatus(offer.status);
                const isAvailable = st === "listed" || st === "alerted";
                const isTaken = !isAvailable && offer.acceptedBy?.id !== user?.id && offer.acceptedById !== user?.id;

                return (
                  <article key={offer.id} className="saas-card p-5 flex items-center justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-grey-light text-charcoal text-[11px] font-semibold">
                          {offer.providerType || "Kitchen"}
                        </span>
                        <span className="text-xs text-secondary">{offer.distanceKm} km away</span>
                      </div>
                      <h2 className="font-heading text-lg font-bold text-charcoal truncate">
                        {offer.dishName}
                      </h2>
                      <p className="text-xs text-secondary">
                        {offer.providerName || "Provider Kitchen"} · <strong>{offer.surplusKg} kg</strong> (~{offer.estimatedMeals} meals)
                      </p>
                      {offer.imageCheck ? (
                        <p className="text-[11px] text-secondary">
                          Visual check: <strong>{offer.imageCheck.freshness}</strong> ({offer.imageCheck.method}
                          {typeof offer.imageCheck.confidence === "number"
                            ? ` · ${Math.round(offer.imageCheck.confidence * 100)}%`
                            : ""}
                          )
                          {offer.imageCheck.visibleSigns?.length
                            ? ` — ${offer.imageCheck.visibleSigns.join(", ")}`
                            : ""}
                        </p>
                      ) : offer.imageCheckStatus ? (
                        <p className="text-[11px] text-secondary">
                          Visual check: {offer.imageCheckStatus}
                        </p>
                      ) : null}

                      {isAvailable && !cd.expired ? (
                        <button
                          type="button"
                          onClick={() => handleAccept(offer.id)}
                          className="touch-target mt-2 px-4 py-2 rounded-xl bg-emerald-primary text-white text-xs font-semibold hover:bg-emerald-hover transition-colors"
                        >
                          Accept Pickup
                        </button>
                      ) : (
                        <span className="inline-block mt-2 px-3 py-1.5 rounded-xl bg-grey-light text-secondary text-xs font-semibold capitalize">
                          {cd.expired ? "Expired" : isTaken ? "Taken" : offer.status}
                        </span>
                      )}
                    </div>

                    <ProgressRing
                      size={92}
                      progress={cd.progress}
                      zone={cd.zone}
                      centerText={cd.expired ? "EXP" : `${cd.minutesLeft}m`}
                      subText="left"
                    />
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
