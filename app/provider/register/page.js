"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { registerProvider } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthContext";
import {
  isRequired,
  isValidEmail,
  isValidIndianPhone,
  isValidPincode,
  validatePasswordStrength,
} from "@/lib/validation";
import { AaharSetuLogo } from "@/components/icons";

const ORG_TYPES = ["Hotel", "Hostel", "Restaurant", "Catering"];

export default function ProviderRegisterPage() {
  const router = useRouter();
  const { setUser } = useAuth();

  const [form, setForm] = useState({
    orgType: "Hostel",
    contactName: "",
    orgName: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    mapPin: "",
    phone: "",
    email: "",
    dailyMeals: "300",
    fssaiNumber: "",
    password: "",
    confirmPassword: "",
    terms: false,
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErr = {};
    if (!isRequired(form.contactName)) nextErr.contactName = "Contact person name is required.";
    if (!isRequired(form.orgName)) nextErr.orgName = "Organisation name is required.";
    if (!isRequired(form.address)) nextErr.address = "Address is required.";
    if (!isRequired(form.city)) nextErr.city = "City is required.";
    if (!isRequired(form.state)) nextErr.state = "State is required.";
    if (!isValidPincode(form.pincode)) nextErr.pincode = "Enter a valid 6-digit Indian pincode.";
    if (!isValidIndianPhone(form.phone)) nextErr.phone = "Enter a valid 10-digit Indian mobile number.";
    if (!isValidEmail(form.email)) nextErr.email = "Enter a valid email address.";
    if (!Number(form.dailyMeals) || Number(form.dailyMeals) < 1) {
      nextErr.dailyMeals = "Enter approximate daily meals served.";
    }
    const pwCheck = validatePasswordStrength(form.password);
    if (!pwCheck.valid) nextErr.password = pwCheck.message;
    if (form.password !== form.confirmPassword) {
      nextErr.confirmPassword = "Passwords do not match.";
    }
    if (!form.terms) nextErr.terms = "Please accept the pilot terms to continue.";

    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) return;

    setLoading(true);
    try {
      const user = await registerProvider(form);
      setUser(user);
      router.push("/provider/dashboard");
    } catch (err) {
      setErrors({ form: err.message || "Registration failed." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-bg-alt py-10 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto saas-card p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/login" className="flex items-center gap-2 touch-target">
            <AaharSetuLogo className="w-8 h-8" />
            <span className="font-heading text-lg font-bold text-charcoal">AaharSetu</span>
          </Link>
          <Link href="/provider/login" className="text-xs font-semibold text-emerald-primary hover:underline">
            Already registered? Log in
          </Link>
        </div>

        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
            Food Provider Registration
          </h1>
          <p className="text-sm text-secondary mt-1">
            For hotels, hostels, restaurants, and catering kitchens.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div>
            <label className="block text-xs font-medium text-charcoal mb-2">Organisation Type</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="radiogroup" aria-label="Organisation type">
              {ORG_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={form.orgType === t}
                  onClick={() => update("orgType", t)}
                  className={`touch-target px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                    form.orgType === t
                      ? "bg-emerald-primary text-white border-emerald-primary"
                      : "bg-white text-charcoal border-border-subtle hover:border-emerald-primary"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="p-contact" className="block text-xs font-medium text-charcoal mb-1">Contact Person Name *</label>
              <input id="p-contact" type="text" value={form.contactName} onChange={(e) => update("contactName", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.contactName ? <p className="text-xs text-red-600 mt-1">{errors.contactName}</p> : null}
            </div>
            <div>
              <label htmlFor="p-org" className="block text-xs font-medium text-charcoal mb-1">Organisation Name *</label>
              <input id="p-org" type="text" value={form.orgName} onChange={(e) => update("orgName", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.orgName ? <p className="text-xs text-red-600 mt-1">{errors.orgName}</p> : null}
            </div>
          </div>

          <div>
            <label htmlFor="p-addr" className="block text-xs font-medium text-charcoal mb-1">Kitchen Address *</label>
            <input id="p-addr" type="text" value={form.address} onChange={(e) => update("address", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
            {errors.address ? <p className="text-xs text-red-600 mt-1">{errors.address}</p> : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="p-city" className="block text-xs font-medium text-charcoal mb-1">City *</label>
              <input id="p-city" type="text" value={form.city} onChange={(e) => update("city", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.city ? <p className="text-xs text-red-600 mt-1">{errors.city}</p> : null}
            </div>
            <div>
              <label htmlFor="p-state" className="block text-xs font-medium text-charcoal mb-1">State *</label>
              <input id="p-state" type="text" value={form.state} onChange={(e) => update("state", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.state ? <p className="text-xs text-red-600 mt-1">{errors.state}</p> : null}
            </div>
            <div>
              <label htmlFor="p-pin" className="block text-xs font-medium text-charcoal mb-1">Pincode *</label>
              <input id="p-pin" type="text" inputMode="numeric" maxLength={6} value={form.pincode} onChange={(e) => update("pincode", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.pincode ? <p className="text-xs text-red-600 mt-1">{errors.pincode}</p> : null}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="p-phone" className="block text-xs font-medium text-charcoal mb-1">Phone *</label>
              <input id="p-phone" type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="9876543210" className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.phone ? <p className="text-xs text-red-600 mt-1">{errors.phone}</p> : null}
            </div>
            <div>
              <label htmlFor="p-email" className="block text-xs font-medium text-charcoal mb-1">Email *</label>
              <input id="p-email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.email ? <p className="text-xs text-red-600 mt-1">{errors.email}</p> : null}
            </div>
            <div>
              <label htmlFor="p-mappin" className="block text-xs font-medium text-charcoal mb-1">Map Pin (optional)</label>
              <input id="p-mappin" type="text" value={form.mapPin} onChange={(e) => update("mapPin", e.target.value)} placeholder="12.9716, 77.5946" className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="p-meals" className="block text-xs font-medium text-charcoal mb-1">Approx. Daily Meals Served *</label>
              <input id="p-meals" type="number" min={1} value={form.dailyMeals} onChange={(e) => update("dailyMeals", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.dailyMeals ? <p className="text-xs text-red-600 mt-1">{errors.dailyMeals}</p> : null}
            </div>
            <div>
              <label htmlFor="p-fssai" className="block text-xs font-medium text-charcoal mb-1">FSSAI Licence Number (optional)</label>
              <input id="p-fssai" type="text" value={form.fssaiNumber} onChange={(e) => update("fssaiNumber", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="p-pw" className="block text-xs font-medium text-charcoal mb-1">Password *</label>
              <input id="p-pw" type="password" value={form.password} onChange={(e) => update("password", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.password ? <p className="text-xs text-red-600 mt-1">{errors.password}</p> : null}
            </div>
            <div>
              <label htmlFor="p-cpw" className="block text-xs font-medium text-charcoal mb-1">Confirm Password *</label>
              <input id="p-cpw" type="password" value={form.confirmPassword} onChange={(e) => update("confirmPassword", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.confirmPassword ? <p className="text-xs text-red-600 mt-1">{errors.confirmPassword}</p> : null}
            </div>
          </div>

          <div>
            <label className="flex items-start gap-2.5 text-xs text-secondary cursor-pointer">
              <input type="checkbox" checked={form.terms} onChange={(e) => update("terms", e.target.checked)} className="mt-0.5 accent-emerald-primary" />
              <span>I confirm this kitchen follows food-safety handling practices and supports FSSAI-aligned traceability.</span>
            </label>
            {errors.terms ? <p className="text-xs text-red-600 mt-1">{errors.terms}</p> : null}
          </div>

          {errors.form ? (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {errors.form}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full touch-target py-3 px-4 rounded-xl bg-emerald-primary text-white text-sm font-semibold hover:bg-emerald-hover disabled:opacity-60 transition-colors"
          >
            {loading ? "Creating provider account..." : "Create Provider Account"}
          </button>
        </form>
      </div>
    </main>
  );
}
