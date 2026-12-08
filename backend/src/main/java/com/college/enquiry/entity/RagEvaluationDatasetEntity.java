package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/**
 * Versioned RAG evaluation benchmark dataset persisted in {@code rag_evaluation_datasets}.
 */
@Entity
@Table(name = "rag_evaluation_datasets")
public class RagEvaluationDatasetEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "dataset_id", nullable = false, unique = true, length = 36)
    private String datasetId;

    @Column(name = "dataset_code", nullable = false, unique = true, length = 80)
    private String datasetCode;

    @Column(name = "name", nullable = false, length = 160)
    private String name;

    @Column(name = "description", length = 1000)
    private String description;

    @Column(name = "version", nullable = false, length = 32)
    private String version;

    @Column(name = "question_count", nullable = false)
    private int questionCount;

    @Column(name = "fixture_scope", nullable = false, length = 120)
    private String fixtureScope;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public RagEvaluationDatasetEntity() {
    }

    public RagEvaluationDatasetEntity(
            String datasetId,
            String datasetCode,
            String name,
            String description,
            String version,
            int questionCount,
            String fixtureScope) {
        this.datasetId = datasetId;
        this.datasetCode = datasetCode;
        this.name = name;
        this.description = description;
        this.version = version;
        this.questionCount = questionCount;
        this.fixtureScope = fixtureScope;
    }

    public Long getId() {
        return id;
    }

    public String getDatasetId() {
        return datasetId;
    }

    public String getDatasetCode() {
        return datasetCode;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public String getVersion() {
        return version;
    }

    public int getQuestionCount() {
        return questionCount;
    }

    public void setQuestionCount(int questionCount) {
        this.questionCount = questionCount;
    }

    public String getFixtureScope() {
        return fixtureScope;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
