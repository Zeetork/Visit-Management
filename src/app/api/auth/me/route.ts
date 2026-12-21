import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return errorResponse("Unauthorized", 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        roleId: true,
        roleRef: {
          select: {
            id: true,
            name: true,
            description: true,
            permissions: true,
            isSystem: true,
          },
        },
        status: true,
        createdAt: true,
        employee: {
          select: {
            id: true,
            designation: true,
            department: true,
            status: true,
          },
        },
      },
    });

    if (!user) {
      return errorResponse("User not found", 404);
    }

    const roleName = user.roleRef?.name || user.role;
    const permissions =
      user.roleRef?.permissions && user.roleRef.permissions.length > 0
        ? user.roleRef.permissions
        : user.role === "ADMIN"
        ? ["*"]
        : [];

    return successResponse(
      {
        ...user,
        role: roleName,
        permissions,
      },
      "Current user session"
    );
  } catch (error) {
    console.error("GET /api/auth/me Error:", error);
    return errorResponse("Internal server error", 500);
  }
}
