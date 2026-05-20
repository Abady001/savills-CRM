'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Unit, Mall, Floor, UNIT_STATUSES, INSURANCE_TYPES } from '@/types';
import { STATUS_COLORS } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Plus, Pencil, Trash2, Loader2, MapPin, Search,
  Building2, Eye, Filter, X,
} from 'lucide-react';
import { toast } from 'sonner';

const STATUSES = ['Available', 'Negotiation', 'Hold', 'Contracted', 'Unrentable'] as const;
const INS_TYPES = ['fixed_amount', 'percentage_of_rent'] as const;

const defaultForm = {
  mallId: '',
  floorId: '' as string | null,
  unitName: '',
  unitNumber: '',
  unitCode: '',
  internalArea: 0,
  externalArea: 0,
  rentPriceInternal: 0,
  rentPriceExternal: 0,
  servicePriceInternal: 0,
  servicePriceExternal: 0,
  marketingPercentage: 0,
  insuranceType: 'fixed_amount' as 'fixed_amount' | 'percentage_of_rent',
  insuranceValue: 0,
  status: 'Available' as Unit['status'],
};

export function UnitsPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Admin';

  // Read pre-set filters from sessionStorage (set by mall/floor detail pages)
  const [initialMallFilter] = useState(() => {
    if (typeof window === 'undefined') return '';
    const mallId = sessionStorage.getItem('crm_mall_filter');
    if (mallId) sessionStorage.removeItem('crm_mall_filter');
    return mallId || '';
  });
  const [initialFloorFilter] = useState(() => {
    if (typeof window === 'undefined') return '';
    const floorId = sessionStorage.getItem('crm_floor_filter');
    if (floorId) sessionStorage.removeItem('crm_floor_filter');
    return floorId || '';
  });

  const [units, setUnits] = useState<Unit[]>([]);
  const [malls, setMalls] = useState<Mall[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterMall, setFilterMall] = useState(initialMallFilter);
  const [filterFloor, setFilterFloor] = useState(initialFloorFilter);
  const [filterStatus, setFilterStatus] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [form, setForm] = useState({ ...defaultForm });

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterMall) params.set('mallId', filterMall);
      if (filterFloor) params.set('floorId', filterFloor);
      if (filterStatus) params.set('status', filterStatus);
      const qs = params.toString();
      const [unitsData, mallsData] = await Promise.all([
        apiFetch<Unit[]>(`/units${qs ? `?${qs}` : ''}`),
        apiFetch<Mall[]>('/malls'),
      ]);
      setUnits(unitsData);
      setMalls(mallsData);
    } catch {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [search, filterMall, filterFloor, filterStatus]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (filterMall) {
      apiFetch<Floor[]>(`/malls/${filterMall}/floors`).then(setFloors).catch(() => setFloors([]));
    } else {
      setFloors([]);
    }
  }, [filterMall]);

  // Search + filters are applied server-side via fetchData
  // This filteredUnits reference is kept for empty state display only
  const filteredUnits = units;

  function resetForm() {
    setForm({ ...defaultForm });
  }

  function openCreate() {
    resetForm();
    setCreateOpen(true);
  }

  function openEdit(unit: Unit) {
    setSelectedUnit(unit);
    setForm({
      mallId: unit.mallId,
      floorId: unit.floorId || null,
      unitName: unit.unitName,
      unitNumber: unit.unitNumber,
      unitCode: unit.unitCode,
      internalArea: unit.internalArea,
      externalArea: unit.externalArea,
      rentPriceInternal: unit.rentPriceInternal,
      rentPriceExternal: unit.rentPriceExternal,
      servicePriceInternal: unit.servicePriceInternal,
      servicePriceExternal: unit.servicePriceExternal,
      marketingPercentage: unit.marketingPercentage,
      insuranceType: unit.insuranceType,
      insuranceValue: unit.insuranceValue,
      status: unit.status,
    });
    if (unit.mallId) {
      apiFetch<Floor[]>(`/malls/${unit.mallId}/floors`).then(setFloors).catch(() => setFloors([]));
    }
    setEditOpen(true);
  }

  function openDelete(unit: Unit) {
    setSelectedUnit(unit);
    setDeleteOpen(true);
  }

  function openDetail(unit: Unit) {
    setSelectedUnit(unit);
    setDetailOpen(true);
  }

  async function handleCreate() {
    setFormLoading(true);
    try {
      await apiFetch('/units', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      toast.success('Unit created');
      setCreateOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create unit');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleEdit() {
    if (!selectedUnit) return;
    setFormLoading(true);
    try {
      await apiFetch(`/units/${selectedUnit.id}`, {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      toast.success('Unit updated');
      setEditOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update unit');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete() {
    if (!selectedUnit) return;
    setFormLoading(true);
    try {
      await apiFetch(`/units/${selectedUnit.id}`, { method: 'DELETE' });
      toast.success('Unit deleted');
      setDeleteOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete unit');
    } finally {
      setFormLoading(false);
    }
  }

  const hasFilters = search || filterMall || filterFloor || filterStatus;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Units</h2>
          <p className="text-muted-foreground">Manage commercial units across all malls</p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" />
            Add Unit
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, code, or number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterMall} onValueChange={(v) => { setFilterMall(v === '__all__' ? '' : v); setFilterFloor(''); }}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Malls" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Malls</SelectItem>
                {malls.map((m) => (
                  <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterFloor} onValueChange={(v) => setFilterFloor(v === '__all__' ? '' : v)}>
              <SelectTrigger className="w-full sm:w-48" disabled={!filterMall}>
                <SelectValue placeholder="All Floors" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Floors</SelectItem>
                {floors.map((f) => (
                  <SelectItem key={f.id} value={f.id}>F{f.floorNumber} - {f.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v === '__all__' ? '' : v)}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Status</SelectItem>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilters && (
              <Button variant="ghost" size="icon" onClick={() => { setFilterMall(''); setFilterFloor(''); setFilterStatus(''); setSearch(''); }}>
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Units Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredUnits.length === 0 ? (
            <div className="py-12 text-center">
              <MapPin className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
              <h3 className="font-semibold text-lg mb-1">No units found</h3>
              <p className="text-sm text-muted-foreground">
                {hasFilters || search ? 'Try adjusting your filters' : 'Get started by adding the first unit'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden md:table-cell">Mall</TableHead>
                    <TableHead className="hidden lg:table-cell">Floor</TableHead>
                    <TableHead className="hidden sm:table-cell">Area (m²)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUnits.map((unit) => (
                    <TableRow key={unit.id}>
                      <TableCell className="font-mono text-xs font-medium">{unit.unitCode}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm">{unit.unitName}</p>
                          <p className="text-xs text-muted-foreground md:hidden">{unit.mall?.name}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm">{unit.mall?.name}</TableCell>
                      <TableCell className="hidden lg:table-cell text-sm">{unit.floor ? `F${unit.floor.floorNumber} - ${unit.floor.name}` : '-'}</TableCell>
                      <TableCell className="hidden sm:table-cell text-sm">
                        {unit.internalArea > 0 ? unit.internalArea.toFixed(1) : '-'}
                        {unit.externalArea > 0 ? ` / ${unit.externalArea.toFixed(1)}` : ''}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs ${STATUS_COLORS[unit.status] || ''}`}>
                          {unit.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openDetail(unit)}>
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                          {isAdmin && (
                            <>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(unit)}>
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => openDelete(unit)}>
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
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

      {/* Unit Detail Drawer */}
      <Drawer open={detailOpen} onOpenChange={setDetailOpen}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{selectedUnit?.unitName}</DrawerTitle>
            <DrawerDescription>{selectedUnit?.unitCode} &bull; {selectedUnit?.mall?.name}</DrawerDescription>
          </DrawerHeader>
          <ScrollArea className="px-4 pb-6 max-h-[60vh]">
            {selectedUnit && (
              <div className="space-y-4">
                <Separator />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Status</p>
                    <Badge variant="outline" className={`text-xs mt-1 ${STATUS_COLORS[selectedUnit.status]}`}>
                      {selectedUnit.status}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Unit Number</p>
                    <p className="text-sm mt-1">{selectedUnit.unitNumber}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Mall</p>
                    <p className="text-sm mt-1">{selectedUnit.mall?.name} ({selectedUnit.mall?.code})</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Floor</p>
                    <p className="text-sm mt-1">{selectedUnit.floor ? `F${selectedUnit.floor.floorNumber} - ${selectedUnit.floor.name}` : 'None'}</p>
                  </div>
                </div>
                <Separator />
                <div>
                  <p className="text-sm font-medium mb-2">Areas</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div><p className="text-xs text-muted-foreground">Internal Area</p><p className="text-sm">{selectedUnit.internalArea} m²</p></div>
                    <div><p className="text-xs text-muted-foreground">External Area</p><p className="text-sm">{selectedUnit.externalArea} m²</p></div>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium mb-2">Pricing</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div><p className="text-xs text-muted-foreground">Rent (Internal)</p><p className="text-sm">{selectedUnit.rentPriceInternal.toLocaleString()}</p></div>
                    <div><p className="text-xs text-muted-foreground">Rent (External)</p><p className="text-sm">{selectedUnit.rentPriceExternal.toLocaleString()}</p></div>
                    <div><p className="text-xs text-muted-foreground">Service (Internal)</p><p className="text-sm">{selectedUnit.servicePriceInternal.toLocaleString()}</p></div>
                    <div><p className="text-xs text-muted-foreground">Service (External)</p><p className="text-sm">{selectedUnit.servicePriceExternal.toLocaleString()}</p></div>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium mb-2">Other</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div><p className="text-xs text-muted-foreground">Marketing %</p><p className="text-sm">{selectedUnit.marketingPercentage}%</p></div>
                    <div><p className="text-xs text-muted-foreground">Insurance</p><p className="text-sm">{selectedUnit.insuranceType === 'fixed_amount' ? 'Fixed Amount' : 'Percentage of Rent'}: {selectedUnit.insuranceType === 'percentage_of_rent' ? `${selectedUnit.insuranceValue}%` : selectedUnit.insuranceValue.toLocaleString()}</p></div>
                  </div>
                </div>
              </div>
            )}
          </ScrollArea>
        </DrawerContent>
      </Drawer>

      {/* Unit Form Dialog (Create/Edit) */}
      <Dialog open={createOpen || editOpen} onOpenChange={(open) => { if (!open) { setCreateOpen(false); setEditOpen(false); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editOpen ? 'Edit Unit' : 'Add Unit'}</DialogTitle>
            <DialogDescription>
              {editOpen ? 'Update unit details' : 'Create a new commercial unit'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Mall *</Label>
                <Select
                  value={form.mallId}
                  onValueChange={(v) => { setForm({ ...form, mallId: v, floorId: null }); }}
                  disabled={editOpen}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select mall" />
                  </SelectTrigger>
                  <SelectContent>
                    {malls.map((m) => (
                      <SelectItem key={m.id} value={m.id}>{m.name} ({m.code})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {form.mallId && malls.find((m) => m.id === form.mallId)?.hasFloors && (
                <div className="space-y-2">
                  <Label>Floor *</Label>
                  <Select value={form.floorId || '__none__'} onValueChange={(v) => setForm({ ...form, floorId: v === '__none__' ? null : v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select floor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">No Floor</SelectItem>
                      {floors.map((f) => (
                        <SelectItem key={f.id} value={f.id}>F{f.floorNumber} - {f.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Unit Name *</Label>
                <Input value={form.unitName} onChange={(e) => setForm({ ...form, unitName: e.target.value })} placeholder="Retail Store A" />
              </div>
              <div className="space-y-2">
                <Label>Unit Number *</Label>
                <Input value={form.unitNumber} onChange={(e) => setForm({ ...form, unitNumber: e.target.value })} placeholder="GF-001" />
              </div>
              <div className="space-y-2">
                <Label>Unit Code *</Label>
                <Input value={form.unitCode} onChange={(e) => setForm({ ...form, unitCode: e.target.value.toUpperCase() })} placeholder="CCM-GF-001" maxLength={50} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as Unit['status'] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Internal Area (m²)</Label>
                <Input type="number" step="0.1" min="0" value={form.internalArea || ''} onChange={(e) => setForm({ ...form, internalArea: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="space-y-2">
                <Label>External Area (m²)</Label>
                <Input type="number" step="0.1" min="0" value={form.externalArea || ''} onChange={(e) => setForm({ ...form, externalArea: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>

            <Separator />
            <p className="text-sm font-medium">Pricing</p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Rent Price (Internal)</Label>
                <Input type="number" min="0" value={form.rentPriceInternal || ''} onChange={(e) => setForm({ ...form, rentPriceInternal: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="space-y-2">
                <Label>Rent Price (External)</Label>
                <Input type="number" min="0" value={form.rentPriceExternal || ''} onChange={(e) => setForm({ ...form, rentPriceExternal: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="space-y-2">
                <Label>Service Price (Internal)</Label>
                <Input type="number" min="0" value={form.servicePriceInternal || ''} onChange={(e) => setForm({ ...form, servicePriceInternal: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="space-y-2">
                <Label>Service Price (External)</Label>
                <Input type="number" min="0" value={form.servicePriceExternal || ''} onChange={(e) => setForm({ ...form, servicePriceExternal: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>

            <Separator />
            <p className="text-sm font-medium">Other</p>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Marketing %</Label>
                <Input type="number" min="0" max="100" step="0.1" value={form.marketingPercentage || ''} onChange={(e) => setForm({ ...form, marketingPercentage: parseFloat(e.target.value) || 0 })} />
                {form.marketingPercentage > 100 && <p className="text-xs text-destructive">Value must be 0–100</p>}
              </div>
              <div className="space-y-2">
                <Label>Insurance Type</Label>
                <Select value={form.insuranceType} onValueChange={(v) => setForm({ ...form, insuranceType: v as 'fixed_amount' | 'percentage_of_rent' })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {INS_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{t === 'fixed_amount' ? 'Fixed Amount' : 'Percentage of Rent'}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Insurance Value</Label>
                <Input type="number" min="0" value={form.insuranceValue || ''} onChange={(e) => setForm({ ...form, insuranceValue: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCreateOpen(false); setEditOpen(false); }}>Cancel</Button>
            <Button
              onClick={editOpen ? handleEdit : handleCreate}
              disabled={!form.mallId || !form.unitName || !form.unitNumber || !form.unitCode || formLoading}
            >
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editOpen ? 'Save Changes' : 'Create Unit'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Unit</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedUnit?.unitName}</strong> ({selectedUnit?.unitCode})? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={formLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
