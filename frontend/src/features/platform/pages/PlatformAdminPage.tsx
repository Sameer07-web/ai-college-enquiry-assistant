import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  LifeBuoy,
  PlusCircle,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { PublicCatalogPanel } from '@/features/platform/components/PublicCatalogPanel';
import { Select } from '@/components/ui/Select';
import { ApiClientError } from '@/services/api/apiErrors';
import {
  approvePlatformCollege,
  assignPlatformCollegeAdmin,
  createPlatformCollege,
  fetchPlatformAnalytics,
  fetchPlatformAuditLogs,
  fetchPlatformColleges,
  fetchPlatformDashboard,
  fetchPlatformPlans,
  fetchPlatformSupportTickets,
  fetchPlatformUsers,
  updatePlatformCollegeStatus,
  updatePlatformCollegeSubscription,
  updatePlatformSupportTicket,
  updatePlatformUserStatus,
} from '@/services/api/platformApi';
import { getStatusBadgeVariant } from '@/utils/statusBadge';

function QuotaUsage({
  label,
  context,
  used,
  limit,
  valueLabel,
}: {
  label: string;
  context: string;
  used: number;
  limit: number;
  valueLabel: string;
}) {
  const percentage = limit > 0 ? Math.min((used / limit) * 100, 100) : null;

  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="shrink-0 font-mono text-foreground">{valueLabel}</span>
      </div>
      {percentage !== null && (
        <div
          role="progressbar"
          aria-label={`${context} ${label.toLowerCase()} quota usage`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(percentage)}
          aria-valuetext={`${valueLabel} ${label.toLowerCase()} used`}
          className="h-1.5 overflow-hidden rounded-full bg-secondary"
        >
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${String(percentage)}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function PlatformAdminPage() {
  const queryClient = useQueryClient();
  const [newSlug, setNewSlug] = useState('');
  const [newName, setNewName] = useState('');
  const [initialStatus, setInitialStatus] = useState<'ACTIVE' | 'PENDING_APPROVAL'>(
    'PENDING_APPROVAL',
  );
  const [adminCollegeSlug, setAdminCollegeSlug] = useState('');
  const [adminUserId, setAdminUserId] = useState('');
  const [confirmSuspendCollegeId, setConfirmSuspendCollegeId] = useState<string | null>(null);
  const [confirmDisableUserId, setConfirmDisableUserId] = useState<string | null>(null);
  const [assignFormError, setAssignFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const dashboardQuery = useQuery({
    queryKey: ['platform', 'dashboard'],
    queryFn: fetchPlatformDashboard,
  });

  const collegesQuery = useQuery({
    queryKey: ['platform', 'colleges'],
    queryFn: () => fetchPlatformColleges(),
  });

  const plansQuery = useQuery({
    queryKey: ['platform', 'plans'],
    queryFn: fetchPlatformPlans,
  });

  const usersQuery = useQuery({
    queryKey: ['platform', 'users'],
    queryFn: fetchPlatformUsers,
  });

  const ticketsQuery = useQuery({
    queryKey: ['platform', 'support-tickets'],
    queryFn: fetchPlatformSupportTickets,
  });

  const auditLogsQuery = useQuery({
    queryKey: ['platform', 'audit-logs'],
    queryFn: fetchPlatformAuditLogs,
  });

  const analyticsQuery = useQuery({
    queryKey: ['platform', 'analytics'],
    queryFn: fetchPlatformAnalytics,
  });

  const invalidateAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['platform'] });
  };

  const createCollegeMutation = useMutation({
    mutationFn: () =>
      createPlatformCollege({
        collegeId: newSlug.trim(),
        name: newName.trim(),
        initialStatus,
      }),
    onSuccess: async (created) => {
      setActionError(null);
      setActionSuccess(`Created tenant "${created.name}" (${created.status}).`);
      setNewSlug('');
      setNewName('');
      await invalidateAll();
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to create college.');
    },
  });

  const approveMutation = useMutation({
    mutationFn: (collegeId: string) => approvePlatformCollege(collegeId),
    onSuccess: async (updated) => {
      setActionError(null);
      setActionSuccess(`Approved onboarding for ${updated.name}.`);
      await invalidateAll();
    },
    onError: (err) => {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to approve college.');
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ collegeId, status }: { collegeId: string; status: string }) =>
      updatePlatformCollegeStatus(collegeId, status, 'Platform admin lifecycle action'),
    onSuccess: async (updated) => {
      setActionError(null);
      setActionSuccess(`Updated ${updated.collegeId} status to ${updated.status}.`);
      setConfirmSuspendCollegeId(null);
      await invalidateAll();
    },
    onError: (err) => {
      setActionError(
        err instanceof ApiClientError ? err.message : 'Unable to update college status.',
      );
    },
  });

  const planMutation = useMutation({
    mutationFn: ({ collegeId, planCode }: { collegeId: string; planCode: string }) =>
      updatePlatformCollegeSubscription(collegeId, { planCode }),
    onSuccess: async (updated) => {
      setActionError(null);
      setActionSuccess(`Assigned ${updated.planCode} plan to ${updated.collegeId}.`);
      await invalidateAll();
    },
    onError: (err) => {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to update plan.');
    },
  });

  const userStatusMutation = useMutation({
    mutationFn: ({ userId, enabled }: { userId: string; enabled: boolean }) =>
      updatePlatformUserStatus(
        userId,
        enabled,
        enabled ? 'Re-enabled' : 'Disabled by Platform Admin',
      ),
    onSuccess: async (updated) => {
      setActionError(null);
      setActionSuccess(`User ${updated.email} is now ${updated.enabled ? 'ENABLED' : 'DISABLED'}.`);
      setConfirmDisableUserId(null);
      await invalidateAll();
    },
    onError: (err) => {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to update user status.');
    },
  });

  const ticketMutation = useMutation({
    mutationFn: ({ ticketId, status }: { ticketId: string; status: string }) =>
      updatePlatformSupportTicket(ticketId, {
        status,
        resolutionNote: `Marked ${status} by Platform Admin`,
      }),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess('Support ticket updated.');
      await invalidateAll();
    },
    onError: (err) => {
      setActionError(
        err instanceof ApiClientError ? err.message : 'Unable to update support ticket.',
      );
    },
  });

  const assignAdminMutation = useMutation({
    mutationFn: ({ collegeSlug, userId }: { collegeSlug: string; userId: string }) =>
      assignPlatformCollegeAdmin(collegeSlug, userId),
    onSuccess: async (_assignedUserId, vars) => {
      const assignedUser = usersQuery.data?.find((u) => u.userId === vars.userId);
      const userLabel = assignedUser
        ? `${assignedUser.fullName} (${assignedUser.email})`
        : vars.userId;
      setAssignFormError(null);
      setActionError(null);
      setActionSuccess(
        `Assigned initial COLLEGE_ADMIN role to ${userLabel} for ${vars.collegeSlug}.`,
      );
      setAdminCollegeSlug('');
      setAdminUserId('');
      await invalidateAll();
    },
    onError: (err) => {
      const message =
        err instanceof ApiClientError ? err.message : 'Unable to assign college administrator.';
      setActionSuccess(null);
      setAssignFormError(message);
      setActionError(message);
    },
  });

  const handleOnboardSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    if (!newSlug.trim() || !newName.trim()) {
      setActionError('College identifier and name are required.');
      return;
    }
    createCollegeMutation.mutate();
  };

  const handleAssignAdminSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAssignFormError(null);
    setActionSuccess(null);
    setActionError(null);

    const collegeSlug = adminCollegeSlug.trim();
    const userId = adminUserId.trim();
    if (!collegeSlug) {
      setAssignFormError('Select a college tenant to assign an administrator.');
      return;
    }
    if (!userId) {
      setAssignFormError('Select or enter a user account to assign as College Admin.');
      return;
    }

    assignAdminMutation.mutate({ collegeSlug, userId });
  };

  if (dashboardQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading platform governance console..." />;
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <ErrorState
        title="Unable to load Platform Console"
        message="Confirm you are signed in as a Platform Super Admin."
        onRetry={() => {
          void dashboardQuery.refetch();
        }}
      />
    );
  }

  const dash = dashboardQuery.data;
  const tenantAnalyticsById = new Map(
    (analyticsQuery.data?.tenantBreakdown ?? []).map((row) => [row.collegeId, row]),
  );
  const planCodeByCollegeId = new Map(
    (analyticsQuery.data?.tenantBreakdown ?? []).map((row) => [row.collegeId, row.planCode]),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Governance"
        badge={
          <Badge variant="primary" size="sm">
            Super Admin
          </Badge>
        }
        title="Platform Super Admin Console"
        description="Global multi-tenant onboarding, lifecycle governance, subscription quotas, user control, and platform audit trail."
      />

      {actionSuccess && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
        >
          {actionSuccess}
        </div>
      )}
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Colleges (Active / Pending)
              </p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground">
                {dash.totalColleges} ({dash.activeColleges} / {dash.pendingApprovalColleges})
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Platform Users</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground">{dash.totalUsers}</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Enquiries &amp; AI Queries
              </p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground">
                {dash.totalEnquiries} / {dash.totalAiMessages}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Open Support Tickets</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground">
                {dash.openSupportTickets}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
              <LifeBuoy className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>
      </div>

      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Onboard New College Tenant</h2>
        </div>
        <form onSubmit={handleOnboardSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            aria-label="College Slug"
            placeholder="slug (e.g. pune-inst)"
            value={newSlug}
            onChange={(e) => {
              setNewSlug(e.target.value);
            }}
          />
          <Input
            aria-label="College Name"
            placeholder="Full College Name"
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
            }}
          />
          <Select
            aria-label="Initial Status"
            value={initialStatus}
            onChange={(e) => {
              setInitialStatus(e.target.value as 'ACTIVE' | 'PENDING_APPROVAL');
            }}
          >
            <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
            <option value="ACTIVE">ACTIVE</option>
          </Select>
          <Button type="submit" isLoading={createCollegeMutation.isPending}>
            Onboard College
          </Button>
        </form>
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Assign Initial College Admin</h2>
        </div>
        {assignFormError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            {assignFormError}
          </div>
        )}
        <form onSubmit={handleAssignAdminSubmit} className="grid gap-3 sm:grid-cols-3">
          <Select
            aria-label="College for admin assignment"
            value={adminCollegeSlug}
            onChange={(e) => {
              setAdminCollegeSlug(e.target.value);
              if (assignFormError) {
                setAssignFormError(null);
              }
            }}
          >
            <option value="">Select college tenant...</option>
            {(collegesQuery.data ?? []).map((college) => (
              <option key={college.collegeId} value={college.collegeId}>
                {college.collegeId} ({college.status})
              </option>
            ))}
          </Select>
          {usersQuery.data && usersQuery.data.length > 0 ? (
            <Select
              aria-label="User for admin assignment"
              value={adminUserId}
              onChange={(e) => {
                setAdminUserId(e.target.value);
                if (assignFormError) {
                  setAssignFormError(null);
                }
              }}
            >
              <option value="">Select user account...</option>
              {usersQuery.data.map((u) => (
                <option key={u.userId} value={u.userId}>
                  {u.fullName} ({u.email})
                </option>
              ))}
            </Select>
          ) : (
            <Input
              aria-label="User ID for admin assignment"
              placeholder="User UUID (e.g. from Platform Users)"
              value={adminUserId}
              onChange={(e) => {
                setAdminUserId(e.target.value);
                if (assignFormError) {
                  setAssignFormError(null);
                }
              }}
            />
          )}
          <Button type="submit" isLoading={assignAdminMutation.isPending}>
            Assign College Admin
          </Button>
        </form>
      </Card>

      {collegesQuery.isError ? (
        <ErrorState
          title="Could not load college registry"
          message="Unable to fetch tenant institutions."
          onRetry={() => {
            void collegesQuery.refetch();
          }}
        />
      ) : collegesQuery.data ? (
        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-foreground">
            Tenant Registry &amp; Subscriptions
          </h2>
          {plansQuery.isError && (
            <ErrorState
              title="Could not load subscription plans"
              message="Plan assignment and quota limits are temporarily unavailable."
              onRetry={() => {
                void plansQuery.refetch();
              }}
            />
          )}
          {collegesQuery.data.length === 0 ? (
            <EmptyState
              title="No college tenants"
              description="Onboard a new institution above to create the first tenant."
            />
          ) : (
            <div className="space-y-2.5">
              {collegesQuery.data.map((college) => {
                const currentPlanCode = planCodeByCollegeId.get(college.collegeId);
                const tenantAnalytics = tenantAnalyticsById.get(college.collegeId);
                const currentPlan = plansQuery.data?.find(
                  (plan) => plan.planCode === currentPlanCode,
                );
                const selectedPlanValue =
                  currentPlanCode && plansQuery.data?.some((p) => p.planCode === currentPlanCode)
                    ? currentPlanCode
                    : '';

                return (
                  <div
                    key={college.collegeId}
                    className="grid gap-3 rounded-xl border border-border bg-surface-subtle p-3.5 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(14rem,auto)]"
                  >
                    <div className="min-w-0 space-y-3">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">{college.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">
                          ({college.collegeId})
                        </span>
                        <Badge variant={getStatusBadgeVariant(college.status)} size="sm">
                          {college.status}
                        </Badge>
                        {currentPlanCode && (
                          <Badge variant="primary" size="sm">
                            {`Plan: ${currentPlanCode}`}
                          </Badge>
                        )}
                      </div>
                      {tenantAnalytics && currentPlan ? (
                        <div className="grid max-w-lg grid-cols-2 gap-3">
                          <QuotaUsage
                            label="Documents"
                            context={college.name}
                            used={tenantAnalytics.totalDocuments}
                            limit={currentPlan.maxDocuments}
                            valueLabel={`${String(tenantAnalytics.totalDocuments)} / ${String(currentPlan.maxDocuments)}`}
                          />
                          <QuotaUsage
                            label="Storage"
                            context={college.name}
                            used={tenantAnalytics.storageBytes}
                            limit={currentPlan.maxStorageMb * 1024 * 1024}
                            valueLabel={`${(tenantAnalytics.storageBytes / (1024 * 1024)).toFixed(1)} / ${String(currentPlan.maxStorageMb)} MB`}
                          />
                        </div>
                      ) : (
                        <p
                          role={analyticsQuery.isError || plansQuery.isError ? 'alert' : 'status'}
                          className="text-xs text-muted-foreground"
                        >
                          {analyticsQuery.isLoading || plansQuery.isLoading
                            ? 'Loading subscription usage...'
                            : 'Subscription usage unavailable'}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {college.status === 'PENDING_APPROVAL' && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            approveMutation.mutate(college.collegeId);
                          }}
                          disabled={approveMutation.isPending}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Approve
                        </Button>
                      )}
                      {college.status === 'ACTIVE' && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-expanded={confirmSuspendCollegeId === college.collegeId}
                            aria-controls={`suspend-confirmation-${college.collegeId}`}
                            disabled={statusMutation.isPending}
                            onClick={() => {
                              setConfirmSuspendCollegeId((current) =>
                                current === college.collegeId ? null : college.collegeId,
                              );
                            }}
                          >
                            Suspend
                          </Button>
                          {confirmSuspendCollegeId === college.collegeId && (
                            <div
                              id={`suspend-confirmation-${college.collegeId}`}
                              role="group"
                              aria-label={`Confirm suspending ${college.name}`}
                              className="basis-full rounded-lg border border-warning-border bg-warning-surface p-3 sm:col-span-2"
                            >
                              <p className="text-xs text-foreground">
                                Suspend {college.name}? College workspace access will be restricted.
                              </p>
                              <div className="mt-2 flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={statusMutation.isPending}
                                  onClick={() => {
                                    setConfirmSuspendCollegeId(null);
                                  }}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  isLoading={statusMutation.isPending}
                                  onClick={() => {
                                    statusMutation.mutate({
                                      collegeId: college.collegeId,
                                      status: 'SUSPENDED',
                                    });
                                  }}
                                >
                                  Confirm suspension
                                </Button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                      {college.status === 'SUSPENDED' && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            statusMutation.mutate({
                              collegeId: college.collegeId,
                              status: 'ACTIVE',
                            });
                          }}
                        >
                          Reactivate
                        </Button>
                      )}
                      {plansQuery.data && plansQuery.data.length > 0 && (
                        <Select
                          size="sm"
                          aria-label={`Plan for ${college.collegeId}`}
                          value={selectedPlanValue}
                          onChange={(e) => {
                            if (e.target.value && e.target.value !== currentPlanCode) {
                              planMutation.mutate({
                                collegeId: college.collegeId,
                                planCode: e.target.value,
                              });
                            }
                          }}
                        >
                          <option value="">Assign Plan...</option>
                          {plansQuery.data.map((p) => (
                            <option key={p.planCode} value={p.planCode}>
                              {p.planCode} (${p.monthlyPriceUsd}/mo)
                            </option>
                          ))}
                        </Select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ) : collegesQuery.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading tenant registry...
        </p>
      ) : null}

      {analyticsQuery.isError ? (
        <ErrorState
          title="Could not load cross-tenant analytics"
          message="Tenant volume and subscription usage data are temporarily unavailable."
          onRetry={() => {
            void analyticsQuery.refetch();
          }}
        />
      ) : analyticsQuery.data && analyticsQuery.data.tenantBreakdown.length > 0 ? (
        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-foreground">Cross-Tenant Volume Analytics</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-border text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="py-2.5 pr-4">College</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Plan</th>
                  <th className="py-2.5 pr-4">Enquiries</th>
                  <th className="py-2.5 pr-4">Docs</th>
                  <th className="py-2.5">AI Queries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {analyticsQuery.data.tenantBreakdown.map((row) => (
                  <tr key={row.collegeId} className="hover:bg-surface-subtle">
                    <td className="py-2.5 pr-4 font-semibold text-foreground">{row.collegeName}</td>
                    <td className="py-2.5 pr-4">
                      <Badge variant={getStatusBadgeVariant(row.status)} size="sm">
                        {row.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge variant="primary" size="sm">
                        {row.planCode}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4">{row.totalEnquiries}</td>
                    <td className="py-2.5 pr-4">{row.totalDocuments}</td>
                    <td className="py-2.5">{row.totalAiQueries}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-foreground">Platform Users</h2>
          {usersQuery.isError ? (
            <ErrorState
              title="Could not load platform users"
              message="User administration data is temporarily unavailable."
              onRetry={() => {
                void usersQuery.refetch();
              }}
            />
          ) : usersQuery.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading platform users...
            </p>
          ) : usersQuery.data && usersQuery.data.length > 0 ? (
            <ul className="max-h-72 space-y-2 overflow-y-auto text-sm">
              {usersQuery.data.map((u) => (
                <li
                  key={u.userId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={u.fullName} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {u.fullName} ({u.platformRole})
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-expanded={u.enabled ? confirmDisableUserId === u.userId : undefined}
                    aria-controls={`disable-confirmation-${u.userId}`}
                    disabled={userStatusMutation.isPending}
                    onClick={() => {
                      if (u.enabled) {
                        setConfirmDisableUserId((current) =>
                          current === u.userId ? null : u.userId,
                        );
                        return;
                      }
                      userStatusMutation.mutate({ userId: u.userId, enabled: true });
                    }}
                  >
                    {u.enabled ? 'Disable' : 'Enable'}
                  </Button>
                  {u.enabled && confirmDisableUserId === u.userId && (
                    <div
                      id={`disable-confirmation-${u.userId}`}
                      role="group"
                      aria-label={`Confirm disabling ${u.fullName}`}
                      className="basis-full rounded-lg border border-warning-border bg-warning-surface p-3"
                    >
                      <p className="text-xs text-foreground">
                        Disable {u.fullName}? This blocks the account from signing in.
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={userStatusMutation.isPending}
                          onClick={() => {
                            setConfirmDisableUserId(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          isLoading={userStatusMutation.isPending}
                          onClick={() => {
                            userStatusMutation.mutate({ userId: u.userId, enabled: false });
                          }}
                        >
                          Confirm disable
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-border bg-surface-subtle p-4 text-sm text-muted-foreground">
              No platform users listed.
            </p>
          )}
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-foreground">Support Tickets Queue</h2>
          {ticketsQuery.isError ? (
            <ErrorState
              title="Could not load support tickets"
              message="The support queue is temporarily unavailable."
              onRetry={() => {
                void ticketsQuery.refetch();
              }}
            />
          ) : ticketsQuery.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading support tickets...
            </p>
          ) : ticketsQuery.data && ticketsQuery.data.length > 0 ? (
            <ul className="max-h-72 space-y-2 overflow-y-auto text-sm">
              {ticketsQuery.data.map((t) => (
                <li
                  key={t.ticketId}
                  className="space-y-2 rounded-xl border border-border bg-surface-subtle p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {t.subject} — {t.collegeName}
                    </span>
                    <Badge variant={getStatusBadgeVariant(t.status)} size="sm">
                      {t.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{t.description}</p>
                  {t.status !== 'RESOLVED' && t.status !== 'CLOSED' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        ticketMutation.mutate({ ticketId: t.ticketId, status: 'RESOLVED' });
                      }}
                    >
                      Mark Resolved
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-border bg-surface-subtle p-4 text-sm text-muted-foreground">
              No support tickets pending.
            </p>
          )}
        </Card>
      </div>

      {auditLogsQuery.isError ? (
        <ErrorState
          title="Could not load governance audit logs"
          message="The platform audit trail is temporarily unavailable."
          onRetry={() => {
            void auditLogsQuery.refetch();
          }}
        />
      ) : auditLogsQuery.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading governance audit logs...
        </p>
      ) : auditLogsQuery.data ? (
        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-foreground">
            Platform Governance Audit Logs
          </h2>
          {auditLogsQuery.data.length === 0 ? (
            <p className="rounded-xl border border-border bg-surface-subtle p-4 text-sm text-muted-foreground">
              No governance audit events recorded yet.
            </p>
          ) : (
            <ul className="max-h-60 space-y-1.5 overflow-y-auto text-xs">
              {auditLogsQuery.data.map((log) => (
                <li
                  key={log.auditId}
                  className="break-words rounded-lg border border-border bg-surface-subtle px-3 py-2"
                >
                  <span className="font-semibold text-foreground">{log.action}</span> ·{' '}
                  {log.actorEmail} · {log.targetType}:{log.targetId ?? '-'}{' '}
                  {log.details ? `— ${log.details}` : ''}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      <PublicCatalogPanel />
    </div>
  );
}
