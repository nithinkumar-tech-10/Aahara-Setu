import Link from "next/link";
import { AaharSetuLogo } from "@/components/icons";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen bg-bg-alt flex items-center justify-center p-6">
      <div className="saas-card p-8 max-w-md w-full text-center space-y-4">
        <div className="flex justify-center">
          <AaharSetuLogo className="w-10 h-10" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-charcoal">Page not found</h1>
        <p className="text-sm text-secondary">
          The page you requested could not be found on AaharSetu.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            href="/"
            className="touch-target inline-flex items-center px-4 py-2 rounded-xl border border-border-subtle text-sm font-medium text-charcoal hover:border-emerald-primary"
          >
            Home
          </Link>
          <Link
            href="/login"
            className="touch-target inline-flex items-center px-4 py-2 rounded-xl bg-emerald-primary text-white text-sm font-semibold hover:bg-emerald-hover"
          >
            Portal Chooser
          </Link>
        </div>
      </div>
    </main>
  );
}
