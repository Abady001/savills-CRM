'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Lead, LeadUnitInterest, Unit, Mall, Client } from '@/types';
import { LEAD_STATUSES, LEAD_STATUS_COLORS, STATUS_COLORS, CLIENT_TYPES } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  ArrowLeft, Users, Phone, Mail, MapPin, Plus,
  Trash2, Loader2, Search, X, Building2, Layers,
  Briefcase, UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';

const STATUS_LABELS: Record<string, string> = {
  new: 'New',
  follow_up: 'Follow Up',
  quotation: 'Quotation',
  preliminary_reservation: 'Prelim. Reservation',
  contracted: 'Contracted',
  rejected: 'Rejected',
};

export function LeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const leadId = params.id as string;
  const { user } = useAuthStore();
  const canManage = user?.role === 'Admin' || user?.role === 'Sales' || user?.role === 'Sales Manager';

  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);

  // Unit interest dialog state
  const [addInterestOpen, setAddInterestOpen] = useState(false);
  const [units, setUnits] = useState<Unit[]>([]);
  const [malls, setMalls] = useState<Mall[]>([]);
  const [unitSearch, setUnitSearch] = useState('');
  const [unitMallFilter, setUnitMallFilter] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [interestNote, setInterestNote] = useState('');
  const [unitsLoading, setUnitsLoading] = useState(false);

  // Delete interest state
  const [deleteInterestOpen, setDeleteInterestOpen] = useState(false);
  const [selectedInterest, setSelectedInterest] = useState<LeadUnitInterest | null>(null);

  // Convert to Client state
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

  useEffect(() => {
    fetchLead();
  }, [fetchLead]);

  // Load units and malls when add interest dialog opens
  const loadUnitsForDialog = useCallback(async () => {
    setUnitsLoading(true);
    try {
      const [unitsData, mallsData] = await Promise.all([
        apiFetch<Unit[]>('/units'),
        apiFetch<Mall[]>('/malls'),
      ]);
      setUnits(unitsData);
      setMalls(mallsData);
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
    setUnitMallFilter('');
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
      // Refresh lead to include the new interest
      setLead((prev) => prev ? {
        ...prev,
        interests: [...(prev.interests || []), data],
        _count: { ...prev._count, interests: (prev._count?.interests || 0) + 1 },
      } : prev);
      fetchLead();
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
        _count: { ...prev._count, interests: Math.max((prev._count?.interests || 1) - 1, 0) },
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

  // Filter units for the dialog
  const existingInterestUnitIds = new Set((lead?.interests || []).map((i) => i.unitId));
  const filteredDialogUnits = units.filter((u) => {
    if (existingInterestUnitIds.has(u.id)) return false;
    if (unitMallFilter && u.mallId !== unitMallFilter) return false;
    if (unitSearch) {
      const s = unitSearch.toLowerCase();
      return (
        u.unitName.toLowerCase().includes(s) ||
        u.unitCode.toLowerCase().includes(s) ||
        u.unitNumber.toLowerCase().includes(s)
      );
    }
    return true;
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!lead) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/leads">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight">{lead.name}</h2>
            <Badge variant="outline" className={`text-xs ${LEAD_STATUS_COLORS[lead.status] || ''}`}>
              {STATUS_LABELS[lead.status] || lead.status}
            </Badge>
          </div>
          <p className="text-muted-foreground flex items-center gap-1.5 mt-0.5">
            <Phone className="w-3.5 h-3.5" />
            {lead.phone}
            {lead.email && (
              <>
                <span className="mx-1">&bull;</span>
                <Mail className="w-3.5 h-3.5" />
                {lead.email}
              </>
            )}
          </p>
        </div>
        {canManage && lead.status !== 'contracted' && (
          <Button size="sm" onClick={openConvertDialog}>
            <UserCheck className="w-4 h-4 mr-1" />
            Convert to Client
          </Button>
        )}
        {lead.status === 'contracted' && (
          <Button size="sm" variant="outline" asChild>
            <Link href="/clients">
              <Briefcase className="w-4 h-4 mr-1" />
              View Client
            </Link>
          </Button>
        )}
      </div>

      <Tabs defaultValue="details" className="space-y-4">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="interests">
            Interests ({lead.interests?.length || lead._count?.interests || 0})
          </TabsTrigger>
        </TabsList>

        {/* Details Tab */}
        <TabsContent value="details">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Lead Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Name</p>
                  <p className="text-sm">{lead.name}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Phone</p>
                  <p className="text-sm">{lead.phone}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Email</p>
                  <p className="text-sm">{lead.email || '-'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Source</p>
                  <p className="text-sm">{lead.source || '-'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Requested Activity</p>
                  <p className="text-sm">{lead.requestedActivity || '-'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Status</p>
                  <Badge variant="outline" className={`text-xs ${LEAD_STATUS_COLORS[lead.status]}`}>
                    {STATUS_LABELS[lead.status] || lead.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Assigned To</p>
                  <p className="text-sm">{lead.assignedToUser?.name || 'Unassigned'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Created</p>
                  <p className="text-sm">{new Date(lead.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
              {lead.notes && (
                <Separator />
              )}
              {lead.notes && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">Notes</p>
                  <p className="text-sm whitespace-pre-wrap">{lead.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Interests Tab */}
        <TabsContent value="interests">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-lg">Unit Interests</CardTitle>
                <CardDescription>Units this lead has expressed interest in</CardDescription>
              </div>
              {canManage && (
                <Button size="sm" onClick={openAddInterest}>
                  <Plus className="w-4 h-4 mr-1" />
                  Add Unit Interest
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {!lead.interests || lead.interests.length === 0 ? (
                <div className="text-center py-8">
                  <MapPin className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
                  <h3 className="font-semibold mb-1">No unit interests</h3>
                  <p className="text-sm text-muted-foreground">Add units this lead is interested in</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {lead.interests.map((interest) => (
                    <div
                      key={interest.id}
                      className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
                          <Building2 className="w-4 h-4 text-muted-foreground" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">
                            {interest.unit?.unitCode || 'Unknown Unit'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {interest.unit?.unitName && `${interest.unit.unitName} • `}
                            {interest.unit?.mall?.name || 'Unknown Mall'}
                            {interest.unit?.floor && ` • F${interest.unit.floor.floorNumber}`}
                          </p>
                          {interest.interestNote && (
                            <p className="text-xs text-muted-foreground mt-0.5 italic">
                              {interest.interestNote}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {interest.unit && (
                          <Badge variant="outline" className={`text-xs ${STATUS_COLORS[interest.unit.status] || ''}`}>
                            {interest.unit.status}
                          </Badge>
                        )}
                        {canManage && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => openDeleteInterest(interest)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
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
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, code, or number..."
                  value={unitSearch}
                  onChange={(e) => setUnitSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={unitMallFilter || '__all__'} onValueChange={(v) => setUnitMallFilter(v === '__all__' ? '' : v)}>
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue placeholder="All Malls" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Malls</SelectItem>
                  {malls.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Interest Note (optional)</Label>
              <Textarea
                value={interestNote}
                onChange={(e) => setInterestNote(e.target.value)}
                placeholder="Any notes about this interest..."
                rows={2}
              />
            </div>

            {unitsLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : filteredDialogUnits.length === 0 ? (
              <div className="text-center py-8">
                <Building2 className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No units available</p>
              </div>
            ) : (
              <ScrollArea className="max-h-64">
                <div className="space-y-1">
                  {filteredDialogUnits.map((unit) => (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() => setSelectedUnitId(unit.id)}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${
                        selectedUnitId === unit.id
                          ? 'border-primary bg-primary/5'
                          : 'hover:bg-muted/50'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{unit.unitCode}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {unit.unitName} • {unit.mall?.name}
                          {unit.floor && ` • F${unit.floor.floorNumber}`}
                        </p>
                      </div>
                      <Badge variant="outline" className={`text-xs shrink-0 ${STATUS_COLORS[unit.status] || ''}`}>
                        {unit.status}
                      </Badge>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddInterestOpen(false)}>Cancel</Button>
            <Button onClick={handleAddInterest} disabled={!selectedUnitId || formLoading}>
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
              Are you sure you want to remove the interest in{' '}
              <strong>{selectedInterest?.unit?.unitCode || 'this unit'}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteInterestOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={handleDeleteInterest}
              disabled={formLoading}
            >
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
            <DialogDescription>
              Create a client record for <strong>{lead.name}</strong>.
              This will change the lead status to "Contracted".
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Client Type *</Label>
              <Select value={convertClientType} onValueChange={setConvertClientType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {CLIENT_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type === 'individual' ? 'Individual' : 'Company'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {convertClientType === 'individual' && (
              <div className="space-y-2">
                <Label>National ID</Label>
                <Input
                  value={convertNationalId}
                  onChange={(e) => setConvertNationalId(e.target.value)}
                  placeholder="National ID number"
                />
              </div>
            )}
            {convertClientType === 'company' && (
              <div className="space-y-2">
                <Label>Commercial Register</Label>
                <Input
                  value={convertCommercialRegister}
                  onChange={(e) => setConvertCommercialRegister(e.target.value)}
                  placeholder="Commercial registration number"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label>Address</Label>
              <Input
                value={convertAddress}
                onChange={(e) => setConvertAddress(e.target.value)}
                placeholder="Address (optional)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConvertOpen(false)}>Cancel</Button>
            <Button onClick={handleConvertToClient} disabled={convertLoading}>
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
