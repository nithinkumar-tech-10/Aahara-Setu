"use client";

import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/auth/AuthContext";
import { PortalShell } from "@/components/layout/PortalShell";
import { ProgressRing } from "@/components/charts/ProgressRing";
import { MapPinIcon } from "@/components/icons";
import { listDonations } from "@/lib/api";
import { deriveSafetyCountdown, OTP_LENGTH } from "@/lib/format";

const STEPS = ["Listed", "Alerted", "Accepted", "Picked up", "Delivered"];

export default function ReceiverPickupsPage() {
  const [donations, setDonations] = useState([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    listDonations().then((list) => setDonations(Array.isArray(list) ? list : [])).catch(() => {});
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const activePickups = donations.filter((d) => {
    const s = String(d.status || "").toLowerCase();
    return s === "accepted" || s === "picked up" || s === "picked_up";
  });
  const history = donations.filter(
    (d) => String(d.status || "").toLowerCase() === "delivered"
  );

  return (
    <RoleGuard requiredRole="receiver">
      <PortalShell role="receiver">
        <div className="space-y-6">
          <div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
              Pickups &amp; Handover
            </h1>
            <p className="text-sm text-secondary mt-1">
              Show the {OTP_LENGTH}-digit handover code to the kitchen manager upon arrival.
            </p>
          </div>

          {activePickups.length === 0 ? (
            <div className="saas-card p-8 text-center text-sm text-secondary">
              No active pickups right now. Accept an offer in Available Donations.
            </div>
          ) : (
            <div className="space-y-5">
              {activePickups.map((item) => {
                const cd = deriveSafetyCountdown(item.cookedAt, nowMs);
                const norm = String(item.status || "").toLowerCase();
                const stepIdx = Math.max(
                  0,
                  STEPS.findIndex((s) => s.toLowerCase().replace(" ", "_") === norm || s.toLowerCase() === norm)
                );

                return (
                  <div key={item.id} className="saas-card p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h2 className="font-heading text-xl font-bold text-charcoal">{item.dishName}</h2>
                        <p className="text-xs text-secondary mt-1">
                          {item.providerName} · {item.surplusKg} kg · ~{item.estimatedMeals} meals
                        </p>
                      </div>

                      <div className="px-5 py-3 rounded-xl bg-mint-soft border border-emerald-primary/30 text-center">
                        <p className="text-[11px] uppercase tracking-wider text-emerald-deep font-semibold">
                          Driver Handover Code ({OTP_LENGTH} digits)
                        </p>
                        <p className="font-heading text-3xl font-extrabold text-emerald-deep tracking-[0.25em] tabular-nums-strict">
                          {item.otp || "----"}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {STEPS.map((st, idx) => (
                        <div
                          key={st}
                          className={`py-1.5 px-2 rounded-lg text-center text-[11px] font-medium border ${
                            idx <= stepIdx
                              ? "bg-mint-soft border-emerald-primary/30 text-emerald-deep"
                              : "bg-bg-alt border-border-subtle text-secondary"
                          }`}
                        >
                          {st}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="md:col-span-8 p-4 rounded-xl bg-bg-alt border border-border-subtle flex items-center gap-3">
                        <MapPinIcon className="w-6 h-6 text-emerald-primary shrink-0" />
                        <div className="text-xs">
                          <p className="font-semibold text-charcoal">Route Placeholder Card</p>
                          <p className="text-secondary mt-0.5">
                            Pickup from {item.providerName} ({item.distanceKm} km away). Map integration hooks here when backend coordinates are connected.
                          </p>
                        </div>
                      </div>

                      <div className="md:col-span-4 flex justify-center">
                        <ProgressRing
                          size={96}
                          progress={cd.progress}
                          zone={cd.zone}
                          centerText={cd.expired ? "EXP" : cd.formatted}
                          subText="remaining"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* History Table */}
          <section className="saas-card p-6 space-y-4">
            <h2 className="font-heading text-lg font-bold text-charcoal">Completed Handover History</h2>
            {history.length === 0 ? (
              <p className="text-sm text-secondary">No completed handovers yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border-subtle text-xs text-secondary uppercase">
                      <th className="py-2 pr-3">Dish</th>
                      <th className="py-2 pr-3">Provider</th>
                      <th className="py-2 pr-3">Weight</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {history.map((h) => (
                      <tr key={h.id}>
                        <td className="py-2.5 pr-3 font-medium text-charcoal">{h.dishName}</td>
                        <td className="py-2.5 pr-3 text-secondary">{h.providerName}</td>
                        <td className="py-2.5 pr-3 tabular-nums-strict">{h.surplusKg} kg</td>
                        <td className="py-2.5 text-emerald-primary font-semibold">{h.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
