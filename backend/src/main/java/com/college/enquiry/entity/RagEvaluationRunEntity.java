package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Executed RAG evaluation run with configuration metadata and aggregate retrieval/answer metrics.
 */
@Entity
@Table(name = "rag_evaluation_runs")
public class RagEvaluationRunEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "run_id", nullable = false, unique = true, length = 36)
    private String runId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "dataset_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_rag_eval_runs_dataset"))
    private RagEvaluationDatasetEntity dataset;

    @Column(name = "experiment_label", nullable = false, length = 120)
    private String experimentLabel;

    @Column(name = "status", nullable = false, length = 32)
    private String status;

    @Column(name = "model_version", nullable = false, length = 120)
    private String modelVersion;

    @Column(name = "prompt_version", nullable = false, length = 64)
    private String promptVersion;

    @Column(name = "embedding_model", nullable = false, length = 120)
    private String embeddingModel;

    @Column(name = "top_k", nullable = false)
    private int topK;

    @Column(name = "similarity_threshold", nullable = false)
    private double similarityThreshold;

    @Column(name = "category_filter_enabled", nullable = false)
    private boolean categoryFilterEnabled;

    @Column(name = "total_questions", nullable = false)
    private int totalQuestions;

    @Column(name = "answerable_questions", nullable = false)
    private int answerableQuestions;

    @Column(name = "unanswerable_questions", nullable = false)
    private int unanswerableQuestions;

    @Column(name = "recall_at_k", nullable = false)
    private double recallAtK;

    @Column(name = "precision_at_k", nullable = false)
    private double precisionAtK;

    @Column(name = "mrr", nullable = false)
    private double mrr;

    @Column(name = "document_coverage", nullable = false)
    private double documentCoverage;

    @Column(name = "tenant_isolation_accuracy", nullable = false)
    private double tenantIsolationAccuracy = 1.0;

    @Column(name = "answer_correctness", nullable = false)
    private double answerCorrectness;

    @Column(name = "citation_accuracy", nullable = false)
    private double citationAccuracy;

    @Column(name = "groundedness_score", nullable = false)
    private double groundednessScore;

    @Column(name = "unsupported_claim_rate", nullable = false)
    private double unsupportedClaimRate;

    @Column(name = "abstention_accuracy", nullable = false)
    private double abstentionAccuracy;

    @Column(name = "hallucination_rate", nullable = false)
    private double hallucinationRate;

    @Column(name = "avg_retrieval_latency_ms", nullable = false)
    private double avgRetrievalLatencyMs;

    @Column(name = "avg_total_latency_ms", nullable = false)
    private double avgTotalLatencyMs;

    @Column(name = "p95_total_latency_ms", nullable = false)
    private double p95TotalLatencyMs;

    @Column(name = "llm_judge_status", nullable = false, length = 64)
    private String llmJudgeStatus;

    @Column(name = "token_usage_available", nullable = false)
    private boolean tokenUsageAvailable;

    @Column(name = "total_tokens_used")
    private Long totalTokensUsed;

    @Column(name = "triggered_by_email", nullable = false, length = 255)
    private String triggeredByEmail;

    @Column(name = "error_message", length = 1000)
    private String errorMessage;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    public RagEvaluationRunEntity() {
    }

    public Long getId() {
        return id;
    }

    public String getRunId() {
        return runId;
    }

    public void setRunId(String runId) {
        this.runId = runId;
    }

    public RagEvaluationDatasetEntity getDataset() {
        return dataset;
    }

    public void setDataset(RagEvaluationDatasetEntity dataset) {
        this.dataset = dataset;
    }

    public String getExperimentLabel() {
        return experimentLabel;
    }

    public void setExperimentLabel(String experimentLabel) {
        this.experimentLabel = experimentLabel;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getModelVersion() {
        return modelVersion;
    }

    public void setModelVersion(String modelVersion) {
        this.modelVersion = modelVersion;
    }

    public String getPromptVersion() {
        return promptVersion;
    }

    public void setPromptVersion(String promptVersion) {
        this.promptVersion = promptVersion;
    }

    public String getEmbeddingModel() {
        return embeddingModel;
    }

    public void setEmbeddingModel(String embeddingModel) {
        this.embeddingModel = embeddingModel;
    }

    public int getTopK() {
        return topK;
    }

    public void setTopK(int topK) {
        this.topK = topK;
    }

    public double getSimilarityThreshold() {
        return similarityThreshold;
    }

    public void setSimilarityThreshold(double similarityThreshold) {
        this.similarityThreshold = similarityThreshold;
    }

    public boolean isCategoryFilterEnabled() {
        return categoryFilterEnabled;
    }

    public void setCategoryFilterEnabled(boolean categoryFilterEnabled) {
        this.categoryFilterEnabled = categoryFilterEnabled;
    }

    public int getTotalQuestions() {
        return totalQuestions;
    }

    public void setTotalQuestions(int totalQuestions) {
        this.totalQuestions = totalQuestions;
    }

    public int getAnswerableQuestions() {
        return answerableQuestions;
    }

    public void setAnswerableQuestions(int answerableQuestions) {
        this.answerableQuestions = answerableQuestions;
    }

    public int getUnanswerableQuestions() {
        return unanswerableQuestions;
    }

    public void setUnanswerableQuestions(int unanswerableQuestions) {
        this.unanswerableQuestions = unanswerableQuestions;
    }

    public double getRecallAtK() {
        return recallAtK;
    }

    public void setRecallAtK(double recallAtK) {
        this.recallAtK = recallAtK;
    }

    public double getPrecisionAtK() {
        return precisionAtK;
    }

    public void setPrecisionAtK(double precisionAtK) {
        this.precisionAtK = precisionAtK;
    }

    public double getMrr() {
        return mrr;
    }

    public void setMrr(double mrr) {
        this.mrr = mrr;
    }

    public double getDocumentCoverage() {
        return documentCoverage;
    }

    public void setDocumentCoverage(double documentCoverage) {
        this.documentCoverage = documentCoverage;
    }

    public double getTenantIsolationAccuracy() {
        return tenantIsolationAccuracy;
    }

    public void setTenantIsolationAccuracy(double tenantIsolationAccuracy) {
        this.tenantIsolationAccuracy = tenantIsolationAccuracy;
    }

    public double getAnswerCorrectness() {
        return answerCorrectness;
    }

    public void setAnswerCorrectness(double answerCorrectness) {
        this.answerCorrectness = answerCorrectness;
    }

    public double getCitationAccuracy() {
        return citationAccuracy;
    }

    public void setCitationAccuracy(double citationAccuracy) {
        this.citationAccuracy = citationAccuracy;
    }

    public double getGroundednessScore() {
        return groundednessScore;
    }

    public void setGroundednessScore(double groundednessScore) {
        this.groundednessScore = groundednessScore;
    }

    public double getUnsupportedClaimRate() {
        return unsupportedClaimRate;
    }

    public void setUnsupportedClaimRate(double unsupportedClaimRate) {
        this.unsupportedClaimRate = unsupportedClaimRate;
    }

    public double getAbstentionAccuracy() {
        return abstentionAccuracy;
    }

    public void setAbstentionAccuracy(double abstentionAccuracy) {
        this.abstentionAccuracy = abstentionAccuracy;
    }

    public double getHallucinationRate() {
        return hallucinationRate;
    }

    public void setHallucinationRate(double hallucinationRate) {
        this.hallucinationRate = hallucinationRate;
    }

    public double getAvgRetrievalLatencyMs() {
        return avgRetrievalLatencyMs;
    }

    public void setAvgRetrievalLatencyMs(double avgRetrievalLatencyMs) {
        this.avgRetrievalLatencyMs = avgRetrievalLatencyMs;
    }

    public double getAvgTotalLatencyMs() {
        return avgTotalLatencyMs;
    }

    public void setAvgTotalLatencyMs(double avgTotalLatencyMs) {
        this.avgTotalLatencyMs = avgTotalLatencyMs;
    }

    public double getP95TotalLatencyMs() {
        return p95TotalLatencyMs;
    }

    public void setP95TotalLatencyMs(double p95TotalLatencyMs) {
        this.p95TotalLatencyMs = p95TotalLatencyMs;
    }

    public String getLlmJudgeStatus() {
        return llmJudgeStatus;
    }

    public void setLlmJudgeStatus(String llmJudgeStatus) {
        this.llmJudgeStatus = llmJudgeStatus;
    }

    public boolean isTokenUsageAvailable() {
        return tokenUsageAvailable;
    }

    public void setTokenUsageAvailable(boolean tokenUsageAvailable) {
        this.tokenUsageAvailable = tokenUsageAvailable;
    }

    public Long getTotalTokensUsed() {
        return totalTokensUsed;
    }

    public void setTotalTokensUsed(Long totalTokensUsed) {
        this.totalTokensUsed = totalTokensUsed;
    }

    public String getTriggeredByEmail() {
        return triggeredByEmail;
    }

    public void setTriggeredByEmail(String triggeredByEmail) {
        this.triggeredByEmail = triggeredByEmail;
    }

    public String getErrorMessage() {
        return errorMessage;
    }

    public void setErrorMessage(String errorMessage) {
        this.errorMessage = errorMessage;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public void setStartedAt(Instant startedAt) {
        this.startedAt = startedAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(Instant completedAt) {
        this.completedAt = completedAt;
    }
}
