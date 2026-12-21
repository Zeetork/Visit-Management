"use client";
import { API_BASE } from "@/lib/api";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Search,
  RotateCcw,
  Clock,
  User,
  Shield,
  Calendar,
} from "lucide-react";

interface ActivityLogItem {
  id: string;
  userId: string | null;
  action: string;
  module: string;
  description: string;
  ip: string | null;
  durationSeconds?: number | null;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
    roleRef?: { name: string } | null;
  } | null;
}

interface UserUsageSummary {
  userId: string;
  name: string;
  email: string;
  totalActions: number;
  totalDurationSeconds: number;
  visitsLogged: number;
  customersAdded: number;
  travelRequests: number;
  lastActiveAt: string;
}

export default function ActivityLogsPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [userSummary, setUserSummary] = useState<UserUsageSummary[]>([]);
  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [userId, setUserId] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [timePreset, setTimePreset] = useState<"TODAY" | "7D" | "30D" | "ALL">("7D");
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split("T")[0];
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split("T")[0]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function checkAccess() {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`);
        const json = await res.json();
        if (json.success && json.data) {
          const roleUpper = (json.data.role || "").toUpperCase();
          const perms: string[] = json.data.permissions || [];
          if (roleUpper === "ADMIN" || perms.includes("*") || perms.includes("activity.view")) {
            setAuthorized(true);
            return;
          }
        }
      } catch (e) {
        console.error(e);
      }
      setAuthorized(false);
      router.replace("/dashboard");
    }
    checkAccess();
  }, [router]);

  const applyTimePreset = (preset: "TODAY" | "7D" | "30D" | "ALL") => {
    setTimePreset(preset);
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    if (preset === "TODAY") {
      setDateFrom(todayStr);
      setDateTo(todayStr);
    } else if (preset === "7D") {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      setDateFrom(d.toISOString().split("T")[0]);
      setDateTo(todayStr);
    } else if (preset === "30D") {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      setDateFrom(d.toISOString().split("T")[0]);
      setDateTo(todayStr);
    } else {
      setDateFrom("");
      setDateTo("");
    }
  };

  const loadLogs = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        userId,
        module: moduleFilter,
        dateFrom,
        dateTo,
        search,
        limit: "150",
      });
      const res = await fetch(`${API_BASE}/api/activity-logs?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setLogs(json.data.logs || []);
        setUserSummary(json.data.userSummary || []);
        setUsers(json.data.users || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authorized) {
      loadLogs();
    }
  }, [authorized, userId, moduleFilter, dateFrom, dateTo, search]);

  if (authorized !== true) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] text-xs font-semibold text-slate-400">
        Verifying access permissions...
      </div>
    );
  }

  const formatDateTime = (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDuration = (seconds?: number | null) => {
    if (!seconds || seconds <= 0) return "-";
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins} min`;
  };

  const getModuleBadgeColor = (mod: string) => {
    switch (mod) {
      case "DASHBOARD":
        return "bg-sky-50 text-sky-700 border-sky-200";
      case "VISITS":
      case "VISIT":
        return "bg-orange-50 text-[#F05023] border-orange-200";
      case "CUSTOMERS":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "TRAVEL":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "SAMPLES":
        return "bg-indigo-50 text-indigo-700 border-indigo-200";
      case "REPORTS":
        return "bg-purple-50 text-purple-700 border-purple-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Activity className="w-6 h-6 text-[#F05023]" />
              User Activity & Usage Frequency
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Monitor how frequently sales representatives log in, record visits, add customers, and use the portal.
          </p>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "TODAY", label: "Today" },
              { id: "7D", label: "Last 7 Days" },
              { id: "30D", label: "Last 30 Days" },
              { id: "ALL", label: "All Time" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyTimePreset(p.id as any)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  timePreset === p.id
                    ? "bg-[#F05023] text-white shadow-xs"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setUserId("");
              setModuleFilter("");
              setSearch("");
              applyTimePreset("7D");
            }}
            className="text-xs font-bold text-slate-500 hover:text-[#F05023] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search action or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-[#F05023]"
            />
          </div>

          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:border-[#F05023]"
          >
            <option value="">All Sales Persons / Users</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:border-[#F05023]"
          >
            <option value="">All Modules</option>
            <option value="DASHBOARD">Dashboard</option>
            <option value="VISITS">Visits</option>
            <option value="CUSTOMERS">Customers</option>
            <option value="TRAVEL">Travel Approval</option>
            <option value="SAMPLES">Sample Products</option>
            <option value="REPORTS">Reports & Exports</option>
            <option value="USERS">Users</option>
            <option value="ROLES">Roles</option>
            <option value="EMAIL_TEMPLATES">Email Templates</option>
            <option value="SETTINGS">Settings</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setTimePreset("ALL");
              setDateFrom(e.target.value);
            }}
            className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800"
            title="From Date"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setTimePreset("ALL");
              setDateTo(e.target.value);
            }}
            className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800"
            title="To Date"
          />
        </div>
      </div>

      {/* Sales Person Usage Frequency Summary */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-200/80 bg-orange-50/40 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <User className="w-4 h-4 text-[#F05023]" />
            <span>Sales Person Usage Frequency ({userSummary.length} Active Users)</span>
          </div>
          <span className="text-[11px] text-slate-500">Click a user to filter logs</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              <tr>
                <th className="px-5 py-3">Sales Person</th>
                <th className="px-5 py-3">Total Actions</th>
                <th className="px-5 py-3">Time Spent</th>
                <th className="px-5 py-3">Visits Logged</th>
                <th className="px-5 py-3">Customers Added</th>
                <th className="px-5 py-3">Travel Actions</th>
                <th className="px-5 py-3">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {userSummary.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-6 text-center text-slate-400">
                    No activity recorded in this period yet.
                  </td>
                </tr>
              ) : (
                userSummary.map((u) => (
                  <tr
                    key={u.userId}
                    onClick={() => setUserId(userId === u.userId ? "" : u.userId)}
                    className={`hover:bg-orange-50/40 transition-colors cursor-pointer ${
                      userId === u.userId ? "bg-orange-50/70" : ""
                    }`}
                  >
                    <td className="px-5 py-3">
                      <div className="font-bold text-slate-900">{u.name}</div>
                      <div className="text-[11px] text-slate-400">{u.email}</div>
                    </td>
                    <td className="px-5 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-orange-100 text-[#F05023]">
                        {u.totalActions}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-bold text-purple-700">
                      {formatDuration(u.totalDurationSeconds)}
                    </td>
                    <td className="px-5 py-3 font-bold text-emerald-700">{u.visitsLogged}</td>
                    <td className="px-5 py-3 font-bold text-slate-800">{u.customersAdded}</td>
                    <td className="px-5 py-3 font-bold text-amber-700">{u.travelRequests}</td>
                    <td className="px-5 py-3 whitespace-nowrap text-slate-500">
                      {formatDateTime(u.lastActiveAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Activity Timeline Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Clock className="w-4 h-4 text-[#F05023]" />
            <span>Detailed Activity Log ({logs.length} Events)</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              <tr>
                <th className="px-5 py-3.5 whitespace-nowrap">Date & Time</th>
                <th className="px-5 py-3.5">Sales Person</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Module</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Action</th>
                <th className="px-5 py-3.5">Description</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Time Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                    Loading activity logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                    No activity logs match your filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 whitespace-nowrap font-semibold text-slate-700">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-bold text-slate-900">
                        {log.user?.name || "System"}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {log.user?.roleRef?.name || log.user?.role || ""}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getModuleBadgeColor(
                          log.module
                        )}`}
                      >
                        {log.module}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap font-mono text-[11px] font-bold text-slate-700">
                      {log.action}
                    </td>
                    <td className="px-5 py-3.5 max-w-[360px] text-slate-700">
                      {log.description}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap font-bold text-[#F05023]">
                      {formatDuration(log.durationSeconds)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

