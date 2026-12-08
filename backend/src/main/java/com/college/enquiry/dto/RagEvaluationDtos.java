package com.college.enquiry.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

/**
 * Request and response DTOs for Phase 14 RAG evaluation framework endpoints.
 */
public final class RagEvaluationDtos {

    private RagEvaluationDtos() {
    }

    public record RunEvaluationRequest(
            @Size(max = 120) String experimentLabel,
            @Min(1) @Max(20) Integer topK,
            @DecimalMin("0.0") @DecimalMax("0.99") Double similarityThreshold,
            Boolean categoryFilterEnabled,
            @Min(1) @Max(200) Integer maxQuestions
    ) {
    }

    public record DatasetSummaryDto(
            String datasetId,
            String datasetCode,
            String name,
            String description,
            String version,
            int questionCount,
            String fixtureScope,
            Instant createdAt
    ) {
    }

    public record RunSummaryDto(
            String runId,
            String datasetCode,
            String experimentLabel,
            String status,
            String modelVersion,
            String promptVersion,
            String embeddingModel,
            int topK,
            double similarityThreshold,
            boolean categoryFilterEnabled,
            int totalQuestions,
            int answerableQuestions,
            int unanswerableQuestions,
            double recallAtK,
            double precisionAtK,
            double mrr,
            double documentCoverage,
            double tenantIsolationAccuracy,
            double answerCorrectness,
            double citationAccuracy,
            double groundednessScore,
            double unsupportedClaimRate,
            double abstentionAccuracy,
            double hallucinationRate,
            double avgRetrievalLatencyMs,
            double avgTotalLatencyMs,
            double p95TotalLatencyMs,
            String llmJudgeStatus,
            boolean tokenUsageAvailable,
            Long totalTokensUsed,
            String triggeredByEmail,
            String errorMessage,
            Instant startedAt,
            Instant completedAt
    ) {
    }

    public record CategoryBreakdownDto(
            String category,
            int totalCount,
            double recallAtK,
            double precisionAtK,
            double mrr,
            double answerCorrectness,
            double citationAccuracy,
            double groundednessScore,
            double abstentionAccuracy,
            double avgTotalLatencyMs
    ) {
    }

    public record EvaluationResultItemDto(
            String resultId,
            String questionCode,
            String collegeSlug,
            String category,
            String questionText,
            String expectedDocumentName,
            Integer expectedPageNumber,
            boolean abstainExpected,
            boolean actualAbstained,
            int retrievedCount,
            Integer expectedDocRank,
            boolean recallHit,
            double precisionAtK,
            double reciprocalRank,
            boolean tenantFilterPassed,
            double answerCorrectnessScore,
            boolean citationCorrect,
            double groundednessScore,
            boolean unsupportedClaimDetected,
            boolean abstentionCorrect,
            long retrievalLatencyMs,
            long totalLatencyMs,
            String generatedAnswer,
            String retrievedSourcesSummary,
            String failureReason
    ) {
    }

    public record RunDetailDto(
            RunSummaryDto run,
            List<CategoryBreakdownDto> categoryBreakdowns,
            List<EvaluationResultItemDto> results,
            List<EvaluationResultItemDto> unansweredOrFailedQuestions
    ) {
    }

    public record EvaluationOverviewDto(
            List<DatasetSummaryDto> datasets,
            RunDetailDto latestRun,
            List<RunSummaryDto> runHistory,
            boolean externalLlmConfigured,
            String llmJudgeNote
    ) {
    }
}
