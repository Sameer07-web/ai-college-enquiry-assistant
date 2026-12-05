import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Bot, CheckCircle2, FileText, Settings, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonVariants } from '@/components/ui/buttonVariants';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import {
  getEligibleAdminMemberships,
  resolvePrimaryAdminMembership,
} from '@/features/auth/membershipUtils';
import { useAuth } from '@/features/auth/useAuth';
import { fetchCollegeAiSettings, updateCollegeAiSettings } from '@/services/api/adminApi';

const aiSettingsSchema = z.object({
  assistantName: z
    .string()
    .trim()
    .min(2, 'Assistant name must be at least 2 characters')
    .max(120, 'Assistant name must not exceed 120 characters'),
  welcomeMessage: z
    .string()
    .trim()
    .min(5, 'Welcome message must be at least 5 characters')
    .max(500, 'Welcome message must not exceed 500 characters'),
  abstentionFallbackNotice: z
    .string()
    .trim()
    .min(5, 'Fallback notice must be at least 5 characters')
    .max(500, 'Fallback notice must not exceed 500 characters'),
  topK: z
    .number({ error: 'Enter a valid whole number for Top K' })
    .int('Top K must be a whole number')
    .min(1, 'Top K must be at least 1')
    .max(15, 'Top K must not exceed 15'),
  similarityThreshold: z
    .number({ error: 'Enter a valid decimal threshold' })
    .min(0.05, 'Threshold must be at least 0.05')
    .max(0.95, 'Threshold must not exceed 0.95'),
});

type AiSettingsFormValues = z.infer<typeof aiSettingsSchema>;

export function AdminSettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const eligibleMemberships = getEligibleAdminMemberships(user, true);
  const [selectedCollegeId, setSelectedCollegeId] = useState('');
  const activeMembership = resolvePrimaryAdminMembership(user, {
    requireCollegeAdmin: true,
    selectedCollegeId,
  });
  const collegeSlug = activeMembership?.collegeId ?? '';
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const settingsQuery = useQuery({
    queryKey: ['admin', 'ai-settings', collegeSlug],
    queryFn: () => fetchCollegeAiSettings(collegeSlug),
    enabled: Boolean(collegeSlug),
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AiSettingsFormValues>({
    resolver: zodResolver(aiSettingsSchema),
    values: settingsQuery.data
      ? {
          assistantName: settingsQuery.data.assistantName,
          welcomeMessage: settingsQuery.data.welcomeMessage,
          abstentionFallbackNotice: settingsQuery.data.abstentionFallbackNotice,
          topK: settingsQuery.data.topK,
          similarityThreshold: settingsQuery.data.similarityThreshold,
        }
      : undefined,
  });

  const saveMutation = useMutation({
    mutationFn: (values: AiSettingsFormValues) => updateCollegeAiSettings(collegeSlug, values),
    onSuccess: async (updated) => {
      setSavedBanner(
        `Saved settings for ${updated.assistantName} (Top K: ${String(updated.topK)}, Similarity: ${String(updated.similarityThreshold)}).`,
      );
      await queryClient.invalidateQueries({ queryKey: ['admin', 'ai-settings', collegeSlug] });
      await queryClient.invalidateQueries({ queryKey: ['chat', 'profile', collegeSlug] });
    },
  });

  if (settingsQuery.isLoading) {
    return <LoadingIndicator variant="panel" label="Loading AI Assistant configuration..." />;
  }

  if (settingsQuery.isError || !settingsQuery.data) {
    return (
      <ErrorState
        title="Could not load AI Assistant settings"
        message="Unable to load saved assistant and RAG retrieval settings."
        onRetry={() => {
          void settingsQuery.refetch();
        }}
      />
    );
  }

  const savedData = settingsQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="College Administration"
        badge={
          <Badge variant="primary" size="sm">
            {collegeSlug}
          </Badge>
        }
        title="AI Assistant Settings"
        description={`Configure assistant persona, student onboarding welcome prompt, and RAG retrieval bounds for ${savedData.collegeName}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {eligibleMemberships.length > 1 && (
              <Select
                aria-label="Active college workspace"
                size="sm"
                value={collegeSlug}
                onChange={(e) => {
                  setSelectedCollegeId(e.target.value);
                  setSavedBanner(null);
                }}
              >
                {eligibleMemberships.map((m) => (
                  <option key={m.collegeId} value={m.collegeId}>
                    {m.collegeName} ({m.role})
                  </option>
                ))}
              </Select>
            )}
            <Link to="/admin/chat" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              <Bot className="h-4 w-4" aria-hidden="true" />
              <span>Test AI Chat</span>
            </Link>
          </div>
        }
      />

      {savedBanner && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{savedBanner}</span>
        </div>
      )}

      {saveMutation.isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {saveMutation.error instanceof Error
            ? saveMutation.error.message
            : 'Unable to save AI assistant settings.'}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary-tint-border bg-primary-tint text-primary">
              <SlidersHorizontal className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Assistant Persona &amp; Retrieval Parameters
              </h2>
              <p className="text-xs text-muted-foreground">
                Changes apply immediately to tenant RAG queries and student chat headers.
              </p>
            </div>
          </div>

          <form
            noValidate
            onSubmit={(event) => {
              setSavedBanner(null);
              void handleSubmit((values) => {
                saveMutation.mutate(values);
              })(event);
            }}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="ai-assistant-name"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                Assistant Display Name
              </label>
              <Input
                id="ai-assistant-name"
                placeholder="e.g., Riverside Admissions Guide"
                error={errors.assistantName?.message}
                {...register('assistantName')}
              />
            </div>

            <div>
              <label
                htmlFor="ai-welcome-message"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                Student Welcome Message
              </label>
              <Textarea
                id="ai-welcome-message"
                rows={3}
                placeholder="Introduce your AI assistant and what prospective students can ask..."
                error={errors.welcomeMessage?.message}
                {...register('welcomeMessage')}
              />
            </div>

            <div>
              <label
                htmlFor="ai-fallback-notice"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                Abstention Escalation Notice
              </label>
              <Textarea
                id="ai-fallback-notice"
                rows={2}
                placeholder="Guidance displayed when documents do not verify an answer..."
                error={errors.abstentionFallbackNotice?.message}
                {...register('abstentionFallbackNotice')}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="ai-top-k"
                  className="mb-1.5 block text-xs font-semibold text-foreground"
                >
                  Retrieved Context Chunks (Top K: 1–15)
                </label>
                <Input
                  id="ai-top-k"
                  type="number"
                  min={1}
                  max={15}
                  step={1}
                  error={errors.topK?.message}
                  {...register('topK', { valueAsNumber: true })}
                />
              </div>

              <div>
                <label
                  htmlFor="ai-similarity-threshold"
                  className="mb-1.5 block text-xs font-semibold text-foreground"
                >
                  Similarity Threshold (0.05–0.95)
                </label>
                <Input
                  id="ai-similarity-threshold"
                  type="number"
                  min={0.05}
                  max={0.95}
                  step={0.05}
                  error={errors.similarityThreshold?.message}
                  {...register('similarityThreshold', { valueAsNumber: true })}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
              <Button type="submit" isLoading={saveMutation.isPending}>
                <Settings className="h-4 w-4" aria-hidden="true" />
                Save AI Settings
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-5 lg:col-span-5">
          <Card className="p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">Live Student Preview</h2>
              <Badge variant="success" size="sm">
                Active Config
              </Badge>
            </div>
            <div className="space-y-3 rounded-2xl border border-primary-tint-border bg-primary-tint/35 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
                <Bot className="h-4 w-4" aria-hidden="true" />
                <span>{savedData.assistantName}</span>
              </div>
              <p className="text-sm leading-relaxed text-foreground">{savedData.welcomeMessage}</p>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <span className="font-semibold">When no citation matches: </span>
                {savedData.abstentionFallbackNotice}
              </div>
              <div className="flex flex-wrap gap-2 pt-1 text-xs text-muted-foreground">
                <Badge variant="neutral" size="sm">
                  Top K: {savedData.topK}
                </Badge>
                <Badge variant="neutral" size="sm">
                  Min Similarity: {savedData.similarityThreshold}
                </Badge>
              </div>
            </div>
          </Card>

          <Card className="space-y-3 p-6">
            <h2 className="text-base font-semibold text-foreground">Related Controls</h2>
            <Link
              to="/admin/documents"
              className="flex items-center justify-between rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary-tint-border hover:bg-primary-tint/55"
            >
              <span className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Manage Indexed PDFs</span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Link>
            <Link
              to="/admin/analytics"
              className="flex items-center justify-between rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary-tint-border hover:bg-primary-tint/55"
            >
              <span className="flex items-center gap-2.5">
                <Bot className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Review AI Audit &amp; Chat Logs</span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
