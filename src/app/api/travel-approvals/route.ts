import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { sendTravelSubmittedEmail } from "@/lib/email";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const createTravelSchema = z.object({
  companyId: z.string().min(1, "Company is required"),
  fromDate: z.string().min(1, "From date is required"),
  toDate: z.string().min(1, "To date is required"),
  purpose: z.string().min(1, "Travel purpose is required"),
  location: z.string().min(1, "Location is required"),
  transportMode: z.string().min(1, "Mode of transport is required"),
  customerName: z.string().min(1, "Customer name is required"),
  jobRefNumber: z.string().optional().nullable(),
  advanceRequired: z.boolean().default(false),
  advanceAmount: z.union([z.number(), z.string()]).optional().nullable(),
  visitDetails: z.string().optional().nullable(),
  action: z.enum(["DRAFT", "SUBMIT"]).default("DRAFT"),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const canView =
      hasPermission(session, "travel.view") ||
      hasPermission(session, "travel.create") ||
      hasPermission(session, "travel.approve");

    if (!canView) {
      return errorResponse("Forbidden: Permission to view travel requests required", 403);
    }

    const canApprove = hasPermission(session, "travel.approve");
    const canCreate = hasPermission(session, "travel.create");
    const canEdit = hasPermission(session, "travel.edit");
    const canDelete = hasPermission(session, "travel.delete");

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "";

    const scopeWhere: any = {};
    if (canApprove) {
      // Approvers see all non-draft requests + their own drafts
      scopeWhere.OR = [
        { createdById: session.userId },
        { status: { not: "DRAFT" } },
      ];
    } else {
      scopeWhere.createdById = session.userId;
    }

    const whereClause: any = { ...scopeWhere };
    if (status && status !== "ALL") {
      whereClause.status = status;
    }

    const [requests, allScopedStatuses] = await Promise.all([
      prisma.travelRequest.findMany({
        where: whereClause,
        include: {
          company: { select: { id: true, name: true, code: true } },
          employee: { select: { id: true, department: true, designation: true } },
          createdBy: { select: { id: true, name: true, email: true } },
          approver: { select: { id: true, name: true, email: true } },
          rejectedBy: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.travelRequest.findMany({
        where: scopeWhere,
        select: { status: true },
      }),
    ]);

    const counts = {
      total: allScopedStatuses.length,
      draft: allScopedStatuses.filter((r) => r.status === "DRAFT").length,
      pending: allScopedStatuses.filter((r) => r.status === "PENDING_APPROVAL").length,
      approved: allScopedStatuses.filter((r) => r.status === "APPROVED").length,
      rejected: allScopedStatuses.filter((r) => r.status === "REJECTED").length,
    };

    const userEmp = await prisma.employee.findUnique({
      where: { userId: session.userId },
      select: { id: true, department: true, designation: true },
    });

    return successResponse(
      {
        requests,
        counts,
        capabilities: {
          canCreate,
          canEdit,
          canDelete,
          canApprove,
          currentUserId: session.userId,
          employeeName: session.name,
          department: userEmp?.department || "Sales",
        },
      },
      "Travel requests retrieved successfully"
    );
  } catch (error) {
    console.error("GET /api/travel-approvals error:", error);
    return errorResponse("Failed to fetch travel requests", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    if (!hasPermission(session, "travel.create")) {
      return errorResponse("Forbidden: Permission to create travel requests required", 403);
    }

    const body = await req.json();
    const parsed = createTravelSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return errorResponse(firstIssue?.message || "Validation error", 400);
    }

    const data = parsed.data;
    if (data.advanceRequired && (!data.advanceAmount || Number(data.advanceAmount) <= 0)) {
      return errorResponse("Advance amount is required when Advance Required is Yes", 400);
    }

    let empId = session.employeeId;
    let empDept = "Sales";
    const emp = await prisma.employee.findUnique({
      where: { userId: session.userId },
      select: { id: true, department: true },
    });
    if (emp) {
      empId = emp.id;
      empDept = emp.department || "Sales";
    }
    if (!empId) {
      return errorResponse("Employee profile not found for current user", 400);
    }

    const isSubmit = data.action === "SUBMIT";

    const created = await prisma.travelRequest.create({
      data: {
        employeeId: empId,
        createdById: session.userId,
        companyId: data.companyId,
        fromDate: new Date(data.fromDate),
        toDate: new Date(data.toDate),
        purpose: data.purpose,
        location: data.location.trim(),
        transportMode: data.transportMode,
        customerName: data.customerName.trim(),
        jobRefNumber: data.jobRefNumber?.trim() || null,
        advanceRequired: data.advanceRequired,
        advanceAmount: data.advanceRequired ? Number(data.advanceAmount) || 0 : 0,
        visitDetails: data.visitDetails?.trim() || null,
        status: isSubmit ? "PENDING_APPROVAL" : "DRAFT",
        submittedAt: isSubmit ? new Date() : null,
      },
      include: {
        company: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    if (isSubmit) {
      await sendTravelSubmittedEmail({
        requestId: created.id,
        employeeName: created.createdBy.name,
        employeeEmail: created.createdBy.email,
        department: empDept,
        companyName: created.company.name,
        fromDate: data.fromDate,
        toDate: data.toDate,
        purpose: created.purpose,
        location: created.location,
        transportMode: created.transportMode,
        customerName: created.customerName,
        jobRefNumber: created.jobRefNumber,
        advanceRequired: created.advanceRequired,
        advanceAmount: created.advanceAmount,
        visitDetails: created.visitDetails,
      });
    }

    await logActivity({
      userId: session.userId,
      action: isSubmit ? "TRAVEL_SUBMITTED" : "TRAVEL_DRAFT_CREATED",
      module: "TRAVEL",
      description: `${isSubmit ? "Submitted" : "Saved draft"} travel request for ${created.customerName} (${data.fromDate} to ${data.toDate}).`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(
      created,
      isSubmit ? "Travel request submitted for approval" : "Travel request saved as draft",
      201
    );
  } catch (error) {
    console.error("POST /api/travel-approvals error:", error);
    return errorResponse("Failed to create travel request", 500);
  }
}

