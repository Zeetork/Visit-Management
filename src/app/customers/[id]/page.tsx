"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Clock,
  Paperclip,
  ArrowLeft,
  User,
  Plus,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { useParams } from "next/navigation";
import { API_BASE } from "@/lib/api";
import { ContactsTab } from "@/components/leads/ContactsTab";
import { LocationsTab } from "@/components/leads/LocationsTab";

interface CustomerData {
  id: string;
  name: string;
  companyName: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pincode: string | null;
  industry: string | null;
  remarks: string | null;
  createdAt: string;
  assignments: Array<{
    company: { name: string; id: string };
    employee: { user: { name: string; email: string; phone: string | null } };
  }>;
  visits: Array<{
    id: string;
    visitDate: string;
    visitTime: string | null;
    visitType: string;
    location: string;
    latitude: number | null;
    longitude: number | null;
    status: string;
    visitReport: string | null;
    nextFollowupDate: string | null;
    attachment: string | null;
    createdAt: string;
    company: { name: string };
    employee: { user: { name: string } };
  }>;
  contacts: Array<any>;
}

export default function CustomerDetailsPage() {
  const params = useParams();
  const leadId = (params?.id as string) || "";
  const [role, setRole] = useState<string>("EMPLOYEE");
  const [customer, setCustomer] = useState<CustomerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"OVERVIEW" | "LOCATIONS" | "CONTACTS" | "VISITS">("OVERVIEW");

  useEffect(() => {
    async function loadData() {
      if (!leadId) return;
      try {
        setLoading(true);
        const [custRes, meRes] = await Promise.all([
          fetch(`${API_BASE}/api/customers/${leadId}`),
          fetch(`${API_BASE}/api/auth/me`),
        ]);
        const custJson = await custRes.json();
        if (custJson.success) setCustomer(custJson.data);

        const meJson = await meRes.json();
        if (meJson.success && meJson.data?.role) setRole(meJson.data.role);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [leadId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-48 bg-slate-200 dark:bg-slate-800 rounded-lg" />
        <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="p-8 text-center text-slate-500">
        Customer not found or unauthorized access.
      </div>
    );
  }

  const totalVisits = customer.visits?.length || 0;
  const completedVisits = customer.visits?.filter((v) => v.status === "COMPLETED").length || 0;
  const upcomingFollowups = customer.visits?.filter(
    (v) => v.nextFollowupDate && v.nextFollowupDate >= new Date().toISOString().split("T")[0]
  ) || [];
  const lastVisit = customer.visits?.[0];

  return (
    <div className="space-y-8">
      {/* Top Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center space-x-3 min-w-0">
          <Link
            href="/customers"
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0 mt-0.5 sm:mt-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight break-words">
              {customer.name}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              ID: {customer.id.substring(0, 8)} • Created {new Date(customer.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>

        <Link
          href={`/visits?customerId=${customer.id}`}
          className="self-start sm:self-auto py-2.5 px-4 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-all flex items-center space-x-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Record Visit</span>
        </Link>
      </div>

      {/* Overview Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5 sm:p-4 rounded-2xl border-slate-200/90 shadow-2xs">
          <div className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">Total Visits</div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1">{totalVisits}</div>
          <div className="text-[11px] text-emerald-500 font-semibold">{completedVisits} Completed</div>
        </Card>

        <Card className="p-3.5 sm:p-4 rounded-2xl border-slate-200/90 shadow-2xs">
          <div className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">Upcoming Follow-ups</div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1">{upcomingFollowups.length}</div>
          <div className="text-[11px] text-purple-500 font-semibold">Scheduled</div>
        </Card>

        <Card className="p-3.5 sm:p-4 rounded-2xl border-slate-200/90 shadow-2xs">
          <div className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">Last Visit Date</div>
          <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-1 truncate">
            {lastVisit ? lastVisit.visitDate.split("T")[0] : "No visits"}
          </div>
          <div className="text-[11px] text-slate-400">{lastVisit ? lastVisit.visitType.replace("_", " ") : "N/A"}</div>
        </Card>

        <Card className="p-3.5 sm:p-4 rounded-2xl border-slate-200/90 shadow-2xs">
          <div className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">Active Assignments</div>
          <div className="mt-1 text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {customer.assignments?.length || 0}
          </div>
          <div className="text-[11px] text-slate-400">Assigned Companies</div>
        </Card>
      </div>

      <div className="flex border-b border-slate-200 dark:border-slate-800 space-x-6 sm:space-x-8 mb-6 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab("OVERVIEW")}
          className={`pb-3 text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "OVERVIEW"
              ? "border-b-2 border-[#F05023] text-[#F05023]"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
          }`}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab("LOCATIONS")}
          className={`pb-3 text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "LOCATIONS"
              ? "border-b-2 border-[#F05023] text-[#F05023]"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
          }`}
        >
          Locations
        </button>
        <button
          onClick={() => setActiveTab("CONTACTS")}
          className={`pb-3 text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "CONTACTS"
              ? "border-b-2 border-[#F05023] text-[#F05023]"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
          }`}
        >
          Contacts ({customer.contacts?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab("VISITS")}
          className={`pb-3 text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "VISITS"
              ? "border-b-2 border-[#F05023] text-[#F05023]"
              : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
          }`}
        >
          Visits ({totalVisits})
        </button>
      </div>

      {activeTab === "OVERVIEW" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer Information Card */}
        <Card className="p-6 lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-500" /> Customer Information
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-400 font-semibold block">Full Name</span>
              <span className="text-slate-800 dark:text-slate-200 font-bold text-sm">{customer.name}</span>
            </div>

            <div>
              <span className="text-slate-400 font-semibold block">Company Name</span>
              <span className="text-slate-800 dark:text-slate-200 font-bold text-sm">{customer.companyName || "Individual"}</span>
            </div>

            <div>
              <span className="text-slate-400 font-semibold block">Phone Number</span>
              <span className="text-slate-800 dark:text-slate-200 font-medium flex items-center gap-1.5 mt-0.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" /> {customer.phone}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-semibold block">Email Address</span>
              <span className="text-slate-800 dark:text-slate-200 font-medium flex items-center gap-1.5 mt-0.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" /> {customer.email || "N/A"}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-semibold block">Industry</span>
              <span className="text-slate-800 dark:text-slate-200 font-medium flex items-center gap-1.5 mt-0.5">
                {customer.industry || "N/A"}
              </span>
            </div>

            <div className="sm:col-span-2">
              <span className="text-slate-400 font-semibold block">Address Location</span>
              <span className="text-slate-800 dark:text-slate-200 font-medium flex items-center gap-1.5 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {customer.address || "N/A"}, {customer.city || "N/A"}, {customer.state || "N/A"} {customer.pincode || ""}
              </span>
            </div>

            {customer.remarks && (
              <div className="sm:col-span-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-semibold block mb-1">Remarks & Notes</span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{customer.remarks}</p>
              </div>
            )}
          </div>
        </Card>

        {/* Assigned Representatives */}
        <Card className="p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <User className="w-5 h-5 text-indigo-500" /> Current Assignments
          </h2>
          <div className="space-y-3">
            {customer.assignments?.map((a, i) => (
              <div key={i} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs space-y-2">
                <div className="flex justify-between items-start">
                  <div className="font-bold text-sm text-slate-900 dark:text-white">
                    {a.employee.user.name}
                  </div>
                  <Badge variant="outline" className="bg-white">{a.company.name}</Badge>
                </div>
                <div className="text-slate-500 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> {a.employee.user.email}
                </div>
                {a.employee.user.phone && (
                  <div className="text-slate-500 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" /> {a.employee.user.phone}
                  </div>
                )}
              </div>
            ))}
            {!customer.assignments?.length && (
              <div className="text-xs text-slate-500">No active assignments for this customer.</div>
            )}
          </div>
        </Card>
      </div>
      )}

      {activeTab === "LOCATIONS" && (
        <LocationsTab customerId={customer.id} role={role} />
      )}

      {activeTab === "CONTACTS" && (
        <ContactsTab customerId={customer.id} initialContacts={customer.contacts || []} role={role} />
      )}

      {activeTab === "VISITS" && (
      <Card className="p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-6 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-purple-500" /> Visit History & Interactive Timeline
        </h2>

        <div className="relative pl-6 border-l-2 border-slate-200 dark:border-slate-800 space-y-8">
          {customer.visits?.map((v, index) => (
            <div key={v.id} className="relative group">
              {/* Timeline Bullet Dot */}
              <div className="absolute -left-[31px] top-1.5 w-4 h-4 rounded-full bg-[#F05023] border-4 border-white shadow-xs" />

              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      Visit #{customer.visits.length - index}: {v.visitType.replace("_", " ")}
                      <Badge variant="outline" className="bg-white ml-2 text-[10px]">{v.company.name}</Badge>
                    </span>
                    <Badge variant={v.status === "COMPLETED" ? "success" : "warning"}>
                      {v.status}
                    </Badge>
                  </div>
                  <span className="text-xs text-slate-400 font-medium">
                    {v.visitDate.split("T")[0]} {v.visitTime && `• ${v.visitTime}`}
                  </span>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-slate-400" /> Rep: {v.employee.user.name}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" /> {v.location}
                  </span>
                  {v.latitude && v.longitude && (
                    <span className="text-[10px] text-blue-500 font-semibold">
                      (GPS: {v.latitude.toFixed(4)}, {v.longitude.toFixed(4)})
                    </span>
                  )}
                </div>

                {v.visitReport && (
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                    <div className="font-bold text-slate-500 text-[10px] uppercase mb-1">Visit Report Note</div>
                    {v.visitReport}
                  </div>
                )}

                {/* Next Followup Date Tag */}
                {v.nextFollowupDate && (
                  <div className="text-xs font-semibold text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Next Follow-up Scheduled: {v.nextFollowupDate.split("T")[0]}
                  </div>
                )}

                {/* Attachment File Preview */}
                {v.attachment && (
                  <div className="pt-2">
                    <a
                      href={v.attachment}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-orange-50 text-[#F05023] border border-orange-200 text-xs font-bold hover:underline"
                    >
                      <Paperclip className="w-3.5 h-3.5" /> View Attached File
                    </a>
                  </div>
                )}
              </div>
            </div>
          ))}

          {(!customer.visits || customer.visits.length === 0) && (
            <div className="text-xs text-slate-400 py-4">
              No visits recorded for this customer yet.
            </div>
          )}
        </div>
      </Card>
      )}
    </div>
  );
}
