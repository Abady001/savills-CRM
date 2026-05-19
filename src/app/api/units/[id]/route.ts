import { NextRequest } from 'next/server';
import { authenticateRequest, requireAdmin, apiError, apiSuccess } from '@/lib/auth';
import { db } from '@/lib/db';
import { z } from 'zod';

const VALID_STATUSES = ['Available', 'Negotiation', 'Hold', 'Contracted', 'Unrentable'];
const VALID_INSURANCE_TYPES = ['Fixed value', 'Percentage of rent'];

const unitUpdateSchema = z.object({
  floorId: z.string().nullable().optional(),
  unitName: z.string().min(1, 'Unit name is required').optional(),
  unitNumber: z.string().min(1, 'Unit number is required').optional(),
  unitCode: z.string().min(1, 'Unit code is required').max(50).optional(),
  internalArea: z.number().min(0, 'Internal area cannot be negative').optional(),
  externalArea: z.number().min(0, 'External area cannot be negative').optional(),
  rentPriceInternal: z.number().min(0, 'Rent price (internal) cannot be negative').optional(),
  rentPriceExternal: z.number().min(0, 'Rent price (external) cannot be negative').optional(),
  servicePriceInternal: z.number().min(0, 'Service price (internal) cannot be negative').optional(),
  servicePriceExternal: z.number().min(0, 'Service price (external) cannot be negative').optional(),
  marketingPercentage: z.number().min(0, 'Marketing percentage cannot be negative').optional(),
  insuranceType: z.enum(VALID_INSURANCE_TYPES).optional(),
  insuranceValue: z.number().min(0, 'Insurance value cannot be negative').optional(),
  status: z.enum(VALID_STATUSES).optional(),
});

// GET /api/units/[id]
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;

  try {
    const { id } = await params;
    const unit = await db.unit.findUnique({
      where: { id },
      include: {
        mall: { select: { id: true, name: true, code: true, hasFloors: true } },
        floor: { select: { id: true, name: true, floorNumber: true } },
      },
    });

    if (!unit) return apiError('Unit not found', 404);

    return apiSuccess(unit);
  } catch {
    return apiError('Failed to fetch unit', 500);
  }
}

// PATCH /api/units/[id] (Admin only)
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;
  if (!requireAdmin(result.user.role)) return apiError('Forbidden - Admin only', 403);

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = unitUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }

    const existing = await db.unit.findUnique({
      where: { id },
      include: { mall: { select: { id: true, hasFloors: true } } },
    });
    if (!existing) return apiError('Unit not found', 404);

    const data = parsed.data;

    // Validate floor rules
    if (existing.mall.hasFloors && data.floorId !== undefined && data.floorId === null) {
      return apiError('Floor is required for malls with floors enabled', 400);
    }
    if (!existing.mall.hasFloors && data.floorId) {
      return apiError('Floor cannot be assigned to malls without floors', 400);
    }

    if (data.floorId) {
      const floor = await db.floor.findUnique({ where: { id: data.floorId } });
      if (!floor) return apiError('Floor not found', 404);
      if (floor.mallId !== existing.mallId) {
        return apiError('Floor does not belong to the same mall as the unit', 400);
      }
    }

    // Check unique unit code within mall if being updated
    if (data.unitCode) {
      const conflict = await db.unit.findFirst({
        where: { mallId: existing.mallId, unitCode: data.unitCode.toUpperCase(), id: { not: id } },
      });
      if (conflict) return apiError('Unit code already exists in this mall', 409);
    }

    const unit = await db.unit.update({
      where: { id },
      data: {
        ...(data.floorId !== undefined && { floorId: data.floorId }),
        ...(data.unitName && { unitName: data.unitName }),
        ...(data.unitNumber && { unitNumber: data.unitNumber }),
        ...(data.unitCode && { unitCode: data.unitCode.toUpperCase() }),
        ...(data.internalArea !== undefined && { internalArea: data.internalArea }),
        ...(data.externalArea !== undefined && { externalArea: data.externalArea }),
        ...(data.rentPriceInternal !== undefined && { rentPriceInternal: data.rentPriceInternal }),
        ...(data.rentPriceExternal !== undefined && { rentPriceExternal: data.rentPriceExternal }),
        ...(data.servicePriceInternal !== undefined && { servicePriceInternal: data.servicePriceInternal }),
        ...(data.servicePriceExternal !== undefined && { servicePriceExternal: data.servicePriceExternal }),
        ...(data.marketingPercentage !== undefined && { marketingPercentage: data.marketingPercentage }),
        ...(data.insuranceType && { insuranceType: data.insuranceType }),
        ...(data.insuranceValue !== undefined && { insuranceValue: data.insuranceValue }),
        ...(data.status && { status: data.status }),
      },
      include: {
        mall: { select: { id: true, name: true, code: true } },
        floor: { select: { id: true, name: true, floorNumber: true } },
      },
    });

    return apiSuccess(unit);
  } catch {
    return apiError('Failed to update unit', 500);
  }
}

// DELETE /api/units/[id] (Admin only)
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;
  if (!requireAdmin(result.user.role)) return apiError('Forbidden - Admin only', 403);

  try {
    const { id } = await params;
    const existing = await db.unit.findUnique({ where: { id } });
    if (!existing) return apiError('Unit not found', 404);

    await db.unit.delete({ where: { id } });
    return apiSuccess({ message: 'Unit deleted successfully' });
  } catch {
    return apiError('Failed to delete unit', 500);
  }
}
