import { useId, type ComponentPropsWithRef } from 'react';
import { cn } from '@/utils/cn';

export interface TextareaProps extends ComponentPropsWithRef<'textarea'> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Textarea({
  id,
  label,
  hint,
  error,
  rows = 4,
  className,
  required,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const errorId = error ? `${textareaId}-error` : undefined;
  const hintId = !error && hint ? `${textareaId}-hint` : undefined;
  const describedBy = errorId ?? hintId;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={textareaId} className="block text-xs font-semibold text-foreground">
          {label}
          {required && (
            <span className="ml-0.5 text-destructive" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-foreground shadow-2xs placeholder:text-muted-foreground/60',
          'transition-colors focus-visible:ring-3 focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60',
          error
            ? 'border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15'
            : 'border-border focus-visible:border-primary focus-visible:ring-primary/15',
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
