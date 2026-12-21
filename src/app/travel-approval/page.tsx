"use client";
import { API_BASE } from "@/lib/api";

import React, { useEffect, useState } from "react";
import {
  Plane,
  Plus,
  Edit,
  Trash2,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Send,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import {
  usePagination,
  TablePaginationHeader,
  TablePaginationFooter,
} from "@/components/ui/pagination";
import {
  COMPANIES as DEFAULT_COMPANIES,
  TRAVEL_PURPOSES,
  TRANSPORT_MODES,
} from "@/lib/dropdownOptions";

interface TravelRequestItem {
  id: string;
  companyId: string;
  fromDate: string;
  toDate: string;
  purpose: string;
  location: string;
  transportMode: string;
  customerName: string;
  jobRefNumber: string | null;
  advanceRequired: boolean;
  advanceAmount: number | null;
  visitDetails: string | null;
  status: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
  submittedAt: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  rejectedAt: string | null;
  createdById: string;
  company: { id: string; name: string; code: string };
  employee: { id: string; department: string | null; designation: string | null };
  createdBy: { id: string; name: string; email: string };
  approver?: { id: string; name: string; email: string } | null;
  rejectedBy?: { id: string; name: string; email: string } | null;
}

interface TravelCapabilities {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  currentUserId: string;
  employeeName: string;
  department: string;
}

export default function TravelApprovalPage() {
  const [requests, setRequests] = useState<TravelRequestItem[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    draft: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [capabilities, setCapabilities] = useState<TravelCapabilities | null>(null);
  const [companies, setCompanies] = useState<{ id: string; name: string; code: string }[]>(
    DEFAULT_COMPANIES
  );
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const requestsPagination = usePagination(requests);

  // Create / Edit Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TravelRequestItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // View Modal
  const [viewingItem, setViewingItem] = useState<TravelRequestItem | null>(null);

  // Reject Modal
  const [rejectingItem, setRejectingItem] = useState<TravelRequestItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const todayStr = new Date().toISOString().split("T")[0];
  const initialForm = {
    companyId: "",
    fromDate: todayStr,
    toDate: todayStr,
    purpose: TRAVEL_PURPOSES[0] || "Sales Visit",
    location: "",
    transportMode: TRANSPORT_MODES[0] || "Bike",
    customerName: "",
    jobRefNumber: "",
    advanceRequired: false,
    advanceAmount: "",
    visitDetails: "",
  };
  const [formData, setFormData] = useState(initialForm);

  const loadData = async () => {
    try {
      setLoading(true);
      const [reqRes, compRes] = await Promise.allSettled([
        fetch(`${API_BASE}/api/travel-approvals?status=${statusFilter}`).then((r) => r.json()),
        fetch(`${API_BASE}/api/companies`).then((r) => r.json()),
      ]);

      if (reqRes.status === "fulfilled" && reqRes.value.success) {
        setRequests(reqRes.value.data.requests || []);
        setCapabilities(reqRes.value.data.capabilities || null);
        if (reqRes.value.data.counts) {
          setCounts(reqRes.value.data.counts);
        }
      }

      if (compRes.status === "fulfilled" && compRes.value.success && compRes.value.data?.length > 0) {
        setCompanies(compRes.value.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const openCreateModal = () => {
    setEditingItem(null);
    setErrorMsg("");
    setFormData({
      ...initialForm,
      companyId: companies[0]?.id || "",
    });
    setIsFormOpen(true);
  };

  const openEditModal = (item: TravelRequestItem) => {
    setEditingItem(item);
    setErrorMsg("");
    setFormData({
      companyId: item.companyId,
      fromDate: item.fromDate.split("T")[0],
      toDate: item.toDate.split("T")[0],
      purpose: item.purpose,
      location: item.location,
      transportMode: item.transportMode,
      customerName: item.customerName,
      jobRefNumber: item.jobRefNumber || "",
      advanceRequired: item.advanceRequired,
      advanceAmount: item.advanceAmount ? String(item.advanceAmount) : "",
      visitDetails: item.visitDetails || "",
    });
    setIsFormOpen(true);
  };

  const handleSaveForm = async (action: "DRAFT" | "SUBMIT") => {
    setErrorMsg("");
    if (!formData.companyId || !formData.fromDate || !formData.toDate || !formData.location.trim() || !formData.customerName.trim()) {
      setErrorMsg("Please fill all required fields.");
      return;
    }
    if (formData.advanceRequired && (!formData.advanceAmount || Number(formData.advanceAmount) <= 0)) {
      setErrorMsg("Please enter a valid Advance Amount Required.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingItem
        ? `${API_BASE}/api/travel-approvals/${editingItem.id}`
        : `${API_BASE}/api/travel-approvals`;
      const method = editingItem ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          advanceAmount: formData.advanceRequired ? Number(formData.advanceAmount) : 0,
          action,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setIsFormOpen(false);
        setSuccessMsg(
          action === "SUBMIT"
            ? "Travel request submitted for approval & email notification sent!"
            : "Travel request saved as draft."
        );
        setTimeout(() => setSuccessMsg(""), 5000);
        await loadData();
      } else {
        setErrorMsg(json.message || "Failed to save travel request");
      }
    } catch (e) {
      console.error(e);
      setErrorMsg("Network error while saving travel request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this travel request?")) return;
    try {
      const res = await fetch(`${API_BASE}/api/travel-approvals/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg("Travel request deleted.");
        setTimeout(() => setSuccessMsg(""), 4000);
        await loadData();
      } else {
        alert(json.message || "Failed to delete");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleApprove = async (item: TravelRequestItem) => {
    if (!confirm(`Approve travel request for ${item.createdBy.name} (${item.customerName})?`)) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/travel-approvals/${item.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "APPROVE" }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg("Travel request approved & emails sent to Sales Person, Finance Team, and MD/Manager!");
        setTimeout(() => setSuccessMsg(""), 5000);
        await loadData();
      } else {
        alert(json.message || "Approval failed");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingItem || !rejectionReason.trim()) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/travel-approvals/${rejectingItem.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REJECT",
          rejectionReason: rejectionReason.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setRejectingItem(null);
        setRejectionReason("");
        setSuccessMsg("Travel request rejected & rejection reason emailed to Sales Person and MD/Manager.");
        setTimeout(() => setSuccessMsg(""), 5000);
        await loadData();
      } else {
        alert(json.message || "Rejection failed");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: TravelRequestItem["status"]) => {
    switch (status) {
      case "APPROVED":
        return <Badge variant="success">Approved</Badge>;
      case "REJECTED":
        return <Badge variant="destructive">Rejected</Badge>;
      case "PENDING_APPROVAL":
        return <Badge variant="warning">Pending Approval</Badge>;
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
            Draft
          </span>
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Plane className="w-6 h-6 text-[#F05023]" />
              Travel Approval
            </h1>
          </div>
          {/* <p className="text-xs text-slate-400 mt-1">
            Submit travel requests for MD / Manager approval with automated email notifications to Finance & Management.
          </p> */}
        </div>

        {capabilities?.canCreate && (
          <button
            onClick={openCreateModal}
            className="w-full sm:w-auto min-h-[42px] py-2 px-5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Travel Request</span>
          </button>
        )}
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Status Filter Pills with Counts */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-xs flex flex-wrap gap-2">
        {[
          { id: "ALL", label: "All Requests", count: counts.total },
          { id: "DRAFT", label: "Drafts", count: counts.draft },
          { id: "PENDING_APPROVAL", label: "Pending Approval", count: counts.pending },
          { id: "APPROVED", label: "Approved", count: counts.approved },
          { id: "REJECTED", label: "Rejected", count: counts.rejected },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${statusFilter === tab.id
                ? "bg-[#F05023] text-white shadow-xs"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
              }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {/* Travel Requests Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        <TablePaginationHeader
          startItem={requestsPagination.startItem}
          endItem={requestsPagination.endItem}
          totalItems={requestsPagination.totalItems}
          pageSize={requestsPagination.pageSize}
          onPageSizeChange={requestsPagination.setPageSize}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Employee & Dept</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Company</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Travel Dates</th>
                <th className="px-5 py-3.5">Customer & Location</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Purpose & Mode</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Advance</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-5 py-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                    Loading travel requests...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                    No travel requests found.
                  </td>
                </tr>
              ) : (
                requestsPagination.paginatedItems.map((item) => {
                  const isOwner = item.createdById === capabilities?.currentUserId;
                  const canAct =
                    capabilities?.canApprove &&
                    item.status === "PENDING_APPROVAL" &&
                    !isOwner; // Self-approval strictly not allowed

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900">{item.createdBy.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {item.employee?.department || "Sales"}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`font-bold ${item.company.name.toLowerCase().includes("zeetork")
                              ? "text-[#F05023]"
                              : "text-slate-700"
                            }`}
                        >
                          {item.company.name}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap font-bold text-slate-800">
                        <div>{item.fromDate.split("T")[0]}</div>
                        <div className="text-[11px] text-slate-400 font-normal">
                          to {item.toDate.split("T")[0]}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900">{item.customerName}</div>
                        <div className="text-[11px] text-slate-500">{item.location}</div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{item.purpose}</div>
                        <div className="text-[11px] text-slate-400">{item.transportMode}</div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {item.advanceRequired ? (
                          <span className="font-bold text-[#F05023]">
                            ₹ {Number(item.advanceAmount || 0).toLocaleString("en-IN")}
                          </span>
                        ) : (
                          <span className="text-slate-400">No</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {getStatusBadge(item.status)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                        <button
                          onClick={() => setViewingItem(item)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {item.status === "DRAFT" && isOwner && capabilities?.canEdit && (
                          <button
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-lg hover:bg-orange-50 text-slate-500 hover:text-[#F05023] transition-colors cursor-pointer"
                            title="Edit Draft"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        )}

                        {item.status === "DRAFT" && isOwner && capabilities?.canDelete && (
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Delete Draft"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}

                        {canAct && (
                          <>
                            <button
                              onClick={() => handleApprove(item)}
                              disabled={actionLoading}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] transition-colors cursor-pointer"
                              title="Approve"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => {
                                setRejectingItem(item);
                                setRejectionReason("");
                              }}
                              disabled={actionLoading}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] transition-colors cursor-pointer"
                              title="Reject"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationFooter
          currentPage={requestsPagination.currentPage}
          totalPages={requestsPagination.totalPages}
          totalItems={requestsPagination.totalItems}
          onPageChange={requestsPagination.setCurrentPage}
        />
      </div>

      {/* Create / Edit Travel Request Modal */}
      <Dialog
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? "Edit Travel Request (Draft)" : "New Travel Request"}
        // description=""
        maxWidth="2xl"
      >
        <div className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Auto-filled Employee Info */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                Employee Name
              </label>
              <div className="font-bold text-slate-900">
                {capabilities?.employeeName || "Current User"}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                Department
              </label>
              <div className="font-bold text-slate-800">
                {capabilities?.department || "Sales"}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                Company *
              </label>
              <select
                required
                value={formData.companyId}
                onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
                className="w-full p-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800 focus:outline-none focus:border-[#F05023]"
              >
                <option value="">Select Company...</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Travel Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Travel From Date *</label>
              <input
                type="date"
                required
                value={formData.fromDate}
                onChange={(e) => setFormData({ ...formData, fromDate: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#F05023]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Travel To Date *</label>
              <input
                type="date"
                required
                value={formData.toDate}
                onChange={(e) => setFormData({ ...formData, toDate: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#F05023]"
              />
            </div>
          </div>

          {/* Purpose & Mode of Transport */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Travel Purpose *</label>
              <select
                required
                value={formData.purpose}
                onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-none focus:border-[#F05023]"
              >
                {TRAVEL_PURPOSES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Mode of Transport *</label>
              <select
                required
                value={formData.transportMode}
                onChange={(e) => setFormData({ ...formData, transportMode: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-none focus:border-[#F05023]"
              >
                {TRANSPORT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Location & Customer Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Customer Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Sanghavi Engineering Pvt Ltd"
                value={formData.customerName}
                onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#F05023]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Location *</label>
              <input
                type="text"
                required
                placeholder="e.g. Chennai / Hyderabad"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#F05023]"
              />
            </div>
          </div>

          {/* Job Ref & Advance Required */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Job Reference Number (If Applicable)
              </label>
              <input
                type="text"
                placeholder="Optional job / PO reference"
                value={formData.jobRefNumber}
                onChange={(e) => setFormData({ ...formData, jobRefNumber: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#F05023]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Advance Required *</label>
              <div className="flex items-center gap-6 p-2.5 rounded-xl ">
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="radio"
                    name="advanceRequired"
                    checked={formData.advanceRequired === true}
                    onChange={() => setFormData({ ...formData, advanceRequired: true })}
                    className="accent-[#F05023]"
                  />
                  <span>Yes</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="radio"
                    name="advanceRequired"
                    checked={formData.advanceRequired === false}
                    onChange={() => setFormData({ ...formData, advanceRequired: false, advanceAmount: "" })}
                    className="accent-[#F05023]"
                  />
                  <span>No</span>
                </label>
              </div>
            </div>
          </div>

          {formData.advanceRequired && (
            <div>
              <label className="block font-bold text-[#F05023] mb-1">
                Advance Amount Required (₹) *
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                placeholder="e.g. 5000"
                value={formData.advanceAmount}
                onChange={(e) => setFormData({ ...formData, advanceAmount: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-orange-300 bg-orange-50/30 font-bold text-slate-900 focus:outline-none focus:border-[#F05023]"
              />
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">Details of Visit</label>
            <textarea
              rows={3}
              placeholder="Purpose of travel, meeting agenda, expected outcomes..."
              value={formData.visitDetails}
              onChange={(e) => setFormData({ ...formData, visitDetails: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#F05023]"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSaveForm("DRAFT")}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              Save as Draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSaveForm("SUBMIT")}
              className="px-5 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? "Submitting..." : "Submit for Approval"}
            </button>
          </div>
        </div>
      </Dialog>

      {/* View Travel Request Details Modal */}
      <Dialog
        isOpen={!!viewingItem}
        onClose={() => setViewingItem(null)}
        title="Travel Request Details"
        maxWidth="lg"
      >
        {viewingItem && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div>
                <div className="font-bold text-sm text-slate-900">{viewingItem.createdBy.name}</div>
                <div className="text-slate-500">
                  {viewingItem.employee?.department || "Sales"} • {viewingItem.company.name}
                </div>
              </div>
              {getStatusBadge(viewingItem.status)}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-white border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-400">Travel Dates</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {viewingItem.fromDate.split("T")[0]} to {viewingItem.toDate.split("T")[0]}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-400">Customer Name</div>
                <div className="font-bold text-slate-900 mt-0.5">{viewingItem.customerName}</div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-400">Purpose & Transport</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {viewingItem.purpose} ({viewingItem.transportMode})
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-400">Location</div>
                <div className="font-bold text-slate-900 mt-0.5">{viewingItem.location}</div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-400">Job Ref Number</div>
                <div className="font-bold text-slate-900 mt-0.5">{viewingItem.jobRefNumber || "N/A"}</div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-400">Advance Required</div>
                <div className="font-bold text-[#F05023] mt-0.5">
                  {viewingItem.advanceRequired
                    ? `Yes - ₹ ${Number(viewingItem.advanceAmount || 0).toLocaleString("en-IN")}`
                    : "No"}
                </div>
              </div>
            </div>

            {viewingItem.visitDetails && (
              <div className="p-3.5 rounded-2xl bg-orange-50/50 border border-orange-200/70">
                <div className="font-bold text-slate-800 mb-1">Details of Visit</div>
                <p className="text-slate-700 whitespace-pre-wrap">{viewingItem.visitDetails}</p>
              </div>
            )}

            {viewingItem.status === "APPROVED" && viewingItem.approver && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                Approved by {viewingItem.approver.name} on{" "}
                {viewingItem.approvedAt?.split("T")[0]}
              </div>
            )}

            {viewingItem.status === "REJECTED" && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
                <div className="font-bold">
                  Rejected by {viewingItem.rejectedBy?.name || "Approver"} on{" "}
                  {viewingItem.rejectedAt?.split("T")[0]}
                </div>
                <div>
                  <span className="font-bold">Reason:</span> {viewingItem.rejectionReason}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-slate-200">
              <button
                onClick={() => setViewingItem(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Reject Reason Modal */}
      <Dialog
        isOpen={!!rejectingItem}
        onClose={() => setRejectingItem(null)}
        title="Reject Travel Request"
        description={
          rejectingItem
            ? `Provide a rejection reason for ${rejectingItem.createdBy.name}'s travel request.`
            : ""
        }
        maxWidth="md"
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Rejection Reason *</label>
            <textarea
              rows={3}
              required
              placeholder="Enter reason for rejecting this travel request (this will be emailed to the Sales Person and MD/Manager)..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-rose-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setRejectingItem(null)}
              className="px-4 py-2 rounded-xl bg-slate-100 font-bold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading || !rejectionReason.trim()}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {actionLoading ? "Rejecting..." : "Confirm Rejection"}
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

