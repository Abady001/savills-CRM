export type UserRole = 'Admin' | 'Sales' | 'Sales Manager' | 'Finance' | 'Viewer';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface Mall {
  id: string;
  name: string;
  code: string;
  address: string;
  description: string | null;
  hasFloors: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    floors: number;
    units: number;
  };
}

export interface Floor {
  id: string;
  mallId: string;
  name: string;
  floorNumber: number;
  createdAt: string;
  updatedAt: string;
  _count?: {
    units: number;
  };
}

export interface Unit {
  id: string;
  mallId: string;
  floorId: string | null;
  unitName: string;
  unitNumber: string;
  unitCode: string;
  internalArea: number;
  externalArea: number;
  rentPriceInternal: number;
  rentPriceExternal: number;
  servicePriceInternal: number;
  servicePriceExternal: number;
  marketingPercentage: number;
  insuranceType: 'Fixed value' | 'Percentage of rent';
  insuranceValue: number;
  status: 'Available' | 'Negotiation' | 'Hold' | 'Contracted' | 'Unrentable';
  createdAt: string;
  updatedAt: string;
  mall?: { id: string; name: string; code: string; hasFloors?: boolean };
  floor?: { id: string; name: string; floorNumber: number } | null;
}

export const UNIT_STATUSES = ['Available', 'Negotiation', 'Hold', 'Contracted', 'Unrentable'] as const;
export const INSURANCE_TYPES = ['Fixed value', 'Percentage of rent'] as const;

export const STATUS_COLORS: Record<string, string> = {
  Available: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  Negotiation: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  Hold: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  Contracted: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  Unrentable: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};
