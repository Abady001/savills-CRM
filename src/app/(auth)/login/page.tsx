import type { Metadata } from 'next';
import { LoginCard } from './login-card';

export const metadata: Metadata = {
  title: 'Login - Mall CRM',
  description: 'Sign in to Mall CRM Contract Management',
};

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4">
      <LoginCard />
    </div>
  );
}
