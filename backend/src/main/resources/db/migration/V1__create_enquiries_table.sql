CREATE TABLE enquiries (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    enquiry_id VARCHAR(36) NOT NULL,
    college_id VARCHAR(50) NOT NULL,
    student_name VARCHAR(100) NOT NULL,
    student_email VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL,
    question VARCHAR(1000) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'RECEIVED',
    received_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_enquiries_enquiry_id UNIQUE (enquiry_id)
);

CREATE INDEX idx_enquiries_college_id ON enquiries (college_id);
CREATE INDEX idx_enquiries_college_received ON enquiries (college_id, received_at DESC);
CREATE INDEX idx_enquiries_email ON enquiries (student_email);
