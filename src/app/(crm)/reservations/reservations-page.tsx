'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Reservation, ReservationUnit, Lead, Unit, ReservationStatus } from '@/types';
import { RESERVATION_STATUSES, RESERVATION_STATUS_COLORS } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Plus, Pencil, Loader2, CalendarOff, Eye,
  Filter, X, Search, Building2, Map,
} from 'lucide-react';
import { toast } from 'sonner';
import { FloorPlanUnitSelector } from '@/components/floor-plan-unit-selector';

interface ReservationForm {
  leadId: string;
  startDate: string;
  holdUntil: string;
  status: ReservationStatus;
  notes: string;
  unitIds: string[];
}

const defaultForm: ReservationForm = {
  leadId: '',
  startDate: new Date().toISOString().slice(0, 10),
  holdUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  status: 'active',
  notes: '',
  unitIds: [],
};

export function ReservationsPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const isAdmin = user?.role === 'Admin';
  const canManage = isAdmin || user?.role === 'Sales' || user?.role === 'Sales Manager';

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [form, setForm] = useState<ReservationForm>({ ...defaultForm });
  const [unitSearch, setUnitSearch] = useState('');
  const [unitSelectionTab, setUnitSelectionTab] = useState<'search' | 'floorplan'>('search');

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterStatus) params.set('status', filterStatus);
      const qs = params.toString();
      const [reservationsData, leadsData, unitsData] = await Promise.all([
        apiFetch<Reservation[]>(`/reservations${qs ? `?${qs}` : ''}`),
        apiFetch<Lead[]>('/leads'),
        apiFetch<Unit[]>('/units'),
      ]);
      setReservations(reservationsData);
      setLeads(leadsData);
      setUnits(unitsData);
    } catch {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  function resetForm() {
    setForm({ ...defaultForm });
    setUnitSearch('');
    setUnitSelectionTab('search');
  }

  function openCreate() {
    resetForm();
    setCreateOpen(true);
  }

  function openEdit(reservation: Reservation) {
    setSelectedReservation(reservation);
    setForm({
      leadId: reservation.leadId || '',
      startDate: reservation.startDate.slice(0, 10),
      holdUntil: reservation.holdUntil.slice(0, 10),
      status: reservation.status,
      notes: reservation.notes || '',
      unitIds: (reservation.units || []).map((ru) => ru.unitId),
    });
    setUnitSearch('');
    setUnitSelectionTab('search');
    setEditOpen(true);
  }

  function openDetail(reservation: Reservation) {
    setSelectedReservation(reservation);
    setDetailOpen(true);
  }

  function openCancel(reservation: Reservation) {
    setSelectedReservation(reservation);
    setCancelOpen(true);
  }

  async function handleCreate() {
    if (form.unitIds.length === 0) {
      toast.error('Please select at least one unit');
      return;
    }
    setFormLoading(true);
    try {
      await apiFetch('/reservations', {
        method: 'POST',
        body: JSON.stringify({
          leadId: form.leadId || undefined,
          startDate: form.startDate,
          holdUntil: form.holdUntil,
          status: form.status,
          notes: form.notes || undefined,
          unitIds: form.unitIds,
        }),
      });
      toast.success('Reservation created');
      setCreateOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create reservation');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleEdit() {
    if (!selectedReservation) return;
    if (form.unitIds.length === 0) {
      toast.error('Please select at least one unit');
      return;
    }
    setFormLoading(true);
    try {
      await apiFetch(`/reservations/${selectedReservation.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          leadId: form.leadId || null,
          startDate: form.startDate,
          holdUntil: form.holdUntil,
          status: form.status,
          notes: form.notes || null,
          unitIds: form.unitIds,
        }),
      });
      toast.success('Reservation updated');
      setEditOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update reservation');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleCancel() {
    if (!selectedReservation) return;
    setFormLoading(true);
    try {
      await apiFetch(`/reservations/${selectedReservation.id}/cancel`, {
        method: 'POST',
      });
      toast.success('Reservation cancelled');
      setCancelOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel reservation');
    } finally {
      setFormLoading(false);
    }
  }

  function toggleUnitId(unitId: string) {
    setForm((prev) => ({
      ...prev,
      unitIds: prev.unitIds.includes(unitId)
        ? prev.unitIds.filter((id) => id !== unitId)
        : [...prev.unitIds, unitId],
    }));
  }

  const filteredUnits = unitSearch
    ? units.filter(
        (u) =>
          u.unitCode.toLowerCase().includes(unitSearch.toLowerCase()) ||
          u.unitName.toLowerCase().includes(unitSearch.toLowerCase()) ||
          u.mall?.name.toLowerCase().includes(unitSearch.toLowerCase()),
      )
    : units;

  const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

  const hasFilters = filterStatus;

  const isFormOpen = createOpen || editOpen;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Reservations</h2>
          <p className="text-muted-foreground">Manage unit hold reservations for leads</p>
        </div>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" />
            Add Reservation
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <Select value={filterStatus || '__all__'} onValueChange={(v) => setFilterStatus(v === '__all__' ? '' : v)}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Statuses</SelectItem>
                {RESERVATION_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilters && (
              <Button variant="ghost" size="icon" onClick={() => setFilterStatus('')}>
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Reservations Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : reservations.length === 0 ? (
            <div className="py-12 text-center">
              <CalendarOff className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
              <h3 className="font-semibold text-lg mb-1">No reservations found</h3>
              <p className="text-sm text-muted-foreground">
                {hasFilters ? 'Try adjusting your filters' : 'Get started by adding the first reservation'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reservation #</TableHead>
                    <TableHead className="hidden md:table-cell">Lead</TableHead>
                    <TableHead>Hold Period</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Units</TableHead>
                    <TableHead className="hidden md:table-cell">Created By</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reservations.map((reservation) => (
                    <TableRow key={reservation.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {reservation.reservationNumber}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm">
                        {reservation.lead ? (
                          <div>
                            <p className="font-medium">{reservation.lead.name}</p>
                            <p className="text-xs text-muted-foreground">{reservation.lead.phone}</p>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">No lead</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        <div className="text-xs">
                          <span>{formatDate(reservation.startDate)}</span>
                          <span className="text-muted-foreground mx-1">&rarr;</span>
                          <span>{formatDate(reservation.holdUntil)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`text-xs ${RESERVATION_STATUS_COLORS[reservation.status] || ''}`}
                        >
                          {reservation.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">
                          {reservation._count?.units || reservation.units?.length || 0} unit(s)
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm">
                        <div>
                          <p className="text-sm">{reservation.creator?.name || 'Unknown'}</p>
                          <p className="text-xs text-muted-foreground">{reservation.creator?.email}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openDetail(reservation)}>
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                          {canManage && (
                            <>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(reservation)}>
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              {reservation.status === 'active' && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive"
                                  onClick={() => openCancel(reservation)}
                                >
                                  <CalendarOff className="w-3.5 h-3.5" />
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reservation Detail Drawer */}
      <Drawer open={detailOpen} onOpenChange={setDetailOpen}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{selectedReservation?.reservationNumber}</DrawerTitle>
            <DrawerDescription>
              {selectedReservation?.lead?.name || 'No lead'}
            </DrawerDescription>
          </DrawerHeader>
          <ScrollArea className="px-4 pb-6 max-h-[60vh]">
            {selectedReservation && (
              <div className="space-y-4">
                <Separator />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Status</p>
                    <Badge
                      variant="outline"
                      className={`text-xs mt-1 ${RESERVATION_STATUS_COLORS[selectedReservation.status]}`}
                    >
                      {selectedReservation.status}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Lead</p>
                    <p className="text-sm mt-1">
                      {selectedReservation.lead ? (
                        <span>
                          {selectedReservation.lead.name}
                          <span className="text-muted-foreground ml-1">({selectedReservation.lead.phone})</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">No lead</span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Start Date</p>
                    <p className="text-sm mt-1">{formatDate(selectedReservation.startDate)}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Hold Until</p>
                    <p className="text-sm mt-1">{formatDate(selectedReservation.holdUntil)}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Created By</p>
                    <p className="text-sm mt-1">
                      {selectedReservation.creator?.name || 'Unknown'}
                      <span className="text-xs text-muted-foreground ml-1">
                        ({selectedReservation.creator?.email})
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Created</p>
                    <p className="text-sm mt-1">{formatDate(selectedReservation.createdAt)}</p>
                  </div>
                  {selectedReservation.notes && (
                    <div className="sm:col-span-2">
                      <p className="text-xs font-medium text-muted-foreground">Notes</p>
                      <p className="text-sm mt-1">{selectedReservation.notes}</p>
                    </div>
                  )}
                </div>

                <Separator />
                <div>
                  <p className="text-sm font-medium mb-2">
                    Reserved Units ({selectedReservation.units?.length || selectedReservation._count?.units || 0})
                  </p>
                  {(selectedReservation.units && selectedReservation.units.length > 0) ? (
                    <div className="space-y-2">
                      {selectedReservation.units.map((ru) => (
                        <div
                          key={ru.id}
                          className="flex items-center justify-between p-3 rounded-lg border"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center">
                              <Building2 className="w-4 h-4 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="font-medium text-sm">
                                {ru.unit?.unitCode || ru.unitId}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {ru.unit?.unitName}
                                {ru.unit?.mall?.name ? ` · ${ru.unit.mall.name}` : ''}
                              </p>
                            </div>
                          </div>
                          {ru.unit && (
                            <Badge
                              variant="outline"
                              className="text-xs"
                            >
                              {ru.unit.status}
                            </Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No unit details available</p>
                  )}
                </div>
              </div>
            )}
          </ScrollArea>
        </DrawerContent>
      </Drawer>

      {/* Create / Edit Dialog */}
      <Dialog open={isFormOpen} onOpenChange={(open) => { if (!open) { setCreateOpen(false); setEditOpen(false); } }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editOpen ? 'Edit Reservation' : 'Add Reservation'}</DialogTitle>
            <DialogDescription>
              {editOpen ? 'Update reservation details' : 'Create a new unit hold reservation'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Lead (Optional)</Label>
              <Select
                value={form.leadId || '__none__'}
                onValueChange={(v) => setForm({ ...form, leadId: v === '__none__' ? '' : v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a lead" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No lead</SelectItem>
                  {leads.map((lead) => (
                    <SelectItem key={lead.id} value={lead.id}>
                      {lead.name} — {lead.phone}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Start Date *</Label>
                <Input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Hold Until *</Label>
                <Input
                  type="date"
                  value={form.holdUntil}
                  onChange={(e) => setForm({ ...form, holdUntil: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm({ ...form, status: v as ReservationStatus })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RESERVATION_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Optional notes about this reservation..."
                rows={3}
              />
            </div>

            <Separator />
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
                      placeholder="Search by code, name, or mall..."
                      value={unitSearch}
                      onChange={(e) => setUnitSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <div className="border rounded-lg max-h-48 overflow-y-auto">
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
                              {unit.mall?.name ? ` · ${unit.mall.name}` : ''}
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
                  onSelectionChange={(unitIds) => setForm({ ...form, unitIds })}
                />
              )}

              <p className="text-xs text-muted-foreground">
                {form.unitIds.length} unit(s) selected
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCreateOpen(false); setEditOpen(false); }}>
              Cancel
            </Button>
            <Button
              onClick={editOpen ? handleEdit : handleCreate}
              disabled={!form.startDate || !form.holdUntil || form.unitIds.length === 0 || formLoading}
            >
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editOpen ? 'Save Changes' : 'Create Reservation'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel AlertDialog */}
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Reservation</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel reservation{' '}
              <strong>{selectedReservation?.reservationNumber}</strong>? Cancelled reservations no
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
    </div>
  );
}
