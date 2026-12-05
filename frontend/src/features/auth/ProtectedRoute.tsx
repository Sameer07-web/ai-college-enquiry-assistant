import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Card } from '@/components/ui/Card';
import { useAuth } from './useAuth';

export interface ProtectedRouteProps {
  children: ReactNode;
  requiredCollegeMembership?: boolean;
  requiredCollegeAdmin?: boolean;
  requiredPlatformAdmin?: boolean;
}

export function ProtectedRoute({
  children,
  requiredCollegeMembership = false,
  requiredCollegeAdmin = false,
  requiredPlatformAdmin = false,
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="py-12">
        <LoadingIndicator label="Verifying your session..." />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requiredPlatformAdmin && user.platformRole !== 'PLATFORM_ADMIN') {
    return (
      <Card className="p-6">
        <h2 className="text-lg font-semibold text-foreground">Platform Access Restricted</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This console is restricted exclusively to Platform Super Administrators.
        </p>
      </Card>
    );
  }

  if (requiredCollegeMembership || requiredCollegeAdmin) {
    const activeMemberships = user.memberships.filter((m) => m.status === 'ACTIVE');
    const hasAccess = requiredCollegeAdmin
      ? activeMemberships.some((m) => m.role === 'COLLEGE_ADMIN')
      : activeMemberships.length > 0;

    if (!hasAccess) {
      return (
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-foreground">Access Restricted</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You do not have the required institutional role to view this workspace.
          </p>
        </Card>
      );
    }
  }

  return <>{children}</>;
}
