import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { useMemo, useState, type SubmitEvent } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/features/auth/useAuth';
import { normalizeApiError } from '@/services/api/apiErrors';
import {
  disableMfa,
  fetchMfaStatus,
  setupMfa,
  verifyMfaSetup,
  type MfaSetupData,
} from '@/services/api/authApi';
import { generateLocalQrMatrix } from '@/utils/localQrSvg';

export interface MfaSecuritySectionProps {
  onStatus: (message: string) => void;
  onError: (message: string) => void;
}

export function MfaSecuritySection({ onStatus, onError }: MfaSecuritySectionProps) {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();

  const [mfaSetup, setMfaSetup] = useState<MfaSetupData | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [mfaCode, setMfaCode] = useState('');
  const [copiedTarget, setCopiedTarget] = useState<'uri' | 'secret' | null>(null);

  const [confirmDisableOpen, setConfirmDisableOpen] = useState(false);
  const [disablePwd, setDisablePwd] = useState('');
  const [disableCode, setDisableCode] = useState('');

  const mfaQuery = useQuery({
    queryKey: ['auth', 'mfa-status'],
    queryFn: fetchMfaStatus,
  });

  const qrMatrix = useMemo(() => {
    if (!mfaSetup?.otpauthUri) {
      return null;
    }
    return generateLocalQrMatrix(mfaSetup.otpauthUri);
  }, [mfaSetup]);

  const setupMfaMutation = useMutation({
    mutationFn: setupMfa,
    onSuccess: (data) => {
      setMfaSetup(data);
    },
    onError: (err) => {
      onError(normalizeApiError(err).message);
    },
  });

  const verifyMfaMutation = useMutation({
    mutationFn: () => verifyMfaSetup(mfaCode.trim()),
    onSuccess: async (data) => {
      setRecoveryCodes(data.recoveryCodes ?? []);
      setMfaSetup(null);
      setMfaCode('');
      setCopiedTarget(null);
      onStatus(
        'Two-factor authentication is now enabled. Save your one-time recovery codes below.',
      );
      await queryClient.invalidateQueries({ queryKey: ['auth', 'mfa-status'] });
      await refreshUser();
    },
    onError: (err) => {
      onError(normalizeApiError(err).message);
    },
  });

  const disableMfaMutation = useMutation({
    mutationFn: () => disableMfa(disablePwd, disableCode.trim()),
    onSuccess: async () => {
      setConfirmDisableOpen(false);
      setRecoveryCodes([]);
      setDisablePwd('');
      setDisableCode('');
      onStatus('Two-factor authentication disabled.');
      await queryClient.invalidateQueries({ queryKey: ['auth', 'mfa-status'] });
      await refreshUser();
    },
    onError: (err) => {
      onError(normalizeApiError(err).message);
    },
  });

  const handleCopy = async (text: string, target: 'uri' | 'secret') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      onStatus(
        target === 'uri'
          ? 'Authenticator setup URI copied cleanly.'
          : 'Manual secret key copied cleanly.',
      );
    } catch {
      onError('Clipboard copy was blocked by the browser. Select and copy the value manually.');
    }
  };

  const handleVerifyMfa = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(mfaCode.trim())) {
      onError('Enter a valid 6-digit authenticator code.');
      return;
    }
    verifyMfaMutation.mutate();
  };

  const handleConfirmDisable = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!disablePwd) {
      onError('Enter your current password to disable two-factor authentication.');
      return;
    }
    if (!disableCode.trim()) {
      onError('Enter a 6-digit authenticator code or recovery code.');
      return;
    }
    disableMfaMutation.mutate();
  };

  return (
    <Card className="space-y-4 border-border p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" strokeWidth={1.5} aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">
            Two-Factor Authentication (TOTP MFA)
          </h2>
        </div>

        {mfaQuery.isLoading ? (
          <span aria-label="Loading MFA status" className="h-6 w-20 rounded-md bg-surface-subtle" />
        ) : mfaQuery.isError ? (
          <Badge variant="neutral" size="sm">
            Unavailable
          </Badge>
        ) : (
          <Badge variant={mfaQuery.data?.enabled ? 'success' : 'neutral'} size="sm">
            {mfaQuery.data?.enabled ? 'Enabled' : 'Not enabled'}
          </Badge>
        )}
      </div>

      {mfaQuery.isLoading ? (
        <div
          role="status"
          aria-label="Loading two-factor authentication settings"
          className="space-y-2 py-2"
        >
          <div className="h-10 w-52 rounded-xl bg-surface-subtle" />
          <div className="h-4 w-72 rounded bg-surface-subtle" />
        </div>
      ) : mfaQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900"
        >
          <span>Unable to determine your two-factor authentication status right now.</span>
          <button
            type="button"
            onClick={() => {
              void mfaQuery.refetch();
            }}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-red-200 bg-white px-3 font-medium text-red-800 hover:bg-red-100/40"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : !mfaQuery.data?.enabled ? (
        <div className="space-y-4">
          {!mfaSetup && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setupMfaMutation.mutate();
              }}
              isLoading={setupMfaMutation.isPending}
              className="min-h-10"
            >
              <KeyRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Set Up Authenticator App
            </Button>
          )}

          {mfaSetup && (
            <form
              onSubmit={handleVerifyMfa}
              className="space-y-4 rounded-xl border border-primary/20 bg-primary-tint/45 p-4 sm:p-5"
            >
              <div className="grid gap-5 md:grid-cols-[auto_minmax(0,1fr)] md:items-start">
                {qrMatrix && (
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-white p-3">
                    <svg
                      role="img"
                      aria-label="Authenticator setup QR code"
                      viewBox={`0 0 ${String(qrMatrix.length + 8)} ${String(qrMatrix.length + 8)}`}
                      className="h-36 w-36"
                    >
                      <rect
                        width={qrMatrix.length + 8}
                        height={qrMatrix.length + 8}
                        fill="var(--color-surface)"
                      />
                      {qrMatrix.map((row, r) =>
                        row.map((dark, c) =>
                          dark ? (
                            <rect
                              key={`${String(r)}-${String(c)}`}
                              x={c + 4}
                              y={r + 4}
                              width={1}
                              height={1}
                              fill="var(--color-foreground)"
                            />
                          ) : null,
                        ),
                      )}
                    </svg>
                    <p className="text-center font-mono text-xs text-muted-foreground">
                      Generated locally
                    </p>
                  </div>
                )}

                <div className="min-w-0 space-y-3">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">Setup Instructions</p>
                    <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-muted-foreground">
                      <li>
                        Open an authenticator app (Google Authenticator, Microsoft Authenticator, or
                        1Password) and scan the locally generated QR code.
                      </li>
                      <li>Or copy the setup URI or manual secret key below.</li>
                      <li>Enter the 6-digit verification code to confirm activation.</li>
                    </ol>
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-white px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-muted-foreground">Manual secret</p>
                        <code className="block break-all font-mono text-xs text-foreground">
                          {mfaSetup.secretBase32}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopy(mfaSetup.secretBase32, 'secret');
                        }}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-surface-subtle px-3 text-xs font-medium text-foreground hover:bg-secondary"
                      >
                        {copiedTarget === 'secret' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedTarget === 'secret' ? 'Copied' : 'Copy Secret'}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-white px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-muted-foreground">Setup URI</p>
                        <code className="block truncate font-mono text-xs text-foreground">
                          {mfaSetup.otpauthUri}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopy(mfaSetup.otpauthUri, 'uri');
                        }}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-surface-subtle px-3 text-xs font-medium text-foreground hover:bg-secondary"
                      >
                        {copiedTarget === 'uri' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedTarget === 'uri' ? 'Copied' : 'Copy Setup URI'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-primary/15 pt-3">
                <Input
                  aria-label="6-digit verification code"
                  placeholder="Enter 6-digit code"
                  value={mfaCode}
                  onChange={(e) => {
                    setMfaCode(e.target.value);
                  }}
                  className="min-h-10 max-w-xs"
                />
                <Button
                  type="submit"
                  isLoading={verifyMfaMutation.isPending}
                  className="min-h-10 bg-primary bg-none shadow-none hover:bg-primary-hover"
                >
                  Verify &amp; Enable MFA
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setMfaSetup(null);
                    setMfaCode('');
                  }}
                  className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-foreground hover:bg-surface-subtle"
                >
                  Cancel Setup
                </button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {!confirmDisableOpen ? (
            <button
              type="button"
              onClick={() => {
                setConfirmDisableOpen(true);
              }}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border border-border bg-white px-4 text-xs font-medium text-muted-foreground transition-colors hover:border-red-200 hover:bg-red-50 hover:text-destructive"
            >
              Disable MFA
            </button>
          ) : (
            <form
              onSubmit={handleConfirmDisable}
              aria-label="Confirm disabling two-factor authentication"
              className="space-y-3 rounded-xl border border-red-200 bg-red-50/55 p-4"
            >
              <p className="text-xs font-semibold text-red-900">
                Confirm disabling two-factor authentication for your account
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  type="password"
                  aria-label="Current password to disable MFA"
                  placeholder="Current password"
                  value={disablePwd}
                  onChange={(e) => {
                    setDisablePwd(e.target.value);
                  }}
                  className="min-h-10"
                />
                <Input
                  aria-label="Current 6-digit MFA code"
                  placeholder="6-digit or recovery code"
                  value={disableCode}
                  onChange={(e) => {
                    setDisableCode(e.target.value);
                  }}
                  className="min-h-10"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="submit"
                  variant="destructive"
                  isLoading={disableMfaMutation.isPending}
                  className="min-h-10"
                >
                  Confirm Disable MFA
                </Button>
                <button
                  type="button"
                  disabled={disableMfaMutation.isPending}
                  onClick={() => {
                    setConfirmDisableOpen(false);
                    setDisablePwd('');
                    setDisableCode('');
                  }}
                  className="inline-flex min-h-10 cursor-pointer items-center rounded-[10px] border border-border bg-white px-3.5 text-xs font-medium text-foreground hover:bg-surface-subtle"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {recoveryCodes.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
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
    </Card>
  );
}
