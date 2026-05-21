import { cn } from '@/lib/utils';

interface StatusBadgeProps {
  status: string;
  label?: string;
  variant?: 'unit' | 'lead' | 'reservation' | 'contract' | 'approval' | 'stage' | 'payment' | 'client-type';
  className?: string;
}

function getDotClass(status: string): string {
  return `sam-dot-${status}`;
}

function getBgClass(status: string, variant: StatusBadgeProps['variant']): string {
  if (variant === 'stage') return `sam-stage-${status}`;
  if (variant === 'client-type') return `sam-type-${status}`;
  if (variant === 'payment') return `sam-status-payment-${status}`;
  if (variant === 'contract') {
    if (status === 'active') return 'sam-status-active-contract';
    if (status === 'cancelled') return 'sam-status-cancelled-contract';
  }
  if (variant === 'approval') {
    if (status === 'approved') return 'sam-status-approved-approval';
    if (status === 'rejected') return 'sam-status-rejected-approval';
  }
  return `sam-status-${status}`;
}

const LABELS: Record<string, string> = {
  // Unit
  Available: 'Available',
  Negotiation: 'Negotiation',
  Hold: 'Hold',
  Contracted: 'Contracted',
  Unrentable: 'Unrentable',
  // Lead
  new: 'New',
  follow_up: 'Follow Up',
  quotation: 'Quotation',
  preliminary_reservation: 'Prelim. Reservation',
  contracted: 'Contracted',
  rejected: 'Rejected',
  // Reservation
  active: 'Active',
  expired: 'Expired',
  cancelled: 'Cancelled',
  converted: 'Converted',
  // Contract
  draft: 'Draft',
  pending_approval: 'Pending Approval',
  approved: 'Approved',
  // Approval stage
  sales_manager: 'Sales Manager',
  finance: 'Finance',
  management_admin: 'Management',
  // Approval status
  pending: 'Pending',
  return_for_edit: 'Returned',
  returned: 'Returned',
  // Client type
  individual: 'Individual',
  company: 'Company',
};

export function StatusBadge({ status, label, variant = 'unit', className }: StatusBadgeProps) {
  const displayLabel = label ?? LABELS[status] ?? status.replace(/_/g, ' ');
  const bgClass = getBgClass(status, variant);
  const dotClass = getDotClass(status);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5',
        'text-[11px] font-semibold leading-tight tracking-wide whitespace-nowrap',
        bgClass,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotClass)} />
      {displayLabel}
    </span>
  );
}
