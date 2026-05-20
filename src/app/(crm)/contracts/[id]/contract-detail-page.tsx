'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Contract } from '@/types';
import { CONTRACT_STATUS_COLORS } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, CalendarOff, Trash2, Loader2, FileText } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const currencyFmt = new Intl.NumberFormat('en-US');
const fmtCurrency = (amount: number) => currencyFmt.format(amount);
const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

// ─── Component ────────────────────────────────────────────────────────────────

export function ContractDetailPage() {
  const params = useParams();
  const router = useRouter();
  const contractId = params.id as string;
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Admin';
  const canManage = isAdmin || user?.role === 'Sales' || user?.role === 'Sales Manager';

  const [contract, setContract] = useState<Contract | null>(null);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // ─── Data Fetching ──────────────────────────────────────────────────────────

  const fetchContract = useCallback(async () => {
    try {
      const data = await apiFetch<Contract>(`/contracts/${contractId}`);
      setContract(data);
    } catch {
      toast.error('Failed to load contract');
      router.push('/contracts');
    } finally {
      setLoading(false);
    }
  }, [contractId, router]);

  useEffect(() => {
    fetchContract();
  }, [fetchContract]);

  // ─── Actions ────────────────────────────────────────────────────────────────

  async function handleCancel() {
    if (!contract) return;
    setFormLoading(true);
    try {
      const data = await apiFetch<Contract>(`/contracts/${contract.id}/cancel`, {
        method: 'POST',
      });
      toast.success('Contract cancelled');
      setCancelOpen(false);
      setContract(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel contract');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete() {
    if (!contract) return;
    setFormLoading(true);
    try {
      await apiFetch(`/contracts/${contract.id}`, {
        method: 'DELETE',
      });
      toast.success('Contract deleted');
      setDeleteOpen(false);
      router.push('/contracts');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete contract');
    } finally {
      setFormLoading(false);
    }
  }

  // ─── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-60 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!contract) return null;

  const unitCount = contract.units?.length || contract._count?.units || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/contracts">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <h2 className="text-2xl font-bold tracking-tight">{contract.contractNumber}</h2>
          <p className="text-muted-foreground">Contract details</p>
        </div>
        <Badge
          variant="outline"
          className={`text-xs ${CONTRACT_STATUS_COLORS[contract.status] || ''}`}
        >
          {contract.status}
        </Badge>
        {canManage && contract.status === 'draft' && (
          <div className="flex gap-2">
            <Button variant="destructive" size="sm" onClick={() => setCancelOpen(true)}>
              <CalendarOff className="w-4 h-4 mr-1" />
              Cancel
            </Button>
            {isAdmin && (
              <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="w-4 h-4 mr-1" />
                Delete
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Contract Info Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Contract Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Client</p>
              {contract.client ? (
                <div>
                  <Link
                    href={`/clients/${contract.client.id}`}
                    className="text-sm font-medium hover:underline"
                  >
                    {contract.client.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">{contract.client.phone}</p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No client</p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Reservation Source</p>
              {contract.reservation ? (
                <div>
                  <Link
                    href={`/reservations/${contract.reservation.id}`}
                    className="text-sm font-mono hover:underline"
                  >
                    {contract.reservation.reservationNumber}
                  </Link>
                  {contract.reservation.lead && (
                    <p className="text-xs text-muted-foreground">
                      Lead: {contract.reservation.lead.name}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Direct (no reservation)</p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Start Date</p>
              <p className="text-sm">{formatDate(contract.startDate)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">End Date</p>
              <p className="text-sm">{formatDate(contract.endDate)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Duration</p>
              <p className="text-sm">{contract.durationMonths} month(s)</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Status</p>
              <Badge
                variant="outline"
                className={`text-xs mt-1 ${CONTRACT_STATUS_COLORS[contract.status]}`}
              >
                {contract.status}
              </Badge>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Created</p>
              <p className="text-sm">{formatDate(contract.createdAt)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Last Updated</p>
              <p className="text-sm">{formatDate(contract.updatedAt)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pricing Totals Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Pricing Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Rent</span>
            <span className="font-mono font-medium">{fmtCurrency(contract.totalRent)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Services</span>
            <span className="font-mono font-medium">{fmtCurrency(contract.totalServices)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Marketing</span>
            <span className="font-mono font-medium">{fmtCurrency(contract.totalMarketing)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Insurance</span>
            <span className="font-mono font-medium">{fmtCurrency(contract.totalInsurance)}</span>
          </div>
          <Separator />
          <div className="flex justify-between font-bold text-lg">
            <span>Grand Total</span>
            <span className="font-mono">{fmtCurrency(contract.grandTotal)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Contract Units Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Contract Units ({unitCount})</CardTitle>
        </CardHeader>
        <CardContent>
          {contract.units && contract.units.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Unit</TableHead>
                    <TableHead className="text-xs text-right hidden sm:table-cell">Int. Area</TableHead>
                    <TableHead className="text-xs text-right hidden sm:table-cell">Ext. Area</TableHead>
                    <TableHead className="text-xs text-right hidden md:table-cell">Rent (Int)</TableHead>
                    <TableHead className="text-xs text-right hidden md:table-cell">Rent (Ext)</TableHead>
                    <TableHead className="text-xs text-right hidden lg:table-cell">Svc (Int)</TableHead>
                    <TableHead className="text-xs text-right hidden lg:table-cell">Svc (Ext)</TableHead>
                    <TableHead className="text-xs text-right hidden xl:table-cell">Marketing %</TableHead>
                    <TableHead className="text-xs text-right hidden xl:table-cell">Insurance</TableHead>
                    <TableHead className="text-xs text-right">Unit Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contract.units.map((cu) => (
                    <TableRow key={cu.id}>
                      <TableCell className="text-xs">
                        <span className="font-mono font-medium">{cu.unit?.unitCode || cu.unitId}</span>
                        <span className="text-muted-foreground ml-1 hidden sm:inline">{cu.unit?.unitName}</span>
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden sm:table-cell">
                        {cu.internalAreaSnapshot.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden sm:table-cell">
                        {cu.externalAreaSnapshot.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden md:table-cell">
                        {fmtCurrency(cu.rentPriceInternalSnapshot)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden md:table-cell">
                        {fmtCurrency(cu.rentPriceExternalSnapshot)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden lg:table-cell">
                        {fmtCurrency(cu.servicePriceInternalSnapshot)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden lg:table-cell">
                        {fmtCurrency(cu.servicePriceExternalSnapshot)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono hidden xl:table-cell">
                        {cu.marketingPercentageSnapshot}%
                      </TableCell>
                      <TableCell className="text-xs text-right hidden xl:table-cell">
                        <div className="text-xs text-muted-foreground">{cu.insuranceTypeSnapshot}</div>
                        <div className="font-mono">{fmtCurrency(cu.insuranceValueSnapshot)}</div>
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono font-medium">
                        {fmtCurrency(cu.unitTotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="py-8 text-center">
              <FileText className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No unit details available for this contract.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ─── Cancel AlertDialog ──────────────────────────────────────────────── */}
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Contract</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel contract{' '}
              <strong>{contract.contractNumber}</strong>? This will mark the contract
              as cancelled and release any held units.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancel}
              disabled={formLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Cancel Contract
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ─── Delete AlertDialog ──────────────────────────────────────────────── */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Contract</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete contract{' '}
              <strong>{contract.contractNumber}</strong>? This action cannot be undone.
              Only draft contracts can be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={formLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {formLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete Contract
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
