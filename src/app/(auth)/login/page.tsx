import type { Metadata } from 'next';
import { LoginCard } from './login-card';
import { ExecutiveLoginBackground } from '@/components/auth/ExecutiveLoginBackground';

export const metadata: Metadata = {
  title: 'Sign In — SAM Property CRM',
  description: 'Sign in to SAM Company Property CRM Contract Management Platform',
};

export default function LoginPage() {
  return (
    <div
      className="relative min-h-screen flex items-center justify-center px-4 overflow-hidden"
      style={{ backgroundColor: 'var(--sam-ink-navy-deep)' }}
    >
      <ExecutiveLoginBackground />
      <div className="relative z-10">
        <LoginCard />
      </div>
    </div>
  );
}
