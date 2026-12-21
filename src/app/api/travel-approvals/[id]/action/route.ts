import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { sendTravelApprovedEmail, sendTravelRejectedEmail } from "@/lib/email";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const actionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  rejectionReason: z.string().optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    if (!hasPermission(session, "travel.approve")) {
      return errorResponse("Forbidden: Permission to approve or reject travel requests required", 403);
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Invalid action payload", 400);
    }

    const { action, rejectionReason } = parsed.data;

    const existing = await prisma.travelRequest.findUnique({
      where: { id },
      include: {
        company: { select: { name: true } },
        employee: { select: { department: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    if (!existing) return errorResponse("Travel request not found", 404);

    // Self-approval is strictly NOT allowed
    if (existing.createdById === session.userId) {
      return errorResponse(
        "Self-approval is not allowed. You cannot approve or reject your own travel request.",
        403
      );
    }

    if (existing.status !== "PENDING_APPROVAL") {
      return errorResponse("Only pending travel requests can be approved or rejected", 400);
    }

    if (action === "REJECT") {
      if (!rejectionReason || !rejectionReason.trim()) {
        return errorResponse("Rejection reason is required when rejecting a travel request", 400);
      }

      const updated = await prisma.travelRequest.update({
        where: { id },
        data: {
          status: "REJECTED",
          rejectedById: session.userId,
          rejectionReason: rejectionReason.trim(),
          rejectedAt: new Date(),
        },
      });

      await sendTravelRejectedEmail({
        requestId: existing.id,
        employeeName: existing.createdBy.name,
        employeeEmail: existing.createdBy.email,
        department: existing.employee?.department || "Sales",
        companyName: existing.company.name,
        fromDate: existing.fromDate.toISOString().split("T")[0],
        toDate: existing.toDate.toISOString().split("T")[0],
        purpose: existing.purpose,
        location: existing.location,
        transportMode: existing.transportMode,
        customerName: existing.customerName,
        jobRefNumber: existing.jobRefNumber,
        advanceRequired: existing.advanceRequired,
        advanceAmount: existing.advanceAmount,
        visitDetails: existing.visitDetails,
        actionByName: session.name,
        rejectionReason: rejectionReason.trim(),
      });

      await logActivity({
        userId: session.userId,
        action: "TRAVEL_REJECTED",
        module: "TRAVEL",
        description: `Rejected travel request by ${existing.createdBy.name} for ${existing.customerName}. Reason: ${rejectionReason.trim()}`,
        ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
      });

      return successResponse(updated, "Travel request rejected and notification sent");
    }

    // APPROVE
    const updated = await prisma.travelRequest.update({
      where: { id },
      data: {
        status: "APPROVED",
        approverId: session.userId,
        approvedAt: new Date(),
      },
    });

    await sendTravelApprovedEmail({
      requestId: existing.id,
      employeeName: existing.createdBy.name,
      employeeEmail: existing.createdBy.email,
      department: existing.employee?.department || "Sales",
      companyName: existing.company.name,
      fromDate: existing.fromDate.toISOString().split("T")[0],
      toDate: existing.toDate.toISOString().split("T")[0],
      purpose: existing.purpose,
      location: existing.location,
      transportMode: existing.transportMode,
      customerName: existing.customerName,
      jobRefNumber: existing.jobRefNumber,
      advanceRequired: existing.advanceRequired,
      advanceAmount: existing.advanceAmount,
      visitDetails: existing.visitDetails,
      actionByName: session.name,
    });

    await logActivity({
      userId: session.userId,
      action: "TRAVEL_APPROVED",
      module: "TRAVEL",
      description: `Approved travel request by ${existing.createdBy.name} for ${existing.customerName}.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(updated, "Travel request approved and notifications sent");
  } catch (error) {
    console.error("POST /api/travel-approvals/[id]/action error:", error);
    return errorResponse("Failed to process travel request action", 500);
  }
}

