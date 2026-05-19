'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Mall, Floor } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ArrowLeft, Building2, MapPin, Pencil, Trash2, Plus,
  LayoutGrid, Loader2, Layers, MapPinIcon, Eye,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

export function MallDetailPage() {
  const params = useParams();
  const router = useRouter();
  const mallId = params.id as string;
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Admin';

  const [mall, setMall] = useState<Mall | null>(null);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);

  const [createFloorOpen, setCreateFloorOpen] = useState(false);
  const [editFloorOpen, setEditFloorOpen] = useState(false);
  const [deleteFloorOpen, setDeleteFloorOpen] = useState(false);
  const [selectedFloor, setSelectedFloor] = useState<Floor | null>(null);

  const [floorForm, setFloorForm] = useState({ name: '', floorNumber: 0 });

  const fetchMall = useCallback(async () => {
    try {
      const data = await apiFetch<Mall & { floors: Floor[]; units: unknown[] }>(`/malls/${mallId}`);
      setMall(data);
      setFloors(data.floors || []);
    } catch {
      toast.error('Failed to load mall');
      router.push('/malls');
    } finally {
      setLoading(false);
    }
  }, [mallId, router]);

  useEffect(() => {
    fetchMall();
  }, [fetchMall]);

  function openCreateFloor() {
    setFloorForm({ name: '', floorNumber: floors.length > 0 ? Math.max(...floors.map((f) => f.floorNumber)) + 1 : 0 });
    setCreateFloorOpen(true);
  }

  function openEditFloor(floor: Floor) {
    setSelectedFloor(floor);
    setFloorForm({ name: floor.name, floorNumber: floor.floorNumber });
    setEditFloorOpen(true);
  }

  function openDeleteFloor(floor: Floor) {
    setSelectedFloor(floor);
    setDeleteFloorOpen(true);
  }

  async function handleCreateFloor() {
    setFormLoading(true);
    try {
      const data = await apiFetch<Floor>('/floors', {
        method: 'POST',
        body: JSON.stringify({ mallId, ...floorForm }),
      });
      toast.success('Floor created');
      setCreateFloorOpen(false);
      setFloors((prev) => [...prev, data].sort((a, b) => a.floorNumber - b.floorNumber));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create floor');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleEditFloor() {
    if (!selectedFloor) return;
    setFormLoading(true);
    try {
      const data = await apiFetch<Floor>(`/floors/${selectedFloor.id}`, {
        method: 'PATCH',
        body: JSON.stringify(floorForm),
      });
      toast.success('Floor updated');
      setEditFloorOpen(false);
      setFloors((prev) => prev.map((f) => (f.id === data.id ? data : f)).sort((a, b) => a.floorNumber - b.floorNumber));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update floor');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDeleteFloor() {
    if (!selectedFloor) return;
    setFormLoading(true);
    try {
      await apiFetch(`/floors/${selectedFloor.id}`, { method: 'DELETE' });
      toast.success('Floor deleted');
      setDeleteFloorOpen(false);
      setFloors((prev) => prev.filter((f) => f.id !== selectedFloor.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete floor');
    } finally {
      setFormLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!mall) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/malls">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <h2 className="text-2xl font-bold tracking-tight">{mall.name}</h2>
          <p className="text-muted-foreground">{mall.address}</p>
        </div>
        <Badge variant="outline" className="font-mono">{mall.code}</Badge>
        <Button variant="outline" size="sm" asChild>
          <Link href="/units" onClick={() => { sessionStorage.setItem('crm_mall_filter', mallId); }}>
            <Eye className="w-4 h-4 mr-1" />
            View Units
          </Link>
        </Button>
      </div>

      <Tabs defaultValue="info" className="space-y-4">
        <TabsList>
          <TabsTrigger value="info">Details</TabsTrigger>
          <TabsTrigger value="floors">
            Floors ({mall.floors?.length || 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="info">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Mall Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Name</p>
                  <p className="text-sm">{mall.name}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Code</p>
                  <p className="text-sm font-mono">{mall.code}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-sm font-medium text-muted-foreground">Address</p>
                  <p className="text-sm">{mall.address}</p>
                </div>
                {mall.description && (
                  <div className="sm:col-span-2">
                    <p className="text-sm font-medium text-muted-foreground">Description</p>
                    <p className="text-sm">{mall.description}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Has Floors</p>
                  <Badge variant={mall.hasFloors ? 'default' : 'secondary'} className="text-xs">
                    {mall.hasFloors ? 'Yes' : 'No'}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Units</p>
                  <p className="text-sm">{mall._count?.units || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="floors">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-lg">Floors</CardTitle>
                <CardDescription>
                  {mall.hasFloors
                    ? 'Manage floors for this mall'
                    : 'Floors are disabled for this mall'}
                </CardDescription>
              </div>
              {isAdmin && mall.hasFloors && (
                <Button size="sm" onClick={openCreateFloor}>
                  <Plus className="w-4 h-4 mr-1" />
                  Add Floor
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {!mall.hasFloors ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  This mall does not have floor management enabled.
                </p>
              ) : floors.length === 0 ? (
                <div className="text-center py-8">
                  <Layers className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
                  <h3 className="font-semibold mb-1">No floors</h3>
                  <p className="text-sm text-muted-foreground">Add the first floor to this mall</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {floors.map((floor) => (
                    <div
                      key={floor.id}
                      className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center">
                          <LayoutGrid className="w-4 h-4 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{floor.name}</p>
                          <p className="text-xs text-muted-foreground">
                            Floor {floor.floorNumber} &bull; {floor._count?.units || 0} units
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {(floor._count?.units || 0) > 0 && (
                          <Button variant="ghost" size="sm" className="h-7 text-xs" asChild>
                            <Link href="/units" onClick={() => { sessionStorage.setItem('crm_mall_filter', mallId); sessionStorage.setItem('crm_floor_filter', floor.id); }}>
                              <Eye className="w-3 h-3 mr-1" />
                              Units
                            </Link>
                          </Button>
                        )}
                      {isAdmin && (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditFloor(floor)}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => openDeleteFloor(floor)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Floor Create Dialog */}
      <Dialog open={createFloorOpen} onOpenChange={setCreateFloorOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Floor</DialogTitle>
            <DialogDescription>Add a new floor to {mall.name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Floor Name *</Label>
              <Input value={floorForm.name} onChange={(e) => setFloorForm({ ...floorForm, name: e.target.value })} placeholder="Ground Floor" />
            </div>
            <div className="space-y-2">
              <Label>Floor Number *</Label>
              <Input
                type="number"
                value={floorForm.floorNumber}
                onChange={(e) => setFloorForm({ ...floorForm, floorNumber: parseInt(e.target.value) || 0 })}
                placeholder="0"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateFloorOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateFloor} disabled={!floorForm.name || formLoading}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Add Floor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floor Edit Dialog */}
      <Dialog open={editFloorOpen} onOpenChange={setEditFloorOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Floor</DialogTitle>
            <DialogDescription>Update floor details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Floor Name *</Label>
              <Input value={floorForm.name} onChange={(e) => setFloorForm({ ...floorForm, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Floor Number *</Label>
              <Input
                type="number"
                value={floorForm.floorNumber}
                onChange={(e) => setFloorForm({ ...floorForm, floorNumber: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditFloorOpen(false)}>Cancel</Button>
            <Button onClick={handleEditFloor} disabled={!floorForm.name || formLoading}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floor Delete Dialog */}
      <AlertDialog open={deleteFloorOpen} onOpenChange={setDeleteFloorOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Floor</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedFloor?.name}</strong> (Floor {selectedFloor?.floorNumber})? It must have no units to be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteFloor} disabled={formLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
