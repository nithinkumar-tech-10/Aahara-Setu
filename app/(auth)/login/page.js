import Link from "next/link";
import { AaharSetuLogo, ChefIcon, HeartIcon } from "@/components/icons";

export default function PortalChooserPage() {
  return (
    <main className="min-h-screen bg-bg-alt flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 touch-target">
          <AaharSetuLogo className="w-9 h-9" />
          <span className="font-heading text-xl font-bold text-charcoal">AaharSetu</span>
        </Link>
        <Link
          href="/"
          className="text-sm font-medium text-secondary hover:text-emerald-primary touch-target inline-flex items-center"
        >
          Back to Home
        </Link>
      </header>

      <section className="max-w-5xl w-full mx-auto my-auto py-10 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-mint-soft text-emerald-deep text-xs font-semibold">
            Choose Your Portal
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-charcoal">
            Sign in or register with AaharSetu
          </h1>
          <p className="text-sm sm:text-base text-secondary">
            Select whether you prepare meals as a kitchen provider or receive surplus food as a care organisation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Food Providers Card */}
          <div className="saas-card p-7 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-mint-soft text-emerald-primary flex items-center justify-center">
                <ChefIcon className="w-6 h-6" />
              </div>
              <h2 className="font-heading text-2xl font-bold text-charcoal">
                Food Providers
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                Hotels, Hostels, Restaurants, Catering — forecast daily demand, generate grocery lists, and dispatch safe surplus.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/provider/login"
                className="flex-1 min-w-[130px] touch-target inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-emerald-primary text-white text-sm font-semibold hover:bg-emerald-hover transition-colors"
              >
                Provider Login
              </Link>
              <Link
                href="/provider/register"
                className="flex-1 min-w-[130px] touch-target inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-white text-emerald-primary border border-emerald-primary text-sm font-semibold hover:bg-bg-alt transition-colors"
              >
                Register Kitchen
              </Link>
            </div>
          </div>

          {/* Receivers Card */}
          <div className="saas-card p-7 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-mint-soft text-emerald-primary flex items-center justify-center">
                <HeartIcon className="w-6 h-6" />
              </div>
              <h2 className="font-heading text-2xl font-bold text-charcoal">
                Receivers
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                NGOs, Anathalayas / Orphanages, Old Age Homes — browse nearby surplus offers, accept pickups, and view handover codes.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/receiver/login"
                className="flex-1 min-w-[130px] touch-target inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-emerald-deep text-white text-sm font-semibold hover:bg-emerald-primary transition-colors"
              >
                Receiver Login
              </Link>
              <Link
                href="/receiver/register"
                className="flex-1 min-w-[130px] touch-target inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-white text-emerald-primary border border-emerald-primary text-sm font-semibold hover:bg-bg-alt transition-colors"
              >
                Register Receiver
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-secondary">
        Supports FSSAI-aligned traceability · Frontend mock mode active when NEXT_PUBLIC_USE_MOCK=1
      </footer>
    </main>
  );
}
