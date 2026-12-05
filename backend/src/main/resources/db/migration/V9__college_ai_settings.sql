-- Phase 7 / Priority 3: Per-college configurable AI assistant settings

CREATE TABLE college_ai_settings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    college_fk_id BIGINT NOT NULL,
    assistant_name VARCHAR(120) NOT NULL DEFAULT 'AI Enquiry Assistant',
    welcome_message VARCHAR(500) NOT NULL DEFAULT 'Ask me anything about admissions, courses, fees, scholarships, or campus facilities.',
    abstention_fallback_notice VARCHAR(500) NOT NULL DEFAULT 'Want an official admissions response instead? Escalate your question to a formal enquiry.',
    top_k INT NOT NULL DEFAULT 5,
    similarity_threshold DOUBLE NOT NULL DEFAULT 0.25,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_college_ai_settings_college UNIQUE (college_fk_id),
    CONSTRAINT fk_college_ai_settings_college FOREIGN KEY (college_fk_id) REFERENCES colleges (id) ON DELETE CASCADE
);
