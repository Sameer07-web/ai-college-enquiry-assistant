import { useId, type ComponentPropsWithRef } from 'react';
import { cn } from '@/utils/cn';

export type InputSize = 'sm' | 'md';

const sizeClasses: Record<InputSize, string> = {
  sm: 'h-8.5 px-3 text-xs',
  md: 'h-10 px-3.5 text-sm',
};

export interface InputProps extends Omit<ComponentPropsWithRef<'input'>, 'size'> {
  label?: string;
  hint?: string;
  error?: string;
  size?: InputSize;
}

export function Input({
  id,
  label,
  hint,
  error,
  size = 'md',
  className,
  required,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = error ? `${inputId}-error` : undefined;
  const hintId = !error && hint ? `${inputId}-hint` : undefined;
  const describedBy = errorId ?? hintId;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-foreground">
          {label}
          {required && (
            <span className="ml-0.5 text-destructive" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <input
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'w-full rounded-xl border bg-surface text-foreground shadow-2xs placeholder:text-muted-foreground/60',
          'transition-colors focus-visible:ring-3 focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60',
          error
            ? 'border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15'
            : 'border-border focus-visible:border-primary focus-visible:ring-primary/15',
          sizeClasses[size],
          className,
        )}
        {...props}
      />
      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {!error && hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
