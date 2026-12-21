import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const SETTING_KEYS = [
  "truflowFinanceEmail",
  "zeetorkFinanceEmail",
  "mdEmail",
  "managerEmail",
] as const;

const updateSettingsSchema = z.object({
  truflowFinanceEmail: z.string().email("Invalid TruFlow Finance email").or(z.literal("")).optional(),
  zeetorkFinanceEmail: z.string().email("Invalid Zeetork Finance email").or(z.literal("")).optional(),
  mdEmail: z.string().email("Invalid MD email").or(z.literal("")).optional(),
  managerEmail: z.string().email("Invalid Manager email").or(z.literal("")).optional(),
});

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const rows = await prisma.systemSetting.findMany({
      where: { key: { in: [...SETTING_KEYS] } },
    });

    const settings: Record<string, string> = {
      truflowFinanceEmail: "",
      zeetorkFinanceEmail: "",
      mdEmail: "",
      managerEmail: "",
    };

    for (const row of rows) {
      settings[row.key] = row.value;
    }

    return successResponse(settings, "Settings retrieved successfully");
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return errorResponse("Failed to fetch settings", 500);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const canManage =
      session.role?.toUpperCase() === "ADMIN" ||
      session.permissions?.includes("*") ||
      hasPermission(session, "users.manage") ||
      hasPermission(session, "roles.manage");

    if (!canManage) {
      return errorResponse("Forbidden: Admin permission required to update finance & notification settings", 403);
    }

    const body = await req.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return errorResponse(firstIssue?.message || "Invalid email format", 400);
    }

    const data = parsed.data;
    for (const key of SETTING_KEYS) {
      const val = data[key];
      if (val !== undefined) {
        await prisma.systemSetting.upsert({
          where: { key },
          create: { key, value: val.trim() },
          update: { value: val.trim() },
        });
      }
    }

    await logActivity({
      userId: session.userId,
      action: "SETTINGS_UPDATED",
      module: "SETTINGS",
      description: "Updated Finance & Travel Approval notification email settings.",
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(data, "Settings updated successfully");
  } catch (error) {
    console.error("PUT /api/settings error:", error);
    return errorResponse("Failed to update settings", 500);
  }
}

