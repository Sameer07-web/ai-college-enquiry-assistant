import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  getEligibleAdminMemberships,
  resolvePrimaryAdminMembership,
} from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';
import {
  fetchCollegeMembers,
  fetchCollegeSubscription,
  inviteCollegeStaff,
  updateCollegeMemberStatus,
} from '@/services/api/adminApi';

const inviteSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

export function AdminStaffPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const eligibleMemberships = getEligibleAdminMemberships(user, true);
  const [selectedCollegeId, setSelectedCollegeId] = useState('');
  const activeMembership = resolvePrimaryAdminMembership(user, {
    requireCollegeAdmin: true,
    selectedCollegeId,
  });
  const collegeSlug = activeMembership?.collegeId ?? '';

  const membersQuery = useQuery({
    queryKey: ['admin', 'members', collegeSlug, 'all'],
    queryFn: () => fetchCollegeMembers(collegeSlug, true),
    enabled: Boolean(collegeSlug),
  });

  const subscriptionQuery = useQuery({
    queryKey: ['admin', 'subscription', collegeSlug],
    queryFn: () => fetchCollegeSubscription(collegeSlug),
    enabled: Boolean(collegeSlug),
    retry: false,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
  });

  const inviteMutation = useMutation({
    mutationFn: (values: InviteFormValues) => inviteCollegeStaff(collegeSlug, values),
    onSuccess: async () => {
      reset();
      await queryClient.invalidateQueries({ queryKey: ['admin', 'members', collegeSlug] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      userId,
      status,
    }: {
      userId: string;
      status: 'ACTIVE' | 'SUSPENDED' | 'REVOKED';
    }) => updateCollegeMemberStatus(collegeSlug, userId, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'members', collegeSlug] }),
  });

  const members = membersQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="College Administration"
        badge={
          <Badge variant="primary" size="sm">
            {members.length} Member(s)
          </Badge>
        }
        title="Staff Management"
        description={`Invite admissions counselors and manage memberships for ${collegeSlug}.`}
        actions={
          eligibleMemberships.length > 1 ? (
            <Select
              aria-label="Active college workspace"
              size="sm"
              value={collegeSlug}
              onChange={(e) => {
                setSelectedCollegeId(e.target.value);
              }}
            >
              {eligibleMemberships.map((m) => (
                <option key={m.collegeId} value={m.collegeId}>
                  {m.collegeName}
                </option>
              ))}
            </Select>
          ) : undefined
        }
      />

      <Card className="p-6">
        <div className="mb-3 flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Invite Staff Member</h2>
        </div>
        {inviteMutation.isError && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            {inviteMutation.error instanceof Error
              ? inviteMutation.error.message
              : 'Unable to invite staff member.'}
          </div>
        )}
        {inviteMutation.isSuccess && (
          <div
            role="status"
            className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
          >
            Staff member invited successfully.
          </div>
        )}
        <form
          onSubmit={(event) => {
            void handleSubmit((values) => {
              inviteMutation.mutate(values);
            })(event);
          }}
          className="grid gap-3 sm:grid-cols-3"
        >
          <div>
            <Input placeholder="Full Name" aria-label="Staff full name" {...register('fullName')} />
            {errors.fullName && (
              <p className="mt-1 text-xs text-destructive">{errors.fullName.message}</p>
            )}
          </div>
          <div>
            <Input
              type="email"
              placeholder="counselor@college.edu"
              aria-label="Staff email"
              {...register('email')}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>
          <Button type="submit" isLoading={inviteMutation.isPending}>
            Invite as Staff
          </Button>
        </form>
      </Card>

      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">College Members</h2>
          {subscriptionQuery.data && (
            <Badge variant="neutral" size="sm">
              Seats Used: {subscriptionQuery.data.currentStaffMembers} /{' '}
              {subscriptionQuery.data.maxStaffMembers}
            </Badge>
          )}
        </div>
        {statusMutation.isError && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            {statusMutation.error instanceof Error
              ? statusMutation.error.message
              : 'Unable to update membership status.'}
          </div>
        )}
        {membersQuery.isLoading ? (
          <LoadingIndicator variant="panel" label="Loading staff members..." />
        ) : membersQuery.isError ? (
          <ErrorState
            title="Could not load members"
            message="Unable to load college staff."
            onRetry={() => {
              void membersQuery.refetch();
            }}
          />
        ) : members.length === 0 ? (
          <EmptyState title="No members" description="Invite your first staff counselor above." />
        ) : (
          <div className="divide-y divide-border">
            {members.map((member) => (
              <div
                key={member.userId}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={member.fullName} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {member.fullName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Badge variant={member.role === 'COLLEGE_ADMIN' ? 'primary' : 'neutral'}>
                    {member.role}
                  </Badge>
                  <Badge
                    variant={
                      member.status === 'ACTIVE'
                        ? 'success'
                        : member.status === 'SUSPENDED'
                          ? 'warning'
                          : 'destructive'
                    }
                  >
                    {member.status}
                  </Badge>
                  {member.role === 'COLLEGE_STAFF' && member.status === 'ACTIVE' && (
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={statusMutation.isPending}
                      onClick={() => {
                        statusMutation.mutate({ userId: member.userId, status: 'SUSPENDED' });
                      }}
                    >
                      Suspend
                    </Button>
                  )}
                  {member.role === 'COLLEGE_STAFF' && member.status !== 'ACTIVE' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={statusMutation.isPending}
                      onClick={() => {
                        statusMutation.mutate({ userId: member.userId, status: 'ACTIVE' });
                      }}
                    >
                      Reactivate
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
