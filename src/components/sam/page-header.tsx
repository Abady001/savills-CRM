import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  badge?: string;
  className?: string;
}

export function PageHeader({ title, description, actions, badge, className }: PageHeaderProps) {
  return (
    <div className={cn('flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4', className)}>
      <div className="space-y-0.5">
        <div className="flex items-center gap-2.5">
          <h1
            className="text-[22px] font-semibold leading-tight tracking-tight"
            style={{ color: 'var(--sam-text-strong)', letterSpacing: '-0.01em' }}
          >
            {title}
          </h1>
          {badge && (
            <span
              className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-widest uppercase"
              style={{
                backgroundColor: 'var(--sam-surface-muted)',
                borderColor: 'var(--sam-border)',
                color: 'var(--sam-text-muted)',
              }}
            >
              {badge}
            </span>
          )}
        </div>
        {description && (
          <p className="text-[13px]" style={{ color: 'var(--sam-text-muted)' }}>
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
