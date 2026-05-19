import { NextRequest } from 'next/server';
import { authenticateRequest, requireAdmin, apiError, apiSuccess } from '@/lib/auth';
import { db } from '@/lib/db';
import { z } from 'zod';

const mallUpdateSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  code: z.string().min(1, 'Code is required').max(20).optional(),
  address: z.string().min(1, 'Address is required').optional(),
  description: z.string().optional().nullable(),
  hasFloors: z.boolean().optional(),
});

// GET /api/malls/[id]
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;

  try {
    const { id } = await params;
    const mall = await db.mall.findUnique({
      where: { id },
      include: {
        floors: { orderBy: { floorNumber: 'asc' } },
        units: {
          include: { floor: { select: { id: true, name: true, floorNumber: true } } },
          orderBy: { unitCode: 'asc' },
        },
        _count: { select: { floors: true, units: true } },
      },
    });

    if (!mall) return apiError('Mall not found', 404);

    return apiSuccess(mall);
  } catch {
    return apiError('Failed to fetch mall', 500);
  }
}

// PATCH /api/malls/[id] (Admin only)
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;
  if (!requireAdmin(result.user.role)) return apiError('Forbidden - Admin only', 403);

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = mallUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }

    const existing = await db.mall.findUnique({ where: { id } });
    if (!existing) return apiError('Mall not found', 404);

    // Check unique code if being updated
    if (parsed.data.code) {
      const codeConflict = await db.mall.findFirst({
        where: { code: parsed.data.code.toUpperCase(), id: { not: id } },
      });
      if (codeConflict) return apiError('Mall code already exists', 409);
    }

    const mall = await db.mall.update({
      where: { id },
      data: {
        ...(parsed.data.name && { name: parsed.data.name }),
        ...(parsed.data.code && { code: parsed.data.code.toUpperCase() }),
        ...(parsed.data.address && { address: parsed.data.address }),
        ...(parsed.data.description !== undefined && { description: parsed.data.description }),
        ...(parsed.data.hasFloors !== undefined && { hasFloors: parsed.data.hasFloors }),
      },
    });

    return apiSuccess(mall);
  } catch {
    return apiError('Failed to update mall', 500);
  }
}

// DELETE /api/malls/[id] (Admin only)
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;
  if (!requireAdmin(result.user.role)) return apiError('Forbidden - Admin only', 403);

  try {
    const { id } = await params;
    const mall = await db.mall.findUnique({
      where: { id },
      include: {
        _count: { select: { floors: true, units: true } },
      },
    });

    if (!mall) return apiError('Mall not found', 404);

    if (mall._count.floors > 0) {
      return apiError('Cannot delete mall with existing floors. Delete all floors first.', 400);
    }

    if (mall._count.units > 0) {
      return apiError('Cannot delete mall with existing units. Delete all units first.', 400);
    }

    await db.mall.delete({ where: { id } });
    return apiSuccess({ message: 'Mall deleted successfully' });
  } catch {
    return apiError('Failed to delete mall', 500);
  }
}
