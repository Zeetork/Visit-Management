/**
 * Centralized Dropdown Options Configuration
 * Manage all standard dropdown options across Customers, Visits, Reports,
 * Sample Products, and User Management in this single file.
 */

export interface SelectOption {
  value: string;
  label: string;
}

export interface CompanyDropdownOption {
  id: string;
  name: string;
  code: string;
}

/**
 * Sales Companies (used in Customer Assignment, Visits, Users, and Reports)
 * Note: IDs must match the `Company` table in the database.
 */
export const COMPANIES: CompanyDropdownOption[] = [
  {
    id: "46887d35-2afd-45b9-a8af-17db6c40bd8a",
    name: "TruFlow",
    code: "TRU",
  },
  {
    id: "914448cd-49a9-4867-ae55-811c9cfe5a62",
    name: "Zeetork",
    code: "ZTK",
  },
];

/**
 * Customer Industry / Segment options (used in Customer Create/Edit & Reports filter)
 */
export const CUSTOMER_SEGMENTS: string[] = [
  "Water & Waste Water",
  "Oil & Gas",
  "Energy & Power",
  "Marine & Offshore",
  "Pulp & Paper",
  "Chemical",
  "Food & Pharma",
  "Fire Fighting",
];

/**
 * Customer Business Type options (used in Customer Create/Edit & Reports filter)
 */
export const CUSTOMER_TYPES: string[] = [
  "End User",
  "OEM",
  "Manufacturer",
];

/**
 * Customer Branch / Site Location Type options
 */
export const LOCATION_TYPES: string[] = [
  "Plant",
  "Factory",
  "Branch",
  "Office",
  "Head Office",
  "Warehouse",
  "Other",
];

/**
 * Field Visit Type options (used in Visit Create/Edit, Bulk Visit, and Reports)
 */
export const VISIT_TYPES: SelectOption[] = [
  { value: "COLD_VISIT", label: "Cold Visit" },
  { value: "FOLLOW_UP", label: "Follow-up" },
  { value: "DEMO", label: "Demo" },
  { value: "PRESENTATION", label: "Presentation" },
  { value: "INSTALLATION", label: "Installation" },
  { value: "SUPPORT", label: "Support" },
  { value: "COLLECTION", label: "Collection" },
  { value: "SERVICE", label: "Service" },
  { value: "OTHER", label: "Other" },
];

/**
 * Field Visit Status options
 */
export const VISIT_STATUSES: SelectOption[] = [
  { value: "COMPLETED", label: "COMPLETED" },
  { value: "PENDING", label: "PENDING" },
  { value: "CANCELLED", label: "CANCELLED" },
];

/**
 * Sample Product Type options
 */
export const SAMPLE_TYPES: SelectOption[] = [
  { value: "FREE_SAMPLE", label: "Free Sample (Complimentary)" },
  { value: "RETURN_SAMPLE", label: "Returnable Sample" },
  { value: "INVOICE_SAMPLE", label: "Invoiced Sample" },
];

/**
 * User Account Status options
 */
export const USER_STATUSES: SelectOption[] = [
  { value: "ACTIVE", label: "ACTIVE" },
  { value: "INACTIVE", label: "INACTIVE" },
];

/**
 * Standard Departments for User Creation / Edit
 */
export const DEPARTMENTS: string[] = [
  "Enterprise Sales",
  "Sales",
  "Field Operations",
  "Business Development",
  "Technical Support",
  "Management",
];

/**
 * Standard Designations for User Creation / Edit
 */
export const DESIGNATIONS: string[] = [
  "Sales Executive",
  "Senior Sales Executive",
  "Sales Manager",
  "Regional Manager",
  "Business Development Manager",
  "Technical Sales Engineer",
];

/**
 * Travel Approval: Travel Purpose options
 */
export const TRAVEL_PURPOSES: string[] = [
  "Sales Visit",
  "Service Visit",
];

/**
 * Travel Approval: Mode of Transport options
 */
export const TRANSPORT_MODES: string[] = [
  "Bike",
  "Car",
  "Bus",
  "Train",
  "Air",
];

/**
 * Reports Page: Group By options
 */
export const REPORT_GROUP_BY_OPTIONS: SelectOption[] = [
  { value: "", label: "No Grouping (List View)" },
  { value: "customer", label: "Customers" },
  { value: "sales_person", label: "Sales Person" },
  { value: "company", label: "Company" },
  { value: "customer_segment", label: "Customer Segment" },
  { value: "customer_type", label: "Customer Type" },
];

