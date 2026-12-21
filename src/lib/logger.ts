import { prisma } from "./prisma";

function inferModuleFromAction(action: string): string {
  const upper = action.toUpperCase();
  if (upper.includes("LOGIN") || upper.includes("LOGOUT") || upper.includes("PASSWORD")) return "AUTH";
  if (upper.includes("VISIT")) return "VISITS";
  if (upper.includes("CUSTOMER") || upper.includes("LOCATION") || upper.includes("CONTACT")) return "CUSTOMERS";
  if (upper.includes("TRAVEL")) return "TRAVEL";
  if (upper.includes("SAMPLE")) return "SAMPLES";
  if (upper.includes("EMPLOYEE") || upper.includes("USER")) return "USERS";
  if (upper.includes("ROLE")) return "ROLES";
  if (upper.includes("EMAIL")) return "EMAIL_TEMPLATES";
  return "SYSTEM";
}

export async function logActivity({
  userId,
  action,
  description,
  ip = "127.0.0.1",
  companyId,
  module,
  ipAddress,
  durationSeconds,
}: {
  userId?: string;
  action: string;
  description: string;
  ip?: string;
  companyId?: string;
  module?: string;
  ipAddress?: string;
  durationSeconds?: number;
}) {
  try {
    const resolvedModule = module && module !== "SYSTEM" ? module : inferModuleFromAction(action);
    await prisma.activityLog.create({
      data: {
        ...(userId ? { user: { connect: { id: userId } } } : {}),
        action,
        module: resolvedModule,
        description,
        ip: ipAddress || ip || null,
        companyId: companyId || null,
        durationSeconds: durationSeconds ?? null,
      },
    });
  } catch (error) {
    console.error("Failed to record activity log:", error);
  }
}
