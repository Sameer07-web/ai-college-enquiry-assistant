package com.college.enquiry.service;

import com.college.enquiry.config.AppProperties;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeAiSettings;
import com.college.enquiry.repository.CollegeAiSettingsRepository;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.tenant.TenantAccessService;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * Manages persisted per-college AI Assistant configuration and RAG retrieval bounds.
 */
@Service
public class CollegeAiSettingsService {

    public record CollegeAiSettingsResponse(
            String collegeId,
            String collegeName,
            String assistantName,
            String welcomeMessage,
            String abstentionFallbackNotice,
            int topK,
            double similarityThreshold,
            Instant updatedAt
    ) {
    }

    public record UpdateCollegeAiSettingsRequest(
            @NotBlank(message = "Assistant name is required")
            @Size(min = 2, max = 120, message = "Assistant name must be between 2 and 120 characters")
            String assistantName,

            @NotBlank(message = "Welcome message is required")
            @Size(min = 5, max = 500, message = "Welcome message must be between 5 and 500 characters")
            String welcomeMessage,

            @NotBlank(message = "Abstention fallback notice is required")
            @Size(min = 5, max = 500, message = "Fallback notice must be between 5 and 500 characters")
            String abstentionFallbackNotice,

            @Min(value = 1, message = "Top K must be at least 1")
            @Max(value = 15, message = "Top K must not exceed 15")
            int topK,

            @DecimalMin(value = "0.05", message = "Similarity threshold must be at least 0.05")
            @DecimalMax(value = "0.95", message = "Similarity threshold must not exceed 0.95")
            double similarityThreshold
    ) {
    }

    private final CollegeAiSettingsRepository settingsRepository;
    private final TenantAccessService tenantAccessService;
    private final AppProperties appProperties;
    private final AuditService auditService;

    public CollegeAiSettingsService(
            CollegeAiSettingsRepository settingsRepository,
            TenantAccessService tenantAccessService,
            AppProperties appProperties,
            AuditService auditService) {
        this.settingsRepository = settingsRepository;
        this.tenantAccessService = tenantAccessService;
        this.appProperties = appProperties;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public CollegeAiSettingsResponse getSettings(String collegeSlug, UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        CollegeAiSettings settings = settingsRepository.findByCollege_Id(college.getId()).orElse(null);
        return toResponse(college, settings);
    }

    @Transactional
    public CollegeAiSettingsResponse updateSettings(
            String collegeSlug,
            UpdateCollegeAiSettingsRequest request,
            UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        CollegeAiSettings settings = settingsRepository.findByCollege_Id(college.getId())
                .orElseGet(() -> {
                    CollegeAiSettings created = new CollegeAiSettings(college);
                    created.setTopK(appProperties.getRag().getTopK());
                    created.setSimilarityThreshold(appProperties.getRag().getSimilarityThreshold());
                    return created;
                });

        settings.setAssistantName(request.assistantName().trim());
        settings.setWelcomeMessage(request.welcomeMessage().trim());
        settings.setAbstentionFallbackNotice(request.abstentionFallbackNotice().trim());
        settings.setTopK(request.topK());
        settings.setSimilarityThreshold(request.similarityThreshold());
        CollegeAiSettings saved = settingsRepository.save(settings);

        auditService.recordCollegeEvent(
                college,
                principal,
                "AI_SETTINGS_UPDATED",
                "AI_SETTINGS",
                college.getCollegeId(),
                "Updated assistant='" + saved.getAssistantName() + "', topK=" + saved.getTopK()
                        + ", threshold=" + saved.getSimilarityThreshold()
        );
        return toResponse(college, saved);
    }

    @Transactional(readOnly = true)
    public EffectiveRagConfig resolveEffectiveRagConfig(College college) {
        if (college == null || college.getId() == null) {
            return new EffectiveRagConfig(
                    appProperties.getRag().getTopK(),
                    appProperties.getRag().getSimilarityThreshold()
            );
        }
        return settingsRepository.findByCollege_Id(college.getId())
                .map(s -> new EffectiveRagConfig(s.getTopK(), s.getSimilarityThreshold()))
                .orElseGet(() -> new EffectiveRagConfig(
                        appProperties.getRag().getTopK(),
                        appProperties.getRag().getSimilarityThreshold()
                ));
    }

    public record EffectiveRagConfig(int topK, double similarityThreshold) {
    }

    public record CollegeAiPublicProfile(
            String collegeId,
            String collegeName,
            String assistantName,
            String welcomeMessage,
            String abstentionFallbackNotice
    ) {
    }

    @Transactional(readOnly = true)
    public String resolveAssistantName(College college) {
        if (college == null || college.getId() == null) {
            return "AI Enquiry Assistant";
        }
        return settingsRepository.findByCollege_Id(college.getId())
                .map(CollegeAiSettings::getAssistantName)
                .filter(name -> name != null && !name.isBlank())
                .orElse("AI Enquiry Assistant");
    }

    @Transactional(readOnly = true)
    public CollegeAiPublicProfile toPublicProfile(College college) {
        CollegeAiSettingsResponse resolved = toResponse(
                college,
                college.getId() != null ? settingsRepository.findByCollege_Id(college.getId()).orElse(null) : null
        );
        return new CollegeAiPublicProfile(
                resolved.collegeId(),
                resolved.collegeName(),
                resolved.assistantName(),
                resolved.welcomeMessage(),
                resolved.abstentionFallbackNotice()
        );
    }

    private CollegeAiSettingsResponse toResponse(College college, CollegeAiSettings settings) {
        if (settings == null) {
            return new CollegeAiSettingsResponse(
                    college.getCollegeId(),
                    college.getName(),
                    "AI Enquiry Assistant",
                    "Ask me anything about admissions, courses, fees, scholarships, or campus facilities.",
                    "Want an official admissions response instead? Escalate your question to a formal enquiry.",
                    appProperties.getRag().getTopK(),
                    appProperties.getRag().getSimilarityThreshold(),
                    college.getUpdatedAt()
            );
        }
        return new CollegeAiSettingsResponse(
                college.getCollegeId(),
                college.getName(),
                settings.getAssistantName(),
                settings.getWelcomeMessage(),
                settings.getAbstentionFallbackNotice(),
                settings.getTopK(),
                settings.getSimilarityThreshold(),
                settings.getUpdatedAt()
        );
    }
}
