import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Download, KeyRound, Laptop, Lock, ShieldCheck } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorState } from '@/components/feedback/ErrorState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/features/auth/useAuth';
import { ApiClientError } from '@/services/api/apiErrors';
import {
  changeUserPassword,
  disableMfa,
  fetchActiveSessions,
  fetchMfaStatus,
  revokeOtherSessions,
  revokeSession,
  setupMfa,
  verifyMfaSetup,
  type MfaSetupData,
} from '@/services/api/authApi';
import {
  fetchNotificationPreferences,
  updateNotificationPreferences,
} from '@/services/api/notificationsApi';
import { fetchStudentDataExport } from '@/services/api/studentApi';

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/,
      'Must include uppercase, lowercase, digit, and special character',
    ),
});

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export function AccountSettingsPage() {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [mfaSetup, setMfaSetup] = useState<MfaSetupData | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [mfaCode, setMfaCode] = useState('');
  const [disablePwd, setDisablePwd] = useState('');
  const [disableCode, setDisableCode] = useState('');

  const [prefDraft, setPrefDraft] = useState<{
    emailEnquiryUpdates?: boolean;
    emailAiDigest?: boolean;
    inAppEnabled?: boolean;
  }>({});

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  const mfaQuery = useQuery({
    queryKey: ['auth', 'mfa-status'],
    queryFn: fetchMfaStatus,
  });

  const sessionsQuery = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: fetchActiveSessions,
  });

  const prefsQuery = useQuery({
    queryKey: ['notifications', 'preferences'],
    queryFn: fetchNotificationPreferences,
  });

  const emailEnquiryUpdates =
    prefDraft.emailEnquiryUpdates ?? prefsQuery.data?.emailEnquiryUpdates ?? true;
  const emailAiDigest = prefDraft.emailAiDigest ?? prefsQuery.data?.emailAiDigest ?? false;
  const inAppEnabled = prefDraft.inAppEnabled ?? prefsQuery.data?.inAppEnabled ?? true;

  const setupMfaMutation = useMutation({
    mutationFn: setupMfa,
    onSuccess: (data) => {
      setErrorMsg(null);
      setMfaSetup(data);
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to start MFA enrollment.');
    },
  });

  const verifyMfaMutation = useMutation({
    mutationFn: () => verifyMfaSetup(mfaCode.trim()),
    onSuccess: async (data) => {
      setErrorMsg(null);
      setStatusMsg(
        'Two-factor authentication is now enabled. Save your one-time recovery codes below.',
      );
      setRecoveryCodes(data.recoveryCodes ?? []);
      setMfaSetup(null);
      setMfaCode('');
      await queryClient.invalidateQueries({ queryKey: ['auth', 'mfa-status'] });
      await refreshUser();
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Invalid MFA verification code.');
    },
  });

  const disableMfaMutation = useMutation({
    mutationFn: () => disableMfa(disablePwd, disableCode.trim()),
    onSuccess: async () => {
      setErrorMsg(null);
      setStatusMsg('Two-factor authentication disabled.');
      setRecoveryCodes([]);
      setDisablePwd('');
      setDisableCode('');
      await queryClient.invalidateQueries({ queryKey: ['auth', 'mfa-status'] });
      await refreshUser();
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to disable MFA.');
    },
  });

  const revokeOneMutation = useMutation({
    mutationFn: (sessionId: string) => revokeSession(sessionId),
    onSuccess: async () => {
      setErrorMsg(null);
      setStatusMsg('Session revoked successfully.');
      await queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to revoke session.');
    },
  });

  const revokeOthersMutation = useMutation({
    mutationFn: revokeOtherSessions,
    onSuccess: async (count) => {
      setErrorMsg(null);
      setStatusMsg(`Signed out ${String(count)} other active session(s).`);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Unable to sign out other sessions.',
      );
    },
  });

  const prefsMutation = useMutation({
    mutationFn: () =>
      updateNotificationPreferences({
        emailEnquiryUpdates,
        emailAiDigest,
        inAppEnabled,
      }),
    onSuccess: async () => {
      setErrorMsg(null);
      setStatusMsg('Notification preferences saved.');
      setPrefDraft({});
      await queryClient.invalidateQueries({ queryKey: ['notifications', 'preferences'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to save preferences.');
    },
  });

  const onSubmit = async (values: ChangePasswordValues) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await changeUserPassword(values);
      setStatusMsg('Your password has been updated.');
      reset();
    } catch (error) {
      setErrorMsg(error instanceof ApiClientError ? error.message : 'Unable to update password.');
    }
  };

  const handleVerifyMfa = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);
    if (!/^\d{6}$/.test(mfaCode.trim())) {
      setErrorMsg('Enter a valid 6-digit authenticator code.');
      return;
    }
    verifyMfaMutation.mutate();
  };

  const handleExportData = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const payload = await fetchStudentDataExport();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'personal-data-export.json';
      anchor.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Personal data export downloaded.');
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to export personal data.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Security & Privacy"
        title="Account Settings & Security"
        description="Manage your password, TOTP two-factor authentication, active sessions, notification preferences, and personal data export."
      />

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
        >
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {errorMsg}
        </div>
      )}
      {(mfaQuery.isError || sessionsQuery.isError || prefsQuery.isError) && (
        <ErrorState
          title="Partial settings load error"
          message="Some account security details could not be loaded. Please refresh and try again."
        />
      )}

      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Change Password</h2>
        </div>
        <form
          onSubmit={(event) => {
            void handleSubmit(onSubmit)(event);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="current-password"
                className="block text-xs font-semibold text-foreground"
              >
                Current Password
              </label>
              <Input id="current-password" type="password" {...register('currentPassword')} />
              {errors.currentPassword && (
                <p className="text-xs text-destructive">{errors.currentPassword.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-password" className="block text-xs font-semibold text-foreground">
                New Password
              </label>
              <Input id="new-password" type="password" {...register('newPassword')} />
              {errors.newPassword && (
                <p className="text-xs text-destructive">{errors.newPassword.message}</p>
              )}
            </div>
          </div>

          <Button type="submit" isLoading={isSubmitting}>
            Update Password
          </Button>
        </form>
      </Card>

      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">
              Two-Factor Authentication (TOTP MFA)
            </h2>
          </div>
          <Badge variant={mfaQuery.data?.enabled ? 'success' : 'neutral'} size="sm">
            {mfaQuery.data?.enabled ? 'ENABLED' : 'DISABLED'}
          </Badge>
        </div>

        {!mfaQuery.data?.enabled ? (
          <div className="space-y-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setupMfaMutation.mutate();
              }}
              isLoading={setupMfaMutation.isPending}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Set Up Authenticator App
            </Button>

            {mfaSetup && (
              <form
                onSubmit={handleVerifyMfa}
                className="space-y-3 rounded-xl border border-primary-tint-border bg-primary-tint/35 p-4"
              >
                <p className="text-xs text-muted-foreground">
                  Manual secret:{' '}
                  <code className="break-all rounded bg-surface px-2 py-0.5 font-mono text-foreground">
                    {mfaSetup.secretBase32}
                  </code>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    aria-label="6-digit verification code"
                    placeholder="Enter 6-digit code"
                    value={mfaCode}
                    onChange={(e) => {
                      setMfaCode(e.target.value);
                    }}
                    className="max-w-xs"
                  />
                  <Button type="submit" isLoading={verifyMfaMutation.isPending}>
                    Verify &amp; Enable MFA
                  </Button>
                </div>
              </form>
            )}
            {recoveryCodes.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <p className="font-semibold">One-Time MFA Recovery Codes (shown once):</p>
                <div className="mt-2 flex flex-wrap gap-2 font-mono">
                  {recoveryCodes.map((rc) => (
                    <code key={rc} className="rounded-lg bg-white px-2.5 py-1 shadow-2xs">
                      {rc}
                    </code>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {recoveryCodes.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <p className="font-semibold">One-Time MFA Recovery Codes (shown once):</p>
                <div className="mt-2 flex flex-wrap gap-2 font-mono">
                  {recoveryCodes.map((rc) => (
                    <code key={rc} className="rounded-lg bg-white px-2.5 py-1 shadow-2xs">
                      {rc}
                    </code>
                  ))}
                </div>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                type="password"
                aria-label="Current password to disable MFA"
                placeholder="Current password"
                value={disablePwd}
                onChange={(e) => {
                  setDisablePwd(e.target.value);
                }}
              />
              <Input
                aria-label="Current 6-digit MFA code"
                placeholder="6-digit or recovery code"
                value={disableCode}
                onChange={(e) => {
                  setDisableCode(e.target.value);
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  disableMfaMutation.mutate();
                }}
                isLoading={disableMfaMutation.isPending}
              >
                Disable MFA
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Laptop className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">Active Sessions</h2>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              revokeOthersMutation.mutate();
            }}
            isLoading={revokeOthersMutation.isPending}
          >
            Sign Out Other Sessions
          </Button>
        </div>

        {sessionsQuery.data && sessionsQuery.data.length > 0 ? (
          <ul className="space-y-2 text-sm">
            {sessionsQuery.data.map((s) => (
              <li
                key={s.sessionId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs">{s.sessionId.slice(0, 12)}…</span>
                  {s.current && (
                    <Badge variant="primary" size="sm">
                      Current Session
                    </Badge>
                  )}
                </div>
                {!s.current && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      revokeOneMutation.mutate(s.sessionId);
                    }}
                  >
                    Revoke
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Active server session tracked via HttpOnly cookie.
          </p>
        )}
      </Card>

      <div className="grid gap-6 sm:grid-cols-2">
        <Card className="space-y-3 p-6">
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">Notification Preferences</h2>
          </div>
          <label className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-sm">
            <input
              type="checkbox"
              checked={inAppEnabled}
              className="accent-primary"
              onChange={(e) => {
                setPrefDraft((prev) => ({ ...prev, inAppEnabled: e.target.checked }));
              }}
            />
            <span>In-app notifications</span>
          </label>
          <label className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-sm">
            <input
              type="checkbox"
              checked={emailEnquiryUpdates}
              className="accent-primary"
              onChange={(e) => {
                setPrefDraft((prev) => ({ ...prev, emailEnquiryUpdates: e.target.checked }));
              }}
            />
            <span>Email updates for enquiry replies</span>
          </label>
          <label className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-sm">
            <input
              type="checkbox"
              checked={emailAiDigest}
              className="accent-primary"
              onChange={(e) => {
                setPrefDraft((prev) => ({ ...prev, emailAiDigest: e.target.checked }));
              }}
            />
            <span>Weekly AI assistant digest</span>
          </label>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              prefsMutation.mutate();
            }}
            isLoading={prefsMutation.isPending}
          >
            Save Preferences
          </Button>
        </Card>

        <Card className="flex flex-col justify-between space-y-4 p-6">
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              Data Portability (DPDP / GDPR)
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Download a JSON archive containing your profile, saved colleges, enquiries, AI chat
              history metadata, and personal vault metadata.
            </p>
          </div>
          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                void handleExportData();
              }}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export My Data (JSON)
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
