'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Client, ClientType } from '@/types';
import { CLIENT_TYPES } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ArrowLeft, Briefcase, Phone, Mail,
  Pencil, Trash2, Loader2, FileText, Users, ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { StatusBadge, EmptyState } from '@/components/sam';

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

  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({ ...defaultForm });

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
      const payload: Record<string, unknown> = { name: form.name, phone: form.phone, clientType: form.clientType };
      if (form.email) payload.email = form.email;
      if (form.nationalId) payload.nationalId = form.nationalId;
      if (form.commercialRegister) payload.commercialRegister = form.commercialRegister;
      if (form.address) payload.address = form.address;
      const data = await apiFetch<Client>(`/clients/${client.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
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
      <div className="space-y-5">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-48 w-full rounded-[12px]" />
      </div>
    );
  }

  if (!client) return null;

  return (
    <div className="space-y-5">
      {/* Back nav */}
      <Link
        href="/clients"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium"
        style={{ color: 'var(--sam-text-muted)' }}
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Clients
      </Link>

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1
              className="text-[22px] font-semibold tracking-tight"
              style={{ color: 'var(--sam-text-strong)', letterSpacing: '-0.01em' }}
            >
              {client.name}
            </h1>
            <StatusBadge status={client.clientType} variant="client-type" />
          </div>
          <div className="flex items-center gap-3 mt-1.5 flex-wrap text-[12px]" style={{ color: 'var(--sam-text-muted)' }}>
            <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{client.phone}</span>
            {client.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{client.email}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          {canManage && (
            <Button
              variant="outline"
              size="sm"
              className="text-[12px] gap-1.5"
              style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-body)' }}
              onClick={openEdit}
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </Button>
          )}
          {isAdmin && (
            <Button variant="destructive" size="sm" className="text-[12px] gap-1.5" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Source lead banner */}
      {client.lead && (
        <div
          className="flex items-center justify-between px-4 py-3 rounded-[10px] border"
          style={{ backgroundColor: 'var(--sam-surface)', borderColor: 'var(--sam-border)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-[8px] flex items-center justify-center"
              style={{ backgroundColor: 'var(--sam-surface-muted)', border: '1px solid var(--sam-border)' }}
            >
              <Users className="w-4 h-4" style={{ color: 'var(--sam-text-muted)' }} />
            </div>
            <div>
              <p className="text-[13px] font-medium" style={{ color: 'var(--sam-text-strong)' }}>Source Lead</p>
              <p className="text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>This client was converted from a lead</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="text-[12px] gap-1.5"
            style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
            asChild
          >
            <Link href={`/leads/${client.lead.id}`}>
              <ExternalLink className="w-3.5 h-3.5" />
              View Lead
            </Link>
          </Button>
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="details" className="space-y-4">
        <TabsList
          className="border-b rounded-none bg-transparent p-0 h-auto gap-0 w-full justify-start"
          style={{ borderColor: 'var(--sam-divider)' }}
        >
          {['details', 'contracts'].map((tab) => (
            <div key={tab} className="relative pb-px">
              <TabsTrigger
                value={tab}
                className="rounded-none border-none bg-transparent px-4 py-2.5 text-[12px] font-semibold data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                style={{ color: 'var(--sam-text-muted)' }}
              >
                {tab === 'contracts' ? `Contracts (${client._count?.contracts || 0})` : 'Details'}
              </TabsTrigger>
            </div>
          ))}
        </TabsList>

        <TabsContent value="details">
          <div className="sam-panel overflow-hidden">
            <div
              className="px-5 py-3.5 border-b"
              style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
            >
              <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Client Information</h2>
            </div>
            <div className="px-5 py-4">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <FieldLabel>Name</FieldLabel>
                  <FieldValue>{client.name}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Phone</FieldLabel>
                  <FieldValue>{client.phone}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Email</FieldLabel>
                  <FieldValue>{client.email || <span style={{ color: 'var(--sam-text-muted)' }}>—</span>}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Client Type</FieldLabel>
                  <div className="mt-1">
                    <StatusBadge status={client.clientType} variant="client-type" />
                  </div>
                </div>
                <div>
                  <FieldLabel>National ID</FieldLabel>
                  <FieldValue>{client.nationalId || <span style={{ color: 'var(--sam-text-muted)' }}>—</span>}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Commercial Register</FieldLabel>
                  <FieldValue>{client.commercialRegister || <span style={{ color: 'var(--sam-text-muted)' }}>—</span>}</FieldValue>
                </div>
                {client.address && (
                  <div className="sm:col-span-2">
                    <FieldLabel>Address</FieldLabel>
                    <FieldValue>{client.address}</FieldValue>
                  </div>
                )}
                <div>
                  <FieldLabel>Created</FieldLabel>
                  <FieldValue>{new Date(client.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Last Updated</FieldLabel>
                  <FieldValue>{new Date(client.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</FieldValue>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="contracts">
          <div className="sam-panel overflow-hidden">
            <div
              className="px-5 py-3.5 border-b"
              style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
            >
              <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Contracts</h2>
            </div>
            {(client._count?.contracts || 0) === 0 ? (
              <EmptyState
                icon={FileText}
                title="No contracts yet"
                description="Contracts created for this client will appear here."
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-[12px] gap-1.5"
                    style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
                    asChild
                  >
                    <Link href="/contracts">View Contracts</Link>
                  </Button>
                }
              />
            ) : (
              <div className="px-5 py-5">
                <p className="text-[13px]" style={{ color: 'var(--sam-text-body)' }}>
                  This client has <strong>{client._count?.contracts}</strong> contract(s). Manage them from the{' '}
                  <Link href="/contracts" className="font-medium" style={{ color: 'var(--sam-advisory)' }}>
                    Contracts section
                  </Link>.
                </p>
              </div>
            )}
          </div>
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
              <Textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Client address..." rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleEdit} disabled={!form.name || !form.phone || formLoading}
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}>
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
              Delete <strong>{client.name}</strong>? This cannot be undone and may affect related contracts.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back</AlertDialogCancel>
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
