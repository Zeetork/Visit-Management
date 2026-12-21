import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";
import { VISIT_TYPES } from "@/lib/dropdownOptions";
import { z } from "zod";

const visitTypeValues = VISIT_TYPES.map((t) => t.value) as [string, ...string[]];

const bulkVisitItemSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  locationId: z.string().min(1, "Location is required"),
  contactId: z.string().min(1, "Contact is required"),
  companyId: z.string().min(1, "Company is required"),
  visitDate: z.string().min(1, "Visit date is required"),
  visitTime: z.string().optional().nullable(),
  visitType: z.enum(visitTypeValues).default("COLD_VISIT"),
  location: z.string().min(1, "Location address is required"),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  status: z.enum(["COMPLETED", "PENDING", "CANCELLED"]).default("COMPLETED"),
  visitReport: z.string().optional().nullable(),
  nextFollowupDate: z.string().optional().nullable(),
  attachment: z.string().optional().nullable(),
  employeeId: z.string().optional().nullable(),
});

const bulkCreateVisitSchema = z.object({
  visits: z.array(bulkVisitItemSchema).min(1, "At least one visit is required"),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    if (!hasPermission(session, "visits.create")) {
      return errorResponse("Forbidden: Permission to create visits required", 403);
    }

    const body = await req.json();
    const parsed = bulkCreateVisitSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Validation error", 400, parsed.error.format());
    }

    const { visits } = parsed.data;

    const canAssignAnyEmployee = hasPermission(session, "visits.view_all");
    let sessionEmpId = session.employeeId;
    if (!sessionEmpId) {
      const emp = await prisma.employee.findUnique({ where: { userId: session.userId } });
      if (emp) sessionEmpId = emp.id;
    }

    if (!canAssignAnyEmployee && !sessionEmpId) {
      return errorResponse("Your employee profile is missing. Cannot record visits.", 403);
    }

    // Collect IDs for efficient batch prefetching
    const customerIds = Array.from(new Set(visits.map((v) => v.customerId)));
    const locationIds = Array.from(new Set(visits.map((v) => v.locationId)));
    const contactIds = Array.from(new Set(visits.map((v) => v.contactId)));
    const companyIds = Array.from(new Set(visits.map((v) => v.companyId)));
    const employeeIds = Array.from(
      new Set(
        visits
          .map((v) => v.employeeId)
          .filter((id): id is string => Boolean(id))
      )
    );

    const [customers, locations, contacts, companies, employees] = await Promise.all([
      prisma.customer.findMany({
        where: { id: { in: customerIds } },
        include: { assignments: true },
      }),
      prisma.location.findMany({
        where: { id: { in: locationIds } },
      }),
      prisma.contact.findMany({
        where: { id: { in: contactIds } },
      }),
      prisma.company.findMany({
        where: { id: { in: companyIds } },
      }),
      prisma.employee.findMany({
        where: {
          id: {
            in: sessionEmpId ? [...employeeIds, sessionEmpId] : employeeIds,
          },
        },
      }),
    ]);

    const customerMap = new Map(customers.map((c) => [c.id, c]));
    const locationMap = new Map(locations.map((l) => [l.id, l]));
    const contactMap = new Map(contacts.map((c) => [c.id, c]));
    const companyMap = new Map(companies.map((c) => [c.id, c]));
    const employeeMap = new Map(employees.map((e) => [e.id, e]));

    // Validate each row
    const itemsToCreate: Array<{
      customerId: string;
      locationId: string;
      contactId: string;
      companyId: string;
      employeeId: string;
      visitDate: Date;
      visitTime: string | null;
      visitType: string;
      location: string;
      latitude: number | null;
      longitude: number | null;
      status: string;
      visitReport: string | null;
      nextFollowupDate: Date | null;
      attachment: string | null;
    }> = [];

    for (let i = 0; i < visits.length; i++) {
      const v = visits[i];
      const rowNum = i + 1;

      const customer = customerMap.get(v.customerId);
      if (!customer) {
        return errorResponse(`Row ${rowNum}: Customer not found`, 404);
      }

      const location = locationMap.get(v.locationId);
      if (!location) {
        return errorResponse(`Row ${rowNum}: Location not found for customer "${customer.name}"`, 404);
      }
      if (location.customerId !== v.customerId) {
        return errorResponse(`Row ${rowNum}: Location "${location.name}" does not belong to customer "${customer.name}"`, 400);
      }

      const contact = contactMap.get(v.contactId);
      if (!contact) {
        return errorResponse(`Row ${rowNum}: Contact not found for customer "${customer.name}"`, 404);
      }
      if (contact.customerId !== v.customerId) {
        return errorResponse(`Row ${rowNum}: Contact "${contact.name}" does not belong to customer "${customer.name}"`, 400);
      }
      if (contact.locationId !== v.locationId) {
        return errorResponse(`Row ${rowNum}: Contact "${contact.name}" is not associated with location "${location.name}"`, 400);
      }

      if (!companyMap.has(v.companyId)) {
        return errorResponse(`Row ${rowNum}: Selected company profile is invalid`, 400);
      }

      let targetEmpId = v.employeeId;
      if (!targetEmpId || !canAssignAnyEmployee) {
        targetEmpId = sessionEmpId;
      }

      if (!targetEmpId) {
        const assignment = customer.assignments.find((a) => a.companyId === v.companyId);
        if (assignment) {
          targetEmpId = assignment.employeeId;
        }
      }

      if (!targetEmpId || !employeeMap.has(targetEmpId)) {
        // Double check in DB if not in prefetched map
        if (targetEmpId) {
          const empExists = await prisma.employee.findUnique({ where: { id: targetEmpId } });
          if (!empExists) {
            return errorResponse(`Row ${rowNum}: Assigned representative does not exist`, 400);
          }
          employeeMap.set(targetEmpId, empExists);
        } else {
          return errorResponse(
            `Row ${rowNum}: Could not determine assigned employee for "${customer.name}". Please ensure representative or assignment is set.`,
            400
          );
        }
      }

      itemsToCreate.push({
        customerId: v.customerId,
        locationId: v.locationId,
        contactId: v.contactId,
        companyId: v.companyId,
        employeeId: targetEmpId,
        visitDate: new Date(v.visitDate),
        visitTime: v.visitTime || null,
        visitType: v.visitType,
        location: v.location,
        latitude: v.latitude || null,
        longitude: v.longitude || null,
        status: v.status,
        visitReport: v.visitReport || null,
        nextFollowupDate: v.nextFollowupDate ? new Date(v.nextFollowupDate) : null,
        attachment: v.attachment || null,
      });
    }

    // Perform database transaction
    const createdVisits = await prisma.$transaction(async (tx) => {
      const results = [];
      for (const item of itemsToCreate) {
        const created = await tx.visit.create({
          data: item,
          include: {
            customer: {
              select: {
                id: true,
                name: true,
                companyName: true,
              },
            },
            company: { select: { id: true, name: true } },
            customerLocation: { select: { id: true, name: true } },
            contact: { select: { id: true, name: true } },
            employee: {
              include: { user: { select: { name: true, email: true } } },
            },
          },
        });
        results.push(created);
      }
      return results;
    });

    await logActivity({
      userId: session.userId,
      companyId: itemsToCreate[0]?.companyId || undefined,
      module: "VISIT",
      action: "VISIT_BULK_ADDED",
      description: `Bulk recorded ${createdVisits.length} field visits.`,
      ipAddress: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(
      createdVisits,
      `Successfully recorded ${createdVisits.length} visits`,
      201
    );
  } catch (error) {
    console.error("POST /api/visits/bulk error:", error);
    return errorResponse("Failed to record bulk visits", 500);
  }
}
