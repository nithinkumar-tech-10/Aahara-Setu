"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RoleGuard, useAuth } from "@/components/auth/AuthContext";
import { PortalShell } from "@/components/layout/PortalShell";
import { BarChart } from "@/components/charts/BarChart";
import { SampleChip } from "@/components/ui/SampleChip";
import { listDonations } from "@/lib/api";

const SAMPLE_MEALS_RECEIVED = [
  { label: "Wk 1", meals: 140 },
  { label: "Wk 2", meals: 185 },
  { label: "Wk 3", meals: 160 },
  { label: "Wk 4", meals: 210 },
];

export default function ReceiverDashboardPage() {
  const { user } = useAuth();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listDonations()
      .then((list) => setDonations(Array.isArray(list) ? list : []))
      .catch(() => setDonations([]))
      .finally(() => setLoading(false));
  }, []);

  const nearCount = donations.filter((d) => {
    const s = String(d.status || "").toLowerCase();
    return s === "alerted" || s === "listed";
  }).length;
  const acceptedList = donations.filter((d) => {
    const s = String(d.status || "").toLowerCase();
    return s === "accepted" || s === "picked up" || s === "picked_up";
  });
  const deliveredMeals = donations
    .filter((d) => String(d.status || "").toLowerCase() === "delivered")
    .reduce((sum, d) => sum + (Number(d.estimatedMeals) || 0), 0);

  return (
    <RoleGuard requiredRole="receiver">
      <PortalShell role="receiver">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
                Welcome, {user?.orgName || "Receiver Partner"}
              </h1>
              <p className="text-sm text-secondary mt-1">
                {user?.orgType} · Verification:{" "}
                <strong className="text-emerald-primary">{user?.verificationStatus || "Pending"}</strong>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <SampleChip label="Sample data" />
              <Link
                href="/receiver/donations"
                className="touch-target inline-flex items-center px-4 py-2 rounded-xl bg-emerald-primary text-white text-xs sm:text-sm font-semibold hover:bg-emerald-hover transition-colors"
              >
                Browse Offers
              </Link>
            </div>
          </div>

          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="saas-card p-5 space-y-1.5">
              <span className="text-xs font-medium text-secondary">Offers Near You</span>
              <p className="font-heading text-2xl font-bold text-emerald-primary tabular-nums-strict">
                {loading ? "—" : nearCount}
              </p>
              <p className="text-xs text-secondary">Within 5 km radius</p>
            </div>
            <div className="saas-card p-5 space-y-1.5">
              <span className="text-xs font-medium text-secondary">Accepted Pickups</span>
              <p className="font-heading text-2xl font-bold text-charcoal tabular-nums-strict">
                {loading ? "—" : acceptedList.length}
              </p>
              <p className="text-xs text-secondary">Active driver handovers</p>
            </div>
            <div className="saas-card p-5 space-y-1.5">
              <span className="text-xs font-medium text-secondary">Meals Received (Sample)</span>
              <p className="font-heading text-2xl font-bold text-charcoal tabular-nums-strict">
                {loading ? "—" : deliveredMeals || 695}
              </p>
              <p className="text-xs text-secondary">This month (estimate)</p>
            </div>
            <div className="saas-card p-5 space-y-1.5">
              <span className="text-xs font-medium text-secondary">Pending Handovers</span>
              <p className="font-heading text-2xl font-bold text-charcoal tabular-nums-strict">
                {loading ? "—" : acceptedList.length}
              </p>
              <p className="text-xs text-secondary">Share OTP on arrival</p>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 saas-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg font-bold text-charcoal">Meals Received (Sample)</h2>
                <SampleChip label="Sample" />
              </div>
              <BarChart
                data={SAMPLE_MEALS_RECEIVED}
                series={[{ key: "meals", label: "Meals", color: "#168568" }]}
                ariaLabel="Meals received weekly bar chart"
              />
            </div>

            <div className="lg:col-span-5 saas-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg font-bold text-charcoal">Upcoming Pickups</h2>
                <Link href="/receiver/pickups" className="text-xs font-semibold text-emerald-primary hover:underline">
                  View all
                </Link>
              </div>
              {acceptedList.length === 0 ? (
                <p className="text-sm text-secondary py-6 text-center">
                  No accepted pickups yet. Accept an offer from Available Donations.
                </p>
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {acceptedList.map((item) => (
                    <li key={item.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-semibold text-charcoal">{item.dishName}</p>
                        <p className="text-xs text-secondary">
                          {item.providerName} · {item.surplusKg} kg
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-mint-soft text-emerald-deep font-heading font-bold text-xs tracking-widest">
                        OTP {item.otp}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
