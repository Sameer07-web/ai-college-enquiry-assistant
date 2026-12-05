-- Phase 5: Document Management, RAG Knowledge Base Chunks, Outbox Jobs,
-- Multi-Turn AI Conversations, Messages, Citations, and Feedback

CREATE TABLE documents (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    document_id VARCHAR(36) NOT NULL,
    college_fk_id BIGINT NOT NULL,
    uploaded_by_user_fk_id BIGINT NOT NULL,
    filename VARCHAR(255) NOT NULL,
    storage_key VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    content_hash VARCHAR(64) NOT NULL,
    category VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL,
    page_count INT NOT NULL DEFAULT 0,
    chunk_count INT NOT NULL DEFAULT 0,
    error_message VARCHAR(500) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_documents_document_id UNIQUE (document_id),
    CONSTRAINT fk_documents_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE,
    CONSTRAINT fk_documents_uploaded_by FOREIGN KEY (uploaded_by_user_fk_id) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX idx_documents_college_status ON documents (college_fk_id, status);
CREATE INDEX idx_documents_college_hash ON documents (college_fk_id, content_hash);

CREATE TABLE document_chunks (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    chunk_id VARCHAR(36) NOT NULL,
    document_fk_id BIGINT NOT NULL,
    college_fk_id BIGINT NOT NULL,
    chunk_index INT NOT NULL,
    page_number INT NOT NULL,
    content TEXT NOT NULL,
    char_count INT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_document_chunks_chunk_id UNIQUE (chunk_id),
    CONSTRAINT fk_document_chunks_document FOREIGN KEY (document_fk_id) REFERENCES documents (id) ON DELETE CASCADE,
    CONSTRAINT fk_document_chunks_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE
);

CREATE INDEX idx_document_chunks_doc_idx ON document_chunks (document_fk_id, chunk_index);
CREATE INDEX idx_document_chunks_college ON document_chunks (college_fk_id);

CREATE TABLE document_processing_jobs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    job_id VARCHAR(36) NOT NULL,
    document_fk_id BIGINT NOT NULL,
    college_fk_id BIGINT NOT NULL,
    job_type VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL,
    attempt_count INT NOT NULL DEFAULT 0,
    last_error VARCHAR(500) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_doc_jobs_job_id UNIQUE (job_id),
    CONSTRAINT fk_doc_jobs_document FOREIGN KEY (document_fk_id) REFERENCES documents (id) ON DELETE CASCADE,
    CONSTRAINT fk_doc_jobs_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE
);

CREATE INDEX idx_doc_jobs_status ON document_processing_jobs (status, created_at);

CREATE TABLE conversations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    conversation_id VARCHAR(36) NOT NULL,
    user_fk_id BIGINT NOT NULL,
    college_fk_id BIGINT NOT NULL,
    title VARCHAR(200) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_conversations_conversation_id UNIQUE (conversation_id),
    CONSTRAINT fk_conversations_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_conversations_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE
);

CREATE INDEX idx_conversations_user_college_updated ON conversations (user_fk_id, college_fk_id, updated_at);

CREATE TABLE messages (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    message_id VARCHAR(36) NOT NULL,
    conversation_fk_id BIGINT NOT NULL,
    user_fk_id BIGINT NOT NULL,
    college_fk_id BIGINT NOT NULL,
    question VARCHAR(1000) NOT NULL,
    answer TEXT NOT NULL,
    abstained BOOLEAN NOT NULL DEFAULT FALSE,
    latency_ms BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_messages_message_id UNIQUE (message_id),
    CONSTRAINT fk_messages_conversation FOREIGN KEY (conversation_fk_id) REFERENCES conversations (id) ON DELETE CASCADE,
    CONSTRAINT fk_messages_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_messages_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE
);

CREATE INDEX idx_messages_conversation_created ON messages (conversation_fk_id, created_at);
CREATE INDEX idx_messages_college_created ON messages (college_fk_id, created_at);

CREATE TABLE message_citations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    message_fk_id BIGINT NOT NULL,
    document_id VARCHAR(36) NOT NULL,
    document_name VARCHAR(255) NOT NULL,
    chunk_id VARCHAR(36) NOT NULL,
    chunk_index INT NOT NULL,
    page_number INT NOT NULL,
    excerpt VARCHAR(500) NOT NULL,
    score DOUBLE NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_citations_message FOREIGN KEY (message_fk_id) REFERENCES messages (id) ON DELETE CASCADE
);

CREATE INDEX idx_citations_message ON message_citations (message_fk_id);

CREATE TABLE message_feedback (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    message_fk_id BIGINT NOT NULL,
    user_fk_id BIGINT NOT NULL,
    helpful BOOLEAN NOT NULL,
    comment VARCHAR(500) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_message_feedback_msg_user UNIQUE (message_fk_id, user_fk_id),
    CONSTRAINT fk_feedback_message FOREIGN KEY (message_fk_id) REFERENCES messages (id) ON DELETE CASCADE,
    CONSTRAINT fk_feedback_user FOREIGN KEY (user_fk_id) REFERENCES users (id) ON DELETE CASCADE
);

INSERT INTO role_permissions (role_name, permission_key) VALUES
    ('COLLEGE_ADMIN', 'DOCUMENT_MANAGE'),
    ('COLLEGE_STAFF', 'DOCUMENT_READ');
