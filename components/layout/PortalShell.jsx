"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthContext";
import { AaharSetuLogo, LogOutIcon } from "@/components/icons";
import { SampleChip } from "@/components/ui/SampleChip";

const NAV_MAP = {
  provider: [
    { label: "Dashboard", href: "/provider/dashboard" },
    { label: "Food Prediction", href: "/provider/prediction" },
    { label: "Food Donation", href: "/provider/donate" },
    { label: "Profile", href: "/provider/profile" },
  ],
  receiver: [
    { label: "Dashboard", href: "/receiver/dashboard" },
    { label: "Available Donations", href: "/receiver/donations" },
    { label: "Pickups & Handover", href: "/receiver/pickups" },
    { label: "Profile", href: "/receiver/profile" },
  ],
};

export function PortalShell({ role, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = NAV_MAP[role] || [];

  async function handleLogout() {
    await signOut();
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-bg-alt flex flex-col">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-border-subtle">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href={`/${role}/dashboard`} className="flex items-center gap-2.5 touch-target">
            <AaharSetuLogo className="w-8 h-8" />
            <span className="font-heading text-lg font-bold text-charcoal">AaharSetu</span>
          </Link>

          {/* Pill-style navigation */}
          <nav
            aria-label="Portal navigation"
            className="hidden md:flex items-center gap-1 p-1 rounded-full bg-grey-light border border-border-subtle"
          >
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-colors ${
                    active
                      ? "bg-emerald-primary text-white shadow-sm"
                      : "text-secondary hover:text-charcoal"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            {user?.isSample ? <SampleChip label="Sample data" /> : null}
            <button
              type="button"
              onClick={handleLogout}
              className="touch-target px-3 py-2 rounded-xl border border-border-subtle bg-white text-xs font-medium text-charcoal hover:border-emerald-primary transition-colors inline-flex items-center gap-1.5"
            >
              <LogOutIcon className="w-4 h-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
            <button
              type="button"
              aria-label="Toggle portal menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              className="md:hidden touch-target p-2 rounded-xl border border-border-subtle text-charcoal"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5" aria-hidden="true">
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <nav aria-label="Mobile portal navigation" className="md:hidden border-t border-border-subtle bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`block touch-target px-4 py-2.5 rounded-xl text-sm font-medium ${
                    active ? "bg-mint-soft text-emerald-deep" : "text-secondary hover:text-charcoal"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {children}
      </main>

      <footer className="border-t border-border-subtle bg-white py-4 px-4 text-center text-xs text-secondary">
        Supports FSSAI-aligned traceability · Standard estimates, adjust to your kitchen.
      </footer>
    </div>
  );
}
