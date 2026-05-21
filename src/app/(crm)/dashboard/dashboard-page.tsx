'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import {
  Building2,
  MapPin,
  Users,
  UserCheck,
  FileText,
  Clock,
  DollarSign,
  AlertCircle,
  RefreshCw,
  ClipboardCheck,
} from 'lucide-react';
import { PageHeader, PrimaryKpiCard, KpiCard, StatusBadge, EmptyState } from '@/components/sam';

// ── Types ──────────────────────────────────────────────────────────────────────

interface Property {
  id: string;
  name: string;
  code: string;
}

interface DashboardSummary {
  propertyCount: number;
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

// ── Helpers ────────────────────────────────────────────────────────────────────

const fmtCurrency = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const fmtDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

const OCCUPANCY_CONFIG = [
  { key: 'availableUnits',   label: 'Available',   statusKey: 'Available' },
  { key: 'negotiationUnits', label: 'Negotiation', statusKey: 'Negotiation' },
  { key: 'holdUnits',        label: 'Hold',        statusKey: 'Hold' },
  { key: 'contractedUnits',  label: 'Contracted',  statusKey: 'Contracted' },
  { key: 'unrentableUnits',  label: 'Unrentable',  statusKey: 'Unrentable' },
];

// ── Component ──────────────────────────────────────────────────────────────────

export function DashboardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const propertyId = searchParams.get('propertyId') || '';

  const [properties, setProperties] = useState<Property[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [occupancy, setOccupancy] = useState<OccupancyData | null>(null);
  const [upcomingDues, setUpcomingDues] = useState<UpcomingDue[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProperties = useCallback(async () => {
    try {
      const data = await apiFetch<Property[]>('/properties');
      setProperties(data);
    } catch {
      // Silently fail — property selector is optional
    }
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = propertyId ? `?propertyId=${propertyId}` : '';
      const [summaryData, occupancyData, duesData, approvalsData] = await Promise.allSettled([
        apiFetch<DashboardSummary>(`/dashboard/summary${params}`),
        apiFetch<OccupancyData>(`/dashboard/occupancy${params}`),
        apiFetch<UpcomingDue[]>(`/dashboard/upcoming-dues?days=30${params ? `&propertyId=${propertyId}` : ''}`),
        apiFetch<PendingApproval[]>(`/dashboard/pending-approvals${params}`),
      ]);
      if (summaryData.status === 'fulfilled') setSummary(summaryData.value);
      if (occupancyData.status === 'fulfilled') setOccupancy(occupancyData.value);
      if (duesData.status === 'fulfilled') setUpcomingDues(duesData.value);
      if (approvalsData.status === 'fulfilled') setPendingApprovals(approvalsData.value);
      const allFailed =
        summaryData.status === 'rejected' &&
        occupancyData.status === 'rejected' &&
        duesData.status === 'rejected' &&
        approvalsData.status === 'rejected';
      if (allFailed) setError('Failed to load dashboard data');
    } catch {
      setError('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => { fetchProperties(); }, [fetchProperties]);
  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  const handlePropertyChange = (value: string) => {
    if (value === 'all') {
      router.push('/dashboard');
    } else {
      router.push(`/dashboard?propertyId=${value}`);
    }
  };

  const occupancyRate = occupancy && occupancy.totalUnits > 0
    ? Math.round(occupancy.occupancyRate)
    : 0;

  return (
    <div className="space-y-6">
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {!loading && summary ? 'Dashboard data loaded' : ''}
      </span>
      <PageHeader
        title="Operations Dashboard"
        description="Portfolio overview and operational status"
        badge="UAT"
        actions={
          <div className="flex items-center gap-2">
            <Select value={propertyId || 'all'} onValueChange={handlePropertyChange}>
              <SelectTrigger className="w-[200px] text-[12px]" style={{ borderColor: 'var(--sam-border)' }}>
                <SelectValue placeholder="All Properties" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Properties</SelectItem>
                {properties.map((property) => (
                  <SelectItem key={property.id} value={property.id}>
                    {property.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchDashboard}
              disabled={loading}
              className="text-[12px] font-medium gap-1.5"
              style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
            >
              <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
              Refresh
            </Button>
          </div>
        }
      />

      {/* Error state */}
      {error && !loading && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-[10px] border px-4 py-3 sam-state-error"
        >
          <AlertCircle className="w-4 h-4 shrink-0" style={{ color: '#991B1B' }} />
          <p className="text-[13px]">{error}</p>
        </div>
      )}

      {/* ── KPI Grid ─────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="sam-panel p-4">
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-6 w-16" />
            </div>
          ))}
        </div>
      ) : summary ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-9 gap-3">
          {/* Primary KPI — spans 2 cols on larger screens */}
          <div className="col-span-2 md:col-span-3 lg:col-span-3">
            <PrimaryKpiCard
              label="Total Contract Value"
              value={`${fmtCurrency(summary.totalContractValue)}`}
              subLabel={`${summary.activeContractCount} active ${summary.activeContractCount === 1 ? 'contract' : 'contracts'}`}
              className="h-full"
            />
          </div>
          {/* Supporting KPIs */}
          <KpiCard label="Properties"             value={summary.propertyCount.toLocaleString()}         icon={Building2}  />
          <KpiCard label="Units"             value={summary.unitCount.toLocaleString()}          icon={MapPin}     />
          <KpiCard label="Total Leads"       value={summary.leadCount.toLocaleString()}          icon={Users}      />
          <KpiCard label="Active Leads"      value={summary.activeLeadCount.toLocaleString()}    icon={Users}      />
          <KpiCard label="Clients"           value={summary.clientCount.toLocaleString()}        icon={UserCheck}  />
          <KpiCard label="Contracts"         value={summary.contractCount.toLocaleString()}      icon={FileText}   />
          <KpiCard label="Pending Approvals" value={summary.pendingApprovalCount.toLocaleString()} icon={Clock}   />
        </div>
      ) : null}

      {/* ── Unit Occupancy ────────────────────────────────────────────────── */}
      <div
        className="sam-panel"
        style={{ backgroundColor: 'var(--sam-surface)' }}
      >
        {/* Panel header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: 'var(--sam-divider)' }}
        >
          <div>
            <h2
              className="text-[14px] font-semibold"
              style={{ color: 'var(--sam-text-strong)' }}
            >
              Unit Occupancy
            </h2>
            {occupancy && !loading && (
              <p className="text-[12px] mt-0.5" style={{ color: 'var(--sam-text-muted)' }}>
                {occupancy.contractedUnits} of {occupancy.totalUnits} units contracted
              </p>
            )}
          </div>
          {occupancy && !loading && (
            <span
              className="text-[22px] font-semibold tabular-nums"
              style={{ color: 'var(--sam-text-strong)', letterSpacing: '-0.01em' }}
            >
              {occupancyRate}%
            </span>
          )}
        </div>

        <div className="px-5 py-4 space-y-4">
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-3 w-full rounded-full" />
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 rounded-[10px]" />
                ))}
              </div>
            </div>
          ) : occupancy ? (
            <>
              {/* Progress bar */}
              <div>
                <div
                  role="progressbar"
                  aria-valuenow={occupancyRate}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Unit occupancy rate"
                  className="h-2 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--sam-surface-muted)' }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: '100%',
                      backgroundColor: 'var(--sam-advisory)',
                      transform: `scaleX(${occupancyRate / 100})`,
                      transformOrigin: 'left center',
                      transition: 'transform 250ms ease',
                    }}
                  />
                </div>
              </div>

              {/* Status tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                {OCCUPANCY_CONFIG.map((cfg) => {
                  const count = occupancy[cfg.key as keyof OccupancyData] as number;
                  const pct = occupancy.totalUnits > 0
                    ? Math.round((count / occupancy.totalUnits) * 100)
                    : 0;
                  return (
                    <div
                      key={cfg.key}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] border sam-status-${cfg.statusKey}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-2 h-2 rounded-full shrink-0 sam-dot-${cfg.statusKey}`}
                      />
                      <div className="min-w-0">
                        <p className="text-[18px] font-semibold tabular-nums leading-tight">
                          {count}
                        </p>
                        <p className="text-[10px] font-semibold truncate" style={{ opacity: 0.75 }}>
                          {cfg.label} · {pct}%
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <EmptyState
              icon={MapPin}
              title="No occupancy data"
              description="Occupancy data will appear once units are added to the system."
            />
          )}
        </div>
      </div>

      {/* ── Bottom panels ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Upcoming Dues */}
        <div className="sam-panel overflow-hidden">
          <div
            className="flex items-center justify-between px-5 py-3.5 border-b"
            style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
          >
            <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
              Upcoming Dues
            </h2>
            <span className="text-[11px] font-medium" style={{ color: 'var(--sam-text-muted)' }}>
              Next 30 days
            </span>
          </div>

          {loading ? (
            <div className="p-5 space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : upcomingDues.length === 0 ? (
            <EmptyState
              icon={DollarSign}
              title="No upcoming dues"
              description="No payment obligations due in the next 30 days."
            />
          ) : (
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <Table className="sam-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Contract</TableHead>
                    <TableHead className="hidden sm:table-cell">Client</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {upcomingDues.map((due, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-[12px] whitespace-nowrap" style={{ color: 'var(--sam-text-body)' }}>
                        {fmtDate(due.dueDate)}
                      </TableCell>
                      <TableCell className="font-mono text-[12px] font-medium" style={{ color: 'var(--sam-text-strong)' }}>
                        {due.contractNumber}
                      </TableCell>
                      <TableCell className="text-[12px] hidden sm:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                        {due.clientName}
                      </TableCell>
                      <TableCell className="text-[12px] text-right font-mono tabular-nums" style={{ color: 'var(--sam-text-strong)' }}>
                        {fmtCurrency(due.amount)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={due.status} variant="payment" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        {/* Pending Approvals */}
        <div className="sam-panel overflow-hidden">
          <div
            className="flex items-center justify-between px-5 py-3.5 border-b"
            style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
          >
            <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
              Pending Approvals
            </h2>
            {pendingApprovals.length > 0 && !loading && (
              <span
                className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold"
                style={{ backgroundColor: 'var(--sam-gold)', color: 'var(--sam-ink-navy)' }}
              >
                {pendingApprovals.length}
              </span>
            )}
          </div>

          {loading ? (
            <div className="p-5 space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : pendingApprovals.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="All approvals processed"
              description="No contracts are waiting for approval action."
            />
          ) : (
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <Table className="sam-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Contract</TableHead>
                    <TableHead className="hidden sm:table-cell">Client</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead className="hidden md:table-cell">Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingApprovals.map((appr, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-mono text-[12px] font-medium" style={{ color: 'var(--sam-text-strong)' }}>
                        {appr.contractNumber}
                      </TableCell>
                      <TableCell className="text-[12px] hidden sm:table-cell" style={{ color: 'var(--sam-text-body)' }}>
                        {appr.clientName}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={appr.approvalStage} variant="stage" />
                      </TableCell>
                      <TableCell className="text-[12px] hidden md:table-cell whitespace-nowrap" style={{ color: 'var(--sam-text-muted)' }}>
                        {fmtDate(appr.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
