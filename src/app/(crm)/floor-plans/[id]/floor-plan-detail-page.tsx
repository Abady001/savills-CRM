'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { FloorPlan, FloorPlanUnitMapping, Unit } from '@/types';
import {
  UNIT_STATUS_COLORS,
  UNIT_STATUS_FILL,
  UNIT_STATUS_STROKE,
} from '@/types';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  ArrowLeft,
  Edit3,
  Loader2,
  Map,
  Trash2,
  Save,
  Plus,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { StatusBadge, EmptyState } from '@/components/sam';
import { cn } from '@/lib/utils';

// ── Helpers ──────────────────────────────────────────────────────────────────

interface ShapeCoords {
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface LabelPos {
  x: number;
  y: number;
}

function parseShape(json: string): ShapeCoords | null {
  try { return JSON.parse(json) as ShapeCoords; } catch { return null; }
}

function parseLabel(json: string | null): LabelPos | null {
  if (!json) return null;
  try { return JSON.parse(json) as LabelPos; } catch { return null; }
}

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

const STATUS_KEYS = Object.keys(UNIT_STATUS_STROKE) as Array<keyof typeof UNIT_STATUS_STROKE>;

// ── Component ────────────────────────────────────────────────────────────────

export function FloorPlanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuthStore();
  const router = useRouter();
  const isAdmin = user?.role === 'Admin';

  const [plan, setPlan] = useState<FloorPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [imageError, setImageError] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedMapping, setSelectedMapping] = useState<FloorPlanUnitMapping | null>(null);

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editMappings, setEditMappings] = useState<FloorPlanUnitMapping[]>([]);
  const [unmappedUnits, setUnmappedUnits] = useState<Unit[]>([]);
  const [newMappings, setNewMappings] = useState<
    { unitId: string; x: string; y: string; width: string; height: string; labelX: string; labelY: string }[]
  >([]);
  const [editLoading, setEditLoading] = useState(false);
  const [unitsLoading, setUnitsLoading] = useState(false);
  const [deleteLoadingId, setDeleteLoadingId] = useState<string | null>(null);

  const fetchPlan = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<FloorPlan>(`/floor-plans/${id}`);
      setPlan(data);
    } catch {
      setPlan(null);
      toast.error('Failed to load floor plan');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchPlan(); }, [fetchPlan]);

  function handleUnitClick(mapping: FloorPlanUnitMapping) {
    setSelectedMapping(mapping);
    setSheetOpen(true);
  }

  async function openEditDialog() {
    if (!plan) return;
    setEditDialogOpen(true);
    setEditMappings(plan.mappings || []);
    setNewMappings([]);
    setUnitsLoading(true);
    try {
      const units = await apiFetch<Unit[]>(`/units?propertyId=${plan.propertyId}`);
      const mappedIds = new Set((plan.mappings || []).map((m) => m.unitId));
      setUnmappedUnits(units.filter((u) => !mappedIds.has(u.id)));
    } catch {
      setUnmappedUnits([]);
    } finally {
      setUnitsLoading(false);
    }
  }

  function addNewMappingRow() {
    setNewMappings((prev) => [
      ...prev,
      { unitId: '', x: '10', y: '10', width: '8', height: '8', labelX: '50', labelY: '50' },
    ]);
  }

  function removeNewMappingRow(index: number) {
    setNewMappings((prev) => prev.filter((_, i) => i !== index));
  }

  function updateNewMapping(index: number, field: string, value: string) {
    setNewMappings((prev) => prev.map((m, i) => (i === index ? { ...m, [field]: value } : m)));
  }

  async function handleDeleteMapping(mappingId: string) {
    setDeleteLoadingId(mappingId);
    try {
      await apiFetch(`/floor-plans/${id}/unit-mappings/${mappingId}`, { method: 'DELETE' });
      toast.success('Mapping deleted');
      setEditMappings((prev) => prev.filter((m) => m.id !== mappingId));
      fetchPlan();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete mapping');
    } finally {
      setDeleteLoadingId(null);
    }
  }

  async function handleSaveAll() {
    if (newMappings.length === 0) { setEditDialogOpen(false); return; }
    const valid = newMappings.every((m) => m.unitId && m.x && m.y && m.width && m.height);
    if (!valid) { toast.error('Please fill in all fields for each new mapping'); return; }
    setEditLoading(true);
    try {
      const mappings = newMappings.map((m) => ({
        unitId: m.unitId,
        shapeCoordinates: { type: 'rectangle', x: parseFloat(m.x), y: parseFloat(m.y), width: parseFloat(m.width), height: parseFloat(m.height) },
        labelPosition: { x: parseFloat(m.labelX), y: parseFloat(m.labelY) },
      }));
      await apiFetch(`/floor-plans/${id}/unit-mappings`, { method: 'POST', body: JSON.stringify({ mappings }) });
      toast.success(`${mappings.length} mapping(s) saved`);
      setEditDialogOpen(false);
      fetchPlan();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save mappings');
    } finally {
      setEditLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-[400px] w-full rounded-[12px]" />
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="space-y-5">
        <Link href="/floor-plans" className="inline-flex items-center gap-1.5 text-[12px] font-medium" style={{ color: 'var(--sam-text-muted)' }}>
          <ArrowLeft className="w-3.5 h-3.5" />
          Floor Plans
        </Link>
        <div className="sam-panel">
          <EmptyState icon={Map} title="Floor plan not found" description="The floor plan you are looking for does not exist." />
        </div>
      </div>
    );
  }

  const mappedUnits = plan.mappings || [];

  return (
    <div className="space-y-5">
      {/* Back nav */}
      <Link
        href="/floor-plans"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium"
        style={{ color: 'var(--sam-text-muted)' }}
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Floor Plans
      </Link>

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1
              className="text-[22px] font-semibold tracking-tight"
              style={{ color: 'var(--sam-text-strong)', letterSpacing: '-0.01em' }}
            >
              {plan.property?.name || 'Unknown Property'}
            </h1>
            {/* Active/Inactive status */}
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border"
              style={plan.isActive
                ? { backgroundColor: '#EAF6F0', borderColor: '#BFE3D0', color: '#145A3C' }
                : { backgroundColor: '#F1F2F4', borderColor: '#D5D8DE', color: '#3D4452' }
              }
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: plan.isActive ? '#1F8A5B' : '#6B7280' }} />
              {plan.isActive ? 'Active' : 'Inactive'}
            </span>
            <span
              className="text-[11px] font-mono px-1.5 py-0.5 rounded"
              style={{ backgroundColor: 'var(--sam-surface-muted)', color: 'var(--sam-text-muted)', border: '1px solid var(--sam-border)' }}
            >
              v{plan.version}
            </span>
          </div>
          <p className="text-[12px] mt-1" style={{ color: 'var(--sam-text-muted)' }}>
            {plan.floor ? `Floor ${plan.floor.floorNumber} — ${plan.floor.name}` : 'Property-wide plan'}
            {' · '}Created {formatDate(plan.createdAt)}
            {' · '}{mappedUnits.length} unit{mappedUnits.length !== 1 ? 's' : ''} mapped
          </p>
        </div>
        {isAdmin && (
          <Button
            size="sm"
            className="text-[12px] font-medium gap-1.5 self-start"
            style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
            onClick={openEditDialog}
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Mappings
          </Button>
        )}
      </div>

      {/* Status legend */}
      <div
        className="sam-panel px-4 py-3 flex flex-wrap items-center gap-3"
      >
        <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--sam-text-muted)' }}>
          Legend
        </span>
        {STATUS_KEYS.map((status) => (
          <div key={status} className="flex items-center gap-1.5">
            <div
              className="w-3 h-3 rounded-sm border"
              style={{ backgroundColor: UNIT_STATUS_FILL[status], borderColor: UNIT_STATUS_STROKE[status] }}
            />
            <span className="text-[12px]" style={{ color: 'var(--sam-text-body)' }}>{status}</span>
          </div>
        ))}
      </div>

      {/* Floor plan viewer */}
      <div className="sam-panel overflow-hidden">
        <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
          <div className="absolute inset-0" style={{ backgroundColor: 'var(--sam-surface-muted)' }}>
            {plan.fileUrl && !imageError ? (
              <img
                src={plan.fileUrl}
                alt={`Floor plan v${plan.version}`}
                className="w-full h-full object-contain"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <div className="text-center">
                  <Map className="w-16 h-16 mx-auto mb-3 opacity-20" style={{ color: 'var(--sam-text-muted)' }} />
                  <p className="text-[13px]" style={{ color: 'var(--sam-text-muted)' }}>
                    {imageError ? 'Failed to load image' : 'No image available'}
                  </p>
                  {plan.fileUrl && (
                    <p className="text-[11px] mt-1 font-mono" style={{ color: 'var(--sam-text-muted)' }}>{plan.fileUrl}</p>
                  )}
                </div>
              </div>
            )}

            {/* Unit overlays — canvas logic preserved exactly */}
            {mappedUnits.map((mapping) => {
              const shape = parseShape(mapping.shapeCoordinatesJson);
              const label = parseLabel(mapping.labelPositionJson);
              if (!shape) return null;
              const status = mapping.unit?.status || 'Available';
              const fillColor = UNIT_STATUS_FILL[status] || UNIT_STATUS_FILL.Available;
              const strokeColor = UNIT_STATUS_STROKE[status] || UNIT_STATUS_STROKE.Available;
              const labelX = label ? label.x : shape.x + shape.width / 2;
              const labelY = label ? label.y : shape.y + shape.height / 2;
              return (
                <button
                  key={mapping.id}
                  className="absolute cursor-pointer transition-opacity hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-primary/50 rounded-sm"
                  style={{
                    left: `${shape.x}%`,
                    top: `${shape.y}%`,
                    width: `${shape.width}%`,
                    height: `${shape.height}%`,
                    backgroundColor: fillColor,
                    border: `2px solid ${strokeColor}`,
                  }}
                  onClick={() => handleUnitClick(mapping)}
                  title={mapping.unit?.unitCode || 'Unit'}
                >
                  <span
                    className="absolute text-[10px] font-semibold leading-tight pointer-events-none truncate max-w-full text-center"
                    style={{
                      left: `${labelX}%`,
                      top: `${labelY}%`,
                      transform: 'translate(-50%, -50%)',
                      color: strokeColor,
                    }}
                  >
                    {mapping.unit?.unitCode || ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Unit Info Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="sm:max-w-sm">
          <SheetHeader>
            <SheetTitle className="text-[16px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>
              Unit Details
            </SheetTitle>
            <SheetDescription className="text-[12px] font-mono" style={{ color: 'var(--sam-text-muted)' }}>
              {selectedMapping?.unit?.unitCode || 'Unit information'}
            </SheetDescription>
          </SheetHeader>
          {selectedMapping?.unit && (
            <div className="mt-5 space-y-0">
              {[
                { label: 'Code', value: <span className="font-mono font-semibold">{selectedMapping.unit.unitCode}</span> },
                { label: 'Name', value: selectedMapping.unit.unitName },
                { label: 'Number', value: selectedMapping.unit.unitNumber },
                {
                  label: 'Status',
                  value: <StatusBadge status={selectedMapping.unit.status} variant="unit" />,
                },
                { label: 'Internal Area', value: `${selectedMapping.unit.internalArea} m²` },
                ...(selectedMapping.unit.property ? [{ label: 'Property', value: selectedMapping.unit.property.name }] : []),
                ...(selectedMapping.unit.floor ? [{ label: 'Floor', value: `F${selectedMapping.unit.floor.floorNumber} — ${selectedMapping.unit.floor.name}` }] : []),
              ].map(({ label, value }) => (
                <div key={label}>
                  <div className="flex items-start justify-between py-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--sam-text-muted)' }}>{label}</span>
                    <div className="text-[13px] text-right" style={{ color: 'var(--sam-text-body)' }}>{value}</div>
                  </div>
                  <div className="h-px" style={{ backgroundColor: 'var(--sam-divider)' }} />
                </div>
              ))}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Edit Mappings Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Edit Unit Mappings</DialogTitle>
            <DialogDescription>
              Manage unit positions on this floor plan. Add new mappings or remove existing ones.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-4 min-h-0">
            {/* Existing mappings */}
            <div>
              <h4 className="text-[12px] font-semibold mb-2" style={{ color: 'var(--sam-text-strong)' }}>
                Existing Mappings ({editMappings.length})
              </h4>
              {editMappings.length === 0 ? (
                <p className="text-[12px]" style={{ color: 'var(--sam-text-muted)' }}>No mappings yet.</p>
              ) : (
                <ScrollArea className="max-h-48">
                  <Table className="sam-table">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Unit</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden sm:table-cell">Position</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {editMappings.map((mapping) => {
                        const shape = parseShape(mapping.shapeCoordinatesJson);
                        return (
                          <TableRow key={mapping.id}>
                            <TableCell className="text-[12px] font-mono font-medium" style={{ color: 'var(--sam-text-strong)' }}>
                              {mapping.unit?.unitCode || mapping.unitId}
                            </TableCell>
                            <TableCell>
                              {mapping.unit?.status && (
                                <StatusBadge status={mapping.unit.status} variant="unit" />
                              )}
                            </TableCell>
                            <TableCell className="text-[11px] hidden sm:table-cell font-mono" style={{ color: 'var(--sam-text-muted)' }}>
                              {shape ? `x:${shape.x.toFixed(1)} y:${shape.y.toFixed(1)} w:${shape.width.toFixed(1)} h:${shape.height.toFixed(1)}` : '—'}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-9 w-9 text-destructive"
                                aria-label={`Remove mapping for unit ${mapping.unit?.unitCode || mapping.unitId}`}
                                disabled={deleteLoadingId === mapping.id}
                                onClick={() => handleDeleteMapping(mapping.id)}
                              >
                                {deleteLoadingId === mapping.id
                                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                  : <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </div>

            <Separator />

            {/* Add new mappings */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-[12px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Add New Mappings</h4>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-[11px] gap-1"
                  style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
                  onClick={addNewMappingRow}
                >
                  <Plus className="w-3 h-3" />
                  Add Mapping
                </Button>
              </div>
              {unitsLoading ? (
                <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--sam-text-muted)' }}>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Loading units...
                </div>
              ) : unmappedUnits.length === 0 && newMappings.length === 0 ? (
                <p className="text-[12px]" style={{ color: 'var(--sam-text-muted)' }}>All units are already mapped.</p>
              ) : (
                <ScrollArea className="max-h-64">
                  <div className="space-y-3">
                    {newMappings.map((nm, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-[10px] border"
                        style={{ backgroundColor: 'var(--sam-surface-muted)', borderColor: 'var(--sam-border)' }}
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div className="col-span-2 sm:col-span-4 space-y-1">
                              <Label htmlFor={`unit-select-${idx}`} className="text-[11px]">Unit</Label>
                              <select
                                id={`unit-select-${idx}`}
                                className="w-full h-8 rounded-md border px-2 text-[12px]"
                                style={{ backgroundColor: 'var(--sam-surface)', borderColor: 'var(--sam-border)', color: 'var(--sam-text-body)' }}
                                value={nm.unitId}
                                onChange={(e) => updateNewMapping(idx, 'unitId', e.target.value)}
                              >
                                <option value="">Select unit...</option>
                                {unmappedUnits
                                  .filter((u) => !newMappings.some((m, i) => i !== idx && m.unitId === u.id))
                                  .map((u) => (
                                    <option key={u.id} value={u.id}>{u.unitCode} — {u.unitName}</option>
                                  ))}
                              </select>
                            </div>
                            {[
                              { field: 'x', label: 'X (%)' },
                              { field: 'y', label: 'Y (%)' },
                              { field: 'width', label: 'Width (%)' },
                              { field: 'height', label: 'Height (%)' },
                              { field: 'labelX', label: 'Label X (%)' },
                              { field: 'labelY', label: 'Label Y (%)' },
                            ].map(({ field, label }) => (
                              <div key={field} className="space-y-1">
                                <Label className="text-[11px]">{label}</Label>
                                <Input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.1"
                                  value={nm[field as keyof typeof nm]}
                                  onChange={(e) => updateNewMapping(idx, field, e.target.value)}
                                  className="h-8 text-[12px]"
                                />
                              </div>
                            ))}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0 mt-5"
                            aria-label={`Remove new mapping row ${idx + 1}`}
                            onClick={() => removeNewMappingRow(idx)}
                          >
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSaveAll}
              disabled={editLoading || newMappings.length === 0}
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
            >
              {editLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <Save className="w-4 h-4 mr-1" />
              Save All Mappings
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
