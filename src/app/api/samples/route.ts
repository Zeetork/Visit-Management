import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const createSampleSchema = z.object({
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
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";
    const sampleType = searchParams.get("sampleType")?.trim() || "";

    const whereClause: any = {};

    if (status && status !== "ALL") {
      whereClause.status = status;
    }

    if (sampleType && sampleType !== "ALL") {
      whereClause.sampleType = sampleType;
    }

    if (search) {
      whereClause.OR = [
        { customerName: { contains: search, mode: "insensitive" } },
        { itemName: { contains: search, mode: "insensitive" } },
        { itemDescription: { contains: search, mode: "insensitive" } },
        { customerCategory: { contains: search, mode: "insensitive" } },
        { createdBy: { name: { contains: search, mode: "insensitive" } } },
      ];
    }

    const samples = await prisma.sampleProduct.findMany({
      where: whereClause,
      include: {
        createdBy: {
          select: { id: true, name: true, email: true, role: true, roleId: true },
        },
        approver: {
          select: { id: true, name: true, email: true, role: true },
        },
        admin: {
          select: { id: true, name: true, email: true, role: true },
        },
        rejectedBy: {
          select: { id: true, name: true, email: true, role: true },
        },
        company: {
          select: { id: true, name: true, code: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Determine current user permissions & roles via RBAC
    const userRole = (session.role || "").toUpperCase();
    const isSystemAdmin = userRole === "ADMIN" || session.permissions?.includes("*");

    const canApprove =
      isSystemAdmin ||
      hasPermission(session, "samples.approve") ||
      hasPermission(session, "samples.approve_level1") ||
      hasPermission(session, "samples.approve_level2");

    const canCreate =
      isSystemAdmin || hasPermission(session, "samples.create");

    return successResponse(
      {
        samples,
        capabilities: {
          canCreate,
          canApprove,
          canApproveApproverStage: canApprove,
          canApproveAdminStage: canApprove,
          isSystemAdmin,
          currentUserId: session.userId,
        },
      },
      "Samples retrieved successfully"
    );
  } catch (error) {
    console.error("GET /api/samples error:", error);
    return errorResponse("Failed to fetch sample products", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const isSystemAdmin =
      session.role?.toUpperCase() === "ADMIN" || session.permissions?.includes("*");
    const canCreate = isSystemAdmin || hasPermission(session, "samples.create");

    if (!canCreate) {
      return errorResponse("Forbidden: You do not have permission to create sample requests", 403);
    }

    const body = await req.json();
    const parsed = createSampleSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Validation error", 400, parsed.error.format());
    }

    const data = parsed.data;

    const sample = await prisma.sampleProduct.create({
      data: {
        customerName: data.customerName,
        customerId: data.customerId || null,
        customerCategory: data.customerCategory || null,
        customerPotential: data.customerPotential || null,
        itemName: data.itemName,
        itemDescription: data.itemDescription || null,
        itemQty: data.itemQty,
        productValue: data.productValue,
        sampleType: data.sampleType,
        status: "PENDING_APPROVER",
        createdById: session.userId,
        companyId: data.companyId || null,
      },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true, role: true },
        },
        company: {
          select: { id: true, name: true },
        },
      },
    });

    await logActivity({
      userId: session.userId,
      action: "SAMPLE_CREATED",
      module: "SAMPLES",
      description: `Created sample product request "${sample.itemName}" (Qty: ${sample.itemQty}) for ${sample.customerName}.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(sample, "Sample product request submitted successfully");
  } catch (error) {
    console.error("POST /api/samples error:", error);
    return errorResponse("Failed to create sample product request", 500);
  }
}

