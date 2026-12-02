"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { login } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthContext";
import { isRequired, isValidEmail, isValidIndianPhone } from "@/lib/validation";
import { AaharSetuLogo } from "@/components/icons";
import { SampleChip } from "@/components/ui/SampleChip";

export default function ProviderLoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErr = {};
    if (!isRequired(identifier) || (!isValidEmail(identifier) && !isValidIndianPhone(identifier))) {
      nextErr.identifier = "Enter a valid email address or 10-digit Indian phone number.";
    }
    if (!isRequired(password)) {
      nextErr.password = "Password is required.";
    }
    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) return;

    setLoading(true);
    try {
      const user = await login({ identifier, password, role: "provider" });
      setUser(user);
      router.push("/provider/dashboard");
    } catch (err) {
      setErrors({ form: err.message || "Sign in failed." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-bg-alt flex items-center justify-center p-4 sm:p-6">
      <div className="saas-card p-6 sm:p-8 max-w-md w-full space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/login" className="flex items-center gap-2 touch-target">
            <AaharSetuLogo className="w-8 h-8" />
            <span className="font-heading text-lg font-bold text-charcoal">AaharSetu</span>
          </Link>
          <SampleChip label="Mock auth" />
        </div>

        <div>
          <h1 className="font-heading text-2xl font-bold text-charcoal">Food Provider Login</h1>
          <p className="text-sm text-secondary mt-1">
            Sign in to your hotel, hostel, restaurant, or catering portal.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="prov-id" className="block text-xs font-medium text-charcoal mb-1.5">
              Email or Mobile Number
            </label>
            <input
              id="prov-id"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="mess@campus.edu or 9876543210"
              className="w-full touch-target px-3.5 py-2 rounded-xl border border-border-subtle text-sm text-charcoal"
            />
            {errors.identifier ? <p className="text-xs text-red-600 mt-1">{errors.identifier}</p> : null}
          </div>

          <div>
            <label htmlFor="prov-pw" className="block text-xs font-medium text-charcoal mb-1.5">
              Password
            </label>
            <input
              id="prov-pw"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full touch-target px-3.5 py-2 rounded-xl border border-border-subtle text-sm text-charcoal"
            />
            {errors.password ? <p className="text-xs text-red-600 mt-1">{errors.password}</p> : null}
          </div>

          {errors.form ? (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {errors.form}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full touch-target py-2.5 px-4 rounded-xl bg-emerald-primary text-white text-sm font-semibold hover:bg-emerald-hover disabled:opacity-60 transition-colors"
          >
            {loading ? "Signing in..." : "Sign In as Provider"}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-secondary pt-2 border-t border-border-subtle">
          <Link href="/provider/register" className="text-emerald-primary font-semibold hover:underline">
            Register new kitchen
          </Link>
          <Link href="/login" className="hover:text-charcoal">
            Switch portal
          </Link>
        </div>
      </div>
    </main>
  );
}
