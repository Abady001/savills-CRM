'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  Plus, Pencil, Trash2, Loader2, Briefcase, Search,
  Eye, X, Phone, Mail, MapPin, FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, StatusBadge, EmptyState } from '@/components/sam';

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

export function ClientsPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const isAdmin = user?.role === 'Admin';
  const canManage = isAdmin || user?.role === 'Sales' || user?.role === 'Sales Manager';

  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterClientType, setFilterClientType] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [form, setForm] = useState({ ...defaultForm });

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterClientType) params.set('clientType', filterClientType);
      const qs = params.toString();
      const clientsData = await apiFetch<Client[]>(`/clients${qs ? `?${qs}` : ''}`);
      setClients(clientsData);
    } catch {
      toast.error('Failed to load clients');
    } finally {
      setLoading(false);
    }
  }, [search, filterClientType]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredClients = clients;

  function resetForm() {
    setForm({ ...defaultForm });
  }

  function openCreate() {
    resetForm();
    setCreateOpen(true);
  }

  function openEdit(client: Client) {
    setSelectedClient(client);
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

  function openDelete(client: Client) {
    setSelectedClient(client);
    setDeleteOpen(true);
  }

  function openDetail(client: Client) {
    setSelectedClient(client);
    setDetailOpen(true);
  }

  async function handleCreate() {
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
      await apiFetch('/clients', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast.success('Client created');
      setCreateOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create client');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleEdit() {
    if (!selectedClient) return;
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
      await apiFetch(`/clients/${selectedClient.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      toast.success('Client updated');
      setEditOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update client');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete() {
    if (!selectedClient) return;
    setFormLoading(true);
    try {
      await apiFetch(`/clients/${selectedClient.id}`, { method: 'DELETE' });
      toast.success('Client deleted');
      setDeleteOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete client');
    } finally {
      setFormLoading(false);
    }
  }

  const hasFilters = search || filterClientType;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clients"
        description="Tenant registry and contract relationships"
        actions={canManage ? (
          <Button
            onClick={openCreate}
            className="text-[12px] font-medium gap-1.5"
            style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Client
          </Button>
        ) : undefined}
      />

      {/* Filters */}
      <div className="sam-panel p-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, phone, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterClientType} onValueChange={(v) => setFilterClientType(v === '__all__' ? '' : v)}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Types</SelectItem>
                {CLIENT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{CLIENT_TYPE_LABELS[t] || t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilters && (
              <Button variant="ghost" size="icon" aria-label="Clear all filters" onClick={() => { setSearch(''); setFilterClientType(''); }}>
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
      </div>

      {/* Clients Table */}
      <div className="sam-panel overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-2.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : filteredClients.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No clients found"
              description={hasFilters || search ? 'Try adjusting your filters.' : 'Get started by adding the first client.'}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table className="sam-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="hidden sm:table-cell">Email</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="hidden lg:table-cell">Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredClients.map((client) => (
                    <TableRow key={client.id}>
                      <TableCell>
                        <p className="font-medium text-sm">{client.name}</p>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-[12px]" style={{ color: 'var(--sam-text-body)' }}>
                          <Phone className="w-3 h-3" style={{ color: 'var(--sam-text-muted)' }} />
                          {client.phone}
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-[12px]" style={{ color: 'var(--sam-text-body)' }}>
                        {client.email ? (
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-3 h-3" style={{ color: 'var(--sam-text-muted)' }} />
                            {client.email}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--sam-text-muted)' }}>—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={client.clientType} variant="client-type" />
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-[12px]" style={{ color: 'var(--sam-text-muted)' }}>
                        {new Date(client.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`View client ${client.name}`} onClick={() => openDetail(client)}>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                          {canManage && (
                            <>
                              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit client ${client.name}`} onClick={() => openEdit(client)}>
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </Button>
                              {isAdmin && (
                                <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" aria-label={`Delete client ${client.name}`} onClick={() => openDelete(client)}>
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
      </div>

      {/* Client Detail Drawer */}
      <Drawer open={detailOpen} onOpenChange={setDetailOpen}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{selectedClient?.name}</DrawerTitle>
            <DrawerDescription>
              {selectedClient && <StatusBadge status={selectedClient.clientType} variant="client-type" />}
            </DrawerDescription>
          </DrawerHeader>
          <ScrollArea className="px-4 pb-6 max-h-[60vh]">
            {selectedClient && (
              <div className="space-y-4">
                <Separator />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Phone</p>
                    <p className="text-sm mt-1">{selectedClient.phone}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Email</p>
                    <p className="text-sm mt-1">{selectedClient.email || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">National ID</p>
                    <p className="text-sm mt-1">{selectedClient.nationalId || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Commercial Register</p>
                    <p className="text-sm mt-1">{selectedClient.commercialRegister || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Address</p>
                    <p className="text-sm mt-1">{selectedClient.address || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Created</p>
                    <p className="text-sm mt-1">{new Date(selectedClient.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                {selectedClient.lead && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Source Lead</p>
                      <p className="text-sm mt-1">{selectedClient.lead.name} ({selectedClient.lead.phone})</p>
                    </div>
                  </>
                )}
                <Separator />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Contracts</p>
                    <p className="text-sm mt-1">{selectedClient._count?.contracts || 0}</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => { setDetailOpen(false); router.push(`/clients/${selectedClient.id}`); }}
                >
                  View Full Details
                </Button>
              </div>
            )}
          </ScrollArea>
        </DrawerContent>
      </Drawer>

      {/* Client Form Dialog (Create/Edit) */}
      <Dialog open={createOpen || editOpen} onOpenChange={(open) => { if (!open) { setCreateOpen(false); setEditOpen(false); } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editOpen ? 'Edit Client' : 'Add Client'}</DialogTitle>
            <DialogDescription>
              {editOpen ? 'Update client details' : 'Create a new client'}
            </DialogDescription>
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
            <Button variant="outline" onClick={() => { setCreateOpen(false); setEditOpen(false); }}>Cancel</Button>
            <Button
              onClick={editOpen ? handleEdit : handleCreate}
              disabled={!form.name || !form.phone || formLoading}
            >
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editOpen ? 'Save Changes' : 'Create Client'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Client</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedClient?.name}</strong>? This action cannot be undone and may affect related contracts.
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
