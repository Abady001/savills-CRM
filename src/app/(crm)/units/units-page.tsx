'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Unit, Property, Floor, UNIT_STATUSES, INSURANCE_TYPES } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
  Building2, Eye, Filter, X, Download, Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, StatusBadge, EmptyState } from '@/components/sam';

const STATUSES = ['Available', 'Negotiation', 'Hold', 'Contracted', 'Unrentable'] as const;
const INS_TYPES = ['fixed_amount', 'percentage_of_rent'] as const;

const defaultForm = {
  propertyId: '',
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

  // Read pre-set filters from sessionStorage (set by property/floor detail pages)
  const [initialPropertyFilter] = useState(() => {
    if (typeof window === 'undefined') return '';
    const propertyId = sessionStorage.getItem('crm_property_filter');
    if (propertyId) sessionStorage.removeItem('crm_property_filter');
    return propertyId || '';
  });
  const [initialFloorFilter] = useState(() => {
    if (typeof window === 'undefined') return '';
    const floorId = sessionStorage.getItem('crm_floor_filter');
    if (floorId) sessionStorage.removeItem('crm_floor_filter');
    return floorId || '';
  });

  const [units, setUnits] = useState<Unit[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterProperty, setFilterProperty] = useState(initialPropertyFilter);
  const [filterFloor, setFilterFloor] = useState(initialFloorFilter);
  const [filterStatus, setFilterStatus] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [form, setForm] = useState({ ...defaultForm });

  // Import state
  const [importCsvContent, setImportCsvContent] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{
    totalRows: number;
    importedRows: number;
    failedRows: number;
    errors: { row: number; errors: string[] }[];
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const [importFileName, setImportFileName] = useState<string>('');

  const handleExportUnits = async () => {
    try {
      const url = typeof window !== 'undefined'
        ? `${process.env.NEXT_PUBLIC_API_URL || ''}/units/export?XTransformPort=3001`
        : '/units/export';
      const token = typeof window !== 'undefined' ? localStorage.getItem('crm_token') : null;
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'units.csv';
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success('Units exported successfully');
    } catch {
      toast.error('Failed to export units');
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const url = typeof window !== 'undefined'
        ? `${process.env.NEXT_PUBLIC_API_URL || ''}/units/import/template?XTransformPort=3001`
        : '/units/import/template';
      const token = typeof window !== 'undefined' ? localStorage.getItem('crm_token') : null;
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to download template');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'units-import-template.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      toast.error('Failed to download template');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    setImportResult(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImportCsvContent(ev.target?.result as string);
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!importCsvContent) return;
    setImporting(true);
    try {
      const result = await apiFetch<{
        totalRows: number;
        importedRows: number;
        failedRows: number;
        errors: { row: number; errors: string[] }[];
      }>('/units/import', {
        method: 'POST',
        body: JSON.stringify({ csv: importCsvContent }),
      });
      setImportResult(result);
      toast.success(`Import complete: ${result.importedRows} of ${result.totalRows} rows imported`);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const resetImport = () => {
    setImportOpen(false);
    setImportCsvContent(null);
    setImportResult(null);
    setImportFileName('');
  };

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterProperty) params.set('propertyId', filterProperty);
      if (filterFloor) params.set('floorId', filterFloor);
      if (filterStatus) params.set('status', filterStatus);
      const qs = params.toString();
      const [unitsData, propertiesData] = await Promise.all([
        apiFetch<Unit[]>(`/units${qs ? `?${qs}` : ''}`),
        apiFetch<Property[]>('/properties'),
      ]);
      setUnits(unitsData);
      setProperties(propertiesData);
    } catch {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [search, filterProperty, filterFloor, filterStatus]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (filterProperty) {
      apiFetch<Floor[]>(`/properties/${filterProperty}/floors`).then(setFloors).catch(() => setFloors([]));
    } else {
      setFloors([]);
    }
  }, [filterProperty]);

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
      propertyId: unit.propertyId,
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
    if (unit.propertyId) {
      apiFetch<Floor[]>(`/properties/${unit.propertyId}/floors`).then(setFloors).catch(() => setFloors([]));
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

  const hasFilters = search || filterProperty || filterFloor || filterStatus;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Units"
        description="Commercial unit inventory across all properties"
        actions={isAdmin ? (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportUnits}
              className="text-[12px] font-medium gap-1.5"
              style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => { setImportResult(null); setImportCsvContent(null); setImportFileName(''); setImportOpen(true); }}
              className="text-[12px] font-medium gap-1.5"
              style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </Button>
            <Button
              onClick={openCreate}
              className="text-[12px] font-medium gap-1.5"
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Unit
            </Button>
          </div>
        ) : undefined}
      />

      {/* Filters */}
      <div
        className="sam-panel p-3"
        style={{ backgroundColor: 'var(--sam-surface)' }}
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, code, or number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterProperty} onValueChange={(v) => { setFilterProperty(v === '__all__' ? '' : v); setFilterFloor(''); }}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Properties" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Properties</SelectItem>
                {properties.map((m) => (
                  <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterFloor} onValueChange={(v) => setFilterFloor(v === '__all__' ? '' : v)}>
              <SelectTrigger className="w-full sm:w-48" disabled={!filterProperty}>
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
              <Button variant="ghost" size="icon" aria-label="Clear all filters" onClick={() => { setFilterProperty(''); setFilterFloor(''); setFilterStatus(''); setSearch(''); }}>
                <X className="w-4 h-4" aria-hidden="true" />
              </Button>
            )}
          </div>
      </div>

      {/* Units Table */}
      <div className="sam-panel overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-2.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : filteredUnits.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No units found"
              description={hasFilters || search ? 'Try adjusting your filters.' : 'Get started by adding the first unit.'}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table className="sam-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden md:table-cell">Property</TableHead>
                    <TableHead className="hidden lg:table-cell">Floor</TableHead>
                    <TableHead className="hidden sm:table-cell">Area (m²)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUnits.map((unit) => (
                    <TableRow key={unit.id}>
                      <TableCell className="font-mono text-[12px] font-medium" style={{ color: 'var(--sam-text-muted)' }}>{unit.unitCode}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-[13px]" style={{ color: 'var(--sam-text-strong)' }}>{unit.unitName}</p>
                          <p className="text-[11px] md:hidden" style={{ color: 'var(--sam-text-muted)' }}>{unit.property?.name}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-[13px]" style={{ color: 'var(--sam-text-body)' }}>{unit.property?.name}</TableCell>
                      <TableCell className="hidden lg:table-cell text-[13px]" style={{ color: 'var(--sam-text-body)' }}>{unit.floor ? `F${unit.floor.floorNumber} – ${unit.floor.name}` : '—'}</TableCell>
                      <TableCell className="hidden sm:table-cell text-[13px] tabular-nums" style={{ color: 'var(--sam-text-body)' }}>
                        {unit.internalArea > 0 ? unit.internalArea.toFixed(1) : '—'}
                        {unit.externalArea > 0 ? ` / ${unit.externalArea.toFixed(1)}` : ''}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={unit.status} variant="unit" />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`View unit ${unit.unitCode}`} onClick={() => openDetail(unit)}>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                          {isAdmin && (
                            <>
                              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit unit ${unit.unitCode}`} onClick={() => openEdit(unit)}>
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" aria-label={`Delete unit ${unit.unitCode}`} onClick={() => openDelete(unit)}>
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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
      </div>

      {/* Unit Detail Drawer */}
      <Drawer open={detailOpen} onOpenChange={setDetailOpen}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{selectedUnit?.unitName}</DrawerTitle>
            <DrawerDescription>{selectedUnit?.unitCode} &bull; {selectedUnit?.property?.name}</DrawerDescription>
          </DrawerHeader>
          <ScrollArea className="px-4 pb-6 max-h-[60vh]">
            {selectedUnit && (
              <div className="space-y-4">
                <Separator />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Status</p>
                    <div className="mt-1">
                      <StatusBadge status={selectedUnit.status} variant="unit" />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Unit Number</p>
                    <p className="text-sm mt-1">{selectedUnit.unitNumber}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Property</p>
                    <p className="text-sm mt-1">{selectedUnit.property?.name} ({selectedUnit.property?.code})</p>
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
                <Label>Property *</Label>
                <Select
                  value={form.propertyId}
                  onValueChange={(v) => { setForm({ ...form, propertyId: v, floorId: null }); }}
                  disabled={editOpen}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select property" />
                  </SelectTrigger>
                  <SelectContent>
                    {properties.map((m) => (
                      <SelectItem key={m.id} value={m.id}>{m.name} ({m.code})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {form.propertyId && properties.find((m) => m.id === form.propertyId)?.hasFloors && (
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
              disabled={!form.propertyId || !form.unitName || !form.unitNumber || !form.unitCode || formLoading}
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

      {/* Import Dialog */}
      <Dialog open={importOpen} onOpenChange={(open) => { if (!open) resetImport(); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Import Units</DialogTitle>
            <DialogDescription>Upload a CSV file to bulk import units</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadTemplate}
              className="gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download Sample Template
            </Button>

            {!importCsvContent && !importResult && (
              <div className="border-2 border-dashed rounded-lg p-8 text-center" style={{ borderColor: 'var(--sam-border)' }}>
                <Upload className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--sam-text-muted)' }} />
                <p className="text-sm font-medium" style={{ color: 'var(--sam-text-strong)' }}>Upload CSV file</p>
                <p className="text-xs mt-1" style={{ color: 'var(--sam-text-muted)' }}>CSV with unit data</p>
                <label className="mt-3 inline-block">
                  <span className="inline-flex items-center justify-center px-4 py-2 text-xs font-medium rounded-md cursor-pointer" style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}>
                    Choose File
                  </span>
                  <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
                </label>
                {importFileName && <p className="text-xs mt-2" style={{ color: 'var(--sam-text-muted)' }}>{importFileName}</p>}
              </div>
            )}

            {importCsvContent && !importResult && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium" style={{ color: 'var(--sam-text-strong)' }}>{importFileName}</p>
                  <Button variant="ghost" size="sm" onClick={() => { setImportCsvContent(null); setImportFileName(''); }}>
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <Button onClick={handleImport} disabled={importing} className="w-full">
                  {importing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {importing ? 'Importing...' : 'Import Units'}
                </Button>
              </div>
            )}

            {importResult && (
              <div className="space-y-3">
                <div className="rounded-lg p-4 space-y-2" style={{ backgroundColor: 'var(--sam-surface-muted)' }}>
                  <p className="text-sm font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Import Summary</p>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div>
                      <p className="text-lg font-bold" style={{ color: 'var(--sam-text-strong)' }}>{importResult.totalRows}</p>
                      <p className="text-xs" style={{ color: 'var(--sam-text-muted)' }}>Total Rows</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold" style={{ color: '#1F8A5B' }}>{importResult.importedRows}</p>
                      <p className="text-xs" style={{ color: 'var(--sam-text-muted)' }}>Imported</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold" style={{ color: importResult.failedRows > 0 ? '#C24B2C' : '#1F8A5B' }}>{importResult.failedRows}</p>
                      <p className="text-xs" style={{ color: 'var(--sam-text-muted)' }}>Failed</p>
                    </div>
                  </div>
                </div>

                {importResult.errors.length > 0 && (
                  <div role="alert" className="space-y-2">
                    <p className="text-sm font-medium" style={{ color: '#C24B2C' }}>Row Errors</p>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {importResult.errors.map((err, idx) => (
                        <div key={idx} className="rounded-md p-3 text-xs border sam-state-error">
                          <p className="font-semibold">Row {err.row}</p>
                          <ul className="mt-1 list-disc list-inside">
                            {err.errors.map((e, i) => <li key={i}>{e}</li>)}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Button onClick={resetImport} className="w-full">Done</Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
