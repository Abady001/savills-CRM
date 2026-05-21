'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Lead, LeadStatus, User, Property, Unit } from '@/types';
import { LEAD_STATUSES } from '@/types';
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
  Plus, Pencil, Trash2, Loader2, Users, Search,
  Eye, X, Phone, Mail,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, StatusBadge, EmptyState } from '@/components/sam';

const STATUS_LABELS: Record<string, string> = {
  new: 'New',
  follow_up: 'Follow Up',
  quotation: 'Quotation',
  preliminary_reservation: 'Prelim. Reservation',
  contracted: 'Contracted',
  rejected: 'Rejected',
};

const defaultForm = {
  name: '',
  phone: '',
  email: '',
  source: '',
  requestedActivity: '',
  status: 'new' as LeadStatus,
  assignedTo: '' as string,
  notes: '',
};

export function LeadsPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const isAdmin = user?.role === 'Admin';
  const canManage = user?.role === 'Admin' || user?.role === 'Sales' || user?.role === 'Sales Manager';

  const [leads, setLeads] = useState<Lead[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterAssignedTo, setFilterAssignedTo] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [form, setForm] = useState({ ...defaultForm });

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterStatus) params.set('status', filterStatus);
      if (filterAssignedTo) params.set('assignedTo', filterAssignedTo);
      const qs = params.toString();
      const [leadsData, usersData] = await Promise.all([
        apiFetch<Lead[]>(`/leads${qs ? `?${qs}` : ''}`),
        apiFetch<User[]>('/users'),
      ]);
      setLeads(leadsData);
      setUsers(usersData);
    } catch {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [search, filterStatus, filterAssignedTo]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredLeads = leads;

  function resetForm() {
    setForm({ ...defaultForm });
  }

  function openCreate() {
    resetForm();
    setCreateOpen(true);
  }

  function openEdit(lead: Lead) {
    setSelectedLead(lead);
    setForm({
      name: lead.name,
      phone: lead.phone,
      email: lead.email || '',
      source: lead.source || '',
      requestedActivity: lead.requestedActivity || '',
      status: lead.status,
      assignedTo: lead.assignedTo || '',
      notes: lead.notes || '',
    });
    setEditOpen(true);
  }

  function openDelete(lead: Lead) {
    setSelectedLead(lead);
    setDeleteOpen(true);
  }

  function openDetail(lead: Lead) {
    setSelectedLead(lead);
    setDetailOpen(true);
  }

  async function handleCreate() {
    setFormLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        phone: form.phone,
        status: form.status,
      };
      if (form.email) payload.email = form.email;
      if (form.source) payload.source = form.source;
      if (form.requestedActivity) payload.requestedActivity = form.requestedActivity;
      if (form.assignedTo) payload.assignedTo = form.assignedTo;
      if (form.notes) payload.notes = form.notes;
      await apiFetch('/leads', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast.success('Lead created');
      setCreateOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create lead');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleEdit() {
    if (!selectedLead) return;
    setFormLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        phone: form.phone,
        status: form.status,
      };
      if (form.email) payload.email = form.email;
      if (form.source) payload.source = form.source;
      if (form.requestedActivity) payload.requestedActivity = form.requestedActivity;
      if (form.assignedTo) payload.assignedTo = form.assignedTo;
      if (form.notes) payload.notes = form.notes;
      await apiFetch(`/leads/${selectedLead.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      toast.success('Lead updated');
      setEditOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update lead');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete() {
    if (!selectedLead) return;
    setFormLoading(true);
    try {
      await apiFetch(`/leads/${selectedLead.id}`, { method: 'DELETE' });
      toast.success('Lead deleted');
      setDeleteOpen(false);
      fetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete lead');
    } finally {
      setFormLoading(false);
    }
  }

  const hasFilters = search || filterStatus || filterAssignedTo;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leads"
        description="Potential tenant pipeline and lead management"
        actions={canManage ? (
          <Button
            onClick={openCreate}
            className="text-[12px] font-medium gap-1.5"
            style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Lead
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
            <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v === '__all__' ? '' : v)}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Status</SelectItem>
                {LEAD_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>{STATUS_LABELS[s] || s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterAssignedTo} onValueChange={(v) => setFilterAssignedTo(v === '__all__' ? '' : v)}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Assigned To" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Anyone</SelectItem>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilters && (
              <Button variant="ghost" size="icon" aria-label="Clear all filters" onClick={() => { setSearch(''); setFilterStatus(''); setFilterAssignedTo(''); }}>
                <X className="w-4 h-4" aria-hidden="true" />
              </Button>
            )}
          </div>
      </div>

      {/* Leads Table */}
      <div className="sam-panel overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-2.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : filteredLeads.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No leads found"
              description={hasFilters || search ? 'Try adjusting your filters.' : 'Get started by adding the first lead.'}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table className="sam-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="hidden md:table-cell">Email</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden md:table-cell">Assigned To</TableHead>
                    <TableHead className="hidden lg:table-cell">Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLeads.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell>
                        <p className="font-medium text-[13px]" style={{ color: 'var(--sam-text-strong)' }}>{lead.name}</p>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-[12px]" style={{ color: 'var(--sam-text-body)' }}>
                          <Phone className="w-3 h-3" style={{ color: 'var(--sam-text-muted)' }} />
                          {lead.phone}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-[12px]" style={{ color: 'var(--sam-text-body)' }}>
                        {lead.email ? (
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-3 h-3" style={{ color: 'var(--sam-text-muted)' }} />
                            {lead.email}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--sam-text-muted)' }}>—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={lead.status} variant="lead" />
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm">
                        {lead.assignedToUser?.name || (
                          <span className="text-muted-foreground">Unassigned</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-[12px]" style={{ color: 'var(--sam-text-muted)' }}>
                        {new Date(lead.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`View lead ${lead.name}`} onClick={() => openDetail(lead)}>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                          {canManage && (
                            <>
                              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit lead ${lead.name}`} onClick={() => openEdit(lead)}>
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </Button>
                              {isAdmin && (
                                <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" aria-label={`Delete lead ${lead.name}`} onClick={() => openDelete(lead)}>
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

      {/* Lead Detail Drawer */}
      <Drawer open={detailOpen} onOpenChange={setDetailOpen}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{selectedLead?.name}</DrawerTitle>
            <DrawerDescription>
              {selectedLead && <StatusBadge status={selectedLead.status} variant="lead" />}
            </DrawerDescription>
          </DrawerHeader>
          <ScrollArea className="px-4 pb-6 max-h-[60vh]">
            {selectedLead && (
              <div className="space-y-4">
                <Separator />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Phone</p>
                    <p className="text-sm mt-1">{selectedLead.phone}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Email</p>
                    <p className="text-sm mt-1">{selectedLead.email || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Source</p>
                    <p className="text-sm mt-1">{selectedLead.source || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Requested Activity</p>
                    <p className="text-sm mt-1">{selectedLead.requestedActivity || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Assigned To</p>
                    <p className="text-sm mt-1">{selectedLead.assignedToUser?.name || 'Unassigned'}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Created</p>
                    <p className="text-sm mt-1">{new Date(selectedLead.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                {selectedLead.notes && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Notes</p>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{selectedLead.notes}</p>
                    </div>
                  </>
                )}
                <Separator />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Unit Interests</p>
                    <p className="text-sm mt-1">{selectedLead._count?.interests || 0}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Reservations</p>
                    <p className="text-sm mt-1">{selectedLead._count?.reservations || 0}</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => { setDetailOpen(false); router.push(`/leads/${selectedLead.id}`); }}
                >
                  View Full Details
                </Button>
              </div>
            )}
          </ScrollArea>
        </DrawerContent>
      </Drawer>

      {/* Lead Form Dialog (Create/Edit) */}
      <Dialog open={createOpen || editOpen} onOpenChange={(open) => { if (!open) { setCreateOpen(false); setEditOpen(false); } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editOpen ? 'Edit Lead' : 'Add Lead'}</DialogTitle>
            <DialogDescription>
              {editOpen ? 'Update lead details' : 'Create a new lead'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="John Doe" />
              </div>
              <div className="space-y-2">
                <Label>Phone *</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+1 234 567 890" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="john@example.com" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Source</Label>
                <Input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="Website, Referral..." />
              </div>
              <div className="space-y-2">
                <Label>Requested Activity</Label>
                <Input value={form.requestedActivity} onChange={(e) => setForm({ ...form, requestedActivity: e.target.value })} placeholder="Retail, F&B..." />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as LeadStatus })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LEAD_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>{STATUS_LABELS[s] || s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Assigned To</Label>
                <Select value={form.assignedTo || '__none__'} onValueChange={(v) => setForm({ ...form, assignedTo: v === '__none__' ? '' : v })}>
                  <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Unassigned</SelectItem>
                    {users.map((u) => (
                      <SelectItem key={u.id} value={u.id}>{u.name} ({u.role})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Additional notes about this lead..."
                rows={3}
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
              {editOpen ? 'Save Changes' : 'Create Lead'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Lead</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedLead?.name}</strong>? This action cannot be undone.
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
