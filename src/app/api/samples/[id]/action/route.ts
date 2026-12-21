import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const actionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  rejectionReason: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const { id } = await params;
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Invalid action payload", 400, parsed.error.format());
    }

    const { action, rejectionReason } = parsed.data;

    const sample = await prisma.sampleProduct.findUnique({
      where: { id },
    });
    if (!sample) return errorResponse("Sample product request not found", 404);

    if (sample.status === "APPROVED") {
      return errorResponse("Sample has already been fully approved", 400);
    }
    if (sample.status === "REJECTED") {
      return errorResponse("Sample has already been rejected", 400);
    }

    const isSystemAdmin =
      session.role?.toUpperCase() === "ADMIN" || session.permissions?.includes("*");

    const canApprove =
      isSystemAdmin ||
      hasPermission(session, "samples.approve") ||
      hasPermission(session, "samples.approve_level1") ||
      hasPermission(session, "samples.approve_level2");

    if (!canApprove) {
      return errorResponse("Forbidden: You do not have permission to approve/reject sample requests", 403);
    }

    if (action === "REJECT") {
      if (!rejectionReason || rejectionReason.trim().length < 3) {
        return errorResponse("A clear rejection reason is required", 400);
      }

      const updated = await prisma.sampleProduct.update({
        where: { id },
        data: {
          status: "REJECTED",
          rejectedById: session.userId,
          rejectedAt: new Date(),
          rejectionReason: rejectionReason.trim(),
        },
        include: {
          createdBy: { select: { id: true, name: true, email: true } },
          approver: { select: { id: true, name: true, email: true } },
          admin: { select: { id: true, name: true, email: true } },
          rejectedBy: { select: { id: true, name: true, email: true } },
        },
      });

      await logActivity({
        userId: session.userId,
        action: "SAMPLE_REJECTED",
        module: "SAMPLES",
        description: `Rejected sample request "${sample.itemName}" for ${sample.customerName}. Reason: ${rejectionReason.trim()}`,
        ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
      });

      return successResponse(updated, "Sample request rejected with reason");
    }

    // action === "APPROVE" -> DIRECT SINGLE APPROVAL
    const updated = await prisma.sampleProduct.update({
      where: { id },
      data: {
        status: "APPROVED",
        approverId: session.userId,
        approvedAt: new Date(),
        adminId: session.userId,
        adminApprovedAt: new Date(),
        rejectionReason: null,
        rejectedById: null,
        rejectedAt: null,
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true, email: true } },
        admin: { select: { id: true, name: true, email: true } },
      },
    });

    await logActivity({
      userId: session.userId,
      action: "SAMPLE_APPROVED",
      module: "SAMPLES",
      description: `Approved sample request "${sample.itemName}" for ${sample.customerName}.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(updated, "Sample request approved successfully!");
  } catch (error) {
    console.error("POST /api/samples/[id]/action error:", error);
    return errorResponse("Failed to process approval action", 500);
  }
}

