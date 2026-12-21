import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import {
  validateZohoConfig,
  uploadFileToWorkDrive,
  formatVisitAttachmentFilename,
} from "@/lib/zohoWorkdrive";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15MB limit
const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/jpg",
  "application/pdf",
];

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return errorResponse("Unauthorized", 401);

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const customerId = (formData.get("customerId") as string) || "";
    let customerName = (formData.get("customerName") as string) || "";
    let salesPersonName = (formData.get("salesPersonName") as string) || "";
    const visitDate = (formData.get("visitDate") as string) || "";

    if (!file) {
      return errorResponse("No file uploaded", 400);
    }

    if (file.size > MAX_FILE_SIZE) {
      return errorResponse("File size exceeds 15 MB limit", 400);
    }

    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      return errorResponse("Invalid file type. Only Images and PDF files are allowed.", 400);
    }

    // Resolve Customer Name if not directly provided
    if (!customerName && customerId) {
      const customer = await prisma.customer.findUnique({
        where: { id: customerId },
        select: { name: true, companyName: true },
      });
      if (customer) {
        customerName = customer.name || customer.companyName || "Customer";
      }
    }

    // Resolve Sales Person Name
    if (!salesPersonName) {
      salesPersonName = session.name || "Sales-Representative";
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Extension
    const rawExt = path.extname(file.name) || (file.type === "application/pdf" ? ".pdf" : ".jpg");

    // Standardized filename: customer-name_sales-person-name_date.ext
    const filename = formatVisitAttachmentFilename({
      customerName: customerName || "Customer",
      salesPersonName: salesPersonName || "Representative",
      visitDate: visitDate || new Date(),
      extension: rawExt,
    });

    // Check Zoho WorkDrive configuration
    const zohoConfig = validateZohoConfig();

    if (zohoConfig.isValid) {
      try {
        const uploadResult = await uploadFileToWorkDrive({
          content: buffer,
          filename,
          contentType: file.type || "application/octet-stream",
        });

        return successResponse(
          {
            url: uploadResult.directUrl,
            permalink: uploadResult.permalink,
            fileId: uploadResult.fileId,
            filename: uploadResult.filename,
            size: file.size,
            type: file.type,
            storage: "zoho_workdrive",
          },
          "File uploaded to Zoho WorkDrive successfully"
        );
      } catch (zohoError: any) {
        console.error("Zoho WorkDrive Upload Error:", zohoError.message || zohoError);
        // Fallback to local storage if Zoho encounters a temporary error
        const uploadDir = path.join(process.cwd(), "public", "uploads");
        await mkdir(uploadDir, { recursive: true });
        const filePath = path.join(uploadDir, filename);
        await writeFile(filePath, buffer);
        const publicUrl = `/uploads/${filename}`;

        return successResponse(
          {
            url: publicUrl,
            filename,
            size: file.size,
            type: file.type,
            storage: "local_fallback",
            warning: "Zoho upload failed; file stored locally",
          },
          "File stored locally"
        );
      }
    }

    // If Zoho is not configured, store locally
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    const filePath = path.join(uploadDir, filename);
    await writeFile(filePath, buffer);
    const publicUrl = `/uploads/${filename}`;

    return successResponse(
      {
        url: publicUrl,
        filename,
        size: file.size,
        type: file.type,
        storage: "local",
      },
      "File uploaded locally"
    );
  } catch (error: any) {
    console.error("POST /api/upload Error:", error);
    return errorResponse("Failed to upload file: " + (error?.message || "Unknown error"), 500);
  }
}
