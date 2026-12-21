import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";
import { sendVisitThankYouEmail } from "@/lib/email";
import { VISIT_TYPES } from "@/lib/dropdownOptions";
import { z } from "zod";

const visitTypeValues = VISIT_TYPES.map((t) => t.value) as [string, ...string[]];

const createVisitSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  locationId: z.string().min(1, "Location is required"),
  contactId: z.string().min(1, "Contact is required"),
  companyId: z.string().min(1, "Company is required"),
  visitDate: z.string().min(1, "Visit date is required"),
  visitTime: z.string().optional().nullable(),
  visitType: z.enum(visitTypeValues).default("COLD_VISIT"),
  location: z.string().min(1, "Location is required"),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  status: z.enum(["COMPLETED", "PENDING", "CANCELLED"]).default("COMPLETED"),
  visitReport: z.string().optional().nullable(),
  nextFollowupDate: z.string().optional().nullable(),
  attachment: z.string().optional().nullable(),
  employeeId: z.string().optional().nullable(),
  isJointVisit: z.boolean().optional().default(false),
  jointEmployeeId: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    if (!hasPermission(session, "visits.view") && !hasPermission(session, "visits.view_all")) {
      return errorResponse("Forbidden: You do not have permission to view visits", 403);
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const visitType = searchParams.get("visitType") || "";
    const customerId = searchParams.get("customerId") || searchParams.get("leadId") || "";
    const locationId = searchParams.get("locationId") || "";
    const companyId = searchParams.get("companyId") || "";
    const employeeIdParam = searchParams.get("employeeId") || "";
    const dateFrom = searchParams.get("dateFrom") || "";
    const dateTo = searchParams.get("dateTo") || "";

    const whereClause: Record<string, unknown> = {};

    const canViewAllVisits = hasPermission(session, "visits.view_all");
    if (!canViewAllVisits) {
      let empId = session.employeeId;
      if (!empId) {
        const emp = await prisma.employee.findUnique({ where: { userId: session.userId } });
        if (emp) empId = emp.id;
      }
      if (!empId) return errorResponse("Employee profile missing", 403);
      whereClause.OR = [{ employeeId: empId }, { jointEmployeeId: empId }];

      // Also restrict visits to the employee's assigned companies
      const assignedCompanies = await prisma.employeeCompany.findMany({
        where: { employeeId: empId, status: "ACTIVE" },
        select: { companyId: true },
      });
      const assignedCompanyIds = assignedCompanies.map((c) => c.companyId);
      if (assignedCompanyIds.length > 0) {
        if (companyId) {
          if (!assignedCompanyIds.includes(companyId)) {
            return successResponse([], "Visits retrieved successfully");
          }
          whereClause.companyId = companyId;
        } else {
          whereClause.companyId = { in: assignedCompanyIds };
        }
      } else if (companyId) {
        whereClause.companyId = companyId;
      }
    } else {
      if (employeeIdParam) {
        whereClause.employeeId = employeeIdParam;
      }
      if (companyId) {
        whereClause.companyId = companyId;
      }
    }

    if (customerId) whereClause.customerId = customerId;
    if (locationId) whereClause.locationId = locationId;
    if (status) whereClause.status = status;
    if (visitType) whereClause.visitType = visitType;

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

    const trimmedSearch = search.trim();
    if (trimmedSearch) {
      const searchOr = [
        { location: { contains: trimmedSearch, mode: "insensitive" as const } },
        { visitReport: { contains: trimmedSearch, mode: "insensitive" as const } },
        { customer: { name: { contains: trimmedSearch, mode: "insensitive" as const } } },
        { customer: { companyName: { contains: trimmedSearch, mode: "insensitive" as const } } },
        { employee: { user: { name: { contains: trimmedSearch, mode: "insensitive" as const } } } },
        { jointEmployee: { user: { name: { contains: trimmedSearch, mode: "insensitive" as const } } } },
      ];

      if (whereClause.OR) {
        whereClause.AND = [{ OR: whereClause.OR }, { OR: searchOr }];
        delete whereClause.OR;
      } else {
        whereClause.OR = searchOr;
      }
    }

    const visits = await prisma.visit.findMany({
      where: whereClause,
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            companyName: true,
            phone: true,
            email: true,
          },
        },
        company: { select: { id: true, name: true } },
        customerLocation: { select: { id: true, name: true, type: true } },
        contact: { select: { id: true, name: true, designation: true, mobile: true, email: true } },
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

    return successResponse(visits, "Visits retrieved successfully");
  } catch (error) {
    console.error("GET /api/visits error:", error);
    return errorResponse("Failed to fetch visits", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    if (!hasPermission(session, "visits.create")) {
      return errorResponse("Forbidden: Permission to create visits required", 403);
    }

    const body = await req.json();
    const parsed = createVisitSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Validation error", 400, parsed.error.format());
    }

    const data = parsed.data;

    // Fetch customer details
    const customer = await prisma.customer.findUnique({
      where: { id: data.customerId },
      include: { assignments: true }
    });

    if (!customer) return errorResponse("Customer not found", 404);

    const location = await prisma.location.findUnique({ where: { id: data.locationId } });
    if (!location) return errorResponse("Location not found", 404);
    if (location.customerId !== data.customerId) {
      return errorResponse("Location does not belong to the selected customer", 400);
    }

    const contact = await prisma.contact.findUnique({ 
      where: { id: data.contactId }
    });
    if (!contact) return errorResponse("Contact not found", 404);
    if (contact.customerId !== data.customerId) {
      return errorResponse("Contact does not belong to the selected customer", 400);
    }

    if (contact.locationId !== data.locationId) {
      return errorResponse("The selected contact is not associated with the selected location.", 400);
    }

    let targetEmployeeId = data.employeeId;

    // Default to the logged-in user creating the visit
    if (!targetEmployeeId || !hasPermission(session, "visits.view_all")) {
      let empId = session.employeeId;
      if (!empId) {
        const emp = await prisma.employee.findUnique({ where: { userId: session.userId } });
        if (emp) empId = emp.id;
      }
      if (empId) {
        targetEmployeeId = empId;
      }
    }

    if (!targetEmployeeId) {
      const assignment = customer.assignments.find(a => a.companyId === data.companyId);
      if (assignment) {
        targetEmployeeId = assignment.employeeId;
      }
    }

    if (!targetEmployeeId) {
      return errorResponse("Could not determine which employee this visit belongs to. Your employee profile may be missing.", 400);
    }

    const empExists = await prisma.employee.findUnique({ where: { id: targetEmployeeId } });
    if (!empExists) {
      return errorResponse("Assigned employee profile does not exist.", 400);
    }

    let resolvedJointEmployeeId: string | null = null;
    if (data.isJointVisit && data.jointEmployeeId) {
      if (data.jointEmployeeId === targetEmployeeId) {
        return errorResponse("Second sales person cannot be the same as the primary representative.", 400);
      }
      const jointEmp = await prisma.employee.findUnique({ where: { id: data.jointEmployeeId } });
      if (!jointEmp) {
        return errorResponse("Selected joint sales person does not exist.", 400);
      }
      resolvedJointEmployeeId = jointEmp.id;
    }

    const newVisit = await prisma.visit.create({
      data: {
        customerId: data.customerId,
        locationId: data.locationId,
        contactId: data.contactId,
        companyId: data.companyId,
        employeeId: targetEmployeeId,
        isJointVisit: Boolean(data.isJointVisit && resolvedJointEmployeeId),
        jointEmployeeId: resolvedJointEmployeeId,
        visitDate: new Date(data.visitDate),
        visitTime: data.visitTime || null,
        visitType: data.visitType,
        location: data.location,
        latitude: data.latitude || null,
        longitude: data.longitude || null,
        status: data.status,
        visitReport: data.visitReport || null,
        nextFollowupDate: data.nextFollowupDate ? new Date(data.nextFollowupDate) : null,
        attachment: data.attachment || null,
      },
      include: {
        customer: true,
        contact: true,
        company: { select: { name: true } },
        employee: {
          include: { user: { select: { name: true } } },
        },
      },
    });

    // if (contact.email && newVisit.status === "COMPLETED") {
      // NOTE: sendVisitThankYouEmail is just a stub imported above
      // sendVisitThankYouEmail({
      //   customerEmail: contact.email,
      //   customerName: contact.name,
      //   visitDate: newVisit.visitDate.toISOString().split("T")[0],
      //   visitType: newVisit.visitType.replace("_", " "),
      //   nextFollowupDate: newVisit.nextFollowupDate ? newVisit.nextFollowupDate.toISOString().split("T")[0] : "N/A",
      //   companyId: newVisit.companyId,
      //   companyName: newVisit.company.name,
      // }).catch((err: any) => console.error("Email send trigger error:", err));
    // }

    await logActivity({
      userId: session.userId,
      companyId: data.companyId,
      module: "VISIT",
      action: "VISIT_ADDED",
      description: `Added ${newVisit.visitType} visit for customer ${customer.name}.`,
      ipAddress: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(newVisit, "Visit recorded successfully", 201);
  } catch (error) {
    console.error("POST /api/visits error:", error);
    return errorResponse("Failed to record visit", 500);
  }
}
