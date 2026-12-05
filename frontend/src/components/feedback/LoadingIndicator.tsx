import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface LoadingIndicatorProps {
  label?: string;
  variant?: 'inline' | 'panel';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const iconSizes = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

export function LoadingIndicator({
  label = 'Loading...',
  variant = 'inline',
  size = 'md',
  className,
}: LoadingIndicatorProps) {
  if (variant === 'panel') {
    return (
      <section
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={cn('rounded-2xl border border-border bg-surface p-6 shadow-card', className)}
      >
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2
            className={cn('animate-spin text-primary shrink-0', iconSizes[size])}
            aria-hidden="true"
          />
          <span className="text-sm font-medium">{label}</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="h-16 animate-pulse rounded-lg bg-muted" />
          <div className="h-16 animate-pulse rounded-lg bg-muted" />
          <div className="h-16 animate-pulse rounded-lg bg-muted" />
        </div>
      </section>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn('inline-flex items-center gap-2 text-muted-foreground', className)}
    >
      <Loader2
        className={cn('animate-spin text-primary shrink-0', iconSizes[size])}
        aria-hidden="true"
      />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
