// =============================================================================
// Property CRM - API Client
// =============================================================================
// Handles communication with the NestJS backend.
//
// SANDBOX: Requests route through the Caddy gateway (XTransformPort=3001).
//          This is a sandbox-specific transport workaround.
//
// PRODUCTION: Set NEXT_PUBLIC_API_URL to the NestJS backend URL (e.g.,
//             https://api.propertycrm.com). The XTransformPort parameter and
//             Caddy gateway are NOT used in production.
//             Example: NEXT_PUBLIC_API_URL=https://api.propertycrm.com
// =============================================================================

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

// Sandbox gateway transport (only active when no production URL is configured)
const SANDBOX_PORT = 3001;
const USE_SANDBOX_GATEWAY = !process.env.NEXT_PUBLIC_API_URL;

export interface ApiResponse<T> {
  data: T;
}

export interface ApiError {
  error: string;
  statusCode: number;
  details?: string;
  timestamp?: string;
  path?: string;
}

function buildUrl(path: string): string {
  if (USE_SANDBOX_GATEWAY) {
    // Sandbox: route through Caddy gateway to NestJS mini-service
    return `${API_BASE}${path}?XTransformPort=${SANDBOX_PORT}`;
  }
  // Production: direct URL to NestJS backend
  return `${API_BASE}${path}`;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('crm_token') : null;

  const url = buildUrl(path);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string> || {}),
  };

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = await res.json();

  if (!res.ok) {
    const err = data as ApiError;
    throw new Error(err.error || `Request failed: ${res.status}`);
  }

  // NestJS wraps all responses in { data: ... }
  if (data && typeof data === 'object' && 'data' in data) {
    return (data as ApiResponse<T>).data;
  }

  return data as T;
}
