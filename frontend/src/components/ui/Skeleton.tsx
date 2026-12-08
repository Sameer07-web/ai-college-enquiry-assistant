import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/utils/cn';

export function Skeleton({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <div className={cn('rounded-md bg-muted', className)} {...props} aria-hidden="true" />;
}
