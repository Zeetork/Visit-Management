let cachedToken: { token: string; expiresAt: number } | null = null;

const ALLOWED_EXTENSIONS = ["pdf", "png", "jpg", "jpeg", "webp", "gif"];
const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
];

export function isValidAttachmentType(filename: string, mimeType?: string): boolean {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext && ALLOWED_EXTENSIONS.includes(ext)) {
    return true;
  }
  if (mimeType && ALLOWED_MIME_TYPES.includes(mimeType.toLowerCase())) {
    return true;
  }
  return false;
}

export function getFileExtension(filename: string, mimeType?: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext && ALLOWED_EXTENSIONS.includes(ext)) {
    return ext === "jpeg" ? "jpg" : ext;
  }
  if (mimeType) {
    if (mimeType.includes("pdf")) return "pdf";
    if (mimeType.includes("png")) return "png";
    if (mimeType.includes("jpeg")) return "jpg";
    if (mimeType.includes("jpg")) return "jpg";
    if (mimeType.includes("webp")) return "webp";
    if (mimeType.includes("gif")) return "gif";
  }
  return "jpg";
}

/**
 * Validates whether required Zoho environment variables are configured.
 */
export function validateZohoConfig(): { isValid: boolean; missing: string[] } {
  const required: Record<string, string | undefined> = {
    ZOHO_CLIENT_ID: process.env.ZOHO_CLIENT_ID,
    ZOHO_CLIENT_SECRET: process.env.ZOHO_CLIENT_SECRET,
    ZOHO_REFRESH_TOKEN: process.env.ZOHO_REFRESH_TOKEN,
    ZOHO_PARENT_FOLDER_ID: process.env.ZOHO_PARENT_FOLDER_ID,
  };

  const missing = Object.entries(required)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  return {
    isValid: missing.length === 0,
    missing,
  };
}

/**
 * Refreshes and returns the Zoho OAuth access token (cached in memory).
 */
export async function getZohoAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 60000) {
    return cachedToken.token;
  }

  const clientId = process.env.ZOHO_CLIENT_ID;
  const clientSecret = process.env.ZOHO_CLIENT_SECRET;
  const refreshToken = process.env.ZOHO_REFRESH_TOKEN;
  const accountsUrl = process.env.ZOHO_ACCOUNTS_URL || "https://accounts.zoho.com";

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Zoho WorkDrive configuration missing: ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, or ZOHO_REFRESH_TOKEN"
    );
  }

  const response = await fetch(`${accountsUrl}/oauth/v2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }).toString(),
  });

  const data = await response.json();
  const accessToken = data?.access_token;
  if (!accessToken) {
    throw new Error(`Failed to obtain Zoho access token: ${JSON.stringify(data)}`);
  }

  const expiresInSec = data?.expires_in || 3600;
  cachedToken = {
    token: accessToken,
    expiresAt: now + expiresInSec * 1000,
  };

  return accessToken;
}

/**
 * Format filename as requested:
 * customer-name_sales-person-name_date
 * e.g. Sanghavi-Engineering-Pvt-Ltd_Kumar-N_21-11-2026.png
 */
export function formatVisitAttachmentFilename({
  customerName,
  salesPersonName,
  visitDate,
  extension,
  index = 0,
}: {
  customerName: string;
  salesPersonName: string;
  visitDate?: Date | string;
  extension: string;
  index?: number;
}): string {
  // Clean customer name: replace non-alphanumeric with hyphens
  const cleanCustomer = (customerName || "Customer")
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");

  // Clean sales person name
  const cleanRep = (salesPersonName || "Representative")
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");

  // Parse and format date (DD-MM-YYYY)
  let dateFormatted = "";
  if (visitDate) {
    if (typeof visitDate === "string" && visitDate.includes("-")) {
      const parts = visitDate.split("T")[0].split("-");
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          // YYYY-MM-DD -> DD-MM-YYYY
          dateFormatted = `${parts[2]}-${parts[1]}-${parts[0]}`;
        } else {
          dateFormatted = `${parts[0]}-${parts[1]}-${parts[2]}`;
        }
      } else {
        dateFormatted = visitDate;
      }
    } else {
      const d = new Date(visitDate);
      const validDate = isNaN(d.getTime()) ? new Date() : d;
      const day = String(validDate.getDate()).padStart(2, "0");
      const month = String(validDate.getMonth() + 1).padStart(2, "0");
      const year = validDate.getFullYear();
      dateFormatted = `${day}-${month}-${year}`;
    }
  } else {
    const validDate = new Date();
    const day = String(validDate.getDate()).padStart(2, "0");
    const month = String(validDate.getMonth() + 1).padStart(2, "0");
    const year = validDate.getFullYear();
    dateFormatted = `${day}-${month}-${year}`;
  }

  const cleanExt = (extension || "jpg").replace(/^\./, "").toLowerCase();
  const suffix = index > 0 ? `_${index + 1}` : "";

  return `${cleanCustomer}_${cleanRep}_${dateFormatted}${suffix}.${cleanExt}`;
}

/**
 * Upload a file buffer to Zoho WorkDrive into the target folder.
 */
export async function uploadFileToWorkDrive({
  content,
  filename,
  contentType,
  folderId,
}: {
  content: Buffer;
  filename: string;
  contentType: string;
  folderId?: string;
}): Promise<{ permalink: string; fileId: string; filename: string; directUrl: string }> {
  const targetFolderId = folderId || process.env.ZOHO_PARENT_FOLDER_ID;
  if (!targetFolderId) {
    throw new Error("Zoho WorkDrive target folder ID (ZOHO_PARENT_FOLDER_ID) is not configured.");
  }

  const accessToken = await getZohoAccessToken();
  const apiUrl = process.env.ZOHO_API_URL || "https://www.zohoapis.com";

  const form = new FormData();
  form.append("parent_id", targetFolderId);
  form.append("filename", filename);
  form.append("content", new Blob([new Uint8Array(content)], { type: contentType }), filename);

  const response = await fetch(`${apiUrl}/workdrive/api/v1/upload`, {
    method: "POST",
    headers: {
      Authorization: `Zoho-oauthtoken ${accessToken}`,
      Accept: "application/vnd.api+json",
    },
    body: form,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to upload to Zoho WorkDrive (${response.status}): ${errorText}`);
  }

  const resJson = await response.json();
  const data = resJson?.data;
  const file = Array.isArray(data) ? data[0] : data;

  if (!file) {
    throw new Error(`Failed to upload to Zoho WorkDrive: ${JSON.stringify(resJson)}`);
  }

  const permalink =
    file.attributes?.Permalink ||
    file.attributes?.permalink ||
    `https://workdrive.zoho.com/file/${file.attributes?.resource_id || file.id}`;

  const fileId = file.attributes?.resource_id || file.id;

  return {
    permalink,
    fileId,
    filename,
    directUrl: `/api/visits/attachment/${fileId}`,
  };
}

/**
 * Downloads a file from Zoho WorkDrive using the /workdrive/api/v1/download/{resourceId} endpoint.
 */
export async function downloadFileFromWorkDrive(resourceId: string): Promise<{
  data: Buffer;
  contentType: string;
  filename: string;
}> {
  const accessToken = await getZohoAccessToken();
  const apiUrl = process.env.ZOHO_API_URL || "https://www.zohoapis.com";

  const response = await fetch(`${apiUrl}/workdrive/api/v1/download/${resourceId}`, {
    headers: {
      Authorization: `Zoho-oauthtoken ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to download from Zoho WorkDrive (${response.status}): ${errorText}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const contentType = response.headers.get("content-type") || "application/octet-stream";
  const contentDisp = response.headers.get("content-disposition") || "";

  let filename = "visit_attachment";
  const utf8Match = contentDisp.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match) {
    try {
      filename = decodeURIComponent(utf8Match[1]);
    } catch {
      filename = utf8Match[1];
    }
  } else {
    const regularMatch = contentDisp.match(/filename="?([^";]+)"?/i);
    if (regularMatch) {
      filename = regularMatch[1];
    }
  }

  return {
    data: Buffer.from(arrayBuffer),
    contentType,
    filename,
  };
}

