import { NextRequest } from "next/server";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const updateRoleSchema = z.object({
  name: z.string().min(2, "Role name must be at least 2 characters").optional(),
  description: z.string().optional().nullable(),
  permissions: z.array(z.string()).optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || (!hasPermission(session, "roles.manage") && !hasPermission(session, "users.manage"))) {
      return errorResponse("Forbidden", 403);
    }

    const { id } = await params;
    const role = await prisma.role.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            status: true,
            employee: {
              select: {
                id: true,
                designation: true,
                department: true,
              },
            },
          },
        },
        _count: {
          select: { users: true },
        },
      },
    });

    if (!role) {
      return errorResponse("Role not found", 404);
    }

    return successResponse(role, "Role details retrieved successfully");
  } catch (error) {
    console.error("GET /api/roles/[id] error:", error);
    return errorResponse("Failed to fetch role", 500);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || !hasPermission(session, "roles.manage")) {
      return errorResponse("Forbidden: Role management permission required", 403);
    }

    const { id } = await params;
    const role = await prisma.role.findUnique({ where: { id } });

    if (!role) {
      return errorResponse("Role not found", 404);
    }

    const body = await req.json();
    const parsed = updateRoleSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Validation error", 400, parsed.error.format());
    }

    const { name, description, permissions } = parsed.data;

    // Check name uniqueness if changed
    if (name && name.trim().toLowerCase() !== role.name.toLowerCase()) {
      if (role.isSystem) {
        return errorResponse("System role name cannot be modified", 400);
      }
      const existing = await prisma.role.findFirst({
        where: {
          name: { equals: name.trim(), mode: "insensitive" },
          id: { not: id },
        },
      });
      if (existing) {
        return errorResponse(`A role with name "${name}" already exists`, 400);
      }
    }

    const updatedRole = await prisma.role.update({
      where: { id },
      data: {
        name: role.isSystem ? role.name : (name ? name.trim() : role.name),
        description: description !== undefined ? description?.trim() || null : role.description,
        permissions: permissions !== undefined ? permissions : role.permissions,
      },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    // If role name changed, update corresponding user.role strings for backward compatibility
    if (name && name.trim() !== role.name) {
      await prisma.user.updateMany({
        where: { roleId: id },
        data: { role: name.trim() },
      });
    }

    await logActivity({
      userId: session.userId,
      action: "ROLE_UPDATED",
      description: `Updated role "${updatedRole.name}".`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(updatedRole, "Role updated successfully");
  } catch (error) {
    console.error("PUT /api/roles/[id] error:", error);
    return errorResponse("Failed to update role", 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || !hasPermission(session, "roles.manage")) {
      return errorResponse("Forbidden: Role management permission required", 403);
    }

    const { id } = await params;
    const role = await prisma.role.findUnique({
      where: { id },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    if (!role) {
      return errorResponse("Role not found", 404);
    }

    if (role.isSystem) {
      return errorResponse("System roles (such as Admin, Manager, Employee) cannot be deleted", 400);
    }

    if (role._count.users > 0) {
      return errorResponse(
        `Cannot delete role "${role.name}" because it is currently assigned to ${role._count.users} user(s). Please reassign them first.`,
        400
      );
    }

    await prisma.role.delete({ where: { id } });

    await logActivity({
      userId: session.userId,
      action: "ROLE_DELETED",
      description: `Deleted role "${role.name}".`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(null, "Role deleted successfully");
  } catch (error) {
    console.error("DELETE /api/roles/[id] error:", error);
    return errorResponse("Failed to delete role", 500);
  }
}

