import type { ReactNode } from 'react';
import { MotionReveal } from '@/components/motion/MotionPrimitives';
import { cn } from '@/utils/cn';

export interface PageHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  badge,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <MotionReveal
      className={cn(
        'flex flex-col gap-4 rounded-3xl border border-[var(--color-violet)]/15 bg-hero-mesh p-6 shadow-sm sm:flex-row sm:items-start sm:justify-between sm:p-8',
        className,
      )}
    >
      <div className="min-w-0 space-y-2">
        {(eyebrow || badge) && (
          <div className="flex flex-wrap items-center gap-2">
            {eyebrow && (
              <span className="inline-flex items-center rounded-full border border-[var(--color-violet)]/20 bg-white/80 px-3 py-0.5 text-xs font-semibold text-[var(--color-royal-purple)]">
                {eyebrow}
              </span>
            )}
            {badge}
          </div>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--color-midnight-navy)] sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {description}
          </p>
        )}
      </div>

      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </MotionReveal>
  );
}
