'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Contract, PaymentSchedule, PaymentScheduleSummary, Approval, PlanType } from '@/types';
import { CONTRACT_STATUS_COLORS, PAYMENT_SCHEDULE_STATUS_COLORS, APPROVAL_STATUS_COLORS, APPROVAL_STAGE_LABELS } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
  Send, CheckCircle2, XCircle, RotateCcw, Plus, CalendarClock,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const currencyFmt = new Intl.NumberFormat('en-US');
const fmtCurrency = (amount: number) => currencyFmt.format(amount);
const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

const PLAN_LABELS: Record<PlanType, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  semi_annual: 'Semi-Annual',
  annual: 'Annual',
  custom: 'Custom',
};

// ─── Component ────────────────────────────────────────────────────────────────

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

  // Payment schedule state
  const [schedules, setSchedules] = useState<PaymentSchedule[]>([]);
  const [scheduleSummary, setScheduleSummary] = useState<PaymentScheduleSummary | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(true);

  // Approval history state
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [approvalLoading, setApprovalLoading] = useState(true);

  // Generate schedule dialog state
  const [genScheduleOpen, setGenScheduleOpen] = useState(false);
  const [genPlanType, setGenPlanType] = useState<PlanType>('monthly');
  const [genDownPayment, setGenDownPayment] = useState('');
  const [genFirstDueDate, setGenFirstDueDate] = useState('');
  const [genCustomInstallments, setGenCustomInstallments] = useState<{ amount: string; dueDate: string }[]>([
    { amount: '', dueDate: '' },
  ]);

  // Update payment dialog state
  const [updatePaymentOpen, setUpdatePaymentOpen] = useState(false);
  const [updatePaymentItem, setUpdatePaymentItem] = useState<PaymentSchedule | null>(null);
  const [updatePaidAmount, setUpdatePaidAmount] = useState('');

  // Submit for approval dialog
  const [submitApprovalOpen, setSubmitApprovalOpen] = useState(false);

  // Activate dialog
  const [activateOpen, setActivateOpen] = useState(false);

  // ─── Data Fetching ──────────────────────────────────────────────────────────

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
      // Schedule may not exist yet (404) — that's ok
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

  // ─── Actions ────────────────────────────────────────────────────────────────

  async function handleCancel() {
    if (!contract) return;
    setFormLoading(true);
    try {
      const data = await apiFetch<Contract>(`/contracts/${contract.id}/cancel`, {
        method: 'POST',
      });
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
      await apiFetch(`/contracts/${contract.id}`, {
        method: 'DELETE',
      });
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
      // Update locally
      setSchedules((prev) => prev.map((s) => (s.id === data.id ? data : s)));
      fetchSchedule(); // Refresh summary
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
      const data = await apiFetch<Contract>(`/contracts/${contract.id}/submit-for-approval`, {
        method: 'POST',
      });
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
      const data = await apiFetch<Contract>(`/contracts/${contract.id}/activate`, {
        method: 'POST',
      });
      toast.success('Contract activated');
      setActivateOpen(false);
      setContract(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to activate contract');
    } finally {
      setFormLoading(false);
    }
  }

  // ─── Computed ───────────────────────────────────────────────────────────────

  const hasSchedule = schedules.length > 0;
  const canSubmitForApproval = canManage && contract?.status === 'draft' && hasSchedule;
  const canActivate = isAdmin && contract?.status === 'approved';

  // ─── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-60 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!contract) return null;

  const unitCount = contract.units?.length || contract._count?.units || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/contracts">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <h2 className="text-2xl font-bold tracking-tight">{contract.contractNumber}</h2>
          <p className="text-muted-foreground">Contract details</p>
        </div>
        <Badge
          variant="outline"
          className={cn('text-xs shrink-0', CONTRACT_STATUS_COLORS[contract.status] || '')}
        >
          {contract.status}
        </Badge>
        <div className="flex gap-2 flex-wrap">
          {/* Cancel — only draft */}
          {canManage && contract.status === 'draft' && (
            <Button variant="destructive" size="sm" onClick={() => setCancelOpen(true)}>
              <CalendarOff className="w-4 h-4 mr-1" />
              Cancel
            </Button>
          )}
          {/* Delete — only draft + Admin */}
          {isAdmin && contract.status === 'draft' && (
            <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="w-4 h-4 mr-1" />
              Delete
            </Button>
          )}
          {/* Submit for Approval — draft + has schedule + canManage */}
          {canSubmitForApproval && (
            <Button size="sm" onClick={() => setSubmitApprovalOpen(true)}>
              <Send className="w-4 h-4 mr-1" />
              Submit for Approval
            </Button>
          )}
          {/* Activate — approved + Admin */}
          {canActivate && (
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setActivateOpen(true)}>
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Activate Contract
            </Button>
          )}
        </div>
      </div>

      {/* Contract Info Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Contract Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Client</p>
              {contract.client ? (
                <div>
                  <Link
                    href={`/clients/${contract.client.id}`}
                    className="text-sm font-medium hover:underline"
                  >
                    {contract.client.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">{contract.client.phone}</p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No client</p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Reservation Source</p>
              {contract.reservation ? (
                <div>
                  <Link
                    href={`/reservations/${contract.reservation.id}`}
                    className="text-sm font-mono hover:underline"
                  >
                    {contract.reservation.reservationNumber}
                  </Link>
                  {contract.reservation.lead && (
                    <p className="text-xs text-muted-foreground">
                      Lead: {contract.reservation.lead.name}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Direct (no reservation)</p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Start Date</p>
              <p className="text-sm">{formatDate(contract.startDate)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">End Date</p>
              <p className="text-sm">{formatDate(contract.endDate)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Duration</p>
              <p className="text-sm">{contract.durationMonths} month(s)</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Status</p>
              <Badge
                variant="outline"
                className={cn('text-xs mt-1', CONTRACT_STATUS_COLORS[contract.status])}
              >
                {contract.status}
              </Badge>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Created</p>
              <p className="text-sm">{formatDate(contract.createdAt)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Last Updated</p>
              <p className="text-sm">{formatDate(contract.updatedAt)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pricing Totals Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Pricing Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Rent</span>
            <span className="font-mono font-medium">{fmtCurrency(contract.totalRent)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Services</span>
            <span className="font-mono font-medium">{fmtCurrency(contract.totalServices)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Marketing</span>
            <span className="font-mono font-medium">{fmtCurrency(contract.totalMarketing)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Insurance</span>
            <span className="font-mono font-medium">{fmtCurrency(contract.totalInsurance)}</span>
          </div>
          <Separator />
          <div className="flex justify-between font-bold text-lg">
            <span>Grand Total</span>
            <span className="font-mono">{fmtCurrency(contract.grandTotal)}</span>
          </div>
        </CardContent>
      </Card>

      {/* ─── Payment Schedule Section ──────────────────────────────────────── */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Payment Schedule
          </CardTitle>
          {canManage && contract.status === 'draft' && (
            <Button size="sm" variant="outline" onClick={() => setGenScheduleOpen(true)}>
              <CalendarClock className="w-4 h-4 mr-1" />
              Generate Schedule
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {scheduleLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : !hasSchedule ? (
            <div className="py-8 text-center">
              <CreditCard className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No payment schedule generated yet.</p>
              {canManage && contract.status === 'draft' && (
                <Button size="sm" className="mt-3" onClick={() => setGenScheduleOpen(true)}>
                  <Plus className="w-4 h-4 mr-1" />
                  Generate Schedule
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* Summary bar */}
              {scheduleSummary && (
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground">Total Scheduled</p>
                    <p className="text-sm font-mono font-bold">{fmtCurrency(scheduleSummary.totalScheduled)}</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-emerald-50 dark:bg-emerald-900/20">
                    <p className="text-xs text-muted-foreground">Total Paid</p>
                    <p className="text-sm font-mono font-bold text-emerald-700 dark:text-emerald-400">{fmtCurrency(scheduleSummary.totalPaid)}</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20">
                    <p className="text-xs text-muted-foreground">Total Remaining</p>
                    <p className="text-sm font-mono font-bold text-amber-700 dark:text-amber-400">{fmtCurrency(scheduleSummary.totalRemaining)}</p>
                  </div>
                </div>
              )}

              {/* Schedule Table */}
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs w-12">#</TableHead>
                      <TableHead className="text-xs">Type</TableHead>
                      <TableHead className="text-xs text-right">Amount</TableHead>
                      <TableHead className="text-xs">Due Date</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      <TableHead className="text-xs text-right hidden sm:table-cell">Paid</TableHead>
                      <TableHead className="text-xs text-right hidden sm:table-cell">Remaining</TableHead>
                      {(canFinance && (contract.status === 'approved' || contract.status === 'active')) && (
                        <TableHead className="text-xs text-right">Action</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {schedules.map((sched) => {
                      const remaining = sched.amount - sched.paidAmount;
                      return (
                        <TableRow key={sched.id}>
                          <TableCell className="text-xs font-medium">{sched.installmentNumber}</TableCell>
                          <TableCell className="text-xs">
                            <Badge variant="outline" className="text-xs">
                              {sched.chargeType === 'down_payment' ? 'Down Payment' : 'Installment'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-right font-mono font-medium">{fmtCurrency(sched.amount)}</TableCell>
                          <TableCell className="text-xs">{formatDate(sched.dueDate)}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={cn('text-xs', PAYMENT_SCHEDULE_STATUS_COLORS[sched.status])}>
                              {sched.status.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-right font-mono hidden sm:table-cell">
                            {fmtCurrency(sched.paidAmount)}
                          </TableCell>
                          <TableCell className="text-xs text-right font-mono hidden sm:table-cell">
                            {fmtCurrency(remaining)}
                          </TableCell>
                          {(canFinance && (contract.status === 'approved' || contract.status === 'active')) && (
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 text-xs"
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
            </>
          )}
        </CardContent>
      </Card>

      {/* ─── Approval History Section ──────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Approval History</CardTitle>
        </CardHeader>
        <CardContent>
          {approvalLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : approvals.length === 0 ? (
            <div className="py-8 text-center">
              <CalendarClock className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No approval history yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Stage</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                    <TableHead className="text-xs hidden sm:table-cell">Reviewer</TableHead>
                    <TableHead className="text-xs hidden sm:table-cell">Reviewed At</TableHead>
                    <TableHead className="text-xs hidden md:table-cell">Comment</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {approvals.map((appr) => (
                    <TableRow key={appr.id}>
                      <TableCell className="text-xs font-medium">
                        {APPROVAL_STAGE_LABELS[appr.approvalStage] || appr.approvalStage}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn('text-xs', APPROVAL_STATUS_COLORS[appr.status])}
                        >
                          {appr.status.replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs hidden sm:table-cell">
                        {appr.reviewer?.name || '—'}
                      </TableCell>
                      <TableCell className="text-xs hidden sm:table-cell">
                        {appr.reviewedAt ? formatDate(appr.reviewedAt) : '—'}
                      </TableCell>
                      <TableCell className="text-xs hidden md:table-cell max-w-48 truncate">
                        {appr.comment || '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Contract Units Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Contract Units ({unitCount})</CardTitle>
        </CardHeader>
        <CardContent>
          {contract.units && contract.units.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Unit</TableHead>
                    <TableHead className="text-xs text-right hidden sm:table-cell">Int. Area</TableHead>
                    <TableHead className="text-xs text-right hidden sm:table-cell">Ext. Area</TableHead>
                    <TableHead className="text-xs text-right hidden md:table-cell">Rent (Int)</TableHead>
                    <TableHead className="text-xs text-right hidden md:table-cell">Rent (Ext)</TableHead>
                    <TableHead className="text-xs text-right hidden lg:table-cell">Svc (Int)</TableHead>
                    <TableHead className="text-xs text-right hidden lg:table-cell">Svc (Ext)</TableHead>
                    <TableHead className="text-xs text-right hidden xl:table-cell">Marketing %</TableHead>
                    <TableHead className="text-xs text-right hidden xl:table-cell">Insurance</TableHead>
                    <TableHead className="text-xs text-right">Unit Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contract.units.map((cu) => (
                    <TableRow key={cu.id}>
                      <TableCell className="text-xs">
                        <span className="font-mono font-medium">{cu.unit?.unitCode || cu.unitId}</span>
                        <span className="text-muted-foreground ml-1 hidden sm:inline">{cu.unit?.unitName}</span>
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden sm:table-cell">
                        {cu.internalAreaSnapshot.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden sm:table-cell">
                        {cu.externalAreaSnapshot.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden md:table-cell">
                        {fmtCurrency(cu.rentPriceInternalSnapshot)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden md:table-cell">
                        {fmtCurrency(cu.rentPriceExternalSnapshot)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden lg:table-cell">
                        {fmtCurrency(cu.servicePriceInternalSnapshot)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden lg:table-cell">
                        {fmtCurrency(cu.servicePriceExternalSnapshot)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden xl:table-cell">
                        {cu.marketingPercentageSnapshot}%
                      </TableCell>
                      <TableCell className="text-xs text-right hidden xl:table-cell">
                        <div className="text-xs text-muted-foreground">{cu.insuranceTypeSnapshot}</div>
                        <div className="font-mono">{fmtCurrency(cu.insuranceValueSnapshot)}</div>
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono font-medium">
                        {fmtCurrency(cu.unitTotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="py-8 text-center">
              <FileText className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No unit details available for this contract.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ─── Cancel AlertDialog ──────────────────────────────────────────────── */}
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Contract</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel contract{' '}
              <strong>{contract.contractNumber}</strong>? This will mark the contract
              as cancelled and release any held units.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancel}
              disabled={formLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Cancel Contract
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ─── Delete AlertDialog ──────────────────────────────────────────────── */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Contract</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete contract{' '}
              <strong>{contract.contractNumber}</strong>? This action cannot be undone.
              Only draft contracts can be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={formLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete Contract
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ─── Generate Schedule Dialog ───────────────────────────────────────── */}
      <Dialog open={genScheduleOpen} onOpenChange={setGenScheduleOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Generate Payment Schedule</DialogTitle>
            <DialogDescription>
              Choose a plan type to automatically generate installment payments for this contract.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Plan Type */}
            <div className="space-y-2">
              <Label>Plan Type</Label>
              <Select value={genPlanType} onValueChange={(v) => setGenPlanType(v as PlanType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PLAN_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Down Payment (optional) */}
            {genPlanType !== 'custom' && (
              <div className="space-y-2">
                <Label>Down Payment (optional)</Label>
                <Input
                  type="number"
                  min={0}
                  placeholder="Leave empty for no down payment"
                  value={genDownPayment}
                  onChange={(e) => setGenDownPayment(e.target.value)}
                />
              </div>
            )}

            {/* First Due Date (optional) */}
            {genPlanType !== 'custom' && (
              <div className="space-y-2">
                <Label>First Due Date (optional)</Label>
                <Input
                  type="date"
                  value={genFirstDueDate}
                  onChange={(e) => setGenFirstDueDate(e.target.value)}
                />
              </div>
            )}

            {/* Custom Installments */}
            {genPlanType === 'custom' && (
              <div className="space-y-3">
                <Label>Custom Installments</Label>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {genCustomInstallments.map((inst, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground w-6 shrink-0">#{idx + 1}</span>
                      <Input
                        type="number"
                        min={0}
                        placeholder="Amount"
                        className="flex-1"
                        value={inst.amount}
                        onChange={(e) => {
                          const updated = [...genCustomInstallments];
                          updated[idx] = { ...updated[idx], amount: e.target.value };
                          setGenCustomInstallments(updated);
                        }}
                      />
                      <Input
                        type="date"
                        className="flex-1"
                        value={inst.dueDate}
                        onChange={(e) => {
                          const updated = [...genCustomInstallments];
                          updated[idx] = { ...updated[idx], dueDate: e.target.value };
                          setGenCustomInstallments(updated);
                        }}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-destructive"
                        onClick={() => {
                          if (genCustomInstallments.length > 1) {
                            setGenCustomInstallments((prev) => prev.filter((_, i) => i !== idx));
                          }
                        }}
                      >
                        <XCircle className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setGenCustomInstallments((prev) => [...prev, { amount: '', dueDate: '' }])
                  }
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add Installment
                </Button>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenScheduleOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleGenerateSchedule} disabled={formLoading}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Update Payment Dialog ─────────────────────────────────────────── */}
      <Dialog open={updatePaymentOpen} onOpenChange={setUpdatePaymentOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update Payment</DialogTitle>
            <DialogDescription>
              Update the paid amount for installment #{updatePaymentItem?.installmentNumber}
            </DialogDescription>
          </DialogHeader>
          {updatePaymentItem && (
            <div className="space-y-4">
              <div className="grid gap-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Charge Type</span>
                  <span className="font-medium">
                    {updatePaymentItem.chargeType === 'down_payment' ? 'Down Payment' : 'Installment'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="font-mono font-medium">{fmtCurrency(updatePaymentItem.amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Due Date</span>
                  <span>{formatDate(updatePaymentItem.dueDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Current Paid</span>
                  <span className="font-mono">{fmtCurrency(updatePaymentItem.paidAmount)}</span>
                </div>
                <Separator />
              </div>
              <div className="space-y-2">
                <Label htmlFor="update-paid-amount">New Paid Amount</Label>
                <Input
                  id="update-paid-amount"
                  type="number"
                  min={0}
                  step={0.01}
                  max={updatePaymentItem.amount}
                  value={updatePaidAmount}
                  onChange={(e) => setUpdatePaidAmount(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Maximum: {fmtCurrency(updatePaymentItem.amount)}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setUpdatePaymentOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdatePayment} disabled={formLoading || !updatePaidAmount}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Submit for Approval Dialog ────────────────────────────────────── */}
      <AlertDialog open={submitApprovalOpen} onOpenChange={setSubmitApprovalOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit for Approval</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to submit contract <strong>{contract.contractNumber}</strong> for
              approval? The contract will enter the approval workflow and cannot be edited until approved
              or returned for edits.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSubmitForApproval} disabled={formLoading}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Submit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ─── Activate Contract Dialog ──────────────────────────────────────── */}
      <AlertDialog open={activateOpen} onOpenChange={setActivateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Activate Contract</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to activate contract <strong>{contract.contractNumber}</strong>? The
              contract will become active and the tenant can begin their lease. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleActivate}
              disabled={formLoading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Activate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
