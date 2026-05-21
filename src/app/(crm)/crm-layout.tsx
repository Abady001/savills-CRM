'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/stores/auth';
import { apiFetch } from '@/lib/api-client';
import type { User } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Building2,
  MapPin,
  LogOut,
  User as UserIcon,
  Loader2,
  Menu,
  X,
  Users,
  CalendarClock,
  Briefcase,
  FileText,
  ClipboardCheck,
  LayoutDashboard,
  Map,
} from 'lucide-react';

const navItems = [
  { href: '/dashboard',    label: 'Dashboard',    icon: LayoutDashboard },
  { href: '/properties',        label: 'Properties',         icon: Building2 },
  { href: '/units',        label: 'Units',         icon: MapPin },
  { href: '/floor-plans',  label: 'Floor Plans',   icon: Map },
  { href: '/leads',        label: 'Leads',         icon: Users },
  { href: '/reservations', label: 'Reservations',  icon: CalendarClock },
  { href: '/clients',      label: 'Clients',       icon: Briefcase },
  { href: '/contracts',    label: 'Contracts',     icon: FileText },
  { href: '/approvals',    label: 'Approvals',     icon: ClipboardCheck },
];

const ROLE_CLASS: Record<string, string> = {
  Admin:           'sam-role-admin',
  'Sales Manager': 'sam-role-sales-manager',
  Sales:           'sam-role-sales',
  Finance:         'sam-role-finance',
  Viewer:          'sam-role-viewer',
};

export function CrmLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isLoading, logout, restore, setUser } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    restore();
  }, [restore]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (isAuthenticated) {
      apiFetch<User>('/auth/me')
        .then(setUser)
        .catch(() => {
          logout();
          router.push('/login');
        });
    }
  }, [isAuthenticated, logout, router, setUser]);

  function handleLogout() {
    logout();
    router.push('/login');
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--sam-paper)' }}>
        <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--sam-text-muted)' }} />
      </div>
    );
  }

  if (!isAuthenticated) return null;

  const roleClass = user?.role ? (ROLE_CLASS[user.role] ?? 'sam-role-viewer') : 'sam-role-viewer';

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--sam-paper)' }}>
      {/* ── Skip to main content (keyboard-only) ─────────────────────────── */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:rounded-[8px] focus:text-[12px] focus:font-semibold focus:no-underline"
        style={{ backgroundColor: 'var(--sam-gold)', color: 'var(--sam-ink-navy)' }}
      >
        Skip to main content
      </a>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          style={{ backgroundColor: 'rgba(34,40,58,0.5)' }}
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Sidebar ──────────────────────────────────────────────────────── */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 flex flex-col transition-transform duration-150',
          'lg:translate-x-0 lg:static lg:z-auto',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
        style={{
          backgroundColor: 'var(--sam-ink-navy)',
          borderRight: '1px solid var(--sam-sidebar-border)',
        }}
      >
        {/* Brand lockup */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span
                className="text-[17px] font-bold tracking-tight"
                style={{ color: 'var(--sam-paper)' }}
              >
                SAM
              </span>
              <span
                className="text-[13px] font-semibold"
                style={{ color: 'rgba(247,246,242,0.7)' }}
              >
                Property CRM
              </span>
            </div>
            <p
              className="text-[10px] font-medium tracking-widest uppercase mt-0.5"
              style={{ color: 'rgba(247,246,242,0.3)', letterSpacing: '0.08em' }}
            >
              Contract Management
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden h-9 w-9"
            style={{ color: 'rgba(247,246,242,0.5)' }}
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Divider */}
        <div className="mx-5 mb-3 h-px" style={{ backgroundColor: 'var(--sam-sidebar-border)' }} />

        <ScrollArea className="flex-1 px-3 py-1">
          <nav aria-label="Main navigation" className="space-y-0.5">
            {navItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== '/properties' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  aria-current={isActive ? 'page' : undefined}
                  className="sam-nav-item flex items-center gap-3 px-3 py-2 text-[13px] font-medium"
                >
                  {/* Active indicator dot — visual-only, hidden from AT */}
                  <span
                    aria-hidden="true"
                    className="shrink-0 w-1 h-1 rounded-full"
                    style={{
                      backgroundColor: 'var(--sam-gold)',
                      opacity: isActive ? 1 : 0,
                      transition: 'opacity 150ms ease',
                    }}
                  />
                  <item.icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </ScrollArea>

        {/* User footer */}
        <div
          className="mx-3 mb-3 rounded-[10px] p-3"
          style={{ backgroundColor: 'var(--sam-ink-navy-deep)', border: '1px solid var(--sam-sidebar-border)' }}
        >
          <div className="flex items-center gap-2.5 mb-2.5">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'rgba(247,246,242,0.1)' }}
              aria-hidden="true"
            >
              <UserIcon className="w-3.5 h-3.5" style={{ color: 'rgba(247,246,242,0.6)' }} />
            </div>
            <div className="flex-1 min-w-0">
              <p
                className="text-[12px] font-semibold truncate leading-tight"
                style={{ color: 'var(--sam-paper)' }}
              >
                {user?.name}
              </p>
              <p
                className="text-[10px] truncate leading-tight mt-0.5"
                style={{ color: 'rgba(247,246,242,0.4)' }}
              >
                {user?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide ${roleClass}`}
            >
              {user?.role}
            </span>
            <button
              onClick={handleLogout}
              className="sam-logout-btn flex items-center gap-1.5 text-[11px] font-medium"
            >
              <LogOut className="w-3 h-3" aria-hidden="true" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main content area ─────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header
          className="sticky top-0 z-30 lg:hidden px-4 py-3 flex items-center gap-3 border-b"
          style={{
            backgroundColor: 'var(--sam-surface)',
            borderColor: 'var(--sam-border)',
          }}
        >
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Open navigation"
            onClick={() => setSidebarOpen(true)}
            style={{ color: 'var(--sam-text-muted)' }}
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </Button>
          <div className="flex-1">
            <span
              className="text-[14px] font-semibold"
              style={{ color: 'var(--sam-text-strong)' }}
            >
              SAM Property CRM
            </span>
          </div>
          <span
            className="text-[10px] font-semibold tracking-widest uppercase rounded-full px-2 py-0.5"
            aria-label="UAT environment — staging, not production"
            style={{
              backgroundColor: 'var(--sam-surface-muted)',
              color: 'var(--sam-text-muted)',
              border: '1px solid var(--sam-border)',
            }}
          >
            UAT
          </span>
        </header>

        <main id="main-content" className="flex-1 p-4 lg:p-6 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
