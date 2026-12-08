import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  Download,
  FileSearch,
  Layers,
  Play,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState, type SubmitEvent } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { ApiClientError } from '@/services/api/apiErrors';
import {
  bootstrapRagBenchmark,
  executeRagEvaluationRun,
  exportRagEvaluationReport,
  fetchRagEvalOverview,
  fetchRagEvaluationRunDetail,
  type RunDetailDto,
  type RunSummaryDto,
} from '@/services/api/ragEvalApi';
import { getStatusBadgeVariant } from '@/utils/statusBadge';

function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

function formatMs(ms: number): string {
  return `${ms.toFixed(1)} ms`;
}

function formatDelta(base: number, next: number, asPercent = true): string {
  const diff = next - base;
  const sign = diff > 0 ? '+' : '';
  return asPercent ? `${sign}${(diff * 100).toFixed(1)} pp` : `${sign}${diff.toFixed(1)} ms`;
}

export function RagEvaluationPage() {
  const queryClient = useQueryClient();
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [compareRunId, setCompareRunId] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const [experimentLabel, setExperimentLabel] = useState('Baseline topK=5 thr=0.25');
  const [topKInput, setTopKInput] = useState('5');
  const [thresholdInput, setThresholdInput] = useState('0.25');
  const [fieldErrors, setFieldErrors] = useState<{ topK?: string; threshold?: string }>({});
  const [categoryFilterEnabled, setCategoryFilterEnabled] = useState(false);

  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['platform', 'rag-evaluation', 'overview'],
    queryFn: fetchRagEvalOverview,
  });

  const effectiveSelectedRunId =
    selectedRunId ??
    overviewQuery.data?.latestRun?.run.runId ??
    overviewQuery.data?.runHistory[0]?.runId ??
    null;

  const effectiveCompareRunId =
    compareRunId ||
    overviewQuery.data?.runHistory.find((r) => r.runId !== effectiveSelectedRunId)?.runId ||
    '';

  const runDetailQuery = useQuery({
    queryKey: ['platform', 'rag-evaluation', 'run', effectiveSelectedRunId],
    queryFn: () => fetchRagEvaluationRunDetail(effectiveSelectedRunId ?? ''),
    enabled:
      Boolean(effectiveSelectedRunId) &&
      effectiveSelectedRunId !== overviewQuery.data?.latestRun?.run.runId,
  });

  const activeDetail: RunDetailDto | null = useMemo(() => {
    if (!overviewQuery.data?.latestRun) {
      return runDetailQuery.data ?? null;
    }
    if (
      !effectiveSelectedRunId ||
      effectiveSelectedRunId === overviewQuery.data.latestRun.run.runId
    ) {
      return overviewQuery.data.latestRun;
    }
    return runDetailQuery.data ?? overviewQuery.data.latestRun;
  }, [overviewQuery.data, effectiveSelectedRunId, runDetailQuery.data]);

  const bootstrapMutation = useMutation({
    mutationFn: bootstrapRagBenchmark,
    onSuccess: async (ds) => {
      setActionError(null);
      setActionSuccess(
        `Benchmark "${ds.datasetCode}" (${String(ds.questionCount)} questions) and multi-college fixtures are ready.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['platform', 'rag-evaluation'] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to bootstrap dataset.');
    },
  });

  const runMutation = useMutation({
    mutationFn: executeRagEvaluationRun,
    onSuccess: async (detail) => {
      setActionError(null);
      setActionSuccess(
        `Completed "${detail.run.experimentLabel}" across ${String(detail.run.totalQuestions)} questions (Recall@K ${formatPercent(detail.run.recallAtK)}, Groundedness ${formatPercent(detail.run.groundednessScore)}).`,
      );
      setSelectedRunId(detail.run.runId);
      await queryClient.invalidateQueries({ queryKey: ['platform', 'rag-evaluation'] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to run evaluation.');
    },
  });

  function handleRunSubmit(e: SubmitEvent) {
    e.preventDefault();
    const topK = Number(topKInput.trim());
    const similarityThreshold = Number(thresholdInput.trim());
    const nextErrors: typeof fieldErrors = {};

    if (!Number.isInteger(topK) || topK < 1 || topK > 20) {
      nextErrors.topK = 'Enter a whole number from 1 to 20.';
    }
    if (
      thresholdInput.trim() === '' ||
      !Number.isFinite(similarityThreshold) ||
      similarityThreshold < 0 ||
      similarityThreshold > 0.99
    ) {
      nextErrors.threshold = 'Enter a similarity threshold from 0 to 0.99.';
    }

    setFieldErrors(nextErrors);
    setActionError(null);
    setActionSuccess(null);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    runMutation.mutate({
      experimentLabel: experimentLabel.trim() || undefined,
      topK,
      similarityThreshold,
      categoryFilterEnabled,
    });
  }

  async function handleExport(runId: string, format: 'json' | 'csv') {
    try {
      const content = await exportRagEvaluationReport(runId, format);
      const blob = new Blob([content], {
        type: format === 'csv' ? 'text/csv;charset=utf-8;' : 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `rag-evaluation-${runId}.${format}`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : 'Failed to export evaluation report.',
      );
    }
  }

  const runHistory: RunSummaryDto[] = overviewQuery.data?.runHistory ?? [];
  const compareRun = runHistory.find((r) => r.runId === effectiveCompareRunId) ?? null;

  const filteredIssues = useMemo(() => {
    const items = activeDetail?.unansweredOrFailedQuestions ?? [];
    if (categoryFilter === 'ALL') {
      return items;
    }
    return items.filter((item) => item.category === categoryFilter);
  }, [activeDetail, categoryFilter]);

  const categoriesAvailable = useMemo(() => {
    const cats = activeDetail?.categoryBreakdowns.map((c) => c.category) ?? [];
    return ['ALL', ...cats];
  }, [activeDetail]);

  if (overviewQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Platform Super Admin"
          title="RAG Evaluation & AI Reliability"
          description="Reproducible retrieval accuracy, citation verification, groundedness, abstention behavior, and latency telemetry."
        />
        <LoadingIndicator label="Loading RAG evaluation benchmark and run history..." />
      </div>
    );
  }

  if (overviewQuery.isError) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Platform Super Admin"
          title="RAG Evaluation & AI Reliability"
          description="Internal quality telemetry restricted to Platform Administrators."
        />
        <ErrorState
          title="Unable to load RAG evaluation dashboard"
          message={
            overviewQuery.error instanceof ApiClientError
              ? overviewQuery.error.message
              : 'The evaluation service returned an unexpected error.'
          }
          onRetry={() => {
            void overviewQuery.refetch();
          }}
        />
      </div>
    );
  }

  const overview = overviewQuery.data;
  if (!overview) {
    return null;
  }
  const currentRun = activeDetail?.run ?? null;
  const maxCategoryLatency = Math.max(
    1,
    ...(activeDetail?.categoryBreakdowns.map((c) => c.avgTotalLatencyMs) ?? [1]),
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Platform Super Admin"
        title="RAG Evaluation & AI Reliability"
        badge={
          <Badge variant={overview.externalLlmConfigured ? 'success' : 'warning'} size="md">
            {overview.externalLlmConfigured ? 'External LLM Active' : 'Local Grounded Mode'}
          </Badge>
        }
        description="Measure Recall@K, MRR, Precision@K, citation correctness, groundedness, abstention reliability, and P95 latency across controlled multi-college benchmarks."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              isLoading={bootstrapMutation.isPending}
              onClick={() => {
                bootstrapMutation.mutate();
              }}
            >
              <Database className="h-4 w-4" />
              Prepare 120-Q Benchmark
            </Button>
            {currentRun && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void handleExport(currentRun.runId, 'json');
                  }}
                >
                  <Download className="h-4 w-4" />
                  Export JSON
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void handleExport(currentRun.runId, 'csv');
                  }}
                >
                  <Download className="h-4 w-4" />
                  Export CSV
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* Explicit LLM Judge & Token Availability Notice */}
      <Card
        className={
          overview.externalLlmConfigured
            ? 'border-emerald-200 bg-emerald-50/70 p-4'
            : 'border-amber-200 bg-amber-50/70 p-4'
        }
      >
        <div className="flex items-start gap-3">
          {overview.externalLlmConfigured ? (
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          )}
          <div className="space-y-1 text-sm">
            <p className="font-semibold text-foreground">
              Evaluation Engine Mode &amp; LLM-as-Judge Availability
            </p>
            <p className="text-muted-foreground">{overview.llmJudgeNote}</p>
          </div>
        </div>
      </Card>

      {actionSuccess && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {actionSuccess}
        </div>
      )}
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {actionError}
        </div>
      )}

      {/* Experiment Runner Card */}
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Execute Reproducible Evaluation Run
            </h2>
            <p className="text-xs text-muted-foreground">
              Runs all 120 questions across 3 synthetic college tenants and persists retrieval,
              citation, groundedness, and latency telemetry without modifying tenant user quotas.
            </p>
          </div>
          {overview.datasets[0] && (
            <Badge variant="primary">
              {overview.datasets[0].datasetCode} ({overview.datasets[0].questionCount} Qs)
            </Badge>
          )}
        </div>

        <form
          onSubmit={handleRunSubmit}
          className="grid gap-4 md:grid-cols-5 md:items-end"
          noValidate
        >
          <div className="md:col-span-2">
            <label
              htmlFor="eval-label"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Experiment Label
            </label>
            <Input
              id="eval-label"
              value={experimentLabel}
              onChange={(e) => {
                setExperimentLabel(e.target.value);
              }}
              placeholder="e.g., topK=8 threshold=0.20"
            />
          </div>
          <div>
            <label
              htmlFor="eval-topk"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Top-K Chunks (1-20)
            </label>
            <Input
              id="eval-topk"
              type="number"
              min={1}
              max={20}
              value={topKInput}
              step={1}
              aria-invalid={Boolean(fieldErrors.topK)}
              aria-describedby={fieldErrors.topK ? 'eval-topk-error' : undefined}
              onChange={(e) => {
                setTopKInput(e.target.value);
              }}
            />
            {fieldErrors.topK && (
              <p id="eval-topk-error" role="alert" className="mt-1 text-xs text-destructive">
                {fieldErrors.topK}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="eval-threshold"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Similarity Threshold
            </label>
            <Input
              id="eval-threshold"
              type="number"
              min={0}
              max={0.99}
              step="any"
              value={thresholdInput}
              aria-invalid={Boolean(fieldErrors.threshold)}
              aria-describedby={fieldErrors.threshold ? 'eval-threshold-error' : undefined}
              onChange={(e) => {
                setThresholdInput(e.target.value);
              }}
            />
            {fieldErrors.threshold && (
              <p id="eval-threshold-error" role="alert" className="mt-1 text-xs text-destructive">
                {fieldErrors.threshold}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-border accent-primary"
                checked={categoryFilterEnabled}
                onChange={(e) => {
                  setCategoryFilterEnabled(e.target.checked);
                }}
              />
              Enable Category Metadata Filter
            </label>
            <Button type="submit" isLoading={runMutation.isPending}>
              <Play className="h-4 w-4" />
              Run Evaluation
            </Button>
          </div>
        </form>
      </Card>

      {!currentRun ? (
        <EmptyState
          title="No evaluation runs recorded yet"
          description="Click Prepare 120-Q Benchmark and then Run Evaluation above to establish a baseline report."
          action={
            <Button
              isLoading={runMutation.isPending}
              onClick={() => {
                runMutation.mutate({
                  experimentLabel: 'Initial Baseline topK=5 thr=0.25',
                  topK: 5,
                  similarityThreshold: 0.25,
                  categoryFilterEnabled: false,
                });
              }}
            >
              <Play className="h-4 w-4" />
              Run Baseline Now
            </Button>
          }
        />
      ) : (
        <>
          {/* Section 1: Evaluation Overview KPIs */}
          <section aria-labelledby="eval-overview-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="eval-overview-heading"
                className="text-lg font-semibold text-foreground flex items-center gap-2"
              >
                <Activity className="h-5 w-5 text-primary" />
                Evaluation Overview: {currentRun.experimentLabel}
              </h2>
              <div className="flex flex-wrap gap-2">
                <Badge variant={getStatusBadgeVariant(currentRun.status)}>
                  {currentRun.status}
                </Badge>
                <Badge variant="neutral">topK={currentRun.topK}</Badge>
                <Badge variant="neutral">threshold={currentRun.similarityThreshold}</Badge>
                <Badge variant="neutral">
                  catFilter={currentRun.categoryFilterEnabled ? 'ON' : 'OFF'}
                </Badge>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-4">
                <p className="text-xs font-medium text-muted-foreground">Recall@K (Answerable)</p>
                <p className="mt-1 text-2xl font-semibold text-primary-strong">
                  {formatPercent(currentRun.recallAtK)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  MRR: {currentRun.mrr.toFixed(3)} · P@K: {formatPercent(currentRun.precisionAtK)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs font-medium text-muted-foreground">Citation Accuracy</p>
                <p className="mt-1 text-2xl font-semibold text-foreground">
                  {formatPercent(currentRun.citationAccuracy)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Doc Coverage: {formatPercent(currentRun.documentCoverage)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs font-medium text-muted-foreground">Groundedness Score</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-700">
                  {formatPercent(currentRun.groundednessScore)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Answer Correctness: {formatPercent(currentRun.answerCorrectness)}
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-xs font-medium text-muted-foreground">Abstention Accuracy</p>
                <p className="mt-1 text-2xl font-semibold text-foreground">
                  {formatPercent(currentRun.abstentionAccuracy)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Hallucination Rate: {formatPercent(currentRun.hallucinationRate)}
                </p>
              </Card>
            </div>
          </section>

          {/* Sections 2-5: Retrieval, Citation, Groundedness & Abstention Detail Cards */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-4 p-6">
              <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <FileSearch className="h-4 w-4 text-primary" />
                Retrieval Performance &amp; Tenant Isolation
              </h3>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">Recall@K</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {formatPercent(currentRun.recallAtK)}
                  </dd>
                </div>
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">MRR</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {currentRun.mrr.toFixed(4)}
                  </dd>
                </div>
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">Precision@K</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {formatPercent(currentRun.precisionAtK)}
                  </dd>
                </div>
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">Document Coverage</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {formatPercent(currentRun.documentCoverage)}
                  </dd>
                </div>
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">Tenant Filter Accuracy</dt>
                  <dd className="text-lg font-semibold text-emerald-700">
                    {formatPercent(currentRun.tenantIsolationAccuracy)}
                  </dd>
                </div>
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">Answerable / Unanswerable</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {currentRun.answerableQuestions} / {currentRun.unanswerableQuestions}
                  </dd>
                </div>
              </dl>
            </Card>

            <Card className="space-y-4 p-6">
              <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <ShieldAlert className="h-4 w-4 text-primary" />
                Groundedness, Citations &amp; Abstention Safety
              </h3>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">Citation Accuracy</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {formatPercent(currentRun.citationAccuracy)}
                  </dd>
                </div>
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">Groundedness</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {formatPercent(currentRun.groundednessScore)}
                  </dd>
                </div>
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">Unsupported Claims</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {formatPercent(currentRun.unsupportedClaimRate)}
                  </dd>
                </div>
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">Abstention Accuracy</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {formatPercent(currentRun.abstentionAccuracy)}
                  </dd>
                </div>
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">LLM Judge Status</dt>
                  <dd className="truncate text-xs font-semibold text-foreground">
                    {currentRun.llmJudgeStatus}
                  </dd>
                </div>
                <div className="rounded-xl bg-secondary/60 p-3">
                  <dt className="text-xs text-muted-foreground">Token Usage</dt>
                  <dd className="text-xs font-semibold text-foreground">
                    {currentRun.tokenUsageAvailable && currentRun.totalTokensUsed !== null
                      ? `${currentRun.totalTokensUsed.toLocaleString()} tokens`
                      : 'Unavailable (Fallback)'}
                  </dd>
                </div>
              </dl>
            </Card>
          </div>

          {/* Section 6: Latency Analysis + Category Breakdown */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="space-y-4 p-6">
              <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <Clock className="h-4 w-4 text-primary" />
                Latency Analysis
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-3.5 py-2.5">
                  <span className="text-muted-foreground">Avg Retrieval Latency</span>
                  <span className="font-semibold text-foreground">
                    {formatMs(currentRun.avgRetrievalLatencyMs)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-3.5 py-2.5">
                  <span className="text-muted-foreground">Avg Total E2E Latency</span>
                  <span className="font-semibold text-foreground">
                    {formatMs(currentRun.avgTotalLatencyMs)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-primary-tint-border bg-primary-tint/50 px-3.5 py-2.5">
                  <span className="font-medium text-primary-strong">P95 End-to-End Latency</span>
                  <span className="font-semibold text-primary-strong">
                    {formatMs(currentRun.p95TotalLatencyMs)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Model: <code className="text-foreground">{currentRun.modelVersion}</code>
                  <br />
                  Prompt: <code className="text-foreground">{currentRun.promptVersion}</code>
                </p>
              </div>
            </Card>

            <Card className="space-y-4 p-6 lg:col-span-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <Layers className="h-4 w-4 text-primary" />
                Performance by Benchmark Category (12 Categories)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Category</th>
                      <th className="py-2 px-2 font-medium">N</th>
                      <th className="py-2 px-2 font-medium">Recall@K</th>
                      <th className="py-2 px-2 font-medium">MRR</th>
                      <th className="py-2 px-2 font-medium">Correctness</th>
                      <th className="py-2 px-2 font-medium">Citations</th>
                      <th className="py-2 px-2 font-medium">Grounded</th>
                      <th className="py-2 pl-2 font-medium">Avg Latency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {activeDetail?.categoryBreakdowns.map((cat) => (
                      <tr key={cat.category}>
                        <td className="py-2 pr-3 font-medium text-foreground">{cat.category}</td>
                        <td className="py-2 px-2 text-muted-foreground">{cat.totalCount}</td>
                        <td className="py-2 px-2">
                          {cat.category === 'UNANSWERABLE' ? '—' : formatPercent(cat.recallAtK)}
                        </td>
                        <td className="py-2 px-2">
                          {cat.category === 'UNANSWERABLE' ? '—' : cat.mrr.toFixed(3)}
                        </td>
                        <td className="py-2 px-2">{formatPercent(cat.answerCorrectness)}</td>
                        <td className="py-2 px-2">{formatPercent(cat.citationAccuracy)}</td>
                        <td className="py-2 px-2">{formatPercent(cat.groundednessScore)}</td>
                        <td className="py-2 pl-2">
                          <div className="flex items-center gap-2">
                            <span className="w-14 shrink-0 text-right">
                              {cat.avgTotalLatencyMs.toFixed(0)}ms
                            </span>
                            <div className="h-2 w-20 rounded-full bg-secondary">
                              <div
                                className="h-2 rounded-full bg-primary"
                                style={{
                                  width: `${String(Math.min(100, (cat.avgTotalLatencyMs / maxCategoryLatency) * 100))}%`,
                                }}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          {/* Section 7: Evaluation Run History & Side-by-Side Comparison */}
          <Card className="space-y-4 p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  Evaluation Run History &amp; Comparison
                </h3>
                <p className="text-xs text-muted-foreground">
                  Select a run below to inspect detailed breakdowns, or choose a comparison run to
                  view score deltas against the active selection.
                </p>
              </div>
              {runHistory.length > 1 && (
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="compare-run-select" className="text-muted-foreground">
                    Compare against:
                  </label>
                  <Select
                    id="compare-run-select"
                    value={effectiveCompareRunId}
                    onChange={(e) => {
                      setCompareRunId(e.target.value);
                    }}
                  >
                    <option value="">None</option>
                    {runHistory
                      .filter((r) => r.runId !== currentRun.runId)
                      .map((r) => (
                        <option key={r.runId} value={r.runId}>
                          {r.experimentLabel} (topK={r.topK}, thr={r.similarityThreshold})
                        </option>
                      ))}
                  </Select>
                </div>
              )}
            </div>

            {compareRun && (
              <div className="grid gap-3 rounded-xl border border-primary-tint-border bg-primary-tint/30 p-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-muted-foreground">Recall@K vs Compare: </span>
                  <span className="font-semibold text-foreground">
                    {formatDelta(compareRun.recallAtK, currentRun.recallAtK)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Citation Acc vs Compare: </span>
                  <span className="font-semibold text-foreground">
                    {formatDelta(compareRun.citationAccuracy, currentRun.citationAccuracy)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Groundedness vs Compare: </span>
                  <span className="font-semibold text-foreground">
                    {formatDelta(compareRun.groundednessScore, currentRun.groundednessScore)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">P95 Latency vs Compare: </span>
                  <span className="font-semibold text-foreground">
                    {formatDelta(compareRun.p95TotalLatencyMs, currentRun.p95TotalLatencyMs, false)}
                  </span>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Experiment</th>
                    <th className="py-2 px-2 font-medium">Config</th>
                    <th className="py-2 px-2 font-medium">Recall@K</th>
                    <th className="py-2 px-2 font-medium">MRR</th>
                    <th className="py-2 px-2 font-medium">Correctness</th>
                    <th className="py-2 px-2 font-medium">Citations</th>
                    <th className="py-2 px-2 font-medium">Groundedness</th>
                    <th className="py-2 px-2 font-medium">Abstention</th>
                    <th className="py-2 pl-2 font-medium">P95 Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {runHistory.map((r) => {
                    const selected = r.runId === currentRun.runId;
                    return (
                      <tr
                        key={r.runId}
                        className={
                          selected ? 'bg-primary-tint/40 font-medium' : 'hover:bg-secondary/40'
                        }
                      >
                        <td className="py-2 pr-3">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRunId(r.runId);
                            }}
                            className="text-left text-primary-strong hover:underline"
                          >
                            {r.experimentLabel}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-muted-foreground">
                          k={r.topK}, t={r.similarityThreshold}
                          {r.categoryFilterEnabled ? ', cat' : ''}
                        </td>
                        <td className="py-2 px-2">{formatPercent(r.recallAtK)}</td>
                        <td className="py-2 px-2">{r.mrr.toFixed(3)}</td>
                        <td className="py-2 px-2">{formatPercent(r.answerCorrectness)}</td>
                        <td className="py-2 px-2">{formatPercent(r.citationAccuracy)}</td>
                        <td className="py-2 px-2">{formatPercent(r.groundednessScore)}</td>
                        <td className="py-2 px-2">{formatPercent(r.abstentionAccuracy)}</td>
                        <td className="py-2 pl-2">{formatMs(r.p95TotalLatencyMs)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Section 8: Unanswered / Failed / Partial Questions Inspection */}
          <Card className="space-y-4 p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  Unanswered &amp; Flagged Questions ({filteredIssues.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Includes abstained queries (both expected abstentions and false abstentions),
                  citation mismatches, and partial criteria matches.
                </p>
              </div>
              <div className="w-full sm:w-56">
                <Select
                  aria-label="Filter flagged questions by category"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                  }}
                >
                  {categoriesAvailable.map((cat) => (
                    <option key={cat} value={cat}>
                      Category: {cat}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {filteredIssues.length === 0 ? (
              <EmptyState
                title="No failures or abstentions in this filter"
                description="All questions matching the current filter passed retrieval, citation, and answer criteria."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Code / Tenant</th>
                      <th className="py-2 px-2 font-medium">Category</th>
                      <th className="py-2 px-2 font-medium">Question</th>
                      <th className="py-2 px-2 font-medium">Rank / Expected</th>
                      <th className="py-2 px-2 font-medium">Flags</th>
                      <th className="py-2 pl-2 font-medium">Generated Answer Excerpt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 align-top">
                    {filteredIssues.slice(0, 40).map((item) => (
                      <tr key={item.resultId}>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <div className="font-semibold text-foreground">{item.questionCode}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {item.collegeSlug}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <Badge variant="neutral">{item.category}</Badge>
                        </td>
                        <td className="py-2.5 px-2 max-w-xs text-foreground">
                          {item.questionText}
                        </td>
                        <td className="py-2.5 px-2 text-muted-foreground">
                          {item.abstainExpected
                            ? 'Abstain expected'
                            : `${item.expectedDocumentName ?? '—'}#p${item.expectedPageNumber !== null ? String(item.expectedPageNumber) : '?'} (rank: ${item.expectedDocRank !== null ? String(item.expectedDocRank) : 'miss'})`}
                        </td>
                        <td className="py-2.5 px-2 space-y-1">
                          <div>
                            <Badge variant={item.abstentionCorrect ? 'success' : 'destructive'}>
                              {item.actualAbstained ? 'Abstained' : 'Answered'}
                            </Badge>
                          </div>
                          {item.failureReason && (
                            <div className="text-[11px] text-red-700">{item.failureReason}</div>
                          )}
                        </td>
                        <td className="py-2.5 pl-2 max-w-sm text-muted-foreground">
                          {item.generatedAnswer ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
