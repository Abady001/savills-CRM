export type Role = 'Admin' | 'Sales' | 'Sales Manager' | 'Finance' | 'Viewer';

export const VALID_ROLES: Role[] = ['Admin', 'Sales', 'Sales Manager', 'Finance', 'Viewer'];

export const VALID_STATUSES = ['Available', 'Negotiation', 'Hold', 'Contracted', 'Unrentable'] as const;
export type UnitStatus = (typeof VALID_STATUSES)[number];

export const VALID_INSURANCE_TYPES = ['fixed_amount', 'percentage_of_rent'] as const;
export type InsuranceType = (typeof VALID_INSURANCE_TYPES)[number];

export const READ_ONLY_ROLES: Role[] = ['Sales', 'Sales Manager', 'Finance', 'Viewer'];
