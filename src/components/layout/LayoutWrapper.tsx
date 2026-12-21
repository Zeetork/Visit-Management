"use client";

import React, { useEffect, useRef, useState } from "react";
import { Sidebar } from "./Sidebar";
import { Breadcrumbs } from "./Breadcrumbs";
import { Menu, LogOut } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { API_BASE } from "@/lib/api";

interface LayoutWrapperProps {
  user: {
    userId: string;
    name: string;
    email: string;
    role: string;
    roleId?: string;
    permissions?: string[];
    employeeId?: string;
  } | null;
  children: React.ReactNode;
}

export function LayoutWrapper({ user, children }: LayoutWrapperProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const pageStartRef = useRef<number>(Date.now());
  const lastPathRef = useRef<string>(pathname || "");

  useEffect(() => {
    if (!user) return;

    const flushPageTime = (targetPath: string) => {
      const elapsedSec = Math.round((Date.now() - pageStartRef.current) / 1000);
      if (targetPath && elapsedSec >= 2 && elapsedSec <= 43200) {
        const payload = JSON.stringify({ path: targetPath, durationSeconds: elapsedSec });
        if (typeof navigator !== "undefined" && navigator.sendBeacon) {
          const blob = new Blob([payload], { type: "application/json" });
          navigator.sendBeacon(`${API_BASE}/api/activity-logs/page-time`, blob);
        } else {
          fetch(`${API_BASE}/api/activity-logs/page-time`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: payload,
            keepalive: true,
          }).catch(() => {});
        }
      }
      pageStartRef.current = Date.now();
    };

    if (lastPathRef.current && lastPathRef.current !== pathname) {
      flushPageTime(lastPathRef.current);
    }
    lastPathRef.current = pathname || "";
    pageStartRef.current = Date.now();

    const handleVisibilityOrHide = () => {
      if (document.visibilityState === "hidden") {
        flushPageTime(lastPathRef.current);
      } else if (document.visibilityState === "visible") {
        pageStartRef.current = Date.now();
      }
    };

    const handlePageHide = () => {
      flushPageTime(lastPathRef.current);
    };

    document.addEventListener("visibilitychange", handleVisibilityOrHide);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityOrHide);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [pathname, user]);

  const handleMobileLogout = async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, { method: "POST" });
    } catch {
      // ignore
    }
    router.push("/login");
    router.refresh();
  };

  if (!user) {
    return <main>{children}</main>;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans transition-colors overflow-x-hidden">
      {/* Mobile-Only Header Bar (Fixed at top on mobile screens, hidden on desktop lg:) */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4 py-3 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-2xs h-14">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Open Navigation"
            className="p-2 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-xl font-black italic tracking-wider text-[#F05023]">
            ZEETORK
          </span>
        </div>

        <button
          onClick={handleMobileLogout}
          aria-label="Sign Out"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 hover:bg-rose-50 hover:text-rose-600 border border-slate-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-rose-500" />
          <span>Sign Out</span>
        </button>
      </header>

      {/* Persistent Full-Height Fixed Sidebar */}
      <Sidebar
        user={user}
        role={user.role}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* Main Content Area (Offset with top padding on mobile for fixed header, and left padding on laptop/desktop for sidebar) */}
      <div className="flex-1 flex flex-col min-w-0 pt-14 lg:pt-0 lg:pl-[260px]">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full min-w-0">
          <Breadcrumbs />
          {children}
        </main>
      </div>
    </div>
  );
}
