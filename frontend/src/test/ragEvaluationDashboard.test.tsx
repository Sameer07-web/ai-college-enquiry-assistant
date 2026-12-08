import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { server } from './msw/server';

function renderAtRoute(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const platformAdminUser = {
  userId: 'user-super-eval',
  fullName: 'Root Platform Admin',
  email: 'super@platform.edu',
  enabled: true,
  emailVerified: true,
  platformRole: 'PLATFORM_ADMIN',
  effectiveRoles: ['ROLE_PLATFORM_ADMIN', 'ROLE_USER'],
  memberships: [],
};

const studentUser = {
  userId: 'user-student-eval',
  fullName: 'Student User',
  email: 'student@example.com',
  enabled: true,
  emailVerified: true,
  platformRole: 'USER',
  effectiveRoles: ['ROLE_USER', 'ROLE_STUDENT'],
  memberships: [],
};

const sampleRunSummary = {
  runId: 'run-baseline-1',
  datasetCode: 'RAG_BENCHMARK_V1',
  experimentLabel: 'Baseline k=5 thr=0.25',
  status: 'COMPLETED',
  modelVersion: 'GroundedFallbackChatModel+LocalHashEmbeddingModel-384d',
  promptVersion: 'rag-prompt-v1',
  embeddingModel: 'LocalHashEmbeddingModel-384d',
  topK: 5,
  similarityThreshold: 0.25,
  categoryFilterEnabled: false,
  totalQuestions: 120,
  answerableQuestions: 110,
  unanswerableQuestions: 10,
  recallAtK: 0.8818,
  precisionAtK: 0.24,
  mrr: 0.7625,
  documentCoverage: 1.0,
  tenantIsolationAccuracy: 1.0,
  answerCorrectness: 0.84,
  citationAccuracy: 0.875,
  groundednessScore: 0.92,
  unsupportedClaimRate: 0.025,
  abstentionAccuracy: 0.95,
  hallucinationRate: 0.025,
  avgRetrievalLatencyMs: 6.4,
  avgTotalLatencyMs: 14.2,
  p95TotalLatencyMs: 29.0,
  llmJudgeStatus: 'BLOCKED_NO_API_KEY',
  tokenUsageAvailable: false,
  totalTokensUsed: null,
  triggeredByEmail: 'super@platform.edu',
  errorMessage: null,
  startedAt: '2026-12-05T17:00:00Z',
  completedAt: '2026-12-05T17:00:02Z',
};

const sampleOverview = {
  datasets: [
    {
      datasetId: 'ds-1',
      datasetCode: 'RAG_BENCHMARK_V1',
      name: 'Phase 14 Multi-College RAG Benchmark v1.0',
      description: '120 questions across 12 categories',
      version: '1.0.0',
      questionCount: 120,
      fixtureScope: 'SYNTHETIC_MULTI_COLLEGE_3_TENANTS_120Q',
      createdAt: '2026-12-05T16:59:00Z',
    },
  ],
  latestRun: {
    run: sampleRunSummary,
    categoryBreakdowns: [
      {
        category: 'ADMISSIONS',
        totalCount: 10,
        recallAtK: 0.9,
        precisionAtK: 0.25,
        mrr: 0.8,
        answerCorrectness: 0.85,
        citationAccuracy: 0.9,
        groundednessScore: 0.94,
        abstentionAccuracy: 1.0,
        avgTotalLatencyMs: 12.0,
      },
      {
        category: 'UNANSWERABLE',
        totalCount: 10,
        recallAtK: 0.0,
        precisionAtK: 0.0,
        mrr: 0.0,
        answerCorrectness: 1.0,
        citationAccuracy: 1.0,
        groundednessScore: 1.0,
        abstentionAccuracy: 1.0,
        avgTotalLatencyMs: 9.0,
      },
    ],
    results: [],
    unansweredOrFailedQuestions: [
      {
        resultId: 'res-1',
        questionCode: 'Q-UNA-001',
        collegeSlug: 'eval-aurora-tech',
        category: 'UNANSWERABLE',
        questionText: 'What is the Vice Chancellor personal phone?',
        expectedDocumentName: null,
        expectedPageNumber: null,
        abstainExpected: true,
        actualAbstained: true,
        retrievedCount: 0,
        expectedDocRank: null,
        recallHit: false,
        precisionAtK: 0.0,
        reciprocalRank: 0.0,
        tenantFilterPassed: true,
        answerCorrectnessScore: 1.0,
        citationCorrect: true,
        groundednessScore: 1.0,
        unsupportedClaimDetected: false,
        abstentionCorrect: true,
        retrievalLatencyMs: 4,
        totalLatencyMs: 8,
        generatedAnswer: "I'm sorry, I don't have an answer to that query.",
        retrievedSourcesSummary: '',
        failureReason: null,
      },
    ],
  },
  runHistory: [sampleRunSummary],
  externalLlmConfigured: false,
  llmJudgeNote:
    'BLOCKED_NO_API_KEY: AI_API_KEY is unset (running deterministic GroundedFallbackChatModel + LocalHashEmbeddingModel 384d).',
};

function installRunHandlers(
  captureRequest: (request: { topK: number; similarityThreshold: number }) => void,
) {
  server.use(
    http.get('/api/v1/auth/me', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: platformAdminUser,
        timestamp: new Date().toISOString(),
      }),
    ),
    http.get('/api/v1/platform/rag-evaluation/overview', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: sampleOverview,
        timestamp: new Date().toISOString(),
      }),
    ),
    http.post('/api/v1/platform/rag-evaluation/runs', async ({ request }) => {
      const body = (await request.json()) as {
        topK: number;
        similarityThreshold: number;
      };
      captureRequest(body);
      return HttpResponse.json({
        success: true,
        message: 'RAG evaluation run completed',
        data: {
          ...sampleOverview.latestRun,
          run: {
            ...sampleRunSummary,
            runId: sampleRunSummary.runId,
            experimentLabel: 'Validated parameters',
            topK: body.topK,
            similarityThreshold: body.similarityThreshold,
          },
        },
        timestamp: new Date().toISOString(),
      });
    }),
  );
}

describe('Phase 14 Platform Admin RAG Evaluation Dashboard', () => {
  it('blocks non-platform users from accessing /platform/rag-evaluation', async () => {
    server.use(
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: studentUser,
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderAtRoute('/platform/rag-evaluation');

    await waitFor(() => {
      expect(screen.queryByText(/RAG Evaluation & AI Reliability/i)).not.toBeInTheDocument();
    });
  });

  it('renders overview metrics, latency breakdown, LLM judge notice, and allows triggering an evaluation run', async () => {
    const user = userEvent.setup();
    let triggerCalled = false;

    server.use(
      http.get('/api/v1/auth/csrf', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: null,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: platformAdminUser,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/notifications/unread-count', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: { unreadCount: 0 },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/rag-evaluation/overview', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: sampleOverview,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.post('/api/v1/platform/rag-evaluation/runs', () => {
        triggerCalled = true;
        return HttpResponse.json({
          success: true,
          message: 'RAG evaluation run completed',
          data: {
            ...sampleOverview.latestRun,
            run: {
              ...sampleRunSummary,
              runId: 'run-new-2',
              experimentLabel: 'Wide k=8',
              topK: 8,
            },
          },
          timestamp: new Date().toISOString(),
        });
      }),
      http.get('/api/v1/platform/rag-evaluation/runs/:runId', ({ params }) =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            ...sampleOverview.latestRun,
            run: {
              ...sampleRunSummary,
              runId: String(params.runId),
              experimentLabel: 'Wide k=8',
              topK: 8,
            },
          },
          timestamp: new Date().toISOString(),
        }),
      ),
    );

    renderAtRoute('/platform/rag-evaluation');

    expect(
      await screen.findByRole('heading', { name: /RAG Evaluation & AI Reliability/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Evaluation Overview: Baseline/i)).toBeInTheDocument();
    expect(screen.getAllByText(/BLOCKED_NO_API_KEY/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('88.2%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('29.0 ms').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Q-UNA-001')).toBeInTheDocument();

    const topKInput = screen.getByLabelText(/Top-K Chunks/i);
    await user.clear(topKInput);
    await user.type(topKInput, '8');
    await user.click(screen.getByRole('button', { name: /Run Evaluation/i }));

    await waitFor(() => {
      expect(triggerCalled).toBe(true);
    });
    expect(await screen.findByText(/Evaluation Overview: Wide k=8/i)).toBeInTheDocument();
  });

  it('displays error state safely when the evaluation endpoint fails', async () => {
    server.use(
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: platformAdminUser,
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/notifications/unread-count', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: { unreadCount: 0 },
          timestamp: new Date().toISOString(),
        }),
      ),
      http.get('/api/v1/platform/rag-evaluation/overview', () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Evaluation telemetry offline',
            data: null,
            timestamp: new Date().toISOString(),
          },
          { status: 500 },
        ),
      ),
    );

    renderAtRoute('/platform/rag-evaluation');

    expect(await screen.findByText(/Unable to load RAG evaluation dashboard/i)).toBeInTheDocument();
  });

  it.each([
    { topK: '1', threshold: '0', expectedTopK: 1, expectedThreshold: 0 },
    { topK: '20', threshold: '0.99', expectedTopK: 20, expectedThreshold: 0.99 },
  ])(
    'submits inclusive backend parameter bounds topK=$topK, threshold=$threshold',
    async ({ topK, threshold, expectedTopK, expectedThreshold }) => {
      const user = userEvent.setup();
      let submitted: { topK: number; similarityThreshold: number } | null = null;
      installRunHandlers((request) => {
        submitted = request;
      });

      renderAtRoute('/platform/rag-evaluation');
      await screen.findByRole('heading', { name: /RAG Evaluation & AI Reliability/i });

      const topKInput = await screen.findByLabelText(/Top-K Chunks/i);
      const thresholdInput = await screen.findByLabelText(/Similarity Threshold/i);
      await user.clear(topKInput);
      await user.type(topKInput, topK);
      await user.clear(thresholdInput);
      await user.type(thresholdInput, threshold);
      await user.click(screen.getByRole('button', { name: /Run Evaluation/i }));

      await waitFor(() => {
        expect(submitted).toMatchObject({
          topK: expectedTopK,
          similarityThreshold: expectedThreshold,
        });
      });
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('rejects out-of-range, fractional Top K, and blank threshold without sending a run request', async () => {
    const user = userEvent.setup();
    let requestCount = 0;
    installRunHandlers(() => {
      requestCount += 1;
    });

    renderAtRoute('/platform/rag-evaluation');
    await screen.findByRole('heading', { name: /RAG Evaluation & AI Reliability/i });

    const topKInput = await screen.findByLabelText(/Top-K Chunks/i);
    const thresholdInput = await screen.findByLabelText(/Similarity Threshold/i);
    const runButton = screen.getByRole('button', { name: /Run Evaluation/i });

    await user.clear(topKInput);
    await user.type(topKInput, '0');
    await user.clear(thresholdInput);
    await user.type(thresholdInput, '1');
    await user.click(runButton);

    expect(await screen.findByText('Enter a whole number from 1 to 20.')).toBeInTheDocument();
    expect(screen.getByText('Enter a similarity threshold from 0 to 0.99.')).toBeInTheDocument();
    expect(topKInput).toHaveAttribute('aria-invalid', 'true');
    expect(thresholdInput).toHaveAttribute('aria-invalid', 'true');
    expect(requestCount).toBe(0);

    await user.clear(topKInput);
    await user.type(topKInput, '1.5');
    await user.clear(thresholdInput);
    await user.click(runButton);

    expect(await screen.findByText('Enter a whole number from 1 to 20.')).toBeInTheDocument();
    expect(screen.getByText('Enter a similarity threshold from 0 to 0.99.')).toBeInTheDocument();
    expect(requestCount).toBe(0);
  });
});
