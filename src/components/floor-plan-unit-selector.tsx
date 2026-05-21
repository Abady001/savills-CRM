'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '@/lib/api-client';
import type { FloorPlan, FloorPlanUnitMapping, Property, Floor } from '@/types';
import {
  UNIT_STATUS_COLORS,
  UNIT_STATUS_FILL,
  UNIT_STATUS_STROKE,
} from '@/types';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Map, Loader2, Check, MousePointerClick } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface FloorPlanUnitSelectorProps {
  /** Currently selected unit IDs (controlled by parent) */
  selectedUnitIds: string[];
  /** Callback when user confirms selection from the plan */
  onSelectionChange: (unitIds: string[]) => void;
  /** Optional: restrict to specific property */
  initialPropertyId?: string;
}

// ─── Shape / Label parsers ─────────────────────────────────────────────────────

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

// ─── Component ─────────────────────────────────────────────────────────────────

export function FloorPlanUnitSelector({
  selectedUnitIds,
  onSelectionChange,
  initialPropertyId,
}: FloorPlanUnitSelectorProps) {
  // Property / Floor / Plan selection state
  const [properties, setProperties] = useState<Property[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [activePlans, setActivePlans] = useState<FloorPlan[]>([]);
  const [propertyId, setPropertyId] = useState(initialPropertyId || '');
  const [floorId, setFloorId] = useState('');
  const [planId, setPlanId] = useState('');

  // Detail data
  const [selectedPlan, setSelectedPlan] = useState<FloorPlan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Selection state (local toggle before confirming)
  const [pendingSelections, setPendingSelections] = useState<Set<string>>(
    new Set(selectedUnitIds),
  );

  // Loading flags
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [plansLoading, setPlansLoading] = useState(false);
  const [floorsLoading, setFloorsLoading] = useState(false);

  // ─── Fetch properties ───────────────────────────────────────────────────────────

  const fetchProperties = useCallback(async () => {
    setPropertiesLoading(true);
    try {
      const data = await apiFetch<Property[]>('/properties');
      setProperties(data);
    } catch {
      setProperties([]);
    } finally {
      setPropertiesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProperties();
  }, [fetchProperties]);

  // ─── Fetch floors when property changes ───────────────────────────────────────

  useEffect(() => {
    if (propertyId) {
      setFloorsLoading(true);
      apiFetch<Floor[]>(`/properties/${propertyId}/floors`)
        .then(setFloors)
        .catch(() => setFloors([]))
        .finally(() => setFloorsLoading(false));
    } else {
      setFloors([]);
    }
    setFloorId('');
    setPlanId('');
    setActivePlans([]);
    setSelectedPlan(null);
  }, [propertyId]);

  // ─── Fetch active plans when property/floor changes ───────────────────────────

  const fetchActivePlans = useCallback(async () => {
    if (!propertyId) return;
    setPlansLoading(true);
    try {
      const params: string[] = [`propertyId=${propertyId}`];
      if (floorId && floorId !== '__all__') params.push(`floorId=${floorId}`);
      const url = `/floor-plans?${params.join('&')}`;
      const data = await apiFetch<FloorPlan[]>(url);
      // Only show active plans for selection
      const active = data.filter((p) => p.isActive);
      setActivePlans(active);
      if (active.length === 1) {
        setPlanId(active[0].id);
      } else {
        setPlanId('');
      }
      setSelectedPlan(null);
    } catch {
      setActivePlans([]);
    } finally {
      setPlansLoading(false);
    }
  }, [propertyId, floorId]);

  useEffect(() => {
    fetchActivePlans();
  }, [fetchActivePlans]);

  // ─── Fetch plan detail when planId changes ────────────────────────────────

  useEffect(() => {
    if (planId) {
      setPlanLoading(true);
      setImageError(false);
      apiFetch<FloorPlan>(`/floor-plans/${planId}`)
        .then((data) => {
          setSelectedPlan(data);
          // Initialize pending selections with already-selected units
          setPendingSelections(new Set(selectedUnitIds));
        })
        .catch(() => {
          setSelectedPlan(null);
          toast.error('Failed to load floor plan');
        })
        .finally(() => setPlanLoading(false));
    } else {
      setSelectedPlan(null);
    }
  }, [planId]);

  // ─── Toggle unit selection ────────────────────────────────────────────────

  function toggleUnit(unitId: string) {
    setPendingSelections((prev) => {
      const next = new Set(prev);
      if (next.has(unitId)) {
        next.delete(unitId);
      } else {
        next.add(unitId);
      }
      // Sync with parent immediately
      onSelectionChange(Array.from(next));
      return next;
    });
  }

  // ─── Confirm selection ────────────────────────────────────────────────────

  function handleConfirm() {
    onSelectionChange(Array.from(pendingSelections));
    toast.success(`${pendingSelections.size} unit(s) selected from floor plan`);
  }

  // ─── Computed ─────────────────────────────────────────────────────────────

  const mappedUnits = selectedPlan?.mappings || [];
  const canShowPlan = !!planId && !!selectedPlan;

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      {/* Property / Floor / Plan selectors */}
      <div className="grid gap-3 sm:grid-cols-3">
        {/* Property */}
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Property</Label>
          <Select value={propertyId} onValueChange={setPropertyId}>
            <SelectTrigger className="w-full h-9">
              <SelectValue
                placeholder={propertiesLoading ? 'Loading...' : 'Select property'}
              />
            </SelectTrigger>
            <SelectContent>
              {properties.map((property) => (
                <SelectItem key={property.id} value={property.id}>
                  {property.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Floor */}
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">
            Floor <span className="text-muted-foreground font-normal">(optional)</span>
          </Label>
          <Select
            value={floorId || '__all__'}
            onValueChange={setFloorId}
            disabled={!propertyId || floorsLoading}
          >
            <SelectTrigger className="w-full h-9">
              <SelectValue
                placeholder={
                  !propertyId
                    ? 'Select property first'
                    : floorsLoading
                      ? 'Loading...'
                      : 'All Floors'
                }
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Floors</SelectItem>
              {floors.map((floor) => (
                <SelectItem key={floor.id} value={floor.id}>
                  {floor.name} (F{floor.floorNumber})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Active Plan */}
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Active Floor Plan</Label>
          <Select
            value={planId}
            onValueChange={setPlanId}
            disabled={!propertyId || plansLoading || activePlans.length === 0}
          >
            <SelectTrigger className="w-full h-9">
              <SelectValue
                placeholder={
                  !propertyId
                    ? 'Select property first'
                    : plansLoading
                      ? 'Loading...'
                      : activePlans.length === 0
                        ? 'No active plans'
                        : 'Select plan'
                }
              />
            </SelectTrigger>
            <SelectContent>
              {activePlans.map((plan) => (
                <SelectItem key={plan.id} value={plan.id}>
                  v{plan.version}
                  {plan.floor ? ` — ${plan.floor.name}` : ' — Property-wide'}
                  {' '}
                  ({plan.mappings?.length || 0} units)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Plan viewer */}
      {plansLoading ? (
        <div className="flex items-center gap-2 p-4">
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Loading floor plans...</span>
        </div>
      ) : activePlans.length === 0 && propertyId ? (
        <div className="text-center py-8">
          <Map className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">
            No active floor plans found for this selection.
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Ask an admin to create and activate a floor plan.
          </p>
        </div>
      ) : canShowPlan ? (
        <>
          {/* Instruction hint */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
            <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
            <span>Click on units to select or deselect them. Selected units will be highlighted.</span>
          </div>

          {/* Plan image + overlays */}
          <div className="border rounded-lg overflow-hidden">
            <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
              <div className="absolute inset-0 bg-muted/50">
                {planLoading ? (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="text-center">
                      <Loader2 className="w-8 h-8 mx-auto mb-2 animate-spin text-muted-foreground/50" />
                      <p className="text-xs text-muted-foreground">Loading plan...</p>
                    </div>
                  </div>
                ) : selectedPlan.fileUrl && !imageError ? (
                  <img
                    src={selectedPlan.fileUrl}
                    alt={`Floor plan v${selectedPlan.version}`}
                    className="w-full h-full object-contain"
                    onError={() => setImageError(true)}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="text-center">
                      <Map className="w-14 h-14 mx-auto mb-2 text-muted-foreground/30" />
                      <p className="text-sm text-muted-foreground">
                        {imageError ? 'Failed to load image' : 'No image available'}
                      </p>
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
                  const isSelected = pendingSelections.has(mapping.unitId);

                  const labelX = label ? label.x : shape.x + shape.width / 2;
                  const labelY = label ? label.y : shape.y + shape.height / 2;

                  return (
                    <button
                      key={mapping.id}
                      className={cn(
                        'absolute cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-primary/50 rounded-sm',
                        isSelected && 'ring-2 ring-primary ring-offset-1 ring-offset-transparent',
                      )}
                      style={{
                        left: `${shape.x}%`,
                        top: `${shape.y}%`,
                        width: `${shape.width}%`,
                        height: `${shape.height}%`,
                        backgroundColor: isSelected
                          ? 'rgba(16, 185, 129, 0.55)'
                          : fillColor,
                        border: isSelected
                          ? '3px solid #059669'
                          : `2px solid ${strokeColor}`,
                      }}
                      onClick={() => toggleUnit(mapping.unitId)}
                      title={`${mapping.unit?.unitCode || 'Unit'} — ${status}${isSelected ? ' (selected)' : ''}`}
                    >
                      {/* Unit label */}
                      <span
                        className="absolute text-[10px] font-semibold leading-tight pointer-events-none truncate max-w-full text-center"
                        style={{
                          left: `${labelX}%`,
                          top: `${labelY}%`,
                          transform: 'translate(-50%, -50%)',
                          color: isSelected ? '#064e3b' : strokeColor,
                        }}
                      >
                        {mapping.unit?.unitCode || ''}
                      </span>

                      {/* Selection check mark */}
                      {isSelected && (
                        <span className="absolute top-0.5 right-0.5 pointer-events-none">
                          <Check className="w-3 h-3 text-emerald-800" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selection summary */}
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {pendingSelections.size} unit(s) selected from plan
              {selectedPlan && (
                <span className="ml-1">
                  (v{selectedPlan.version}
                  {selectedPlan.floor ? ` — ${selectedPlan.floor.name}` : ''})
                </span>
              )}
            </p>
            <Button
              size="sm"
              onClick={handleConfirm}
              disabled={pendingSelections.size === 0}
            >
              <Check className="w-3.5 h-3.5 mr-1" />
              Confirm Selection
            </Button>
          </div>

          {/* Selected units list */}
          {pendingSelections.size > 0 && (
            <div className="border rounded-lg max-h-36 overflow-y-auto">
              {mappedUnits
                .filter((m) => pendingSelections.has(m.unitId))
                .map((mapping) => (
                  <div
                    key={mapping.id}
                    className="flex items-center justify-between px-3 py-1.5 border-b last:border-b-0"
                  >
                    <div className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="text-xs font-mono font-medium">
                        {mapping.unit?.unitCode || mapping.unitId}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {mapping.unit?.unitName}
                      </span>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px]',
                        UNIT_STATUS_COLORS[mapping.unit?.status || 'Available'] || '',
                      )}
                    >
                      {mapping.unit?.status || 'Unknown'}
                    </Badge>
                  </div>
                ))}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
