import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('py-14 px-6', className)}>
      <div className="max-w-xs">
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center mb-4"
          style={{
            backgroundColor: 'var(--sam-surface-muted)',
            border: '1px solid var(--sam-border)',
          }}
        >
          <Icon className="w-5 h-5" style={{ color: 'var(--sam-text-muted)' }} />
        </div>
        <h3
          className="text-[14px] font-semibold mb-1"
          style={{ color: 'var(--sam-text-strong)' }}
        >
          {title}
        </h3>
        {description && (
          <p className="text-[13px]" style={{ color: 'var(--sam-text-muted)' }}>
            {description}
          </p>
        )}
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
}
