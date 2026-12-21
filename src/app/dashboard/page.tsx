"use client";

import React, { useEffect, useState, useMemo } from "react";
import {
  MapPin,
  CheckCircle2,
  Clock,
  Calendar,
  XCircle,
  FileText,
  Eye,
  Search,
  ArrowRight,
  Phone,
  Mail,
  Plus,
  PlusCircle,
  Award,
  Layers,
  User,
  Users,
  Briefcase,
  TrendingUp,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import Link from "next/link";
import { API_BASE } from "@/lib/api";
import { hasPermission } from "@/lib/permissions";

interface StaffIndividualStats {
  id: string;
  name: string;
  email: string;
  phone?: string;
  designation: string;
  department: string;
  status: string;
  totalVisits: number;
  completedVisits: number;
  pendingVisits: number;
  cancelledVisits: number;
  todaysVisits: number;
  completionRate: number;
  lastVisitDate: string | null;
}

interface VisitRecord {
  id: string;
  customerId: string;
  companyId: string;
  employeeId: string;
  visitDate: string;
  visitTime: string | null;
  visitType: string;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  visitReport: string | null;
  nextFollowupDate: string | null;
  attachment: string | null;
  customer: {
    id: string;
    name: string;
    companyName: string | null;
    phone: string;
    email: string | null;
  };
  company: {
    id: string;
    name: string;
  };
  employee: {
    id: string;
    designation?: string | null;
    department?: string | null;
    user: {
      name: string;
      email: string;
    };
  };
  isJointVisit?: boolean;
  jointEmployeeId?: string | null;
  jointEmployee?: {
    id: string;
    user: {
      name: string;
      email: string;
    };
  } | null;
}

interface DashboardStats {
  totalVisits: number;
  todaysVisits: number;
  pendingVisits: number;
  completedVisits: number;
  cancelledVisits: number;
  totalCustomers: number;
  totalEmployees: number;
}

export default function UnifiedDashboardPage() {
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search for Recent Visits Feed
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");
  const [feedScope, setFeedScope] = useState<"ALL" | "MY">("ALL");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 8;

  // Selected visit modal
  const [viewingVisit, setViewingVisit] = useState<VisitRecord | null>(null);

  useEffect(() => {
    async function loadDashboard() {
      try {
        setLoading(true);
        const meRes = await fetch(`${API_BASE}/api/auth/me`);
        const meJson = await meRes.json();
        const user = meJson.success ? meJson.data : null;
        setSessionUser(user);

        const [empRes, customersRes, visitsRes] = await Promise.all([
          fetch(`${API_BASE}/api/employees`),
          fetch(`${API_BASE}/api/customers`),
          fetch(`${API_BASE}/api/visits`),
        ]);

        const emps = (await empRes.json()).data || [];
        const customers = (await customersRes.json()).data || [];
        const vsts: VisitRecord[] = (await visitsRes.json()).data || [];

        setEmployees(emps);
        setVisits(vsts);

        const todayStr = new Date().toISOString().split("T")[0];
        const todaysVisits = vsts.filter((v) => v.visitDate?.startsWith(todayStr)).length;
        const pendingVisits = vsts.filter((v) => v.status === "PENDING").length;
        const completedVisits = vsts.filter((v) => v.status === "COMPLETED").length;
        const cancelledVisits = vsts.filter((v) => v.status === "CANCELLED").length;

        setStats({
          totalVisits: vsts.length,
          todaysVisits,
          pendingVisits,
          completedVisits,
          cancelledVisits,
          totalCustomers: customers.length,
          totalEmployees: emps.length,
        });

        // Determine default feed scope
        const canViewAll =
          user?.role?.toUpperCase() === "ADMIN" ||
          user?.permissions?.includes("*") ||
          user?.permissions?.includes("visits.view_all");

        if (!canViewAll) {
          setFeedScope("MY");
        }
      } catch (err) {
        console.error("Dashboard data load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  const canViewTeamAnalytics = useMemo(() => {
    if (!sessionUser) return false;
    return (
      sessionUser.role?.toUpperCase() === "ADMIN" ||
      sessionUser.permissions?.includes("*") ||
      hasPermission(sessionUser, "dashboard.view_all")
    );
  }, [sessionUser]);

  const canViewAllVisits = useMemo(() => {
    if (!sessionUser) return false;
    return (
      sessionUser.role?.toUpperCase() === "ADMIN" ||
      sessionUser.permissions?.includes("*") ||
      hasPermission(sessionUser, "visits.view_all")
    );
  }, [sessionUser]);

  // Identify current user's employee record
  const currentEmployee = useMemo(() => {
    if (!sessionUser) return null;
    return (
      employees.find(
        (e) =>
          e.userId === sessionUser.userId ||
          e.id === sessionUser.employeeId ||
          e.user?.email === sessionUser.email
      ) || null
    );
  }, [sessionUser, employees]);

  const myEmployeeId = sessionUser?.employeeId || currentEmployee?.id;

  // Personal Visits of the logged-in user (including Joint Visits)
  const myVisits = useMemo(() => {
    return visits.filter(
      (v) =>
        (myEmployeeId && (v.employeeId === myEmployeeId || v.jointEmployeeId === myEmployeeId)) ||
        (sessionUser?.email &&
          (v.employee?.user?.email === sessionUser.email ||
            v.jointEmployee?.user?.email === sessionUser.email))
    );
  }, [visits, myEmployeeId, sessionUser]);

  // Personal Metrics
  const myStats = useMemo(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    const total = myVisits.length;
    const completed = myVisits.filter((v) => v.status === "COMPLETED").length;
    const pending = myVisits.filter((v) => v.status === "PENDING").length;
    const cancelled = myVisits.filter((v) => v.status === "CANCELLED").length;
    const today = myVisits.filter((v) => v.visitDate?.startsWith(todayStr)).length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      completed,
      pending,
      cancelled,
      today,
      completionRate,
    };
  }, [myVisits]);

  // Compute team staff metrics for Admin Leaderboard
  const staffStats: StaffIndividualStats[] = useMemo(() => {
    const todayStr = new Date().toISOString().split("T")[0];

    return employees
      .map((emp) => {
        const empVisits = visits.filter((v) => v.employeeId === emp.id);
        const totalVisits = empVisits.length;
        const completedVisits = empVisits.filter((v) => v.status === "COMPLETED").length;
        const pendingVisits = empVisits.filter((v) => v.status === "PENDING").length;
        const cancelledVisits = empVisits.filter((v) => v.status === "CANCELLED").length;
        const todaysVisits = empVisits.filter((v) => v.visitDate?.startsWith(todayStr)).length;
        const completionRate =
          totalVisits > 0 ? Math.round((completedVisits / totalVisits) * 100) : 0;

        const sortedDates = empVisits
          .map((v) => v.visitDate)
          .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
        const lastVisitDate = sortedDates[0] || null;

        return {
          id: emp.id,
          name: emp.user?.name || "Unnamed Staff",
          email: emp.user?.email || "",
          phone: emp.user?.phone || "",
          designation: emp.designation || "Sales Representative",
          department: emp.department || "Sales",
          status: emp.user?.status || "ACTIVE",
          totalVisits,
          completedVisits,
          pendingVisits,
          cancelledVisits,
          todaysVisits,
          completionRate,
          lastVisitDate,
        };
      })
      .sort((a, b) => b.totalVisits - a.totalVisits);
  }, [employees, visits]);

  // Filtered visits for the Recent Field Visits Feed
  const filteredVisits = useMemo(() => {
    return visits.filter((visit) => {
      // Role scope check:
      if (!canViewAllVisits || feedScope === "MY") {
        const isMine =
          (myEmployeeId &&
            (visit.employeeId === myEmployeeId || visit.jointEmployeeId === myEmployeeId)) ||
          (sessionUser?.email &&
            (visit.employee?.user?.email === sessionUser.email ||
              visit.jointEmployee?.user?.email === sessionUser.email));
        if (!isMine) return false;
      } else if (selectedEmployeeId) {
        if (
          visit.employeeId !== selectedEmployeeId &&
          visit.jointEmployeeId !== selectedEmployeeId
        ) {
          return false;
        }
      }

      // Status check:
      if (statusFilter !== "ALL" && visit.status !== statusFilter) {
        return false;
      }

      // Search query:
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const matchesSearch =
          visit.customer?.name?.toLowerCase().includes(q) ||
          visit.customer?.companyName?.toLowerCase().includes(q) ||
          visit.employee?.user?.name?.toLowerCase().includes(q) ||
          visit.jointEmployee?.user?.name?.toLowerCase().includes(q) ||
          visit.location?.toLowerCase().includes(q) ||
          visit.company?.name?.toLowerCase().includes(q) ||
          visit.visitReport?.toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      return true;
    });
  }, [visits, canViewAllVisits, feedScope, myEmployeeId, sessionUser, selectedEmployeeId, statusFilter, searchQuery]);

  const totalPages = Math.ceil(filteredVisits.length / itemsPerPage) || 1;
  const paginatedVisits = filteredVisits.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "N/A";
    try {
      return new Date(dateStr).toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse p-2">
        <div className="h-28 bg-white rounded-2xl border border-slate-200" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white rounded-2xl border border-slate-200" />
          ))}
        </div>
        <div className="h-96 bg-white rounded-2xl border border-slate-200" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER & QUICK ACTIONS BAR */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Sales Intelligence & Field Visits
            </h1>
            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wider bg-orange-100 text-[#F05023]">
              ZEETORK
            </span>
          </div>
          {/* <p className="text-xs text-slate-400 mt-1">
            Welcome back, <strong className="text-slate-700">{sessionUser?.name || "Representative"}</strong>! Monitor on-site customer interactions, schedule logs, and team performance.
          </p> */}
        </div>

        {/* Quick Access Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/visits?create=true"
            className="py-2.5 px-4 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Record Visit</span>
          </Link>

          <Link
            href="/customers?create=true"
            className="py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs shadow-2xs transition-colors flex items-center space-x-1.5 cursor-pointer whitespace-nowrap"
          >
            <Briefcase className="w-3.5 h-3.5 text-[#F05023]" />
            <span>Customer</span>
          </Link>

          <Link
            href="/visits"
            className="py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors flex items-center space-x-1.5 cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-slate-500" />
            <span>Bulk Visits</span>
          </Link>

          <Link
            href="/reports"
            className="py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors flex items-center space-x-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-slate-500" />
            <span>Reports</span>
          </Link>
        </div>
      </div>

      {/* SECTION 1: PERSONAL EMPLOYEE PERFORMANCE (For current logged-in employee / rep) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-orange-100 text-[#F05023] flex items-center justify-center font-bold">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                My Field Performance & Visits
              </h2>
              <p className="text-[11px] text-slate-400">
                Your personal activity, today&apos;s schedule, and pending customer notes
              </p>
            </div>
          </div>

          <Link
            href="/visits"
            className="text-xs font-bold text-[#F05023] hover:underline flex items-center gap-1"
          >
            <span>View All My Visits</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* 4 Personal KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* My Total Visits */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs font-bold text-slate-600">My Total Visits</span>
              <Layers className="w-4 h-4 text-slate-400" />
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-slate-900">
                {myStats.total}
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-medium">Recorded by you</p>
            </div>
          </div>

          {/* Today's Scheduled */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs font-bold text-slate-600">Today&apos;s Schedule</span>
              <Calendar className="w-4 h-4 text-slate-400" />
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-slate-900">
                {myStats.today}
              </div>
              <p className="text-[11px] text-slate-400 mt-1 font-medium">Scheduled for today</p>
            </div>
          </div>

          {/* Pending Reports */}
          <div className="bg-white rounded-2xl border border-orange-200/80 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-orange-500">
              <span className="text-xs font-bold text-[#F05023]">Pending Reports</span>
              <Clock className="w-4 h-4 text-[#F05023]" />
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-[#F05023]">
                {myStats.pending}
              </div>
              <p className="text-[11px] text-[#F05023]/80 mt-1 font-medium">Awaiting discussion notes</p>
            </div>
          </div>

          {/* Completed Visits & Rate */}
          <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-emerald-600">
              <span className="text-xs font-bold text-emerald-700">Completed & Rate</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl sm:text-3xl font-black text-emerald-600">
                  {myStats.completed}
                </span>
                <span className="text-xs font-bold text-slate-500">
                  {myStats.completionRate}% Done
                </span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-2">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all"
                  style={{ width: `${myStats.completionRate}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: ADMIN TEAM ANALYTICS & SALES FORCE LEADERBOARD (Visible only for Admin / Team Viewers) */}
      {canViewTeamAnalytics && (
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900 tracking-tight">
                  Executive Team Overview & Staff Rankings
                </h2>
                <p className="text-[11px] text-slate-400">
                  Aggregate sales force statistics and field productivity leaderboard
                </p>
              </div>
            </div>

            <Link
              href="/users"
              className="text-xs font-bold text-[#F05023] hover:underline flex items-center gap-1"
            >
              <span>Manage Representatives</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Team Aggregates (5 KPI Cards) */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Team Total</span>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">{stats?.totalVisits ?? 0}</div>
              <p className="text-[10px] text-slate-400 mt-1">All sales reps</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Team Today</span>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">{stats?.todaysVisits ?? 0}</div>
              <p className="text-[10px] text-slate-400 mt-1">Visits scheduled</p>
            </div>

            <div className="bg-white rounded-2xl border border-orange-200 p-4 shadow-xs">
              <span className="text-[11px] font-bold text-[#F05023] uppercase tracking-wider">Team Pending</span>
              <div className="text-2xl sm:text-3xl font-black text-[#F05023] mt-2">{stats?.pendingVisits ?? 0}</div>
              <p className="text-[10px] text-[#F05023]/80 mt-1">Awaiting reports</p>
            </div>

            <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs">
              <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Team Completed</span>
              <div className="text-2xl sm:text-3xl font-black text-emerald-600 mt-2">{stats?.completedVisits ?? 0}</div>
              <p className="text-[10px] text-emerald-600/80 mt-1">Verified meetings</p>
            </div>

            <div className="col-span-2 md:col-span-1 bg-white rounded-2xl border border-rose-200 p-4 shadow-xs">
              <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">Cancelled</span>
              <div className="text-2xl sm:text-3xl font-black text-rose-600 mt-2">{stats?.cancelledVisits ?? 0}</div>
              <p className="text-[10px] text-rose-500/80 mt-1">Rescheduled / dropped</p>
            </div>
          </div>

          {/* Sales Force Leaderboard Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="font-bold text-xs text-slate-800 flex items-center gap-2">
                <Award className="w-4 h-4 text-[#F05023]" />
                <span>Sales Representative Productivity</span>
              </div>
              <span className="text-[11px] text-slate-400">
                {staffStats.length} Active Representatives
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Representative</th>
                    <th className="px-5 py-3">Designation</th>
                    <th className="px-5 py-3 text-center">Today</th>
                    <th className="px-5 py-3 text-center">Completed</th>
                    <th className="px-5 py-3 text-center">Pending</th>
                    <th className="px-5 py-3 text-center">Total Visits</th>
                    <th className="px-5 py-3">Completion Rate</th>
                    <th className="px-5 py-3">Last Visit</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {staffStats.map((staff) => (
                    <tr key={staff.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 rounded-lg bg-orange-50 text-[#F05023] border border-orange-200 font-bold flex items-center justify-center text-xs flex-shrink-0">
                            {staff.name.charAt(0)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{staff.name}</div>
                            <div className="text-[11px] text-slate-400">{staff.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="text-slate-800 font-semibold">{staff.designation}</div>
                        <div className="text-[10px] text-slate-400">{staff.department}</div>
                      </td>
                      <td className="px-5 py-3.5 text-center whitespace-nowrap">
                        {staff.todaysVisits > 0 ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F05023] border border-orange-200 font-bold text-xs">
                            {staff.todaysVisits} Today
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-center whitespace-nowrap font-bold text-emerald-600">
                        {staff.completedVisits}
                      </td>
                      <td className="px-5 py-3.5 text-center whitespace-nowrap font-bold text-[#F05023]">
                        {staff.pendingVisits}
                      </td>
                      <td className="px-5 py-3.5 text-center whitespace-nowrap font-black text-slate-900 text-sm">
                        {staff.totalVisits}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <div className="w-16 bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-[#F05023] h-full rounded-full"
                              style={{ width: `${staff.completionRate}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-slate-700">
                            {staff.completionRate}%
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-400 text-xs">
                        {formatDate(staff.lastVisitDate)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => {
                            setSelectedEmployeeId(staff.id);
                            setFeedScope("ALL");
                            setCurrentPage(1);
                          }}
                          className="text-xs font-bold text-[#F05023] hover:text-[#d9441b] hover:underline cursor-pointer"
                        >
                          Filter Visits
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: RECENT FIELD VISITS FEED (Role-configured: shows everyone or own visits only) */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#F05023]" />
              <span>
                {feedScope === "MY" || !canViewAllVisits
                  ? "My Recent Field Visits Feed"
                  : "Recent Field Visits Feed (All Representatives)"}
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              {feedScope === "MY" || !canViewAllVisits
                ? "Live timeline of your verified client visits, notes, and discussion reports"
                : "Live log of team customer interactions, site discussions, and verified field notes"}
            </p>
          </div>

          {/* Scope Toggle for Users with visits.view_all permission */}
          <div className="flex items-center gap-2">
            {canViewAllVisits && (
              <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setFeedScope("ALL");
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    feedScope === "ALL"
                      ? "bg-white text-slate-900 shadow-2xs font-extrabold"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  All Team ({visits.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFeedScope("MY");
                    setSelectedEmployeeId("");
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    feedScope === "MY"
                      ? "bg-white text-slate-900 shadow-2xs font-extrabold"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  My Visits Only ({myVisits.length})
                </button>
              </div>
            )}

            {selectedEmployeeId && (
              <button
                onClick={() => setSelectedEmployeeId("")}
                className="px-3 py-1.5 rounded-xl bg-orange-50 text-[#F05023] text-xs font-bold border border-orange-200 flex items-center gap-1.5 cursor-pointer"
              >
                Clear Rep Filter
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Container */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row items-center gap-2.5">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search visits by customer, location, discussion notes..."
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl bg-slate-50/70 hover:bg-slate-50 focus:bg-white text-slate-800 placeholder-slate-400 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 focus:border-[#F05023] transition-all"
              />
            </div>

            {canViewAllVisits && feedScope === "ALL" && (
              <select
                value={selectedEmployeeId}
                onChange={(e) => {
                  setSelectedEmployeeId(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full sm:w-auto p-2.5 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700"
              >
                <option value="">All Representatives</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.user?.name || emp.firstName}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px] mr-1">
                STATUS:
              </span>
              {[
                { id: "ALL", label: "All" },
                { id: "COMPLETED", label: "Completed" },
                { id: "PENDING", label: "Pending" },
                { id: "CANCELLED", label: "Cancelled" },
              ].map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => {
                    setStatusFilter(pill.id);
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    statusFilter === pill.id
                      ? "bg-[#F05023] text-white shadow-xs"
                      : "bg-white text-slate-600 hover:bg-slate-50 border border-slate-200"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <span className="text-[11px] text-slate-400 font-medium">
              Found {filteredVisits.length} matching records
            </span>
          </div>
        </div>

        {/* Visits Table */}
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Visit Date</th>
                  <th className="px-5 py-3.5">Customer & Account</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Company</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Representative</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Visit Type</th>
                  <th className="px-5 py-3.5">Discussion Notes</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Status</th>
                  <th className="px-5 py-3.5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {paginatedVisits.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                      No visits recorded matching your criteria.
                    </td>
                  </tr>
                ) : (
                  paginatedVisits.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 whitespace-nowrap font-bold text-slate-900">
                        {formatDate(v.visitDate)}
                        {v.visitTime && (
                          <div className="text-[10px] text-slate-400 font-normal">{v.visitTime}</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900">{v.customer?.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {v.customer?.companyName || "Individual Client"}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`font-semibold text-xs ${
                            v.company?.name?.toLowerCase().includes("zeetork")
                              ? "text-[#F05023]"
                              : "text-slate-700"
                          }`}
                        >
                          {v.company?.name}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-800 font-medium">
                        <div className="font-semibold text-slate-900">
                          {v.employee?.user?.name || "N/A"}
                        </div>
                        {v.isJointVisit && v.jointEmployee?.user?.name && (
                          <div className="text-xs font-semibold text-[#F05023] mt-0.5">
                            {v.jointEmployee.user.name}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                          {v.visitType.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 max-w-[200px] truncate" title={v.visitReport || ""}>
                        {v.visitReport || <span className="text-slate-300 italic">-</span>}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <Badge
                          variant={
                            v.status === "COMPLETED"
                              ? "success"
                              : v.status === "PENDING"
                              ? "warning"
                              : "destructive"
                          }
                        >
                          {v.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => setViewingVisit(v)}
                          className="p-1.5 rounded-lg hover:bg-orange-50 text-slate-500 hover:text-[#F05023] transition-colors cursor-pointer"
                          title="View Visit Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 text-xs">
              <span className="text-slate-500">
                Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
                {Math.min(currentPage * itemsPerPage, filteredVisits.length)} of{" "}
                {filteredVisits.length} visits
              </span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* VISIT DETAILS MODAL */}
      <Dialog
        isOpen={!!viewingVisit}
        onClose={() => setViewingVisit(null)}
        title="Field Visit Record Details"
        description={
          viewingVisit
            ? `Visit conducted on ${formatDate(viewingVisit.visitDate)} for ${viewingVisit.customer?.name}`
            : ""
        }
        maxWidth="lg"
      >
        {viewingVisit && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between">
              <div>
                <h3 className="font-black text-slate-900 text-base">
                  {viewingVisit.customer?.name}
                </h3>
                <p className="text-slate-500">{viewingVisit.customer?.companyName || "Individual Client"}</p>
                <div className="mt-2 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{viewingVisit.customer?.phone}</span>
                  </div>
                  {viewingVisit.customer?.email && (
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>{viewingVisit.customer?.email}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="text-right">
                <Badge
                  variant={
                    viewingVisit.status === "COMPLETED"
                      ? "success"
                      : viewingVisit.status === "PENDING"
                      ? "warning"
                      : "destructive"
                  }
                >
                  {viewingVisit.status}
                </Badge>
                <div className="text-slate-400 text-[11px] mt-1 font-bold">
                  {formatDate(viewingVisit.visitDate)}
                </div>
                <div className="text-[#F05023] font-semibold mt-0.5">
                  {viewingVisit.company?.name}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-orange-50/50 border border-orange-200">
              <h4 className="font-bold text-xs text-[#F05023] flex items-center gap-1.5 mb-2">
                <FileText className="w-4 h-4 text-[#F05023]" />
                Visit Discussion Report & Notes
              </h4>
              {viewingVisit.visitReport ? (
                <p className="p-3 bg-white rounded-xl text-slate-800 whitespace-pre-wrap leading-relaxed border border-orange-100">
                  {viewingVisit.visitReport}
                </p>
              ) : (
                <div className="text-slate-400 italic">No discussion report was logged for this visit.</div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-bold text-slate-400">Sales Representative</div>
                <div className="font-bold text-slate-800 mt-0.5">
                  {viewingVisit.employee?.user?.name}
                </div>
                {viewingVisit.isJointVisit && viewingVisit.jointEmployee?.user?.name && (
                  <div className="font-bold text-xs text-[#F05023] mt-0.5">
                    {viewingVisit.jointEmployee.user.name} (Joint Visit)
                  </div>
                )}
                <div className="text-[11px] text-slate-500">{viewingVisit.employee?.designation}</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-bold text-slate-400">Location</div>
                <div className="font-bold text-slate-800 mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#F05023]" />
                  <span className="truncate">{viewingVisit.location || "N/A"}</span>
                </div>
                {viewingVisit.nextFollowupDate && (
                  <div className="text-[11px] text-purple-600 font-bold mt-1">
                    Follow-up: {formatDate(viewingVisit.nextFollowupDate)}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-200">
              <button
                onClick={() => setViewingVisit(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 font-bold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
