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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

// ─── Helpers ──────────────────────────────────────────────────────────────────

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
  try {
    return JSON.parse(json) as ShapeCoords;
  } catch {
    return null;
  }
}

function parseLabel(json: string | null): LabelPos | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as LabelPos;
  } catch {
    return null;
  }
}

const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

const STATUS_KEYS = Object.keys(UNIT_STATUS_STROKE) as Array<keyof typeof UNIT_STATUS_STROKE>;

// ─── Component ────────────────────────────────────────────────────────────────

export function FloorPlanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuthStore();
  const router = useRouter();
  const isAdmin = user?.role === 'Admin';

  // Data
  const [plan, setPlan] = useState<FloorPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [imageError, setImageError] = useState(false);

  // Unit info sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedMapping, setSelectedMapping] = useState<FloorPlanUnitMapping | null>(null);

  // Edit mappings dialog
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editMappings, setEditMappings] = useState<FloorPlanUnitMapping[]>([]);
  const [unmappedUnits, setUnmappedUnits] = useState<Unit[]>([]);
  const [newMappings, setNewMappings] = useState<
    { unitId: string; x: string; y: string; width: string; height: string; labelX: string; labelY: string }[]
  >([]);
  const [editLoading, setEditLoading] = useState(false);
  const [unitsLoading, setUnitsLoading] = useState(false);
  const [deleteLoadingId, setDeleteLoadingId] = useState<string | null>(null);

  // ─── Fetch Floor Plan ───────────────────────────────────────────────────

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

  useEffect(() => {
    fetchPlan();
  }, [fetchPlan]);

  // ─── Click unit overlay ─────────────────────────────────────────────────

  function handleUnitClick(mapping: FloorPlanUnitMapping) {
    setSelectedMapping(mapping);
    setSheetOpen(true);
  }

  // ─── Edit Mappings ──────────────────────────────────────────────────────

  async function openEditDialog() {
    if (!plan) return;
    setEditDialogOpen(true);
    setEditMappings(plan.mappings || []);
    setNewMappings([]);
    setUnitsLoading(true);
    try {
      const units = await apiFetch<Unit[]>(`/units?mallId=${plan.mallId}`);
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
    setNewMappings((prev) =>
      prev.map((m, i) => (i === index ? { ...m, [field]: value } : m))
    );
  }

  async function handleDeleteMapping(mappingId: string) {
    setDeleteLoadingId(mappingId);
    try {
      await apiFetch(`/floor-plans/${id}/unit-mappings/${mappingId}`, {
        method: 'DELETE',
      });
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
    if (newMappings.length === 0) {
      setEditDialogOpen(false);
      return;
    }

    // Validate
    const valid = newMappings.every((m) => m.unitId && m.x && m.y && m.width && m.height);
    if (!valid) {
      toast.error('Please fill in all fields for each new mapping');
      return;
    }

    setEditLoading(true);
    try {
      const mappings = newMappings.map((m) => ({
        unitId: m.unitId,
        shapeCoordinatesJson: JSON.stringify({
          type: 'rectangle',
          x: parseFloat(m.x),
          y: parseFloat(m.y),
          width: parseFloat(m.width),
          height: parseFloat(m.height),
        }),
        labelPositionJson: JSON.stringify({
          x: parseFloat(m.labelX),
          y: parseFloat(m.labelY),
        }),
      }));

      await apiFetch(`/floor-plans/${id}/unit-mappings`, {
        method: 'POST',
        body: JSON.stringify({ mappings }),
      });

      toast.success(`${mappings.length} mapping(s) saved`);
      setEditDialogOpen(false);
      fetchPlan();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save mappings');
    } finally {
      setEditLoading(false);
    }
  }

  // ─── Render: Loading ────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-72" />
          </div>
        </div>
        <Skeleton className="h-[500px] w-full rounded-lg" />
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" size="sm" onClick={() => router.push('/floor-plans')}>
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back to Floor Plans
        </Button>
        <Card>
          <CardContent className="py-12 text-center">
            <Map className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
            <h3 className="font-semibold text-lg mb-1">Floor plan not found</h3>
            <p className="text-sm text-muted-foreground">
              The floor plan you are looking for does not exist.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const mappedUnits = plan.mappings || [];

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push('/floor-plans')}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-bold tracking-tight">
                {plan.mall?.name || 'Unknown Mall'}
              </h2>
              <Badge
                variant="outline"
                className={cn(
                  'text-xs',
                  plan.isActive
                    ? 'bg-emerald-500/20 text-emerald-700 border-emerald-500'
                    : 'bg-gray-500/20 text-gray-700 border-gray-500'
                )}
              >
                {plan.isActive ? 'Active' : 'Inactive'}
              </Badge>
              <Badge variant="secondary" className="text-xs">
                v{plan.version}
              </Badge>
            </div>
            <p className="text-muted-foreground text-sm">
              {plan.floor
                ? `Floor ${plan.floor.floorNumber} — ${plan.floor.name}`
                : 'No floor assigned'}
              {' · '}Created {formatDate(plan.createdAt)}
              {' · '}{mappedUnits.length} unit{mappedUnits.length !== 1 ? 's' : ''} mapped
            </p>
          </div>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={openEditDialog}>
            <Edit3 className="w-4 h-4 mr-1" />
            Edit Mappings
          </Button>
        )}
      </div>

      {/* Status Legend */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground mr-1">Legend:</span>
            {STATUS_KEYS.map((status) => (
              <div key={status} className="flex items-center gap-1.5">
                <div
                  className="w-3 h-3 rounded-sm border"
                  style={{
                    backgroundColor: UNIT_STATUS_FILL[status],
                    borderColor: UNIT_STATUS_STROKE[status],
                  }}
                />
                <span className="text-xs">{status}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Floor Plan Viewer */}
      <Card>
        <CardContent className="p-0">
          <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
            {/* Image container */}
            <div className="absolute inset-0 bg-muted/50">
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
                    <Map className="w-16 h-16 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-sm text-muted-foreground">
                      {imageError ? 'Failed to load image' : 'No image available'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">{plan.fileUrl}</p>
                  </div>
                </div>
              )}

              {/* Unit overlays */}
              {mappedUnits.map((mapping) => {
                const shape = parseShape(mapping.shapeCoordinatesJson);
                const label = parseLabel(mapping.labelPositionJson);
                if (!shape) return null;

                const status = mapping.unit?.status || 'Available';
                const fillColor = UNIT_STATUS_FILL[status] || UNIT_STATUS_FILL.Available;
                const strokeColor = UNIT_STATUS_STROKE[status] || UNIT_STATUS_STROKE.Available;

                // Label position: use labelPositionJson or center of rectangle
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
        </CardContent>
      </Card>

      {/* ─── Unit Info Sheet ───────────────────────────────────────────────── */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Unit Details</SheetTitle>
            <SheetDescription>
              {selectedMapping?.unit?.unitCode || 'Unit information'}
            </SheetDescription>
          </SheetHeader>
          {selectedMapping && selectedMapping.unit && (
            <div className="space-y-4 mt-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Unit Code</span>
                  <span className="text-sm font-semibold">{selectedMapping.unit.unitCode}</span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Unit Name</span>
                  <span className="text-sm">{selectedMapping.unit.unitName}</span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Unit Number</span>
                  <span className="text-sm">{selectedMapping.unit.unitNumber}</span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Status</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xs',
                      UNIT_STATUS_COLORS[selectedMapping.unit.status] || ''
                    )}
                  >
                    {selectedMapping.unit.status}
                  </Badge>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Internal Area</span>
                  <span className="text-sm">{selectedMapping.unit.internalArea} m²</span>
                </div>
                <Separator />
                {selectedMapping.unit.mall && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Mall</span>
                      <span className="text-sm">{selectedMapping.unit.mall.name}</span>
                    </div>
                    <Separator />
                  </>
                )}
                {selectedMapping.unit.floor && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Floor</span>
                      <span className="text-sm">
                        F{selectedMapping.unit.floor.floorNumber} — {selectedMapping.unit.floor.name}
                      </span>
                    </div>
                    <Separator />
                  </>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* ─── Edit Mappings Dialog ──────────────────────────────────────────── */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Edit Unit Mappings</DialogTitle>
            <DialogDescription>
              Manage unit positions on this floor plan. Add new mappings or remove existing ones.
            </DialogDescription>
          </DialogHeader>

          {/* Existing mappings */}
          <div className="flex-1 overflow-y-auto space-y-4 min-h-0">
            <div>
              <h4 className="text-sm font-semibold mb-2">
                Existing Mappings ({editMappings.length})
              </h4>
              {editMappings.length === 0 ? (
                <p className="text-xs text-muted-foreground">No mappings yet.</p>
              ) : (
                <ScrollArea className="max-h-48">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Unit</TableHead>
                        <TableHead className="text-xs">Status</TableHead>
                        <TableHead className="text-xs hidden sm:table-cell">Position</TableHead>
                        <TableHead className="text-xs text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {editMappings.map((mapping) => {
                        const shape = parseShape(mapping.shapeCoordinatesJson);
                        return (
                          <TableRow key={mapping.id}>
                            <TableCell className="text-xs font-medium">
                              {mapping.unit?.unitCode || mapping.unitId}
                            </TableCell>
                            <TableCell>
                              {mapping.unit?.status && (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    'text-xs',
                                    UNIT_STATUS_COLORS[mapping.unit.status] || ''
                                  )}
                                >
                                  {mapping.unit.status}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-xs hidden sm:table-cell text-muted-foreground">
                              {shape
                                ? `x:${shape.x.toFixed(1)} y:${shape.y.toFixed(1)} w:${shape.width.toFixed(1)} h:${shape.height.toFixed(1)}`
                                : '—'}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive hover:text-destructive"
                                disabled={deleteLoadingId === mapping.id}
                                onClick={() => handleDeleteMapping(mapping.id)}
                              >
                                {deleteLoadingId === mapping.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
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
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold">Add New Mappings</h4>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={addNewMappingRow}
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Add Mapping
                </Button>
              </div>
              {unitsLoading ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Loading units...
                </div>
              ) : unmappedUnits.length === 0 && newMappings.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  All units are already mapped.
                </p>
              ) : (
                <ScrollArea className="max-h-64">
                  <div className="space-y-3">
                    {newMappings.map((nm, idx) => (
                      <Card key={idx} className="p-3">
                        <div className="flex items-start gap-2">
                          <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {/* Unit select */}
                            <div className="col-span-2 sm:col-span-4 space-y-1">
                              <Label className="text-xs">Unit</Label>
                              <select
                                className="w-full h-8 rounded-md border bg-transparent px-2 text-xs"
                                value={nm.unitId}
                                onChange={(e) => updateNewMapping(idx, 'unitId', e.target.value)}
                              >
                                <option value="">Select unit...</option>
                                {unmappedUnits
                                  .filter(
                                    (u) =>
                                      !newMappings.some(
                                        (m, i) => i !== idx && m.unitId === u.id
                                      )
                                  )
                                  .map((u) => (
                                    <option key={u.id} value={u.id}>
                                      {u.unitCode} — {u.unitName}
                                    </option>
                                  ))}
                              </select>
                            </div>
                            {/* X */}
                            <div className="space-y-1">
                              <Label className="text-xs">X (%)</Label>
                              <Input
                                type="number"
                                min="0"
                                max="100"
                                step="0.1"
                                value={nm.x}
                                onChange={(e) => updateNewMapping(idx, 'x', e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                            {/* Y */}
                            <div className="space-y-1">
                              <Label className="text-xs">Y (%)</Label>
                              <Input
                                type="number"
                                min="0"
                                max="100"
                                step="0.1"
                                value={nm.y}
                                onChange={(e) => updateNewMapping(idx, 'y', e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                            {/* Width */}
                            <div className="space-y-1">
                              <Label className="text-xs">Width (%)</Label>
                              <Input
                                type="number"
                                min="0"
                                max="100"
                                step="0.1"
                                value={nm.width}
                                onChange={(e) => updateNewMapping(idx, 'width', e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                            {/* Height */}
                            <div className="space-y-1">
                              <Label className="text-xs">Height (%)</Label>
                              <Input
                                type="number"
                                min="0"
                                max="100"
                                step="0.1"
                                value={nm.height}
                                onChange={(e) => updateNewMapping(idx, 'height', e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                            {/* Label X */}
                            <div className="space-y-1">
                              <Label className="text-xs">Label X (%)</Label>
                              <Input
                                type="number"
                                min="0"
                                max="100"
                                step="0.1"
                                value={nm.labelX}
                                onChange={(e) => updateNewMapping(idx, 'labelX', e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                            {/* Label Y */}
                            <div className="space-y-1">
                              <Label className="text-xs">Label Y (%)</Label>
                              <Input
                                type="number"
                                min="0"
                                max="100"
                                step="0.1"
                                value={nm.labelY}
                                onChange={(e) => updateNewMapping(idx, 'labelY', e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 mt-5"
                            onClick={() => removeNewMappingRow(idx)}
                          >
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveAll}
              disabled={editLoading || newMappings.length === 0}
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
