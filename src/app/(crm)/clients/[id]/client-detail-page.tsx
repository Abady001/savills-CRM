'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Client, ClientType } from '@/types';
import { CLIENT_TYPES, CLIENT_TYPE_COLORS } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ArrowLeft, Briefcase, Phone, Mail, MapPin,
  Pencil, Trash2, Loader2, FileText, Users, ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';

const CLIENT_TYPE_LABELS: Record<string, string> = {
  individual: 'Individual',
  company: 'Company',
};

const defaultForm = {
  name: '',
  phone: '',
  email: '',
  clientType: 'individual' as ClientType,
  nationalId: '',
  commercialRegister: '',
  address: '',
};

export function ClientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const clientId = params.id as string;
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Admin';
  const canManage = isAdmin || user?.role === 'Sales' || user?.role === 'Sales Manager';

  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);

  // Edit dialog state
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({ ...defaultForm });

  // Delete dialog state
  const [deleteOpen, setDeleteOpen] = useState(false);

  const fetchClient = useCallback(async () => {
    try {
      const data = await apiFetch<Client>(`/clients/${clientId}`);
      setClient(data);
    } catch {
      toast.error('Failed to load client');
      router.push('/clients');
    } finally {
      setLoading(false);
    }
  }, [clientId, router]);

  useEffect(() => {
    fetchClient();
  }, [fetchClient]);

  function openEdit() {
    if (!client) return;
    setForm({
      name: client.name,
      phone: client.phone,
      email: client.email || '',
      clientType: client.clientType,
      nationalId: client.nationalId || '',
      commercialRegister: client.commercialRegister || '',
      address: client.address || '',
    });
    setEditOpen(true);
  }

  async function handleEdit() {
    if (!client) return;
    setFormLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        phone: form.phone,
        clientType: form.clientType,
      };
      if (form.email) payload.email = form.email;
      if (form.nationalId) payload.nationalId = form.nationalId;
      if (form.commercialRegister) payload.commercialRegister = form.commercialRegister;
      if (form.address) payload.address = form.address;
      const data = await apiFetch<Client>(`/clients/${client.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      toast.success('Client updated');
      setEditOpen(false);
      setClient(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update client');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete() {
    if (!client) return;
    setFormLoading(true);
    try {
      await apiFetch(`/clients/${client.id}`, { method: 'DELETE' });
      toast.success('Client deleted');
      setDeleteOpen(false);
      router.push('/clients');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete client');
    } finally {
      setFormLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!client) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/clients">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight">{client.name}</h2>
            <Badge variant="outline" className={`text-xs ${CLIENT_TYPE_COLORS[client.clientType] || ''}`}>
              {CLIENT_TYPE_LABELS[client.clientType] || client.clientType}
            </Badge>
          </div>
          <p className="text-muted-foreground flex items-center gap-1.5 mt-0.5">
            <Phone className="w-3.5 h-3.5" />
            {client.phone}
            {client.email && (
              <>
                <span className="mx-1">&bull;</span>
                <Mail className="w-3.5 h-3.5" />
                {client.email}
              </>
            )}
          </p>
        </div>
        {canManage && (
          <Button variant="outline" size="sm" onClick={openEdit}>
            <Pencil className="w-4 h-4 mr-1" />
            Edit
          </Button>
        )}
        {isAdmin && (
          <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="w-4 h-4 mr-1" />
            Delete
          </Button>
        )}
      </div>

      {/* Source Lead Banner */}
      {client.lead && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-sky-100 dark:bg-sky-900/30 flex items-center justify-center">
                  <Users className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                </div>
                <div>
                  <p className="text-sm font-medium">Source Lead</p>
                  <p className="text-xs text-muted-foreground">
                    This client was converted from a lead
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/leads/${client.lead.id}`}>
                  <ExternalLink className="w-3.5 h-3.5 mr-1" />
                  View Lead
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <Tabs defaultValue="details" className="space-y-4">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="contracts">
            Contracts ({client._count?.contracts || 0})
          </TabsTrigger>
        </TabsList>

        {/* Details Tab */}
        <TabsContent value="details">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Client Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Name</p>
                  <p className="text-sm">{client.name}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Phone</p>
                  <p className="text-sm">{client.phone}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Email</p>
                  <p className="text-sm">{client.email || '-'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Client Type</p>
                  <Badge variant="outline" className={`text-xs ${CLIENT_TYPE_COLORS[client.clientType]}`}>
                    {CLIENT_TYPE_LABELS[client.clientType] || client.clientType}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">National ID</p>
                  <p className="text-sm">{client.nationalId || '-'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Commercial Register</p>
                  <p className="text-sm">{client.commercialRegister || '-'}</p>
                </div>
                {client.address && (
                  <div className="sm:col-span-2">
                    <p className="text-sm font-medium text-muted-foreground">Address</p>
                    <p className="text-sm">{client.address}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Created</p>
                  <p className="text-sm">{new Date(client.createdAt).toLocaleDateString()}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Updated</p>
                  <p className="text-sm">{new Date(client.updatedAt).toLocaleDateString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Contracts Tab */}
        <TabsContent value="contracts">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="text-lg">Contracts</CardTitle>
                <CardDescription>Contracts associated with this client</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {(client._count?.contracts || 0) === 0 ? (
                <div className="text-center py-8">
                  <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
                  <h3 className="font-semibold mb-1">No contracts yet</h3>
                  <p className="text-sm text-muted-foreground">
                    Contracts created for this client will appear here
                  </p>
                </div>
              ) : (
                <div className="flex items-center justify-center py-8">
                  <p className="text-sm text-muted-foreground">
                    This client has {client._count?.contracts || 0} contract(s).
                    Manage them from the Contracts section.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Client</DialogTitle>
            <DialogDescription>Update client details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Client name" />
              </div>
              <div className="space-y-2">
                <Label>Phone *</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+1 234 567 890" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="client@example.com" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Client Type *</Label>
                <Select value={form.clientType} onValueChange={(v) => setForm({ ...form, clientType: v as ClientType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CLIENT_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{CLIENT_TYPE_LABELS[t] || t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>National ID</Label>
                <Input value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} placeholder="National ID number" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Commercial Register</Label>
              <Input value={form.commercialRegister} onChange={(e) => setForm({ ...form, commercialRegister: e.target.value })} placeholder="Commercial registration number" />
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Textarea
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Client address..."
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleEdit} disabled={!form.name || !form.phone || formLoading}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete AlertDialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Client</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{client.name}</strong>? This action cannot be undone and may affect related contracts.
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
