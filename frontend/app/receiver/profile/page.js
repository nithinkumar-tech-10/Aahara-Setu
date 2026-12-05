"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RoleGuard, useAuth } from "@/components/auth/AuthContext";
import { PortalShell } from "@/components/layout/PortalShell";
import { updateProfile } from "@/lib/api";

const DEMO_CONTROLS_ENABLED = process.env.NEXT_PUBLIC_DEMO_CONTROLS === "1";
const IS_MOCK_MODE = process.env.NEXT_PUBLIC_USE_MOCK === "1";

export default function ReceiverProfilePage() {
  const router = useRouter();
  const { user, setUser, signOut } = useAuth();
  const [verifying, setVerifying] = useState(false);
  const [demoMessage, setDemoMessage] = useState("");

  async function handleSignOut() {
    await signOut();
    router.push("/login");
  }

  async function handleDemoVerify() {
    setDemoMessage("");
    if (!IS_MOCK_MODE) {
      setDemoMessage(
        `In live backend mode, only an admin can verify accounts. Run: python scripts/verify_receiver.py ${user?.email || "<email>"}`
      );
      return;
    }
    setVerifying(true);
    try {
      const updated = await updateProfile({ verificationStatus: "verified" }, "receiver");
      setUser(updated);
      setDemoMessage("Mock account marked Verified. Live offers on Available Donations are now unlocked.");
    } catch (err) {
      setDemoMessage(err?.message || "Could not update verification status.");
    } finally {
      setVerifying(false);
    }
  }

  const status = user?.verificationStatus || "Pending";
  const statusLower = String(status).toLowerCase();
  const badgeCls =
    statusLower === "verified"
      ? "bg-mint-soft text-emerald-deep"
      : statusLower === "rejected"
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
            <div className="flex flex-col items-end gap-1">
              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${badgeCls}`}>
                Verification: {status}
              </span>
              {user?.demoAutoVerified ? (
                <span className="text-[11px] font-medium text-emerald-deep">
                  Demo environment: auto-verified
                </span>
              ) : null}
            </div>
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

          {DEMO_CONTROLS_ENABLED ? (
            <div className="saas-card p-5 border-dashed space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-secondary">
                    Demo controls
                  </p>
                  <p className="text-xs text-secondary mt-0.5">
                    Demo only, simulates admin approval
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDemoVerify}
                  disabled={verifying || statusLower === "verified"}
                  className="touch-target px-4 py-2 rounded-xl bg-emerald-primary text-white text-xs font-semibold hover:bg-emerald-hover disabled:opacity-50 transition-colors"
                >
                  {statusLower === "verified"
                    ? "Verified (demo)"
                    : verifying
                    ? "Updating..."
                    : "Mark this account as Verified (demo)"}
                </button>
              </div>
              {demoMessage ? (
                <p className="text-xs text-emerald-deep font-medium">{demoMessage}</p>
              ) : null}
            </div>
          ) : null}
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
