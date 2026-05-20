'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { FloorPlan, Mall, Floor } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

// ─── Component ────────────────────────────────────────────────────────────────

export function FloorPlansPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const isAdmin = user?.role === 'Admin';

  // Filters
  const [mallId, setMallId] = useState<string>('');
  const [floorId, setFloorId] = useState<string>('');

  // Data
  const [malls, setMalls] = useState<Mall[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [plans, setPlans] = useState<FloorPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [mallsLoading, setMallsLoading] = useState(true);

  // Create dialog
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    mallId: '',
    floorId: '',
    fileUrl: '',
    isActive: true,
  });
  const [createLoading, setCreateLoading] = useState(false);

  // Toggle loading
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // ─── Fetch Malls ──────────────────────────────────────────────────────────

  const fetchMalls = useCallback(async () => {
    setMallsLoading(true);
    try {
      const data = await apiFetch<Mall[]>('/malls');
      setMalls(data);
    } catch {
      setMalls([]);
    } finally {
      setMallsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMalls();
  }, [fetchMalls]);

  // ─── Fetch Floors when mall changes ──────────────────────────────────────

  useEffect(() => {
    if (mallId) {
      apiFetch<Floor[]>(`/malls/${mallId}/floors`)
        .then(setFloors)
        .catch(() => setFloors([]));
    } else {
      setFloors([]);
    }
    setFloorId('');
  }, [mallId]);

  // ─── Fetch Floor Plans ───────────────────────────────────────────────────

  const fetchPlans = useCallback(async () => {
    if (!mallId || mallId === '__all__') {
      setPlans([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      let url = '/floor-plans';
      const params: string[] = [];
      if (mallId) params.push(`mallId=${mallId}`);
      if (floorId && floorId !== '__all__') params.push(`floorId=${floorId}`);
      if (params.length > 0) url += `?${params.join('&')}`;
      const data = await apiFetch<FloorPlan[]>(url);
      setPlans(data);
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [mallId, floorId]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  // ─── Create Floor Plan ──────────────────────────────────────────────────

  function openCreateDialog() {
    setCreateForm({ mallId: '', floorId: '', fileUrl: '', isActive: true });
    setCreateDialogOpen(true);
  }

  async function handleCreate() {
    if (!createForm.mallId.trim() || !createForm.fileUrl.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }
    setCreateLoading(true);
    try {
      await apiFetch('/floor-plans', {
        method: 'POST',
        body: JSON.stringify({
          mallId: createForm.mallId,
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
    if (createDialogOpen && createForm.mallId) {
      apiFetch<Floor[]>(`/malls/${createForm.mallId}/floors`)
        .then(setCreateDialogFloors)
        .catch(() => setCreateDialogFloors([]));
    } else {
      setCreateDialogFloors([]);
    }
  }, [createDialogOpen, createForm.mallId]);

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Floor Plans</h2>
          <p className="text-muted-foreground">Manage mall floor plans and unit mappings</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchPlans} disabled={loading}>
            <RefreshCw className={cn('w-4 h-4 mr-1', loading && 'animate-spin')} />
            Refresh
          </Button>
          {isAdmin && (
            <Button size="sm" onClick={openCreateDialog}>
              <Plus className="w-4 h-4 mr-1" />
              Create Floor Plan
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs font-medium">Mall</Label>
              <Select value={mallId} onValueChange={setMallId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={mallsLoading ? 'Loading...' : 'All Malls'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Malls</SelectItem>
                  {malls.map((mall) => (
                    <SelectItem key={mall.id} value={mall.id}>
                      {mall.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs font-medium">Floor</Label>
              <Select value={floorId} onValueChange={setFloorId} disabled={!mallId || mallId === '__all__'}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={!mallId || mallId === '__all__' ? 'Select mall first' : 'All Floors'} />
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
        </CardContent>
      </Card>

      {/* Grid of Floor Plan Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <Skeleton className="h-40 w-full rounded-t-lg" />
              <CardContent className="p-4 space-y-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : plans.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Map className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
            <h3 className="font-semibold text-lg mb-1">No floor plans found</h3>
            <p className="text-sm text-muted-foreground">
              {!mallId || mallId === '__all__'
                ? 'Select a mall from the filter above to view its floor plans.'
                : 'Try adjusting your filters or create a new floor plan.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {plans.map((plan) => (
            <Card
              key={plan.id}
              className="group overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => router.push(`/floor-plans/${plan.id}`)}
            >
              {/* Thumbnail */}
              <div className="relative h-40 bg-muted overflow-hidden">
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
                <div className={cn('absolute inset-0 flex items-center justify-center text-muted-foreground', plan.fileUrl && 'hidden')}>
                  <Map className="w-10 h-10" />
                </div>
                {/* Version badge */}
                <Badge variant="secondary" className="absolute top-2 right-2 text-xs">
                  v{plan.version}
                </Badge>
                {/* Active badge */}
                <Badge
                  variant="outline"
                  className={cn(
                    'absolute top-2 left-2 text-xs',
                    plan.isActive
                      ? 'bg-emerald-500/20 text-emerald-700 border-emerald-500'
                      : 'bg-gray-500/20 text-gray-700 border-gray-500'
                  )}
                >
                  {plan.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              {/* Card content */}
              <CardContent className="p-4 space-y-2" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm truncate">
                      {plan.mall?.name || 'Unknown Mall'}
                    </h3>
                    {plan.floor && (
                      <p className="text-xs text-muted-foreground">
                        Floor {plan.floor.floorNumber} — {plan.floor.name}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatDate(plan.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => router.push(`/floor-plans/${plan.id}`)}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled={togglingId === plan.id}
                        onClick={() => handleToggle(plan)}
                        title={plan.isActive ? 'Deactivate' : 'Activate'}
                      >
                        {togglingId === plan.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : plan.isActive ? (
                          <PowerOff className="w-3.5 h-3.5 text-amber-600" />
                        ) : (
                          <Power className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ─── Create Floor Plan Dialog ──────────────────────────────────────── */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Floor Plan</DialogTitle>
            <DialogDescription>Add a new floor plan to a mall.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Mall select */}
            <div className="space-y-2">
              <Label htmlFor="create-mall">
                Mall <span className="text-destructive">*</span>
              </Label>
              <Select
                value={createForm.mallId}
                onValueChange={(val) =>
                  setCreateForm((f) => ({ ...f, mallId: val, floorId: '' }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a mall" />
                </SelectTrigger>
                <SelectContent>
                  {malls.map((mall) => (
                    <SelectItem key={mall.id} value={mall.id}>
                      {mall.name}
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
                disabled={!createForm.mallId}
              >
                <SelectTrigger className="w-full">
                  <SelectValue
                    placeholder={
                      !createForm.mallId
                        ? 'Select mall first'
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
              disabled={createLoading || !createForm.mallId.trim() || !createForm.fileUrl.trim()}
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
