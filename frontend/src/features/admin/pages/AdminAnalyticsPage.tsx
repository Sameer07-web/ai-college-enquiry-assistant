import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bot,
  Download,
  FileText,
  Inbox,
  LifeBuoy,
  Shield,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import {
  getEligibleAdminMemberships,
  resolvePrimaryAdminMembership,
} from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';
import {
  createCollegeSupportTicket,
  exportCollegeEnquiriesCsvBlob,
  fetchCollegeAnalytics,
  fetchCollegeAuditLogs,
  fetchCollegeChatLogs,
  fetchCollegeRolePermissions,
  fetchCollegeSubscription,
  fetchCollegeSupportTickets,
} from '@/services/api/adminApi';
import { ApiClientError } from '@/services/api/apiErrors';
import { getStatusBadgeVariant } from '@/utils/statusBadge';

function computeUsageRatio(current: number, max: number): number {
  if (max <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((current / max) * 100));
}

export function AdminAnalyticsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const eligibleMemberships = getEligibleAdminMemberships(user);
  const [selectedCollegeId, setSelectedCollegeId] = useState('');
  const activeMembership = resolvePrimaryAdminMembership(user, { selectedCollegeId });
  const collegeSlug = activeMembership?.collegeId ?? '';
  const isCollegeAdmin = activeMembership?.role === 'COLLEGE_ADMIN';

  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const analyticsQuery = useQuery({
    queryKey: ['admin', 'analytics', collegeSlug],
    queryFn: () => fetchCollegeAnalytics(collegeSlug),
    enabled: Boolean(collegeSlug),
  });

  const subscriptionQuery = useQuery({
    queryKey: ['admin', 'subscription', collegeSlug],
    queryFn: () => fetchCollegeSubscription(collegeSlug),
    enabled: Boolean(collegeSlug && isCollegeAdmin),
  });

  const auditLogsQuery = useQuery({
    queryKey: ['admin', 'audit-logs', collegeSlug],
    queryFn: () => fetchCollegeAuditLogs(collegeSlug),
    enabled: Boolean(collegeSlug && isCollegeAdmin),
  });

  const permissionsQuery = useQuery({
    queryKey: ['admin', 'permissions', collegeSlug],
    queryFn: () => fetchCollegeRolePermissions(collegeSlug),
    enabled: Boolean(collegeSlug && isCollegeAdmin),
  });

  const ticketsQuery = useQuery({
    queryKey: ['admin', 'support-tickets', collegeSlug],
    queryFn: () => fetchCollegeSupportTickets(collegeSlug),
    enabled: Boolean(collegeSlug && isCollegeAdmin),
  });

  const chatLogsQuery = useQuery({
    queryKey: ['admin', 'chat-logs', collegeSlug],
    queryFn: () => fetchCollegeChatLogs(collegeSlug),
    enabled: Boolean(collegeSlug && isCollegeAdmin),
  });

  const ticketMutation = useMutation({
    mutationFn: () =>
      createCollegeSupportTicket(collegeSlug, {
        subject: subject.trim(),
        description: description.trim(),
        priority,
      }),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess('Support ticket submitted to Platform Administration.');
      setSubject('');
      setDescription('');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'support-tickets', collegeSlug] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(
        err instanceof ApiClientError ? err.message : 'Unable to create support ticket.',
      );
    },
  });

  const handleExportCsv = async () => {
    setActionError(null);
    setActionSuccess(null);
    try {
      const blob = await exportCollegeEnquiriesCsvBlob(collegeSlug);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `enquiries-${collegeSlug}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      setActionSuccess('Sanitized CSV export downloaded.');
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : 'Unable to export enquiries CSV.',
      );
    }
  };

  const handleCreateTicket = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    if (!subject.trim() || !description.trim()) {
      setActionError('Please enter both a subject and description.');
      return;
    }
    ticketMutation.mutate();
  };

  if (analyticsQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading college analytics..." />;
  }

  if (analyticsQuery.isError || !analyticsQuery.data) {
    return (
      <ErrorState
        title="Could not load analytics"
        message="Unable to fetch college analytics and governance data."
        onRetry={() => {
          void analyticsQuery.refetch();
        }}
      />
    );
  }

  const analytics = analyticsQuery.data;
  const maxTrendCount = Math.max(1, ...analytics.enquiryTrend.map((pt) => pt.count));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="College Analytics & Governance"
        title={`${analytics.collegeName} Analytics & Governance`}
        description="Enquiry trends, AI performance metrics, audit log activity, and subscription usage."
        actions={
          eligibleMemberships.length > 1 || isCollegeAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              {eligibleMemberships.length > 1 && (
                <Select
                  aria-label="Active college workspace"
                  size="sm"
                  value={collegeSlug}
                  onChange={(e) => {
                    setSelectedCollegeId(e.target.value);
                    setActionError(null);
                    setActionSuccess(null);
                  }}
                >
                  {eligibleMemberships.map((m) => (
                    <option key={m.collegeId} value={m.collegeId}>
                      {m.collegeName} ({m.role})
                    </option>
                  ))}
                </Select>
              )}
              {isCollegeAdmin && (
                <Button
                  type="button"
                  onClick={() => {
                    void handleExportCsv();
                  }}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Export Enquiries CSV
                </Button>
              )}
            </div>
          ) : undefined
        }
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
      {(subscriptionQuery.isError ||
        auditLogsQuery.isError ||
        ticketsQuery.isError ||
        chatLogsQuery.isError) && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          Some governance panels could not be loaded. Refresh or verify administrator permissions.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total / Open Enquiries</p>
              <p className="mt-1.5 text-2xl font-bold text-foreground">
                {analytics.totalEnquiries} / {analytics.openEnquiries}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
              <Inbox className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Indexed KB Documents</p>
              <p className="mt-1.5 text-2xl font-bold text-foreground">
                {analytics.indexedDocuments} / {analytics.totalDocuments}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">AI Queries (Abstention %)</p>
              <p className="mt-1.5 text-2xl font-bold text-foreground">
                {analytics.totalAiQueries} ({analytics.abstentionRatePercent}%)
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Helpful / Unhelpful Votes</p>
              <p className="mt-1.5 text-2xl font-bold text-foreground">
                {analytics.helpfulFeedbackCount} / {analytics.unhelpfulFeedbackCount}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
              <TrendingUp className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </Card>
      </div>

      {analytics.enquiryTrend.length > 0 && (
        <Card className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">Recent Enquiry Trend</h2>
            </div>
            <Badge variant="primary" size="sm">
              {analytics.enquiryTrend.length} Period(s)
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-7">
            {analytics.enquiryTrend.slice(-7).map((pt) => {
              const barPct = Math.round((pt.count / maxTrendCount) * 100);
              return (
                <div
                  key={pt.date}
                  className="flex flex-col justify-between rounded-xl border border-border bg-surface-subtle p-3"
                >
                  <div className="h-14 flex items-end">
                    <div
                      className="w-full rounded-md bg-primary bg-linear-to-t from-primary to-accent transition-all"
                      style={{ height: `${String(Math.max(12, barPct))}%` }}
                    />
                  </div>
                  <div className="mt-2">
                    <p className="text-sm font-bold text-foreground">{pt.count}</p>
                    <p className="truncate text-[10px] text-muted-foreground">{pt.date}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">
              Enquiries by Category &amp; Status
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                By Status
              </p>
              <ul className="space-y-2 text-sm">
                {analytics.enquiriesByStatus.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-subtle px-3 py-1.5"
                  >
                    <span className="truncate font-medium">{item.label}</span>
                    <Badge variant={getStatusBadgeVariant(item.label)} size="sm">
                      {item.count}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                By Category
              </p>
              <ul className="space-y-2 text-sm">
                {analytics.enquiriesByCategory.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-subtle px-3 py-1.5"
                  >
                    <span className="truncate font-medium">{item.label}</span>
                    <Badge variant="primary" size="sm">
                      {item.count}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-foreground">
            Top Frequent Student AI Questions
          </h2>
          {analytics.frequentQuestions.length === 0 ? (
            <p className="rounded-xl border border-border bg-surface-subtle p-4 text-sm text-muted-foreground">
              No AI chat queries recorded yet.
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {analytics.frequentQuestions.map((fq) => (
                <li
                  key={fq.question}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3 py-2.5"
                >
                  <span className="truncate font-medium text-foreground">{fq.question}</span>
                  <Badge variant="primary" size="sm">
                    {fq.askCount}x
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {isCollegeAdmin && subscriptionQuery.data && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">
              Subscription Plan &amp; Monthly Quotas ({subscriptionQuery.data.planName})
            </h2>
            <Badge variant="primary" size="sm">
              {subscriptionQuery.data.planCode} · {subscriptionQuery.data.status}
            </Badge>
          </div>
          <div className="grid gap-4 text-sm sm:grid-cols-3">
            <div className="space-y-2 rounded-xl border border-border bg-surface-subtle p-4">
              <p className="text-xs font-medium text-muted-foreground">Knowledge Documents</p>
              <p className="text-base font-bold text-foreground">
                {subscriptionQuery.data.currentDocuments} / {subscriptionQuery.data.maxDocuments}
              </p>
              <div className="h-2 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${String(
                      computeUsageRatio(
                        subscriptionQuery.data.currentDocuments,
                        subscriptionQuery.data.maxDocuments,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
            <div className="space-y-2 rounded-xl border border-border bg-surface-subtle p-4">
              <p className="text-xs font-medium text-muted-foreground">Monthly AI Messages</p>
              <p className="text-base font-bold text-foreground">
                {subscriptionQuery.data.currentMonthAiMessages} /{' '}
                {subscriptionQuery.data.maxAiMessagesPerMonth}
              </p>
              <div className="h-2 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${String(
                      computeUsageRatio(
                        subscriptionQuery.data.currentMonthAiMessages,
                        subscriptionQuery.data.maxAiMessagesPerMonth,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
            <div className="space-y-2 rounded-xl border border-border bg-surface-subtle p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Active Staff &amp; Storage
              </p>
              <p className="text-base font-bold text-foreground">
                {subscriptionQuery.data.currentStaffMembers} /{' '}
                {subscriptionQuery.data.maxStaffMembers} staff
              </p>
              <div className="h-2 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${String(
                      computeUsageRatio(
                        subscriptionQuery.data.currentStaffMembers,
                        subscriptionQuery.data.maxStaffMembers,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </Card>
      )}

      {isCollegeAdmin && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <div className="flex items-center gap-2">
              <LifeBuoy className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">Platform Support Tickets</h2>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-3">
              <Input
                aria-label="Support Ticket Subject"
                placeholder="Ticket subject (e.g. Increase KB document quota)"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                }}
              />
              <Textarea
                aria-label="Support Ticket Description"
                placeholder="Describe your institutional support request..."
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                }}
              />
              <div className="flex flex-wrap items-center gap-3">
                <Select
                  aria-label="Ticket Priority"
                  value={priority}
                  onChange={(e) => {
                    setPriority(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT');
                  }}
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </Select>
                <Button type="submit" isLoading={ticketMutation.isPending}>
                  Submit Ticket
                </Button>
              </div>
            </form>

            {ticketsQuery.data && ticketsQuery.data.length > 0 && (
              <ul className="space-y-2 border-t border-border pt-3 text-sm">
                {ticketsQuery.data.map((t) => (
                  <li
                    key={t.ticketId}
                    className="rounded-xl border border-border bg-surface-subtle p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{t.subject}</span>
                      <Badge variant={getStatusBadgeVariant(t.status)} size="sm">
                        {t.status}
                      </Badge>
                    </div>
                    {t.resolutionNote && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Resolution: {t.resolutionNote}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="space-y-4 p-5">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">Role Permissions Matrix</h2>
            </div>
            {permissionsQuery.data && (
              <div className="flex flex-wrap gap-1.5">
                {permissionsQuery.data.map((rp) => (
                  <Badge key={`${rp.roleName}-${rp.permissionKey}`} variant="primary" size="sm">
                    {rp.roleName}: {rp.permissionKey}
                  </Badge>
                ))}
              </div>
            )}

            <div className="border-t border-border pt-3">
              <div className="mb-2 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-primary" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-foreground">Recent College Audit Logs</h3>
              </div>
              {auditLogsQuery.data && auditLogsQuery.data.length > 0 ? (
                <ul className="max-h-56 space-y-1.5 overflow-y-auto text-xs">
                  {auditLogsQuery.data.map((log) => (
                    <li
                      key={log.auditId}
                      className="break-words rounded-lg border border-border bg-surface-subtle px-3 py-2"
                    >
                      <span className="font-semibold text-foreground">{log.action}</span> ·{' '}
                      {log.actorEmail}
                      {log.details ? ` — ${log.details}` : ''}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">No audit events recorded yet.</p>
              )}
            </div>
          </Card>
        </div>
      )}

      {isCollegeAdmin && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">
                Student AI Chat Query Logs
              </h2>
            </div>
            {chatLogsQuery.data && (
              <Badge variant="primary" size="sm">
                {chatLogsQuery.data.length} Query(s)
              </Badge>
            )}
          </div>

          {chatLogsQuery.isLoading ? (
            <LoadingIndicator variant="panel" label="Loading AI chat logs..." />
          ) : chatLogsQuery.isError ? (
            <p className="text-xs text-muted-foreground">Unable to retrieve college chat logs.</p>
          ) : chatLogsQuery.data && chatLogsQuery.data.length > 0 ? (
            <ul className="max-h-80 space-y-2.5 overflow-y-auto text-sm">
              {chatLogsQuery.data.map((log) => (
                <li
                  key={log.messageId}
                  className="space-y-1.5 rounded-xl border border-border bg-surface-subtle p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-foreground">{log.studentName}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant={log.abstained ? 'warning' : 'success'} size="sm">
                        {log.abstained ? 'Abstained' : 'Answered'}
                      </Badge>
                      <span className="text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <p className="font-medium text-foreground">{log.question}</p>
                  <p className="break-words text-xs leading-relaxed text-muted-foreground">
                    {log.answer}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-border bg-surface-subtle p-4 text-xs text-muted-foreground">
              No student AI chat queries recorded yet.
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
