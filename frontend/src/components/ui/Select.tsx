import { ChevronDown } from 'lucide-react';
import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type SelectSize = 'sm' | 'md';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

const sizeClasses: Record<SelectSize, string> = {
  sm: 'h-8.5 pl-3 pr-8 text-xs',
  md: 'h-10 pl-3.5 pr-9 text-sm',
};

export interface SelectProps extends Omit<ComponentPropsWithRef<'select'>, 'size'> {
  label?: string;
  hint?: string;
  error?: string;
  placeholder?: string;
  options?: readonly SelectOption[];
  size?: SelectSize;
  children?: ReactNode;
}

export function Select({
  id,
  label,
  hint,
  error,
  placeholder,
  options,
  size = 'md',
  className,
  required,
  children,
  'aria-describedby': callerAriaDescribedBy,
  'aria-invalid': callerAriaInvalid,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = error ? `${selectId}-error` : undefined;
  const hintId = !error && hint ? `${selectId}-hint` : undefined;
  const internalDescribedBy = errorId ?? hintId;

  const describedByIds = Array.from(
    new Set(
      [
        ...(callerAriaDescribedBy ? callerAriaDescribedBy.split(/\s+/) : []),
        ...(internalDescribedBy ? [internalDescribedBy] : []),
      ].filter((token) => token.length > 0),
    ),
  );
  const describedBy = describedByIds.length > 0 ? describedByIds.join(' ') : undefined;
  const computedAriaInvalid = error ? true : callerAriaInvalid;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-semibold text-foreground">
          {label}
          {required && (
            <span className="ml-0.5 text-destructive" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          required={required}
          className={cn(
            'w-full appearance-none rounded-xl border bg-surface text-foreground shadow-2xs',
            'transition-colors focus-visible:ring-3 focus-visible:outline-none',
            'disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60',
            error
              ? 'border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15'
              : 'border-border focus-visible:border-primary focus-visible:ring-primary/15',
            sizeClasses[size],
            className,
          )}
          {...props}
          aria-invalid={computedAriaInvalid}
          aria-describedby={describedBy}
        >
          {placeholder !== undefined && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options
            ? options.map((option) => (
                <option key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
      </div>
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
