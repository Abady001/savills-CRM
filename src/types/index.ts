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
export type ContractStatus = 'draft' | 'pending_approval' | 'approved' | 'active' | 'cancelled';
export const CONTRACT_STATUSES: ContractStatus[] = ['draft', 'pending_approval', 'approved', 'active', 'cancelled'];

export const CONTRACT_STATUS_COLORS: Record<string, string> = {
  draft: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  pending_approval: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-400',
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  active: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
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

// Sprint 4 — Payment Schedules
export type PaymentScheduleStatus = 'pending' | 'partially_paid' | 'paid';
export type ChargeType = 'down_payment' | 'installment';
export type ApprovalStatus = 'waiting' | 'pending' | 'approved' | 'rejected' | 'returned_for_edit';
export type ApprovalStage = 'sales_manager' | 'finance' | 'management_admin';
export type PlanType = 'monthly' | 'quarterly' | 'semi_annual' | 'annual' | 'custom';

export interface PaymentSchedule {
  id: string;
  contractId: string;
  installmentNumber: number;
  chargeType: ChargeType;
  amount: number;
  dueDate: string;
  status: PaymentScheduleStatus;
  paidAmount: number;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentScheduleSummary {
  totalScheduled: number;
  totalPaid: number;
  totalRemaining: number;
}

export interface PaymentScheduleResponse {
  schedules: PaymentSchedule[];
  summary: PaymentScheduleSummary;
}

export interface Approval {
  id: string;
  contractId: string;
  approvalStage: ApprovalStage;
  reviewerId: string | null;
  status: ApprovalStatus;
  comment: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  contract?: {
    id: string;
    contractNumber: string;
    status: string;
    client?: { id: string; name: string };
  };
  reviewer?: { id: string; name: string; role: string } | null;
}

export const PAYMENT_SCHEDULE_STATUS_COLORS: Record<string, string> = {
  pending: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400',
  partially_paid: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
};

export const APPROVAL_STATUS_COLORS: Record<string, string> = {
  waiting: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400',
  pending: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-400',
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  returned_for_edit: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
};

export const APPROVAL_STAGE_LABELS: Record<string, string> = {
  sales_manager: 'Sales Manager',
  finance: 'Finance',
  management_admin: 'Management / Admin',
};

// Sprint 5 — Floor Plans
export interface FloorPlanUnitMapping {
  id: string;
  floorPlanId: string;
  unitId: string;
  shapeCoordinatesJson: string;
  labelPositionJson: string | null;
  createdAt: string;
  updatedAt: string;
  unit?: {
    id: string;
    unitCode: string;
    unitName: string;
    unitNumber: string;
    status: string;
    internalArea: number;
    mall?: { id: string; name: string; code: string };
    floor?: { id: string; name: string; floorNumber: number };
  };
}

export interface FloorPlan {
  id: string;
  mallId: string;
  floorId: string | null;
  fileUrl: string;
  version: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  mall?: { id: string; name: string; code: string };
  floor?: { id: string; name: string; floorNumber: number };
  mappings?: FloorPlanUnitMapping[];
}

export const UNIT_STATUS_COLORS: Record<string, string> = {
  Available: 'bg-emerald-500/20 text-emerald-700 border-emerald-500',
  Negotiation: 'bg-yellow-500/20 text-yellow-700 border-yellow-500',
  Hold: 'bg-amber-500/20 text-amber-700 border-amber-500',
  Contracted: 'bg-blue-500/20 text-blue-700 border-blue-500',
  Unrentable: 'bg-gray-500/20 text-gray-700 border-gray-500',
};

export const UNIT_STATUS_FILL: Record<string, string> = {
  Available: 'rgba(16, 185, 129, 0.3)',
  Negotiation: 'rgba(234, 179, 8, 0.3)',
  Hold: 'rgba(245, 158, 11, 0.35)',
  Contracted: 'rgba(59, 130, 246, 0.3)',
  Unrentable: 'rgba(107, 114, 128, 0.25)',
};

export const UNIT_STATUS_STROKE: Record<string, string> = {
  Available: '#10b981',
  Negotiation: '#eab308',
  Hold: '#f59e0b',
  Contracted: '#3b82f6',
  Unrentable: '#6b7280',
};
