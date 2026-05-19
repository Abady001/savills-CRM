'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Mall } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Building2, Plus, Pencil, Trash2, LayoutGrid, MapPin, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';

export function MallsPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Admin';
  const [malls, setMalls] = useState<Mall[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedMall, setSelectedMall] = useState<Mall | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    code: '',
    address: '',
    description: '',
    hasFloors: true,
  });

  const fetchMalls = useCallback(async () => {
    try {
      const data = await apiFetch<Mall[]>('/api/malls');
      setMalls(data);
    } catch {
      toast.error('Failed to load malls');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMalls();
  }, [fetchMalls]);

  const filtered = malls.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.code.toLowerCase().includes(search.toLowerCase()) ||
      m.address.toLowerCase().includes(search.toLowerCase())
  );

  function openCreate() {
    setForm({ name: '', code: '', address: '', description: '', hasFloors: true });
    setCreateOpen(true);
  }

  function openEdit(mall: Mall) {
    setSelectedMall(mall);
    setForm({
      name: mall.name,
      code: mall.code,
      address: mall.address,
      description: mall.description || '',
      hasFloors: mall.hasFloors,
    });
    setEditOpen(true);
  }

  function openDelete(mall: Mall) {
    setSelectedMall(mall);
    setDeleteOpen(true);
  }

  async function handleCreate() {
    setFormLoading(true);
    try {
      await apiFetch('/api/malls', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      toast.success('Mall created successfully');
      setCreateOpen(false);
      fetchMalls();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create mall');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleEdit() {
    if (!selectedMall) return;
    setFormLoading(true);
    try {
      await apiFetch(`/api/malls/${selectedMall.id}`, {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      toast.success('Mall updated successfully');
      setEditOpen(false);
      fetchMalls();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update mall');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete() {
    if (!selectedMall) return;
    setFormLoading(true);
    try {
      await apiFetch(`/api/malls/${selectedMall.id}`, { method: 'DELETE' });
      toast.success('Mall deleted successfully');
      setDeleteOpen(false);
      fetchMalls();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete mall');
    } finally {
      setFormLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Malls</h2>
          <p className="text-muted-foreground">Manage your shopping mall properties</p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" />
            Add Mall
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search malls..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Malls Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Building2 className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
            <h3 className="font-semibold text-lg mb-1">No malls found</h3>
            <p className="text-muted-foreground text-sm">
              {search ? 'Try a different search term' : 'Get started by adding your first mall'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((mall) => (
            <Card key={mall.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <Link href={`/malls/${mall.id}`} className="hover:underline">
                      <CardTitle className="text-lg">{mall.name}</CardTitle>
                    </Link>
                    <Badge variant="outline" className="font-mono text-xs">{mall.code}</Badge>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(mall)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => openDelete(mall)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground line-clamp-2">{mall.address}</p>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>{mall._count?.floors || 0} floors</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{mall._count?.units || 0} units</span>
                  </div>
                </div>
                <Badge variant="secondary" className="text-xs">
                  {mall.hasFloors ? 'Has Floors' : 'No Floors'}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Mall</DialogTitle>
            <DialogDescription>Create a new shopping mall property</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="create-name">Name *</Label>
              <Input id="create-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="City Center Mall" />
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
              Create Mall
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Mall</DialogTitle>
            <DialogDescription>Update mall properties</DialogDescription>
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
            <AlertDialogTitle>Delete Mall</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedMall?.name}</strong>? This action cannot be undone. The mall must have no floors or units to be deleted.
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
