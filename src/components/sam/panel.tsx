import { cn } from '@/lib/utils';

interface PanelProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  title?: string;
  actions?: React.ReactNode;
}

export function Panel({ children, className, padding = 'md', title, actions }: PanelProps) {
  const padClass = {
    none: '',
    sm: 'p-3',
    md: 'p-4',
    lg: 'p-6',
  }[padding];

  return (
    <div className={cn('sam-panel overflow-hidden', className)}>
      {(title || actions) && (
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: 'var(--sam-divider)', backgroundColor: 'var(--sam-surface)' }}
        >
          {title && (
            <h2
              className="text-[15px] font-semibold"
              style={{ color: 'var(--sam-text-strong)' }}
            >
              {title}
            </h2>
          )}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn(padClass)}>{children}</div>
    </div>
  );
}

export function PanelSection({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn('px-4 py-3 border-b last:border-b-0', className)}
      style={{ borderColor: 'var(--sam-divider)' }}
    >
      {children}
    </div>
  );
}
