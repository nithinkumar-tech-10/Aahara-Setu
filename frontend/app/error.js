"use client";

import Link from "next/link";

export default function GlobalErrorPage({ reset }) {
  return (
    <main className="min-h-screen bg-bg-alt flex items-center justify-center p-6">
      <div className="saas-card p-8 max-w-md w-full text-center space-y-4">
        <h1 className="font-heading text-2xl font-bold text-charcoal">Something went wrong</h1>
        <p className="text-sm text-secondary">
          An unexpected error occurred. You can retry or return to the portal chooser.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="touch-target px-4 py-2 rounded-xl bg-emerald-primary text-white text-sm font-semibold hover:bg-emerald-hover"
          >
            Try Again
          </button>
          <Link
            href="/login"
            className="touch-target inline-flex items-center px-4 py-2 rounded-xl border border-border-subtle text-sm font-medium text-charcoal"
          >
            Portal Chooser
          </Link>
        </div>
      </div>
    </main>
  );
}
