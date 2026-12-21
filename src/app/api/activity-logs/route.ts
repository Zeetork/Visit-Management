import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    if (!hasPermission(session, "activity.view")) {
      return errorResponse("Forbidden: Permission to view activity logs required", 403);
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId") || "";
    const moduleFilter = searchParams.get("module") || "";
    const actionFilter = searchParams.get("action") || "";
    const dateFrom = searchParams.get("dateFrom") || "";
    const dateTo = searchParams.get("dateTo") || "";
    const search = (searchParams.get("search") || "").trim();
    const limit = Math.min(200, Math.max(10, Number(searchParams.get("limit")) || 100));

    const whereClause: any = {};

    if (userId) whereClause.userId = userId;
    whereClause.module = moduleFilter ? moduleFilter : { not: "AUTH" };
    if (actionFilter) {
      whereClause.action = { contains: actionFilter, mode: "insensitive" };
    }

    if (dateFrom || dateTo) {
      const dateFilter: Record<string, Date> = {};
      if (dateFrom) {
        const parsedFrom = new Date(dateFrom.includes("T") ? dateFrom : `${dateFrom}T00:00:00.000Z`);
        if (!isNaN(parsedFrom.getTime())) dateFilter.gte = parsedFrom;
      }
      if (dateTo) {
        const parsedTo = new Date(dateTo.includes("T") ? dateTo : `${dateTo}T23:59:59.999Z`);
        if (!isNaN(parsedTo.getTime())) dateFilter.lte = parsedTo;
      }
      if (Object.keys(dateFilter).length > 0) {
        whereClause.createdAt = dateFilter;
      }
    }

    if (search) {
      whereClause.OR = [
        { description: { contains: search, mode: "insensitive" } },
        { action: { contains: search, mode: "insensitive" } },
        { user: { name: { contains: search, mode: "insensitive" } } },
        { user: { email: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [logs, users] = await Promise.all([
      prisma.activityLog.findMany({
        where: whereClause,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              roleRef: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.user.findMany({
        where: { status: "ACTIVE" },
        select: { id: true, name: true, email: true, role: true },
        orderBy: { name: "asc" },
      }),
    ]);

    // Compute usage frequency summary for the current date window (excluding AUTH)
    const summaryWhere: any = {
      module: moduleFilter ? moduleFilter : { not: "AUTH" },
    };
    if (whereClause.createdAt) summaryWhere.createdAt = whereClause.createdAt;

    const allPeriodLogs = await prisma.activityLog.findMany({
      where: summaryWhere,
      select: {
        userId: true,
        action: true,
        module: true,
        durationSeconds: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const summaryMap = new Map<
      string,
      {
        userId: string;
        name: string;
        email: string;
        totalActions: number;
        totalDurationSeconds: number;
        visitsLogged: number;
        customersAdded: number;
        travelRequests: number;
        lastActiveAt: string;
      }
    >();

    for (const log of allPeriodLogs) {
      if (!log.userId || !log.user) continue;
      let entry = summaryMap.get(log.userId);
      if (!entry) {
        entry = {
          userId: log.userId,
          name: log.user.name,
          email: log.user.email,
          totalActions: 0,
          totalDurationSeconds: 0,
          visitsLogged: 0,
          customersAdded: 0,
          travelRequests: 0,
          lastActiveAt: log.createdAt.toISOString(),
        };
        summaryMap.set(log.userId, entry);
      }

      entry.totalActions += 1;
      entry.totalDurationSeconds += log.durationSeconds || 0;
      const act = log.action.toUpperCase();
      if (act === "VISIT_CREATED" || act === "VISIT_ADDED" || act === "BULK_VISITS_CREATED") entry.visitsLogged += 1;
      if (act === "CUSTOMER_CREATED" || act === "CUSTOMER_BULK_UPLOAD") entry.customersAdded += 1;
      if (act.startsWith("TRAVEL_")) entry.travelRequests += 1;
    }

    const userSummary = Array.from(summaryMap.values()).sort(
      (a, b) => b.totalActions - a.totalActions
    );

    return successResponse(
      {
        logs,
        userSummary,
        users,
      },
      "Activity logs retrieved successfully"
    );
  } catch (error) {
    console.error("GET /api/activity-logs error:", error);
    return errorResponse("Failed to fetch activity logs", 500);
  }
}

