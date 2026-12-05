"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RoleGuard, useAuth } from "@/components/auth/AuthContext";
import { PortalShell } from "@/components/layout/PortalShell";
import { BarChart } from "@/components/charts/BarChart";
import { Gauge } from "@/components/charts/Gauge";
import { SampleChip } from "@/components/ui/SampleChip";
import { listDonations } from "@/lib/api";

const SAMPLE_WEEKLY = [
  { label: "Mon", planned: 140, expected: 125, waste: 15 },
  { label: "Tue", planned: 130, expected: 122, waste: 8 },
  { label: "Wed", planned: 145, expected: 132, waste: 13 },
  { label: "Thu", planned: 128, expected: 120, waste: 8 },
  { label: "Fri", planned: 150, expected: 138, waste: 12 },
];

export default function ProviderDashboardPage() {
  const { user } = useAuth();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listDonations()
      .then((list) => setDonations(list))
      .finally(() => setLoading(false));
  }, []);

  const activeCount = donations.filter(
    (d) => d.status === "Listed" || d.status === "Alerted" || d.status === "Accepted"
  ).length;
  const totalMealsDonated = donations.reduce(
    (sum, d) => sum + (Number(d.estimatedMeals) || 0),
    0
  );

  return (
    <RoleGuard requiredRole="provider">
      <PortalShell role="provider">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
                Welcome back, {user?.contactName || "Kitchen Manager"}
              </h1>
              <p className="text-sm text-secondary mt-1">
                {user?.orgName} · Daily kitchen planning &amp; surplus overview
              </p>
            </div>
            <div className="flex items-center gap-2">
              <SampleChip label="Sample data" />
              <Link
                href="/provider/prediction"
                className="touch-target inline-flex items-center px-4 py-2 rounded-xl bg-emerald-primary text-white text-xs sm:text-sm font-semibold hover:bg-emerald-hover transition-colors"
              >
                New Meal Prediction
              </Link>
            </div>
          </div>

          {/* KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="saas-card p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-secondary">Meals Planned Today</span>
                <span className="px-2 py-0.5 rounded-full bg-mint-soft text-emerald-deep text-[11px] font-semibold">Estimate</span>
              </div>
              <p className="font-heading text-2xl font-bold text-charcoal tabular-nums-strict">
                {user?.dailyMeals || 500}
              </p>
              <p className="text-xs text-secondary">Across 3 meal services</p>
            </div>

            <div className="saas-card p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-secondary">Predicted Waste</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">Sample</span>
              </div>
              <p className="font-heading text-2xl font-bold text-charcoal tabular-nums-strict">12.0 kg</p>
              <p className="text-xs text-secondary">Catch overcooking in Track 1</p>
            </div>

            <div className="saas-card p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-secondary">Active Donations</span>
                <span className="px-2 py-0.5 rounded-full bg-mint-soft text-emerald-deep text-[11px] font-semibold">Live</span>
              </div>
              <p className="font-heading text-2xl font-bold text-emerald-primary tabular-nums-strict">
                {loading ? "—" : activeCount}
              </p>
              <p className="text-xs text-secondary">Within 2.5h safety window</p>
            </div>

            <div className="saas-card p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-secondary">Meals Donated (Sample)</span>
                <span className="px-2 py-0.5 rounded-full bg-grey-light text-charcoal text-[11px] font-semibold">Month</span>
              </div>
              <p className="font-heading text-2xl font-bold text-charcoal tabular-nums-strict">
                {loading ? "—" : totalMealsDonated}
              </p>
              <p className="text-xs text-secondary">Verified &amp; active offers</p>
            </div>
          </section>

          {/* Charts Row */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 saas-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-heading text-lg font-bold text-charcoal">
                    Planned vs Expected vs Predicted Waste (kg)
                  </h2>
                  <p className="text-xs text-secondary">Sample 5-day kitchen comparison</p>
                </div>
                <SampleChip label="Estimate" />
              </div>
              <BarChart
                data={SAMPLE_WEEKLY}
                series={[
                  { key: "planned", label: "Planned (kg)", color: "#12352B" },
                  { key: "expected", label: "Expected (kg)", color: "#168568" },
                  { key: "waste", label: "Predicted Waste (kg)", color: "#28A879" },
                ]}
                unit=" kg"
                ariaLabel="Planned versus expected versus predicted waste bar chart"
              />
            </div>

            <div className="lg:col-span-4 saas-card p-6 flex flex-col items-center justify-center space-y-3">
              <Gauge value={88} label="Batch efficiency" sublabel="Sample estimate" />
              <p className="text-xs text-secondary text-center">
                Ratio of expected demand to planned batch weight.
              </p>
            </div>
          </section>

          {/* Recent Activity */}
          <section className="saas-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-charcoal">Recent Activity</h2>
              <Link href="/provider/donate" className="text-xs font-semibold text-emerald-primary hover:underline">
                Go to Food Donation
              </Link>
            </div>
            {donations.length === 0 ? (
              <p className="text-sm text-secondary py-4">No donation batches logged yet.</p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {donations.slice(0, 5).map((d) => (
                  <li key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <span className="font-semibold text-charcoal">{d.dishName}</span>{" "}
                      <span className="text-secondary">
                        ({d.surplusKg} kg · ~{d.estimatedMeals} meals)
                      </span>
                      {d.isSample ? <span className="ml-2 text-[11px] text-secondary">(Sample)</span> : null}
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-mint-soft text-emerald-deep text-xs font-semibold">
                      {d.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
