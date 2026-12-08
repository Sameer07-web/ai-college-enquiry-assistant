import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { Button } from '@/components/ui/Button';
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
  const { user, authStatus, authError, isAuthenticated, isLoading, refreshUser } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="py-12">
        <LoadingIndicator label="Verifying your session..." />
      </div>
    );
  }

  if (authStatus === 'unavailable') {
    return (
      <Card className="mx-auto my-8 max-w-xl p-6" role="alert">
        <h2 className="text-lg font-semibold text-foreground">Unable to verify your session</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {authError ?? 'Your session could not be checked. Retry before signing in again.'}
        </p>
        <Button
          type="button"
          className="mt-4"
          onClick={() => {
            void refreshUser();
          }}
        >
          Retry session check
        </Button>
      </Card>
    );
  }

  if (authStatus === 'unauthenticated') {
    return (
      <Navigate
        to="/login"
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        }}
        replace
      />
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <Card className="mx-auto my-8 max-w-xl p-6" role="alert">
        <h2 className="text-lg font-semibold text-foreground">Unable to verify your session</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your session could not be checked. Retry before signing in again.
        </p>
        <Button
          type="button"
          className="mt-4"
          onClick={() => {
            void refreshUser();
          }}
        >
          Retry session check
        </Button>
      </Card>
    );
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
