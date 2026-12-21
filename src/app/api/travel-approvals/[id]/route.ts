import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { sendTravelSubmittedEmail } from "@/lib/email";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const updateTravelSchema = z.object({
  companyId: z.string().min(1).optional(),
  fromDate: z.string().min(1).optional(),
  toDate: z.string().min(1).optional(),
  purpose: z.string().min(1).optional(),
  location: z.string().min(1).optional(),
  transportMode: z.string().min(1).optional(),
  customerName: z.string().min(1).optional(),
  jobRefNumber: z.string().optional().nullable(),
  advanceRequired: z.boolean().optional(),
  advanceAmount: z.union([z.number(), z.string()]).optional().nullable(),
  visitDetails: z.string().optional().nullable(),
  action: z.enum(["DRAFT", "SUBMIT"]).optional(),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    if (!hasPermission(session, "travel.edit")) {
      return errorResponse("Forbidden: Permission to edit travel requests required", 403);
    }

    const { id } = await params;
    const existing = await prisma.travelRequest.findUnique({
      where: { id },
      include: {
        employee: { select: { department: true } },
        createdBy: { select: { name: true, email: true } },
      },
    });

    if (!existing) return errorResponse("Travel request not found", 404);

    if (existing.createdById !== session.userId && session.role?.toUpperCase() !== "ADMIN") {
      return errorResponse("Forbidden: You can only edit your own draft travel requests", 403);
    }

    if (existing.status !== "DRAFT") {
      return errorResponse("Submitted travel requests are non-editable", 400);
    }

    const body = await req.json();
    const parsed = updateTravelSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Validation error", 400);
    }

    const data = parsed.data;
    const advReq = data.advanceRequired !== undefined ? data.advanceRequired : existing.advanceRequired;
    const advAmt = data.advanceAmount !== undefined ? Number(data.advanceAmount) || 0 : existing.advanceAmount;

    if (advReq && (!advAmt || advAmt <= 0)) {
      return errorResponse("Advance amount is required when Advance Required is Yes", 400);
    }

    const isSubmit = data.action === "SUBMIT";

    const updated = await prisma.travelRequest.update({
      where: { id },
      data: {
        companyId: data.companyId || existing.companyId,
        fromDate: data.fromDate ? new Date(data.fromDate) : existing.fromDate,
        toDate: data.toDate ? new Date(data.toDate) : existing.toDate,
        purpose: data.purpose || existing.purpose,
        location: data.location !== undefined ? data.location.trim() : existing.location,
        transportMode: data.transportMode || existing.transportMode,
        customerName: data.customerName !== undefined ? data.customerName.trim() : existing.customerName,
        jobRefNumber: data.jobRefNumber !== undefined ? (data.jobRefNumber?.trim() || null) : existing.jobRefNumber,
        advanceRequired: advReq,
        advanceAmount: advReq ? advAmt : 0,
        visitDetails: data.visitDetails !== undefined ? (data.visitDetails?.trim() || null) : existing.visitDetails,
        status: isSubmit ? "PENDING_APPROVAL" : "DRAFT",
        submittedAt: isSubmit ? new Date() : existing.submittedAt,
      },
      include: {
        company: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    if (isSubmit) {
      await sendTravelSubmittedEmail({
        requestId: updated.id,
        employeeName: updated.createdBy.name,
        employeeEmail: updated.createdBy.email,
        department: existing.employee?.department || "Sales",
        companyName: updated.company.name,
        fromDate: updated.fromDate.toISOString().split("T")[0],
        toDate: updated.toDate.toISOString().split("T")[0],
        purpose: updated.purpose,
        location: updated.location,
        transportMode: updated.transportMode,
        customerName: updated.customerName,
        jobRefNumber: updated.jobRefNumber,
        advanceRequired: updated.advanceRequired,
        advanceAmount: updated.advanceAmount,
        visitDetails: updated.visitDetails,
      });
    }

    await logActivity({
      userId: session.userId,
      action: isSubmit ? "TRAVEL_SUBMITTED" : "TRAVEL_DRAFT_UPDATED",
      module: "TRAVEL",
      description: `${isSubmit ? "Submitted" : "Updated draft"} travel request for ${updated.customerName}.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(
      updated,
      isSubmit ? "Travel request submitted for approval" : "Travel draft updated"
    );
  } catch (error) {
    console.error("PUT /api/travel-approvals/[id] error:", error);
    return errorResponse("Failed to update travel request", 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    if (!hasPermission(session, "travel.delete")) {
      return errorResponse("Forbidden: Permission to delete travel requests required", 403);
    }

    const { id } = await params;
    const existing = await prisma.travelRequest.findUnique({ where: { id } });
    if (!existing) return errorResponse("Travel request not found", 404);

    const isAdmin = session.role?.toUpperCase() === "ADMIN" || session.permissions?.includes("*");
    if (!isAdmin && existing.createdById !== session.userId) {
      return errorResponse("Forbidden: You can only delete your own travel requests", 403);
    }
    if (!isAdmin && existing.status !== "DRAFT") {
      return errorResponse("Submitted travel requests cannot be deleted", 400);
    }

    await prisma.travelRequest.delete({ where: { id } });

    await logActivity({
      userId: session.userId,
      action: "TRAVEL_DELETED",
      module: "TRAVEL",
      description: `Deleted travel request for ${existing.customerName}.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(null, "Travel request deleted successfully");
  } catch (error) {
    console.error("DELETE /api/travel-approvals/[id] error:", error);
    return errorResponse("Failed to delete travel request", 500);
  }
}

