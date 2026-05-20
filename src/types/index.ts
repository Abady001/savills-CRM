export type UserRole = 'Admin' | 'Sales' | 'Sales Manager' | 'Finance' | 'Viewer';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt?: string;
  updatedAt?: string;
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
  insuranceType: 'fixed_amount' | 'percentage_of_rent';
  insuranceValue: number;
  status: 'Available' | 'Negotiation' | 'Hold' | 'Contracted' | 'Unrentable';
  createdAt: string;
  updatedAt: string;
  mall?: { id: string; name: string; code: string; hasFloors?: boolean };
  floor?: { id: string; name: string; floorNumber: number } | null;
}

export const UNIT_STATUSES = ['Available', 'Negotiation', 'Hold', 'Contracted', 'Unrentable'] as const;
export const INSURANCE_TYPES = ['fixed_amount', 'percentage_of_rent'] as const;

export const STATUS_COLORS: Record<string, string> = {
  Available: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  Negotiation: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  Hold: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  Contracted: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  Unrentable: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

// Sprint 2 — Leads
export type LeadStatus = 'new' | 'follow_up' | 'quotation' | 'preliminary_reservation' | 'contracted' | 'rejected';
export const LEAD_STATUSES: LeadStatus[] = ['new', 'follow_up', 'quotation', 'preliminary_reservation', 'contracted', 'rejected'];

export const LEAD_STATUS_COLORS: Record<string, string> = {
  new: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-400',
  follow_up: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  quotation: 'bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-400',
  preliminary_reservation: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  contracted: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  source: string | null;
  requestedActivity: string | null;
  status: LeadStatus;
  assignedTo: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  assignedToUser?: { id: string; name: string; email: string; role: string } | null;
  _count?: { interests: number; reservations: number };
  interests?: LeadUnitInterest[];
  reservations?: Reservation[];
}

export interface LeadUnitInterest {
  id: string;
  leadId: string;
  unitId: string;
  interestNote: string | null;
  createdAt: string;
  updatedAt: string;
  unit?: Unit;
}

// Sprint 2 — Reservations
export type ReservationStatus = 'active' | 'expired' | 'cancelled' | 'converted';
export const RESERVATION_STATUSES: ReservationStatus[] = ['active', 'expired', 'cancelled', 'converted'];

export const RESERVATION_STATUS_COLORS: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  expired: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  converted: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
};

export interface Reservation {
  id: string;
  reservationNumber: string;
  leadId: string | null;
  clientId: string | null;
  startDate: string;
  holdUntil: string;
  status: ReservationStatus;
  notes: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  lead?: { id: string; name: string; phone: string; email?: string } | null;
  creator?: { id: string; name: string; email: string; role: string } | null;
  units?: ReservationUnit[];
  _count?: { units: number };
}

export interface ReservationUnit {
  id: string;
  reservationId: string;
  unitId: string;
  createdAt: string;
  updatedAt: string;
  unit?: Unit;
}

// Sprint 3 — Clients
export type ClientType = 'individual' | 'company';
export const CLIENT_TYPES: ClientType[] = ['individual', 'company'];

export const CLIENT_TYPE_COLORS: Record<string, string> = {
  individual: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-400',
  company: 'bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-400',
};

export interface Client {
  id: string;
  leadId: string | null;
  name: string;
  phone: string;
  email: string | null;
  clientType: ClientType;
  nationalId: string | null;
  commercialRegister: string | null;
  address: string | null;
  createdAt: string;
  updatedAt: string;
  lead?: { id: string; name: string; phone: string; email: string } | null;
  _count?: { contracts: number };
}

// Sprint 3 — Contracts
export type ContractStatus = 'draft' | 'cancelled';
export const CONTRACT_STATUSES: ContractStatus[] = ['draft', 'cancelled'];

export const CONTRACT_STATUS_COLORS: Record<string, string> = {
  draft: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

export interface ContractUnit {
  id: string;
  contractId: string;
  unitId: string;
  internalAreaSnapshot: number;
  externalAreaSnapshot: number;
  rentPriceInternalSnapshot: number;
  rentPriceExternalSnapshot: number;
  servicePriceInternalSnapshot: number;
  servicePriceExternalSnapshot: number;
  marketingPercentageSnapshot: number;
  insuranceTypeSnapshot: string;
  insuranceValueSnapshot: number;
  unitTotal: number;
  createdAt: string;
  updatedAt: string;
  unit?: Unit;
}

export interface Contract {
  id: string;
  clientId: string;
  reservationId: string | null;
  contractNumber: string;
  startDate: string;
  endDate: string;
  durationMonths: number;
  status: ContractStatus;
  totalRent: number;
  totalServices: number;
  totalMarketing: number;
  totalInsurance: number;
  grandTotal: number;
  createdAt: string;
  updatedAt: string;
  client?: { id: string; name: string; phone: string; clientType: string } | null;
  reservation?: { id: string; reservationNumber: string; lead?: { id: string; name: string } } | null;
  units?: ContractUnit[];
  _count?: { units: number };
}

export interface PricingLine {
  unitId: string;
  unitCode: string;
  unitName: string;
  internalArea: number;
  externalArea: number;
  rentPriceInternal: number;
  rentPriceExternal: number;
  servicePriceInternal: number;
  servicePriceExternal: number;
  marketingPercentage: number;
  insuranceType: string;
  insuranceValue: number;
  internalRent: number;
  externalRent: number;
  totalRent: number;
  internalServices: number;
  externalServices: number;
  totalServices: number;
  marketingFee: number;
  insurance: number;
  unitTotal: number;
}

export interface PricingResult {
  units: PricingLine[];
  totalRent: number;
  totalServices: number;
  totalMarketing: number;
  totalInsurance: number;
  grandTotal: number;
}
