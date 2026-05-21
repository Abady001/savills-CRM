'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { FloorPlan, Property, Floor } from '@/types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Map, Plus, RefreshCw, Loader2, Eye, Power, PowerOff } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { PageHeader, EmptyState } from '@/components/sam';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

// ─── Component ────────────────────────────────────────────────────────────────

export function FloorPlansPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const isAdmin = user?.role === 'Admin';

  // Filters
  const [propertyId, setPropertyId] = useState<string>('');
  const [floorId, setFloorId] = useState<string>('');

  // Data
  const [properties, setProperties] = useState<Property[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [plans, setPlans] = useState<FloorPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [propertiesLoading, setPropertiesLoading] = useState(true);

  // Create dialog
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    propertyId: '',
    floorId: '',
    fileUrl: '',
    isActive: true,
  });
  const [createLoading, setCreateLoading] = useState(false);

  // Toggle loading
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // ─── Fetch Properties ──────────────────────────────────────────────────────────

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

  // ─── Fetch Floors when property changes ──────────────────────────────────────

  useEffect(() => {
    if (propertyId) {
      apiFetch<Floor[]>(`/properties/${propertyId}/floors`)
        .then(setFloors)
        .catch(() => setFloors([]));
    } else {
      setFloors([]);
    }
    setFloorId('');
  }, [propertyId]);

  // ─── Fetch Floor Plans ───────────────────────────────────────────────────

  const fetchPlans = useCallback(async () => {
    if (!propertyId || propertyId === '__all__') {
      setPlans([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      let url = '/floor-plans';
      const params: string[] = [];
      if (propertyId) params.push(`propertyId=${propertyId}`);
      if (floorId && floorId !== '__all__') params.push(`floorId=${floorId}`);
      if (params.length > 0) url += `?${params.join('&')}`;
      const data = await apiFetch<FloorPlan[]>(url);
      setPlans(data);
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [propertyId, floorId]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  // ─── Create Floor Plan ──────────────────────────────────────────────────

  function openCreateDialog() {
    setCreateForm({ propertyId: '', floorId: '', fileUrl: '', isActive: true });
    setCreateDialogOpen(true);
  }

  async function handleCreate() {
    if (!createForm.propertyId.trim() || !createForm.fileUrl.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }
    setCreateLoading(true);
    try {
      await apiFetch('/floor-plans', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: createForm.propertyId,
          floorId: createForm.floorId || null,
          fileUrl: createForm.fileUrl,
          isActive: createForm.isActive,
        }),
      });
      toast.success('Floor plan created');
      setCreateDialogOpen(false);
      fetchPlans();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create floor plan');
    } finally {
      setCreateLoading(false);
    }
  }

  // ─── Toggle Active ──────────────────────────────────────────────────────

  async function handleToggle(plan: FloorPlan) {
    setTogglingId(plan.id);
    try {
      await apiFetch(`/floor-plans/${plan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !plan.isActive }),
      });
      toast.success(`Floor plan ${plan.isActive ? 'deactivated' : 'activated'}`);
      fetchPlans();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to toggle floor plan');
    } finally {
      setTogglingId(null);
    }
  }

  // ─── Create dialog floors ───────────────────────────────────────────────

  const [createDialogFloors, setCreateDialogFloors] = useState<Floor[]>([]);

  useEffect(() => {
    if (createDialogOpen && createForm.propertyId) {
      apiFetch<Floor[]>(`/properties/${createForm.propertyId}/floors`)
        .then(setCreateDialogFloors)
        .catch(() => setCreateDialogFloors([]));
    } else {
      setCreateDialogFloors([]);
    }
  }, [createDialogOpen, createForm.propertyId]);

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      <PageHeader
        title="Floor Plans"
        description="Property floor plan registry and unit mapping"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchPlans}
              disabled={loading}
              className="text-[12px] gap-1.5"
              style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
            >
              <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
              Refresh
            </Button>
            {isAdmin && (
              <Button
                size="sm"
                onClick={openCreateDialog}
                className="text-[12px] font-medium gap-1.5"
                style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                Create Floor Plan
              </Button>
            )}
          </div>
        }
      />

      {/* Filters */}
      <div className="sam-panel p-4">
        <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs font-medium">Property</Label>
              <Select value={propertyId} onValueChange={setPropertyId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={propertiesLoading ? 'Loading...' : 'All Properties'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Properties</SelectItem>
                  {properties.map((property) => (
                    <SelectItem key={property.id} value={property.id}>
                      {property.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs font-medium">Floor</Label>
              <Select value={floorId} onValueChange={setFloorId} disabled={!propertyId || propertyId === '__all__'}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={!propertyId || propertyId === '__all__' ? 'Select property first' : 'All Floors'} />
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
          </div>
      </div>

      {/* Grid of Floor Plan Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="sam-panel overflow-hidden">
              <Skeleton className="h-40 w-full" />
              <div className="p-4 space-y-2.5">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="sam-panel">
          <EmptyState
            icon={Map}
            title="No floor plans found"
            description={!propertyId || propertyId === '__all__'
              ? 'Select a property from the filter above to view its floor plans.'
              : 'Try adjusting your filters or create a new floor plan.'}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="sam-panel group overflow-hidden cursor-pointer transition-shadow duration-150 hover:shadow-[0_6px_18px_rgba(34,40,58,0.08)]"
              onClick={() => router.push(`/floor-plans/${plan.id}`)}
            >
              {/* Thumbnail */}
              <div className="relative h-40 overflow-hidden" style={{ backgroundColor: 'var(--sam-surface-muted)' }}>
                {plan.fileUrl ? (
                  <img
                    src={plan.fileUrl}
                    alt={`Floor plan v${plan.version}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                      (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                    }}
                  />
                ) : null}
                <div className={cn('absolute inset-0 flex items-center justify-center', plan.fileUrl && 'hidden')} style={{ color: 'var(--sam-text-muted)' }}>
                  <Map className="w-10 h-10 opacity-30" />
                </div>
                {/* Version pill */}
                <span
                  className="absolute top-2 right-2 text-[10px] font-semibold px-1.5 py-0.5 rounded"
                  style={{ backgroundColor: 'rgba(34,40,58,0.7)', color: 'rgba(247,246,242,0.9)' }}
                >
                  v{plan.version}
                </span>
                {/* Active indicator */}
                <span
                  className="absolute top-2 left-2 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                  style={plan.isActive
                    ? { backgroundColor: '#EAF6F0', borderColor: '#BFE3D0', color: '#145A3C' }
                    : { backgroundColor: '#F1F2F4', borderColor: '#D5D8DE', color: '#3D4452' }
                  }
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: plan.isActive ? '#1F8A5B' : '#6B7280' }}
                  />
                  {plan.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              {/* Card content */}
              <div className="p-4 space-y-2" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[13px] font-semibold truncate" style={{ color: 'var(--sam-text-strong)' }}>
                      {plan.property?.name || 'Unknown Property'}
                    </h3>
                    {plan.floor && (
                      <p className="text-[11px] mt-0.5" style={{ color: 'var(--sam-text-muted)' }}>
                        Floor {plan.floor.floorNumber} — {plan.floor.name}
                      </p>
                    )}
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--sam-text-muted)' }}>
                      {formatDate(plan.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 ml-2 sam-btn-action">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label={`View floor plan for ${plan.property?.name ?? 'property'}`}
                      onClick={() => router.push(`/floor-plans/${plan.id}`)}
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={togglingId === plan.id}
                        aria-label={plan.isActive ? `Deactivate floor plan for ${plan.property?.name ?? 'property'}` : `Activate floor plan for ${plan.property?.name ?? 'property'}`}
                        onClick={() => handleToggle(plan)}
                      >
                        {togglingId === plan.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : plan.isActive ? (
                          <PowerOff className="w-3.5 h-3.5" style={{ color: '#B8860B' }} aria-hidden="true" />
                        ) : (
                          <Power className="w-3.5 h-3.5" style={{ color: '#1F8A5B' }} aria-hidden="true" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ─── Create Floor Plan Dialog ──────────────────────────────────────── */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Floor Plan</DialogTitle>
            <DialogDescription>Add a new floor plan to a property.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Property select */}
            <div className="space-y-2">
              <Label htmlFor="create-property">
                Property <span className="text-destructive">*</span>
              </Label>
              <Select
                value={createForm.propertyId}
                onValueChange={(val) =>
                  setCreateForm((f) => ({ ...f, propertyId: val, floorId: '' }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a property" />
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

            {/* Floor select */}
            <div className="space-y-2">
              <Label htmlFor="create-floor">Floor (optional)</Label>
              <Select
                value={createForm.floorId}
                onValueChange={(val) =>
                  setCreateForm((f) => ({ ...f, floorId: val }))
                }
                disabled={!createForm.propertyId}
              >
                <SelectTrigger className="w-full">
                  <SelectValue
                    placeholder={
                      !createForm.propertyId
                        ? 'Select property first'
                        : 'Select a floor'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {createDialogFloors.map((floor) => (
                    <SelectItem key={floor.id} value={floor.id}>
                      {floor.name} (F{floor.floorNumber})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* File URL */}
            <div className="space-y-2">
              <Label htmlFor="create-url">
                Image URL <span className="text-destructive">*</span>
              </Label>
              <Input
                id="create-url"
                type="url"
                placeholder="https://example.com/floor-plan.png"
                value={createForm.fileUrl}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, fileUrl: e.target.value }))
                }
              />
            </div>

            {/* Active checkbox */}
            <div className="flex items-center gap-2">
              <Checkbox
                id="create-active"
                checked={createForm.isActive}
                onCheckedChange={(checked) =>
                  setCreateForm((f) => ({ ...f, isActive: !!checked }))
                }
              />
              <Label htmlFor="create-active" className="text-sm">
                Active (default)
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={createLoading || !createForm.propertyId.trim() || !createForm.fileUrl.trim()}
            >
              {createLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
