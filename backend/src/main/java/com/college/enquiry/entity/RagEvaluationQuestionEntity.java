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
 * Single ground-truth benchmark question inside a {@link RagEvaluationDatasetEntity}.
 */
@Entity
@Table(name = "rag_evaluation_questions")
public class RagEvaluationQuestionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "question_id", nullable = false, unique = true, length = 36)
    private String questionId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "dataset_fk_id", nullable = false, foreignKey = @ForeignKey(name = "fk_rag_eval_questions_dataset"))
    private RagEvaluationDatasetEntity dataset;

    @Column(name = "question_code", nullable = false, length = 64)
    private String questionCode;

    @Column(name = "college_slug", nullable = false, length = 120)
    private String collegeSlug;

    @Column(name = "category", nullable = false, length = 64)
    private String category;

    @Column(name = "question_text", nullable = false, length = 1000)
    private String questionText;

    @Column(name = "expected_answer_criteria", nullable = false, length = 1000)
    private String expectedAnswerCriteria;

    @Column(name = "expected_document_name", length = 255)
    private String expectedDocumentName;

    @Column(name = "expected_page_number")
    private Integer expectedPageNumber;

    @Column(name = "expected_evidence_snippet", length = 1000)
    private String expectedEvidenceSnippet;

    @Column(name = "abstain_expected", nullable = false)
    private boolean abstainExpected;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public RagEvaluationQuestionEntity() {
    }

    public RagEvaluationQuestionEntity(
            String questionId,
            RagEvaluationDatasetEntity dataset,
            String questionCode,
            String collegeSlug,
            String category,
            String questionText,
            String expectedAnswerCriteria,
            String expectedDocumentName,
            Integer expectedPageNumber,
            String expectedEvidenceSnippet,
            boolean abstainExpected) {
        this.questionId = questionId;
        this.dataset = dataset;
        this.questionCode = questionCode;
        this.collegeSlug = collegeSlug;
        this.category = category;
        this.questionText = questionText;
        this.expectedAnswerCriteria = expectedAnswerCriteria;
        this.expectedDocumentName = expectedDocumentName;
        this.expectedPageNumber = expectedPageNumber;
        this.expectedEvidenceSnippet = expectedEvidenceSnippet;
        this.abstainExpected = abstainExpected;
    }

    public Long getId() {
        return id;
    }

    public String getQuestionId() {
        return questionId;
    }

    public RagEvaluationDatasetEntity getDataset() {
        return dataset;
    }

    public String getQuestionCode() {
        return questionCode;
    }

    public String getCollegeSlug() {
        return collegeSlug;
    }

    public String getCategory() {
        return category;
    }

    public String getQuestionText() {
        return questionText;
    }

    public String getExpectedAnswerCriteria() {
        return expectedAnswerCriteria;
    }

    public String getExpectedDocumentName() {
        return expectedDocumentName;
    }

    public Integer getExpectedPageNumber() {
        return expectedPageNumber;
    }

    public String getExpectedEvidenceSnippet() {
        return expectedEvidenceSnippet;
    }

    public boolean isAbstainExpected() {
        return abstainExpected;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
