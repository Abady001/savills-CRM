import { NextRequest } from 'next/server';
import { authenticateRequest, requireAdmin, apiError, apiSuccess } from '@/lib/auth';
import { db } from '@/lib/db';
import { z } from 'zod';

const floorUpdateSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  floorNumber: z.number().int().min(-10, 'Floor number must be an integer').optional(),
});

// PATCH /api/floors/[id] (Admin only)
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;
  if (!requireAdmin(result.user.role)) return apiError('Forbidden - Admin only', 403);

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = floorUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }

    const existing = await db.floor.findUnique({ where: { id } });
    if (!existing) return apiError('Floor not found', 404);

    // Check unique floor number within mall if being updated
    if (parsed.data.floorNumber !== undefined) {
      const conflict = await db.floor.findFirst({
        where: { mallId: existing.mallId, floorNumber: parsed.data.floorNumber, id: { not: id } },
      });
      if (conflict) return apiError('Floor number already exists in this mall', 409);
    }

    const floor = await db.floor.update({
      where: { id },
      data: {
        ...(parsed.data.name && { name: parsed.data.name }),
        ...(parsed.data.floorNumber !== undefined && { floorNumber: parsed.data.floorNumber }),
      },
    });

    return apiSuccess(floor);
  } catch {
    return apiError('Failed to update floor', 500);
  }
}

// DELETE /api/floors/[id] (Admin only)
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;
  if (!requireAdmin(result.user.role)) return apiError('Forbidden - Admin only', 403);

  try {
    const { id } = await params;
    const floor = await db.floor.findUnique({
      where: { id },
      include: { _count: { select: { units: true } } },
    });

    if (!floor) return apiError('Floor not found', 404);

    if (floor._count.units > 0) {
      return apiError('Cannot delete floor with existing units. Delete or reassign all units first.', 400);
    }

    await db.floor.delete({ where: { id } });
    return apiSuccess({ message: 'Floor deleted successfully' });
  } catch {
    return apiError('Failed to delete floor', 500);
  }
}
