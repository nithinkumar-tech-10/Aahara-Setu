"use client";

import { useRouter } from "next/navigation";
import { RoleGuard, useAuth } from "@/components/auth/AuthContext";
import { PortalShell } from "@/components/layout/PortalShell";

export default function ReceiverProfilePage() {
  const router = useRouter();
  const { user, signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    router.push("/login");
  }

  const status = user?.verificationStatus || "Pending";
  const badgeCls =
    status === "Verified"
      ? "bg-mint-soft text-emerald-deep"
      : status === "Rejected"
      ? "bg-red-50 text-red-700"
      : "bg-amber-50 text-amber-800";

  return (
    <RoleGuard requiredRole="receiver">
      <PortalShell role="receiver">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-heading text-2xl font-bold text-charcoal">Receiver Profile</h1>
              <p className="text-sm text-secondary mt-1">Organisation verification &amp; shelter capacity.</p>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${badgeCls}`}>
              Verification: {status}
            </span>
          </div>

          <div className="saas-card p-6 space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-secondary">Organisation Name</p>
                <p className="font-semibold text-charcoal mt-0.5">{user?.orgName || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-secondary">Organisation Type</p>
                <p className="font-semibold text-charcoal mt-0.5">{user?.orgType || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-secondary">Government Registration ID Type</p>
                <p className="font-semibold text-charcoal mt-0.5">{user?.govIdType || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-secondary">Registration ID (Masked)</p>
                <p className="font-semibold text-charcoal mt-0.5">{user?.govIdMasked || "••••"}</p>
              </div>
              <div>
                <p className="text-xs text-secondary">People Served</p>
                <p className="font-semibold text-charcoal mt-0.5">{user?.peopleServed ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs text-secondary">Serving Capacity (meals)</p>
                <p className="font-semibold text-charcoal mt-0.5">{user?.servingCapacity ?? "—"}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-border-subtle">
              <p className="text-xs text-secondary">Address</p>
              <p className="font-medium text-charcoal mt-0.5">
                {[user?.address, user?.city, user?.state, user?.pincode].filter(Boolean).join(", ") || "—"}
              </p>
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="button"
                onClick={handleSignOut}
                className="touch-target px-5 py-2.5 rounded-xl border border-border-subtle text-sm font-medium text-charcoal hover:border-red-400 hover:text-red-600 transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
