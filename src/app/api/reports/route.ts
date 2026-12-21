import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return errorResponse("Unauthorized", 401);
    }

    if (!hasPermission(session, "reports.view")) {
      return errorResponse("Forbidden: Permission to view reports required", 403);
    }

    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId") || "";
    const customerId = searchParams.get("customerId") || searchParams.get("leadId") || "";
    const companyId = searchParams.get("companyId") || "";
    const visitType = searchParams.get("visitType") || "";
    const visitStatus = searchParams.get("visitStatus") || "";
    const assignmentStatus = searchParams.get("assignmentStatus") || "";
    const dateFrom = searchParams.get("dateFrom") || "";
    const dateTo = searchParams.get("dateTo") || "";
    const segment = searchParams.get("segment") || "";
    const type = searchParams.get("type") || "";

    const whereClause: Record<string, unknown> = {};

    const canViewAll =
      session.role?.toUpperCase() === "ADMIN" ||
      session.permissions?.includes("*") ||
      hasPermission(session, "reports.view_all") ||
      hasPermission(session, "visits.view_all");

    if (!canViewAll) {
      let empId = session.employeeId;
      if (!empId) {
        const emp = await prisma.employee.findUnique({ where: { userId: session.userId } });
        if (emp) empId = emp.id;
      }
      if (!empId) {
        return errorResponse("Employee profile not found. Cannot view personal reports.", 403);
      }
      whereClause.OR = [{ employeeId: empId }, { jointEmployeeId: empId }];
    } else if (employeeId) {
      whereClause.OR = [{ employeeId }, { jointEmployeeId: employeeId }];
    }
    if (customerId) whereClause.customerId = customerId;
    if (companyId) whereClause.companyId = companyId;
    if (visitType) whereClause.visitType = visitType;
    if (visitStatus) whereClause.status = visitStatus;

    if (segment || type) {
      whereClause.customer = {
        ...(segment ? { companyName: segment } : {}),
        ...(type ? { industry: type } : {}),
      };
    }

    if (dateFrom || dateTo) {
      const dateFilter: Record<string, Date> = {};
      if (dateFrom) {
        const parsedFrom = new Date(dateFrom.includes("T") ? dateFrom : `${dateFrom}T00:00:00.000Z`);
        if (!isNaN(parsedFrom.getTime())) {
          dateFilter.gte = parsedFrom;
        }
      }
      if (dateTo) {
        const parsedTo = new Date(dateTo.includes("T") ? dateTo : `${dateTo}T23:59:59.999Z`);
        if (!isNaN(parsedTo.getTime())) {
          dateFilter.lte = parsedTo;
        }
      }
      if (Object.keys(dateFilter).length > 0) {
        whereClause.visitDate = dateFilter;
      }
    }

    const visits = await prisma.visit.findMany({
      where: whereClause,
      include: {
        customer: {
          select: {
            name: true,
            companyName: true,
            industry: true,
            phone: true,
            email: true,
          },
        },
        company: { select: { name: true } },
        employee: {
          include: {
            user: { select: { name: true, email: true } },
          },
        },
        jointEmployee: {
          include: {
            user: { select: { name: true, email: true } },
          },
        },
      },
      orderBy: { visitDate: "desc" },
    });

    // Compute summary metrics
    const totalVisits = visits.length;
    const completedVisits = visits.filter((v) => v.status === "COMPLETED").length;
    const pendingVisits = visits.filter((v) => v.status === "PENDING").length;
    const cancelledVisits = visits.filter((v) => v.status === "CANCELLED").length;

    return successResponse(
      {
        summary: {
          totalVisits,
          completedVisits,
          pendingVisits,
          cancelledVisits,
        },
        visits,
        canViewAll,
      },
      "Reports generated successfully"
    );
  } catch (error) {
    console.error("GET /api/reports error:", error);
    return errorResponse("Failed to generate report", 500);
  }
}
