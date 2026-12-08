import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { normalizeApiError } from '@/services/api/apiErrors';
import {
  fetchNotificationPreferences,
  updateNotificationPreferences,
} from '@/services/api/notificationsApi';

export interface NotificationPrefsSectionProps {
  onStatus: (message: string) => void;
  onError: (message: string) => void;
}

export function NotificationPrefsSection({ onStatus, onError }: NotificationPrefsSectionProps) {
  const queryClient = useQueryClient();
  const [prefDraft, setPrefDraft] = useState<{
    emailEnquiryUpdates?: boolean;
    emailAiDigest?: boolean;
    inAppEnabled?: boolean;
  }>({});

  const prefsQuery = useQuery({
    queryKey: ['notifications', 'preferences'],
    queryFn: fetchNotificationPreferences,
  });

  const emailEnquiryUpdates =
    prefDraft.emailEnquiryUpdates ?? prefsQuery.data?.emailEnquiryUpdates ?? true;
  const emailAiDigest = prefDraft.emailAiDigest ?? prefsQuery.data?.emailAiDigest ?? false;
  const inAppEnabled = prefDraft.inAppEnabled ?? prefsQuery.data?.inAppEnabled ?? true;

  const prefsMutation = useMutation({
    mutationFn: () =>
      updateNotificationPreferences({
        emailEnquiryUpdates,
        emailAiDigest,
        inAppEnabled,
      }),
    onSuccess: async () => {
      setPrefDraft({});
      onStatus('Notification preferences saved.');
      await queryClient.invalidateQueries({ queryKey: ['notifications', 'preferences'] });
    },
    onError: (err) => {
      onError(normalizeApiError(err).message);
    },
  });

  return (
    <Card className="space-y-3 border-border p-5 shadow-card sm:p-6">
      <div className="flex items-center gap-2">
        <BellRing className="h-4 w-4 text-primary" strokeWidth={1.5} aria-hidden="true" />
        <h2 className="text-base font-semibold text-foreground">Notification Preferences</h2>
      </div>

      {prefsQuery.isLoading ? (
        <div role="status" aria-label="Loading notification preferences" className="space-y-2 py-1">
          <div className="h-10 rounded-lg bg-surface-subtle" />
          <div className="h-10 rounded-lg bg-surface-subtle" />
          <div className="h-10 rounded-lg bg-surface-subtle" />
        </div>
      ) : prefsQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900"
        >
          <span>Unable to load notification preferences right now.</span>
          <button
            type="button"
            onClick={() => {
              void prefsQuery.refetch();
            }}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-red-200 bg-white px-3 font-medium text-red-800 hover:bg-red-100/40"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-subtle px-3 py-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={inAppEnabled}
              className="h-4 w-4 accent-primary"
              onChange={(e) => {
                setPrefDraft((prev) => ({ ...prev, inAppEnabled: e.target.checked }));
              }}
            />
            <span>In-app notifications</span>
          </label>
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-subtle px-3 py-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={emailEnquiryUpdates}
              className="h-4 w-4 accent-primary"
              onChange={(e) => {
                setPrefDraft((prev) => ({ ...prev, emailEnquiryUpdates: e.target.checked }));
              }}
            />
            <span>Email updates for enquiry replies</span>
          </label>
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-subtle px-3 py-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={emailAiDigest}
              className="h-4 w-4 accent-primary"
              onChange={(e) => {
                setPrefDraft((prev) => ({ ...prev, emailAiDigest: e.target.checked }));
              }}
            />
            <span>Weekly AI assistant digest</span>
          </label>
          <div className="pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                prefsMutation.mutate();
              }}
              isLoading={prefsMutation.isPending}
              className="min-h-10"
            >
              Save Preferences
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
