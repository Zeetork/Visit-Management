"use client";

import React, { useEffect, useState, useMemo } from "react";
import { API_BASE } from "@/lib/api";
import {
  Package,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  FileSpreadsheet,
  Building2,
  User,
  ArrowRight,
  ShieldCheck,
  Eye,
  ChevronRight,
  Tag,
  DollarSign,
  TrendingUp,
  RefreshCw,
  Edit2,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import {
  usePagination,
  TablePaginationHeader,
  TablePaginationFooter,
} from "@/components/ui/pagination";
import { SAMPLE_TYPES } from "@/lib/dropdownOptions";

interface SampleItem {
  id: string;
  customerId: string | null;
  customerName: string;
  customerCategory: string | null;
  customerPotential: string | null;
  itemName: string;
  itemDescription: string | null;
  itemQty: number;
  productValue: number;
  sampleType: "FREE_SAMPLE" | "RETURN_SAMPLE" | "INVOICE_SAMPLE";
  status: "PENDING_APPROVER" | "PENDING_ADMIN" | "APPROVED" | "REJECTED";
  createdById: string;
  createdBy: {
    id: string;
    name: string;
    email: string;
    role: string;
    roleId?: string;
  };
  approverId: string | null;
  approver: {
    id: string;
    name: string;
    email: string;
  } | null;
  approvedAt: string | null;
  adminId: string | null;
  admin: {
    id: string;
    name: string;
    email: string;
  } | null;
  adminApprovedAt: string | null;
  rejectedById: string | null;
  rejectedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
  rejectionReason: string | null;
  rejectedAt: string | null;
  companyId: string | null;
  company: {
    id: string;
    name: string;
    code: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

interface WorkflowCapabilities {
  canCreate: boolean;
  canApprove?: boolean;
  canApproveApproverStage: boolean;
  canApproveAdminStage: boolean;
  isSystemAdmin: boolean;
  currentUserId: string;
}

export default function SampleProductsPage() {
  const [samples, setSamples] = useState<SampleItem[]>([]);
  const samplesPagination = usePagination(samples);
  const [capabilities, setCapabilities] = useState<WorkflowCapabilities | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");

  // Companies & Customers for Creation
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([]);
  const [existingCustomers, setExistingCustomers] = useState<any[]>([]);

  // Create Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [formData, setFormData] = useState({
    customerName: "",
    customerId: "",
    customerCategory: "OEM",
    customerPotential: "High Potential",
    itemName: "",
    itemDescription: "",
    itemQty: 1,
    productValue: 0,
    sampleType: "FREE_SAMPLE" as "FREE_SAMPLE" | "RETURN_SAMPLE" | "INVOICE_SAMPLE",
    companyId: "",
  });

  // Action (Reject / Approve) Modal State
  const [actionModal, setActionModal] = useState<{
    isOpen: boolean;
    sample: SampleItem | null;
    action: "APPROVE" | "REJECT";
  }>({
    isOpen: false,
    sample: null,
    action: "APPROVE",
  });
  const [rejectionReason, setRejectionReason] = useState("");
  const [processingAction, setProcessingAction] = useState(false);

  // View Details Modal State
  const [viewingSample, setViewingSample] = useState<SampleItem | null>(null);

  // Change Sample Type Modal State (No admin approval needed as requested)
  const [typeModal, setTypeModal] = useState<{
    isOpen: boolean;
    sample: SampleItem | null;
    newType: "FREE_SAMPLE" | "RETURN_SAMPLE" | "INVOICE_SAMPLE";
  }>({
    isOpen: false,
    sample: null,
    newType: "FREE_SAMPLE",
  });
  const [updatingType, setUpdatingType] = useState(false);

  // Edit Modal State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingSample, setEditingSample] = useState<SampleItem | null>(null);
  const [editFormData, setEditFormData] = useState({
    customerName: "",
    customerId: "",
    customerCategory: "OEM",
    customerPotential: "High Potential",
    itemName: "",
    itemDescription: "",
    itemQty: 1,
    productValue: 0,
    sampleType: "FREE_SAMPLE" as "FREE_SAMPLE" | "RETURN_SAMPLE" | "INVOICE_SAMPLE",
    companyId: "",
    resubmit: false,
  });
  const [updatingSample, setUpdatingSample] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadSamples = async () => {
    try {
      setLoading(true);
      const query = new URLSearchParams({
        search,
        status: statusFilter,
        sampleType: typeFilter,
      });

      const res = await fetch(`${API_BASE}/api/samples?${query.toString()}`);
      const json = await res.json();
      if (json.success) {
        setSamples(json.data.samples || []);
        setCapabilities(json.data.capabilities || null);
      }
    } catch (e) {
      console.error("Load samples error:", e);
    } finally {
      setLoading(false);
    }
  };

  const loadDependencies = async () => {
    try {
      const [compRes, custRes] = await Promise.all([
        fetch(`${API_BASE}/api/companies`),
        fetch(`${API_BASE}/api/customers`),
      ]);
      const compJson = await compRes.json();
      const custJson = await custRes.json();

      if (compJson.success) setCompanies(compJson.data || []);
      if (custJson.success) setExistingCustomers(custJson.data || []);
    } catch (e) {
      console.error("Load dependencies error:", e);
    }
  };

  useEffect(() => {
    loadSamples();
  }, [search, statusFilter, typeFilter]);

  useEffect(() => {
    loadDependencies();
  }, []);

  // Stats computation
  const stats = useMemo(() => {
    const total = samples.length;
    const pending = samples.filter((s) => s.status === "PENDING_APPROVER" || s.status === "PENDING_ADMIN").length;
    const approved = samples.filter((s) => s.status === "APPROVED").length;
    const rejected = samples.filter((s) => s.status === "REJECTED").length;
    return { total, pending, approved, rejected };
  }, [samples]);

  const openCreateModal = () => {
    setFormData({
      customerName: "",
      customerId: "",
      customerCategory: "OEM",
      customerPotential: "High Potential",
      itemName: "",
      itemDescription: "",
      itemQty: 1,
      productValue: 0,
      sampleType: "FREE_SAMPLE",
      companyId: companies[0]?.id || "",
    });
    setErrorMsg("");
    setIsCreateOpen(true);
  };

  const handleSelectExistingCustomer = (custId: string) => {
    const found = existingCustomers.find((c) => c.id === custId);
    if (found) {
      setFormData((prev) => ({
        ...prev,
        customerId: found.id,
        customerName: found.name,
        customerCategory: found.industry || prev.customerCategory,
      }));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");

    try {
      const res = await fetch(`${API_BASE}/api/samples`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const json = await res.json();
      if (json.success) {
        setIsCreateOpen(false);
        setSuccessMsg("Sample request created and submitted for manager approval!");
        setTimeout(() => setSuccessMsg(""), 5000);
        await loadSamples();
      } else {
        setErrorMsg(json.message || "Failed to submit sample request");
      }
    } catch (e) {
      console.error(e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const openActionModal = (sample: SampleItem, action: "APPROVE" | "REJECT") => {
    setActionModal({ isOpen: true, sample, action });
    setRejectionReason("");
    setErrorMsg("");
  };

  const handleProcessAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal.sample) return;

    setProcessingAction(true);
    setErrorMsg("");

    try {
      const res = await fetch(`${API_BASE}/api/samples/${actionModal.sample.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: actionModal.action,
          rejectionReason: actionModal.action === "REJECT" ? rejectionReason : undefined,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setActionModal({ isOpen: false, sample: null, action: "APPROVE" });
        setSuccessMsg(json.message || "Action processed successfully");
        setTimeout(() => setSuccessMsg(""), 4000);
        await loadSamples();
      } else {
        setErrorMsg(json.message || "Failed to process approval action");
      }
    } catch (e) {
      console.error(e);
      setErrorMsg("Network error occurred");
    } finally {
      setProcessingAction(false);
    }
  };

  const openTypeModal = (sample: SampleItem) => {
    setTypeModal({
      isOpen: true,
      sample,
      newType: sample.sampleType,
    });
    setErrorMsg("");
  };

  const handleUpdateSampleType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typeModal.sample) return;

    setUpdatingType(true);
    setErrorMsg("");

    try {
      const res = await fetch(`${API_BASE}/api/samples/${typeModal.sample.id}/sample-type`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sampleType: typeModal.newType }),
      });

      const json = await res.json();
      if (json.success) {
        setTypeModal({ isOpen: false, sample: null, newType: "FREE_SAMPLE" });
        setSuccessMsg(json.message || "Sample type updated successfully");
        setTimeout(() => setSuccessMsg(""), 4000);
        await loadSamples();
      } else {
        setErrorMsg(json.message || "Failed to update sample type");
      }
    } catch (e) {
      console.error(e);
      setErrorMsg("Network error occurred");
    } finally {
      setUpdatingType(false);
    }
  };

  const openEditModal = (sample: SampleItem) => {
    setEditingSample(sample);
    setEditFormData({
      customerName: sample.customerName,
      customerId: sample.customerId || "",
      customerCategory: sample.customerCategory || "OEM",
      customerPotential: sample.customerPotential || "High Potential",
      itemName: sample.itemName,
      itemDescription: sample.itemDescription || "",
      itemQty: sample.itemQty,
      productValue: sample.productValue,
      sampleType: sample.sampleType,
      companyId: sample.companyId || (companies[0]?.id || ""),
      resubmit: false,
    });
    setErrorMsg("");
    setIsEditOpen(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSample) return;
    setUpdatingSample(true);
    setErrorMsg("");

    try {
      const res = await fetch(`${API_BASE}/api/samples/${editingSample.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editFormData),
      });

      const json = await res.json();
      if (json.success) {
        setIsEditOpen(false);
        setEditingSample(null);
        setSuccessMsg(
          editFormData.resubmit && editingSample.status === "REJECTED"
            ? "Sample request updated and resubmitted for manager review!"
            : "Sample request updated successfully!"
        );
        setTimeout(() => setSuccessMsg(""), 4000);
        await loadSamples();
      } else {
        setErrorMsg(json.message || "Failed to update sample request");
      }
    } catch (e) {
      console.error(e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setUpdatingSample(false);
    }
  };

  const handleDelete = async (sample: SampleItem) => {
    if (
      !confirm(
        `Are you sure you want to delete the sample request for "${sample.itemName}" (${sample.customerName})? This action cannot be undone.`
      )
    ) {
      return;
    }

    setDeletingId(sample.id);
    try {
      const res = await fetch(`${API_BASE}/api/samples/${sample.id}`, {
        method: "DELETE",
      });

      const json = await res.json();
      if (json.success) {
        setSuccessMsg("Sample request deleted successfully");
        setTimeout(() => setSuccessMsg(""), 4000);
        await loadSamples();
      } else {
        alert(json.message || "Failed to delete sample request");
      }
    } catch (e) {
      console.error(e);
      alert("Network error while deleting sample request");
    } finally {
      setDeletingId(null);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  const getSampleTypeBadge = (type: string) => {
    switch (type) {
      case "FREE_SAMPLE":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
            Free Sample
          </span>
        );
      case "RETURN_SAMPLE":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
            Return Sample
          </span>
        );
      case "INVOICE_SAMPLE":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
            Invoice Sample
          </span>
        );
      default:
        return <span className="text-slate-500 text-[10px]">{type}</span>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING_APPROVER":
      case "PENDING_ADMIN":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
            <Clock className="w-3 h-3 text-amber-600" /> Pending Approval
          </span>
        );
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> APPROVED
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black">
            <XCircle className="w-3 h-3 text-rose-600" /> REJECTED
          </span>
        );
      default:
        return <span className="text-slate-600 text-xs font-bold">{status}</span>;
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Sample Products
            </h1>
            {/* <span className="px-2 py-0.5 rounded-full bg-orange-100 text-[#F05023] text-[10px] font-black uppercase tracking-wider">
              CLIENT SAMPLES & TRACKING
            </span> */}
          </div>
          {/* <p className="text-xs text-slate-500 mt-0.5">
            Create, maintain, and track sample products with multi-stage approval (Creator ➜ Approver ➜ Admin).
          </p> */}
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Sample Request</span>
        </button>
      </div>

      {/* Success Notification */}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Filter & Search Bar + Status Pills with Counts */}
      <Card className="p-4 bg-white border border-slate-200/90 shadow-2xs rounded-2xl space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by customer, item name, sales rep..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-700"
            >
              <option value="ALL">All Sample Types</option>
              {SAMPLE_TYPES.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </select>

            <button
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
                setTypeFilter("ALL");
              }}
              title="Reset Filters"
              className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          {[
            { id: "ALL", label: "All Samples", count: stats.total },
            { id: "PENDING_APPROVER", label: "Pending Approval", count: stats.pending },
            { id: "APPROVED", label: "Approved", count: stats.approved },
            { id: "REJECTED", label: "Rejected", count: stats.rejected },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#F05023] text-white shadow-xs"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>
      </Card>

      {/* Main Samples Data Table */}
      <Card className="bg-white border border-slate-200/90 shadow-2xs rounded-2xl overflow-hidden">
        <TablePaginationHeader
          startItem={samplesPagination.startItem}
          endItem={samplesPagination.endItem}
          totalItems={samplesPagination.totalItems}
          pageSize={samplesPagination.pageSize}
          onPageSizeChange={samplesPagination.setPageSize}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 font-bold text-[10px] text-slate-400 uppercase tracking-wider">
                <th className="py-3.5 px-4">Item & Description</th>
                <th className="py-3.5 px-4">Customer Details</th>
                <th className="py-3.5 px-4">Value (₹)</th>
                <th className="py-3.5 px-4">Sample Type</th>
               {/*<th className="py-3.5 px-4">Approval Pipeline</th>*/}
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs font-semibold text-slate-400">
                    Loading sample requests...
                  </td>
                </tr>
              ) : samples.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs font-semibold text-slate-400">
                    No sample product records found. Click &quot;New Sample Request&quot; to create one.
                  </td>
                </tr>
              ) : (
                samplesPagination.paginatedItems.map((s) => {
                  const canUserApproveThis =
                    (s.status === "PENDING_APPROVER" || s.status === "PENDING_ADMIN") &&
                    (capabilities?.canApprove || capabilities?.isSystemAdmin || capabilities?.canApproveApproverStage);

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Item & Description */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{s.itemName}</span>
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-black">
                            QTY: {s.itemQty}
                          </span>
                        </div>
                        {s.itemDescription && (
                          <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5 max-w-[220px]">
                            {s.itemDescription}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                          <span>By: {s.createdBy?.name || "Rep"}</span>
                          {s.company && (
                            <span className="text-[#F05023] font-bold">
                              • {s.company.name}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Customer Details */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{s.customerName}</div>
                        <div className="flex items-center gap-1.5 mt-1">
                          {s.customerCategory && (
                            <span className="px-2 py-0.5 rounded-md bg-orange-50 text-[#F05023] border border-orange-200 text-[10px] font-bold">
                              {s.customerCategory}
                            </span>
                          )}
                          {s.customerPotential && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold">
                              {s.customerPotential}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Product Value */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-black text-slate-900 text-xs">
                          {formatCurrency(s.productValue)}
                        </div>
                        <div className="text-[10px] text-slate-400">Total Valuation</div>
                      </td>

                      {/* Sample Type with quick modify */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {getSampleTypeBadge(s.sampleType)}
                          <button
                            onClick={() => openTypeModal(s)}
                            title="Change Sample Type (No approval needed)"
                            className="p-1 text-slate-400 hover:text-[#F05023] rounded-md hover:bg-orange-50 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>

                      {/* Multi-Stage Approval Pipeline Timeline */}
                      {/* <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1 text-[10px] font-bold">
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700" title={`Created by ${s.createdBy.name}`}>
                            1. Rep ✓
                          </span>
                          <span className="text-slate-300">➔</span>

                          {s.status === "PENDING_APPROVER" ? (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 animate-pulse">
                              2. Manager ⏳
                            </span>
                          ) : s.approver ? (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800" title={`Approved by ${s.approver.name}`}>
                              2. Manager ✓
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-400">
                              2. Manager
                            </span>
                          )}
                          <span className="text-slate-300">➔</span>

                          {s.status === "PENDING_ADMIN" ? (
                            <span className="px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 animate-pulse">
                              3. Admin ⏳
                            </span>
                          ) : s.admin ? (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800" title={`Approved by ${s.admin.name}`}>
                              3. Admin ✓
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-400">
                              3. Admin
                            </span>
                          )}
                        </div>

                        {s.rejectionReason && (
                          <div className="mt-1 text-[10px] text-rose-600 font-medium line-clamp-1" title={s.rejectionReason}>
                            Reason: {s.rejectionReason}
                          </div>
                        )}
                      </td> */}

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {getStatusBadge(s.status)}
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {canUserApproveThis && (
                            <>
                              <button
                                onClick={() => openActionModal(s, "APPROVE")}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => openActionModal(s, "REJECT")}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}

                          <button
                            onClick={() => setViewingSample(s)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                            title="View Full Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {(capabilities?.isSystemAdmin || s.createdById === capabilities?.currentUserId) && (
                            <>
                              <button
                                onClick={() => openEditModal(s)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#F05023] hover:bg-orange-50 transition-colors cursor-pointer"
                                title="Edit Sample Request"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => handleDelete(s)}
                                disabled={deletingId === s.id}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                                title="Delete Sample Request"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationFooter
          currentPage={samplesPagination.currentPage}
          totalPages={samplesPagination.totalPages}
          totalItems={samplesPagination.totalItems}
          onPageChange={samplesPagination.setCurrentPage}
        />
      </Card>

      {/* CREATE SAMPLE REQUEST MODAL */}
      <Dialog
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create Sample Product Request"
        description=""
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {errorMsg}
            </div>
          )}

          {/* Quick pick from existing customer */}
          {existingCustomers.length > 0 && (
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Link to Registered Customer (Optional)
              </label>
              <select
                value={formData.customerId}
                onChange={(e) => handleSelectExistingCustomer(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-medium text-xs text-slate-800"
              >
                <option value="">-- Choose Existing Customer (or type below) --</option>
                {existingCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.industry ? `(${c.industry})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Customer Name */}
            <div className="sm:col-span-3">
              <label className="block font-bold text-slate-700 mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Sanghavi Engineering Pvt Ltd"
                value={formData.customerName}
                onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20"
              />
            </div>

            {/* Customer Category */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Customer Category *
              </label>
              <select
                value={formData.customerCategory}
                onChange={(e) => setFormData({ ...formData, customerCategory: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-[#F05023]"
              >
                <option value="OEM">OEM</option>
                <option value="End User">End User</option>
                <option value="Trader">Trader</option>
                <option value="EPC">EPC</option>
                <option value="Contractor">Contractor</option>
                <option value="Government">Government</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {/* Customer Potential */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Customer Potential *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. High Potential, ₹50L/yr"
                value={formData.customerPotential}
                onChange={(e) => setFormData({ ...formData, customerPotential: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-medium text-xs text-slate-800"
              />
            </div>

            {/* Company Assignment */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Company Profile *
              </label>
              <select
                value={formData.companyId}
                onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-800"
              >
                <option value="">-- Select Company --</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            {/* Item Name */}
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Item Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 2-Inch Stainless Steel Ball Valve Actuator"
                value={formData.itemName}
                onChange={(e) => setFormData({ ...formData, itemName: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20"
              />
            </div>

            {/* Sample Type */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Sample Type *
              </label>
              <select
                value={formData.sampleType}
                onChange={(e) => setFormData({ ...formData, sampleType: e.target.value as any })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-emerald-700"
              >
                {SAMPLE_TYPES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Item QTY */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Item QTY *
              </label>
              <input
                type="number"
                min="1"
                required
                value={formData.itemQty}
                onChange={(e) => setFormData({ ...formData, itemQty: parseInt(e.target.value) || 1 })}
                onWheel={(e) => e.currentTarget.blur()}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>

            {/* Product Value */}
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Product Value (₹ INR) *
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                placeholder="Enter amount (e.g. 50000)"
                value={formData.productValue === 0 ? "" : formData.productValue}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormData({
                    ...formData,
                    productValue: val === "" ? 0 : parseFloat(val) || 0,
                  });
                }}
                onWheel={(e) => e.currentTarget.blur()}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>

            {/* Item Description */}
            <div className="sm:col-span-3">
              <label className="block font-bold text-slate-700 mb-1">
                Item Description & Technical Specs
              </label>
              <textarea
                rows={3}
                placeholder="Specify model numbers, pressure ratings, material grade, or test requirements..."
                value={formData.itemDescription}
                onChange={(e) => setFormData({ ...formData, itemDescription: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-medium text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20"
              />
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit Sample Request"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* EDIT SAMPLE REQUEST MODAL */}
      <Dialog
        isOpen={isEditOpen}
        onClose={() => {
          setIsEditOpen(false);
          setEditingSample(null);
        }}
        title="Edit Sample Product Request"
        description={`Editing sample record for ${editingSample?.customerName}`}
      >
        <form onSubmit={handleUpdate} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {errorMsg}
            </div>
          )}

          {/* Quick pick from existing customer */}
          {existingCustomers.length > 0 && (
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Link to Registered Customer (Optional)
              </label>
              <select
                value={editFormData.customerId}
                onChange={(e) => {
                  const custId = e.target.value;
                  const found = existingCustomers.find((c) => c.id === custId);
                  if (found) {
                    setEditFormData((prev) => ({
                      ...prev,
                      customerId: found.id,
                      customerName: found.name,
                      customerCategory: found.industry || prev.customerCategory,
                    }));
                  } else {
                    setEditFormData((prev) => ({ ...prev, customerId: "" }));
                  }
                }}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-medium text-xs text-slate-800"
              >
                <option value="">-- Choose Existing Customer (or type below) --</option>
                {existingCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.industry ? `(${c.industry})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Customer Name */}
            <div className="sm:col-span-3">
              <label className="block font-bold text-slate-700 mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Sanghavi Engineering Pvt Ltd"
                value={editFormData.customerName}
                onChange={(e) => setEditFormData({ ...editFormData, customerName: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20"
              />
            </div>

            {/* Customer Category */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Customer Category *
              </label>
              <select
                value={editFormData.customerCategory}
                onChange={(e) => setEditFormData({ ...editFormData, customerCategory: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-[#F05023]"
              >
                <option value="OEM">OEM</option>
                <option value="End User">End User</option>
                <option value="Trader">Trader</option>
                <option value="EPC">EPC</option>
                <option value="Contractor">Contractor</option>
                <option value="Government">Government</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {/* Customer Potential */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Customer Potential *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. High Potential, ₹50L/yr"
                value={editFormData.customerPotential}
                onChange={(e) => setEditFormData({ ...editFormData, customerPotential: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-medium text-xs text-slate-800"
              />
            </div>

            {/* Company Assignment */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Company Profile *
              </label>
              <select
                value={editFormData.companyId}
                onChange={(e) => setEditFormData({ ...editFormData, companyId: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-800"
              >
                <option value="">-- Select Company --</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            {/* Item Name */}
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Item Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 2-Inch Stainless Steel Ball Valve Actuator"
                value={editFormData.itemName}
                onChange={(e) => setEditFormData({ ...editFormData, itemName: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20"
              />
            </div>

            {/* Sample Type */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Sample Type *
              </label>
              <select
                value={editFormData.sampleType}
                onChange={(e) => setEditFormData({ ...editFormData, sampleType: e.target.value as any })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-emerald-700"
              >
                {SAMPLE_TYPES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Item QTY */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Item QTY *
              </label>
              <input
                type="number"
                min="1"
                required
                value={editFormData.itemQty}
                onChange={(e) => setEditFormData({ ...editFormData, itemQty: parseInt(e.target.value) || 1 })}
                onWheel={(e) => e.currentTarget.blur()}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>

            {/* Product Value */}
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Product Value (₹ INR) *
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                placeholder="Enter amount (e.g. 50000)"
                value={editFormData.productValue === 0 ? "" : editFormData.productValue}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditFormData({
                    ...editFormData,
                    productValue: val === "" ? 0 : parseFloat(val) || 0,
                  });
                }}
                onWheel={(e) => e.currentTarget.blur()}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>

            {/* Item Description */}
            <div className="sm:col-span-3">
              <label className="block font-bold text-slate-700 mb-1">
                Item Description & Technical Specs
              </label>
              <textarea
                rows={3}
                placeholder="Specify model numbers, pressure ratings, material grade, or test requirements..."
                value={editFormData.itemDescription}
                onChange={(e) => setEditFormData({ ...editFormData, itemDescription: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-medium text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F05023]/20"
              />
            </div>
          </div>

          {/* Resubmit Option if Rejected */}
          {editingSample?.status === "REJECTED" && (
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editFormData.resubmit}
                  onChange={(e) => setEditFormData({ ...editFormData, resubmit: e.target.checked })}
                  className="mt-0.5 rounded text-[#F05023] focus:ring-[#F05023]"
                />
                <div>
                  <span className="font-bold text-slate-800">
                    Resubmit for approval
                  </span>
                  <p className="text-[11px] text-slate-500">
                    Check this to clear the previous rejection reason and move this sample back to Stage 1 (Manager Review).
                  </p>
                </div>
              </label>
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setIsEditOpen(false);
                setEditingSample(null);
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updatingSample}
              className="px-5 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {updatingSample ? "Saving Changes..." : "Save Changes"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* APPROVE / REJECT MODAL */}
      <Dialog
        isOpen={actionModal.isOpen}
        onClose={() => setActionModal({ isOpen: false, sample: null, action: "APPROVE" })}
        title={actionModal.action === "APPROVE" ? "Confirm Approval" : "Reject Sample Request"}
        description={
          actionModal.action === "APPROVE"
            ? `Are you sure you want to approve this sample request for ${actionModal.sample?.customerName}?`
            : "Please specify the reason for rejecting this sample request. The sales rep will see this reason."
        }
      >
        <form onSubmit={handleProcessAction} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {errorMsg}
            </div>
          )}

          {actionModal.action === "REJECT" && (
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Rejection Reason *
              </label>
              <textarea
                required
                rows={3}
                placeholder="e.g. Budget limit exceeded, client potential needs verification, or missing technical specs..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-rose-200 bg-rose-50/40 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-400"
              />
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setActionModal({ isOpen: false, sample: null, action: "APPROVE" })}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processingAction}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
                actionModal.action === "APPROVE"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              {processingAction
                ? "Processing..."
                : actionModal.action === "APPROVE"
                ? "Confirm Approval"
                : "Confirm Rejection"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* CHANGE SAMPLE TYPE MODAL (No admin approval needed as requested) */}
      <Dialog
        isOpen={typeModal.isOpen}
        onClose={() => setTypeModal({ isOpen: false, sample: null, newType: "FREE_SAMPLE" })}
        title="Update Sample Type"
        description="Modify the sample classification (Free Sample, Return Sample, or Invoice Sample). No admin re-approval is required."
      >
        <form onSubmit={handleUpdateSampleType} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {errorMsg}
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Select New Sample Type *
            </label>
            <select
              value={typeModal.newType}
              onChange={(e) => setTypeModal({ ...typeModal, newType: e.target.value as any })}
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-900"
            >
              <option value="FREE_SAMPLE">Free Sample (Complimentary)</option>
              <option value="RETURN_SAMPLE">Return Sample (Client must return after testing)</option>
              <option value="INVOICE_SAMPLE">Invoice Sample (Billed / Invoiced)</option>
            </select>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setTypeModal({ isOpen: false, sample: null, newType: "FREE_SAMPLE" })}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updatingType}
              className="px-5 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {updatingType ? "Updating..." : "Update Sample Type"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* VIEW FULL SAMPLE DETAILS MODAL */}
      <Dialog
        isOpen={!!viewingSample}
        onClose={() => setViewingSample(null)}
        title="Sample Product Details"
        description={`Record ID: ${viewingSample?.id}`}
      >
        {viewingSample && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase">Customer</span>
                <div className="text-sm font-black text-slate-900">{viewingSample.customerName}</div>
                <div className="text-[11px] text-[#F05023] font-bold mt-0.5">
                  Category: {viewingSample.customerCategory || "N/A"}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase">Potential</span>
                <div className="text-xs font-bold text-slate-800">{viewingSample.customerPotential || "N/A"}</div>
                {viewingSample.company && (
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Company: {viewingSample.company.name}
                  </div>
                )}
              </div>
            </div>

            <div className="p-3 border border-slate-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Item Name</span>
                  <div className="text-sm font-black text-slate-900">{viewingSample.itemName}</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Quantity & Value</span>
                  <div className="text-sm font-black text-slate-900">
                    {viewingSample.itemQty} pcs • {formatCurrency(viewingSample.productValue)}
                  </div>
                </div>
              </div>

              {viewingSample.itemDescription && (
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Description</span>
                  <p className="text-xs text-slate-700 whitespace-pre-wrap mt-0.5">
                    {viewingSample.itemDescription}
                  </p>
                </div>
              )}
            </div>

            {/* Approval Audit Trail */}
            <div className="p-3 bg-orange-50/40 border border-orange-100 rounded-xl space-y-2">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Approval Audit Trail
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600">1. Initiated By:</span>
                  <span className="font-bold text-slate-900">
                    {viewingSample.createdBy.name} ({new Date(viewingSample.createdAt).toLocaleDateString()})
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600">2. Review Decision:</span>
                  {viewingSample.status === "APPROVED" ? (
                    <span className="font-bold text-emerald-700">
                      Approved by {viewingSample.approver?.name || viewingSample.admin?.name || "Approver"}
                    </span>
                  ) : viewingSample.status === "REJECTED" ? (
                    <span className="font-bold text-rose-700">Declined</span>
                  ) : (
                    <span className="font-bold text-amber-700">Pending Approver Review</span>
                  )}
                </div>

                {viewingSample.rejectionReason && (
                  <div className="pt-2 border-t border-rose-200 text-rose-700">
                    <span className="font-black">Rejection Reason:</span> {viewingSample.rejectionReason}
                    {viewingSample.rejectedBy && (
                      <span className="block text-[10px] text-rose-500 mt-0.5">
                        By {viewingSample.rejectedBy.name} on{" "}
                        {viewingSample.rejectedAt
                          ? new Date(viewingSample.rejectedAt).toLocaleString()
                          : ""}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setViewingSample(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 transition-colors cursor-pointer"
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

