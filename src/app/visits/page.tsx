"use client";
import { API_BASE } from "@/lib/api";
import { useSearchParams } from "next/navigation";
import React, { useEffect, useState, Suspense } from "react";
import {
  MapPin,
  Plus,
  Search,
  Calendar,
  Navigation,
  Paperclip,
  Trash2,
  Edit,
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  ExternalLink,
  Layers,
  X,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import {
  usePagination,
  TablePaginationHeader,
  TablePaginationFooter,
} from "@/components/ui/pagination";
import { CustomerSearchSelect } from "@/components/visits/CustomerSearchSelect";
import { BulkVisitModal } from "@/components/visits/BulkVisitModal";
import {
  COMPANIES as DEFAULT_COMPANIES,
  VISIT_TYPES,
  VISIT_STATUSES,
} from "@/lib/dropdownOptions";

interface Company {
  id: string;
  name: string;
}

interface CustomerOption {
  id: string;
  name: string;
  companyName: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  assignments: { companyId: string }[];
}

interface VisitItem {
  id: string;
  visitDate: string;
  visitTime: string | null;
  visitType: string;
  locationId: string | null;
  customerLocation?: { id: string; name: string } | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  visitReport: string | null;
  nextFollowupDate: string | null;
  attachment: string | null;
  createdAt: string;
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
    user: { name: string; email: string };
  };
  isJointVisit?: boolean;
  jointEmployeeId?: string | null;
  jointEmployee?: {
    id: string;
    user: { name: string; email: string };
  } | null;
  contact?: {
    id: string;
    name: string;
    designation: string | null;
  };
}

interface EmployeeOption {
  id: string;
  user: { name: string; email: string };
}

function VisitsContent() {
  const [role, setRole] = useState<string>("EMPLOYEE");
  const searchParams = useSearchParams();
  const initCustomerId = searchParams?.get("customerId") || "";
  const initLocationId = searchParams?.get("locationId") || "";
  const initContactId = searchParams?.get("contactId") || "";
  const shouldCreate = searchParams?.get("create") === "true";
  const shouldBulk = searchParams?.get("bulk") === "true";

  const [visits, setVisits] = useState<VisitItem[]>([]);
  const visitsPagination = usePagination(visits);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [companies, setCompanies] = useState<Company[]>(DEFAULT_COMPANIES);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string>("");
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState<VisitItem | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [viewingVisit, setViewingVisit] = useState<VisitItem | null>(null);

  // File Upload State
  const [uploading, setUploading] = useState(false);
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [attachmentFilename, setAttachmentFilename] = useState<string | null>(null);

  const initialFormState = {
    customerId: "",
    locationId: "",
    contactId: "",
    companyId: "",
    visitDate: new Date().toISOString().split("T")[0],
    visitTime: "10:00 AM",
    visitType: "COLD_VISIT",
    location: "",
    latitude: null as number | null,
    longitude: null as number | null,
    status: "COMPLETED",
    visitReport: "",
    nextFollowupDate: "",
    isJointVisit: false,
    jointEmployeeId: "",
  };

  const [formData, setFormData] = useState(initialFormState);
  const [locations, setLocations] = useState<any[]>([]);

  const loadVisits = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `/api/visits?search=${encodeURIComponent(search)}&status=${statusFilter}&visitType=${typeFilter}&dateFrom=${dateFrom}&dateTo=${dateTo}`
      );
      const json = await res.json();
      if (json.success) setVisits(json.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadDependencies = async () => {
    const [custResult, compResult, empResult, meResult] = await Promise.allSettled([
      fetch(`${API_BASE}/api/customers`).then((r) => r.json()),
      fetch(`${API_BASE}/api/companies`).then((r) => r.json()),
      fetch(`${API_BASE}/api/employees`).then((r) => r.json()),
      fetch(`${API_BASE}/api/auth/me`).then((r) => r.json()),
    ]);

    if (custResult.status === "fulfilled" && custResult.value.success) {
      setCustomers(custResult.value.data || []);
    }
    if (compResult.status === "fulfilled" && compResult.value.success) {
      const loadedCompanies: Company[] = compResult.value.data || [];
      setCompanies(loadedCompanies);
      if (loadedCompanies.length === 1) {
        setFormData((prev) => (prev.companyId ? prev : { ...prev, companyId: loadedCompanies[0].id }));
      }
    }
    if (empResult.status === "fulfilled" && empResult.value.success) {
      setEmployees(empResult.value.data || []);
    }
    if (meResult.status === "fulfilled" && meResult.value.success && meResult.value.data) {
      if (meResult.value.data.role) setRole(meResult.value.data.role);
      if (meResult.value.data.employee?.id) setCurrentEmployeeId(meResult.value.data.employee.id);
    }
  };

  useEffect(() => {
    loadVisits();
  }, [search, statusFilter, typeFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadDependencies();
  }, []);

  useEffect(() => {
    if (initCustomerId) {
      handleCustomerChange(initCustomerId, initLocationId, initContactId);
      setIsCreateOpen(true);
    } else if (shouldCreate) {
      openCreateModal();
    } else if (shouldBulk) {
      setIsBulkOpen(true);
    }
  }, [initCustomerId, shouldCreate, shouldBulk, customers]);

  const loadLocations = async (custId: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/customers/${custId}/locations`);
      const json = await res.json();
      if (json.success) {
        const active = json.data.filter((l: any) => l.status === "ACTIVE");
        setLocations(active);
        return active;
      }
    } catch (e) {
      console.error(e);
    }
    setLocations([]);
    return [];
  };

  const loadContactsByLocation = async (locId: string) => {
    if (!locId) {
      setContacts([]);
      return [];
    }
    try {
      const res = await fetch(`${API_BASE}/api/locations/${locId}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data?.contacts)) {
        const active = json.data.contacts.filter((c: any) => c.status !== "INACTIVE");
        setContacts(active);
        return active;
      }
    } catch (e) {
      console.error(e);
    }
    setContacts([]);
    return [];
  };

  const handleCustomerChange = async (
    id: string,
    preferredLocationId?: string,
    preferredContactId?: string
  ) => {
    const selected = customers.find((c) => c.id === id);
    if (!selected) {
      setFormData((prev) => ({
        ...prev,
        customerId: id,
        locationId: "",
        contactId: "",
        location: "",
      }));
      setLocations([]);
      setContacts([]);
      return;
    }

    // Auto-select company if they only have one assignment
    let autoCompanyId = formData.companyId;
    if (selected.assignments?.length === 1) {
      autoCompanyId = selected.assignments[0].companyId;
    }

    const activeLocations = await loadLocations(id);

    if (activeLocations.length > 0) {
      const targetLoc =
        (preferredLocationId &&
          activeLocations.find((l: any) => l.id === preferredLocationId)) ||
        activeLocations[0];

      const locStr = `${targetLoc.address || ""}${
        targetLoc.city ? `, ${targetLoc.city}` : ""
      }${targetLoc.state ? `, ${targetLoc.state}` : ""}${
        targetLoc.pincode ? ` - ${targetLoc.pincode}` : ""
      }`
        .trim()
        .replace(/^, /, "");

      const activeContacts = await loadContactsByLocation(targetLoc.id);

      let autoContactId = preferredContactId || "";
      if (
        !autoContactId ||
        !activeContacts.some((c: any) => c.id === autoContactId)
      ) {
        if (activeContacts.length > 0) {
          const primaryContact = activeContacts.find((c: any) => c.isPrimary);
          autoContactId = primaryContact ? primaryContact.id : activeContacts[0].id;
        } else {
          autoContactId = "";
        }
      }

      setFormData((prev) => ({
        ...prev,
        customerId: id,
        companyId: autoCompanyId,
        locationId: targetLoc.id,
        location: locStr,
        contactId: autoContactId,
      }));
    } else {
      setContacts([]);
      setFormData((prev) => ({
        ...prev,
        customerId: id,
        companyId: autoCompanyId,
        locationId: "",
        location: "",
        contactId: "",
      }));
    }
  };

  const handleLocationChange = async (
    locId: string,
    preferredContactId?: string
  ) => {
    const selectedLoc = locations.find((l) => l.id === locId);
    if (selectedLoc) {
      const locStr = `${selectedLoc.address || ""}${
        selectedLoc.city ? `, ${selectedLoc.city}` : ""
      }${selectedLoc.state ? `, ${selectedLoc.state}` : ""}${
        selectedLoc.pincode ? ` - ${selectedLoc.pincode}` : ""
      }`
        .trim()
        .replace(/^, /, "");

      const activeContacts = await loadContactsByLocation(locId);

      let autoContactId = preferredContactId || "";
      if (
        !autoContactId ||
        !activeContacts.some((c: any) => c.id === autoContactId)
      ) {
        if (activeContacts.length > 0) {
          const primaryContact = activeContacts.find((c: any) => c.isPrimary);
          autoContactId = primaryContact ? primaryContact.id : activeContacts[0].id;
        } else {
          autoContactId = "";
        }
      }

      setFormData((prev) => ({
        ...prev,
        locationId: locId,
        contactId: autoContactId,
        location: locStr,
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        locationId: "",
        contactId: "",
        location: "",
      }));
      setContacts([]);
    }
  };

  // Get Current Location via HTML5 Geolocation API
  const handleGetCurrentLocation = () => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setFormData((prev) => ({
            ...prev,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }));
          setSuccessMsg(`GPS Location Acquired: Lat ${position.coords.latitude.toFixed(4)}, Long ${position.coords.longitude.toFixed(4)}`);
          setTimeout(() => setSuccessMsg(""), 4000);
        },
        (err) => {
          setErrorMsg("Geolocation error: " + err.message);
        }
      );
    } else {
      setErrorMsg("Geolocation is not supported by your browser.");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg("File size exceeds 15 MB limit.");
      return;
    }

    setUploading(true);
    setErrorMsg("");

    const customerObj = customers.find((c) => c.id === formData.customerId);
    const bodyData = new FormData();
    bodyData.append("file", file);
    if (formData.customerId) bodyData.append("customerId", formData.customerId);
    if (customerObj?.name) bodyData.append("customerName", customerObj.name);
    if (formData.visitDate) bodyData.append("visitDate", formData.visitDate);

    try {
      const res = await fetch(`${API_BASE}/api/upload`, {
        method: "POST",
        body: bodyData,
      });
      const json = await res.json();
      if (json.success) {
        setAttachmentUrl(json.data.url);
        setAttachmentFilename(json.data.filename);
      } else {
        setErrorMsg(json.message || "File upload failed");
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("Upload error.");
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.customerId) {
      setErrorMsg("Please select a customer.");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");

    try {
      const res = await fetch(`${API_BASE}/api/visits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          attachment: attachmentUrl,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setIsCreateOpen(false);
        setAttachmentUrl(null);
        setAttachmentFilename(null);
        setFormData(initialFormState);
        await loadVisits();
        setSuccessMsg("Visit report logged! Automated thank-you email triggered.");
        setTimeout(() => setSuccessMsg(""), 5000);
      } else {
        setErrorMsg(json.message || "Failed to log visit");
      }
    } catch (e) {
      console.error(e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisit) return;
    setSubmitting(true);
    setErrorMsg("");

    try {
      const res = await fetch(`${API_BASE}/api/visits/${selectedVisit.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          attachment: attachmentUrl || selectedVisit.attachment,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setIsEditOpen(false);
        setSelectedVisit(null);
        setAttachmentUrl(null);
        setAttachmentFilename(null);
        setFormData(initialFormState);
        await loadVisits();
        setSuccessMsg("Visit report updated successfully.");
        setTimeout(() => setSuccessMsg(""), 4000);
      } else {
        setErrorMsg(json.message || "Failed to update visit");
      }
    } catch (e) {
      console.error(e);
      setErrorMsg("Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this visit record?")) return;
    try {
      const res = await fetch(`${API_BASE}/api/visits/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        await loadVisits();
      } else {
        alert(json.message || "Failed to delete visit");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const openCreateModal = () => {
    setErrorMsg("");
    setAttachmentUrl(null);
    setFormData(initialFormState);
    if (customers.length > 0) {
      handleCustomerChange(customers[0].id);
    }
    setIsCreateOpen(true);
  };

  const openEditModal = async (v: VisitItem) => {
    setErrorMsg("");
    setSelectedVisit(v);
    setFormData({
      customerId: v.customer.id,
      locationId: v.locationId || "",
      contactId: v.contact?.id || "",
      companyId: v.company.id,
      visitDate: v.visitDate.split("T")[0],
      visitTime: v.visitTime || "10:00 AM",
      visitType: v.visitType,
      location: v.location || "",
      latitude: v.latitude,
      longitude: v.longitude,
      status: v.status,
      visitReport: v.visitReport || "",
      nextFollowupDate: v.nextFollowupDate ? v.nextFollowupDate.split("T")[0] : "",
      isJointVisit: Boolean(v.isJointVisit && v.jointEmployeeId),
      jointEmployeeId: v.jointEmployeeId || "",
    });
    setAttachmentUrl(v.attachment);

    // Load locations and contacts for edit
    await loadLocations(v.customer.id);
    if (v.locationId) {
      await loadContactsByLocation(v.locationId);
    }

    setIsEditOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Header matching Image 2 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Customer Field Visits
            </h1>
            {/* <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wider bg-orange-100 text-[#F05023]">
              FIELD
            </span> */}
          </div>
          {/* <p className="text-xs text-slate-400 mt-1">
            Log on-site client meetings, discussion reports, GPS audits, and automated follow-ups.
          </p> */}
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            onClick={() => setIsBulkOpen(true)}
            className="w-full sm:w-auto min-h-[44px] py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer"
          >
            <Layers className="w-4 h-4 text-[#F05023]" />
            <span>Bulk Add Visits</span>
          </button>
          <button
            onClick={openCreateModal}
            className="w-full sm:w-auto min-h-[44px] py-2.5 px-5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record Field Visit</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-2 border border-emerald-200">
          <CheckCircle2 className="w-4 h-4" /> {successMsg}
        </div>
      )}

      {/* Search & Filter Pills Box (Matching Image 2) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row items-center gap-2.5">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by customer name, company, location, or representative..."
              className="w-full pl-10 pr-4 py-2.5 min-h-[42px] text-xs sm:text-sm rounded-xl bg-slate-50/70 hover:bg-slate-50 focus:bg-white text-slate-800 placeholder-slate-400 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F05023]/20 focus:border-[#F05023] transition-all"
            />
          </div>
          <button
            onClick={() => loadVisits()}
            className="w-full sm:w-auto px-5 py-2.5 min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
          >
            Search
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 sm:flex hidden">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-slate-400 uppercase tracking-wider text-[11px] mr-1">
              FILTER:
            </span>
            {[
              { id: "", label: "All" },
              { id: "COMPLETED", label: "Completed" },
              { id: "PENDING", label: "Pending" },
              { id: "CANCELLED", label: "Cancelled" },
            ].map((pill) => (
              <button
                key={pill.id}
                onClick={() => setStatusFilter(pill.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === pill.id
                    ? "bg-[#F05023] text-white shadow-xs"
                    : "bg-white text-slate-600 hover:bg-slate-50 border border-slate-200"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="p-1.5 px-3 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#F05023]"
            >
              <option value="">All Visit Types</option>
              {VISIT_TYPES.map((vt) => (
                <option key={vt.value} value={vt.value}>
                  {vt.label}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="p-1.5 px-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700"
              title="From Date"
            />
          </div>
        </div>
      </div>

      {/* White Clean Table matching Image 2 */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        <TablePaginationHeader
          startItem={visitsPagination.startItem}
          endItem={visitsPagination.endItem}
          totalItems={visitsPagination.totalItems}
          pageSize={visitsPagination.pageSize}
          onPageSizeChange={visitsPagination.setPageSize}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Customer & Account</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Company</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Visit Date & Time</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Visit Type</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Representative</th>
                <th className="px-5 py-3.5">Discussion Report</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-5 py-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {visitsPagination.paginatedItems.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-4 font-bold text-slate-900">
                    <div>{v.customer.name}</div>
                    {v.contact && (
                      <div className="text-[#F05023] font-medium text-[11px] mt-0.5">
                        Contact: {v.contact.name}
                      </div>
                    )}
                    <div className="text-slate-400 font-normal text-[11px] mt-0.5">
                      {v.customer.companyName || "Individual Client"}
                    </div>
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">
                    <span
                      className={`font-semibold text-xs ${
                        v.company.name.toLowerCase().includes("zeetork")
                          ? "text-[#F05023]"
                          : "text-slate-700"
                      }`}
                    >
                      {v.company.name}
                    </span>
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap text-slate-700">
                    <div className="flex items-center gap-1 font-bold">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" /> {v.visitDate.split("T")[0]}
                    </div>
                    {v.visitTime && <div className="text-slate-400 text-[11px] font-normal">{v.visitTime}</div>}
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">
                    <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                      {v.visitType.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">
                    <div className="font-semibold text-slate-900 text-xs">
                      {v.employee.user.name}
                    </div>
                    {v.isJointVisit && v.jointEmployee?.user?.name && (
                      <div className="text-xs font-semibold text-[#F05023] mt-0.5">
                        {v.jointEmployee.user.name}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-4 min-w-[180px] max-w-[260px] whitespace-normal">
                    {v.visitReport ? (
                      <div className="text-xs text-slate-800 font-medium leading-relaxed line-clamp-2 break-words">
                        "{v.visitReport}"
                      </div>
                    ) : (
                      <span className="text-slate-300 italic text-xs">-</span>
                    )}
                    {v.attachment && (
                      <div className="mt-1">
                        <a
                          href={v.attachment}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] text-[#F05023] font-semibold hover:underline"
                        >
                          <Paperclip className="w-3 h-3" /> Attachment
                        </a>
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">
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
                  <td className="px-5 py-4 text-right space-x-1 whitespace-nowrap">
                    <button
                      onClick={() => {
                        setViewingVisit(v);
                        setIsViewOpen(true);
                      }}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                      title="View Details"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEditModal(v)}
                      className="p-1.5 rounded-lg hover:bg-orange-50 text-slate-500 hover:text-[#F05023] transition-colors cursor-pointer"
                      title="Edit Visit Report"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(v.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                      title="Delete Visit"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {visits.length === 0 && !loading && (
                <tr>
                  <td colSpan={role === "ADMIN" ? 9 : 8} className="px-6 py-10 text-center text-slate-400">
                    No visit reports recorded matching criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationFooter
          currentPage={visitsPagination.currentPage}
          totalPages={visitsPagination.totalPages}
          totalItems={visitsPagination.totalItems}
          onPageChange={visitsPagination.setCurrentPage}
        />
      </div>

      <Dialog
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Record Customer Visit Report"
        description=""
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Select Customer *</label>
              <CustomerSearchSelect
                customers={customers}
                value={formData.customerId}
                onChange={handleCustomerChange}
                required
              />
            </div>
            <div className="sm:col-span-2 md:col-span-1">
              <label className="block font-semibold mb-1">Select Location *</label>
              <select
                required
                value={formData.locationId}
                onChange={(e) => handleLocationChange(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold text-emerald-600"
                disabled={!formData.customerId}
              >
                <option value="">-- Choose Location --</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Select Contact *</label>
              <select
                required
                value={formData.contactId}
                onChange={(e) => setFormData({ ...formData, contactId: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold text-indigo-600"
                disabled={!formData.locationId}
              >
                <option value="">-- Choose Contact --</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.designation ? `- ${c.designation}` : ""}
                  </option>
                ))}
              </select>
              {formData.contactId && (
                <div className="mt-2 p-3 bg-indigo-50 dark:bg-indigo-950/40 rounded-xl border border-indigo-100 dark:border-indigo-900/50">
                  {(() => {
                    const selectedContact = contacts.find(c => c.id === formData.contactId);
                    if (!selectedContact) return null;
                    return (
                      <div className="text-xs space-y-1 text-slate-700 dark:text-slate-300">
                        <div className="font-bold text-indigo-900 dark:text-indigo-300">Selected Contact</div>
                        <div><span className="font-semibold">Name:</span> {selectedContact.name}</div>
                        {(selectedContact.designation || selectedContact.department) && (
                          <div><span className="font-semibold">Role:</span> {selectedContact.designation} {selectedContact.department ? `(${selectedContact.department})` : ""}</div>
                        )}
                        {selectedContact.mobile && <div><span className="font-semibold">📱</span> {selectedContact.mobile}</div>}
                        {selectedContact.email && <div><span className="font-semibold">✉</span> {selectedContact.email}</div>}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
            <div>
              <label className="block font-semibold mb-1">Select Company Profile *</label>
              <select
                required
                value={formData.companyId}
                onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold text-blue-600"
              >
                <option value="">-- Choose Company --</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="flex items-center gap-1.5 font-semibold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formData.isJointVisit}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        isJointVisit: e.target.checked,
                        jointEmployeeId: e.target.checked ? formData.jointEmployeeId : "",
                      })
                    }
                    className="w-3.5 h-3.5 rounded accent-[#F05023] cursor-pointer"
                  />
                  <span>Joint Visit</span>
                </label>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  formData.isJointVisit ? "bg-orange-100 text-[#F05023]" : "bg-slate-100 text-slate-500"
                }`}>
                  {formData.isJointVisit ? "Joint (2 Reps)" : "Solo"}
                </span>
              </div>
              <select
                disabled={!formData.isJointVisit}
                required={formData.isJointVisit}
                value={formData.jointEmployeeId}
                onChange={(e) => setFormData({ ...formData, jointEmployeeId: e.target.value })}
                className={`w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold transition-all ${
                  formData.isJointVisit
                    ? "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:border-[#F05023]"
                    : "bg-slate-100 dark:bg-slate-800/60 text-slate-400 opacity-60 cursor-not-allowed"
                }`}
              >
                <option value="">
                  {formData.isJointVisit ? "-- Select Co-Visitor --" : "Solo Visit (Disabled)"}
                </option>
                {employees
                  .filter((emp) => emp.id !== currentEmployeeId)
                  .map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.user.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Visit Date *</label>
              <input
                type="date"
                required
                value={formData.visitDate}
                onChange={(e) => setFormData({ ...formData, visitDate: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Visit Time</label>
              <input
                type="time"
                value={formData.visitTime}
                onChange={(e) => setFormData({ ...formData, visitTime: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Visit Type *</label>
              <select
                value={formData.visitType}
                onChange={(e) => setFormData({ ...formData, visitType: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
              >
                {VISIT_TYPES.map((vt) => (
                  <option key={vt.value} value={vt.value}>
                    {vt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">Visit Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold text-emerald-600"
              >
                {VISIT_STATUSES.map((vs) => (
                  <option key={vs.value} value={vs.value}>
                    {vs.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold">Meeting Location Address *</label>
              <button
                type="button"
                onClick={handleGetCurrentLocation}
                className="text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1 text-[11px]"
              >
                <Navigation className="w-3 h-3" /> Get GPS Coordinates
              </button>
            </div>
            <input
              type="text"
              required
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            {formData.latitude && formData.longitude && (
              <div className="text-[10px] text-emerald-500 font-semibold mt-1">
                ✔ GPS Captured: Lat {formData.latitude.toFixed(4)}, Long {formData.longitude.toFixed(4)}
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold mb-1">Visit Report & Discussion Notes</label>
            <textarea
              rows={3}
              placeholder="Detailed notes on meeting, pricing feedback, product demo outcome..."
              value={formData.visitReport}
              onChange={(e) => setFormData({ ...formData, visitReport: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Next Follow-up Date (Optional)</label>
            <input
              type="date"
              value={formData.nextFollowupDate}
              onChange={(e) => setFormData({ ...formData, nextFollowupDate: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
              Attach Photo / PDF Report (Zoho WorkDrive Storage)
            </label>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleFileUpload}
              className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-orange-50 file:text-[#F05023] hover:file:bg-orange-100 cursor-pointer"
            />
            {uploading && (
              <div className="text-xs text-[#F05023] font-semibold mt-1.5 flex items-center gap-1.5 animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Uploading to Zoho WorkDrive...
              </div>
            )}
            {attachmentUrl && (
              <div className="mt-2 p-2.5 rounded-xl bg-orange-50/70 border border-orange-200/80 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Paperclip className="w-4 h-4 text-[#F05023] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
                      {attachmentFilename || "Attached File"}
                    </div>
                    <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Stored in Zoho WorkDrive
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-[#F05023] text-white font-bold text-[11px] hover:bg-[#d9441b] transition-colors"
                  >
                    View
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentUrl(null);
                      setAttachmentFilename(null);
                    }}
                    className="p-1 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                    title="Remove attachment"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="px-5 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold disabled:opacity-50 transition-colors shadow-xs"
            >
              {submitting ? "Recording..." : "Save Visit & Send Email"}
            </button>
          </div>
        </form>
      </Dialog>

      <Dialog
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title="Edit Customer Visit Report"
      >
        <form onSubmit={handleUpdate} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Customer *</label>
              <CustomerSearchSelect
                customers={customers}
                value={formData.customerId}
                onChange={() => {}}
                disabled
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Contact *</label>
              <select
                disabled
                value={formData.contactId}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold text-indigo-600 opacity-70"
              >
                <option value={formData.contactId}>{selectedVisit?.contact?.name || "Unknown"}</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Company Profile *</label>
              <select
                disabled
                value={formData.companyId}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold text-blue-600 opacity-70"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="flex items-center gap-1.5 font-semibold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formData.isJointVisit}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        isJointVisit: e.target.checked,
                        jointEmployeeId: e.target.checked ? formData.jointEmployeeId : "",
                      })
                    }
                    className="w-3.5 h-3.5 rounded accent-[#F05023] cursor-pointer"
                  />
                  <span>Joint Visit</span>
                </label>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  formData.isJointVisit ? "bg-orange-100 text-[#F05023]" : "bg-slate-100 text-slate-500"
                }`}>
                  {formData.isJointVisit ? "Joint (2 Reps)" : "Solo"}
                </span>
              </div>
              <select
                disabled={!formData.isJointVisit}
                required={formData.isJointVisit}
                value={formData.jointEmployeeId}
                onChange={(e) => setFormData({ ...formData, jointEmployeeId: e.target.value })}
                className={`w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold transition-all ${
                  formData.isJointVisit
                    ? "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:border-[#F05023]"
                    : "bg-slate-100 dark:bg-slate-800/60 text-slate-400 opacity-60 cursor-not-allowed"
                }`}
              >
                <option value="">
                  {formData.isJointVisit ? "-- Select Co-Visitor --" : "Solo Visit (Disabled)"}
                </option>
                {employees
                  .filter((emp) => emp.id !== currentEmployeeId)
                  .map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.user.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Visit Date</label>
              <input
                type="date"
                required
                value={formData.visitDate}
                onChange={(e) => setFormData({ ...formData, visitDate: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Visit Time</label>
              <input
                type="text"
                value={formData.visitTime}
                onChange={(e) => setFormData({ ...formData, visitTime: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Visit Type</label>
              <select
                value={formData.visitType}
                onChange={(e) => setFormData({ ...formData, visitType: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
              >
                {VISIT_TYPES.map((vt) => (
                  <option key={vt.value} value={vt.value}>
                    {vt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Visit Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold text-blue-600"
              >
                {VISIT_STATUSES.map((vs) => (
                  <option key={vs.value} value={vs.value}>
                    {vs.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Meeting Location</label>
            <input
              type="text"
              required
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Visit Report & Discussion Notes</label>
            <textarea
              rows={3}
              value={formData.visitReport}
              onChange={(e) => setFormData({ ...formData, visitReport: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Next Follow-up Date</label>
            <input
              type="date"
              value={formData.nextFollowupDate}
              onChange={(e) => setFormData({ ...formData, nextFollowupDate: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
              Attach / Update Photo or Document (Zoho WorkDrive)
            </label>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleFileUpload}
              className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-orange-50 file:text-[#F05023] hover:file:bg-orange-100 cursor-pointer"
            />
            {uploading && (
              <div className="text-xs text-[#F05023] font-semibold mt-1.5 flex items-center gap-1.5 animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Uploading to Zoho WorkDrive...
              </div>
            )}
            {attachmentUrl && (
              <div className="mt-2 p-2.5 rounded-xl bg-orange-50/70 border border-orange-200/80 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Paperclip className="w-4 h-4 text-[#F05023] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
                      {attachmentFilename || "Attached File"}
                    </div>
                    <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Stored in Zoho WorkDrive
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-[#F05023] text-white font-bold text-[11px] hover:bg-[#d9441b] transition-colors"
                  >
                    View
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentUrl(null);
                      setAttachmentFilename(null);
                    }}
                    className="p-1 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                    title="Remove attachment"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsEditOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold disabled:opacity-50 transition-colors shadow-xs"
            >
              {submitting ? "Updating..." : "Update Report"}
            </button>
          </div>
        </form>
      </Dialog>
      {/* View Details & Notes Modal */}
      <Dialog
        isOpen={isViewOpen}
        onClose={() => {
          setIsViewOpen(false);
          setViewingVisit(null);
        }}
        title="Visit Report & Discussion Notes"
        description={
          viewingVisit
            ? `Visit conducted on ${viewingVisit.visitDate.split("T")[0]} for ${viewingVisit.customer.name}`
            : ""
        }
        maxWidth="lg"
      >
        {viewingVisit && (
          <div className="space-y-4 text-xs">
            {/* Customer & Rep banner */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Customer</span>
                <div className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                  {viewingVisit.customer.name}
                </div>
                {viewingVisit.customer.companyName && (
                  <div className="text-slate-500 font-medium">{viewingVisit.customer.companyName}</div>
                )}
                <div className="text-slate-500 mt-1">
                  📞 {viewingVisit.customer.phone} {viewingVisit.customer.email && `• ✉️ ${viewingVisit.customer.email}`}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Representative & Company</span>
                <div className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                  {viewingVisit.employee?.user?.name || "Representative"}
                </div>
                {viewingVisit.isJointVisit && viewingVisit.jointEmployee?.user?.name && (
                  <div className="font-bold text-xs text-[#F05023]">
                    {viewingVisit.jointEmployee.user.name} (Joint Visit)
                  </div>
                )}
                <div className="text-blue-600 dark:text-blue-400 font-medium">
                  {viewingVisit.company?.name}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <Badge variant={viewingVisit.status === "COMPLETED" ? "success" : viewingVisit.status === "PENDING" ? "warning" : "destructive"}>
                    {viewingVisit.status}
                  </Badge>
                  <span className="text-purple-600 dark:text-purple-400 font-semibold">
                    {viewingVisit.visitType.replace("_", " ")}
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
              {viewingVisit.visitReport ? (
                <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed text-xs sm:text-sm bg-white/80 dark:bg-slate-900/70 p-3.5 rounded-xl border border-orange-100 dark:border-orange-900/60 font-sans">
                  {viewingVisit.visitReport}
                </p>
              ) : (
                <div className="text-slate-400 italic py-2">No discussion notes were recorded for this visit.</div>
              )}
            </div>

            {/* Visit Details: Date, Location, GPS, Next Followup */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-[10px] font-bold uppercase text-slate-400">Date & Time</span>
                <div className="font-semibold text-slate-800 dark:text-slate-200 mt-1 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#F05023]" />
                  {viewingVisit.visitDate.split("T")[0]} {viewingVisit.visitTime && `at ${viewingVisit.visitTime}`}
                </div>
                {viewingVisit.nextFollowupDate && (
                  <div className="mt-2 text-purple-600 dark:text-purple-400 font-medium">
                    📅 Next Follow-up: {viewingVisit.nextFollowupDate.split("T")[0]}
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-[10px] font-bold uppercase text-slate-400">Location</span>
                <div className="font-semibold text-slate-800 dark:text-slate-200 mt-1 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                  <span>{viewingVisit.location || "N/A"}</span>
                </div>
                {viewingVisit.latitude && viewingVisit.longitude && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${viewingVisit.latitude},${viewingVisit.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#F05023] font-semibold hover:underline mt-1"
                  >
                    <Navigation className="w-3 h-3" />
                    GPS: {viewingVisit.latitude.toFixed(4)}, {viewingVisit.longitude.toFixed(4)} (Open Map)
                  </a>
                )}
              </div>
            </div>

            {/* Attachment preview if any */}
            {viewingVisit.attachment && (
              <div className="p-3.5 rounded-2xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200/70 dark:border-orange-800/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 text-[#F05023] border border-orange-200/60 shadow-2xs">
                    <Paperclip className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                      Attached Visit Photo / Document
                    </div>
                    <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                      <span className="text-emerald-600 font-semibold">✓ Zoho WorkDrive</span> • Click to open or preview
                    </div>
                  </div>
                </div>
                <a
                  href={viewingVisit.attachment}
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
                onClick={() => {
                  setIsViewOpen(false);
                  setViewingVisit(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Dialog>

      <BulkVisitModal
        isOpen={isBulkOpen}
        onClose={() => setIsBulkOpen(false)}
        onSuccess={(count) => {
          loadVisits();
          setSuccessMsg(`Successfully recorded ${count} visits in bulk!`);
          setTimeout(() => setSuccessMsg(""), 5000);
        }}
        customers={customers}
        companies={companies}
        role={role}
      />
    </div>
  );
}

export default function VisitsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-500">Loading Field Visits...</div>}>
      <VisitsContent />
    </Suspense>
  );
}
