import { NextRequest } from "next/server";
import { getSessionUser, hashPassword, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const createEmployeeSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().optional().nullable(),
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  phone: z.string().optional().nullable(),
  roleId: z.string().optional().nullable(),
  department: z.string().optional().nullable(),
  designation: z.string().optional().nullable(),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  companyAssignments: z
    .array(
      z.object({
        companyId: z.string().min(1),
        target: z.union([z.number(), z.string()]).optional().nullable(),
      })
    )
    .optional(),
  truflowTarget: z.union([z.number(), z.string()]).optional().nullable(),
  zeetorkTarget: z.union([z.number(), z.string()]).optional().nullable(),
  target: z.union([z.number(), z.string()]).optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return errorResponse("Unauthorized", 401);
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const department = searchParams.get("department") || "";
    const status = searchParams.get("status") || "";
    const roleId = searchParams.get("roleId") || "";

    const whereClause: any = {
      user: {
        status: status ? status : undefined,
        roleId: roleId ? roleId : undefined,
        OR: search
          ? [
              { name: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
              { phone: { contains: search } },
            ]
          : undefined,
      },
      department: department ? { contains: department, mode: "insensitive" } : undefined,
    };

    const employees = await prisma.employee.findMany({
      where: whereClause,
      include: {
        user: {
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
            updatedAt: true,
          },
        },
        companies: {
          include: { company: true },
        },
        _count: {
          select: {
            assignments: true,
            visits: true,
          },
        },
      },
      orderBy: { user: { createdAt: "desc" } },
    });

    const canManageUsers = hasPermission(session, "users.manage");
    // Targets are only visible to users with users.manage permission
    const sanitizedEmployees = employees.map((emp) => {
      if (!canManageUsers) {
        const { target, truflowTarget, zeetorkTarget, companies, ...rest } = emp;
        return rest;
      }
      return emp;
    });

    return successResponse(sanitizedEmployees, "Employees retrieved successfully");
  } catch (error) {
    console.error("GET /api/employees error:", error);
    return errorResponse("Failed to fetch employees", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session || !hasPermission(session, "users.manage")) {
      return errorResponse("Forbidden: User management permission required", 403);
    }

    const body = await req.json();
    const parsed = createEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Validation error", 400, parsed.error.format());
    }

    const {
      firstName,
      lastName,
      email,
      password,
      phone,
      roleId,
      department,
      designation,
      status,
      companyAssignments,
      truflowTarget,
      zeetorkTarget,
      target,
    } = parsed.data;

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      return errorResponse("User with this email already exists", 400);
    }

    let assignedRoleId = roleId || null;
    let assignedRoleName = "EMPLOYEE";
    if (assignedRoleId) {
      const foundRole = await prisma.role.findUnique({ where: { id: assignedRoleId } });
      if (foundRole) {
        assignedRoleName = foundRole.name.toUpperCase();
      }
    } else {
      const defaultRole = await prisma.role.findFirst({ where: { name: "Employee" } });
      if (defaultRole) {
        assignedRoleId = defaultRole.id;
        assignedRoleName = defaultRole.name.toUpperCase();
      }
    }

    const hashedPassword = await hashPassword(password);
    const fullName = lastName && lastName.trim() ? `${firstName.trim()} ${lastName.trim()}` : firstName.trim();

    const allCompanies = await prisma.company.findMany();
    const truflowComp = allCompanies.find((c) => c.name.toLowerCase().includes("truflow") || c.code === "TRU");
    const zeetorkComp = allCompanies.find((c) => c.name.toLowerCase().includes("zeetork") || c.code === "ZTK");

    let truflowVal = truflowTarget ? Math.max(0, Number(truflowTarget) || 0) : 0;
    let zeetorkVal = zeetorkTarget ? Math.max(0, Number(zeetorkTarget) || 0) : 0;
    let totalTargetVal = 0;

    if (Array.isArray(companyAssignments) && companyAssignments.length > 0) {
      truflowVal = 0;
      zeetorkVal = 0;
      for (const ca of companyAssignments) {
        const val = Math.max(0, Number(ca.target) || 0);
        totalTargetVal += val;
        if (truflowComp && ca.companyId === truflowComp.id) truflowVal = val;
        if (zeetorkComp && ca.companyId === zeetorkComp.id) zeetorkVal = val;
      }
    } else {
      totalTargetVal =
        target !== undefined && target !== null && target !== ""
          ? Math.max(0, Number(target) || 0)
          : truflowVal + zeetorkVal;
    }

    const newEmployee = await prisma.user.create({
      data: {
        name: fullName,
        email: email.toLowerCase(),
        password: hashedPassword,
        phone: phone || null,
        role: assignedRoleName,
        roleId: assignedRoleId,
        status,
        employee: {
          create: {
            department: department || "Sales",
            designation: designation || "Sales Executive",
            status,
            target: totalTargetVal,
            truflowTarget: truflowVal,
            zeetorkTarget: zeetorkVal,
          },
        },
      },
      include: {
        employee: true,
        roleRef: true,
      },
    });

    // Store assigned companies & targets in EmployeeCompany
    try {
      if (newEmployee.employee) {
        if (Array.isArray(companyAssignments) && companyAssignments.length > 0) {
          for (let i = 0; i < companyAssignments.length; i++) {
            const ca = companyAssignments[i];
            const val = Math.max(0, Number(ca.target) || 0);
            await prisma.employeeCompany.upsert({
              where: {
                employeeId_companyId: {
                  employeeId: newEmployee.employee.id,
                  companyId: ca.companyId,
                },
              },
              create: {
                employeeId: newEmployee.employee.id,
                companyId: ca.companyId,
                target: val,
                isPrimary: i === 0,
                status: "ACTIVE",
              },
              update: {
                target: val,
                isPrimary: i === 0,
                status: "ACTIVE",
              },
            });
          }
        } else {
          // Legacy fallback: only assign companies that have target > 0
          if (truflowComp && truflowVal > 0) {
            await prisma.employeeCompany.upsert({
              where: {
                employeeId_companyId: {
                  employeeId: newEmployee.employee.id,
                  companyId: truflowComp.id,
                },
              },
              create: {
                employeeId: newEmployee.employee.id,
                companyId: truflowComp.id,
                target: truflowVal,
                isPrimary: true,
                status: "ACTIVE",
              },
              update: { target: truflowVal, status: "ACTIVE" },
            });
          }
          if (zeetorkComp && zeetorkVal > 0) {
            await prisma.employeeCompany.upsert({
              where: {
                employeeId_companyId: {
                  employeeId: newEmployee.employee.id,
                  companyId: zeetorkComp.id,
                },
              },
              create: {
                employeeId: newEmployee.employee.id,
                companyId: zeetorkComp.id,
                target: zeetorkVal,
                isPrimary: truflowVal === 0,
                status: "ACTIVE",
              },
              update: { target: zeetorkVal, status: "ACTIVE" },
            });
          }
        }
      }
    } catch (compErr) {
      console.error("Error creating EmployeeCompany target records:", compErr);
    }

    await logActivity({
      userId: session.userId,
      action: "EMPLOYEE_CREATED",
      description: `Created new user/employee ${fullName} (${email}) with role ${assignedRoleName}.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(newEmployee, "Employee created successfully", 201);
  } catch (error) {
    console.error("POST /api/employees error:", error);
    return errorResponse("Failed to create employee", 500);
  }
}
