import { NextRequest } from 'next/server';
import { authenticateRequest, requireAdmin, apiError, apiSuccess } from '@/lib/auth';
import { db } from '@/lib/db';
import { z } from 'zod';

const floorCreateSchema = z.object({
  mallId: z.string().min(1, 'Mall ID is required'),
  name: z.string().min(1, 'Name is required'),
  floorNumber: z.number().int().min(-10, 'Floor number is required'),
});

const floorUpdateSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  floorNumber: z.number().int().min(-10, 'Floor number must be an integer').optional(),
});

// POST /api/floors (Admin only)
export async function POST(request: NextRequest) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;
  if (!requireAdmin(result.user.role)) return apiError('Forbidden - Admin only', 403);

  try {
    const body = await request.json();
    const parsed = floorCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }

    const { mallId, name, floorNumber } = parsed.data;

    // Check mall exists and has floors enabled
    const mall = await db.mall.findUnique({ where: { id: mallId } });
    if (!mall) return apiError('Mall not found', 404);
    if (!mall.hasFloors) return apiError('Cannot create floors for this mall (has_floors is false)', 400);

    // Check unique floor number within mall
    const existingFloor = await db.floor.findFirst({
      where: { mallId, floorNumber },
    });
    if (existingFloor) {
      return apiError('Floor number already exists in this mall', 409);
    }

    const floor = await db.floor.create({
      data: { mallId, name, floorNumber },
    });

    return apiSuccess(floor, 201);
  } catch {
    return apiError('Failed to create floor', 500);
  }
}
