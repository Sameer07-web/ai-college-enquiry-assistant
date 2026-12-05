import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-primary bg-linear-to-r from-accent to-primary text-primary-foreground shadow-primary hover:from-primary hover:to-primary-strong focus-visible:outline-primary',
  secondary:
    'bg-primary-tint text-primary-strong hover:bg-primary-tint-border/70 focus-visible:outline-primary',
  outline:
    'border border-border bg-surface text-foreground shadow-2xs hover:border-primary-tint-border hover:bg-primary-tint/50 hover:text-primary-strong focus-visible:outline-primary',
  ghost:
    'text-muted-foreground hover:bg-primary-tint/60 hover:text-primary-strong focus-visible:outline-primary',
  destructive:
    'bg-destructive text-white shadow-2xs hover:bg-red-800 focus-visible:outline-destructive',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-11 px-5 text-sm gap-2 rounded-xl',
  icon: 'h-10 w-10 rounded-xl justify-center',
};

export function buttonVariants({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(
    'inline-flex cursor-pointer items-center justify-center font-medium transition-all duration-150 select-none',
    'focus-visible:outline-2 focus-visible:outline-offset-2',
    'disabled:pointer-events-none disabled:opacity-50',
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}
