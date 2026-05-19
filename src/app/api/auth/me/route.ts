import { NextRequest } from 'next/server';
import { authenticateRequest, apiError, apiSuccess } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const result = await authenticateRequest(request);
  if ('error' in result) return result.error;

  return apiSuccess(result.user);
}
