"use client";
import { API_BASE } from "@/lib/api";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Plus,
  Edit,
  Trash2,
  Users,
  Check,
  Sparkles,
  ShieldAlert,
  Info,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

interface PermissionDef {
  id: string;
  name: string;
  category: string;
  description: string;
}

interface RoleItem {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
  _count: {
    users: number;
  };
}

export default function RolesPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [availablePermissions, setAvailablePermissions] = useState<PermissionDef[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<RoleItem | null>(null);
  const [roleName, setRoleName] = useState("");
  const [roleDescription, setRoleDescription] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const loadRoles = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/roles`);
      const json = await res.json();
      if (json.success) {
        setRoles(json.data.roles);
        setAvailablePermissions(json.data.availablePermissions);
      }
    } catch (e) {
      console.error("Load roles error:", e);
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
          if (roleUpper === "ADMIN" || perms.includes("*") || perms.includes("roles.manage")) {
            setAuthorized(true);
            loadRoles();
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

  // Group permissions by category
  const permissionsByCategory = React.useMemo(() => {
    const grouped: Record<string, PermissionDef[]> = {};
    for (const perm of availablePermissions) {
      if (!grouped[perm.category]) {
        grouped[perm.category] = [];
      }
      grouped[perm.category].push(perm);
    }
    return grouped;
  }, [availablePermissions]);

  const openCreateModal = () => {
    setSelectedRole(null);
    setRoleName("");
    setRoleDescription("");
    setSelectedPermissions([]);
    setErrorMsg("");
    setIsModalOpen(true);
  };

  const openEditModal = (role: RoleItem) => {
    setSelectedRole(role);
    setRoleName(role.name);
    setRoleDescription(role.description || "");
    setSelectedPermissions(role.permissions || []);
    setErrorMsg("");
    setIsModalOpen(true);
  };

  const togglePermission = (permId: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(permId) ? prev.filter((p) => p !== permId) : [...prev, permId]
    );
  };

  const toggleCategory = (category: string) => {
    const categoryPerms = permissionsByCategory[category] || [];
    const allSelected = categoryPerms.every((p) => selectedPermissions.includes(p.id));

    if (allSelected) {
      // Unselect all in this category
      const removeIds = new Set(categoryPerms.map((p) => p.id));
      setSelectedPermissions((prev) => prev.filter((id) => !removeIds.has(id)));
    } else {
      // Select all in this category
      const addIds = categoryPerms.map((p) => p.id);
      setSelectedPermissions((prev) => Array.from(new Set([...prev, ...addIds])));
    }
  };

  const handleSelectAll = () => {
    if (selectedPermissions.length === availablePermissions.length) {
      setSelectedPermissions([]);
    } else {
      setSelectedPermissions(availablePermissions.map((p) => p.id));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) {
      setErrorMsg("Role name is required");
      return;
    }

    try {
      setSaving(true);
      setErrorMsg("");

      const url = selectedRole ? `${API_BASE}/api/roles/${selectedRole.id}` : `${API_BASE}/api/roles`;
      const method = selectedRole ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: roleName.trim(),
          description: roleDescription.trim() || null,
          permissions: selectedPermissions,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.message || "Failed to save role");
        return;
      }

      setIsModalOpen(false);
      loadRoles();
    } catch (e) {
      console.error(e);
      setErrorMsg("An unexpected error occurred");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (role: RoleItem) => {
    if (role.isSystem) {
      alert("System default roles cannot be deleted");
      return;
    }
    if (role._count.users > 0) {
      alert(`Cannot delete role "${role.name}" because ${role._count.users} user(s) are assigned to it.`);
      return;
    }
    if (!confirm(`Are you sure you want to delete role "${role.name}"?`)) return;

    try {
      const res = await fetch(`${API_BASE}/api/roles/${role.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.message || "Failed to delete role");
        return;
      }
      loadRoles();
    } catch (e) {
      console.error(e);
    }
  };

  if (authorized !== true) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] text-xs font-semibold text-slate-400">
        Verifying access permissions...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Roles & Permissions Directory
            </h1>
            {/* <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wider bg-orange-100 text-[#F05023]">
              RBAC
            </span> */}
          </div>
          {/* <p className="text-xs text-slate-400 mt-1">
            Configure granular access control roles and capability permissions across the sales force.
          </p> */}
        </div>
        <button
          onClick={openCreateModal}
          className="w-full sm:w-auto min-h-[42px] py-2 px-5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Role</span>
        </button>
      </div>

      {/* Roles Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          [1, 2, 3].map((i) => (
            <div key={i} className="h-52 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ))
        ) : (
          roles.map((role) => {
            const isFullAdmin = role.permissions.includes("*");
            return (
              <div
                key={role.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-base text-slate-900">
                          {role.name}
                        </h3>
                        {role.isSystem && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-50 text-[#F05023] border border-orange-200">
                            System
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        {role.description || "Custom enterprise role"}
                      </p>
                    </div>
                    <div className="p-2 rounded-xl bg-orange-50 text-[#F05023] border border-orange-100">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {role._count.users} User{role._count.users !== 1 ? "s" : ""}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                      {isFullAdmin ? "Full Admin (*)" : `${role.permissions.length} Permissions`}
                    </span>
                  </div>

                  {/* Scope & Capability Tags */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {isFullAdmin ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-orange-100 text-[#F05023]">
                        Full System Access (*)
                      </span>
                    ) : (
                      <>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          role.permissions.includes("visits.view_all")
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-600"
                        }`}>
                          {role.permissions.includes("visits.view_all") ? "Visits: All Feed" : "Visits: Own Only"}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          role.permissions.includes("reports.view_all")
                            ? "bg-orange-50 text-[#F05023] border border-orange-200"
                            : "bg-slate-100 text-slate-600"
                        }`}>
                          {role.permissions.includes("reports.view_all") ? "Reports: Team" : "Reports: Own"}
                        </span>
                        {role.permissions.includes("samples.approve") && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            Sample Approver
                          </span>
                        )}
                        {role.permissions.includes("dashboard.view_all") && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Team Analytics
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 mt-4">
                  <button
                    onClick={() => openEditModal(role)}
                    className="flex-1 py-2 px-3 rounded-xl bg-slate-50 hover:bg-orange-50 hover:text-[#F05023] text-xs font-bold text-slate-700 border border-slate-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Edit Permissions</span>
                  </button>
                  {!role.isSystem && (
                    <button
                      onClick={() => handleDelete(role)}
                      className="p-2 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                      title="Delete Role"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create / Edit Role Dialog */}
      <Dialog
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={selectedRole ? `Edit Role: ${selectedRole.name}` : "Create New Role"}
        maxWidth="2xl"
      >
        <form onSubmit={handleSave} className="space-y-5 text-xs">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 font-bold border border-rose-200 dark:border-rose-800 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                Role Name *
              </label>
              <input
                type="text"
                required
                disabled={selectedRole?.isSystem}
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="e.g. Regional Manager"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent disabled:opacity-60"
              />
              {selectedRole?.isSystem && (
                <span className="text-[10px] text-slate-400 mt-1 block">
                  System role names are permanent.
                </span>
              )}
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                Description
              </label>
              <input
                type="text"
                value={roleDescription}
                onChange={(e) => setRoleDescription(e.target.value)}
                placeholder="Brief summary of duties..."
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>

          {/* Permissions Matrix */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <label className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[#F05023]" /> Assigned Permissions
                </label>
                <p className="text-[11px] text-slate-500">
                  Select which operations this role has authorization to perform.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-xs font-bold text-[#F05023] hover:text-[#d9441b] hover:underline cursor-pointer"
              >
                {selectedPermissions.length === availablePermissions.length
                  ? "Deselect All"
                  : "Select All Permissions"}
              </button>
            </div>

            <div className="space-y-4 max-h-[360px] overflow-y-auto pr-1">
              {Object.entries(permissionsByCategory).map(([category, perms]) => {
                const categorySelectedCount = perms.filter((p) =>
                  selectedPermissions.includes(p.id)
                ).length;
                const isAllSelected = categorySelectedCount === perms.length;

                return (
                  <div
                    key={category}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                      <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                        <span>{category}</span>
                        <span className="text-[10px] text-slate-400 font-semibold">
                          ({categorySelectedCount}/{perms.length})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCategory(category)}
                        className="text-[11px] font-bold text-[#F05023] hover:text-[#d9441b] hover:underline cursor-pointer"
                      >
                        {isAllSelected ? "Deselect Group" : "Select Group"}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {perms.map((perm) => {
                        const checked =
                          selectedPermissions.includes("*") ||
                          selectedPermissions.includes(perm.id);
                        return (
                          <label
                            key={perm.id}
                            className={`flex items-start gap-2.5 p-2 rounded-xl border transition-all cursor-pointer ${
                              checked
                                ? "bg-orange-50/80 dark:bg-orange-950/40 border-orange-300 dark:border-orange-800 text-slate-900 dark:text-orange-200 shadow-2xs"
                                : "bg-white dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => togglePermission(perm.id)}
                              className="mt-0.5 rounded text-[#F05023] focus:ring-[#F05023] accent-[#F05023]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-xs leading-none">{perm.name}</div>
                              <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                                {perm.description}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#F05023] hover:bg-[#d9441b] text-white font-bold text-xs transition-all shadow-xs disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Saving..." : selectedRole ? "Save Changes" : "Create Role"}
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
