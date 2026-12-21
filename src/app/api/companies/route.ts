import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope");

    const canSeeAllCompanies =
      scope === "all" ||
      session.role?.toUpperCase() === "ADMIN" ||
      session.permissions?.includes("*") ||
      hasPermission(session, "users.manage") ||
      hasPermission(session, "customers.view_all") ||
      hasPermission(session, "visits.view_all");

    if (!canSeeAllCompanies) {
      let empId = session.employeeId;
      if (!empId) {
        const emp = await prisma.employee.findUnique({ where: { userId: session.userId } });
        if (emp) empId = emp.id;
      }

      if (empId) {
        const assigned = await prisma.employeeCompany.findMany({
          where: {
            employeeId: empId,
            status: "ACTIVE",
            company: { status: "ACTIVE" },
          },
          include: { company: true },
          orderBy: { company: { name: "asc" } },
        });

        if (assigned.length > 0) {
          return successResponse(
            assigned.map((a) => a.company),
            "Assigned companies retrieved successfully"
          );
        }
      }
    }

    const companies = await prisma.company.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
    });

    return successResponse(companies, "Companies retrieved successfully");
  } catch (error) {
    console.error("GET /api/companies error:", error);
    return errorResponse("Failed to fetch companies", 500);
  }
}
