'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Reservation, Client, Contract, PricingResult } from '@/types';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, CalendarOff, Building2, Loader2, FileText, Calculator } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { StatusBadge, EmptyState } from '@/components/sam';

const fmtCurrency = (amount: number) => new Intl.NumberFormat('en-US').format(Math.round(amount));
const fmtDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--sam-text-muted)' }}>
      {children}
    </p>
  );
}

function FieldValue({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[13px]" style={{ color: 'var(--sam-text-body)' }}>
      {children}
    </div>
  );
}

export function ReservationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const reservationId = params.id as string;
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Admin';
  const canManage = isAdmin || user?.role === 'Sales' || user?.role === 'Sales Manager';

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const [convertOpen, setConvertOpen] = useState(false);
  const [convertLoading, setConvertLoading] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [convertClientType, setConvertClientType] = useState('individual');
  const [convertAddress, setConvertAddress] = useState('');
  const [convertNationalId, setConvertNationalId] = useState('');
  const [convertCommercialRegister, setConvertCommercialRegister] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [durationMonths, setDurationMonths] = useState(12);
  const [pricingPreview, setPricingPreview] = useState<PricingResult | null>(null);
  const [pricingLoading, setPricingLoading] = useState(false);

  const fetchReservation = useCallback(async () => {
    try {
      const data = await apiFetch<Reservation>(`/reservations/${reservationId}`);
      setReservation(data);
    } catch {
      toast.error('Failed to load reservation');
      router.push('/reservations');
    } finally {
      setLoading(false);
    }
  }, [reservationId, router]);

  useEffect(() => { fetchReservation(); }, [fetchReservation]);

  async function handleCancel() {
    if (!reservation) return;
    setFormLoading(true);
    try {
      const data = await apiFetch<Reservation>(`/reservations/${reservation.id}/cancel`, { method: 'POST' });
      toast.success('Reservation cancelled');
      setCancelOpen(false);
      setReservation(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel reservation');
    } finally {
      setFormLoading(false);
    }
  }

  function openConvertDialog() {
    setSelectedClientId('');
    setConvertClientType('individual');
    setConvertAddress('');
    setConvertNationalId('');
    setConvertCommercialRegister('');
    setPricingPreview(null);
    const now = new Date();
    const sd = new Date(now);
    sd.setDate(sd.getDate() + 14);
    const ed = new Date(sd);
    ed.setMonth(ed.getMonth() + 12);
    setStartDate(sd.toISOString().split('T')[0]);
    setEndDate(ed.toISOString().split('T')[0]);
    setDurationMonths(12);
    setConvertOpen(true);
    apiFetch<Client[]>('/clients').then(setClients).catch(() => {});
  }

  async function handleCalculatePricing() {
    if (!reservation?.units) return;
    setPricingLoading(true);
    try {
      const unitIds = reservation.units.map((ru) => ru.unitId);
      const result = await apiFetch<PricingResult>('/contracts/calculate', {
        method: 'POST',
        body: JSON.stringify({ unitIds }),
      });
      setPricingPreview(result);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to calculate pricing');
    } finally {
      setPricingLoading(false);
    }
  }

  async function handleConvertToContract() {
    if (!reservation) return;
    setConvertLoading(true);
    try {
      const unitIds = reservation.units?.map((ru) => ru.unitId) || [];
      const payload: Record<string, unknown> = {
        unitIds,
        startDate,
        endDate,
        durationMonths: Number(durationMonths),
      };
      if (selectedClientId) payload.clientId = selectedClientId;
      if (convertClientType) payload.clientType = convertClientType;
      if (convertAddress) payload.address = convertAddress;
      if (convertNationalId) payload.nationalId = convertNationalId;
      if (convertCommercialRegister) payload.commercialRegister = convertCommercialRegister;
      const contract = await apiFetch<Contract>(`/reservations/${reservation.id}/convert-to-contract`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast.success('Reservation converted to contract');
      setConvertOpen(false);
      router.push(`/contracts/${contract.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to convert to contract');
    } finally {
      setConvertLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-48 w-full rounded-[12px]" />
        <Skeleton className="h-32 w-full rounded-[12px]" />
      </div>
    );
  }

  if (!reservation) return null;

  const unitCount = reservation.units?.length || reservation._count?.units || 0;

  return (
    <div className="space-y-5">
      {/* Back nav */}
      <Link
        href="/reservations"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium"
        style={{ color: 'var(--sam-text-muted)' }}
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Reservations
      </Link>

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1
              className="text-[22px] font-semibold tracking-tight font-mono"
              style={{ color: 'var(--sam-text-strong)', letterSpacing: '-0.01em' }}
            >
              {reservation.reservationNumber}
            </h1>
            <StatusBadge status={reservation.status} variant="reservation" />
          </div>
          <p className="text-[13px] mt-1" style={{ color: 'var(--sam-text-muted)' }}>
            {reservation.lead?.name ?? 'No lead'}
            {unitCount > 0 ? ` · ${unitCount} unit${unitCount !== 1 ? 's' : ''}` : ''}
          </p>
        </div>
        {canManage && reservation.status === 'active' && (
          <div className="flex gap-2 flex-wrap">
            <Button
              size="sm"
              className="text-[12px] font-medium gap-1.5"
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
              onClick={openConvertDialog}
            >
              <FileText className="w-3.5 h-3.5" />
              Convert to Contract
            </Button>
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
          </div>
        )}
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Reservation details */}
        <div className="sam-panel overflow-hidden lg:col-span-2">
          <div
            className="px-5 py-3.5 border-b"
            style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
          >
            <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Reservation Details</h2>
          </div>
          <div className="px-5 py-4">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <FieldLabel>Lead</FieldLabel>
                {reservation.lead ? (
                  <Link href={`/leads/${reservation.lead.id}`} className="text-[13px] font-medium" style={{ color: 'var(--sam-advisory)' }}>
                    {reservation.lead.name}
                  </Link>
                ) : (
                  <FieldValue><span style={{ color: 'var(--sam-text-muted)' }}>No lead</span></FieldValue>
                )}
              </div>
              <div>
                <FieldLabel>Status</FieldLabel>
                <div className="mt-1"><StatusBadge status={reservation.status} variant="reservation" /></div>
              </div>
              <div>
                <FieldLabel>Start Date</FieldLabel>
                <FieldValue>{fmtDate(reservation.startDate)}</FieldValue>
              </div>
              <div>
                <FieldLabel>Hold Until</FieldLabel>
                <FieldValue>{fmtDate(reservation.holdUntil)}</FieldValue>
              </div>
              <div>
                <FieldLabel>Created By</FieldLabel>
                <div>
                  <p className="text-[13px]" style={{ color: 'var(--sam-text-body)' }}>{reservation.creator?.name || 'Unknown'}</p>
                  {reservation.creator?.email && (
                    <p className="text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>{reservation.creator.email}</p>
                  )}
                </div>
              </div>
              <div>
                <FieldLabel>Created</FieldLabel>
                <FieldValue>{fmtDate(reservation.createdAt)}</FieldValue>
              </div>
              {reservation.notes && (
                <div className="sm:col-span-2">
                  <FieldLabel>Notes</FieldLabel>
                  <FieldValue>{reservation.notes}</FieldValue>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Hold period visual */}
        <div className="sam-panel overflow-hidden">
          <div
            className="px-5 py-3.5 border-b"
            style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
          >
            <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Hold Period</h2>
          </div>
          <div className="px-5 py-4 space-y-4">
            <div>
              <FieldLabel>From</FieldLabel>
              <p className="text-[16px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>{fmtDate(reservation.startDate)}</p>
            </div>
            <div className="h-px" style={{ backgroundColor: 'var(--sam-divider)' }} />
            <div>
              <FieldLabel>To</FieldLabel>
              <p className="text-[16px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>{fmtDate(reservation.holdUntil)}</p>
            </div>
            <div className="pt-1">
              <FieldLabel>Units Reserved</FieldLabel>
              <p
                className="text-[28px] font-bold tabular-nums"
                style={{ color: 'var(--sam-ink-navy)', letterSpacing: '-0.015em' }}
              >
                {unitCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Reserved units */}
      <div className="sam-panel overflow-hidden">
        <div
          className="px-5 py-3.5 border-b"
          style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
        >
          <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
            Reserved Units ({unitCount})
          </h2>
        </div>
        {reservation.units && reservation.units.length > 0 ? (
          <div className="p-4 space-y-2">
            {reservation.units.map((ru) => (
              <div
                key={ru.id}
                className="flex items-center justify-between px-4 py-3 rounded-[10px] border"
                style={{ backgroundColor: 'var(--sam-surface)', borderColor: 'var(--sam-border)' }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-[8px] flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--sam-surface-muted)', border: '1px solid var(--sam-border)' }}
                  >
                    <Building2 className="w-3.5 h-3.5" style={{ color: 'var(--sam-text-muted)' }} />
                  </div>
                  <div>
                    <p className="text-[13px] font-mono font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
                      {ru.unit?.unitCode || ru.unitId}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>
                      {ru.unit?.unitName}
                      {ru.unit?.property?.name ? ` · ${ru.unit.property.name}` : ''}
                      {ru.unit?.floor ? ` · F${ru.unit.floor.floorNumber}` : ''}
                    </p>
                  </div>
                </div>
                {ru.unit && <StatusBadge status={ru.unit.status} variant="unit" />}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={Building2} title="No unit details" description="Unit details are not available for this reservation." />
        )}
      </div>

      {/* Cancel dialog */}
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Reservation</AlertDialogTitle>
            <AlertDialogDescription>
              Cancel reservation <strong>{reservation.reservationNumber}</strong>? Cancelled reservations no longer block units.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancel} disabled={formLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Cancel Reservation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Convert to Contract dialog */}
      <Dialog open={convertOpen} onOpenChange={setConvertOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Convert to Contract</DialogTitle>
            <DialogDescription>
              Create a draft contract from reservation <strong>{reservation.reservationNumber}</strong>.
              {reservation.lead && ` Lead: ${reservation.lead.name}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Client</Label>
              <Select value={selectedClientId || '__none__'} onValueChange={(v) => setSelectedClientId(v === '__none__' ? '' : v)}>
                <SelectTrigger><SelectValue placeholder="Select existing client or create from lead" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Create new from lead</SelectItem>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name} ({c.clientType})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {!selectedClientId && (
              <div
                className="space-y-3 p-4 rounded-[10px] border"
                style={{ backgroundColor: 'var(--sam-surface-muted)', borderColor: 'var(--sam-border)' }}
              >
                <p className="text-[12px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>New Client Details</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Client Type *</Label>
                    <Select value={convertClientType} onValueChange={setConvertClientType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="individual">Individual</SelectItem>
                        <SelectItem value="company">Company</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Address</Label>
                    <Input value={convertAddress} onChange={(e) => setConvertAddress(e.target.value)} placeholder="Address (optional)" />
                  </div>
                  {convertClientType === 'individual' && (
                    <div className="space-y-2">
                      <Label>National ID</Label>
                      <Input value={convertNationalId} onChange={(e) => setConvertNationalId(e.target.value)} placeholder="National ID" />
                    </div>
                  )}
                  {convertClientType === 'company' && (
                    <div className="space-y-2">
                      <Label>Commercial Register</Label>
                      <Input value={convertCommercialRegister} onChange={(e) => setConvertCommercialRegister(e.target.value)} placeholder="CR number" />
                    </div>
                  )}
                </div>
              </div>
            )}

            <Separator />

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Start Date *</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>End Date *</Label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Duration (months) *</Label>
                <Input type="number" min={1} value={durationMonths} onChange={(e) => setDurationMonths(Number(e.target.value))} />
              </div>
            </div>

            <Button
              variant="outline"
              className="w-full text-[12px] gap-1.5"
              style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
              onClick={handleCalculatePricing}
              disabled={pricingLoading || !startDate || !endDate}
            >
              {pricingLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calculator className="w-3.5 h-3.5" />}
              Calculate Pricing Preview
            </Button>

            {pricingPreview && (
              <div
                className="space-y-3 p-4 rounded-[10px] border"
                style={{ backgroundColor: 'var(--sam-surface-muted)', borderColor: 'var(--sam-border)' }}
              >
                <p className="text-[12px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Pricing Breakdown</p>
                {pricingPreview.units.map((line, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-[8px] border"
                    style={{ backgroundColor: 'var(--sam-surface)', borderColor: 'var(--sam-border)' }}
                  >
                    <p className="text-[12px] font-semibold font-mono" style={{ color: 'var(--sam-text-strong)' }}>
                      {line.unitCode} — {line.unitName}
                    </p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 mt-2 text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>
                      <span>Int. Rent: {fmtCurrency(line.internalRent)}</span>
                      <span>Ext. Rent: {fmtCurrency(line.externalRent)}</span>
                      <span>Int. Services: {fmtCurrency(line.internalServices)}</span>
                      <span>Ext. Services: {fmtCurrency(line.externalServices)}</span>
                      <span>Marketing ({line.marketingPercentage}%): {fmtCurrency(line.marketingFee)}</span>
                      <span>Insurance: {fmtCurrency(line.insurance)}</span>
                    </div>
                    <p className="text-[12px] font-semibold mt-1.5" style={{ color: 'var(--sam-text-strong)' }}>
                      Unit Total: {fmtCurrency(line.unitTotal)}
                    </p>
                  </div>
                ))}
                <Separator />
                <div className="space-y-1.5 text-[13px]">
                  {[
                    { label: 'Total Rent', value: pricingPreview.totalRent },
                    { label: 'Total Services', value: pricingPreview.totalServices },
                    { label: 'Total Marketing', value: pricingPreview.totalMarketing },
                    { label: 'Total Insurance', value: pricingPreview.totalInsurance },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between">
                      <span style={{ color: 'var(--sam-text-muted)' }}>{label}</span>
                      <span className="font-mono tabular-nums" style={{ color: 'var(--sam-text-body)' }}>{fmtCurrency(value)}</span>
                    </div>
                  ))}
                  <Separator />
                  <div className="flex justify-between font-semibold">
                    <span style={{ color: 'var(--sam-text-strong)' }}>Grand Total</span>
                    <span className="font-mono tabular-nums text-[15px]" style={{ color: 'var(--sam-ink-navy)' }}>
                      {fmtCurrency(pricingPreview.grandTotal)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConvertOpen(false)}>Cancel</Button>
            <Button
              onClick={handleConvertToContract}
              disabled={convertLoading || !startDate || !endDate || durationMonths < 1}
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
            >
              {convertLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <FileText className="w-4 h-4 mr-1" />
              Create Contract
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
