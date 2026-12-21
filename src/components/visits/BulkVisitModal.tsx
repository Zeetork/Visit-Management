"use client";

import React, { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  Copy,
  Calendar,
  Building2,
  MapPin,
  User,
  Clock,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Layers,
  Check,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { CustomerSearchSelect, CustomerOption } from "./CustomerSearchSelect";
import { API_BASE } from "@/lib/api";
import { VISIT_TYPES, VISIT_STATUSES } from "@/lib/dropdownOptions";

interface Company {
  id: string;
  name: string;
}

export interface BulkVisitRow {
  id: string;
  customerId: string;
  locationId: string;
  contactId: string;
  companyId: string;
  employeeId?: string;
  visitDate: string;
  visitTime: string;
  visitType: string;
  status: string;
  location: string;
  visitReport: string;
  nextFollowupDate: string;
}

interface BulkVisitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (count: number) => void;
  customers: CustomerOption[];
  companies: Company[];
  role: string;
}

export function BulkVisitModal({
  isOpen,
  onClose,
  onSuccess,
  customers,
  companies,
  role,
}: BulkVisitModalProps) {
  const todayStr = new Date().toISOString().split("T")[0];

  const createEmptyRow = (defaultDate = todayStr, defaultCompanyId = ""): BulkVisitRow => ({
    id: `row-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    customerId: "",
    locationId: "",
    contactId: "",
    companyId: defaultCompanyId || (companies.length === 1 ? companies[0].id : ""),
    employeeId: "",
    visitDate: defaultDate,
    visitTime: "10:00 AM",
    visitType: "COLD_VISIT",
    status: "COMPLETED",
    location: "",
    visitReport: "",
    nextFollowupDate: "",
  });

  const [rows, setRows] = useState<BulkVisitRow[]>([createEmptyRow()]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [batchDate, setBatchDate] = useState(todayStr);
  const [batchCompanyId, setBatchCompanyId] = useState("");

  // Caches for fast location and contact lookups across rows
  const [locationsCache, setLocationsCache] = useState<Record<string, any[]>>({});
  const [contactsCache, setContactsCache] = useState<Record<string, any[]>>({});
  const [loadingLocations, setLoadingLocations] = useState<Record<string, boolean>>({});
  const [loadingContacts, setLoadingContacts] = useState<Record<string, boolean>>({});

  // Reset or initialize on open
  useEffect(() => {
    if (isOpen) {
      setErrorMsg("");
      const initialComp = companies.length === 1 ? companies[0].id : "";
      setBatchCompanyId(initialComp);
      setRows([createEmptyRow(todayStr, initialComp)]);
    }
  }, [isOpen]);

  // Load employees if admin
  useEffect(() => {
    if (isOpen && role === "ADMIN" && employees.length === 0) {
      fetch(`${API_BASE}/api/employees`)
        .then((res) => res.json())
        .then((json) => {
          if (json.success && Array.isArray(json.data)) {
            setEmployees(json.data);
          }
        })
        .catch((err) => console.error("Error loading employees:", err));
    }
  }, [isOpen, role]);

  // Helper to fetch and cache locations
  const fetchLocationsForCustomer = async (custId: string): Promise<any[]> => {
    if (!custId) return [];
    if (locationsCache[custId]) return locationsCache[custId];

    setLoadingLocations((prev) => ({ ...prev, [custId]: true }));
    try {
      const res = await fetch(`${API_BASE}/api/customers/${custId}/locations`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const active = json.data.filter((l: any) => l.status === "ACTIVE");
        setLocationsCache((prev) => ({ ...prev, [custId]: active }));
        return active;
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingLocations((prev) => ({ ...prev, [custId]: false }));
    }
    return [];
  };

  // Helper to fetch and cache contacts for a location
  const fetchContactsForLocation = async (locId: string): Promise<any[]> => {
    if (!locId) return [];
    if (contactsCache[locId]) return contactsCache[locId];

    setLoadingContacts((prev) => ({ ...prev, [locId]: true }));
    try {
      const res = await fetch(`${API_BASE}/api/locations/${locId}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data?.contacts)) {
        const active = json.data.contacts.filter((c: any) => c.status !== "INACTIVE");
        setContactsCache((prev) => ({ ...prev, [locId]: active }));
        return active;
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingContacts((prev) => ({ ...prev, [locId]: false }));
    }
    return [];
  };

  const formatLocationString = (loc: any) => {
    if (!loc) return "";
    return `${loc.address || ""}${loc.city ? `, ${loc.city}` : ""}${
      loc.state ? `, ${loc.state}` : ""
    }${loc.pincode ? ` - ${loc.pincode}` : ""}`
      .trim()
      .replace(/^, /, "") || loc.name;
  };

  // Handle Customer Selection in a Row
  const handleCustomerChange = async (rowId: string, customerId: string) => {
    const selectedCust = customers.find((c) => c.id === customerId);

    // Update customer immediately
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        let compId = r.companyId;
        if (selectedCust?.assignments?.length === 1) {
          compId = selectedCust.assignments[0].companyId;
        } else if (!compId && batchCompanyId) {
          compId = batchCompanyId;
        }
        return {
          ...r,
          customerId,
          companyId: compId,
          locationId: "",
          contactId: "",
          location: "",
        };
      })
    );

    if (!selectedCust) return;

    // Load locations
    const activeLocs = await fetchLocationsForCustomer(customerId);
    if (activeLocs.length > 0) {
      const primaryLoc = activeLocs[0];
      const locStr = formatLocationString(primaryLoc);

      // Load contacts for the primary location
      const activeContacts = await fetchContactsForLocation(primaryLoc.id);
      let targetContactId = "";
      if (activeContacts.length > 0) {
        const primaryContact = activeContacts.find((c: any) => c.isPrimary);
        targetContactId = primaryContact ? primaryContact.id : activeContacts[0].id;
      }

      setRows((prev) =>
        prev.map((r) => {
          if (r.id !== rowId) return r;
          return {
            ...r,
            locationId: primaryLoc.id,
            location: locStr,
            contactId: targetContactId,
          };
        })
      );
    }
  };

  // Handle Location Change in a Row
  const handleLocationChange = async (rowId: string, locationId: string, customerId: string) => {
    const custLocs = locationsCache[customerId] || [];
    const selectedLoc = custLocs.find((l: any) => l.id === locationId);
    const locStr = formatLocationString(selectedLoc);

    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        return {
          ...r,
          locationId,
          location: locStr,
          contactId: "",
        };
      })
    );

    if (locationId) {
      const activeContacts = await fetchContactsForLocation(locationId);
      let targetContactId = "";
      if (activeContacts.length > 0) {
        const primaryContact = activeContacts.find((c: any) => c.isPrimary);
        targetContactId = primaryContact ? primaryContact.id : activeContacts[0].id;
      }

      setRows((prev) =>
        prev.map((r) => {
          if (r.id !== rowId) return r;
          return {
            ...r,
            contactId: targetContactId,
          };
        })
      );
    }
  };

  const handleRowFieldChange = (rowId: string, field: keyof BulkVisitRow, value: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, [field]: value } : r))
    );
  };

  // Add empty row
  const handleAddRow = () => {
    const defaultDate = rows.length > 0 ? rows[rows.length - 1].visitDate : todayStr;
    const defaultCompany = rows.length > 0 ? rows[rows.length - 1].companyId : batchCompanyId;
    setRows((prev) => [...prev, createEmptyRow(defaultDate, defaultCompany)]);
  };

  // Duplicate an existing row
  const handleDuplicateRow = (index: number) => {
    const target = rows[index];
    const duplicated: BulkVisitRow = {
      ...target,
      id: `row-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    };
    const newRows = [...rows];
    newRows.splice(index + 1, 0, duplicated);
    setRows(newRows);
  };

  // Remove a row
  const handleRemoveRow = (rowId: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  // Apply batch date to all rows
  const handleApplyBatchDate = () => {
    if (!batchDate) return;
    setRows((prev) => prev.map((r) => ({ ...r, visitDate: batchDate })));
  };

  // Apply batch company to all rows
  const handleApplyBatchCompany = () => {
    if (!batchCompanyId) return;
    setRows((prev) => prev.map((r) => ({ ...r, companyId: batchCompanyId })));
  };

  // Submit all visits
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    // Validation
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const num = i + 1;
      if (!r.customerId) {
        setErrorMsg(`Row ${num}: Please select a customer.`);
        return;
      }
      if (!r.locationId) {
        setErrorMsg(`Row ${num}: Please select a location for the customer.`);
        return;
      }
      if (!r.contactId) {
        setErrorMsg(`Row ${num}: Please select a contact person for the location.`);
        return;
      }
      if (!r.companyId) {
        setErrorMsg(`Row ${num}: Please select a company profile.`);
        return;
      }
      if (!r.visitDate) {
        setErrorMsg(`Row ${num}: Visit date is required.`);
        return;
      }
      if (!r.location) {
        setErrorMsg(`Row ${num}: Meeting location address is required.`);
        return;
      }
    }

    setSubmitting(true);

    try {
      const payload = {
        visits: rows.map((r) => ({
          customerId: r.customerId,
          locationId: r.locationId,
          contactId: r.contactId,
          companyId: r.companyId,
          employeeId: r.employeeId || null,
          visitDate: r.visitDate,
          visitTime: r.visitTime || null,
          visitType: r.visitType,
          status: r.status,
          location: r.location,
          visitReport: r.visitReport || null,
          nextFollowupDate: r.nextFollowupDate || null,
        })),
      };

      const res = await fetch(`${API_BASE}/api/visits/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (json.success) {
        onSuccess(rows.length);
        onClose();
      } else {
        setErrorMsg(json.message || "Failed to log bulk visits.");
      }
    } catch (err) {
      console.error("Bulk visit submission error:", err);
      setErrorMsg("Network error during bulk visit creation. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Bulk Add Field Visits"
      // description="Add multiple customer visits row-by-row. Click '+ Add Visit Row' to add more visits, fill in client details, and save all in one go."
      maxWidth="7xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Error notification banner */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Global Toolbar / Quick Fill Tools */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
              <Layers className="w-4 h-4 text-[#F05023]" />
              <span>Bulk Quick Tools:</span>
            </div>

            {/* Batch Date Tool */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium text-[11px]">Set Date:</span>
              <input
                type="date"
                value={batchDate}
                onChange={(e) => setBatchDate(e.target.value)}
                className="p-1.5 px-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-semibold text-slate-800 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={handleApplyBatchDate}
                className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 font-bold text-[11px] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                title="Apply this date to all rows"
              >
                Apply to all
              </button>
            </div>

            {/* Batch Company Tool */}
            {companies.length > 1 && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium text-[11px]">Company:</span>
                <select
                  value={batchCompanyId}
                  onChange={(e) => setBatchCompanyId(e.target.value)}
                  className="p-1.5 px-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="">Select Company</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleApplyBatchCompany}
                  disabled={!batchCompanyId}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 disabled:opacity-50 font-bold text-[11px] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  title="Apply this company to all rows"
                >
                  Apply to all
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-black tracking-wide bg-orange-100 text-[#F05023]">
              {rows.length} {rows.length === 1 ? "VISIT ROW" : "VISIT ROWS"}
            </span>

            <button
              type="button"
              onClick={handleAddRow}
              className="px-3.5 py-1.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Visit Row</span>
            </button>
          </div>
        </div>

        {/* Rows Container */}
        <div className="space-y-3.5 max-h-[60vh] overflow-y-auto pr-1">
          {rows.map((row, index) => {
            const rowNumber = index + 1;
            const currentCust = customers.find((c) => c.id === row.customerId);
            const custLocations = row.customerId ? locationsCache[row.customerId] || [] : [];
            const locContacts = row.locationId ? contactsCache[row.locationId] || [] : [];
            const isLoadingLocs = row.customerId ? !!loadingLocations[row.customerId] : false;
            const isLoadingContacts = row.locationId ? !!loadingContacts[row.locationId] : false;

            return (
              <div
                key={row.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-3"
              >
                {/* Row Header Bar */}
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-[#F05023]/10 text-[#F05023] font-black text-xs flex items-center justify-center">
                      {rowNumber}
                    </span>
                    <span className="font-black text-slate-800 dark:text-slate-100 text-xs tracking-tight">
                      Visit #{rowNumber}
                    </span>

                    {currentCust && (
                      <span className="px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-[#F05023]" />
                        <span className="font-bold">{currentCust.name}</span>
                        {currentCust.companyName && (
                          <span className="text-slate-400">({currentCust.companyName})</span>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDuplicateRow(index)}
                      className="p-1.5 px-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors font-medium text-[11px] flex items-center gap-1 cursor-pointer"
                      title="Duplicate this visit row"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Duplicate</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.id)}
                      disabled={rows.length <= 1}
                      className="p-1.5 px-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 disabled:hover:bg-transparent transition-colors font-medium text-[11px] flex items-center gap-1 cursor-pointer"
                      title="Delete this visit row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Remove</span>
                    </button>
                  </div>
                </div>

                {/* Main Fields Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* 1. Customer Selection */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Customer <span className="text-rose-500">*</span>
                    </label>
                    <CustomerSearchSelect
                      instanceId={`cust-select-${row.id}`}
                      customers={customers}
                      value={row.customerId}
                      onChange={(custId) => handleCustomerChange(row.id, custId)}
                      placeholder="Search customer..."
                      required
                    />
                  </div>

                  {/* 2. Location Selection */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Location <span className="text-rose-500">*</span>
                      </label>
                      {isLoadingLocs && (
                        <span className="text-[10px] text-slate-400">Loading...</span>
                      )}
                    </div>
                    <select
                      value={row.locationId}
                      onChange={(e) =>
                        handleLocationChange(row.id, e.target.value, row.customerId)
                      }
                      disabled={!row.customerId}
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-100 disabled:opacity-50 text-xs"
                      required
                    >
                      <option value="">
                        {!row.customerId
                          ? "Select customer first"
                          : custLocations.length === 0
                          ? "No active locations"
                          : "-- Choose Location --"}
                      </option>
                      {custLocations.map((loc: any) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name} {loc.city ? `(${loc.city})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 3. Contact Selection */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Contact Person <span className="text-rose-500">*</span>
                      </label>
                      {isLoadingContacts && (
                        <span className="text-[10px] text-slate-400">Loading...</span>
                      )}
                    </div>
                    <select
                      value={row.contactId}
                      onChange={(e) => handleRowFieldChange(row.id, "contactId", e.target.value)}
                      disabled={!row.locationId}
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-indigo-600 dark:text-indigo-400 disabled:opacity-50 text-xs"
                      required
                    >
                      <option value="">
                        {!row.locationId
                          ? "Select location first"
                          : locContacts.length === 0
                          ? "No contacts found"
                          : "-- Choose Contact --"}
                      </option>
                      {locContacts.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.designation ? `(${c.designation})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 4. Company Profile */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Company Profile <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={row.companyId}
                      onChange={(e) => handleRowFieldChange(row.id, "companyId", e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-blue-600 dark:text-blue-400 text-xs"
                      required
                    >
                      <option value="">-- Choose Company --</option>
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Sub-row for Date, Time, Type, Status, and Admin Representative */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
                  {/* Visit Date */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Visit Date *
                    </label>
                    <input
                      type="date"
                      value={row.visitDate}
                      onChange={(e) => handleRowFieldChange(row.id, "visitDate", e.target.value)}
                      className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
                      required
                    />
                  </div>

                  {/* Visit Time */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Visit Time
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 10:30 AM"
                      value={row.visitTime}
                      onChange={(e) => handleRowFieldChange(row.id, "visitTime", e.target.value)}
                      className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                    />
                  </div>

                  {/* Visit Type */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Visit Type *
                    </label>
                    <select
                      value={row.visitType}
                      onChange={(e) => handleRowFieldChange(row.id, "visitType", e.target.value)}
                      className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-xs"
                    >
                      {VISIT_TYPES.map((vt) => (
                        <option key={vt.value} value={vt.value}>
                          {vt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Status */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Status *
                    </label>
                    <select
                      value={row.status}
                      onChange={(e) => handleRowFieldChange(row.id, "status", e.target.value)}
                      className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-emerald-600 dark:text-emerald-400 text-xs"
                    >
                      {VISIT_STATUSES.map((vs) => (
                        <option key={vs.value} value={vs.value}>
                          {vs.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Next Followup Date */}
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Next Follow-up
                    </label>
                    <input
                      type="date"
                      value={row.nextFollowupDate}
                      onChange={(e) =>
                        handleRowFieldChange(row.id, "nextFollowupDate", e.target.value)
                      }
                      className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>

                  {/* Representative (For Admin) */}
                  {role === "ADMIN" ? (
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        Representative
                      </label>
                      <select
                        value={row.employeeId || ""}
                        onChange={(e) =>
                          handleRowFieldChange(row.id, "employeeId", e.target.value)
                        }
                        className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                      >
                        <option value="">Auto (Assigned)</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.user?.name || emp.firstName}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        Address Verified
                      </label>
                      <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-500 truncate flex items-center gap-1 font-medium">
                        <MapPin className="w-3 h-3 text-[#F05023] shrink-0" />
                        <span className="truncate">{row.location || "Auto-fills from location"}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Discussion Report / Notes & Address edit */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 pt-1">
                  <div className="lg:col-span-2 space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Discussion Report & Meeting Notes
                    </label>
                    <input
                      type="text"
                      placeholder="Key discussion points, customer feedback, products showcased..."
                      value={row.visitReport}
                      onChange={(e) => handleRowFieldChange(row.id, "visitReport", e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Meeting Location Address *
                    </label>
                    <input
                      type="text"
                      placeholder="Address string"
                      value={row.location}
                      onChange={(e) => handleRowFieldChange(row.id, "location", e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      required
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Row Action Banner */}
        <div className="flex items-center justify-center pt-1">
          <button
            type="button"
            onClick={handleAddRow}
            className="w-full py-3 px-5 rounded-2xl border-2 border-dashed border-[#F05023]/40 hover:border-[#F05023] bg-orange-50/50 hover:bg-orange-50 text-[#F05023] font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Visit Row (Next Visit)</span>
          </button>
        </div>

        {/* Modal Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <span>
              Total: <strong className="text-slate-900 dark:text-white">{rows.length}</strong> visits to record
            </span>
            <span className="text-slate-300">•</span>
            <button
              type="button"
              onClick={() => {
                if (confirm("Reset all rows back to 1 empty row?")) {
                  setRows([createEmptyRow()]);
                }
              }}
              className="text-slate-400 hover:text-slate-600 underline cursor-pointer text-[11px]"
            >
              Clear & Reset
            </button>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto min-h-[42px] px-6 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold disabled:opacity-50 transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer text-xs"
            >
              {submitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving {rows.length} Visits...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Save All {rows.length} Visits</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}

