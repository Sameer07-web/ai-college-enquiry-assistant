import type { AuthUser, MembershipSummary } from '@/services/api/authApi';

export function getActiveMemberships(user: AuthUser | null | undefined): MembershipSummary[] {
  return user?.memberships.filter((m) => m.status === 'ACTIVE') ?? [];
}

export function getEligibleAdminMemberships(
  user: AuthUser | null | undefined,
  requireCollegeAdmin = false,
): MembershipSummary[] {
  const active = getActiveMemberships(user);
  const filtered = requireCollegeAdmin ? active.filter((m) => m.role === 'COLLEGE_ADMIN') : active;
  return [...filtered].sort((a, b) => {
    if (a.role === b.role) {
      return 0;
    }
    return a.role === 'COLLEGE_ADMIN' ? -1 : 1;
  });
}

export function resolvePrimaryAdminMembership(
  user: AuthUser | null | undefined,
  options?: {
    requireCollegeAdmin?: boolean;
    selectedCollegeId?: string;
  },
): MembershipSummary | null {
  const eligible = getEligibleAdminMemberships(user, options?.requireCollegeAdmin ?? false);
  if (eligible.length === 0) {
    return null;
  }
  if (options?.selectedCollegeId) {
    const matched = eligible.find((m) => m.collegeId === options.selectedCollegeId);
    if (matched) {
      return matched;
    }
  }
  return eligible[0] ?? null;
}

export function resolveUserRoleLabel(user: AuthUser | null | undefined): string {
  const primaryActive = resolvePrimaryAdminMembership(user);
  if (primaryActive?.role === 'COLLEGE_ADMIN') {
    return 'College Admin';
  }
  if (primaryActive?.role === 'COLLEGE_STAFF') {
    return 'College Staff';
  }
  if (user?.platformRole === 'PLATFORM_ADMIN') {
    return 'Platform Admin';
  }
  return 'Student';
}

export function resolvePortalRoute(user: AuthUser | null | undefined): string {
  if (user?.platformRole === 'PLATFORM_ADMIN') {
    return '/platform';
  }
  if (resolvePrimaryAdminMembership(user)) {
    return '/admin/dashboard';
  }
  return '/student/dashboard';
}
