'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Property, Floor } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ArrowLeft, Pencil, Trash2, Plus,
  LayoutGrid, Loader2, Layers, Eye,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { EmptyState } from '@/components/sam';

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--sam-text-muted)' }}>
      {children}
    </p>
  );
}

function FieldValue({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[13px]" style={{ color: 'var(--sam-text-body)' }}>
      {children}
    </div>
  );
}

export function PropertyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const propertyId = params.id as string;
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Admin';

  const [property, setProperty] = useState<Property | null>(null);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);

  const [createFloorOpen, setCreateFloorOpen] = useState(false);
  const [editFloorOpen, setEditFloorOpen] = useState(false);
  const [deleteFloorOpen, setDeleteFloorOpen] = useState(false);
  const [selectedFloor, setSelectedFloor] = useState<Floor | null>(null);

  const [floorForm, setFloorForm] = useState({ name: '', floorNumber: 0 });

  const fetchProperty = useCallback(async () => {
    try {
      const data = await apiFetch<Property & { floors: Floor[]; units: unknown[] }>(`/properties/${propertyId}`);
      setProperty(data);
      setFloors(data.floors || []);
    } catch {
      toast.error('Failed to load property');
      router.push('/properties');
    } finally {
      setLoading(false);
    }
  }, [propertyId, router]);

  useEffect(() => { fetchProperty(); }, [fetchProperty]);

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
      const data = await apiFetch<Floor>('/floors', { method: 'POST', body: JSON.stringify({ propertyId, ...floorForm }) });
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
      const data = await apiFetch<Floor>(`/floors/${selectedFloor.id}`, { method: 'PATCH', body: JSON.stringify(floorForm) });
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
      <div className="space-y-5">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full rounded-[12px]" />
      </div>
    );
  }

  if (!property) return null;

  return (
    <div className="space-y-5">
      {/* Back nav */}
      <Link
        href="/properties"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium"
        style={{ color: 'var(--sam-text-muted)' }}
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Properties
      </Link>

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1
              className="text-[22px] font-semibold tracking-tight"
              style={{ color: 'var(--sam-text-strong)', letterSpacing: '-0.01em' }}
            >
              {property.name}
            </h1>
            <span
              className="font-mono text-[11px] px-2 py-0.5 rounded"
              style={{ backgroundColor: 'var(--sam-surface-muted)', color: 'var(--sam-text-muted)', border: '1px solid var(--sam-border)' }}
            >
              {property.code}
            </span>
          </div>
          <p className="text-[13px] mt-1" style={{ color: 'var(--sam-text-muted)' }}>{property.address}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="text-[12px] gap-1.5 self-start"
          style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
          asChild
        >
          <Link href="/units" onClick={() => { sessionStorage.setItem('crm_property_filter', propertyId); }}>
            <Eye className="w-3.5 h-3.5" />
            View Units
          </Link>
        </Button>
      </div>

      <Tabs defaultValue="info" className="space-y-4">
        <TabsList>
          <TabsTrigger value="info">Details</TabsTrigger>
          <TabsTrigger value="floors">Floors ({floors.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="info">
          <div className="sam-panel overflow-hidden">
            <div
              className="px-5 py-3.5 border-b"
              style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
            >
              <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Property Information</h2>
            </div>
            <div className="px-5 py-4">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <FieldLabel>Name</FieldLabel>
                  <FieldValue>{property.name}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Code</FieldLabel>
                  <p className="text-[13px] font-mono" style={{ color: 'var(--sam-text-body)' }}>{property.code}</p>
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel>Address</FieldLabel>
                  <FieldValue>{property.address}</FieldValue>
                </div>
                {property.description && (
                  <div className="sm:col-span-2">
                    <FieldLabel>Description</FieldLabel>
                    <FieldValue>{property.description}</FieldValue>
                  </div>
                )}
                <div>
                  <FieldLabel>Floor Management</FieldLabel>
                  <span
                    className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full border mt-1"
                    style={property.hasFloors
                      ? { backgroundColor: '#EAF6F0', borderColor: '#BFE3D0', color: '#145A3C' }
                      : { backgroundColor: '#F1F2F4', borderColor: '#D5D8DE', color: '#3D4452' }
                    }
                  >
                    {property.hasFloors ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <div>
                  <FieldLabel>Total Units</FieldLabel>
                  <p className="text-[13px] tabular-nums" style={{ color: 'var(--sam-text-body)' }}>
                    {property._count?.units || 0}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="floors">
          <div className="sam-panel overflow-hidden">
            <div
              className="flex items-center justify-between px-5 py-3.5 border-b"
              style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
            >
              <div>
                <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Floors</h2>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--sam-text-muted)' }}>
                  {property.hasFloors ? `${floors.length} floor${floors.length !== 1 ? 's' : ''} configured` : 'Floor management disabled'}
                </p>
              </div>
              {isAdmin && property.hasFloors && (
                <Button
                  size="sm"
                  className="text-[11px] gap-1"
                  style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
                  onClick={openCreateFloor}
                >
                  <Plus className="w-3 h-3" />
                  Add Floor
                </Button>
              )}
            </div>

            {!property.hasFloors ? (
              <div className="px-5 py-5">
                <p className="text-[13px]" style={{ color: 'var(--sam-text-muted)' }}>
                  This property does not have floor management enabled.
                </p>
              </div>
            ) : floors.length === 0 ? (
              <EmptyState
                icon={Layers}
                title="No floors yet"
                description="Add the first floor to organize units in this property."
                action={isAdmin ? (
                  <Button size="sm" className="text-[12px] gap-1.5" style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }} onClick={openCreateFloor}>
                    <Plus className="w-3.5 h-3.5" />
                    Add Floor
                  </Button>
                ) : undefined}
              />
            ) : (
              <div className="p-4 space-y-2">
                {floors.map((floor) => (
                  <div
                    key={floor.id}
                    className="flex items-center justify-between px-4 py-3 rounded-[10px] border"
                    style={{ backgroundColor: 'var(--sam-surface)', borderColor: 'var(--sam-border)' }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-[8px] flex items-center justify-center"
                        style={{ backgroundColor: 'var(--sam-surface-muted)', border: '1px solid var(--sam-border)' }}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" style={{ color: 'var(--sam-text-muted)' }} />
                      </div>
                      <div>
                        <p className="text-[13px] font-medium" style={{ color: 'var(--sam-text-strong)' }}>{floor.name}</p>
                        <p className="text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>
                          Floor {floor.floorNumber} · {floor._count?.units || 0} unit(s)
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(floor._count?.units || 0) > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[11px] gap-1"
                          style={{ color: 'var(--sam-text-muted)' }}
                          asChild
                        >
                          <Link href="/units" onClick={() => { sessionStorage.setItem('crm_property_filter', propertyId); sessionStorage.setItem('crm_floor_filter', floor.id); }}>
                            <Eye className="w-3 h-3" />
                            Units
                          </Link>
                        </Button>
                      )}
                      {isAdmin && (
                        <>
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit floor ${floor.name}`} onClick={() => openEditFloor(floor)}>
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" aria-label={`Delete floor ${floor.name}`} onClick={() => openDeleteFloor(floor)}>
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <Dialog open={createFloorOpen} onOpenChange={setCreateFloorOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Floor</DialogTitle>
            <DialogDescription>Add a new floor to {property.name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Floor Name *</Label>
              <Input value={floorForm.name} onChange={(e) => setFloorForm({ ...floorForm, name: e.target.value })} placeholder="Ground Floor" />
            </div>
            <div className="space-y-2">
              <Label>Floor Number *</Label>
              <Input type="number" value={floorForm.floorNumber} onChange={(e) => setFloorForm({ ...floorForm, floorNumber: parseInt(e.target.value) || 0 })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateFloorOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateFloor} disabled={!floorForm.name || formLoading} style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Add Floor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
              <Input type="number" value={floorForm.floorNumber} onChange={(e) => setFloorForm({ ...floorForm, floorNumber: parseInt(e.target.value) || 0 })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditFloorOpen(false)}>Cancel</Button>
            <Button onClick={handleEditFloor} disabled={!floorForm.name || formLoading} style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteFloorOpen} onOpenChange={setDeleteFloorOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Floor</AlertDialogTitle>
            <AlertDialogDescription>
              Delete <strong>{selectedFloor?.name}</strong> (Floor {selectedFloor?.floorNumber})? It must have no units to be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back</AlertDialogCancel>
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
