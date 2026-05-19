import { NextRequest } from 'next/server';
import { authenticateRequest, requireAdmin, apiError, apiSuccess } from '@/lib/auth';
import { db } from '@/lib/db';
import { z } from 'zod';

const mallCreateSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  code: z.string().min(1, 'Code is required').max(20),
  address: z.string().min(1, 'Address is required'),
  description: z.string().optional().nullable(),
  hasFloors: z.boolean().default(true),
});

const mallUpdateSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  code: z.string().min(1, 'Code is required').max(20).optional(),
  address: z.string().min(1, 'Address is required').optional(),
  description: z.string().optional().nullable(),
  hasFloors: z.boolean().optional(),
});

// GET /api/malls - List all malls
export async function GET(request: NextRequest) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;

  try {
    const malls = await db.mall.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { floors: true, units: true },
        },
      },
    });

    return apiSuccess(malls);
  } catch {
    return apiError('Failed to fetch malls', 500);
  }
}

// POST /api/malls - Create mall (Admin only)
export async function POST(request: NextRequest) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;
  if (!requireAdmin(result.user.role)) return apiError('Forbidden - Admin only', 403);

  try {
    const body = await request.json();
    const parsed = mallCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }

    // Check unique code
    const existing = await db.mall.findUnique({ where: { code: parsed.data.code.toUpperCase() } });
    if (existing) {
      return apiError('Mall code already exists', 409);
    }

    const mall = await db.mall.create({
      data: {
        name: parsed.data.name,
        code: parsed.data.code.toUpperCase(),
        address: parsed.data.address,
        description: parsed.data.description,
        hasFloors: parsed.data.hasFloors,
      },
    });

    return apiSuccess(mall, 201);
  } catch {
    return apiError('Failed to create mall', 500);
  }
}
