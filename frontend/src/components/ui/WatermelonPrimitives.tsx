import { motion, useReducedMotion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

/**
 * Watermelon UI-inspired interactive spotlight card adapted for Tailwind CSS v4
 * and Framer Motion (^15.0.2) with prefers-reduced-motion support.
 */
export function WatermelonSpotlightCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [coords, setCoords] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  return (
    <motion.div
      onMouseMove={(e) => {
        if (prefersReducedMotion) return;
        const rect = e.currentTarget.getBoundingClientRect();
        setCoords({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        });
      }}
      onMouseLeave={() => {
        setCoords((prev) => ({ ...prev, active: false }));
      }}
      whileHover={prefersReducedMotion ? undefined : { y: -3 }}
      transition={{ duration: 0.2 }}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-border/70 bg-white/90 p-6 shadow-sm transition-shadow hover:shadow-md',
        className,
      )}
    >
      {!prefersReducedMotion && coords.active && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px rounded-2xl opacity-100 transition-opacity duration-300"
          style={{
            background: `radial-gradient(280px circle at ${String(coords.x)}px ${String(coords.y)}px, rgba(112, 71, 235, 0.10), transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

export interface WatermelonTabItem {
  id: string;
  label: string;
}

/**
 * Watermelon UI-inspired animated pill tabs using Framer Motion layoutId.
 */
export function WatermelonAnimatedTabs({
  tabs,
  activeId,
  onChange,
  layoutGroupId = 'watermelon-tabs',
  className,
}: {
  tabs: readonly WatermelonTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  layoutGroupId?: string;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/80 bg-[var(--color-pale-lavender)]/60 p-1',
        className,
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => {
              onChange(tab.id);
            }}
            className={cn(
              'relative rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-violet)]',
              isActive
                ? 'text-white'
                : 'text-[var(--color-midnight-navy)]/75 hover:text-[var(--color-midnight-navy)]',
            )}
          >
            {isActive && (
              <motion.span
                layoutId={prefersReducedMotion ? undefined : layoutGroupId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-[var(--color-violet)] shadow-sm"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
