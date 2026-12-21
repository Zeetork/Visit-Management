export const ALL_PERMISSIONS = [
  { id: "dashboard.view", name: "View Personal Dashboard", category: "Dashboard", description: "Access personal visit metrics, schedules, and daily performance" },
  { id: "dashboard.view_all", name: "View Team Analytics Section", category: "Dashboard", description: "View sales force performance, staff rankings, and executive analytics" },
  { id: "visits.view", name: "View Own Visits", category: "Visits", description: "View personal field visit records in visits list and feed" },
  { id: "visits.view_all", name: "View All Visits Feed", category: "Visits", description: "View field visits across all sales representatives and companies" },
  { id: "visits.create", name: "Create Visits", category: "Visits", description: "Log new field visits" },
  { id: "visits.edit", name: "Edit Visits", category: "Visits", description: "Edit visit reports, notes and follow-ups" },
  { id: "visits.delete", name: "Delete Visits", category: "Visits", description: "Delete visit records" },
  { id: "customers.view", name: "View Customers", category: "Customers", description: "View assigned customer profiles and locations" },
  { id: "customers.view_all", name: "View All Customers", category: "Customers", description: "View all enterprise customers regardless of assignment" },
  { id: "customers.create", name: "Create Customers", category: "Customers", description: "Add new customer accounts" },
  { id: "customers.edit", name: "Edit Customers", category: "Customers", description: "Update customer details, locations, contacts" },
  { id: "customers.delete", name: "Delete Customers", category: "Customers", description: "Delete customers" },
  { id: "reports.view", name: "View Own Reports", category: "Reports", description: "Access personal visit reports and personal activity analytics" },
  { id: "reports.view_all", name: "View Everyone's Reports", category: "Reports", description: "Access visit reports and analytics across all sales representatives and staff" },
  { id: "reports.export", name: "Export Reports", category: "Reports", description: "Export CSV, Excel and PDF reports" },
  { id: "users.manage", name: "Manage Users", category: "Users", description: "Manage user accounts, assign roles and sales targets" },
  { id: "roles.manage", name: "Manage Roles", category: "Roles", description: "Create, edit and manage RBAC roles and permissions" },
  { id: "email_templates.manage", name: "Manage Email Templates", category: "Email Templates", description: "Create and edit email templates" },
  { id: "activity.view", name: "View Activity Logs", category: "Activity Logs", description: "Monitor user login frequency, actions, and website usage activity" },
  { id: "samples.view", name: "View Sample Products", category: "Sample Products", description: "View company sample product requests" },
  { id: "samples.create", name: "Create Sample Request", category: "Sample Products", description: "Submit new sample product requests (Creator)" },
  { id: "samples.approve", name: "Approve Sample Request", category: "Sample Products", description: "Review and authorize or reject sample product requests (Single Approver)" },
  { id: "travel.view", name: "View Travel Requests", category: "Travel Approval", description: "View travel approval requests" },
  { id: "travel.create", name: "Create Travel Request", category: "Travel Approval", description: "Create and submit new travel approval requests" },
  { id: "travel.edit", name: "Edit Travel Request", category: "Travel Approval", description: "Edit draft travel approval requests" },
  { id: "travel.delete", name: "Delete Travel Request", category: "Travel Approval", description: "Delete travel approval requests" },
  { id: "travel.approve", name: "Approve / Reject Travel Request", category: "Travel Approval", description: "Approve or reject others' travel requests (self-approval is blocked)" },
] as const;

export type PermissionId = typeof ALL_PERMISSIONS[number]["id"];

export interface TokenPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
  roleId?: string;
  permissions?: string[];
  employeeId?: string;
}

export function hasPermission(
  session: TokenPayload | null | undefined,
  permission: PermissionId | string
): boolean {
  if (!session) return false;
  const roleUpper = session.role?.toUpperCase();
  if (roleUpper === "ADMIN" || session.permissions?.includes("*")) {
    return true;
  }
  if (session.permissions?.includes(permission)) {
    return true;
  }
  // Backward compatibility aliases
  if (
    permission === "samples.approve" &&
    (session.permissions?.includes("samples.approve_level1") ||
      session.permissions?.includes("samples.approve_level2"))
  ) {
    return true;
  }
  if (
    (permission === "samples.approve_level1" || permission === "samples.approve_level2") &&
    session.permissions?.includes("samples.approve")
  ) {
    return true;
  }
  if (
    permission === "reports.view_all" &&
    session.permissions?.includes("visits.view_all")
  ) {
    return true;
  }
  return false;
}

