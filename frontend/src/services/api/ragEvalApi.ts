import type { ApiResponse } from './apiTypes';
import { ensureCsrfToken } from './authApi';
import { httpClient, unwrapApiResponse } from './httpClient';

export interface DatasetSummaryDto {
  datasetId: string;
  datasetCode: string;
  name: string;
  description: string | null;
  version: string;
  questionCount: number;
  fixtureScope: string;
  createdAt: string;
}

export interface RunSummaryDto {
  runId: string;
  datasetCode: string;
  experimentLabel: string;
  status: string;
  modelVersion: string;
  promptVersion: string;
  embeddingModel: string;
  topK: number;
  similarityThreshold: number;
  categoryFilterEnabled: boolean;
  totalQuestions: number;
  answerableQuestions: number;
  unanswerableQuestions: number;
  recallAtK: number;
  precisionAtK: number;
  mrr: number;
  documentCoverage: number;
  tenantIsolationAccuracy: number;
  answerCorrectness: number;
  citationAccuracy: number;
  groundednessScore: number;
  unsupportedClaimRate: number;
  abstentionAccuracy: number;
  hallucinationRate: number;
  avgRetrievalLatencyMs: number;
  avgTotalLatencyMs: number;
  p95TotalLatencyMs: number;
  llmJudgeStatus: string;
  tokenUsageAvailable: boolean;
  totalTokensUsed: number | null;
  triggeredByEmail: string;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface CategoryBreakdownDto {
  category: string;
  totalCount: number;
  recallAtK: number;
  precisionAtK: number;
  mrr: number;
  answerCorrectness: number;
  citationAccuracy: number;
  groundednessScore: number;
  abstentionAccuracy: number;
  avgTotalLatencyMs: number;
}

export interface EvaluationResultItemDto {
  resultId: string;
  questionCode: string;
  collegeSlug: string;
  category: string;
  questionText: string;
  expectedDocumentName: string | null;
  expectedPageNumber: number | null;
  abstainExpected: boolean;
  actualAbstained: boolean;
  retrievedCount: number;
  expectedDocRank: number | null;
  recallHit: boolean;
  precisionAtK: number;
  reciprocalRank: number;
  tenantFilterPassed: boolean;
  answerCorrectnessScore: number;
  citationCorrect: boolean;
  groundednessScore: number;
  unsupportedClaimDetected: boolean;
  abstentionCorrect: boolean;
  retrievalLatencyMs: number;
  totalLatencyMs: number;
  generatedAnswer: string | null;
  retrievedSourcesSummary: string | null;
  failureReason: string | null;
}

export interface RunDetailDto {
  run: RunSummaryDto;
  categoryBreakdowns: CategoryBreakdownDto[];
  results: EvaluationResultItemDto[];
  unansweredOrFailedQuestions: EvaluationResultItemDto[];
}

export interface EvaluationOverviewDto {
  datasets: DatasetSummaryDto[];
  latestRun: RunDetailDto | null;
  runHistory: RunSummaryDto[];
  externalLlmConfigured: boolean;
  llmJudgeNote: string;
}

export interface RunEvaluationRequest {
  experimentLabel?: string;
  topK?: number;
  similarityThreshold?: number;
  categoryFilterEnabled?: boolean;
  maxQuestions?: number;
}

export async function fetchRagEvalOverview(): Promise<EvaluationOverviewDto> {
  const response = await httpClient.get<ApiResponse<EvaluationOverviewDto>>(
    '/platform/rag-evaluation/overview',
  );
  return unwrapApiResponse(response.data);
}

export async function bootstrapRagBenchmark(): Promise<DatasetSummaryDto> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<DatasetSummaryDto>>(
    '/platform/rag-evaluation/datasets/bootstrap',
  );
  return unwrapApiResponse(response.data);
}

export async function executeRagEvaluationRun(
  payload: RunEvaluationRequest,
): Promise<RunDetailDto> {
  await ensureCsrfToken();
  const response = await httpClient.post<ApiResponse<RunDetailDto>>(
    '/platform/rag-evaluation/runs',
    payload,
  );
  return unwrapApiResponse(response.data);
}

export async function fetchRagEvaluationRunDetail(runId: string): Promise<RunDetailDto> {
  const response = await httpClient.get<ApiResponse<RunDetailDto>>(
    `/platform/rag-evaluation/runs/${encodeURIComponent(runId)}`,
  );
  return unwrapApiResponse(response.data);
}

export async function exportRagEvaluationReport(
  runId: string,
  format: 'json' | 'csv',
): Promise<string> {
  const response = await httpClient.get<string>(
    `/platform/rag-evaluation/runs/${encodeURIComponent(runId)}/export`,
    { params: { format }, responseType: 'text' },
  );
  return typeof response.data === 'string' ? response.data : JSON.stringify(response.data, null, 2);
}
