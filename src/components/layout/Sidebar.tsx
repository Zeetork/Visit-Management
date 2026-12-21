"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  MapPin,
  FileSpreadsheet,
  Mail,
  User,
  ShieldCheck,
  ChevronRight,
  LogOut,
  Package,
  GitBranch,
  Plane,
  Activity,
} from "lucide-react";
import { API_BASE } from "@/lib/api";

interface SidebarUser {
  userId?: string;
  name?: string;
  email?: string;
  role?: string;
  roleId?: string;
  permissions?: string[];
}

interface SidebarProps {
  role?: string;
  user?: SidebarUser | null;
  isOpen?: boolean;
  onClose?: () => void;
}

interface NavItem {
  name: string;
  href: string;
  icon: any;
  visible: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export function Sidebar({ role, user, isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const userRole = (user?.role || role || "").toUpperCase();
  const permissions = user?.permissions || [];

  const hasPerm = (perm: string): boolean => {
    if (userRole === "ADMIN" || permissions.includes("*")) {
      return true;
    }
    return permissions.includes(perm);
  };

  const sections: NavSection[] = [
    {
      title: "GENERAL",
      items: [
        {
          name: "Dashboard",
          href: "/dashboard",
          icon: LayoutDashboard,
          visible: true,
        },
        {
          name: "Reports & Search",
          href: "/reports",
          icon: FileSpreadsheet,
          visible: hasPerm("reports.view") || hasPerm("reports.export"),
        },
        {
          name: "Travel Approval",
          href: "/travel-approval",
          icon: Plane,
          visible: hasPerm("travel.view") || hasPerm("travel.create") || hasPerm("travel.approve"),
        },
      ],
    },
    {
      title: "OPERATIONS",
      items: [
        {
          name: "Visits",
          href: "/visits",
          icon: MapPin,
          visible: hasPerm("visits.view") || hasPerm("visits.view_all"),
        },
        {
          name: "Customers",
          href: "/customers",
          icon: Briefcase,
          visible: hasPerm("customers.view") || hasPerm("customers.view_all"),
        },
        {
          name: "Sample Products",
          href: "/sample-products",
          icon: Package,
          visible: true,
        },
      ],
    },
    {
      title: "ADMINISTRATION",
      items: [
        {
          name: "Users Directory",
          href: "/users",
          icon: Users,
          visible: hasPerm("users.manage"),
        },
        {
          name: "Roles & Permissions",
          href: "/roles",
          icon: ShieldCheck,
          visible: hasPerm("roles.manage"),
        },
        {
          name: "Email Templates",
          href: "/email-templates",
          icon: Mail,
          visible: hasPerm("email_templates.manage"),
        },
        {
          name: "Activity Logs",
          href: "/activity",
          icon: Activity,
          visible: hasPerm("activity.view"),
        },
      ],
    },
    {
      title: "SETTINGS",
      items: [
        {
          name: "Profile & Security",
          href: "/profile",
          icon: User,
          visible: true,
        },
      ],
    },
  ];

  const handleLogout = async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, { method: "POST" });
    } catch {
      // ignore
    }
    router.push("/login");
    router.refresh();
  };

  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : "U";

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-[100] lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container: fixed full-height on laptop/desktop, slide-over drawer on mobile */}
      <aside
        className={`fixed top-0 inset-y-0 left-0 flex flex-col w-[270px] sm:w-[260px] lg:w-[260px] h-screen border-r border-slate-200/80 bg-white p-4 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] lg:translate-x-0 ${
          isOpen ? "translate-x-0 shadow-2xl z-[101]" : "-translate-x-full z-30"
        }`}
      >
        {/* Brand Logo Header */}
        <div className="px-3 pt-2 pb-5 border-b border-slate-100 mb-4 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-black tracking-wider text-[#F05023]">
              Sales Visit
            </span>
          </div>
          <span className="text-[10px] text-slate-400 font-medium tracking-tight block mt-0.5">
            Valve Automation & Field Intelligence
          </span>
        </div>

        {/* Categorized Navigation Group (scrollable) */}
        <div className="flex-1 space-y-5 overflow-y-auto pr-1">
          {sections.map((section) => {
            const visibleItems = section.items.filter((item) => item.visible);
            if (visibleItems.length === 0) return null;

            return (
              <div key={section.title} className="space-y-1">
                <div className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  {section.title}
                </div>
                {visibleItems.map((link) => {
                  const Icon = link.icon;
                  const isActive =
                    pathname === link.href || pathname.startsWith(link.href + "/");

                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => onClose?.()}
                      className={`group flex items-center justify-between px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-all duration-150 ${
                        isActive
                          ? "bg-[#FFF5EE] text-[#F05023] font-bold"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <div className="flex items-center space-x-2.5">
                        <Icon
                          className={`w-4 h-4 transition-colors ${
                            isActive
                              ? "text-[#F05023]"
                              : "text-slate-400 group-hover:text-slate-600"
                          }`}
                        />
                        <span>{link.name}</span>
                      </div>
                      {isActive && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F05023] shrink-0" />
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Bottom User Info & Sign Out Bar (Matching Images 1 & 2) */}
        <div className="pt-3 mt-auto border-t border-slate-100 shrink-0 space-y-1">
          {/* User identity preview */}
          <div className="px-3 py-1.5 flex items-center justify-between">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {user?.name || "User"}
              </div>
              <div className="text-[10px] text-slate-400 capitalize truncate">
                {user?.role?.toLowerCase() || "Employee"}
              </div>
            </div>
            <span
              className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
              title="Active Account"
            />
          </div>

          {/* Sign Out Button matching the bottom-left pill in reference images */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer group"
          >
            <div className="flex items-center space-x-2.5">
              <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-black shadow-2xs group-hover:bg-rose-600 transition-colors">
                {userInitial}
              </div>
              <span className="font-semibold text-slate-800 group-hover:text-rose-600 transition-colors">
                Sign Out
              </span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 group-hover:text-rose-600 transition-transform" />
          </button>
        </div>
      </aside>
    </>
  );
}
