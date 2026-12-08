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
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/**
 * Per-question retrieval and answer quality result persisted in {@code rag_evaluation_results}.
 */
@Entity
@Table(name = "rag_evaluation_results")
public class RagEvaluationResultEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "result_id", nullable = false, unique = true, length = 36)
    private String resultId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "run_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_rag_eval_results_run"))
    private RagEvaluationRunEntity run;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_rag_eval_results_question"))
    private RagEvaluationQuestionEntity question;

    @Column(name = "college_slug", nullable = false, length = 120)
    private String collegeSlug;

    @Column(name = "category", nullable = false, length = 64)
    private String category;

    @Column(name = "abstain_expected", nullable = false)
    private boolean abstainExpected;

    @Column(name = "actual_abstained", nullable = false)
    private boolean actualAbstained;

    @Column(name = "retrieved_count", nullable = false)
    private int retrievedCount;

    @Column(name = "expected_doc_rank")
    private Integer expectedDocRank;

    @Column(name = "recall_hit", nullable = false)
    private boolean recallHit;

    @Column(name = "precision_at_k", nullable = false)
    private double precisionAtK;

    @Column(name = "reciprocal_rank", nullable = false)
    private double reciprocalRank;

    @Column(name = "tenant_filter_passed", nullable = false)
    private boolean tenantFilterPassed;

    @Column(name = "answer_correctness_score", nullable = false)
    private double answerCorrectnessScore;

    @Column(name = "citation_correct", nullable = false)
    private boolean citationCorrect;

    @Column(name = "groundedness_score", nullable = false)
    private double groundednessScore;

    @Column(name = "unsupported_claim_detected", nullable = false)
    private boolean unsupportedClaimDetected;

    @Column(name = "abstention_correct", nullable = false)
    private boolean abstentionCorrect;

    @Column(name = "retrieval_latency_ms", nullable = false)
    private long retrievalLatencyMs;

    @Column(name = "total_latency_ms", nullable = false)
    private long totalLatencyMs;

    @Column(name = "generated_answer", columnDefinition = "TEXT")
    private String generatedAnswer;

    @Column(name = "retrieved_sources_summary", length = 2000)
    private String retrievedSourcesSummary;

    @Column(name = "failure_reason", length = 500)
    private String failureReason;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public RagEvaluationResultEntity() {
    }

    public Long getId() {
        return id;
    }

    public String getResultId() {
        return resultId;
    }

    public void setResultId(String resultId) {
        this.resultId = resultId;
    }

    public RagEvaluationRunEntity getRun() {
        return run;
    }

    public void setRun(RagEvaluationRunEntity run) {
        this.run = run;
    }

    public RagEvaluationQuestionEntity getQuestion() {
        return question;
    }

    public void setQuestion(RagEvaluationQuestionEntity question) {
        this.question = question;
    }

    public String getCollegeSlug() {
        return collegeSlug;
    }

    public void setCollegeSlug(String collegeSlug) {
        this.collegeSlug = collegeSlug;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public boolean isAbstainExpected() {
        return abstainExpected;
    }

    public void setAbstainExpected(boolean abstainExpected) {
        this.abstainExpected = abstainExpected;
    }

    public boolean isActualAbstained() {
        return actualAbstained;
    }

    public void setActualAbstained(boolean actualAbstained) {
        this.actualAbstained = actualAbstained;
    }

    public int getRetrievedCount() {
        return retrievedCount;
    }

    public void setRetrievedCount(int retrievedCount) {
        this.retrievedCount = retrievedCount;
    }

    public Integer getExpectedDocRank() {
        return expectedDocRank;
    }

    public void setExpectedDocRank(Integer expectedDocRank) {
        this.expectedDocRank = expectedDocRank;
    }

    public boolean isRecallHit() {
        return recallHit;
    }

    public void setRecallHit(boolean recallHit) {
        this.recallHit = recallHit;
    }

    public double getPrecisionAtK() {
        return precisionAtK;
    }

    public void setPrecisionAtK(double precisionAtK) {
        this.precisionAtK = precisionAtK;
    }

    public double getReciprocalRank() {
        return reciprocalRank;
    }

    public void setReciprocalRank(double reciprocalRank) {
        this.reciprocalRank = reciprocalRank;
    }

    public boolean isTenantFilterPassed() {
        return tenantFilterPassed;
    }

    public void setTenantFilterPassed(boolean tenantFilterPassed) {
        this.tenantFilterPassed = tenantFilterPassed;
    }

    public double getAnswerCorrectnessScore() {
        return answerCorrectnessScore;
    }

    public void setAnswerCorrectnessScore(double answerCorrectnessScore) {
        this.answerCorrectnessScore = answerCorrectnessScore;
    }

    public boolean isCitationCorrect() {
        return citationCorrect;
    }

    public void setCitationCorrect(boolean citationCorrect) {
        this.citationCorrect = citationCorrect;
    }

    public double getGroundednessScore() {
        return groundednessScore;
    }

    public void setGroundednessScore(double groundednessScore) {
        this.groundednessScore = groundednessScore;
    }

    public boolean isUnsupportedClaimDetected() {
        return unsupportedClaimDetected;
    }

    public void setUnsupportedClaimDetected(boolean unsupportedClaimDetected) {
        this.unsupportedClaimDetected = unsupportedClaimDetected;
    }

    public boolean isAbstentionCorrect() {
        return abstentionCorrect;
    }

    public void setAbstentionCorrect(boolean abstentionCorrect) {
        this.abstentionCorrect = abstentionCorrect;
    }

    public long getRetrievalLatencyMs() {
        return retrievalLatencyMs;
    }

    public void setRetrievalLatencyMs(long retrievalLatencyMs) {
        this.retrievalLatencyMs = retrievalLatencyMs;
    }

    public long getTotalLatencyMs() {
        return totalLatencyMs;
    }

    public void setTotalLatencyMs(long totalLatencyMs) {
        this.totalLatencyMs = totalLatencyMs;
    }

    public String getGeneratedAnswer() {
        return generatedAnswer;
    }

    public void setGeneratedAnswer(String generatedAnswer) {
        this.generatedAnswer = generatedAnswer;
    }

    public String getRetrievedSourcesSummary() {
        return retrievedSourcesSummary;
    }

    public void setRetrievedSourcesSummary(String retrievedSourcesSummary) {
        this.retrievedSourcesSummary = retrievedSourcesSummary;
    }

    public String getFailureReason() {
        return failureReason;
    }

    public void setFailureReason(String failureReason) {
        this.failureReason = failureReason;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
