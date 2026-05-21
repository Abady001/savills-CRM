import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  className?: string;
}

interface PrimaryKpiCardProps {
  label: string;
  value: string;
  subLabel?: string;
  className?: string;
}

export function KpiCard({ label, value, icon: Icon, className }: KpiCardProps) {
  return (
    <div
      className={cn('sam-panel flex items-start gap-3 p-4', className)}
    >
      <div
        className="shrink-0 w-8 h-8 rounded-[8px] flex items-center justify-center"
        style={{ backgroundColor: 'var(--sam-surface-muted)', border: '1px solid var(--sam-border)' }}
      >
        <Icon className="w-4 h-4" style={{ color: 'var(--sam-text-muted)' }} />
      </div>
      <div className="flex-1 min-w-0">
        <p
          className="text-[11px] font-semibold uppercase tracking-widest truncate"
          style={{ color: 'var(--sam-text-muted)' }}
        >
          {label}
        </p>
        <p
          className="text-[22px] font-semibold leading-tight tabular-nums mt-0.5"
          style={{ color: 'var(--sam-text-strong)', letterSpacing: '-0.01em' }}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

export function PrimaryKpiCard({ label, value, subLabel, className }: PrimaryKpiCardProps) {
  return (
    <div
      className={cn('sam-panel p-5', className)}
      style={{ backgroundColor: 'var(--sam-ink-navy)' }}
    >
      <p
        className="text-[11px] font-semibold uppercase tracking-widest"
        style={{ color: 'rgba(247,246,242,0.55)' }}
      >
        {label}
      </p>
      <p
        className="text-[32px] font-bold leading-tight tabular-nums mt-1"
        style={{ color: 'var(--sam-paper)', letterSpacing: '-0.015em' }}
      >
        {value}
      </p>
      {subLabel && (
        <p
          className="text-[12px] mt-1.5"
          style={{ color: 'rgba(247,246,242,0.45)' }}
        >
          {subLabel}
        </p>
      )}
      <div
        className="mt-4 h-px"
        style={{ backgroundColor: 'rgba(242,194,0,0.3)' }}
      />
      <div
        className="mt-2.5 h-0.5 rounded-full"
        style={{ width: '32px', backgroundColor: 'var(--sam-gold)' }}
      />
    </div>
  );
}
