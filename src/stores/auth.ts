import { create } from 'zustand';
import type { User } from '@/types';

// ─── API URL configuration ───────────────────────────────────────────────────
// SANDBOX: Uses Caddy gateway (XTransformPort=3001) for routing
// PRODUCTION: Set NEXT_PUBLIC_API_URL env var (e.g., https://api.propertycrm.com)
const API_BASE = typeof window !== 'undefined'
  ? (process.env.NEXT_PUBLIC_API_URL || '')
  : '';
const USE_SANDBOX = !process.env.NEXT_PUBLIC_API_URL;

function apiUrl(path: string): string {
  if (USE_SANDBOX) {
    return `${path}?XTransformPort=3001`;
  }
  return `${API_BASE}${path}`;
}

// ─── Types ───────────────────────────────────────────────────────────────────

interface LoginData {
  accessToken: string;
  user: User;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  restore: () => void;
  setUser: (user: User) => void;
}

// ─── Contract: POST /auth/login response ─────────────────────────────────────
// Success (200): { data: { accessToken: string, user: User } }
// Error:        { error: string, statusCode: number, details?: string }

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (email: string, password: string) => {
    const res = await fetch(apiUrl('/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const json = await res.json();

    if (!res.ok) {
      throw new Error(json.error || 'Login failed');
    }

    // NestJS wraps in { data: { accessToken, user } }
    const loginData: LoginData = json.data;

    set({
      user: loginData.user,
      token: loginData.accessToken,
      isAuthenticated: true,
      isLoading: false,
    });

    if (typeof window !== 'undefined') {
      localStorage.setItem('crm_token', loginData.accessToken);
      localStorage.setItem('crm_user', JSON.stringify(loginData.user));
    }
  },

  logout: () => {
    set({ user: null, token: null, isAuthenticated: false, isLoading: false });
    if (typeof window !== 'undefined') {
      localStorage.removeItem('crm_token');
      localStorage.removeItem('crm_user');
    }
  },

  restore: () => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('crm_token');
      const userStr = localStorage.getItem('crm_user');
      if (token && userStr) {
        try {
          const user = JSON.parse(userStr) as User;
          set({ user, token, isAuthenticated: true, isLoading: false });
          return;
        } catch {
          // Invalid stored data
        }
      }
    }
    set({ isLoading: false });
  },

  setUser: (user: User) => {
    set({ user });
    if (typeof window !== 'undefined') {
      localStorage.setItem('crm_user', JSON.stringify(user));
    }
  },
}));
