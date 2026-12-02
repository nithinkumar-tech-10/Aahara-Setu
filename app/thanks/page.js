import Link from "next/link";
import { AaharSetuLogo, CheckIcon } from "@/components/icons";

export default function ThanksPage({ searchParams }) {
  const source = searchParams?.source === "newsletter" ? "newsletter" : "contact";
  const name = searchParams?.name ? String(searchParams.name) : "";
  const email = searchParams?.email ? String(searchParams.email) : "";

  return (
    <main className="min-h-screen bg-bg-alt flex flex-col items-center justify-center p-6">
      <div className="saas-card p-8 sm:p-10 max-w-lg w-full text-center space-y-5">
        <div className="flex justify-center">
          <AaharSetuLogo className="w-11 h-11" />
        </div>
        <div className="w-12 h-12 rounded-full bg-mint-soft text-emerald-primary flex items-center justify-center mx-auto">
          <CheckIcon className="w-6 h-6" />
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
          {source === "newsletter"
            ? "Subscribed to pilot updates"
            : "Thank you for reaching out"}
        </h1>
        <p className="text-sm sm:text-base text-secondary leading-relaxed">
          {source === "newsletter"
            ? `We recorded${email ? ` ${email}` : " your email"} for AaharSetu pilot updates.`
            : `Thank you${name ? `, ${name}` : ""}! Your message has been received by the AaharSetu pilot team${email ? ` (${email})` : ""}.`}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center touch-target px-5 py-2.5 rounded-xl border border-border-subtle text-sm font-medium text-charcoal hover:border-emerald-primary transition-colors"
          >
            Back to Home
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center touch-target px-5 py-2.5 rounded-xl bg-emerald-primary text-white text-sm font-semibold hover:bg-emerald-hover transition-colors"
          >
            Open Portal Chooser
          </Link>
        </div>
      </div>
    </main>
  );
}
