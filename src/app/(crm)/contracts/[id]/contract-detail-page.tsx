'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Contract, PaymentSchedule, PaymentScheduleSummary, Approval, PlanType } from '@/types';
import { APPROVAL_STAGE_LABELS } from '@/types';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  ArrowLeft, CalendarOff, Trash2, Loader2, FileText, CreditCard,
  Send, CheckCircle2, XCircle, Plus, CalendarClock, Map,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { StatusBadge, EmptyState } from '@/components/sam';
import { cn } from '@/lib/utils';

const currencyFmt = new Intl.NumberFormat('en-US');
const fmtCurrency = (amount: number) => currencyFmt.format(amount);
const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

const PLAN_LABELS: Record<PlanType, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  semi_annual: 'Semi-Annual',
  annual: 'Annual',
  custom: 'Custom',
};

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--sam-text-muted)' }}>
      {children}
    </p>
  );
}

function FieldValue({ children, mono }: { children: React.ReactNode; mono?: boolean }) {
  return (
    <div className={cn('text-[13px]', mono && 'font-mono tabular-nums')} style={{ color: 'var(--sam-text-body)' }}>
      {children}
    </div>
  );
}

function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div
      className="flex items-center justify-between px-5 py-3.5 border-b"
      style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
    >
      <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>{title}</h2>
      {action && <div>{action}</div>}
    </div>
  );
}

export function ContractDetailPage() {
  const params = useParams();
  const router = useRouter();
  const contractId = params.id as string;
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Admin';
  const isFinance = user?.role === 'Finance';
  const isSalesMgr = user?.role === 'Sales Manager';
  const canManage = isAdmin || user?.role === 'Sales' || isSalesMgr;
  const canFinance = isAdmin || isFinance;

  const [contract, setContract] = useState<Contract | null>(null);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [schedules, setSchedules] = useState<PaymentSchedule[]>([]);
  const [scheduleSummary, setScheduleSummary] = useState<PaymentScheduleSummary | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(true);

  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [approvalLoading, setApprovalLoading] = useState(true);

  const [genScheduleOpen, setGenScheduleOpen] = useState(false);
  const [genPlanType, setGenPlanType] = useState<PlanType>('monthly');
  const [genDownPayment, setGenDownPayment] = useState('');
  const [genFirstDueDate, setGenFirstDueDate] = useState('');
  const [genCustomInstallments, setGenCustomInstallments] = useState<{ amount: string; dueDate: string }[]>([
    { amount: '', dueDate: '' },
  ]);

  const [updatePaymentOpen, setUpdatePaymentOpen] = useState(false);
  const [updatePaymentItem, setUpdatePaymentItem] = useState<PaymentSchedule | null>(null);
  const [updatePaidAmount, setUpdatePaidAmount] = useState('');

  const [submitApprovalOpen, setSubmitApprovalOpen] = useState(false);
  const [activateOpen, setActivateOpen] = useState(false);

  const fetchContract = useCallback(async () => {
    try {
      const data = await apiFetch<Contract>(`/contracts/${contractId}`);
      setContract(data);
    } catch {
      toast.error('Failed to load contract');
      router.push('/contracts');
    } finally {
      setLoading(false);
    }
  }, [contractId, router]);

  const fetchSchedule = useCallback(async () => {
    try {
      const data = await apiFetch<{ schedules: PaymentSchedule[]; summary: PaymentScheduleSummary }>(
        `/contracts/${contractId}/payment-schedule`,
      );
      setSchedules(data.schedules || []);
      setScheduleSummary(data.summary || null);
    } catch {
      setSchedules([]);
      setScheduleSummary(null);
    } finally {
      setScheduleLoading(false);
    }
  }, [contractId]);

  const fetchApprovals = useCallback(async () => {
    try {
      const data = await apiFetch<Approval[]>(`/contracts/${contractId}/approvals`);
      setApprovals(data);
    } catch {
      setApprovals([]);
    } finally {
      setApprovalLoading(false);
    }
  }, [contractId]);

  useEffect(() => {
    fetchContract();
    fetchSchedule();
    fetchApprovals();
  }, [fetchContract, fetchSchedule, fetchApprovals]);

  const refreshAll = useCallback(() => {
    fetchContract();
    fetchSchedule();
    fetchApprovals();
  }, [fetchContract, fetchSchedule, fetchApprovals]);

  async function handleCancel() {
    if (!contract) return;
    setFormLoading(true);
    try {
      const data = await apiFetch<Contract>(`/contracts/${contract.id}/cancel`, { method: 'POST' });
      toast.success('Contract cancelled');
      setCancelOpen(false);
      setContract(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel contract');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete() {
    if (!contract) return;
    setFormLoading(true);
    try {
      await apiFetch(`/contracts/${contract.id}`, { method: 'DELETE' });
      toast.success('Contract deleted');
      setDeleteOpen(false);
      router.push('/contracts');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete contract');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleGenerateSchedule() {
    if (!contract) return;
    setFormLoading(true);
    try {
      const body: Record<string, unknown> = { planType: genPlanType };
      if (genDownPayment) body.downPaymentAmount = parseFloat(genDownPayment);
      if (genFirstDueDate) body.firstDueDate = genFirstDueDate;
      if (genPlanType === 'custom') {
        const customInstallments = genCustomInstallments
          .filter((i) => i.amount && i.dueDate)
          .map((i) => ({ amount: parseFloat(i.amount), dueDate: i.dueDate }));
        body.customInstallments = customInstallments;
      }
      await apiFetch(`/contracts/${contract.id}/payment-schedule/generate`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      toast.success('Payment schedule generated');
      setGenScheduleOpen(false);
      fetchSchedule();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate schedule');
    } finally {
      setFormLoading(false);
    }
  }

  function openUpdatePayment(scheduleItem: PaymentSchedule) {
    setUpdatePaymentItem(scheduleItem);
    setUpdatePaidAmount(String(scheduleItem.paidAmount));
    setUpdatePaymentOpen(true);
  }

  async function handleUpdatePayment() {
    if (!updatePaymentItem) return;
    setFormLoading(true);
    try {
      const data = await apiFetch<PaymentSchedule>(`/payment-schedules/${updatePaymentItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ paidAmount: parseFloat(updatePaidAmount) }),
      });
      toast.success('Payment updated');
      setUpdatePaymentOpen(false);
      setUpdatePaymentItem(null);
      setSchedules((prev) => prev.map((s) => (s.id === data.id ? data : s)));
      fetchSchedule();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update payment');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleSubmitForApproval() {
    if (!contract) return;
    setFormLoading(true);
    try {
      const data = await apiFetch<Contract>(`/contracts/${contract.id}/submit-for-approval`, { method: 'POST' });
      toast.success('Contract submitted for approval');
      setSubmitApprovalOpen(false);
      setContract(data);
      fetchApprovals();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit for approval');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleActivate() {
    if (!contract) return;
    setFormLoading(true);
    try {
      const data = await apiFetch<Contract>(`/contracts/${contract.id}/activate`, { method: 'POST' });
      toast.success('Contract activated');
      setActivateOpen(false);
      setContract(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to activate contract');
    } finally {
      setFormLoading(false);
    }
  }

  const hasSchedule = schedules.length > 0;
  const canSubmitForApproval = canManage && contract?.status === 'draft' && hasSchedule;
  const canActivate = isAdmin && contract?.status === 'approved';

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-48 w-full rounded-[12px]" />
        <Skeleton className="h-64 w-full rounded-[12px]" />
      </div>
    );
  }

  if (!contract) return null;

  const unitCount = contract.units?.length || contract._count?.units || 0;

  return (
    <div className="space-y-5">
      {/* Back nav */}
      <Link
        href="/contracts"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium"
        style={{ color: 'var(--sam-text-muted)' }}
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Contracts
      </Link>

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1
              className="text-[22px] font-semibold tracking-tight"
              style={{ color: 'var(--sam-text-strong)', letterSpacing: '-0.01em' }}
            >
              {contract.contractNumber}
            </h1>
            <StatusBadge status={contract.status} variant="contract" />
          </div>
          <p className="text-[13px] mt-1" style={{ color: 'var(--sam-text-muted)' }}>
            {contract.client?.name ?? 'No client'}
            {contract.durationMonths ? ` · ${contract.durationMonths} month lease` : ''}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canManage && contract.status === 'draft' && (
            <Button
              variant="outline"
              size="sm"
              className="text-[12px] gap-1.5"
              style={{ borderColor: '#FBC9C9', color: '#7A1F1F', backgroundColor: '#FEF1F1' }}
              onClick={() => setCancelOpen(true)}
            >
              <CalendarOff className="w-3.5 h-3.5" />
              Cancel
            </Button>
          )}
          {isAdmin && contract.status === 'draft' && (
            <Button
              variant="outline"
              size="sm"
              className="text-[12px] gap-1.5 text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </Button>
          )}
          {canSubmitForApproval && (
            <Button
              size="sm"
              className="text-[12px] font-medium gap-1.5"
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
              onClick={() => setSubmitApprovalOpen(true)}
            >
              <Send className="w-3.5 h-3.5" />
              Submit for Approval
            </Button>
          )}
          {canActivate && (
            <Button
              size="sm"
              className="text-[12px] font-medium gap-1.5"
              style={{ backgroundColor: '#145A3C', color: '#EAF6F0' }}
              onClick={() => setActivateOpen(true)}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Activate Contract
            </Button>
          )}
        </div>
      </div>

      {/* Two-column layout: contract info + pricing */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Contract Info */}
        <div className="sam-panel overflow-hidden lg:col-span-2">
          <SectionHeader title="Contract Information" />
          <div className="px-5 py-4">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <FieldLabel>Client</FieldLabel>
                {contract.client ? (
                  <div>
                    <Link
                      href={`/clients/${contract.client.id}`}
                      className="text-[13px] font-medium"
                      style={{ color: 'var(--sam-advisory)' }}
                    >
                      {contract.client.name}
                    </Link>
                    <p className="text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>{contract.client.phone}</p>
                  </div>
                ) : (
                  <FieldValue><span style={{ color: 'var(--sam-text-muted)' }}>No client</span></FieldValue>
                )}
              </div>
              <div>
                <FieldLabel>Reservation Source</FieldLabel>
                {contract.reservation ? (
                  <div>
                    <Link
                      href={`/reservations/${contract.reservation.id}`}
                      className="text-[13px] font-mono font-medium"
                      style={{ color: 'var(--sam-advisory)' }}
                    >
                      {contract.reservation.reservationNumber}
                    </Link>
                    {contract.reservation.lead && (
                      <p className="text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>
                        Lead: {contract.reservation.lead.name}
                      </p>
                    )}
                  </div>
                ) : (
                  <FieldValue><span style={{ color: 'var(--sam-text-muted)' }}>Direct</span></FieldValue>
                )}
              </div>
              <div>
                <FieldLabel>Start Date</FieldLabel>
                <FieldValue>{formatDate(contract.startDate)}</FieldValue>
              </div>
              <div>
                <FieldLabel>End Date</FieldLabel>
                <FieldValue>{formatDate(contract.endDate)}</FieldValue>
              </div>
              <div>
                <FieldLabel>Duration</FieldLabel>
                <FieldValue>{contract.durationMonths} month(s)</FieldValue>
              </div>
              <div>
                <FieldLabel>Status</FieldLabel>
                <div className="mt-1">
                  <StatusBadge status={contract.status} variant="contract" />
                </div>
              </div>
              <div>
                <FieldLabel>Created</FieldLabel>
                <FieldValue>{formatDate(contract.createdAt)}</FieldValue>
              </div>
              <div>
                <FieldLabel>Last Updated</FieldLabel>
                <FieldValue>{formatDate(contract.updatedAt)}</FieldValue>
              </div>
            </div>
          </div>
        </div>

        {/* Pricing Summary */}
        <div className="sam-panel overflow-hidden">
          <SectionHeader title="Pricing Summary" />
          <div className="px-5 py-4 space-y-2.5">
            {[
              { label: 'Total Rent', value: contract.totalRent },
              { label: 'Total Services', value: contract.totalServices },
              { label: 'Total Marketing', value: contract.totalMarketing },
              { label: 'Total Insurance', value: contract.totalInsurance },
            ].map(({ label, value }) => (
              <div key={label} className="flex items-center justify-between">
                <span className="text-[12px]" style={{ color: 'var(--sam-text-muted)' }}>{label}</span>
                <span className="text-[13px] font-mono tabular-nums" style={{ color: 'var(--sam-text-body)' }}>
                  {fmtCurrency(value)}
                </span>
              </div>
            ))}
            <div className="h-px mt-1" style={{ backgroundColor: 'var(--sam-divider)' }} />
            <div className="flex items-baseline justify-between pt-1">
              <span className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Grand Total</span>
              <span
                className="text-[20px] font-bold font-mono tabular-nums"
                style={{ color: 'var(--sam-ink-navy)', letterSpacing: '-0.01em' }}
              >
                {fmtCurrency(contract.grandTotal)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Schedule */}
      <div className="sam-panel overflow-hidden">
        <SectionHeader
          title={`Payment Schedule${hasSchedule ? ` (${schedules.length})` : ''}`}
          action={
            canManage && contract.status === 'draft' ? (
              <Button
                size="sm"
                variant="outline"
                className="text-[11px] gap-1"
                style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
                onClick={() => setGenScheduleOpen(true)}
              >
                <CalendarClock className="w-3 h-3" />
                Generate Schedule
              </Button>
            ) : undefined
          }
        />

        {/* Schedule summary bar */}
        {scheduleSummary && hasSchedule && (
          <div
            className="grid grid-cols-3 gap-px border-b"
            style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-border)' }}
          >
            {[
              { label: 'Scheduled', value: scheduleSummary.totalScheduled, color: 'var(--sam-text-body)' },
              { label: 'Paid', value: scheduleSummary.totalPaid, color: '#145A3C' },
              { label: 'Remaining', value: scheduleSummary.totalRemaining, color: '#6B5208' },
            ].map(({ label, value, color }) => (
              <div
                key={label}
                className="px-4 py-3 text-center"
                style={{ backgroundColor: 'var(--sam-surface)' }}
              >
                <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--sam-text-muted)' }}>
                  {label}
                </p>
                <p className="text-[14px] font-mono font-semibold tabular-nums mt-0.5" style={{ color }}>
                  {fmtCurrency(value)}
                </p>
              </div>
            ))}
          </div>
        )}

        {scheduleLoading ? (
          <div className="p-5 space-y-2.5">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : !hasSchedule ? (
          <EmptyState
            icon={CreditCard}
            title="No payment schedule"
            description={canManage && contract.status === 'draft'
              ? 'Generate a payment schedule to submit this contract for approval.'
              : 'No payment schedule has been generated for this contract.'}
            action={canManage && contract.status === 'draft' ? (
              <Button
                size="sm"
                className="text-[12px] gap-1.5"
                style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
                onClick={() => setGenScheduleOpen(true)}
              >
                <Plus className="w-3.5 h-3.5" />
                Generate Schedule
              </Button>
            ) : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <Table className="sam-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right hidden sm:table-cell">Paid</TableHead>
                  <TableHead className="text-right hidden sm:table-cell">Remaining</TableHead>
                  {canFinance && (contract.status === 'approved' || contract.status === 'active') && (
                    <TableHead className="text-right">Action</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.map((sched) => {
                  const remaining = sched.amount - sched.paidAmount;
                  return (
                    <TableRow key={sched.id}>
                      <TableCell className="text-[12px] font-medium tabular-nums" style={{ color: 'var(--sam-text-muted)' }}>
                        {sched.installmentNumber}
                      </TableCell>
                      <TableCell className="text-[12px]" style={{ color: 'var(--sam-text-body)' }}>
                        {sched.chargeType === 'down_payment' ? 'Down Payment' : 'Installment'}
                      </TableCell>
                      <TableCell className="text-[12px] text-right font-mono tabular-nums font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
                        {fmtCurrency(sched.amount)}
                      </TableCell>
                      <TableCell className="text-[12px]" style={{ color: 'var(--sam-text-body)' }}>
                        {formatDate(sched.dueDate)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={sched.status} variant="payment" />
                      </TableCell>
                      <TableCell className="text-[12px] text-right font-mono tabular-nums hidden sm:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                        {fmtCurrency(sched.paidAmount)}
                      </TableCell>
                      <TableCell className="text-[12px] text-right font-mono tabular-nums hidden sm:table-cell" style={{ color: 'var(--sam-text-muted)' }}>
                        {fmtCurrency(remaining)}
                      </TableCell>
                      {canFinance && (contract.status === 'approved' || contract.status === 'active') && (
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[11px]"
                            onClick={() => openUpdatePayment(sched)}
                          >
                            Edit
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Approval History */}
      <div className="sam-panel overflow-hidden">
        <SectionHeader title="Approval History" />
        {approvalLoading ? (
          <div className="p-5 space-y-2.5">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : approvals.length === 0 ? (
          <EmptyState icon={CalendarClock} title="No approval history" description="This contract has not entered the approval workflow." />
        ) : (
          <div className="overflow-x-auto">
            <Table className="sam-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Stage</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden sm:table-cell">Reviewer</TableHead>
                  <TableHead className="hidden sm:table-cell">Reviewed</TableHead>
                  <TableHead className="hidden md:table-cell">Comment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvals.map((appr) => (
                  <TableRow key={appr.id}>
                    <TableCell>
                      <StatusBadge status={appr.approvalStage} variant="stage" />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={appr.status} variant="approval" />
                    </TableCell>
                    <TableCell className="text-[12px] hidden sm:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                      {appr.reviewer?.name || '—'}
                    </TableCell>
                    <TableCell className="text-[12px] hidden sm:table-cell" style={{ color: 'var(--sam-text-muted)' }}>
                      {appr.reviewedAt ? formatDate(appr.reviewedAt) : '—'}
                    </TableCell>
                    <TableCell className="text-[12px] hidden md:table-cell max-w-48 truncate" style={{ color: 'var(--sam-text-muted)' }}>
                      {appr.comment || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Contract Units */}
      <div className="sam-panel overflow-hidden">
        <SectionHeader title={`Contract Units (${unitCount})`} />
        {contract.units && contract.units.length > 0 ? (
          <div className="overflow-x-auto">
            <Table className="sam-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Unit</TableHead>
                  <TableHead className="text-right hidden sm:table-cell">Int. Area</TableHead>
                  <TableHead className="text-right hidden sm:table-cell">Ext. Area</TableHead>
                  <TableHead className="text-right hidden md:table-cell">Rent (Int)</TableHead>
                  <TableHead className="text-right hidden md:table-cell">Rent (Ext)</TableHead>
                  <TableHead className="text-right hidden lg:table-cell">Svc (Int)</TableHead>
                  <TableHead className="text-right hidden lg:table-cell">Svc (Ext)</TableHead>
                  <TableHead className="text-right hidden xl:table-cell">Mktg %</TableHead>
                  <TableHead className="text-right hidden xl:table-cell">Insurance</TableHead>
                  <TableHead className="text-right">Unit Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contract.units.map((cu) => (
                  <TableRow key={cu.id}>
                    <TableCell>
                      <span className="font-mono text-[12px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
                        {cu.unit?.unitCode || cu.unitId}
                      </span>
                      <span className="text-[11px] ml-1.5 hidden sm:inline" style={{ color: 'var(--sam-text-muted)' }}>
                        {cu.unit?.unitName}
                      </span>
                    </TableCell>
                    <TableCell className="text-right text-[12px] font-mono hidden sm:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                      {cu.internalAreaSnapshot.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right text-[12px] font-mono hidden sm:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                      {cu.externalAreaSnapshot.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right text-[12px] font-mono tabular-nums hidden md:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                      {fmtCurrency(cu.rentPriceInternalSnapshot)}
                    </TableCell>
                    <TableCell className="text-right text-[12px] font-mono tabular-nums hidden md:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                      {fmtCurrency(cu.rentPriceExternalSnapshot)}
                    </TableCell>
                    <TableCell className="text-right text-[12px] font-mono tabular-nums hidden lg:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                      {fmtCurrency(cu.servicePriceInternalSnapshot)}
                    </TableCell>
                    <TableCell className="text-right text-[12px] font-mono tabular-nums hidden lg:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                      {fmtCurrency(cu.servicePriceExternalSnapshot)}
                    </TableCell>
                    <TableCell className="text-right text-[12px] font-mono hidden xl:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                      {cu.marketingPercentageSnapshot}%
                    </TableCell>
                    <TableCell className="text-right hidden xl:table-cell">
                      <p className="text-[10px]" style={{ color: 'var(--sam-text-muted)' }}>{cu.insuranceTypeSnapshot}</p>
                      <p className="text-[12px] font-mono tabular-nums" style={{ color: 'var(--sam-text-body)' }}>{fmtCurrency(cu.insuranceValueSnapshot)}</p>
                    </TableCell>
                    <TableCell className="text-right text-[13px] font-mono tabular-nums font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
                      {fmtCurrency(cu.unitTotal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState icon={FileText} title="No unit details" description="Unit breakdown is not available for this contract." />
        )}
      </div>

      {/* Cancel AlertDialog */}
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Contract</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel contract <strong>{contract.contractNumber}</strong>? This will mark it as cancelled and release any held units.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancel} disabled={formLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Cancel Contract
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete AlertDialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Contract</AlertDialogTitle>
            <AlertDialogDescription>
              Permanently delete contract <strong>{contract.contractNumber}</strong>? This cannot be undone. Only draft contracts can be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={formLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete Contract
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Generate Schedule Dialog */}
      <Dialog open={genScheduleOpen} onOpenChange={setGenScheduleOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Generate Payment Schedule</DialogTitle>
            <DialogDescription>Choose a plan type to generate installment payments for this contract.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Plan Type</Label>
              <Select value={genPlanType} onValueChange={(v) => setGenPlanType(v as PlanType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PLAN_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {genPlanType !== 'custom' && (
              <>
                <div className="space-y-2">
                  <Label>Down Payment (optional)</Label>
                  <Input type="number" min={0} placeholder="Leave empty for no down payment" value={genDownPayment} onChange={(e) => setGenDownPayment(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>First Due Date (optional)</Label>
                  <Input type="date" value={genFirstDueDate} onChange={(e) => setGenFirstDueDate(e.target.value)} />
                </div>
              </>
            )}
            {genPlanType === 'custom' && (
              <div className="space-y-3">
                <Label>Custom Installments</Label>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {genCustomInstallments.map((inst, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-[11px] w-6 shrink-0 text-center" style={{ color: 'var(--sam-text-muted)' }}>#{idx + 1}</span>
                      <Input type="number" min={0} placeholder="Amount" className="flex-1" value={inst.amount} onChange={(e) => { const u = [...genCustomInstallments]; u[idx] = { ...u[idx], amount: e.target.value }; setGenCustomInstallments(u); }} />
                      <Input type="date" className="flex-1" value={inst.dueDate} onChange={(e) => { const u = [...genCustomInstallments]; u[idx] = { ...u[idx], dueDate: e.target.value }; setGenCustomInstallments(u); }} />
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-destructive" aria-label={`Remove installment ${idx + 1}`} onClick={() => { if (genCustomInstallments.length > 1) setGenCustomInstallments((prev) => prev.filter((_, i) => i !== idx)); }}>
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button variant="outline" size="sm" onClick={() => setGenCustomInstallments((prev) => [...prev, { amount: '', dueDate: '' }])}>
                  <Plus className="w-4 h-4 mr-1" />
                  Add Installment
                </Button>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenScheduleOpen(false)}>Cancel</Button>
            <Button onClick={handleGenerateSchedule} disabled={formLoading}
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Update Payment Dialog */}
      <Dialog open={updatePaymentOpen} onOpenChange={setUpdatePaymentOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update Payment</DialogTitle>
            <DialogDescription>Update paid amount for installment #{updatePaymentItem?.installmentNumber}</DialogDescription>
          </DialogHeader>
          {updatePaymentItem && (
            <div className="space-y-4">
              <div className="space-y-2 text-[13px]">
                {[
                  { label: 'Charge Type', value: updatePaymentItem.chargeType === 'down_payment' ? 'Down Payment' : 'Installment' },
                  { label: 'Amount', value: fmtCurrency(updatePaymentItem.amount), mono: true },
                  { label: 'Due Date', value: formatDate(updatePaymentItem.dueDate) },
                  { label: 'Current Paid', value: fmtCurrency(updatePaymentItem.paidAmount), mono: true },
                ].map(({ label, value, mono }) => (
                  <div key={label} className="flex justify-between">
                    <span style={{ color: 'var(--sam-text-muted)' }}>{label}</span>
                    <span className={cn('font-medium', mono && 'font-mono tabular-nums')} style={{ color: 'var(--sam-text-strong)' }}>{value}</span>
                  </div>
                ))}
                <Separator />
              </div>
              <div className="space-y-2">
                <Label htmlFor="update-paid-amount">New Paid Amount</Label>
                <Input id="update-paid-amount" type="number" min={0} step={0.01} max={updatePaymentItem.amount} value={updatePaidAmount} onChange={(e) => setUpdatePaidAmount(e.target.value)} />
                <p className="text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>Maximum: {fmtCurrency(updatePaymentItem.amount)}</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setUpdatePaymentOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdatePayment} disabled={formLoading || !updatePaidAmount}
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Submit for Approval */}
      <AlertDialog open={submitApprovalOpen} onOpenChange={setSubmitApprovalOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit for Approval</AlertDialogTitle>
            <AlertDialogDescription>
              Submit contract <strong>{contract.contractNumber}</strong> for approval? It will enter the sequential approval workflow and cannot be edited until approved or returned.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back</AlertDialogCancel>
            <AlertDialogAction onClick={handleSubmitForApproval} disabled={formLoading}
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Submit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Activate Contract */}
      <AlertDialog open={activateOpen} onOpenChange={setActivateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Activate Contract</AlertDialogTitle>
            <AlertDialogDescription>
              Activate contract <strong>{contract.contractNumber}</strong>? The lease will become active. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back</AlertDialogCancel>
            <AlertDialogAction onClick={handleActivate} disabled={formLoading}
              style={{ backgroundColor: '#145A3C', color: '#EAF6F0' }}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Activate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
