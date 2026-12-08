-- Phase 14: Reproducible RAG Evaluation Datasets, Runs, and Per-Question Results
-- Preserves V1-V9 untouched and strictly isolates evaluation records from tenant analytics quotas.

CREATE TABLE rag_evaluation_datasets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    dataset_id VARCHAR(36) NOT NULL,
    dataset_code VARCHAR(80) NOT NULL,
    name VARCHAR(160) NOT NULL,
    description VARCHAR(1000) NULL,
    version VARCHAR(32) NOT NULL,
    question_count INT NOT NULL DEFAULT 0,
    fixture_scope VARCHAR(120) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_rag_eval_datasets_uuid UNIQUE (dataset_id),
    CONSTRAINT uk_rag_eval_datasets_code UNIQUE (dataset_code)
);

CREATE TABLE rag_evaluation_questions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    question_id VARCHAR(36) NOT NULL,
    dataset_fk_id BIGINT NOT NULL,
    question_code VARCHAR(64) NOT NULL,
    college_slug VARCHAR(120) NOT NULL,
    category VARCHAR(64) NOT NULL,
    question_text VARCHAR(1000) NOT NULL,
    expected_answer_criteria VARCHAR(1000) NOT NULL,
    expected_document_name VARCHAR(255) NULL,
    expected_page_number INT NULL,
    expected_evidence_snippet VARCHAR(1000) NULL,
    abstain_expected BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_rag_eval_questions_uuid UNIQUE (question_id),
    CONSTRAINT uk_rag_eval_question_code UNIQUE (dataset_fk_id, question_code),
    CONSTRAINT fk_rag_eval_questions_dataset FOREIGN KEY (dataset_fk_id)
        REFERENCES rag_evaluation_datasets (id) ON DELETE CASCADE
);

CREATE INDEX idx_rag_eval_questions_dataset_cat
    ON rag_evaluation_questions (dataset_fk_id, category);

CREATE TABLE rag_evaluation_runs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    run_id VARCHAR(36) NOT NULL,
    dataset_fk_id BIGINT NOT NULL,
    experiment_label VARCHAR(120) NOT NULL,
    status VARCHAR(32) NOT NULL,
    model_version VARCHAR(120) NOT NULL,
    prompt_version VARCHAR(64) NOT NULL,
    embedding_model VARCHAR(120) NOT NULL,
    top_k INT NOT NULL,
    similarity_threshold DOUBLE NOT NULL,
    category_filter_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    total_questions INT NOT NULL DEFAULT 0,
    answerable_questions INT NOT NULL DEFAULT 0,
    unanswerable_questions INT NOT NULL DEFAULT 0,
    recall_at_k DOUBLE NOT NULL DEFAULT 0.0,
    precision_at_k DOUBLE NOT NULL DEFAULT 0.0,
    mrr DOUBLE NOT NULL DEFAULT 0.0,
    document_coverage DOUBLE NOT NULL DEFAULT 0.0,
    tenant_isolation_accuracy DOUBLE NOT NULL DEFAULT 1.0,
    answer_correctness DOUBLE NOT NULL DEFAULT 0.0,
    citation_accuracy DOUBLE NOT NULL DEFAULT 0.0,
    groundedness_score DOUBLE NOT NULL DEFAULT 0.0,
    unsupported_claim_rate DOUBLE NOT NULL DEFAULT 0.0,
    abstention_accuracy DOUBLE NOT NULL DEFAULT 0.0,
    hallucination_rate DOUBLE NOT NULL DEFAULT 0.0,
    avg_retrieval_latency_ms DOUBLE NOT NULL DEFAULT 0.0,
    avg_total_latency_ms DOUBLE NOT NULL DEFAULT 0.0,
    p95_total_latency_ms DOUBLE NOT NULL DEFAULT 0.0,
    llm_judge_status VARCHAR(64) NOT NULL,
    token_usage_available BOOLEAN NOT NULL DEFAULT FALSE,
    total_tokens_used BIGINT NULL,
    triggered_by_email VARCHAR(255) NOT NULL,
    error_message VARCHAR(1000) NULL,
    started_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    completed_at TIMESTAMP(6) NULL,
    CONSTRAINT uk_rag_eval_runs_uuid UNIQUE (run_id),
    CONSTRAINT fk_rag_eval_runs_dataset FOREIGN KEY (dataset_fk_id)
        REFERENCES rag_evaluation_datasets (id) ON DELETE CASCADE
);

CREATE INDEX idx_rag_eval_runs_dataset_started
    ON rag_evaluation_runs (dataset_fk_id, started_at DESC);

CREATE TABLE rag_evaluation_results (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    result_id VARCHAR(36) NOT NULL,
    run_fk_id BIGINT NOT NULL,
    question_fk_id BIGINT NOT NULL,
    college_slug VARCHAR(120) NOT NULL,
    category VARCHAR(64) NOT NULL,
    abstain_expected BOOLEAN NOT NULL DEFAULT FALSE,
    actual_abstained BOOLEAN NOT NULL DEFAULT FALSE,
    retrieved_count INT NOT NULL DEFAULT 0,
    expected_doc_rank INT NULL,
    recall_hit BOOLEAN NOT NULL DEFAULT FALSE,
    precision_at_k DOUBLE NOT NULL DEFAULT 0.0,
    reciprocal_rank DOUBLE NOT NULL DEFAULT 0.0,
    tenant_filter_passed BOOLEAN NOT NULL DEFAULT TRUE,
    answer_correctness_score DOUBLE NOT NULL DEFAULT 0.0,
    citation_correct BOOLEAN NOT NULL DEFAULT FALSE,
    groundedness_score DOUBLE NOT NULL DEFAULT 0.0,
    unsupported_claim_detected BOOLEAN NOT NULL DEFAULT FALSE,
    abstention_correct BOOLEAN NOT NULL DEFAULT FALSE,
    retrieval_latency_ms BIGINT NOT NULL DEFAULT 0,
    total_latency_ms BIGINT NOT NULL DEFAULT 0,
    generated_answer TEXT NULL,
    retrieved_sources_summary VARCHAR(2000) NULL,
    failure_reason VARCHAR(500) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_rag_eval_results_uuid UNIQUE (result_id),
    CONSTRAINT fk_rag_eval_results_run FOREIGN KEY (run_fk_id)
        REFERENCES rag_evaluation_runs (id) ON DELETE CASCADE,
    CONSTRAINT fk_rag_eval_results_question FOREIGN KEY (question_fk_id)
        REFERENCES rag_evaluation_questions (id) ON DELETE CASCADE
);

CREATE INDEX idx_rag_eval_results_run
    ON rag_evaluation_results (run_fk_id);

CREATE INDEX idx_rag_eval_results_cat
    ON rag_evaluation_results (run_fk_id, category);
