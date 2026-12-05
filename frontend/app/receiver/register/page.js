"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { registerReceiver } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthContext";
import {
  isRequired,
  isValidEmail,
  isValidIndianPhone,
  isValidPincode,
  validatePasswordStrength,
  validateUploadFile,
} from "@/lib/validation";
import { AaharSetuLogo } from "@/components/icons";

const RECEIVER_TYPES = ["NGO", "Anathalaya / Orphanage", "Old Age Home"];
const GOV_ID_TYPES = [
  "NGO Darpan unique ID",
  "Society/Trust registration number",
  "Orphanage/Child care institution registration number",
  "Old age home registration number",
  "Organisation PAN",
];

export default function ReceiverRegisterPage() {
  const router = useRouter();
  const { setUser } = useAuth();

  const [form, setForm] = useState({
    orgType: "NGO",
    contactName: "",
    orgName: "",
    govIdType: GOV_ID_TYPES[0],
    govIdNumber: "",
    govDocName: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    mapPin: "",
    phone: "",
    email: "",
    peopleServed: "80",
    servingCapacity: "120",
    password: "",
    confirmPassword: "",
    terms: false,
  });
  const [docFile, setDocFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0] || null;
    setDocFile(file);
    if (file) {
      update("govDocName", file.name);
      const check = validateUploadFile(file, { allowPdf: true });
      setErrors((prev) => ({ ...prev, docFile: check.valid ? "" : check.message }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErr = {};
    if (!isRequired(form.contactName)) nextErr.contactName = "Contact person name is required.";
    if (!isRequired(form.orgName)) nextErr.orgName = "Organisation name is required.";
    if (!isRequired(form.govIdNumber)) nextErr.govIdNumber = "Registration ID number is required.";
    const fileCheck = validateUploadFile(docFile, { allowPdf: true });
    if (!fileCheck.valid) nextErr.docFile = fileCheck.message;
    if (!isRequired(form.address)) nextErr.address = "Full address is required.";
    if (!isRequired(form.city)) nextErr.city = "City is required.";
    if (!isRequired(form.state)) nextErr.state = "State is required.";
    if (!isValidPincode(form.pincode)) nextErr.pincode = "Enter a valid 6-digit Indian pincode.";
    if (!isValidIndianPhone(form.phone)) nextErr.phone = "Enter a valid 10-digit Indian mobile number.";
    if (!isValidEmail(form.email)) nextErr.email = "Enter a valid email address.";
    if (!Number(form.peopleServed) || Number(form.peopleServed) < 1) {
      nextErr.peopleServed = "Enter number of people served.";
    }
    if (!Number(form.servingCapacity) || Number(form.servingCapacity) < 1) {
      nextErr.servingCapacity = "Enter serving capacity (meals).";
    }
    const pwCheck = validatePasswordStrength(form.password);
    if (!pwCheck.valid) nextErr.password = pwCheck.message;
    if (form.password !== form.confirmPassword) {
      nextErr.confirmPassword = "Passwords do not match.";
    }
    if (!form.terms) nextErr.terms = "Please accept the receiver terms to continue.";

    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) return;

    setLoading(true);
    try {
      const user = await registerReceiver(form);
      setUser(user);
      router.push("/receiver/dashboard");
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
          <Link href="/receiver/login" className="text-xs font-semibold text-emerald-primary hover:underline">
            Already registered? Log in
          </Link>
        </div>

        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal">
            Receiver Registration
          </h1>
          <p className="text-sm text-secondary mt-1">
            For verified NGOs, Anathalayas / Orphanages, and Old Age Homes.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-mint-soft border border-emerald-primary/20 text-xs text-emerald-deep font-medium">
          Your account stays in Pending until our team verifies your documents.
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div>
            <label className="block text-xs font-medium text-charcoal mb-2">Organisation Type</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Receiver organisation type">
              {RECEIVER_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={form.orgType === t}
                  onClick={() => update("orgType", t)}
                  className={`touch-target px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                    form.orgType === t
                      ? "bg-emerald-deep text-white border-emerald-deep"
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
              <label htmlFor="r-contact" className="block text-xs font-medium text-charcoal mb-1">Contact Person Name *</label>
              <input id="r-contact" type="text" value={form.contactName} onChange={(e) => update("contactName", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.contactName ? <p className="text-xs text-red-600 mt-1">{errors.contactName}</p> : null}
            </div>
            <div>
              <label htmlFor="r-org" className="block text-xs font-medium text-charcoal mb-1">Organisation Name *</label>
              <input id="r-org" type="text" value={form.orgName} onChange={(e) => update("orgName", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.orgName ? <p className="text-xs text-red-600 mt-1">{errors.orgName}</p> : null}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="r-idtype" className="block text-xs font-medium text-charcoal mb-1">Government Registration ID Type *</label>
              <select id="r-idtype" value={form.govIdType} onChange={(e) => update("govIdType", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm bg-white">
                {GOV_ID_TYPES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="r-idnum" className="block text-xs font-medium text-charcoal mb-1">Registration ID Number *</label>
              <input id="r-idnum" type="text" value={form.govIdNumber} onChange={(e) => update("govIdNumber", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.govIdNumber ? <p className="text-xs text-red-600 mt-1">{errors.govIdNumber}</p> : null}
            </div>
          </div>

          <div>
            <label htmlFor="r-doc" className="block text-xs font-medium text-charcoal mb-1">
              ID Document Upload (JPG, PNG, or PDF, max 4 MB) *
            </label>
            <input id="r-doc" type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={handleFileChange} className="w-full text-xs text-secondary file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-mint-soft file:text-emerald-deep file:font-semibold" />
            {errors.docFile ? <p className="text-xs text-red-600 mt-1">{errors.docFile}</p> : null}
          </div>

          <div>
            <label htmlFor="r-addr" className="block text-xs font-medium text-charcoal mb-1">Full Address *</label>
            <input id="r-addr" type="text" value={form.address} onChange={(e) => update("address", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
            {errors.address ? <p className="text-xs text-red-600 mt-1">{errors.address}</p> : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="r-city" className="block text-xs font-medium text-charcoal mb-1">City *</label>
              <input id="r-city" type="text" value={form.city} onChange={(e) => update("city", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.city ? <p className="text-xs text-red-600 mt-1">{errors.city}</p> : null}
            </div>
            <div>
              <label htmlFor="r-state" className="block text-xs font-medium text-charcoal mb-1">State *</label>
              <input id="r-state" type="text" value={form.state} onChange={(e) => update("state", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.state ? <p className="text-xs text-red-600 mt-1">{errors.state}</p> : null}
            </div>
            <div>
              <label htmlFor="r-pin" className="block text-xs font-medium text-charcoal mb-1">Pincode *</label>
              <input id="r-pin" type="text" inputMode="numeric" maxLength={6} value={form.pincode} onChange={(e) => update("pincode", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.pincode ? <p className="text-xs text-red-600 mt-1">{errors.pincode}</p> : null}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="r-phone" className="block text-xs font-medium text-charcoal mb-1">Phone *</label>
              <input id="r-phone" type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="9845000111" className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.phone ? <p className="text-xs text-red-600 mt-1">{errors.phone}</p> : null}
            </div>
            <div>
              <label htmlFor="r-email" className="block text-xs font-medium text-charcoal mb-1">Email *</label>
              <input id="r-email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.email ? <p className="text-xs text-red-600 mt-1">{errors.email}</p> : null}
            </div>
            <div>
              <label htmlFor="r-mappin" className="block text-xs font-medium text-charcoal mb-1">Map Pin (optional)</label>
              <input id="r-mappin" type="text" value={form.mapPin} onChange={(e) => update("mapPin", e.target.value)} placeholder="12.9716, 77.5946" className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="r-served" className="block text-xs font-medium text-charcoal mb-1">Number of People Served *</label>
              <input id="r-served" type="number" min={1} value={form.peopleServed} onChange={(e) => update("peopleServed", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.peopleServed ? <p className="text-xs text-red-600 mt-1">{errors.peopleServed}</p> : null}
            </div>
            <div>
              <label htmlFor="r-cap" className="block text-xs font-medium text-charcoal mb-1">Serving Capacity (meals) *</label>
              <input id="r-cap" type="number" min={1} value={form.servingCapacity} onChange={(e) => update("servingCapacity", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.servingCapacity ? <p className="text-xs text-red-600 mt-1">{errors.servingCapacity}</p> : null}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="r-pw" className="block text-xs font-medium text-charcoal mb-1">Password *</label>
              <input id="r-pw" type="password" value={form.password} onChange={(e) => update("password", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.password ? <p className="text-xs text-red-600 mt-1">{errors.password}</p> : null}
            </div>
            <div>
              <label htmlFor="r-cpw" className="block text-xs font-medium text-charcoal mb-1">Confirm Password *</label>
              <input id="r-cpw" type="password" value={form.confirmPassword} onChange={(e) => update("confirmPassword", e.target.value)} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              {errors.confirmPassword ? <p className="text-xs text-red-600 mt-1">{errors.confirmPassword}</p> : null}
            </div>
          </div>

          <div>
            <label className="flex items-start gap-2.5 text-xs text-secondary cursor-pointer">
              <input type="checkbox" checked={form.terms} onChange={(e) => update("terms", e.target.checked)} className="mt-0.5 accent-emerald-primary" />
              <span>I confirm all uploaded registration details are genuine for shelter verification.</span>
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
            className="w-full touch-target py-3 px-4 rounded-xl bg-emerald-deep text-white text-sm font-semibold hover:bg-emerald-primary disabled:opacity-60 transition-colors"
          >
            {loading ? "Submitting registration..." : "Register Receiver"}
          </button>
        </form>
      </div>
    </main>
  );
}
