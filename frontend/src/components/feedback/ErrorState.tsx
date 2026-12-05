import { AlertCircle, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

export interface ErrorStateProps {
  title?: string;
  message: string;
  details?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  details,
  onRetry,
  retryLabel = 'Retry',
  className,
}: ErrorStateProps) {
  return (
    <section
      role="alert"
      className={cn(
        'rounded-2xl border border-red-200 bg-red-50/75 p-5 text-red-900 shadow-card sm:p-6',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-sm text-red-800">{message}</p>
          {details && <div className="text-xs text-red-700">{details}</div>}
          {onRetry && (
            <div className="pt-2">
              <Button
                variant="destructive"
                size="md"
                onClick={onRetry}
                leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              >
                {retryLabel}
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
