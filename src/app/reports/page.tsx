"use client";
import { API_BASE } from "@/lib/api";

import React, { useEffect, useState } from "react";
import {
  FileSpreadsheet,
  Download,
  Filter,
  FileText,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  Users,
  MapPin,
  Eye,
  RotateCcw,
  Paperclip,
  ExternalLink,
  Layers,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import {
  usePagination,
  TablePaginationHeader,
  TablePaginationFooter,
} from "@/components/ui/pagination";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  COMPANIES as DEFAULT_COMPANIES,
  CUSTOMER_SEGMENTS,
  CUSTOMER_TYPES,
  VISIT_TYPES,
  VISIT_STATUSES,
  REPORT_GROUP_BY_OPTIONS,
} from "@/lib/dropdownOptions";

interface VisitReportItem {
  id: string;
  visitDate: string;
  visitTime: string | null;
  visitType: string;
  location: string;
  status: string;
  visitReport: string | null;
  nextFollowupDate: string | null;
  attachment?: string | null;
  customer: {
    name: string;
    companyName: string | null;
    industry?: string | null;
    phone: string;
    email: string | null;
  };
  company: {
    name: string;
  };
  employee: {
    user: { name: string; email: string };
  };
  isJointVisit?: boolean;
  jointEmployee?: {
    user: { name: string; email: string };
  } | null;
}

export default function ReportsPage() {
  const [reports, setReports] = useState<VisitReportItem[]>([]);
  const [summary, setSummary] = useState({
    totalVisits: 0,
    completedVisits: 0,
    pendingVisits: 0,
    cancelledVisits: 0,
  });

  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [groupBy, setGroupBy] = useState("");
  const [soloFilter, setSoloFilter] = useState(true);
  const [jointFilter, setJointFilter] = useState(true);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [canViewAll, setCanViewAll] = useState(true);
  const [employees, setEmployees] = useState<Array<{ id: string; user: { name: string } }>>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; name: string; companyName: string | null }>>([]);
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }>>(DEFAULT_COMPANIES);
  const [selectedReportNote, setSelectedReportNote] = useState<VisitReportItem | null>(null);

  // Filters
  const [employeeId, setEmployeeId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [visitType, setVisitType] = useState("");
  const [visitStatus, setVisitStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [segment, setSegment] = useState("");
  const [type, setType] = useState("");

  useEffect(() => {
    async function loadFilterOptions() {
      try {
        const [empRes, custRes, compRes] = await Promise.all([
          fetch(`${API_BASE}/api/employees`),
          fetch(`${API_BASE}/api/customers`),
          fetch(`${API_BASE}/api/companies`),
        ]);
        const emps = await empRes.json();
        const custs = await custRes.json();
        const comps = await compRes.json();
        if (emps.success) setEmployees(emps.data);
        if (custs.success) setCustomers(custs.data);
        if (comps.success) setCompanies(comps.data);
      } catch (e) {
        console.error(e);
      }
    }
    loadFilterOptions();
  }, []);

  const activeFiltersCount = [
    employeeId,
    customerId,
    companyId,
    visitType,
    visitStatus,
    dateFrom,
    dateTo,
    segment,
    type,
  ].filter(Boolean).length;

  const fetchReports = async (overrideFilters?: {
    employeeId?: string;
    customerId?: string;
    companyId?: string;
    visitType?: string;
    visitStatus?: string;
    dateFrom?: string;
    dateTo?: string;
    segment?: string;
    type?: string;
  }) => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams({
        employeeId: overrideFilters?.employeeId !== undefined ? overrideFilters.employeeId : employeeId,
        customerId: overrideFilters?.customerId !== undefined ? overrideFilters.customerId : customerId,
        companyId: overrideFilters?.companyId !== undefined ? overrideFilters.companyId : companyId,
        visitType: overrideFilters?.visitType !== undefined ? overrideFilters.visitType : visitType,
        visitStatus: overrideFilters?.visitStatus !== undefined ? overrideFilters.visitStatus : visitStatus,
        dateFrom: overrideFilters?.dateFrom !== undefined ? overrideFilters.dateFrom : dateFrom,
        dateTo: overrideFilters?.dateTo !== undefined ? overrideFilters.dateTo : dateTo,
        segment: overrideFilters?.segment !== undefined ? overrideFilters.segment : segment,
        type: overrideFilters?.type !== undefined ? overrideFilters.type : type,
      }).toString();

      const res = await fetch(`${API_BASE}/api/reports?${queryParams}`);
      const json = await res.json();
      if (json.success) {
        setReports(json.data.visits);
        setSummary(json.data.summary);
        if (typeof json.data.canViewAll === "boolean") {
          setCanViewAll(json.data.canViewAll);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilters = () => {
    setEmployeeId("");
    setCustomerId("");
    setCompanyId("");
    setVisitType("");
    setVisitStatus("");
    setDateFrom("");
    setDateTo("");
    setSegment("");
    setType("");
    fetchReports({
      employeeId: "",
      customerId: "",
      companyId: "",
      visitType: "",
      visitStatus: "",
      dateFrom: "",
      dateTo: "",
      segment: "",
      type: "",
    });
  };

  useEffect(() => {
    setMounted(true);
    fetchReports();
  }, [employeeId, customerId, companyId, visitType, visitStatus, dateFrom, dateTo, segment, type]);

  // Export handlers
  const handleExportCSV = () => {
    const queryParams = new URLSearchParams({
      format: "csv",
      employeeId,
      customerId,
      companyId,
      visitType,
      visitStatus,
      dateFrom,
      dateTo,
      segment,
      type,
    }).toString();
    window.open(`/api/reports/export?${queryParams}`, "_blank");
  };

  const handleExportExcel = () => {
    const queryParams = new URLSearchParams({
      format: "excel",
      employeeId,
      customerId,
      companyId,
      visitType,
      visitStatus,
      dateFrom,
      dateTo,
      segment,
      type,
    }).toString();
    window.open(`/api/reports/export?${queryParams}`, "_blank");
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("Sales Visit Executive Report", 14, 20);
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 28);
    doc.text(
      `Total Visits: ${summary.totalVisits} | Completed: ${summary.completedVisits} | Pending: ${summary.pendingVisits}`,
      14,
      34
    );

    const tableRows = reports.map((v) => [
      v.visitDate.split("T")[0],
      v.customer.name,
      v.company.name,
      v.isJointVisit && v.jointEmployee?.user?.name
        ? `${v.employee.user.name}\n${v.jointEmployee.user.name} (Joint)`
        : v.employee.user.name,
      v.visitType.replace("_", " "),
      v.status,
      v.visitReport || "-",
      v.nextFollowupDate ? v.nextFollowupDate.split("T")[0] : "-",
    ]);

    autoTable(doc, {
      startY: 40,
      head: [["Date", "Customer", "Company", "Rep", "Type", "Status", "Notes / Report", "Next Followup"]],
      body: tableRows,
      styles: { fontSize: 7, cellPadding: 2, overflow: "linebreak" },
      columnStyles: {
        6: { cellWidth: 50 },
      },
    });

    doc.save(`sales_visit_report_${Date.now()}.pdf`);
  };

  const filteredReports = React.useMemo(() => {
    if ((soloFilter && jointFilter) || (!soloFilter && !jointFilter)) {
      return reports;
    }
    if (soloFilter) {
      return reports.filter((v) => !v.isJointVisit);
    }
    return reports.filter((v) => Boolean(v.isJointVisit));
  }, [reports, soloFilter, jointFilter]);

  const groupedEntries = React.useMemo(() => {
    if (!groupBy) return [];

    const map = new Map<
      string,
      {
        key: string;
        title: string;
        subtitle: string;
        totalVisits: number;
        completedVisits: number;
        pendingVisits: number;
        cancelledVisits: number;
        lastVisitDate: string;
        companies: Set<string>;
        representatives: Set<string>;
        visits: VisitReportItem[];
      }
    >();

    for (const v of filteredReports) {
      let key = "";
      let title = "";
      let subtitle = "";

      switch (groupBy) {
        case "customer":
          key = `${v.customer.name}__${v.customer.phone || ""}`;
          title = v.customer.name;
          subtitle = v.customer.companyName || "Individual";
          break;
        case "sales_person":
          key = v.employee?.user?.name || "Unknown Rep";
          title = key;
          subtitle = v.employee?.user?.email || "";
          break;
        case "company":
          key = v.company?.name || "Unknown Company";
          title = key;
          subtitle = "Assigned Sales Company";
          break;
        case "customer_segment":
          key = v.customer?.companyName || "Unspecified Segment";
          title = key;
          subtitle = "Customer Segment";
          break;
        case "customer_type":
          key = v.customer?.industry || "Unspecified Type";
          title = key;
          subtitle = "Customer Type";
          break;
        default:
          key = v.id;
          title = v.customer.name;
      }

      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          title,
          subtitle,
          totalVisits: 0,
          completedVisits: 0,
          pendingVisits: 0,
          cancelledVisits: 0,
          lastVisitDate: v.visitDate,
          companies: new Set<string>(),
          representatives: new Set<string>(),
          visits: [],
        };
        map.set(key, entry);
      }

      entry.totalVisits += 1;
      if (v.status === "COMPLETED") entry.completedVisits += 1;
      else if (v.status === "PENDING") entry.pendingVisits += 1;
      else if (v.status === "CANCELLED") entry.cancelledVisits += 1;

      if (v.visitDate > entry.lastVisitDate) {
        entry.lastVisitDate = v.visitDate;
      }
      if (v.company?.name) entry.companies.add(v.company.name);
      if (v.employee?.user?.name) entry.representatives.add(v.employee.user.name);
      if (v.isJointVisit && v.jointEmployee?.user?.name) {
        entry.representatives.add(v.jointEmployee.user.name);
      }
      entry.visits.push(v);
    }

    return Array.from(map.values()).sort((a, b) => b.totalVisits - a.totalVisits);
  }, [filteredReports, groupBy]);

  const reportsPagination = usePagination(filteredReports);
  const groupedPagination = usePagination(groupedEntries);

  const toggleGroupExpand = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-5">
      {/* Header & Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {canViewAll ? "Reports & Business Intelligence" : "My Personal Visit Reports"}
            </h1>
            {/* <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wider bg-orange-100 text-[#F05023]">
              {canViewAll ? "TEAM ACCESS" : "MY REPORTS"}
            </span> */}
          </div>
          {/* <p className="text-xs text-slate-400 mt-1">
            {canViewAll
              ? "Filter field visit records across all representatives, customers, companies, and date ranges. Export to Excel, CSV, or PDF."
              : "Review and export your personal field visit records, discussion notes, and completion statuses."}
          </p> */}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="py-2 px-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs border border-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" /> Export CSV
          </button>

          <button
            onClick={handleExportExcel}
            className="py-2 px-3.5 rounded-xl bg-white hover:bg-slate-50 text-emerald-700 font-bold text-xs border border-emerald-200 transition-colors flex items-center gap-1.5 shadow-2xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Export Excel
          </button>

          <button
            onClick={handleExportPDF}
            className="py-2 px-3.5 rounded-xl bg-white hover:bg-slate-50 text-rose-700 font-bold text-xs border border-rose-200 transition-colors flex items-center gap-1.5 shadow-2xs"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" /> Export PDF
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
          <div className="text-xs font-bold text-slate-400 uppercase">Filtered Visits</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{summary.totalVisits}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Matching parameters</div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-xs">
          <div className="text-xs font-bold text-emerald-700 uppercase">Completed</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">{summary.completedVisits}</div>
          <div className="text-[11px] text-emerald-600/80 mt-0.5">Verified meetings</div>
        </div>

        <div className="bg-white rounded-2xl border border-orange-200/80 p-4 shadow-xs">
          <div className="text-xs font-bold text-[#F05023] uppercase">Pending</div>
          <div className="text-2xl font-black text-[#F05023] mt-1">{summary.pendingVisits}</div>
          <div className="text-[11px] text-[#F05023]/80 mt-0.5">Awaiting report closure</div>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200/80 p-4 shadow-xs">
          <div className="text-xs font-bold text-rose-600 uppercase">Cancelled</div>
          <div className="text-2xl font-black text-rose-600 mt-1">{summary.cancelledVisits}</div>
          <div className="text-[11px] text-rose-500/80 mt-0.5">Rescheduled or dropped</div>
        </div>
      </div>

      {/* Filter Options Panel */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
            <Filter className="w-4 h-4 text-[#F05023]" /> Filter Criteria
            {activeFiltersCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-orange-100 text-[#F05023] text-[10px] font-bold lowercase">
                {activeFiltersCount} active
              </span>
            )}
          </div>
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={handleResetFilters}
              disabled={loading}
              className="text-xs text-slate-400 hover:text-slate-600 font-medium flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Clear all
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1 text-slate-600">Employee Rep</label>
            {canViewAll ? (
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800 focus:outline-none focus:border-[#F05023]"
              >
                <option value="">All Employees</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.user.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="w-full p-2.5 rounded-xl bg-slate-100 border border-slate-200 font-semibold text-slate-700 flex items-center justify-between">
                <span>Own Visits</span>
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-orange-100 text-[#F05023]">
                  Personal Scope
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-600">Customer Client</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800 focus:outline-none focus:border-[#F05023]"
            >
              <option value="">All Customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.companyName ? `(${c.companyName})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-600">Company Assignment</label>
            <select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800 focus:outline-none focus:border-[#F05023]"
            >
              <option value="">All Companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-600">Customer Segment</label>
            <select
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent font-medium"
            >
              <option value="">All Segments</option>
              {CUSTOMER_SEGMENTS.map((seg) => (
                <option key={seg} value={seg}>
                  {seg}
                </option>
              ))}
              <option value="Others">Others</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-400">Customer Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent font-medium"
            >
              <option value="">All Types</option>
              {CUSTOMER_TYPES.map((ct) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
              <option value="Others">Others</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-400">Visit Type</label>
            <select
              value={visitType}
              onChange={(e) => setVisitType(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent font-medium"
            >
              <option value="">All Visit Types</option>
              {VISIT_TYPES.map((vt) => (
                <option key={vt.value} value={vt.value}>
                  {vt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-400">Visit Status</label>
            <select
              value={visitStatus}
              onChange={(e) => setVisitStatus(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent font-medium"
            >
              <option value="">All Statuses</option>
              {VISIT_STATUSES.map((vs) => (
                <option key={vs.value} value={vs.value}>
                  {vs.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-400">From Date</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent font-medium"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-400">To Date</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent font-medium"
            />
          </div>

          <div className="flex flex-wrap items-end gap-2.5 lg:col-span-3 sm:col-span-1 pt-1 sm:pt-0">
            <button
              type="button"
              onClick={() => fetchReports()}
              disabled={mounted && loading}
              className="h-[39px] px-6 rounded-xl bg-[#F05023] hover:bg-[#d9441b] active:scale-95 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Filter className="w-3.5 h-3.5" />
              {mounted && loading ? "Applying..." : "Apply Filter"}
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              disabled={mounted && loading}
              className="h-[39px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>

            <div className="flex items-center gap-2">
              <select
                value={groupBy}
                onChange={(e) => {
                  setGroupBy(e.target.value);
                  setExpandedGroups({});
                }}
                className={`h-[39px] px-3.5 rounded-xl font-bold text-xs transition-all cursor-pointer focus:outline-none ${
                  groupBy
                    ? "bg-[#F05023] text-white shadow-xs"
                    : "bg-orange-50 text-[#F05023] border border-orange-200 hover:bg-orange-100"
                }`}
              >
                {REPORT_GROUP_BY_OPTIONS.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    className="bg-white text-slate-800"
                  >
                    {opt.value ? `Group By: ${opt.label}` : "Group By..."}
                  </option>
                ))}
              </select>
            </div>

            {/* Solo / Joint Visit Filter Checkboxes */}
            <div className="h-[39px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3.5">
              <label className="flex items-center gap-1.5 font-bold text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={soloFilter}
                  onChange={(e) => setSoloFilter(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-[#F05023] cursor-pointer"
                />
                <span>Solo Visit</span>
              </label>
              <label className="flex items-center gap-1.5 font-bold text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={jointFilter}
                  onChange={(e) => setJointFilter(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-[#F05023] cursor-pointer"
                />
                <span>Joint Visit</span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Reports Data Table */}
      {groupBy ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
          <TablePaginationHeader
            startItem={groupedPagination.startItem}
            endItem={groupedPagination.endItem}
            totalItems={groupedPagination.totalItems}
            pageSize={groupedPagination.pageSize}
            onPageSizeChange={groupedPagination.setPageSize}
            className="bg-orange-50/40 border-b border-slate-200/80"
            leftContent={
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Layers className="w-4 h-4 text-[#F05023]" />
                <span>
                  Grouped by {REPORT_GROUP_BY_OPTIONS.find((o) => o.value === groupBy)?.label || groupBy} ({groupedEntries.length} Groups • {filteredReports.length} Visits)
                </span>
                <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">
                  • Click any row to view individual visits
                </span>
              </div>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">
                    {REPORT_GROUP_BY_OPTIONS.find((o) => o.value === groupBy)?.label || "Group"}
                  </th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Company</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Total Visits</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Status Breakdown</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Last Visit Date</th>
                  <th className="px-5 py-3.5">Representatives</th>
                  <th className="px-5 py-3.5 text-right whitespace-nowrap">Visits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {groupedPagination.paginatedItems.map((group) => {
                  const isExpanded = !!expandedGroups[group.key];
                  return (
                    <React.Fragment key={group.key}>
                      <tr
                        onClick={() => toggleGroupExpand(group.key)}
                        className="hover:bg-orange-50/30 transition-colors cursor-pointer"
                      >
                        <td className="px-5 py-3.5 font-bold text-slate-900">
                          <div>{group.title}</div>
                          {group.subtitle && (
                            <div className="text-slate-400 text-[11px] font-normal">
                              {group.subtitle}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex flex-wrap gap-1">
                            {Array.from(group.companies).map((comp) => (
                              <span
                                key={comp}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                  comp.toLowerCase().includes("zeetork")
                                    ? "bg-orange-50 text-[#F05023]"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {comp}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-full text-xs font-black bg-orange-100 text-[#F05023]">
                            {group.totalVisits} {group.totalVisits === 1 ? "Visit" : "Visits"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="font-bold text-emerald-600">
                              {group.completedVisits} Done
                            </span>
                            {group.pendingVisits > 0 && (
                              <span className="font-bold text-[#F05023]">
                                • {group.pendingVisits} Pending
                              </span>
                            )}
                            {group.cancelledVisits > 0 && (
                              <span className="font-bold text-rose-500">
                                • {group.cancelledVisits} Cancelled
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap font-bold text-slate-800">
                          {group.lastVisitDate.split("T")[0]}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="text-xs text-slate-700 font-semibold">
                            {Array.from(group.representatives).join(", ")}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F05023]">
                            {isExpanded ? (
                              <>
                                Hide <ChevronDown className="w-3.5 h-3.5" />
                              </>
                            ) : (
                              <>
                                View ({group.totalVisits}) <ChevronRight className="w-3.5 h-3.5" />
                              </>
                            )}
                          </span>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={7} className="bg-slate-50/80 px-5 py-3 border-t border-slate-200/70">
                            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                              <table className="w-full text-left text-xs text-slate-600">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-400">
                                  <tr>
                                    <th className="px-4 py-2.5">Visit Date</th>
                                    <th className="px-4 py-2.5">Customer</th>
                                    <th className="px-4 py-2.5">Company</th>
                                    <th className="px-4 py-2.5">Representative</th>
                                    <th className="px-4 py-2.5">Visit Type</th>
                                    <th className="px-4 py-2.5">Discussion Report</th>
                                    <th className="px-4 py-2.5">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {group.visits.map((v) => (
                                    <tr key={v.id} className="hover:bg-slate-50/70">
                                      <td className="px-4 py-2.5 font-bold text-slate-900 whitespace-nowrap">
                                        {v.visitDate.split("T")[0]}
                                      </td>
                                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                                        {v.customer.name}
                                      </td>
                                      <td className="px-4 py-2.5 font-semibold whitespace-nowrap">
                                        {v.company.name}
                                      </td>
                                      <td className="px-4 py-2.5 whitespace-nowrap">
                                        <div className="font-semibold text-slate-800">{v.employee.user.name}</div>
                                        {v.isJointVisit && v.jointEmployee?.user?.name && (
                                          <div className="text-[11px] font-semibold text-[#F05023]">
                                            {v.jointEmployee.user.name}
                                          </div>
                                        )}
                                      </td>
                                      <td className="px-4 py-2.5 font-semibold text-purple-600 whitespace-nowrap">
                                        {v.visitType.replace("_", " ")}
                                      </td>
                                      <td className="px-4 py-2.5 max-w-[300px]">
                                        {v.visitReport ? (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setSelectedReportNote(v);
                                            }}
                                            className="text-left group cursor-pointer"
                                          >
                                            <div className="text-xs text-slate-800 group-hover:text-[#F05023] line-clamp-2">
                                              {v.visitReport}
                                            </div>
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#F05023] mt-0.5 group-hover:underline">
                                              <Eye className="w-3 h-3" /> View full notes
                                            </span>
                                          </button>
                                        ) : (
                                          <span className="text-slate-400 italic">-</span>
                                        )}
                                      </td>
                                      <td className="px-4 py-2.5 whitespace-nowrap">
                                        <Badge variant={v.status === "COMPLETED" ? "success" : "warning"}>
                                          {v.status}
                                        </Badge>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {groupedEntries.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                      No visit data matching the selected report filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <TablePaginationFooter
            currentPage={groupedPagination.currentPage}
            totalPages={groupedPagination.totalPages}
            totalItems={groupedPagination.totalItems}
            onPageChange={groupedPagination.setCurrentPage}
          />
        </div>
      ) : (
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        <TablePaginationHeader
          startItem={reportsPagination.startItem}
          endItem={reportsPagination.endItem}
          totalItems={reportsPagination.totalItems}
          pageSize={reportsPagination.pageSize}
          onPageSizeChange={reportsPagination.setPageSize}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              <tr>
                <th className="px-5 py-3.5 whitespace-nowrap">Visit Date</th>
                <th className="px-5 py-3.5">Customer & Account</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Company</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Representative</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Visit Type</th>
                <th className="px-5 py-3.5">Discussion Report</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {reportsPagination.paginatedItems.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    {v.visitDate.split("T")[0]}
                  </td>
                  <td className="px-4 py-3.5 font-bold">
                    <div>{v.customer.name}</div>
                    <div className="text-slate-500 text-xs font-normal">{v.customer.companyName || "Individual"}</div>
                  </td>
                  <td className="px-4 py-3.5 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                    {v.company.name}
                  </td>
                  <td className="px-4 py-3.5 font-medium whitespace-nowrap">
                    <div className="font-semibold text-slate-800">{v.employee.user.name}</div>
                    {v.isJointVisit && v.jointEmployee?.user?.name && (
                      <div className="text-xs font-semibold text-[#F05023] mt-0.5">
                        {v.jointEmployee.user.name}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-purple-600 dark:text-purple-400 whitespace-nowrap">
                    {v.visitType.replace("_", " ")}
                  </td>
                  <td className="px-4 py-3.5 min-w-[200px] max-w-[320px] whitespace-normal">
                    {v.visitReport ? (
                      <button
                        type="button"
                        onClick={() => setSelectedReportNote(v)}
                        className="text-left group cursor-pointer w-full"
                      >
                        <div className="text-xs text-slate-800 dark:text-slate-200 group-hover:text-[#F05023] font-medium leading-relaxed line-clamp-3 break-words transition-colors">
                          {v.visitReport}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#F05023] mt-1 group-hover:underline">
                          <Eye className="w-3 h-3" /> View full notes
                        </span>
                      </button>
                    ) : (
                      <span className="text-slate-400 italic text-xs">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Badge variant={v.status === "COMPLETED" ? "success" : "warning"}>
                      {v.status}
                    </Badge>
                  </td>
                </tr>
              ))}

              {filteredReports.length === 0 && loading && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    <div className="flex items-center justify-center gap-2">
                      <Clock className="w-4 h-4 animate-spin text-blue-500" />
                      <span>Loading report data...</span>
                    </div>
                  </td>
                </tr>
              )}

              {filteredReports.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                    No visit data matching the selected report filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationFooter
          currentPage={reportsPagination.currentPage}
          totalPages={reportsPagination.totalPages}
          totalItems={reportsPagination.totalItems}
          onPageChange={reportsPagination.setCurrentPage}
        />
      </div>
      )}

      {/* Report Notes Modal */}
      <Dialog
        isOpen={!!selectedReportNote}
        onClose={() => setSelectedReportNote(null)}
        title="Visit Report & Discussion Notes"
        description={
          selectedReportNote
            ? `Conducted on ${selectedReportNote.visitDate.split("T")[0]} with ${selectedReportNote.customer.name}`
            : ""
        }
        maxWidth="lg"
      >
        {selectedReportNote && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Customer</span>
                <div className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                  {selectedReportNote.customer.name}
                </div>
                {selectedReportNote.customer.companyName && (
                  <div className="text-slate-500 font-medium">{selectedReportNote.customer.companyName}</div>
                )}
                <div className="text-slate-500 mt-1">
                  📞 {selectedReportNote.customer.phone} {selectedReportNote.customer.email && `• ✉️ ${selectedReportNote.customer.email}`}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Representative & Company</span>
                <div className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                  {selectedReportNote.employee?.user?.name || "Representative"}
                </div>
                {selectedReportNote.isJointVisit && selectedReportNote.jointEmployee?.user?.name && (
                  <div className="font-bold text-xs text-[#F05023]">
                    {selectedReportNote.jointEmployee.user.name} (Joint Visit)
                  </div>
                )}
                <div className="text-blue-600 dark:text-blue-400 font-medium">
                  {selectedReportNote.company?.name}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <Badge variant={selectedReportNote.status === "COMPLETED" ? "success" : "warning"}>
                    {selectedReportNote.status}
                  </Badge>
                  <span className="text-purple-600 dark:text-purple-400 font-semibold">
                    {selectedReportNote.visitType.replace("_", " ")}
                  </span>
                </div>
              </div>
            </div>

            {/* Discussion Notes Section */}
            <div className="p-4 rounded-2xl bg-orange-50/50 dark:bg-orange-950/20 border border-orange-200/60 dark:border-orange-800/40">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-orange-200 text-sm mb-2">
                <FileText className="w-4 h-4 text-[#F05023]" />
                Visit Notes & Discussion Report
              </div>
              {selectedReportNote.visitReport ? (
                <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed text-xs sm:text-sm bg-white/90 dark:bg-slate-900/70 p-3.5 rounded-xl border border-orange-100 dark:border-orange-900/60 font-sans">
                  {selectedReportNote.visitReport}
                </p>
              ) : (
                <div className="text-slate-400 italic py-2">No discussion notes were recorded for this visit.</div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-[10px] font-bold uppercase text-slate-400">Location</span>
                <div className="font-semibold text-slate-800 dark:text-slate-200 mt-1 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                  <span>{selectedReportNote.location || "N/A"}</span>
                </div>
              </div>

              {selectedReportNote.nextFollowupDate && (
                <div className="p-3 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40">
                  <span className="text-[10px] font-bold uppercase text-purple-600 dark:text-purple-400">Scheduled Follow-up</span>
                  <div className="font-bold text-slate-800 dark:text-slate-200 mt-1">
                    📅 {selectedReportNote.nextFollowupDate.split("T")[0]}
                  </div>
                </div>
              )}
            </div>

            {/* Attached Photo / PDF Document from Zoho WorkDrive */}
            {selectedReportNote.attachment && (
              <div className="p-3.5 rounded-2xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200/70 dark:border-orange-800/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 text-[#F05023] border border-orange-200/60 shadow-2xs">
                    <Paperclip className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                      Attached Visit Document / Photo
                    </div>
                    <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                      <span className="text-emerald-600 font-semibold">✓ Zoho WorkDrive</span> • Stored in cloud
                    </div>
                  </div>
                </div>
                <a
                  href={selectedReportNote.attachment}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-2xs shrink-0 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> View File
                </a>
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedReportNote(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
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
