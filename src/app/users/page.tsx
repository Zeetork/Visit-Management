"use client";
import { API_BASE } from "@/lib/api";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Target,
  Building2,
  Mail,
  Phone,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import {
  COMPANIES as DEFAULT_COMPANIES,
  DEPARTMENTS,
  DESIGNATIONS,
  USER_STATUSES,
} from "@/lib/dropdownOptions";

interface CompanyOption {
  id: string;
  name: string;
  code: string;
}

interface CompanyAssignmentInput {
  companyId: string;
  target: string;
}

interface RoleOption {
  id: string;
  name: string;
  isSystem: boolean;
}

interface UserItem {
  id: string;
  department: string;
  designation: string;
  status: string;
  target?: number | null;
  truflowTarget?: number | null;
  zeetorkTarget?: number | null;
  companies?: Array<{
    id: string;
    companyId: string;
    target?: number | null;
    company: { id: string; name: string; code: string };
  }>;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    role: string;
    roleId?: string | null;
    roleRef?: { id: string; name: string } | null;
    status: string;
    createdAt: string;
  };
  _count: {
    assignments?: number;
    visits: number;
  };
}

export default function UsersPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [companies, setCompanies] = useState<CompanyOption[]>(DEFAULT_COMPANIES);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    phone: "",
    roleId: "",
    department: "Enterprise Sales",
    designation: "Sales Executive",
    status: "ACTIVE",
    companyAssignments: [] as CompanyAssignmentInput[],
  });

  const [editPassword, setEditPassword] = useState("");

  const loadDependencies = async () => {
    const [rolesResult, companiesResult] = await Promise.allSettled([
      fetch(`${API_BASE}/api/roles`).then((r) => r.json()),
      fetch(`${API_BASE}/api/companies?scope=all`).then((r) => r.json()),
    ]);

    if (rolesResult.status === "fulfilled" && rolesResult.value.success) {
      setRoles(rolesResult.value.data.roles);
    }
    if (companiesResult.status === "fulfilled" && companiesResult.value.success) {
      setCompanies(companiesResult.value.data);
    }
  };

  const loadUsers = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (roleFilter) params.append("roleId", roleFilter);
      if (statusFilter) params.append("status", statusFilter);

      const res = await fetch(`${API_BASE}/api/employees?${params.toString()}`);
      const json = await res.json();
      if (json.success) setUsers(json.data);
    } catch (e) {
      console.error("Load users error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function checkAccess() {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`);
        const json = await res.json();
        if (json.success && json.data) {
          const roleUpper = (json.data.role || "").toUpperCase();
          const perms: string[] = json.data.permissions || [];
          if (roleUpper === "ADMIN" || perms.includes("*") || perms.includes("users.manage")) {
            setAuthorized(true);
            loadDependencies();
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

  useEffect(() => {
    if (authorized) {
      loadUsers();
    }
  }, [authorized, search, roleFilter, statusFilter]);

  if (authorized !== true) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] text-xs font-semibold text-slate-400">
        Verifying access permissions...
      </div>
    );
  }

  const toggleCompanyAssignment = (companyId: string) => {
    setFormData((prev) => {
      const exists = prev.companyAssignments.some((ca) => ca.companyId === companyId);
      if (exists) {
        return {
          ...prev,
          companyAssignments: prev.companyAssignments.filter((ca) => ca.companyId !== companyId),
        };
      }
      return {
        ...prev,
        companyAssignments: [...prev.companyAssignments, { companyId, target: "" }],
      };
    });
  };

  const updateCompanyTarget = (companyId: string, target: string) => {
    setFormData((prev) => ({
      ...prev,
      companyAssignments: prev.companyAssignments.map((ca) =>
        ca.companyId === companyId ? { ...ca, target } : ca
      ),
    }));
  };

  const totalAssignedTarget = formData.companyAssignments.reduce(
    (sum, ca) => sum + (parseFloat(ca.target) || 0),
    0
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payloadAssignments = formData.companyAssignments.map((ca) => ({
        companyId: ca.companyId,
        target: ca.target ? parseFloat(ca.target) : 0,
      }));

      const res = await fetch(`${API_BASE}/api/employees`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email,
          password: formData.password,
          phone: formData.phone,
          roleId: formData.roleId || undefined,
          department: formData.department,
          designation: formData.designation,
          status: formData.status,
          companyAssignments: payloadAssignments,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setIsCreateOpen(false);
        setFormData({
          firstName: "",
          lastName: "",
          email: "",
          password: "",
          phone: "",
          roleId: "",
          department: "Enterprise Sales",
          designation: "Sales Executive",
          status: "ACTIVE",
          companyAssignments: [],
        });
        loadUsers();
      } else {
        alert(json.message || "Failed to create user account");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    try {
      const payloadAssignments = formData.companyAssignments.map((ca) => ({
        companyId: ca.companyId,
        target: ca.target ? parseFloat(ca.target) : 0,
      }));

      const res = await fetch(`${API_BASE}/api/employees/${selectedUser.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.firstName,
          phone: formData.phone,
          roleId: formData.roleId || undefined,
          department: formData.department,
          designation: formData.designation,
          status: formData.status,
          newPassword: editPassword || undefined,
          companyAssignments: payloadAssignments,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setIsEditOpen(false);
        setSelectedUser(null);
        setEditPassword("");
        loadUsers();
      } else {
        alert(json.message || "Failed to update user");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete user account "${name}"?`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/employees/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.success) {
        loadUsers();
      } else {
        alert(json.message || "Failed to delete user account");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const openEditModal = (item: UserItem) => {
    setSelectedUser(item);
    let initialAssignments: CompanyAssignmentInput[] = [];

    if (item.companies && item.companies.length > 0) {
      initialAssignments = item.companies.map((c) => ({
        companyId: c.companyId,
        target: c.target ? String(c.target) : "0",
      }));
    } else {
      // Fallback from legacy fields if EmployeeCompany is empty
      for (const comp of companies) {
        if (comp.name.toLowerCase().includes("truflow") && item.truflowTarget) {
          initialAssignments.push({ companyId: comp.id, target: String(item.truflowTarget) });
        }
        if (comp.name.toLowerCase().includes("zeetork") && item.zeetorkTarget) {
          initialAssignments.push({ companyId: comp.id, target: String(item.zeetorkTarget) });
        }
      }
    }

    setFormData({
      firstName: item.user.name || "",
      lastName: "",
      email: item.user.email,
      password: "",
      phone: item.user.phone || "",
      roleId: item.user.roleId || item.user.roleRef?.id || "",
      department: item.department || "Sales",
      designation: item.designation || "Sales Executive",
      status: item.status || "ACTIVE",
      companyAssignments: initialAssignments,
    });
    setEditPassword("");
    setIsEditOpen(true);
  };

  const formatTarget = (num?: number | null) => {
    if (num === null || num === undefined || isNaN(num) || num === 0) return "₹ 0";
    return "₹ " + Number(num).toLocaleString("en-IN");
  };

  return (
    <div className="space-y-5">
      {/* Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              User Directory & Target Allocations
            </h1>
            {/* <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wider bg-orange-100 text-[#F05023]">
              RBAC
            </span> */}
          </div>
          {/* <p className="text-xs text-slate-400 mt-1">
            Manage company personnel, assign RBAC access roles, and establish annual revenue sales targets.
          </p> */}
        </div>
        <button
          onClick={() => {
            setFormData({
              firstName: "",
              lastName: "",
              email: "",
              password: "",
              phone: "",
              roleId: roles.find((r) => r.name.toLowerCase() === "employee")?.id || (roles[0]?.id || ""),
              department: "Enterprise Sales",
              designation: "Sales Executive",
              status: "ACTIVE",
              companyAssignments: [],
            });
            setIsCreateOpen(true);
          }}
          className="w-full sm:w-auto min-h-[42px] py-2 px-5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New User</span>
        </button>
      </div>

      {/* Target Info Notice */}
      {/* <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold text-[#F05023]">
          <Target className="w-4 h-4 text-[#F05023]" />
          <span>Dual Company Sales Targets (Truflow & Zeetork)</span>
        </div>
        <p className="text-[11px] text-slate-500 mt-1">
          Sales targets are tracked annually for Truflow and Zeetork companies. Target data is visible only to authorized management.
        </p>
      </div> */}

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, email, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 min-h-[40px] text-xs rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#F05023]"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="p-2 min-h-[40px] text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#F05023]"
        >
          <option value="">All Roles</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="p-2 min-h-[40px] text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#F05023]"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              <tr>
                <th className="px-5 py-3.5">User Profile</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Assigned Role</th>
                <th className="px-5 py-3.5">Department & Title</th>
                <th className="px-5 py-3.5">Assigned Companies & Targets</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Total Target</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-5 py-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    No users found matching your filters.
                  </td>
                </tr>
              ) : (
                users.map((item) => {
                  const roleName = item.user.roleRef?.name || item.user.role;
                  const isRoleAdmin = roleName.toUpperCase() === "ADMIN";

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-5 py-3.5 min-w-[230px]">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-orange-50 text-[#F05023] border border-orange-200/80 font-bold flex items-center justify-center text-xs shrink-0 mt-0.5">
                            {item.user.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-bold text-slate-900 text-xs whitespace-nowrap">
                              {item.user.name}
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-1.5 whitespace-nowrap">
                              <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{item.user.email}</span>
                            </div>
                            {item.user.phone && (
                              <div className="text-[11px] text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
                                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>{item.user.phone}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            isRoleAdmin
                              ? "bg-orange-50 text-[#F05023] border border-orange-200"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {roleName}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-800">
                          {item.designation || "Sales Executive"}
                        </div>
                        <div className="text-[10px] text-slate-400">{item.department || "Sales"}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        {item.companies && item.companies.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {item.companies.map((c) => (
                              <span
                                key={c.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-orange-50 text-slate-800 border border-orange-200/70"
                              >
                                <span className="text-[#F05023] font-bold">{c.company.name}:</span>
                                <span>{formatTarget(c.target)}</span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No company assigned</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap font-black text-slate-900">
                        {formatTarget(item.target)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <Badge variant={item.status === "ACTIVE" ? "success" : "destructive"}>
                          {item.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                        <button
                          onClick={() => openEditModal(item)}
                          className="p-1.5 rounded-lg hover:bg-orange-50 text-slate-500 hover:text-[#F05023] transition-colors cursor-pointer"
                          title="Edit User"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id, item.user.name)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          title="Delete User"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      <Dialog
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create New User Account"
        maxWidth="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">First Name *</label>
              <input
                type="text"
                required
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                placeholder="e.g. John"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Last Name (Optional)</label>
              <input
                type="text"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                placeholder="e.g. Doe"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="john@example.com"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Phone Number</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91 9876543210"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Account Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Minimum 6 characters"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Assigned RBAC Role *</label>
              <select
                required
                value={formData.roleId}
                onChange={(e) => setFormData({ ...formData, roleId: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold"
              >
                <option value="">-- Select Role --</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Department</label>
              <select
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Designation</label>
              <select
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
              >
                {DESIGNATIONS.map((desig) => (
                  <option key={desig} value={desig}>
                    {desig}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Assigned Companies & Target Fields */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#F05023]" /> Assigned Companies & Annual Targets (₹)
              </h4>
              <span className="text-[11px] font-bold text-[#F05023]">
                Total: {formatTarget(totalAssignedTarget)}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Select the company(ies) this user belongs to and set their annual target for each assigned company.
            </p>
            <div className="space-y-2.5">
              {companies.map((comp) => {
                const assignment = formData.companyAssignments.find(
                  (ca) => ca.companyId === comp.id
                );
                const isAssigned = Boolean(assignment);
                return (
                  <div
                    key={comp.id}
                    className={`p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isAssigned
                        ? "bg-orange-50/70 border-orange-300"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isAssigned}
                        onChange={() => toggleCompanyAssignment(comp.id)}
                        className="w-4 h-4 rounded accent-[#F05023] cursor-pointer"
                      />
                      <div>
                        <span className="font-bold text-xs text-slate-900">{comp.name}</span>
                        <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                          {comp.code}
                        </span>
                      </div>
                    </label>
                    {isAssigned && (
                      <div className="flex items-center gap-2 sm:w-56">
                        <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
                          Target (₹):
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          placeholder="e.g. 500000"
                          value={assignment?.target || ""}
                          onChange={(e) => updateCompanyTarget(comp.id, e.target.value)}
                          className="w-full p-2 rounded-lg border border-orange-200 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-[#F05023]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
              {companies.length === 0 && (
                <div className="text-xs text-slate-400 italic">No active companies found.</div>
              )}
            </div>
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
              className="px-6 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
            >
              Save User
            </button>
          </div>
        </form>
      </Dialog>

      {/* Edit User Modal */}
      <Dialog
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title={`Edit User: ${selectedUser?.user.name}`}
        maxWidth="lg"
      >
        <form onSubmit={handleUpdate} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Assigned Role *</label>
              <select
                required
                value={formData.roleId}
                onChange={(e) => setFormData({ ...formData, roleId: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Phone Number</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold"
              >
                {USER_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Department</label>
              <select
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Designation</label>
              <select
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
              >
                {DESIGNATIONS.map((desig) => (
                  <option key={desig} value={desig}>
                    {desig}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Reset Password Optional */}
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
              Reset Password (leave blank to keep current)
            </label>
            <input
              type="password"
              minLength={6}
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              placeholder="Enter new password (optional)"
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>

          {/* Assigned Companies & Target Fields */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#F05023]" /> Assigned Companies & Annual Targets (₹)
              </h4>
              <span className="text-[11px] font-bold text-[#F05023]">
                Total: {formatTarget(totalAssignedTarget)}
              </span>
            </div>
            <div className="space-y-2.5">
              {companies.map((comp) => {
                const assignment = formData.companyAssignments.find(
                  (ca) => ca.companyId === comp.id
                );
                const isAssigned = Boolean(assignment);
                return (
                  <div
                    key={comp.id}
                    className={`p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isAssigned
                        ? "bg-orange-50/70 border-orange-300"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isAssigned}
                        onChange={() => toggleCompanyAssignment(comp.id)}
                        className="w-4 h-4 rounded accent-[#F05023] cursor-pointer"
                      />
                      <div>
                        <span className="font-bold text-xs text-slate-900">{comp.name}</span>
                        <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                          {comp.code}
                        </span>
                      </div>
                    </label>
                    {isAssigned && (
                      <div className="flex items-center gap-2 sm:w-56">
                        <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
                          Target (₹):
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          placeholder="e.g. 500000"
                          value={assignment?.target || ""}
                          onChange={(e) => updateCompanyTarget(comp.id, e.target.value)}
                          className="w-full p-2 rounded-lg border border-orange-200 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-[#F05023]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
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
              className="px-6 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
            >
              Update User
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
