"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RoleGuard, useAuth } from "@/components/auth/AuthContext";
import { PortalShell } from "@/components/layout/PortalShell";
import { updateProfile } from "@/lib/api";

export default function ProviderProfilePage() {
  const router = useRouter();
  const { user, setUser, signOut } = useAuth();
  const [form, setForm] = useState({
    orgName: "",
    contactName: "",
    phone: "",
    address: "",
    city: "",
    pincode: "",
    notifyAlerts: true,
    newPassword: "",
  });
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    if (user) {
      setForm({
        orgName: user.orgName || "",
        contactName: user.contactName || "",
        phone: user.phone || "",
        address: user.address || "",
        city: user.city || "",
        pincode: user.pincode || "",
        notifyAlerts: user.notifyAlerts ?? true,
        newPassword: "",
      });
    }
  }, [user]);

  async function handleSave(e) {
    e.preventDefault();
    setSavedMsg("");
    const patch = {
      orgName: form.orgName,
      contactName: form.contactName,
      phone: form.phone,
      address: form.address,
      city: form.city,
      pincode: form.pincode,
      notifyAlerts: form.notifyAlerts,
    };
    if (form.newPassword.length >= 8) {
      patch.password = form.newPassword;
    }
    const updated = await updateProfile(patch);
    setUser(updated);
    setSavedMsg("Organisation profile updated.");
    setForm((p) => ({ ...p, newPassword: "" }));
  }

  async function handleSignOut() {
    await signOut();
    router.push("/login");
  }

  return (
    <RoleGuard requiredRole="provider">
      <PortalShell role="provider">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-heading text-2xl font-bold text-charcoal">Provider Profile</h1>
              <p className="text-sm text-secondary mt-1">Manage kitchen details and alert preferences.</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-mint-soft text-emerald-deep text-xs font-semibold">
              Status: {user?.verificationStatus || "Verified"}
            </span>
          </div>

          <form onSubmit={handleSave} className="saas-card p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pp-org" className="block text-xs font-medium text-charcoal mb-1">Organisation Name</label>
                <input id="pp-org" type="text" value={form.orgName} onChange={(e) => setForm({ ...form, orgName: e.target.value })} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              </div>
              <div>
                <label htmlFor="pp-contact" className="block text-xs font-medium text-charcoal mb-1">Contact Name</label>
                <input id="pp-contact" type="text" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pp-phone" className="block text-xs font-medium text-charcoal mb-1">Phone</label>
                <input id="pp-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              </div>
              <div>
                <label htmlFor="pp-city" className="block text-xs font-medium text-charcoal mb-1">City</label>
                <input id="pp-city" type="text" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
              </div>
            </div>

            <div>
              <label htmlFor="pp-addr" className="block text-xs font-medium text-charcoal mb-1">Address</label>
              <input id="pp-addr" type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
            </div>

            <div>
              <label htmlFor="pp-pw" className="block text-xs font-medium text-charcoal mb-1">Change Password (optional, min 8 chars)</label>
              <input id="pp-pw" type="password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} placeholder="Leave blank to keep current" className="w-full touch-target px-3 py-2 rounded-xl border border-border-subtle text-sm" />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-charcoal cursor-pointer">
              <input type="checkbox" checked={form.notifyAlerts} onChange={(e) => setForm({ ...form, notifyAlerts: e.target.checked })} className="accent-emerald-primary" />
              Receive pickup acceptance and safety-window reminders
            </label>

            {savedMsg ? (
              <p role="status" className="text-xs font-semibold text-emerald-primary">{savedMsg}</p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button type="submit" className="touch-target px-5 py-2.5 rounded-xl bg-emerald-primary text-white text-sm font-semibold hover:bg-emerald-hover transition-colors">
                Save Changes
              </button>
              <button type="button" onClick={handleSignOut} className="touch-target px-4 py-2.5 rounded-xl border border-border-subtle text-sm font-medium text-charcoal hover:border-red-400 hover:text-red-600 transition-colors">
                Sign Out
              </button>
            </div>
          </form>
        </div>
      </PortalShell>
    </RoleGuard>
  );
}
