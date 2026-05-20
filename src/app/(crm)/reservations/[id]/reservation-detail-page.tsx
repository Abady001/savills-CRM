'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Reservation, Client, Contract, PricingResult } from '@/types';
import { RESERVATION_STATUS_COLORS } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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

const formatCurrency = (amount: number) => new Intl.NumberFormat('en-US').format(Math.round(amount));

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

  // Convert to Contract state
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

  useEffect(() => {
    fetchReservation();
  }, [fetchReservation]);

  async function handleCancel() {
    if (!reservation) return;
    setFormLoading(true);
    try {
      const data = await apiFetch<Reservation>(`/reservations/${reservation.id}/cancel`, {
        method: 'POST',
      });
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
    // Set default dates (2 weeks from now, 12 months)
    const now = new Date();
    const sd = new Date(now);
    sd.setDate(sd.getDate() + 14);
    const ed = new Date(sd);
    ed.setMonth(ed.getMonth() + 12);
    setStartDate(sd.toISOString().split('T')[0]);
    setEndDate(ed.toISOString().split('T')[0]);
    setDurationMonths(12);
    setConvertOpen(true);
    // Load clients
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

  const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-60 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!reservation) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4 flex-wrap">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/reservations">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <h2 className="text-2xl font-bold tracking-tight">{reservation.reservationNumber}</h2>
          <p className="text-muted-foreground">Reservation details</p>
        </div>
        <Badge
          variant="outline"
          className={`text-xs ${RESERVATION_STATUS_COLORS[reservation.status] || ''}`}
        >
          {reservation.status}
        </Badge>
        {canManage && reservation.status === 'active' && (
          <>
            <Button size="sm" onClick={openConvertDialog}>
              <FileText className="w-4 h-4 mr-1" />
              Convert to Contract
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setCancelOpen(true)}>
              <CalendarOff className="w-4 h-4 mr-1" />
              Cancel
            </Button>
          </>
        )}
      </div>

      {/* Details Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Reservation Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Lead</p>
              {reservation.lead ? (
                <Link href={`/leads/${reservation.lead.id}`} className="text-sm hover:underline">
                  {reservation.lead.name}
                </Link>
              ) : (
                <p className="text-sm text-muted-foreground">No lead</p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Status</p>
              <Badge
                variant="outline"
                className={`text-xs mt-1 ${RESERVATION_STATUS_COLORS[reservation.status]}`}
              >
                {reservation.status}
              </Badge>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Start Date</p>
              <p className="text-sm">{formatDate(reservation.startDate)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Hold Until</p>
              <p className="text-sm">{formatDate(reservation.holdUntil)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Hold Period</p>
              <p className="text-sm">
                {formatDate(reservation.startDate)} &rarr; {formatDate(reservation.holdUntil)}
              </p>
            </div>
            {reservation.notes && (
              <div className="sm:col-span-2">
                <p className="text-sm font-medium text-muted-foreground">Notes</p>
                <p className="text-sm">{reservation.notes}</p>
              </div>
            )}
            <div>
              <p className="text-sm font-medium text-muted-foreground">Created By</p>
              <p className="text-sm">
                {reservation.creator?.name || 'Unknown'}
                <span className="text-xs text-muted-foreground ml-1">
                  ({reservation.creator?.email})
                </span>
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Created</p>
              <p className="text-sm">{formatDate(reservation.createdAt)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reserved Units */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Reserved Units ({reservation.units?.length || reservation._count?.units || 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {reservation.units && reservation.units.length > 0 ? (
            <div className="space-y-2">
              {reservation.units.map((ru) => (
                <div
                  key={ru.id}
                  className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center">
                      <Building2 className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-medium text-sm font-mono">
                        {ru.unit?.unitCode || ru.unitId}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {ru.unit?.unitName}
                        {ru.unit?.mall?.name ? ` · ${ru.unit.mall.name}` : ''}
                        {ru.unit?.floor ? ` · F${ru.unit.floor.floorNumber}` : ''}
                      </p>
                    </div>
                  </div>
                  {ru.unit && (
                    <Badge variant="outline" className="text-xs">
                      {ru.unit.status}
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-6">
              No unit details available for this reservation.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Cancel AlertDialog */}
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Reservation</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel reservation{' '}
              <strong>{reservation.reservationNumber}</strong>? Cancelled reservations no
              longer block units.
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
              Cancel Reservation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Convert to Contract Dialog */}
      <Dialog open={convertOpen} onOpenChange={setConvertOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Convert Reservation to Contract</DialogTitle>
            <DialogDescription>
              Create a draft contract from reservation <strong>{reservation.reservationNumber}</strong>.
              {reservation.lead && ` Lead: ${reservation.lead.name}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Client Selection */}
            <div className="space-y-2">
              <Label>Client</Label>
              <Select value={selectedClientId || '__none__'} onValueChange={(v) => setSelectedClientId(v === '__none__' ? '' : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select existing client or create from lead" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Create new from lead</SelectItem>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name} ({c.clientType})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* If creating new client from lead */}
            {!selectedClientId && (
              <div className="space-y-3 p-3 rounded-lg border bg-muted/30">
                <p className="text-sm font-medium">New Client Details</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Client Type *</Label>
                    <Select value={convertClientType} onValueChange={setConvertClientType}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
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

            {/* Contract Dates */}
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

            {/* Calculate Pricing */}
            <Button
              variant="outline"
              className="w-full"
              onClick={handleCalculatePricing}
              disabled={pricingLoading || !startDate || !endDate}
            >
              {pricingLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Calculator className="w-4 h-4 mr-2" />}
              Calculate Pricing Preview
            </Button>

            {/* Pricing Preview */}
            {pricingPreview && (
              <div className="space-y-3 p-3 rounded-lg border bg-muted/30">
                <p className="text-sm font-medium">Pricing Breakdown</p>
                {pricingPreview.units.map((line, idx) => (
                  <div key={idx} className="text-xs space-y-1 p-2 rounded border bg-background">
                    <p className="font-medium">{line.unitCode} — {line.unitName}</p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-muted-foreground">
                      <span>Int. Rent: {formatCurrency(line.internalRent)}</span>
                      <span>Ext. Rent: {formatCurrency(line.externalRent)}</span>
                      <span>Int. Services: {formatCurrency(line.internalServices)}</span>
                      <span>Ext. Services: {formatCurrency(line.externalServices)}</span>
                      <span>Marketing ({line.marketingPercentage}%): {formatCurrency(line.marketingFee)}</span>
                      <span>Insurance: {formatCurrency(line.insurance)}</span>
                    </div>
                    <p className="font-medium text-foreground pt-1">Unit Total: {formatCurrency(line.unitTotal)}</p>
                  </div>
                ))}
                <Separator />
                <div className="text-sm space-y-1">
                  <div className="flex justify-between"><span>Total Rent</span><span>{formatCurrency(pricingPreview.totalRent)}</span></div>
                  <div className="flex justify-between"><span>Total Services</span><span>{formatCurrency(pricingPreview.totalServices)}</span></div>
                  <div className="flex justify-between"><span>Total Marketing</span><span>{formatCurrency(pricingPreview.totalMarketing)}</span></div>
                  <div className="flex justify-between"><span>Total Insurance</span><span>{formatCurrency(pricingPreview.totalInsurance)}</span></div>
                  <Separator />
                  <div className="flex justify-between font-bold text-base">
                    <span>Grand Total</span>
                    <span>{formatCurrency(pricingPreview.grandTotal)}</span>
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
