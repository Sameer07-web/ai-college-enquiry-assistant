import type { BadgeVariant } from '@/components/ui/Badge';

const STATUS_BADGE_MAP: Record<string, BadgeVariant> = {
  ACTIVE: 'success',
  INDEXED: 'success',
  RESPONDED: 'success',
  RESOLVED: 'success',
  ENABLED: 'success',
  IN_REVIEW: 'warning',
  IN_PROGRESS: 'warning',
  PENDING_APPROVAL: 'warning',
  PROCESSING: 'warning',
  OPEN: 'warning',
  RECEIVED: 'info',
  SUSPENDED: 'destructive',
  REVOKED: 'destructive',
  FAILED: 'destructive',
  CANCELLED: 'destructive',
  INACTIVE: 'destructive',
  PAST_DUE: 'destructive',
  CLOSED: 'neutral',
};

export function getStatusBadgeVariant(status: string): BadgeVariant {
  return STATUS_BADGE_MAP[status.trim().toUpperCase()] ?? 'neutral';
}
