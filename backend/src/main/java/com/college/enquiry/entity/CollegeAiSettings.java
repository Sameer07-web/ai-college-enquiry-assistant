package com.college.enquiry.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/**
 * Per-tenant configuration for college AI assistant persona and RAG retrieval thresholds.
 */
@Entity
@Table(name = "college_ai_settings")
public class CollegeAiSettings {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_fk_id", nullable = false, unique = true)
    private College college;

    @Column(name = "assistant_name", nullable = false, length = 120)
    private String assistantName = "AI Enquiry Assistant";

    @Column(name = "welcome_message", nullable = false, length = 500)
    private String welcomeMessage =
            "Ask me anything about admissions, courses, fees, scholarships, or campus facilities.";

    @Column(name = "abstention_fallback_notice", nullable = false, length = 500)
    private String abstentionFallbackNotice =
            "Want an official admissions response instead? Escalate your question to a formal enquiry.";

    @Column(name = "top_k", nullable = false)
    private int topK = 5;

    @Column(name = "similarity_threshold", nullable = false)
    private double similarityThreshold = 0.25d;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public CollegeAiSettings() {
    }

    public CollegeAiSettings(College college) {
        this.college = college;
    }

    public Long getId() {
        return id;
    }

    public College getCollege() {
        return college;
    }

    public String getAssistantName() {
        return assistantName;
    }

    public void setAssistantName(String assistantName) {
        this.assistantName = assistantName;
    }

    public String getWelcomeMessage() {
        return welcomeMessage;
    }

    public void setWelcomeMessage(String welcomeMessage) {
        this.welcomeMessage = welcomeMessage;
    }

    public String getAbstentionFallbackNotice() {
        return abstentionFallbackNotice;
    }

    public void setAbstentionFallbackNotice(String abstentionFallbackNotice) {
        this.abstentionFallbackNotice = abstentionFallbackNotice;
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

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
