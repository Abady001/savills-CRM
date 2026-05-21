'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Approval } from '@/types';
import { APPROVAL_STATUS_COLORS, APPROVAL_STAGE_LABELS } from '@/types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Loader2, ClipboardCheck, CheckCircle2, XCircle, RotateCcw, RefreshCw, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { PageHeader, StatusBadge, EmptyState } from '@/components/sam';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

// ─── Component ────────────────────────────────────────────────────────────────

export function ApprovalsPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const isAdmin = user?.role === 'Admin';
  const isSalesMgr = user?.role === 'Sales Manager';
  const isFinance = user?.role === 'Finance';

  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Action dialog state
  const [actionDialogOpen, setActionDialogOpen] = useState(false);
  const [actionType, setActionType] = useState<'approve' | 'reject' | 'return_for_edit'>('approve');
  const [actionTarget, setActionTarget] = useState<Approval | null>(null);
  const [actionComment, setActionComment] = useState('');

  // ─── Data Fetching ──────────────────────────────────────────────────────────

  const fetchApprovals = useCallback(async () => {
    try {
      const data = await apiFetch<Approval[]>('/approvals/pending');
      setApprovals(data);
    } catch {
      setApprovals([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  // ─── Role-based visibility ─────────────────────────────────────────────────

  function canActOnStage(stage: string): boolean {
    if (isAdmin) return true;
    if (stage === 'sales_manager' && isSalesMgr) return true;
    if (stage === 'finance' && isFinance) return true;
    if (stage === 'management_admin' && isAdmin) return true;
    return false;
  }

  // Filter approvals the current user can see
  const visibleApprovals = approvals.filter((a) => {
    if (isAdmin) return true;
    if (isSalesMgr && a.approvalStage === 'sales_manager') return true;
    if (isFinance && a.approvalStage === 'finance') return true;
    return false;
  });

  const userCanSeeAny = isAdmin || isSalesMgr || isFinance;

  // ─── Actions ────────────────────────────────────────────────────────────────

  function openActionDialog(approval: Approval, type: 'approve' | 'reject' | 'return_for_edit') {
    setActionTarget(approval);
    setActionType(type);
    setActionComment('');
    setActionDialogOpen(true);
  }

  async function handleAction() {
    if (!actionTarget) return;
    setActionLoading(true);
    try {
      const endpoint = `/approvals/${actionTarget.id}/${actionType}`;
      await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ comment: actionComment || undefined }),
      });
      toast.success(
        actionType === 'approve'
          ? 'Approval recorded'
          : actionType === 'reject'
            ? 'Approval rejected'
            : 'Returned for edit',
      );
      setActionDialogOpen(false);
      setActionTarget(null);
      fetchApprovals();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionLoading(false);
    }
  }

  // ─── Render ─────────────────────────────────────────────────────────────────

  if (!userCanSeeAny) {
    return (
      <div className="space-y-5">
        <PageHeader title="Approvals" description="Contract approval queue and review" />
        <div className="sam-panel">
          <EmptyState
            icon={ClipboardCheck}
            title="No access"
            description="You do not have permission to view approvals."
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Approvals"
        description="Contract approval queue — sequential review workflow"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchApprovals}
            disabled={loading}
            className="text-[12px] gap-1.5"
            style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
          >
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
            Refresh
          </Button>
        }
      />

      {/* Pending Approvals Table */}
      <div className="sam-panel overflow-hidden">
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
        >
          <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
            Pending Approvals
          </h2>
          {visibleApprovals.length > 0 && !loading && (
            <span
              className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold"
              style={{ backgroundColor: 'var(--sam-gold)', color: 'var(--sam-ink-navy)' }}
            >
              {visibleApprovals.length}
            </span>
          )}
        </div>
          {loading ? (
            <div className="p-5 space-y-2.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : visibleApprovals.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No pending approvals"
              description="All approvals have been processed."
            />
          ) : (
            <div className="overflow-x-auto">
              <Table className="sam-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Contract #</TableHead>
                    <TableHead className="hidden md:table-cell">Client</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden sm:table-cell">Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleApprovals.map((appr) => (
                    <TableRow key={appr.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            aria-label={`View contract ${appr.contract?.contractNumber || appr.contractId}`}
                            onClick={() => router.push(`/contracts/${appr.contractId}`)}
                          >
                            <Eye className="w-3 h-3" aria-hidden="true" />
                          </Button>
                          <span className="font-mono text-[12px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
                            {appr.contract?.contractNumber || appr.contractId}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-[13px] hidden md:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                        {appr.contract?.client?.name || '—'}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={appr.approvalStage} variant="stage" />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={appr.status} variant="approval" />
                      </TableCell>
                      <TableCell className="text-[12px] hidden sm:table-cell" style={{ color: 'var(--sam-text-muted)' }}>
                        {formatDate(appr.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        {canActOnStage(appr.approvalStage) && appr.status === 'pending' && (
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px] font-medium gap-1"
                              style={{ borderColor: '#BFE3D0', color: '#145A3C', backgroundColor: '#EAF6F0' }}
                              onClick={() => openActionDialog(appr, 'approve')}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Approve
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px] font-medium gap-1"
                              style={{ borderColor: '#FBC9C9', color: '#7A1F1F', backgroundColor: '#FEF1F1' }}
                              onClick={() => openActionDialog(appr, 'reject')}
                            >
                              <XCircle className="w-3 h-3" />
                              Reject
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px] font-medium gap-1"
                              style={{ borderColor: '#EAD8A1', color: '#6B5208', backgroundColor: '#FBF5E3' }}
                              onClick={() => openActionDialog(appr, 'return_for_edit')}
                            >
                              <RotateCcw className="w-3 h-3" />
                              Return
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
      </div>

      {/* ─── Action Dialog (Approve / Reject / Return) ──────────────────────── */}
      <Dialog open={actionDialogOpen} onOpenChange={setActionDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {actionType === 'approve'
                ? 'Approve'
                : actionType === 'reject'
                  ? 'Reject'
                  : 'Return for Edit'}
            </DialogTitle>
            <DialogDescription>
              {actionTarget && (
                <>
                  Contract: <strong>{actionTarget.contract?.contractNumber || actionTarget.contractId}</strong>
                  <br />
                  Stage: {APPROVAL_STAGE_LABELS[actionTarget.approvalStage] || actionTarget.approvalStage}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="action-comment">
                Comment {actionType !== 'approve' && <span className="text-destructive">*</span>}
              </Label>
              <Textarea
                id="action-comment"
                placeholder={
                  actionType === 'approve'
                    ? 'Optional comment...'
                    : 'Please provide a reason...'
                }
                rows={3}
                value={actionComment}
                onChange={(e) => setActionComment(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAction}
              disabled={actionLoading || (actionType !== 'approve' && !actionComment.trim())}
              variant="outline"
              className={
                actionType === 'approve'
                  ? 'sam-action-approve'
                  : actionType === 'reject'
                    ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90 border-destructive'
                    : ''
              }
            >
              {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {actionType === 'approve'
                ? 'Approve'
                : actionType === 'reject'
                  ? 'Reject'
                  : 'Return for Edit'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
