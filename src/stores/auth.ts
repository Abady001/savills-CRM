import { create } from 'zustand';
import type { User } from '@/types';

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

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (email: string, password: string) => {
    const res = await fetch(`/auth/login?XTransformPort=3001`, {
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
