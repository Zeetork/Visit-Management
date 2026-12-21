import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/logger";
import * as XLSX from "xlsx";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session, "reports.export") && !hasPermission(session, "reports.view")) {
      return NextResponse.json({ success: false, message: "Forbidden: Permission to export reports required" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format") || "csv"; // csv or excel
    const employeeId = searchParams.get("employeeId") || "";
    const customerId = searchParams.get("customerId") || searchParams.get("leadId") || "";
    const companyId = searchParams.get("companyId") || "";
    const visitType = searchParams.get("visitType") || "";
    const visitStatus = searchParams.get("visitStatus") || "";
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
        return NextResponse.json(
          { success: false, message: "Employee profile not found. Cannot export personal reports." },
          { status: 403 }
        );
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
        customer: true,
        company: true,
        employee: {
          include: { user: { select: { name: true, email: true } } },
        },
        jointEmployee: {
          include: { user: { select: { name: true, email: true } } },
        },
      },
      orderBy: { visitDate: "desc" },
    });

    const exportRows = visits.map((v) => {
      const isJoint = Boolean(v.isJointVisit && v.jointEmployee?.user?.name);
      const repNames = isJoint
        ? `${v.employee.user.name}, ${v.jointEmployee?.user?.name}`
        : v.employee.user.name;

      return {
        "Visit ID": v.id,
        "Visit Date": v.visitDate.toISOString().split("T")[0],
        "Visit Time": v.visitTime || "N/A",
        "Customer Name": v.customer.name,
        "Customer Company": v.customer.companyName || "N/A",
        "Assigned Company": v.company.name,
        "Visit Mode": isJoint ? "Joint Visit" : "Solo Visit",
        "Employee": repNames,
        "Joint Representative": isJoint ? (v.jointEmployee?.user?.name || "-") : "-",
        "Visit Type": v.visitType.replace("_", " "),
        "Visit Status": v.status,
        "Location": v.location || "N/A",
        "Next Follow-up": v.nextFollowupDate ? v.nextFollowupDate.toISOString().split("T")[0] : "N/A",
        "Report": v.visitReport || "N/A",
      };
    });

    await logActivity({
      userId: session.userId,
      action: "REPORT_EXPORTED",
      module: "REPORTS",
      description: `Exported ${visits.length} visit records as ${format.toUpperCase()}.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    if (format === "excel") {
      const worksheet = XLSX.utils.json_to_sheet(exportRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Customer Visits");

      const buf = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename=customer_visits_report_${Date.now()}.xlsx`,
        },
      });
    } else {
      // Default CSV format
      const worksheet = XLSX.utils.json_to_sheet(exportRows);
      const csvOutput = XLSX.utils.sheet_to_csv(worksheet);

      return new NextResponse(csvOutput, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename=customer_visits_report_${Date.now()}.csv`,
        },
      });
    }
  } catch (error) {
    console.error("GET /api/reports/export Error:", error);
    return NextResponse.json({ success: false, message: "Export failed" }, { status: 500 });
  }
}
