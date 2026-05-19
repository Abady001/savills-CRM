'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth';
import type { Reservation } from '@/types';
import { RESERVATION_STATUS_COLORS } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, CalendarOff, Building2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

export function ReservationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const reservationId = params.id as string;
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Admin';
  const canManage = isAdmin || user?.role === 'Sales' || user?.role === 'Sales Manager';

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const fetchReservation = useCallback(async () => {
    try {
      const data = await apiFetch<Reservation>(`/reservations/${reservationId}`);
      setReservation(data);
    } catch {
      toast.error('Failed to load reservation');
      router.push('/reservations');
    } finally {
      setLoading(false);
    }
  }, [reservationId, router]);

  useEffect(() => {
    fetchReservation();
  }, [fetchReservation]);

  async function handleCancel() {
    if (!reservation) return;
    setFormLoading(true);
    try {
      const data = await apiFetch<Reservation>(`/reservations/${reservation.id}/cancel`, {
        method: 'POST',
      });
      toast.success('Reservation cancelled');
      setCancelOpen(false);
      setReservation(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel reservation');
    } finally {
      setFormLoading(false);
    }
  }

  const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-60 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!reservation) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/reservations">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <h2 className="text-2xl font-bold tracking-tight">{reservation.reservationNumber}</h2>
          <p className="text-muted-foreground">Reservation details</p>
        </div>
        <Badge
          variant="outline"
          className={`text-xs ${RESERVATION_STATUS_COLORS[reservation.status] || ''}`}
        >
          {reservation.status}
        </Badge>
        {canManage && reservation.status === 'active' && (
          <Button variant="destructive" size="sm" onClick={() => setCancelOpen(true)}>
            <CalendarOff className="w-4 h-4 mr-1" />
            Cancel
          </Button>
        )}
      </div>

      {/* Details Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Reservation Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Lead</p>
              {reservation.lead ? (
                <div>
                  <p className="text-sm">{reservation.lead.name}</p>
                  <p className="text-xs text-muted-foreground">{reservation.lead.phone}</p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No lead</p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Status</p>
              <Badge
                variant="outline"
                className={`text-xs mt-1 ${RESERVATION_STATUS_COLORS[reservation.status]}`}
              >
                {reservation.status}
              </Badge>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Start Date</p>
              <p className="text-sm">{formatDate(reservation.startDate)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Hold Until</p>
              <p className="text-sm">{formatDate(reservation.holdUntil)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Hold Period</p>
              <p className="text-sm">
                {formatDate(reservation.startDate)} &rarr; {formatDate(reservation.holdUntil)}
              </p>
            </div>
            {reservation.notes && (
              <div className="sm:col-span-2">
                <p className="text-sm font-medium text-muted-foreground">Notes</p>
                <p className="text-sm">{reservation.notes}</p>
              </div>
            )}
            <div>
              <p className="text-sm font-medium text-muted-foreground">Created By</p>
              <p className="text-sm">
                {reservation.creator?.name || 'Unknown'}
                <span className="text-xs text-muted-foreground ml-1">
                  ({reservation.creator?.email})
                </span>
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Created</p>
              <p className="text-sm">{formatDate(reservation.createdAt)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reserved Units */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Reserved Units ({reservation.units?.length || reservation._count?.units || 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {reservation.units && reservation.units.length > 0 ? (
            <div className="space-y-2">
              {reservation.units.map((ru) => (
                <div
                  key={ru.id}
                  className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center">
                      <Building2 className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-medium text-sm font-mono">
                        {ru.unit?.unitCode || ru.unitId}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {ru.unit?.unitName}
                        {ru.unit?.mall?.name ? ` · ${ru.unit.mall.name}` : ''}
                        {ru.unit?.floor ? ` · F${ru.unit.floor.floorNumber}` : ''}
                      </p>
                    </div>
                  </div>
                  {ru.unit && (
                    <Badge variant="outline" className="text-xs">
                      {ru.unit.status}
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-6">
              No unit details available for this reservation.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Cancel AlertDialog */}
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Reservation</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel reservation{' '}
              <strong>{reservation.reservationNumber}</strong>? Cancelled reservations no
              longer block units.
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
              Cancel Reservation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
