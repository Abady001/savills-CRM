'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Lead, LeadUnitInterest, Unit, Property, Client } from '@/types';
import { LEAD_STATUSES, CLIENT_TYPES } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  ArrowLeft, Phone, Mail, Plus,
  Trash2, Loader2, Search, Building2, MapPin,
  UserCheck, Briefcase,
} from 'lucide-react';
import { toast } from 'sonner';
import { StatusBadge, EmptyState } from '@/components/sam';

const STATUS_LABELS: Record<string, string> = {
  new: 'New',
  follow_up: 'Follow Up',
  quotation: 'Quotation',
  preliminary_reservation: 'Prelim. Reservation',
  contracted: 'Contracted',
  rejected: 'Rejected',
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

export function LeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const leadId = params.id as string;
  const { user } = useAuthStore();
  const canManage = user?.role === 'Admin' || user?.role === 'Sales' || user?.role === 'Sales Manager';

  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);

  const [addInterestOpen, setAddInterestOpen] = useState(false);
  const [units, setUnits] = useState<Unit[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [unitSearch, setUnitSearch] = useState('');
  const [unitPropertyFilter, setUnitPropertyFilter] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [interestNote, setInterestNote] = useState('');
  const [unitsLoading, setUnitsLoading] = useState(false);

  const [deleteInterestOpen, setDeleteInterestOpen] = useState(false);
  const [selectedInterest, setSelectedInterest] = useState<LeadUnitInterest | null>(null);

  const [convertOpen, setConvertOpen] = useState(false);
  const [convertLoading, setConvertLoading] = useState(false);
  const [convertClientType, setConvertClientType] = useState('individual');
  const [convertNationalId, setConvertNationalId] = useState('');
  const [convertCommercialRegister, setConvertCommercialRegister] = useState('');
  const [convertAddress, setConvertAddress] = useState('');

  const fetchLead = useCallback(async () => {
    try {
      const data = await apiFetch<Lead>(`/leads/${leadId}`);
      setLead(data);
    } catch {
      toast.error('Failed to load lead');
      router.push('/leads');
    } finally {
      setLoading(false);
    }
  }, [leadId, router]);

  useEffect(() => { fetchLead(); }, [fetchLead]);

  const loadUnitsForDialog = useCallback(async () => {
    setUnitsLoading(true);
    try {
      const [unitsData, propertiesData] = await Promise.all([
        apiFetch<Unit[]>('/units'),
        apiFetch<Property[]>('/properties'),
      ]);
      setUnits(unitsData);
      setProperties(propertiesData);
    } catch {
      toast.error('Failed to load units');
    } finally {
      setUnitsLoading(false);
    }
  }, []);

  function openAddInterest() {
    setSelectedUnitId('');
    setInterestNote('');
    setUnitSearch('');
    setUnitPropertyFilter('');
    setAddInterestOpen(true);
    loadUnitsForDialog();
  }

  function openDeleteInterest(interest: LeadUnitInterest) {
    setSelectedInterest(interest);
    setDeleteInterestOpen(true);
  }

  async function handleAddInterest() {
    if (!selectedUnitId) return;
    setFormLoading(true);
    try {
      const payload: Record<string, unknown> = { unitId: selectedUnitId };
      if (interestNote) payload.interestNote = interestNote;
      const data = await apiFetch<LeadUnitInterest>(`/leads/${leadId}/interests`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast.success('Unit interest added');
      setAddInterestOpen(false);
      setLead((prev) => prev ? {
        ...prev,
        interests: [...(prev.interests || []), data],
        _count: { interests: (prev._count?.interests || 0) + 1, reservations: prev._count?.reservations || 0 },
      } : prev);
      await fetchLead();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add interest');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDeleteInterest() {
    if (!selectedInterest) return;
    setFormLoading(true);
    try {
      await apiFetch(`/leads/${leadId}/interests/${selectedInterest.id}`, { method: 'DELETE' });
      toast.success('Interest removed');
      setDeleteInterestOpen(false);
      setLead((prev) => prev ? {
        ...prev,
        interests: (prev.interests || []).filter((i) => i.id !== selectedInterest.id),
        _count: { interests: Math.max((prev._count?.interests || 1) - 1, 0), reservations: prev._count?.reservations || 0 },
      } : prev);
      fetchLead();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove interest');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleConvertToClient() {
    setConvertLoading(true);
    try {
      const payload: Record<string, unknown> = { clientType: convertClientType };
      if (convertNationalId) payload.nationalId = convertNationalId;
      if (convertCommercialRegister) payload.commercialRegister = convertCommercialRegister;
      if (convertAddress) payload.address = convertAddress;
      const client = await apiFetch<Client>(`/leads/${leadId}/convert-to-client`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast.success('Lead converted to client successfully');
      setConvertOpen(false);
      fetchLead();
      router.push(`/clients/${client.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to convert lead to client');
    } finally {
      setConvertLoading(false);
    }
  }

  function openConvertDialog() {
    setConvertClientType('individual');
    setConvertNationalId('');
    setConvertCommercialRegister('');
    setConvertAddress('');
    setConvertOpen(true);
  }

  const existingInterestUnitIds = new Set((lead?.interests || []).map((i) => i.unitId));
  const filteredDialogUnits = units.filter((u) => {
    if (existingInterestUnitIds.has(u.id)) return false;
    if (unitPropertyFilter && u.propertyId !== unitPropertyFilter) return false;
    if (unitSearch) {
      const s = unitSearch.toLowerCase();
      return u.unitName.toLowerCase().includes(s) || u.unitCode.toLowerCase().includes(s) || u.unitNumber.toLowerCase().includes(s);
    }
    return true;
  });

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-48 w-full rounded-[12px]" />
      </div>
    );
  }

  if (!lead) return null;

  const interestCount = lead.interests?.length ?? lead._count?.interests ?? 0;

  return (
    <div className="space-y-5">
      {/* Back nav */}
      <Link
        href="/leads"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium"
        style={{ color: 'var(--sam-text-muted)' }}
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Leads
      </Link>

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1
              className="text-[22px] font-semibold tracking-tight"
              style={{ color: 'var(--sam-text-strong)', letterSpacing: '-0.01em' }}
            >
              {lead.name}
            </h1>
            <StatusBadge status={lead.status} variant="lead" />
          </div>
          <div className="flex items-center gap-3 mt-1.5 flex-wrap text-[12px]" style={{ color: 'var(--sam-text-muted)' }}>
            <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{lead.phone}</span>
            {lead.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{lead.email}</span>}
            {lead.assignedToUser && <span>Assigned to {lead.assignedToUser.name}</span>}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canManage && lead.status !== 'contracted' && (
            <Button
              size="sm"
              className="text-[12px] font-medium gap-1.5"
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
              onClick={openConvertDialog}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Convert to Client
            </Button>
          )}
          {lead.status === 'contracted' && (
            <Button
              size="sm"
              variant="outline"
              className="text-[12px] gap-1.5"
              style={{ borderColor: 'var(--sam-border)', color: 'var(--sam-text-muted)' }}
              asChild
            >
              <Link href="/clients">
                <Briefcase className="w-3.5 h-3.5" />
                View Client
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="details" className="space-y-4">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="interests">Interests ({interestCount})</TabsTrigger>
        </TabsList>

        {/* Details Tab */}
        <TabsContent value="details">
          <div className="sam-panel overflow-hidden">
            <div
              className="px-5 py-3.5 border-b"
              style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
            >
              <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Lead Information</h2>
            </div>
            <div className="px-5 py-4">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <FieldLabel>Name</FieldLabel>
                  <FieldValue>{lead.name}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Phone</FieldLabel>
                  <FieldValue>{lead.phone}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Email</FieldLabel>
                  <FieldValue>{lead.email || <span style={{ color: 'var(--sam-text-muted)' }}>—</span>}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Source</FieldLabel>
                  <FieldValue>{lead.source || <span style={{ color: 'var(--sam-text-muted)' }}>—</span>}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Requested Activity</FieldLabel>
                  <FieldValue>{lead.requestedActivity || <span style={{ color: 'var(--sam-text-muted)' }}>—</span>}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Pipeline Stage</FieldLabel>
                  <div className="mt-1">
                    <StatusBadge status={lead.status} variant="lead" />
                  </div>
                </div>
                <div>
                  <FieldLabel>Assigned To</FieldLabel>
                  <FieldValue>{lead.assignedToUser?.name || <span style={{ color: 'var(--sam-text-muted)' }}>Unassigned</span>}</FieldValue>
                </div>
                <div>
                  <FieldLabel>Created</FieldLabel>
                  <FieldValue>{new Date(lead.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</FieldValue>
                </div>
              </div>
              {lead.notes && (
                <>
                  <div className="h-px my-5" style={{ backgroundColor: 'var(--sam-divider)' }} />
                  <div>
                    <FieldLabel>Notes</FieldLabel>
                    <p className="text-[13px] whitespace-pre-wrap mt-1" style={{ color: 'var(--sam-text-body)' }}>{lead.notes}</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Interests Tab */}
        <TabsContent value="interests">
          <div className="sam-panel overflow-hidden">
            <div
              className="flex items-center justify-between px-5 py-3.5 border-b"
              style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface-muted)' }}
            >
              <h2 className="text-[13px] font-semibold" style={{ color: 'var(--sam-text-strong)' }}>Unit Interests</h2>
              {canManage && (
                <Button
                  size="sm"
                  className="text-[11px] gap-1"
                  style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
                  onClick={openAddInterest}
                >
                  <Plus className="w-3 h-3" />
                  Add Interest
                </Button>
              )}
            </div>

            {!lead.interests || lead.interests.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title="No unit interests"
                description="Add units this lead is considering for tenancy."
                action={canManage ? (
                  <Button size="sm" className="text-[12px] gap-1.5" style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }} onClick={openAddInterest}>
                    <Plus className="w-3.5 h-3.5" />
                    Add Unit Interest
                  </Button>
                ) : undefined}
              />
            ) : (
              <div className="p-4 space-y-2">
                {lead.interests.map((interest) => (
                  <div
                    key={interest.id}
                    className="flex items-center justify-between px-4 py-3 rounded-[10px] border transition-colors duration-120"
                    style={{ backgroundColor: 'var(--sam-surface)', borderColor: 'var(--sam-border)' }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--sam-surface-muted)'; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--sam-surface)'; }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-[8px] flex items-center justify-center shrink-0"
                        style={{ backgroundColor: 'var(--sam-surface-muted)', border: '1px solid var(--sam-border)' }}
                      >
                        <Building2 className="w-3.5 h-3.5" style={{ color: 'var(--sam-text-muted)' }} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium font-mono" style={{ color: 'var(--sam-text-strong)' }}>
                          {interest.unit?.unitCode || 'Unknown Unit'}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--sam-text-muted)' }}>
                          {interest.unit?.unitName && `${interest.unit.unitName} · `}
                          {interest.unit?.property?.name || 'Unknown Property'}
                          {interest.unit?.floor && ` · F${interest.unit.floor.floorNumber}`}
                        </p>
                        {interest.interestNote && (
                          <p className="text-[11px] mt-0.5 italic" style={{ color: 'var(--sam-text-muted)' }}>
                            {interest.interestNote}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {interest.unit && (
                        <StatusBadge status={interest.unit.status} variant="unit" />
                      )}
                      {canManage && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 text-destructive"
                          aria-label={`Remove interest in ${interest.unit?.unitCode ?? 'unit'}`}
                          onClick={() => openDeleteInterest(interest)}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Add Unit Interest Dialog */}
      <Dialog open={addInterestOpen} onOpenChange={setAddInterestOpen}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Unit Interest</DialogTitle>
            <DialogDescription>Select a unit to link to this lead</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--sam-text-muted)' }} />
                <Input placeholder="Search by name, code..." value={unitSearch} onChange={(e) => setUnitSearch(e.target.value)} className="pl-9" />
              </div>
              <Select value={unitPropertyFilter || '__all__'} onValueChange={(v) => setUnitPropertyFilter(v === '__all__' ? '' : v)}>
                <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="All Properties" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Properties</SelectItem>
                  {properties.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Interest Note (optional)</Label>
              <Textarea value={interestNote} onChange={(e) => setInterestNote(e.target.value)} placeholder="Any notes about this interest..." rows={2} />
            </div>
            {unitsLoading ? (
              <div className="space-y-2">{[1,2,3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
            ) : filteredDialogUnits.length === 0 ? (
              <EmptyState icon={Building2} title="No units available" description="No units match the current filters." />
            ) : (
              <ScrollArea className="max-h-64">
                <div className="space-y-1">
                  {filteredDialogUnits.map((unit) => (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() => setSelectedUnitId(unit.id)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[8px] border text-left transition-colors"
                      style={
                        selectedUnitId === unit.id
                          ? { backgroundColor: 'var(--sam-surface-muted)', borderColor: 'var(--sam-advisory)' }
                          : { backgroundColor: 'var(--sam-surface)', borderColor: 'var(--sam-border)' }
                      }
                    >
                      <div className="w-7 h-7 rounded flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--sam-surface-muted)' }}>
                        <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--sam-text-muted)' }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-mono font-semibold" style={{ color: 'var(--sam-text-strong)' }}>{unit.unitCode}</p>
                        <p className="text-[11px] truncate" style={{ color: 'var(--sam-text-muted)' }}>
                          {unit.unitName} · {unit.property?.name}
                          {unit.floor && ` · F${unit.floor.floorNumber}`}
                        </p>
                      </div>
                      <StatusBadge status={unit.status} variant="unit" />
                    </button>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddInterestOpen(false)}>Cancel</Button>
            <Button onClick={handleAddInterest} disabled={!selectedUnitId || formLoading}
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Add Interest
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Interest Dialog */}
      <Dialog open={deleteInterestOpen} onOpenChange={setDeleteInterestOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Remove Unit Interest</DialogTitle>
            <DialogDescription>
              Remove interest in <strong>{selectedInterest?.unit?.unitCode || 'this unit'}</strong>? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteInterestOpen(false)}>Back</Button>
            <Button variant="destructive" onClick={handleDeleteInterest} disabled={formLoading}>
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Convert to Client Dialog */}
      <Dialog open={convertOpen} onOpenChange={setConvertOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Convert Lead to Client</DialogTitle>
            <DialogDescription>Create a client record for <strong>{lead.name}</strong>. The lead status will remain unchanged; it will update to &quot;Contracted&quot; only when a linked contract is activated.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Client Type *</Label>
              <Select value={convertClientType} onValueChange={setConvertClientType}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  {CLIENT_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>{type === 'individual' ? 'Individual' : 'Company'}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {convertClientType === 'individual' && (
              <div className="space-y-2">
                <Label>National ID</Label>
                <Input value={convertNationalId} onChange={(e) => setConvertNationalId(e.target.value)} placeholder="National ID number" />
              </div>
            )}
            {convertClientType === 'company' && (
              <div className="space-y-2">
                <Label>Commercial Register</Label>
                <Input value={convertCommercialRegister} onChange={(e) => setConvertCommercialRegister(e.target.value)} placeholder="Commercial registration number" />
              </div>
            )}
            <div className="space-y-2">
              <Label>Address</Label>
              <Input value={convertAddress} onChange={(e) => setConvertAddress(e.target.value)} placeholder="Address (optional)" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConvertOpen(false)}>Cancel</Button>
            <Button onClick={handleConvertToClient} disabled={convertLoading}
              style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}>
              {convertLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <UserCheck className="w-4 h-4 mr-1" />
              Convert to Client
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
