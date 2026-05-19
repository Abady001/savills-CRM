import { NextRequest } from 'next/server';
import { authenticateRequest, apiError, apiSuccess } from '@/lib/auth';
import { db } from '@/lib/db';

// GET /api/malls/[id]/floors
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;

  try {
    const { id } = await params;
    const mall = await db.mall.findUnique({ where: { id } });
    if (!mall) return apiError('Mall not found', 404);

    const floors = await db.floor.findMany({
      where: { mallId: id },
      orderBy: { floorNumber: 'asc' },
      include: {
        _count: { select: { units: true } },
      },
    });

    return apiSuccess(floors);
  } catch {
    return apiError('Failed to fetch floors', 500);
  }
}
