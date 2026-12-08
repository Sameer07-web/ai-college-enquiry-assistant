import { X } from 'lucide-react';
import { useState } from 'react';
import { ActiveSessionsSection } from '@/features/student/components/ActiveSessionsSection';
import { DataExportSection } from '@/features/student/components/DataExportSection';
import { MfaSecuritySection } from '@/features/student/components/MfaSecuritySection';
import { NotificationPrefsSection } from '@/features/student/components/NotificationPrefsSection';
import { PasswordSection } from '@/features/student/components/PasswordSection';

export function AccountSettingsPage() {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleStatus = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
  };

  const handleError = (msg: string) => {
    setStatusMsg(null);
    setErrorMsg(msg);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-1.5 border-b border-border pb-5">
        <p className="font-mono text-xs text-muted-foreground">Security &amp; Privacy</p>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
          Account Settings &amp; Security
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your password, TOTP two-factor authentication, active sessions, notification
          preferences, and personal data export.
        </p>
      </header>

      {statusMsg && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900"
        >
          <span>{statusMsg}</span>
          <button
            type="button"
            aria-label="Dismiss status message"
            onClick={() => {
              setStatusMsg(null);
            }}
            className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-900"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            aria-label="Dismiss error message"
            onClick={() => {
              setErrorMsg(null);
            }}
            className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <PasswordSection onStatus={handleStatus} onError={handleError} />
      <MfaSecuritySection onStatus={handleStatus} onError={handleError} />
      <ActiveSessionsSection onStatus={handleStatus} onError={handleError} />

      <div className="grid gap-6 sm:grid-cols-2">
        <NotificationPrefsSection onStatus={handleStatus} onError={handleError} />
        <DataExportSection onStatus={handleStatus} onError={handleError} />
      </div>
    </div>
  );
}
