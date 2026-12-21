import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";

function resolvePageInfo(pathname: string): { module: string; label: string } {
  if (pathname.startsWith("/dashboard")) return { module: "DASHBOARD", label: "Dashboard" };
  if (pathname.startsWith("/visits")) return { module: "VISITS", label: "Customer Field Visits" };
  if (pathname.startsWith("/customers")) return { module: "CUSTOMERS", label: "Customers" };
  if (pathname.startsWith("/reports")) return { module: "REPORTS", label: "Reports & Search" };
  if (pathname.startsWith("/travel-approval")) return { module: "TRAVEL", label: "Travel Approval" };
  if (pathname.startsWith("/sample-products")) return { module: "SAMPLES", label: "Sample Products" };
  if (pathname.startsWith("/users")) return { module: "USERS", label: "Users Directory" };
  if (pathname.startsWith("/roles")) return { module: "ROLES", label: "Roles & Permissions" };
  if (pathname.startsWith("/email-templates")) return { module: "EMAIL_TEMPLATES", label: "Email Templates" };
  if (pathname.startsWith("/activity")) return { module: "ACTIVITY", label: "Activity Logs" };
  if (pathname.startsWith("/profile") || pathname.startsWith("/settings")) {
    return { module: "SETTINGS", label: "Profile & Settings" };
  }
  return { module: "SYSTEM", label: pathname };
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const body = await req.json();
    const path = typeof body?.path === "string" ? body.path : "";
    const durationSeconds = Math.round(Number(body?.durationSeconds) || 0);

    if (!path || durationSeconds < 2 || durationSeconds > 43200) {
      return successResponse({ ignored: true }, "Ignored");
    }

    const { module, label } = resolvePageInfo(path);

    await logActivity({
      userId: session.userId,
      action: "PAGE_VIEW",
      module,
      description: `Viewed ${label} (${path})`,
      durationSeconds,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse({ recorded: true }, "Page time recorded");
  } catch (error) {
    console.error("POST /api/activity-logs/page-time error:", error);
    return errorResponse("Failed to record page time", 500);
  }
}

