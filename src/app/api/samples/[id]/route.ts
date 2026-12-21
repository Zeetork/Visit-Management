import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const updateSampleSchema = z.object({
  customerName: z.string().min(1, "Customer Name is required"),
  customerId: z.string().optional().nullable(),
  customerCategory: z.string().optional().nullable(),
  customerPotential: z.string().optional().nullable(),
  itemName: z.string().min(1, "Item Name is required"),
  itemDescription: z.string().optional().nullable(),
  itemQty: z.coerce.number().int().min(1, "Quantity must be at least 1").default(1),
  productValue: z.coerce.number().min(0, "Product value must be 0 or more").default(0),
  sampleType: z.enum(["FREE_SAMPLE", "RETURN_SAMPLE", "INVOICE_SAMPLE"]).default("FREE_SAMPLE"),
  companyId: z.string().optional().nullable(),
  resubmit: z.boolean().optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const { id } = await params;
    const sample = await prisma.sampleProduct.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true, email: true, role: true } },
        approver: { select: { id: true, name: true, email: true, role: true } },
        admin: { select: { id: true, name: true, email: true, role: true } },
        rejectedBy: { select: { id: true, name: true, email: true, role: true } },
        company: { select: { id: true, name: true, code: true } },
      },
    });

    if (!sample) return errorResponse("Sample not found", 404);

    return successResponse(sample, "Sample retrieved successfully");
  } catch (error) {
    console.error("GET /api/samples/[id] error:", error);
    return errorResponse("Failed to fetch sample", 500);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const { id } = await params;
    const sample = await prisma.sampleProduct.findUnique({ where: { id } });
    if (!sample) return errorResponse("Sample not found", 404);

    const isSystemAdmin =
      session.role?.toUpperCase() === "ADMIN" || session.permissions?.includes("*");
    const isCreator = sample.createdById === session.userId;
    const canManage = hasPermission(session, "samples.manage");

    if (!isSystemAdmin && !isCreator && !canManage) {
      return errorResponse("Forbidden: You do not have permission to edit this sample request", 403);
    }

    const body = await req.json();
    const parsed = updateSampleSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Validation error", 400, parsed.error.format());
    }

    const data = parsed.data;

    const updateFields: any = {
      customerName: data.customerName,
      customerId: data.customerId || null,
      customerCategory: data.customerCategory || null,
      customerPotential: data.customerPotential || null,
      itemName: data.itemName,
      itemDescription: data.itemDescription || null,
      itemQty: data.itemQty,
      productValue: data.productValue,
      sampleType: data.sampleType,
      companyId: data.companyId || null,
    };

    // If resubmitting a rejected request
    if (data.resubmit && sample.status === "REJECTED") {
      updateFields.status = "PENDING_APPROVER";
      updateFields.rejectionReason = null;
      updateFields.rejectedById = null;
      updateFields.rejectedAt = null;
      updateFields.approverId = null;
      updateFields.approvedAt = null;
      updateFields.adminId = null;
      updateFields.adminApprovedAt = null;
    }

    const updated = await prisma.sampleProduct.update({
      where: { id },
      data: updateFields,
      include: {
        createdBy: { select: { id: true, name: true, email: true, role: true } },
        approver: { select: { id: true, name: true, email: true, role: true } },
        admin: { select: { id: true, name: true, email: true, role: true } },
        rejectedBy: { select: { id: true, name: true, email: true, role: true } },
        company: { select: { id: true, name: true, code: true } },
      },
    });

    await logActivity({
      userId: session.userId,
      action: data.resubmit ? "SAMPLE_RESUBMITTED" : "SAMPLE_UPDATED",
      module: "SAMPLES",
      description: `${data.resubmit ? "Resubmitted" : "Updated"} sample request "${updated.itemName}" for ${updated.customerName}.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(updated, "Sample product updated successfully");
  } catch (error) {
    console.error("PUT /api/samples/[id] error:", error);
    return errorResponse("Failed to update sample", 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const { id } = await params;
    const sample = await prisma.sampleProduct.findUnique({ where: { id } });
    if (!sample) return errorResponse("Sample not found", 404);

    const isSystemAdmin =
      session.role?.toUpperCase() === "ADMIN" || session.permissions?.includes("*");
    const isCreator = sample.createdById === session.userId;
    const canManage = hasPermission(session, "samples.manage");

    if (!isSystemAdmin && !isCreator && !canManage) {
      return errorResponse("Forbidden: You cannot delete this sample request", 403);
    }

    await prisma.sampleProduct.delete({ where: { id } });

    await logActivity({
      userId: session.userId,
      action: "SAMPLE_DELETED",
      module: "SAMPLES",
      description: `Deleted sample request "${sample.itemName}" for ${sample.customerName}.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(null, "Sample request deleted successfully");
  } catch (error) {
    console.error("DELETE /api/samples/[id] error:", error);
    return errorResponse("Failed to delete sample", 500);
  }
}
