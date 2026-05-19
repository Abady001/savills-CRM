import { create } from 'zustand';
import type { User, LoginResponse } from '@/types';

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
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Login failed');
    }

    const loginRes = data as LoginResponse;
    set({
      user: loginRes.user,
      token: loginRes.token,
      isAuthenticated: true,
      isLoading: false,
    });

    if (typeof window !== 'undefined') {
      localStorage.setItem('crm_token', loginRes.token);
      localStorage.setItem('crm_user', JSON.stringify(loginRes.user));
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
