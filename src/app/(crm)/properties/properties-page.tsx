'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Property } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Building2, Plus, Pencil, Trash2, LayoutGrid, MapPin, Loader2, Search, Download } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, EmptyState } from '@/components/sam';

export function PropertiesPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Admin';
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    code: '',
    address: '',
    description: '',
    hasFloors: true,
  });

  const fetchProperties = useCallback(async () => {
    try {
      const data = await apiFetch<Property[]>('/properties');
      setProperties(data);
    } catch {
      toast.error('Failed to load properties');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProperties();
  }, [fetchProperties]);

  const filtered = properties.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.code.toLowerCase().includes(search.toLowerCase()) ||
      m.address.toLowerCase().includes(search.toLowerCase())
  );

  function openCreate() {
    setForm({ name: '', code: '', address: '', description: '', hasFloors: true });
    setCreateOpen(true);
  }

  function openEdit(property: Property) {
    setSelectedProperty(property);
    setForm({
      name: property.name,
      code: property.code,
      address: property.address,
      description: property.description || '',
      hasFloors: property.hasFloors,
    });
    setEditOpen(true);
  }

  function openDelete(property: Property) {
    setSelectedProperty(property);
    setDeleteOpen(true);
  }

  async function handleCreate() {
    setFormLoading(true);
    try {
      await apiFetch('/properties', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      toast.success('Property created successfully');
      setCreateOpen(false);
      fetchProperties();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create property');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleEdit() {
    if (!selectedProperty) return;
    setFormLoading(true);
    try {
      await apiFetch(`/properties/${selectedProperty.id}`, {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      toast.success('Property updated successfully');
      setEditOpen(false);
      fetchProperties();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update property');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete() {
    if (!selectedProperty) return;
    setFormLoading(true);
    try {
      await apiFetch(`/properties/${selectedProperty.id}`, { method: 'DELETE' });
      toast.success('Property deleted successfully');
      setDeleteOpen(false);
      fetchProperties();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete property');
    } finally {
      setFormLoading(false);
    }
  }

  const handleExportProperties = async () => {
    try {
      const url = typeof window !== 'undefined'
        ? `${process.env.NEXT_PUBLIC_API_URL || ''}/properties/export?XTransformPort=3001`
        : '/properties/export';
      const token = typeof window !== 'undefined' ? localStorage.getItem('crm_token') : null;
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'properties.csv';
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success('Properties exported successfully');
    } catch {
      toast.error('Failed to export properties');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Properties"
        description="Shopping property property portfolio"
        actions={isAdmin ? (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportProperties}
              className="text-[12px] font-medium gap-1.5"
              style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </Button>
            <Button
              onClick={openCreate}
              className="text-[12px] font-medium gap-1.5"
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Property
            </Button>
          </div>
        ) : undefined}
      />

      {/* Search */}
      <div className="sam-panel p-3">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--sam-text-muted)' }} />
          <Input
            placeholder="Search properties..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Properties Grid */}
      {loading ? (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="sam-panel p-4">
              <Skeleton className="h-5 w-3/4 mb-2" />
              <Skeleton className="h-4 w-1/3 mb-3" />
              <Skeleton className="h-3 w-full mb-1.5" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="sam-panel">
          <EmptyState
            icon={Building2}
            title="No properties found"
            description={search ? 'Try a different search term.' : 'Get started by adding your first property.'}
          />
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((property) => (
            <div
              key={property.id}
              className="sam-panel p-4 transition-shadow duration-150 hover:shadow-[0_6px_18px_rgba(34,40,58,0.08)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <Link href={`/properties/${property.id}`}>
                    <h3 className="text-[14px] font-semibold leading-tight truncate" style={{ color: 'var(--sam-text-strong)' }}>
                      {property.name}
                    </h3>
                  </Link>
                  <span className="inline-block font-mono text-[11px] mt-0.5 px-1.5 py-0.5 rounded" style={{ backgroundColor: 'var(--sam-surface-muted)', color: 'var(--sam-text-muted)' }}>
                    {property.code}
                  </span>
                </div>
                {isAdmin && (
                  <div className="flex gap-1.5 shrink-0 sam-btn-action">
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit property ${property.name}`} onClick={() => openEdit(property)}>
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" aria-label={`Delete property ${property.name}`} onClick={() => openDelete(property)}>
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </div>
              <div className="mt-3 space-y-2">
                <p className="text-[12px] line-clamp-2" style={{ color: 'var(--sam-text-muted)' }}>{property.address}</p>
                <div className="flex items-center gap-4 text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>
                  <div className="flex items-center gap-1">
                    <LayoutGrid className="w-3 h-3" />
                    <span>{property._count?.floors || 0} floors</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    <span>{property._count?.units || 0} units</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Property</DialogTitle>
            <DialogDescription>Create a new shopping property property</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="create-name">Name *</Label>
              <Input id="create-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="City Center Property" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-code">Code *</Label>
              <Input id="create-code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="CCM" maxLength={20} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-address">Address *</Label>
              <Input id="create-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="123 Main Street" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-desc">Description</Label>
              <Textarea id="create-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional description" rows={3} />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="create-floors">Has Floors</Label>
              <Switch id="create-floors" checked={form.hasFloors} onCheckedChange={(v) => setForm({ ...form, hasFloors: v })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!form.name || !form.code || !form.address || formLoading}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create Property
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Property</DialogTitle>
            <DialogDescription>Update property properties</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Name *</Label>
              <Input id="edit-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-code">Code *</Label>
              <Input id="edit-code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} maxLength={20} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-address">Address *</Label>
              <Input id="edit-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-desc">Description</Label>
              <Textarea id="edit-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="edit-floors">Has Floors</Label>
              <Switch id="edit-floors" checked={form.hasFloors} onCheckedChange={(v) => setForm({ ...form, hasFloors: v })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleEdit} disabled={!form.name || !form.code || !form.address || formLoading}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Property</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedProperty?.name}</strong>? This action cannot be undone. The property must have no floors or units to be deleted.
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
