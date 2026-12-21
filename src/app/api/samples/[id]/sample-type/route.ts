import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/api";
import { logActivity } from "@/lib/logger";
import { z } from "zod";

const updateTypeSchema = z.object({
  sampleType: z.enum(["FREE_SAMPLE", "RETURN_SAMPLE", "INVOICE_SAMPLE"]),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const { id } = await params;
    const body = await req.json();
    const parsed = updateTypeSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Invalid sample type", 400, parsed.error.format());
    }

    const { sampleType } = parsed.data;

    const sample = await prisma.sampleProduct.findUnique({ where: { id } });
    if (!sample) return errorResponse("Sample product request not found", 404);

    // Update sampleType without requiring re-approval (as requested)
    const updated = await prisma.sampleProduct.update({
      where: { id },
      data: { sampleType },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true, email: true } },
        admin: { select: { id: true, name: true, email: true } },
        company: { select: { id: true, name: true } },
      },
    });

    await logActivity({
      userId: session.userId,
      action: "SAMPLE_TYPE_UPDATED",
      module: "SAMPLES",
      description: `Changed sample type for "${sample.itemName}" to ${sampleType.replace("_", " ")}.`,
      ip: req.headers.get("x-forwarded-for") || "127.0.0.1",
    });

    return successResponse(updated, `Sample type updated to ${sampleType.replace("_", " ")}`);
  } catch (error) {
    console.error("PATCH /api/samples/[id]/sample-type error:", error);
    return errorResponse("Failed to update sample type", 500);
  }
}

