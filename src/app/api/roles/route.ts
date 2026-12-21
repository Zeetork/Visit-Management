import { NextRequest } from "next/server";
import { getSessionUser, hasPermission, ALL_PERMISSIONS } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const createRoleSchema = z.object({
  name: z.string().min(2, "Role name must be at least 2 characters"),
  description: z.string().optional().nullable(),
  permissions: z.array(z.string()).default([]),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return errorResponse("Unauthorized", 401);
    }

    if (!hasPermission(session, "roles.manage") && !hasPermission(session, "users.manage")) {
      return errorResponse("Forbidden: You do not have permission to view roles", 403);
    }

    const roles = await prisma.role.findMany({
      include: {
        _count: {
          select: { users: true },
        },
      },
      orderBy: [
        { isSystem: "desc" },
        { name: "asc" },
      ],
    });

    return successResponse(
      {
        roles,
        availablePermissions: ALL_PERMISSIONS,
      },
      "Roles retrieved successfully"
    );
  } catch (error) {
    console.error("GET /api/roles error:", error);
    return errorResponse("Failed to fetch roles", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session || !hasPermission(session, "roles.manage")) {
      return errorResponse("Forbidden: Role management permission required", 403);
    }

    const body = await req.json();
    const parsed = createRoleSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Validation error", 400, parsed.error.format());
    }

    const { name, description, permissions } = parsed.data;

    const existingRole = await prisma.role.findFirst({
      where: {
        name: {
          equals: name.trim(),
          mode: "insensitive",
        },
      },
    });

    if (existingRole) {
      return errorResponse(`A role with name "${name}" already exists`, 400);
    }

    const newRole = await prisma.role.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        permissions,
        isSystem: false,
      },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    await logActivity({
      userId: session.userId,
      action: "ROLE_CREATED",
      description: `Created new role "${newRole.name}" with ${permissions.length} permissions.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(newRole, "Role created successfully", 201);
  } catch (error) {
    console.error("POST /api/roles error:", error);
    return errorResponse("Failed to create role", 500);
  }
}

