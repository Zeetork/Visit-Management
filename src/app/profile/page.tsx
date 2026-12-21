"use client";
import { API_BASE } from "@/lib/api";

import React, { useState, useEffect } from "react";
import { User, Lock, KeyRound, CheckCircle2, AlertCircle, Shield, Mail, BadgeCheck } from "lucide-react";
import { Card } from "@/components/ui/card";

export default function ProfilePage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Finance & Travel Notification Settings
  const [truflowFinanceEmail, setTruflowFinanceEmail] = useState("");
  const [zeetorkFinanceEmail, setZeetorkFinanceEmail] = useState("");
  const [mdEmail, setMdEmail] = useState("");
  const [managerEmail, setManagerEmail] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/api/auth/me`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success) setCurrentUser(json.data);
      })
      .catch((e) => console.error(e));

    fetch(`${API_BASE}/api/settings`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          setTruflowFinanceEmail(json.data.truflowFinanceEmail || "");
          setZeetorkFinanceEmail(json.data.zeetorkFinanceEmail || "");
          setMdEmail(json.data.mdEmail || "");
          setManagerEmail(json.data.managerEmail || "");
        }
      })
      .catch((e) => console.error(e));
  }, []);

  const canManageSettings =
    currentUser?.role?.toUpperCase() === "ADMIN" ||
    currentUser?.permissions?.includes("*") ||
    currentUser?.permissions?.includes("users.manage");

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSavingSettings(true);
    try {
      const res = await fetch(`${API_BASE}/api/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          truflowFinanceEmail,
          zeetorkFinanceEmail,
          mdEmail,
          managerEmail,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setMsg({ text: "Finance & Travel notification emails saved!", type: "success" });
      } else {
        setMsg({ text: json.message || "Failed to save settings", type: "error" });
      }
    } catch (e) {
      console.error(e);
      setMsg({ text: "Failed to save notification settings", type: "error" });
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);

    if (newPassword !== confirmPassword) {
      setMsg({ text: "New passwords do not match", type: "error" });
      return;
    }

    if (newPassword.length < 6) {
      setMsg({ text: "New password must be at least 6 characters", type: "error" });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const json = await res.json();
      if (json.success) {
        setMsg({ text: "Password updated successfully!", type: "success" });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setMsg({ text: json.message || "Failed to change password", type: "error" });
      }
    } catch (e) {
      console.error(e);
      setMsg({ text: "An error occurred while updating password", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <User className="w-6 h-6 text-[#F05023]" /> Account Settings & Security
          </h1>
          <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-orange-100 text-[#F05023]">
            ZEETORK
          </span>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          Manage your account profile details, credentials, and security password.
        </p>
      </div>

      {msg && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2 animate-in fade-in ${
            msg.type === "success"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {msg.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          {msg.text}
        </div>
      )}

      {/* Account Info Card */}
      {currentUser && (
        <Card className="p-5 border-slate-200/90 shadow-2xs rounded-2xl bg-white space-y-3">
          <div className="flex items-center gap-2 font-bold text-xs text-slate-800 border-b border-slate-100 pb-2.5">
            <BadgeCheck className="w-4 h-4 text-[#F05023]" />
            <span>Profile Details</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400">Full Name</span>
              <div className="font-bold text-slate-900 mt-0.5">{currentUser.name}</div>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400">Email Address</span>
              <div className="font-semibold text-slate-700 mt-0.5 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {currentUser.email}
              </div>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400">Assigned Role</span>
              <div className="mt-1">
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-orange-50 text-[#F05023] border border-orange-200">
                  {currentUser.role}
                </span>
              </div>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400">Permissions Level</span>
              <div className="font-semibold text-slate-600 mt-1 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-[#F05023]" />
                {currentUser.role?.toUpperCase() === "ADMIN" ? "Full Access Administrator" : `${currentUser.permissions?.length || 0} permissions assigned`}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Password Change Form in Warm Orange styling */}
      <Card className="p-6 border-slate-200/90 shadow-2xs rounded-2xl bg-white">
        <form onSubmit={handlePasswordChange} className="space-y-4 text-xs">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <KeyRound className="w-4 h-4 text-[#F05023]" /> Change Account Password
          </h2>

          <div>
            <label className="block font-bold mb-1 text-slate-700">Current Password *</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 focus:border-[#F05023] transition-all"
            />
          </div>

          <div>
            <label className="block font-bold mb-1 text-slate-700">New Password *</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 focus:border-[#F05023] transition-all"
            />
          </div>

          <div>
            <label className="block font-bold mb-1 text-slate-700">Confirm New Password *</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 focus:border-[#F05023] transition-all"
            />
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="submit"
              disabled={loading}
              className="py-2.5 px-6 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </Card>

      {/* Finance & Travel Approval Email Settings */}
      {canManageSettings && (
        <Card className="p-6 border-slate-200/90 shadow-2xs rounded-2xl bg-white">
          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#F05023]" /> Finance & Travel Notification Emails
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Configure destination emails for Travel Approval notifications (Sales Person uses their login email automatically).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold mb-1 text-slate-700">
                  TruFlow Finance Team Email
                </label>
                <input
                  type="email"
                  placeholder="finance@truflow.com"
                  value={truflowFinanceEmail}
                  onChange={(e) => setTruflowFinanceEmail(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 focus:border-[#F05023] transition-all"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700">
                  Zeetork Finance Team Email
                </label>
                <input
                  type="email"
                  placeholder="finance@zeetork.com"
                  value={zeetorkFinanceEmail}
                  onChange={(e) => setZeetorkFinanceEmail(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 focus:border-[#F05023] transition-all"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700">
                  MD Notification Email
                </label>
                <input
                  type="email"
                  placeholder="md@company.com"
                  value={mdEmail}
                  onChange={(e) => setMdEmail(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 focus:border-[#F05023] transition-all"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700">
                  Manager Notification Email
                </label>
                <input
                  type="email"
                  placeholder="manager@company.com"
                  value={managerEmail}
                  onChange={(e) => setManagerEmail(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 focus:border-[#F05023] transition-all"
                />
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="submit"
                disabled={savingSettings}
                className="py-2.5 px-6 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {savingSettings ? "Saving..." : "Save Notification Emails"}
              </button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
