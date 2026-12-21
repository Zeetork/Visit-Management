import nodemailer from "nodemailer";
import { prisma } from "./prisma";

interface SendVisitEmailParams {
  customerEmail: string;
  customerName: string;
  visitDate: string;
  visitType: string;
  nextFollowupDate?: string;
  companyId?: string;
  companyName?: string;
}

export async function sendVisitThankYouEmail({
  customerEmail,
  customerName,
  visitDate,
  visitType,
  nextFollowupDate = "N/A",
  companyId,
  companyName = "Sales Visit Pro Inc.",
}: SendVisitEmailParams) {
  if (!customerEmail) return;

  try {
    const smtpHost = "smtp.gmail.com";
    const smtpPort = 587;
    const smtpUser = process.env.GMAIL_USER || "";
    const smtpPass = process.env.GMAIL_PASS || "";
    const smtpFrom = `"${companyName}" <${smtpUser}>`;

    // 2. Fetch email template specific to the company if companyId is provided
    const templateWhere: any = { name: { contains: "Visit" }, status: "ACTIVE" };
    if (companyId) {
      templateWhere.companyId = companyId;
    }

    const template = await prisma.emailTemplate.findFirst({
      where: templateWhere,
    });

    let subject = "Thank You for Meeting With Us";
    let bodyTemplate = `Dear {{Customer Name}},

Thank you for taking your valuable time to meet with us on {{Visit Date}} for {{Visit Type}}.

Our representative will contact you on {{Next Follow-up Date}}.

Thank you.

Regards,
{{Company Name}}`;

    if (template) {
      subject = template.subject;
      bodyTemplate = template.body;

      // Use senderEmail from template if available
      if (template.senderEmail) {
        // We can't change the actual SMTP user easily without a custom integration for each company, 
        // but we can at least set the 'from' address label to the template's senderEmail if we want,
        // or just use it as is.
      }
    }

    // 3. Replace variables
    const body = bodyTemplate
      .replace(/\{\{\s*Customer Name\s*\}\}/gi, customerName)
      .replace(/\{\{\s*Visit Date\s*\}\}/gi, visitDate)
      .replace(/\{\{\s*Visit Type\s*\}\}/gi, visitType)
      .replace(/\{\{\s*Next Follow-up Date\s*\}\}/gi, nextFollowupDate)
      .replace(/\{\{\s*Company Name\s*\}\}/gi, companyName);

    console.log(`✉️ Sending Visit Thank You email to: ${customerEmail}`);
    console.log(`Company: ${companyName}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body:\n${body}`);

    // If SMTP user is set, send via nodemailer, otherwise simulate
    if (smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: false,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: smtpFrom,
        to: customerEmail,
        subject,
        text: body,
        html: body.replace(/\n/g, "<br/>"),
      });
      console.log("✅ Email sent successfully via SMTP!");
    } else {
      console.log("ℹ️ [SIMULATED EMAIL LOG] SMTP not configured. Logged visit thank-you email above.");
    }
  } catch (error) {
    console.error("❌ Failed to send visit email:", error);
  }
}

interface SendLeadGreetingParams {
  customerEmail: string;
  customerName: string;
}

export async function sendLeadGreetingEmail({
  customerEmail,
  customerName,
}: SendLeadGreetingParams) {
  if (!customerEmail) return;

  try {
    const smtpHost = "smtp.gmail.com";
    const smtpPort = 587;
    const smtpUser = process.env.GMAIL_USER || "";
    const smtpPass = process.env.GMAIL_PASS || "";
    const companyName = "Sales Visit Pro Inc.";
    const smtpFrom = `"${companyName}" <${smtpUser}>`;

    const subject = `Welcome to ${companyName}!`;
    const bodyTemplate = `Dear {{Customer Name}},

Thank you for your interest in ${companyName}. We are excited to connect with you and explore how we can help you achieve your goals.

One of our representatives will be reaching out to you shortly.

Best Regards,
{{Company Name}} Team`;

    const body = bodyTemplate
      .replace(/\{\{\s*Customer Name\s*\}\}/gi, customerName)
      .replace(/\{\{\s*Company Name\s*\}\}/gi, companyName);

    console.log(`✉️ Sending Lead Greeting email to: ${customerEmail}`);

    if (smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: false,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: smtpFrom,
        to: customerEmail,
        subject,
        text: body,
        html: body.replace(/\n/g, "<br/>"),
      });
      console.log("✅ Greeting Email sent successfully via SMTP!");
    } else {
      console.log("ℹ️ [SIMULATED EMAIL LOG] SMTP not configured. Logged lead greeting email above.");
    }
  } catch (error) {
    console.error("❌ Failed to send greeting email:", error);
  }
}

export interface TravelEmailData {
  requestId: string;
  employeeName: string;
  employeeEmail: string;
  department: string;
  companyName: string;
  fromDate: string;
  toDate: string;
  purpose: string;
  location: string;
  transportMode: string;
  customerName: string;
  jobRefNumber?: string | null;
  advanceRequired: boolean;
  advanceAmount?: number | null;
  visitDetails?: string | null;
  actionByName?: string;
  rejectionReason?: string | null;
}

async function getTravelNotificationSettings() {
  const rows = await prisma.systemSetting.findMany({
    where: {
      key: {
        in: ["truflowFinanceEmail", "zeetorkFinanceEmail", "mdEmail", "managerEmail"],
      },
    },
  });
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

async function getApproverFallbackEmails(excludeEmail?: string): Promise<string[]> {
  const users = await prisma.user.findMany({
    where: { status: "ACTIVE" },
    include: { roleRef: { select: { name: true, permissions: true } } },
  });
  return users
    .filter((u) => {
      if (excludeEmail && u.email.toLowerCase() === excludeEmail.toLowerCase()) return false;
      const roleUpper = (u.roleRef?.name || u.role || "").toUpperCase();
      const perms = u.roleRef?.permissions || [];
      return roleUpper === "ADMIN" || perms.includes("*") || perms.includes("travel.approve");
    })
    .map((u) => u.email);
}

async function sendTravelMail(toList: string[], subject: string, html: string) {
  const uniqueRecipients = Array.from(
    new Set(toList.map((e) => e.trim()).filter((e) => e.includes("@")))
  );
  if (uniqueRecipients.length === 0) return;

  const smtpUser = process.env.GMAIL_USER || "";
  const smtpPass = process.env.GMAIL_PASS || "";
  const smtpFrom = `"Sales Visit Pro - Travel Approval" <${smtpUser}>`;

  if (smtpUser && smtpPass) {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: smtpFrom,
      to: uniqueRecipients.join(", "),
      subject,
      html,
    });
    console.log(`✅ Travel email "${subject}" sent to: ${uniqueRecipients.join(", ")}`);
  } else {
    console.log(`ℹ️ [SIMULATED TRAVEL EMAIL] To: ${uniqueRecipients.join(", ")} | Subject: ${subject}`);
  }
}

function formatTravelDetailsHtml(data: TravelEmailData): string {
  return `
    <table style="border-collapse: collapse; width: 100%; max-width: 600px; font-family: Arial, sans-serif; font-size: 13px; border: 1px solid #e2e8f0;">
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Employee Name</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.employeeName} (${data.employeeEmail})</td></tr>
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Department</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.department}</td></tr>
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Company</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.companyName}</td></tr>
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Travel Dates</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.fromDate} to ${data.toDate}</td></tr>
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Travel Purpose</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.purpose}</td></tr>
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Location</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.location}</td></tr>
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Mode of Transport</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.transportMode}</td></tr>
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Customer Name</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.customerName}</td></tr>
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Job Reference No.</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.jobRefNumber || "N/A"}</td></tr>
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Advance Required</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.advanceRequired ? `Yes (₹ ${Number(data.advanceAmount || 0).toLocaleString("en-IN")})` : "No"}</td></tr>
      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background:#f8fafc; font-weight:bold;">Details of Visit</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">${data.visitDetails || "-"}</td></tr>
    </table>
  `;
}

export async function sendTravelSubmittedEmail(data: TravelEmailData) {
  try {
    const settings = await getTravelNotificationSettings();
    const recipients: string[] = [];
    if (settings.mdEmail) recipients.push(settings.mdEmail);
    if (settings.managerEmail) recipients.push(settings.managerEmail);
    if (recipients.length === 0) {
      recipients.push(...(await getApproverFallbackEmails(data.employeeEmail)));
    }

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
    const subject = `[Travel Approval Request] ${data.employeeName} - ${data.customerName} (${data.fromDate})`;
    const html = `
      <div style="font-family: Arial, sans-serif; color: #1e293b;">
        <h2 style="color: #F05023;">New Travel Request Submitted for Approval</h2>
        <p><strong>${data.employeeName}</strong> has submitted a travel request for your review and approval.</p>
        <a href="${appUrl}/travel-approval"><button>Approve</button></a>
        <a href="${appUrl}/travel-approval"><button>Reject</button></a>
        ${formatTravelDetailsHtml(data)}
      </div>
    `;
    await sendTravelMail(recipients, subject, html);
  } catch (error) {
    console.error("❌ Failed to send travel submitted email:", error);
  }
}

export async function sendTravelApprovedEmail(data: TravelEmailData) {
  try {
    const settings = await getTravelNotificationSettings();
    const isZeetork = data.companyName.toLowerCase().includes("zeetork");
    const financeEmail = isZeetork ? settings.zeetorkFinanceEmail : settings.truflowFinanceEmail;

    const recipients: string[] = [data.employeeEmail];
    if (financeEmail) recipients.push(financeEmail);
    if (settings.mdEmail) recipients.push(settings.mdEmail);
    if (settings.managerEmail) recipients.push(settings.managerEmail);

    const subject = `[Travel APPROVED] ${data.employeeName} - ${data.customerName} (${data.fromDate})`;
    const html = `
      <div style="font-family: Arial, sans-serif; color: #1e293b;">
        <h2 style="color: #10b981;">Travel Request Approved</h2>
        <p>The following travel request has been <strong>APPROVED</strong> by <strong>${data.actionByName || "Approver"}</strong>.</p>
        ${formatTravelDetailsHtml(data)}
      </div>
    `;
    await sendTravelMail(recipients, subject, html);
  } catch (error) {
    console.error("❌ Failed to send travel approved email:", error);
  }
}

export async function sendTravelRejectedEmail(data: TravelEmailData) {
  try {
    const settings = await getTravelNotificationSettings();
    const recipients: string[] = [data.employeeEmail];
    if (settings.mdEmail) recipients.push(settings.mdEmail);
    if (settings.managerEmail) recipients.push(settings.managerEmail);

    const subject = `[Travel REJECTED] ${data.employeeName} - ${data.customerName} (${data.fromDate})`;
    const html = `
      <div style="font-family: Arial, sans-serif; color: #1e293b;">
        <h2 style="color: #e11d48;">Travel Request Rejected</h2>
        <p>The following travel request was <strong>REJECTED</strong> by <strong>${data.actionByName || "Approver"}</strong>.</p>
        <div style="padding: 12px; background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; margin-bottom: 16px;">
          <strong style="color: #be123c;">Rejection Reason:</strong><br/>
          <span>${data.rejectionReason || "No reason provided"}</span>
        </div>
        ${formatTravelDetailsHtml(data)}
      </div>
    `;
    await sendTravelMail(recipients, subject, html);
  } catch (error) {
    console.error("❌ Failed to send travel rejected email:", error);
  }
}
