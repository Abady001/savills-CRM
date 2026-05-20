'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '@/lib/api-client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  Building2,
  LayoutGrid,
  Users,
  UserCheck,
  FileText,
  Clock,
  DollarSign,
  AlertCircle,
  RefreshCw,
  ClipboardCheck,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface DashboardSummary {
  mallCount: number;
  unitCount: number;
  leadCount: number;
  activeLeadCount: number;
  clientCount: number;
  contractCount: number;
  activeContractCount: number;
  pendingApprovalCount: number;
  totalContractValue: number;
}

interface OccupancyData {
  availableUnits: number;
  negotiationUnits: number;
  holdUnits: number;
  contractedUnits: number;
  unrentableUnits: number;
  totalUnits: number;
  occupancyRate: number;
}

interface UpcomingDue {
  dueDate: string;
  contractNumber: string;
  clientName: string;
  amount: number;
  remaining: number;
  status: string;
}

interface PendingApproval {
  contractId: string;
  contractNumber: string;
  clientName: string;
  approvalStage: string;
  contractStatus: string;
  createdAt: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatCurrency = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  partially_paid: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
};

const STAGE_COLORS: Record<string, string> = {
  sales_manager: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
  finance: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  management_admin: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

const STAGE_LABELS: Record<string, string> = {
  sales_manager: 'Sales Manager',
  finance: 'Finance',
  management_admin: 'Management',
};

// ─── Component ────────────────────────────────────────────────────────────────

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [occupancy, setOccupancy] = useState<OccupancyData | null>(null);
  const [upcomingDues, setUpcomingDues] = useState<UpcomingDue[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ─── Data Fetching ──────────────────────────────────────────────────────────

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryData, occupancyData, duesData, approvalsData] = await Promise.allSettled([
        apiFetch<DashboardSummary>('/dashboard/summary'),
        apiFetch<OccupancyData>('/dashboard/occupancy'),
        apiFetch<UpcomingDue[]>('/dashboard/upcoming-dues?days=30'),
        apiFetch<PendingApproval[]>('/dashboard/pending-approvals'),
      ]);

      if (summaryData.status === 'fulfilled') setSummary(summaryData.value);
      if (occupancyData.status === 'fulfilled') setOccupancy(occupancyData.value);
      if (duesData.status === 'fulfilled') setUpcomingDues(duesData.value);
      if (approvalsData.status === 'fulfilled') setPendingApprovals(approvalsData.value);

      // Set error only if all calls failed
      const allFailed =
        summaryData.status === 'rejected' &&
        occupancyData.status === 'rejected' &&
        duesData.status === 'rejected' &&
        approvalsData.status === 'rejected';
      if (allFailed) {
        setError('Failed to load dashboard data');
      }
    } catch {
      setError('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // ─── KPI Cards Config ──────────────────────────────────────────────────────

  const kpiCards = summary
    ? [
        { label: 'Mall Count', value: summary.mallCount.toLocaleString(), icon: Building2, color: 'text-sky-600' },
        { label: 'Unit Count', value: summary.unitCount.toLocaleString(), icon: LayoutGrid, color: 'text-violet-600' },
        { label: 'Active Leads', value: summary.activeLeadCount.toLocaleString(), icon: Users, color: 'text-emerald-600' },
        { label: 'Clients', value: summary.clientCount.toLocaleString(), icon: UserCheck, color: 'text-teal-600' },
        { label: 'Active Contracts', value: summary.activeContractCount.toLocaleString(), icon: FileText, color: 'text-amber-600' },
        { label: 'Pending Approvals', value: summary.pendingApprovalCount.toLocaleString(), icon: Clock, color: 'text-rose-600' },
        { label: 'Total Contract Value', value: `${formatCurrency(summary.totalContractValue)}`, icon: DollarSign, color: 'text-emerald-700' },
      ]
    : [];

  // ─── Occupancy Config ──────────────────────────────────────────────────────

  const occupancyCards = occupancy
    ? [
        { label: 'Available', value: occupancy.availableUnits, color: 'bg-green-500' },
        { label: 'Negotiation', value: occupancy.negotiationUnits, color: 'bg-yellow-500' },
        { label: 'Hold', value: occupancy.holdUnits, color: 'bg-amber-500' },
        { label: 'Contracted', value: occupancy.contractedUnits, color: 'bg-blue-500' },
        { label: 'Unrentable', value: occupancy.unrentableUnits, color: 'bg-gray-500' },
      ]
    : [];

  const occupancyRate =
    occupancy && occupancy.totalUnits > 0
      ? Math.round(occupancy.occupancyRate)
      : 0;

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Dashboard</h2>
          <p className="text-muted-foreground">Overview of your mall operations</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchDashboard} disabled={loading}>
          <RefreshCw className={cn('w-4 h-4 mr-1', loading && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      {error && !loading && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="flex items-center gap-3 py-4">
            <AlertCircle className="w-5 h-5 text-destructive shrink-0" />
            <p className="text-sm text-destructive">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* ─── Summary KPI Cards ────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {loading
          ? Array.from({ length: 7 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-9 w-9 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-5 w-16" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          : kpiCards.map((kpi) => (
              <Card key={kpi.label}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className={cn('p-2 rounded-lg bg-muted/60', kpi.color)}>
                      <kpi.icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-muted-foreground truncate">{kpi.label}</p>
                      <p className="text-lg font-semibold truncate">{kpi.value}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
      </div>

      {/* ─── Occupancy Section ────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Unit Occupancy</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-4 w-full" />
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-lg" />
                ))}
              </div>
            </div>
          ) : occupancy ? (
            <>
              {/* Occupancy rate bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Occupancy Rate</span>
                  <span className="font-semibold">{occupancyRate}%</span>
                </div>
                <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-all duration-500"
                    style={{ width: `${occupancyRate}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {occupancy.contractedUnits} of {occupancy.totalUnits} units contracted
                </p>
              </div>

              {/* Status cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                {occupancyCards.map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-col items-center gap-2 p-4 rounded-lg border bg-card"
                  >
                    <div className={cn('w-3 h-3 rounded-full', item.color)} />
                    <span className="text-2xl font-bold">{item.value}</span>
                    <span className="text-xs text-muted-foreground">{item.label}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No occupancy data available.
            </p>
          )}
        </CardContent>
      </Card>

      {/* ─── Bottom: Upcoming Dues & Pending Approvals ────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Dues */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Upcoming Dues</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : upcomingDues.length === 0 ? (
              <div className="py-12 text-center">
                <DollarSign className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No upcoming dues</p>
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Due Date</TableHead>
                      <TableHead className="text-xs">Contract #</TableHead>
                      <TableHead className="text-xs hidden sm:table-cell">Client</TableHead>
                      <TableHead className="text-xs text-right">Amount</TableHead>
                      <TableHead className="text-xs text-right hidden md:table-cell">Remaining</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {upcomingDues.map((due, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {formatDate(due.dueDate)}
                        </TableCell>
                        <TableCell className="text-xs font-mono font-medium">
                          {due.contractNumber}
                        </TableCell>
                        <TableCell className="text-xs hidden sm:table-cell">
                          {due.clientName}
                        </TableCell>
                        <TableCell className="text-xs text-right whitespace-nowrap">
                          {formatCurrency(due.amount)}
                        </TableCell>
                        <TableCell className="text-xs text-right hidden md:table-cell whitespace-nowrap">
                          {formatCurrency(due.remaining)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={cn(
                              'text-xs',
                              STATUS_COLORS[due.status] || ''
                            )}
                          >
                            {due.status.replace(/_/g, ' ')}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Approvals */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Pending Approvals</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : pendingApprovals.length === 0 ? (
              <div className="py-12 text-center">
                <ClipboardCheck className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No pending approvals</p>
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Contract #</TableHead>
                      <TableHead className="text-xs hidden sm:table-cell">Client</TableHead>
                      <TableHead className="text-xs">Stage</TableHead>
                      <TableHead className="text-xs hidden md:table-cell">Created</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingApprovals.map((appr, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="text-xs font-mono font-medium">
                          {appr.contractNumber}
                        </TableCell>
                        <TableCell className="text-xs hidden sm:table-cell">
                          {appr.clientName}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={cn(
                              'text-xs',
                              STAGE_COLORS[appr.approvalStage] || ''
                            )}
                          >
                            {STAGE_LABELS[appr.approvalStage] || appr.approvalStage}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs hidden md:table-cell whitespace-nowrap">
                          {formatDate(appr.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
