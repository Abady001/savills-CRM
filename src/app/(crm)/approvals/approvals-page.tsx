'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Approval } from '@/types';
import { APPROVAL_STATUS_COLORS, APPROVAL_STAGE_LABELS } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Loader2, ClipboardCheck, CheckCircle2, XCircle, RotateCcw, RefreshCw, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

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
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Approvals</h2>
          <p className="text-muted-foreground">Review and manage contract approvals</p>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <ClipboardCheck className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
            <h3 className="font-semibold text-lg mb-1">No Access</h3>
            <p className="text-sm text-muted-foreground">
              You do not have permission to view approvals.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Approvals</h2>
          <p className="text-muted-foreground">Review and manage contract approvals</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchApprovals} disabled={loading}>
          <RefreshCw className={cn('w-4 h-4 mr-1', loading && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      {/* Pending Approvals Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Pending Approvals</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : visibleApprovals.length === 0 ? (
            <div className="py-12 text-center">
              <ClipboardCheck className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
              <h3 className="font-semibold text-lg mb-1">No pending approvals</h3>
              <p className="text-sm text-muted-foreground">
                All approvals have been processed.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Contract #</TableHead>
                    <TableHead className="text-xs hidden md:table-cell">Client</TableHead>
                    <TableHead className="text-xs">Stage</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                    <TableHead className="text-xs hidden sm:table-cell">Created</TableHead>
                    <TableHead className="text-xs text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleApprovals.map((appr) => (
                    <TableRow key={appr.id}>
                      <TableCell className="text-xs">
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => router.push(`/contracts/${appr.contractId}`)}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                          <span className="font-mono font-medium">
                            {appr.contract?.contractNumber || appr.contractId}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs hidden md:table-cell">
                        {appr.contract?.client?.name || '—'}
                      </TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="outline" className="text-xs">
                          {APPROVAL_STAGE_LABELS[appr.approvalStage] || appr.approvalStage}
                        </Badge>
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
                        {formatDate(appr.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        {canActOnStage(appr.approvalStage) && appr.status === 'pending' && (
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs text-emerald-700 hover:text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/30"
                              onClick={() => openActionDialog(appr, 'approve')}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                              Approve
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs text-red-700 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30"
                              onClick={() => openActionDialog(appr, 'reject')}
                            >
                              <XCircle className="w-3.5 h-3.5 mr-1" />
                              Reject
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs text-amber-700 hover:text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-900/30"
                              onClick={() => openActionDialog(appr, 'return_for_edit')}
                            >
                              <RotateCcw className="w-3.5 h-3.5 mr-1" />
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
        </CardContent>
      </Card>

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
              className={
                actionType === 'approve'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : actionType === 'reject'
                    ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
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
