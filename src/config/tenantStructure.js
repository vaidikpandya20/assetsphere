/**
 * Multi-Tenant Organization Structure
 * ---------------------------------------------------------------------------
 * Models isolated tenant hierarchy:
 *   Organization -> Branches -> Office Locations -> Departments -> Designations
 *
 * Every query in the future PostgreSQL / Prisma backend MUST filter by
 * `organizationId` so tenants can never read or mutate each other's records.
 */

export const TENANT_STRUCTURES = {
  'org-meridian': {
    organizationId: 'org-meridian',
    tenantCode: 'TNT-MTS-001',
    industry: 'Information Technology',
    companySize: '251–500 employees',
    website: 'https://meridiantech.example.com',
    contactPhone: '+91 80 4120 8840',
    country: 'India',
    state: 'Karnataka',
    city: 'Bengaluru',
    branches: [
      { id: 'br-mts-blr', name: 'Bengaluru HQ', city: 'Bengaluru', country: 'India', headcount: 294 },
      { id: 'br-mts-pun', name: 'Pune Engineering Center', city: 'Pune', country: 'India', headcount: 118 },
      { id: 'br-mts-del', name: 'Gurugram Client Office', city: 'Gurugram', country: 'India', headcount: 70 },
    ],
    locations: [
      { id: 'loc-mts-1', branchId: 'br-mts-blr', name: 'Indiranagar Tower A · Floors 3–5', capacity: 320 },
      { id: 'loc-mts-2', branchId: 'br-mts-pun', name: 'Hinjewadi Park Phase 2 · Wing B', capacity: 140 },
      { id: 'loc-mts-3', branchId: 'br-mts-del', name: 'CyberHub Suite 402', capacity: 85 },
    ],
    departments: [
      { id: 'dept-mts-eng', name: 'Engineering', head: 'Karthik Rao' },
      { id: 'dept-mts-ops', name: 'Operations', head: 'Ananya Iyer' },
      { id: 'dept-mts-sales', name: 'Sales & Growth', head: 'Dev Patel' },
      { id: 'dept-mts-prod', name: 'Product & Design', head: 'Neha Kulkarni' },
      { id: 'dept-mts-hr', name: 'People & Finance', head: 'Priya Nair' },
      { id: 'dept-mts-it', name: 'IT Support', head: 'Vikram Singh' },
    ],
    designations: [
      'Software Engineer',
      'Senior Software Engineer',
      'Operations Specialist',
      'HR Business Partner',
      'IT Support Analyst',
      'Asset Lifecycle Coordinator',
      'Product Designer',
      'Department Lead',
      'Compliance Auditor',
    ],
  },
  'org-northstar': {
    organizationId: 'org-northstar',
    tenantCode: 'TNT-NLG-002',
    industry: 'Logistics & Supply Chain',
    companySize: '101–250 employees',
    website: 'https://northstarlogistics.example.com',
    contactPhone: '+91 22 6180 4420',
    country: 'India',
    state: 'Maharashtra',
    city: 'Mumbai',
    branches: [
      { id: 'br-nlg-mum', name: 'Mumbai Central Hub', city: 'Mumbai', country: 'India', headcount: 112 },
      { id: 'br-nlg-pun', name: 'Pune Distribution Yard', city: 'Pune', country: 'India', headcount: 64 },
      { id: 'br-nlg-ahm', name: 'Ahmedabad Transit Desk', city: 'Ahmedabad', country: 'India', headcount: 38 },
    ],
    locations: [
      { id: 'loc-nlg-1', branchId: 'br-nlg-mum', name: 'Andheri Logistics Campus · Block C', capacity: 130 },
      { id: 'loc-nlg-2', branchId: 'br-nlg-pun', name: 'Chakan Industrial Bay 2', capacity: 80 },
      { id: 'loc-nlg-3', branchId: 'br-nlg-ahm', name: 'SG Highway Office 208', capacity: 45 },
    ],
    departments: [
      { id: 'dept-nlg-hub', name: 'Hub Operations', head: 'Ramesh Nair' },
      { id: 'dept-nlg-fleet', name: 'Fleet & Dispatch', head: 'Deepak Sharma' },
      { id: 'dept-nlg-eng', name: 'Engineering', head: 'Sonal Gupta' },
      { id: 'dept-nlg-cs', name: 'Client Success', head: 'Nisha Verma' },
      { id: 'dept-nlg-fin', name: 'Finance & HR', head: 'Meera Joshi' },
      { id: 'dept-nlg-it', name: 'IT Field', head: 'Sonal Gupta' },
    ],
    designations: [
      'Hub Supervisor',
      'Fleet Coordinator',
      'Field IT Technician',
      'Dispatch Analyst',
      'HR Executive',
      'Client Success Manager',
      'Operations Auditor',
    ],
  },
  'org-veridian': {
    organizationId: 'org-veridian',
    tenantCode: 'TNT-VHL-003',
    industry: 'Healthcare & Diagnostics',
    companySize: '501–1,000 employees',
    website: 'https://veridianlabs.example.com',
    contactPhone: '+91 40 2390 1125',
    country: 'India',
    state: 'Telangana',
    city: 'Hyderabad',
    branches: [
      { id: 'br-vhl-hyd', name: 'Hyderabad Genome Campus', city: 'Hyderabad', country: 'India', headcount: 382 },
      { id: 'br-vhl-chn', name: 'Chennai Diagnostics Wing', city: 'Chennai', country: 'India', headcount: 156 },
      { id: 'br-vhl-blr', name: 'Bengaluru Clinical Hub', city: 'Bengaluru', country: 'India', headcount: 100 },
    ],
    locations: [
      { id: 'loc-vhl-1', branchId: 'br-vhl-hyd', name: 'HITEC Life Sciences Park · Wing A & B', capacity: 420 },
      { id: 'loc-vhl-2', branchId: 'br-vhl-chn', name: 'OMR Research Annex', capacity: 180 },
      { id: 'loc-vhl-3', branchId: 'br-vhl-blr', name: 'Whitefield Lab Suite 504', capacity: 120 },
    ],
    departments: [
      { id: 'dept-vhl-labs', name: 'Diagnostics Labs', head: 'Dr. Kavitha Nair' },
      { id: 'dept-vhl-clin', name: 'Clinical Ops', head: 'Shreya Reddy' },
      { id: 'dept-vhl-rd', name: 'R&D Informatics', head: 'Arjun Menon' },
      { id: 'dept-vhl-qa', name: 'Quality & Compliance', head: 'Pooja Iyer' },
      { id: 'dept-vhl-adm', name: 'Admin & Finance', head: 'Ritu Verma' },
      { id: 'dept-vhl-sec', name: 'IT Security', head: 'Harish Rao' },
    ],
    designations: [
      'Lab Operations Associate',
      'Clinical Shift Lead',
      'Informatics Engineer',
      'Quality Compliance Auditor',
      'IT Security Specialist',
      'People Operations Lead',
    ],
  },
};

export function getTenantStructure(organizationId) {
  return TENANT_STRUCTURES[organizationId] || TENANT_STRUCTURES['org-meridian'];
}

export const INDUSTRY_OPTIONS = [
  'Information Technology',
  'Healthcare & Diagnostics',
  'Logistics & Supply Chain',
  'Financial Services',
  'Manufacturing',
  'Education & Research',
  'Retail & E-Commerce',
  'Professional Services',
  'Energy & Utilities',
];

export const COMPANY_SIZE_OPTIONS = [
  '1–25 employees',
  '26–100 employees',
  '101–250 employees',
  '251–500 employees',
  '501–1,000 employees',
  '1,000+ employees',
];
