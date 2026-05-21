'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Eye, EyeOff, Building2 } from 'lucide-react';

export function LoginCard() {
  const router = useRouter();
  const { login } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      router.push('/properties');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="w-full max-w-[400px] rounded-[12px] overflow-hidden"
      style={{
        backgroundColor: 'var(--sam-surface)',
        border: '1px solid var(--sam-border)',
      }}
    >
      <div
        className="px-8 pt-8 pb-6 relative"
        style={{ backgroundColor: 'var(--sam-ink-navy)' }}
      >
        <div
          className="absolute bottom-0 left-8 w-6 h-0.5"
          style={{ backgroundColor: 'var(--sam-gold)' }}
        />
        <div className="flex items-center gap-3 mb-1">
          <div
            className="w-10 h-10 rounded-[8px] flex items-center justify-center"
            style={{ backgroundColor: 'rgba(247,246,242,0.08)', border: '1px solid rgba(247,246,242,0.12)' }}
          >
            <Building2 className="w-5 h-5" style={{ color: 'var(--sam-paper)' }} />
          </div>
          <div>
            <h1
              className="text-[24px] font-bold leading-tight tracking-tight"
              style={{ color: 'var(--sam-paper)', letterSpacing: '-0.02em' }}
            >
              SAM
            </h1>
            <span
              className="text-[12px] font-medium"
              style={{ color: 'rgba(247,246,242,0.5)' }}
            >
              Property CRM
            </span>
          </div>
        </div>
        <p
          className="text-[11px] mt-2"
          style={{ color: 'rgba(247,246,242,0.35)' }}
        >
          Contract Management Platform
        </p>
      </div>

      <div className="px-8 py-6">
        <p
          className="text-[14px] font-semibold mb-5"
          style={{ color: 'var(--sam-text-strong)' }}
        >
          Sign in to continue
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-[8px] border border-red-300 bg-red-50 px-3 py-2 text-[12px] text-red-800"
            >
              {error}
            </div>
          )}

          <div className="mb-4">
            <Label
              htmlFor="email"
              className="mb-1.5 block text-[11px] font-semibold tracking-wide uppercase"
              style={{ color: 'var(--sam-text-muted)' }}
            >
              Email
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="you@samcompany.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              disabled={loading}
              className="h-10 text-[13px]"
            />
          </div>

          <div className="mb-4">
            <Label
              htmlFor="password"
              className="mb-1.5 block text-[11px] font-semibold tracking-wide uppercase"
              style={{ color: 'var(--sam-text-muted)' }}
            >
              Password
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                disabled={loading}
                className="pr-10 h-10 text-[13px]"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                style={{ color: 'var(--sam-text-muted)' }}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            className="w-full mt-2 h-10 text-[13px] font-semibold"
            disabled={loading}
            style={{ backgroundColor: 'var(--sam-ink-navy)', color: 'var(--sam-paper)' }}
          >
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Sign In
          </Button>
        </form>

        <p className="text-[10px] text-center mt-5" style={{ color: 'var(--sam-text-muted)' }}>
          Internal Use Only &bull; UAT Environment
        </p>
      </div>
    </div>
  );
}
