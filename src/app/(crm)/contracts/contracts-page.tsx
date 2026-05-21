'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Contract, Client, Unit, PricingResult, ContractStatus } from '@/types';
import { CONTRACT_STATUSES, CONTRACT_STATUS_COLORS } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import {
  Plus, Loader2, Eye, Trash2, Filter, X, Search,
  FileText, Calculator, ChevronRight, ChevronLeft, Map,
} from 'lucide-react';
import { toast } from 'sonner';
import { FloorPlanUnitSelector } from '@/components/floor-plan-unit-selector';
import { PageHeader, StatusBadge, EmptyState } from '@/components/sam';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const currencyFmt = new Intl.NumberFormat('en-US');
const fmtCurrency = (amount: number) => currencyFmt.format(amount);
const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

// ─── Create Form Types ────────────────────────────────────────────────────────

interface CreateForm {
  clientId: string;
  unitIds: string[];
  startDate: string;
  endDate: string;
  durationMonths: number;
}

const defaultForm: CreateForm = {
  clientId: '',
  unitIds: [],
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  durationMonths: 12,
};

const STEPS = ['Select Client', 'Select Units', 'Enter Dates', 'Review & Create'] as const;
type StepIndex = 0 | 1 | 2 | 3;

// ─── Component ────────────────────────────────────────────────────────────────

export function ContractsPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const isAdmin = user?.role === 'Admin';
  const canManage = isAdmin || user?.role === 'Sales' || user?.role === 'Sales Manager';

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');

  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [step, setStep] = useState<StepIndex>(0);
  const [form, setForm] = useState<CreateForm>({ ...defaultForm });
  const [formLoading, setFormLoading] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [unitSearch, setUnitSearch] = useState('');
  const [unitSelectionTab, setUnitSelectionTab] = useState<'search' | 'floorplan'>('search');
  const [pricingResult, setPricingResult] = useState<PricingResult | null>(null);
  const [pricingLoading, setPricingLoading] = useState(false);

  // Delete dialog state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // ─── Data Fetching ──────────────────────────────────────────────────────────

  // Reference data: clients and units are stable — load once on mount.
  const fetchReferenceData = useCallback(async () => {
    try {
      const [clientsData, unitsData] = await Promise.all([
        apiFetch<Client[]>('/clients'),
        apiFetch<Unit[]>('/units'),
      ]);
      setClients(clientsData);
      setUnits(unitsData);
    } catch {
      toast.error('Failed to load reference data');
    }
  }, []);

  // Contract list: re-fetches when filterStatus changes.
  const fetchContracts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterStatus) params.set('status', filterStatus);
      const qs = params.toString();
      const contractsData = await apiFetch<Contract[]>(`/contracts${qs ? `?${qs}` : ''}`);
      setContracts(contractsData);
    } catch {
      toast.error('Failed to load contracts');
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => { fetchReferenceData(); }, [fetchReferenceData]);
  useEffect(() => { fetchContracts(); }, [fetchContracts]);

  // ─── Create Flow ────────────────────────────────────────────────────────────

  function openCreate() {
    setForm({ ...defaultForm });
    setClientSearch('');
    setUnitSearch('');
    setUnitSelectionTab('search');
    setStep(0);
    setPricingResult(null);
    setCreateOpen(true);
  }

  function resetCreate() {
    setForm({ ...defaultForm });
    setClientSearch('');
    setUnitSearch('');
    setUnitSelectionTab('search');
    setStep(0);
    setPricingResult(null);
  }

  function toggleUnitId(unitId: string) {
    setForm((prev) => ({
      ...prev,
      unitIds: prev.unitIds.includes(unitId)
        ? prev.unitIds.filter((id) => id !== unitId)
        : [...prev.unitIds, unitId],
    }));
    setPricingResult(null); // Reset pricing when units change
  }

  const filteredClients = useMemo(() =>
    clientSearch
      ? clients.filter(
          (c) =>
            c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
            c.phone.includes(clientSearch) ||
            c.email?.toLowerCase().includes(clientSearch.toLowerCase()),
        )
      : clients,
    [clients, clientSearch],
  );

  const filteredUnits = useMemo(() =>
    unitSearch
      ? units.filter(
          (u) =>
            u.unitCode.toLowerCase().includes(unitSearch.toLowerCase()) ||
            u.unitName.toLowerCase().includes(unitSearch.toLowerCase()) ||
            u.property?.name.toLowerCase().includes(unitSearch.toLowerCase()),
        )
      : units,
    [units, unitSearch],
  );

  function canGoNext(): boolean {
    switch (step) {
      case 0: return !!form.clientId;
      case 1: return form.unitIds.length > 0;
      case 2: return !!form.startDate && !!form.endDate && form.durationMonths > 0;
      case 3: return !!pricingResult;
      default: return false;
    }
  }

  async function handleCalculatePricing() {
    if (form.unitIds.length === 0) {
      toast.error('Please select at least one unit');
      return;
    }
    setPricingLoading(true);
    try {
      const result = await apiFetch<PricingResult>('/contracts/calculate', {
        method: 'POST',
        body: JSON.stringify({ unitIds: form.unitIds }),
      });
      setPricingResult(result);
      setStep(3);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to calculate pricing');
    } finally {
      setPricingLoading(false);
    }
  }

  async function handleCreate() {
    if (!pricingResult) return;
    setFormLoading(true);
    try {
      await apiFetch('/contracts', {
        method: 'POST',
        body: JSON.stringify({
          clientId: form.clientId,
          unitIds: form.unitIds,
          startDate: form.startDate,
          endDate: form.endDate,
          durationMonths: form.durationMonths,
        }),
      });
      toast.success('Contract created');
      setCreateOpen(false);
      resetCreate();
      fetchContracts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create contract');
    } finally {
      setFormLoading(false);
    }
  }

  // ─── Delete Flow ────────────────────────────────────────────────────────────

  function openDelete(contract: Contract) {
    setSelectedContract(contract);
    setDeleteOpen(true);
  }

  async function handleDelete() {
    if (!selectedContract) return;
    setDeleteLoading(true);
    try {
      await apiFetch(`/contracts/${selectedContract.id}`, {
        method: 'DELETE',
      });
      toast.success('Contract deleted');
      setDeleteOpen(false);
      setSelectedContract(null);
      fetchContracts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete contract');
    } finally {
      setDeleteLoading(false);
    }
  }

  // ─── Computed ───────────────────────────────────────────────────────────────

  const hasFilters = !!filterStatus;

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      <PageHeader
        title="Contracts"
        description="Lease contracts and agreement management"
        actions={canManage ? (
          <Button
            onClick={openCreate}
            className="text-[12px] font-medium gap-1.5"
            style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            Create Contract
          </Button>
        ) : undefined}
      />

      {/* Filters */}
      <div className="sam-panel p-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
            <Select value={filterStatus || '__all__'} onValueChange={(v) => setFilterStatus(v === '__all__' ? '' : v)}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Statuses</SelectItem>
                {CONTRACT_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilters && (
              <Button variant="ghost" size="icon" aria-label="Clear status filter" onClick={() => setFilterStatus('')}>
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
      </div>

      {/* Contracts Table */}
      <div className="sam-panel overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-2.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : contracts.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No contracts found"
              description={hasFilters ? 'Try adjusting your filters.' : 'Get started by creating the first contract.'}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table className="sam-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Contract #</TableHead>
                    <TableHead className="hidden md:table-cell">Client</TableHead>
                    <TableHead className="hidden lg:table-cell">Reservation</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Grand Total</TableHead>
                    <TableHead className="hidden sm:table-cell">Start</TableHead>
                    <TableHead className="hidden sm:table-cell">End</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contracts.map((contract) => (
                    <TableRow key={contract.id}>
                      <TableCell className="font-mono text-[12px] font-medium" style={{ color: 'var(--sam-text-strong)' }}>
                        {contract.contractNumber}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {contract.client ? (
                          <button
                            className="text-left"
                            onClick={() => router.push(`/clients/${contract.client!.id}`)}
                          >
                            <p className="text-[13px] font-medium" style={{ color: 'var(--sam-text-strong)' }}>{contract.client!.name}</p>
                            <p className="text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>{contract.client!.phone}</p>
                          </button>
                        ) : (
                          <span style={{ color: 'var(--sam-text-muted)' }}>—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {contract.reservation ? (
                          <button
                            className="font-mono text-[12px] font-medium"
                            style={{ color: 'var(--sam-advisory)' }}
                            onClick={() => router.push(`/reservations/${contract.reservation!.id}`)}
                          >
                            {contract.reservation!.reservationNumber}
                          </button>
                        ) : (
                          <span style={{ color: 'var(--sam-text-muted)' }}>—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={contract.status} variant="contract" />
                      </TableCell>
                      <TableCell className="text-right font-mono text-[13px] tabular-nums font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
                        {fmtCurrency(contract.grandTotal)}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-[12px]" style={{ color: 'var(--sam-text-body)' }}>
                        {formatDate(contract.startDate)}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-[12px]" style={{ color: 'var(--sam-text-body)' }}>
                        {formatDate(contract.endDate)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`View contract ${contract.contractNumber}`} onClick={() => router.push(`/contracts/${contract.id}`)}>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                          {isAdmin && contract.status === 'draft' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-9 w-9 text-destructive"
                              aria-label={`Delete contract ${contract.contractNumber}`}
                              onClick={() => openDelete(contract)}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
      </div>

      {/* ─── Create Contract Dialog (Multi-Step) ─────────────────────────────── */}
      <Dialog open={createOpen} onOpenChange={(open) => { if (!open) { setCreateOpen(false); resetCreate(); } }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Contract</DialogTitle>
            <DialogDescription>Follow the steps to set up a new lease contract</DialogDescription>
          </DialogHeader>

          {/* Step indicator */}
          <nav aria-label="Contract creation steps" className="flex items-center gap-2 mb-2">
            {STEPS.map((label, i) => (
              <div key={i} className="flex items-center gap-2">
                <div
                  className={`flex items-center justify-center w-7 h-7 rounded-full text-xs font-medium transition-colors ${
                    i <= step
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                  aria-current={i === step ? 'step' : undefined}
                >
                  {i + 1}
                </div>
                <span className={`text-xs hidden sm:inline ${i <= step ? 'font-medium' : 'text-muted-foreground'}`}>
                  {label}
                </span>
                {i < STEPS.length - 1 && (
                  <ChevronRight className="w-3 h-3 text-muted-foreground hidden sm:block" aria-hidden="true" />
                )}
              </div>
            ))}
          </nav>

          <Separator />

          {/* Step 0: Select Client */}
          {step === 0 && (
            <div className="space-y-3">
              <Label>Client *</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, phone, or email..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <div className="border rounded-lg max-h-64 overflow-y-auto">
                {filteredClients.length === 0 ? (
                  <p className="text-sm text-muted-foreground p-4 text-center">No clients found</p>
                ) : (
                  filteredClients.map((client) => (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => setForm({ ...form, clientId: client.id })}
                      className={`flex items-center gap-3 px-3 py-2.5 w-full text-left hover:bg-muted/50 cursor-pointer transition-colors ${
                        form.clientId === client.id ? 'bg-muted' : ''
                      } ${filteredClients.indexOf(client) < filteredClients.length - 1 ? 'border-b' : ''}`}
                    >
                      <Checkbox checked={form.clientId === client.id} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{client.name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {client.phone}
                          {client.email ? ` · ${client.email}` : ''}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-xs shrink-0">
                        {client.clientType}
                      </Badge>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Step 1: Select Units */}
          {step === 1 && (
            <div className="space-y-3">
              <Label>Units * <span className="text-muted-foreground font-normal">(at least 1)</span></Label>

              {/* Unit selection mode tabs */}
              <div className="flex gap-1 border rounded-md p-0.5 w-fit">
                <button
                  type="button"
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                    unitSelectionTab === 'search'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  onClick={() => setUnitSelectionTab('search')}
                >
                  <Search className="w-3 h-3" />
                  Search / List
                </button>
                <button
                  type="button"
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                    unitSelectionTab === 'floorplan'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  onClick={() => setUnitSelectionTab('floorplan')}
                >
                  <Map className="w-3 h-3" />
                  Floor Plan
                </button>
              </div>

              {/* Search / List mode */}
              {unitSelectionTab === 'search' && (
                <>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by code, name, or property..."
                      value={unitSearch}
                      onChange={(e) => setUnitSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <div className="border rounded-lg max-h-64 overflow-y-auto">
                    {filteredUnits.length === 0 ? (
                      <p className="text-sm text-muted-foreground p-4 text-center">No units found</p>
                    ) : (
                      filteredUnits.map((unit) => (
                        <label
                          key={unit.id}
                          className={`flex items-center gap-3 px-3 py-2 hover:bg-muted/50 cursor-pointer transition-colors ${
                            filteredUnits.indexOf(unit) < filteredUnits.length - 1 ? 'border-b' : ''
                          }`}
                        >
                          <Checkbox
                            checked={form.unitIds.includes(unit.id)}
                            onCheckedChange={() => toggleUnitId(unit.id)}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium font-mono">{unit.unitCode}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {unit.unitName}
                              {unit.property?.name ? ` · ${unit.property.name}` : ''}
                            </p>
                          </div>
                          <Badge variant="outline" className="text-xs shrink-0">
                            {unit.status}
                          </Badge>
                        </label>
                      ))
                    )}
                  </div>
                </>
              )}

              {/* Floor Plan mode */}
              {unitSelectionTab === 'floorplan' && (
                <FloorPlanUnitSelector
                  selectedUnitIds={form.unitIds}
                  onSelectionChange={(unitIds) => {
                    setForm({ ...form, unitIds });
                    setPricingResult(null);
                  }}
                />
              )}

              <p className="text-xs text-muted-foreground">
                {form.unitIds.length} unit(s) selected
              </p>
            </div>
          )}

          {/* Step 2: Enter Dates */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Start Date *</Label>
                  <Input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => {
                      setForm({ ...form, startDate: e.target.value });
                      setPricingResult(null);
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label>End Date *</Label>
                  <Input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => {
                      setForm({ ...form, endDate: e.target.value });
                      setPricingResult(null);
                    }}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Duration (months) *</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.durationMonths}
                  onChange={(e) => setForm({ ...form, durationMonths: parseInt(e.target.value) || 0 })}
                />
              </div>
              <Button
                className="w-full"
                onClick={handleCalculatePricing}
                disabled={form.unitIds.length === 0 || pricingLoading}
              >
                {pricingLoading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Calculator className="w-4 h-4 mr-2" />
                )}
                Calculate Pricing
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                Pricing will be calculated based on current unit rates and the selected duration.
              </p>
            </div>
          )}

          {/* Step 3: Review & Create */}
          {step === 3 && pricingResult && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="grid gap-3 sm:grid-cols-2 text-sm">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Client</p>
                  <p className="font-medium">{clients.find((c) => c.id === form.clientId)?.name || '—'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Period</p>
                  <p className="font-medium">
                    {formatDate(form.startDate)} &rarr; {formatDate(form.endDate)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Duration</p>
                  <p className="font-medium">{form.durationMonths} month(s)</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Units</p>
                  <p className="font-medium">{form.unitIds.length} unit(s)</p>
                </div>
              </div>

              <Separator />

              {/* Pricing breakdown table */}
              <div className="text-sm font-medium">Pricing Breakdown</div>
              <div className="overflow-x-auto border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Unit</TableHead>
                      <TableHead className="text-xs text-right">Rent</TableHead>
                      <TableHead className="text-xs text-right">Services</TableHead>
                      <TableHead className="text-xs text-right">Marketing</TableHead>
                      <TableHead className="text-xs text-right">Insurance</TableHead>
                      <TableHead className="text-xs text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pricingResult.units.map((line) => (
                      <TableRow key={line.unitId}>
                        <TableCell className="text-xs">
                          <span className="font-mono font-medium">{line.unitCode}</span>
                          <span className="text-muted-foreground ml-1">{line.unitName}</span>
                        </TableCell>
                        <TableCell className="text-xs text-right font-mono">{fmtCurrency(line.totalRent)}</TableCell>
                        <TableCell className="text-xs text-right font-mono">{fmtCurrency(line.totalServices)}</TableCell>
                        <TableCell className="text-xs text-right font-mono">{fmtCurrency(line.marketingFee)}</TableCell>
                        <TableCell className="text-xs text-right font-mono">{fmtCurrency(line.insurance)}</TableCell>
                        <TableCell className="text-xs text-right font-mono font-medium">{fmtCurrency(line.unitTotal)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Totals */}
              <div
                className="rounded-[10px] p-4 space-y-2"
                style={{ backgroundColor: 'var(--sam-surface-muted)', border: '1px solid var(--sam-border)' }}
              >
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total Rent</span>
                  <span className="font-mono">{fmtCurrency(pricingResult.totalRent)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total Services</span>
                  <span className="font-mono">{fmtCurrency(pricingResult.totalServices)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total Marketing</span>
                  <span className="font-mono">{fmtCurrency(pricingResult.totalMarketing)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total Insurance</span>
                  <span className="font-mono">{fmtCurrency(pricingResult.totalInsurance)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-bold">
                  <span>Grand Total</span>
                  <span className="font-mono">{fmtCurrency(pricingResult.grandTotal)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Navigation footer */}
          <DialogFooter className="flex-row gap-2 sm:gap-0">
            {step > 0 && (
              <Button variant="outline" onClick={() => setStep((step - 1) as StepIndex)}>
                <ChevronLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
            )}
            <div className="flex-1" />
            <Button variant="outline" onClick={() => { setCreateOpen(false); resetCreate(); }}>
              Cancel
            </Button>
            {step < 3 ? (
              <Button onClick={() => setStep((step + 1) as StepIndex)} disabled={!canGoNext()}>
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button onClick={handleCreate} disabled={!pricingResult || formLoading}>
                {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Create Contract
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Delete AlertDialog ──────────────────────────────────────────────── */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Contract</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete contract{' '}
              <strong>{selectedContract?.contractNumber}</strong>? This action cannot be undone.
              Only draft contracts can be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete Contract
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
