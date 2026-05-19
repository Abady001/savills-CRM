import { NextRequest } from 'next/server';
import { authenticateRequest, requireAdmin, apiError, apiSuccess } from '@/lib/auth';
import { db } from '@/lib/db';
import { z } from 'zod';

const VALID_STATUSES = ['Available', 'Negotiation', 'Hold', 'Contracted', 'Unrentable'];
const VALID_INSURANCE_TYPES = ['Fixed value', 'Percentage of rent'];

const unitCreateSchema = z.object({
  mallId: z.string().min(1, 'Mall ID is required'),
  floorId: z.string().nullable().optional(),
  unitName: z.string().min(1, 'Unit name is required'),
  unitNumber: z.string().min(1, 'Unit number is required'),
  unitCode: z.string().min(1, 'Unit code is required').max(50),
  internalArea: z.number().min(0, 'Internal area cannot be negative').default(0),
  externalArea: z.number().min(0, 'External area cannot be negative').default(0),
  rentPriceInternal: z.number().min(0, 'Rent price (internal) cannot be negative').default(0),
  rentPriceExternal: z.number().min(0, 'Rent price (external) cannot be negative').default(0),
  servicePriceInternal: z.number().min(0, 'Service price (internal) cannot be negative').default(0),
  servicePriceExternal: z.number().min(0, 'Service price (external) cannot be negative').default(0),
  marketingPercentage: z.number().min(0, 'Marketing percentage cannot be negative').default(0),
  insuranceType: z.enum(VALID_INSURANCE_TYPES).default('Fixed value'),
  insuranceValue: z.number().min(0, 'Insurance value cannot be negative').default(0),
  status: z.enum(VALID_STATUSES).default('Available'),
});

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

// GET /api/units - List units with filters
export async function GET(request: NextRequest) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;

  try {
    const { searchParams } = new URL(request.url);
    const mallId = searchParams.get('mallId');
    const floorId = searchParams.get('floorId');
    const status = searchParams.get('status');

    const where: Record<string, unknown> = {};

    if (mallId) where.mallId = mallId;
    if (floorId) where.floorId = floorId;
    if (status) where.status = status;

    const units = await db.unit.findMany({
      where,
      include: {
        mall: { select: { id: true, name: true, code: true } },
        floor: { select: { id: true, name: true, floorNumber: true } },
      },
      orderBy: { unitCode: 'asc' },
    });

    return apiSuccess(units);
  } catch {
    return apiError('Failed to fetch units', 500);
  }
}

// POST /api/units (Admin only)
export async function POST(request: NextRequest) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;
  if (!requireAdmin(result.user.role)) return apiError('Forbidden - Admin only', 403);

  try {
    const body = await request.json();
    const parsed = unitCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }

    const data = parsed.data;

    // Validate mall exists
    const mall = await db.mall.findUnique({ where: { id: data.mallId } });
    if (!mall) return apiError('Mall not found', 404);

    // Validate floor rules
    if (mall.hasFloors && !data.floorId) {
      return apiError('Floor is required for malls with floors enabled', 400);
    }

    if (!mall.hasFloors && data.floorId) {
      return apiError('Floor cannot be assigned to malls without floors', 400);
    }

    if (data.floorId) {
      // Validate floor belongs to the same mall
      const floor = await db.floor.findUnique({ where: { id: data.floorId } });
      if (!floor) return apiError('Floor not found', 404);
      if (floor.mallId !== data.mallId) {
        return apiError('Floor does not belong to the specified mall', 400);
      }
    }

    // Check unique unit code within mall
    const existingUnit = await db.unit.findFirst({
      where: { mallId: data.mallId, unitCode: data.unitCode.toUpperCase() },
    });
    if (existingUnit) {
      return apiError('Unit code already exists in this mall', 409);
    }

    const unit = await db.unit.create({
      data: {
        mallId: data.mallId,
        floorId: data.floorId || null,
        unitName: data.unitName,
        unitNumber: data.unitNumber,
        unitCode: data.unitCode.toUpperCase(),
        internalArea: data.internalArea,
        externalArea: data.externalArea,
        rentPriceInternal: data.rentPriceInternal,
        rentPriceExternal: data.rentPriceExternal,
        servicePriceInternal: data.servicePriceInternal,
        servicePriceExternal: data.servicePriceExternal,
        marketingPercentage: data.marketingPercentage,
        insuranceType: data.insuranceType,
        insuranceValue: data.insuranceValue,
        status: data.status,
      },
      include: {
        mall: { select: { id: true, name: true, code: true } },
        floor: { select: { id: true, name: true, floorNumber: true } },
      },
    });

    return apiSuccess(unit, 201);
  } catch {
    return apiError('Failed to create unit', 500);
  }
}
