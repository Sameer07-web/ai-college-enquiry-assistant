package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.entity.PublicCollege;
import com.college.enquiry.entity.PublicCollegeAuditLog;
import com.college.enquiry.entity.PublicCollegeProfile;
import com.college.enquiry.entity.PublicCollegeSource;
import com.college.enquiry.entity.PublicCollegeStatus;
import com.college.enquiry.entity.VerificationStatus;
import com.college.enquiry.repository.PublicCollegeAuditLogRepository;
import com.college.enquiry.repository.PublicCollegeProfileRepository;
import com.college.enquiry.repository.PublicCollegeRepository;
import com.college.enquiry.repository.PublicCollegeSourceRepository;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.college.enquiry.exception.ResourceNotFoundException;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

/**
 * Platform Admin workflow for reviewing, approving, and managing public catalog institutions.
 */
@RestController
@RequestMapping("/api/v1/platform/public-colleges")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class PlatformPublicCollegeController {

    private static final Logger log = LoggerFactory.getLogger(PlatformPublicCollegeController.class);

    private final PublicCollegeRepository publicCollegeRepository;
    private final PublicCollegeProfileRepository profileRepository;
    private final PublicCollegeSourceRepository sourceRepository;
    private final PublicCollegeAuditLogRepository auditLogRepository;

    public PlatformPublicCollegeController(
            PublicCollegeRepository publicCollegeRepository,
            PublicCollegeProfileRepository profileRepository,
            PublicCollegeSourceRepository sourceRepository,
            PublicCollegeAuditLogRepository auditLogRepository
    ) {
        this.publicCollegeRepository = publicCollegeRepository;
        this.profileRepository = profileRepository;
        this.sourceRepository = sourceRepository;
        this.auditLogRepository = auditLogRepository;
    }

    @GetMapping("/pending")
    public ResponseEntity<ApiResponse<List<PendingPublicCollegeDto>>> listPending() {
        List<PendingPublicCollegeDto> pending = publicCollegeRepository
                .findByStatusOrderByNameAsc(PublicCollegeStatus.PENDING_REVIEW)
                .stream()
                .map(c -> new PendingPublicCollegeDto(c.getSlug(), c.getName(), c.getStatus().name(), c.getCreatedAt()))
                .toList();
        return ResponseEntity.ok(ApiResponse.success(pending));
    }

    @GetMapping("/{slug}")
    public ResponseEntity<ApiResponse<AdminPublicCollegeDetail>> getDetail(@PathVariable("slug") String slug) {
        PublicCollege college = findBySlugOrThrow(slug);
        PublicCollegeProfile profile = profileRepository.findByPublicCollegeId(college.getId()).orElse(null);
        List<PublicCollegeSource> sources = sourceRepository.findByPublicCollegeId(college.getId());
        return ResponseEntity.ok(ApiResponse.success(new AdminPublicCollegeDetail(
                college.getSlug(),
                college.getName(),
                college.getStatus().name(),
                profile != null ? profile.getState() : null,
                profile != null ? profile.getCity() : null,
                profile != null ? profile.getVerificationStatus().name() : null,
                sources.stream().map(PublicCollegeSource::getSourceUrl).toList()
        )));
    }

    @PostMapping("/{slug}/approve")
    @Transactional
    public ResponseEntity<ApiResponse<PendingPublicCollegeDto>> approve(
            @PathVariable("slug") String slug,
            Authentication authentication
    ) {
        PublicCollege college = findBySlugOrThrow(slug);
        PublicCollegeStatus previous = college.getStatus();
        college.setStatus(PublicCollegeStatus.ACTIVE);
        college = publicCollegeRepository.save(college);
        audit(authentication, "APPROVE_PUBLIC_COLLEGE", college.getId(), college.getSlug(), previous.name(), college.getStatus().name());
        return ResponseEntity.ok(ApiResponse.success(
                new PendingPublicCollegeDto(college.getSlug(), college.getName(), college.getStatus().name(), college.getCreatedAt())
        ));
    }

    @PostMapping("/{slug}/deactivate")
    public ResponseEntity<ApiResponse<PendingPublicCollegeDto>> deactivate(
            @PathVariable("slug") String slug,
            Authentication authentication
    ) {
        PublicCollege college = findBySlugOrThrow(slug);
        PublicCollegeStatus previous = college.getStatus();
        college.setStatus(PublicCollegeStatus.INACTIVE);
        college = publicCollegeRepository.save(college);
        audit(authentication, "DEACTIVATE_PUBLIC_COLLEGE", college.getSlug(), previous.name(), college.getStatus().name());
        return ResponseEntity.ok(ApiResponse.success(
                new PendingPublicCollegeDto(college.getSlug(), college.getName(), college.getStatus().name(), college.getCreatedAt())
        ));
    }

    @PatchMapping("/{slug}/verification")
    public ResponseEntity<ApiResponse<String>> updateVerification(
            @PathVariable("slug") String slug,
            @RequestBody VerificationUpdateRequest request,
            Authentication authentication
    ) {
        PublicCollege college = findBySlugOrThrow(slug);
        PublicCollegeProfile profile = profileRepository.findByPublicCollegeId(college.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Profile not found for: " + slug));
        VerificationStatus previous = profile.getVerificationStatus();
        profile.setVerificationStatus(request.verificationStatus());
        profile.setLastVerifiedAt(Instant.now());
        profileRepository.save(profile);
        audit(authentication, "UPDATE_PUBLIC_VERIFICATION", college.getSlug(), previous.name(), request.verificationStatus().name());
        return ResponseEntity.ok(ApiResponse.success(request.verificationStatus().name()));
    }

    private PublicCollege findBySlugOrThrow(String slug) {
        return publicCollegeRepository.findBySlug(slug.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ResourceNotFoundException("Public college not found: " + slug));
    }

    private void audit(Authentication authentication, String action, String targetSlug, String prev, String next) {
        Long collegeId = publicCollegeRepository.findBySlug(targetSlug).map(PublicCollege::getId).orElse(0L);
        audit(authentication, action, collegeId, targetSlug, prev, next);
    }

    private void audit(Authentication authentication, String action, Long collegeId, String targetSlug, String prev, String next) {
        String actor = authentication != null ? authentication.getName() : "SYSTEM";
        auditLogRepository.save(new PublicCollegeAuditLog(collegeId, targetSlug, action, prev, next, actor));
        log.info("PLATFORM_AUDIT actor={} action={} target={} previous={} new={} timestamp={}",
                actor, action, targetSlug, prev, next, Instant.now());
    }

    public record PendingPublicCollegeDto(String slug, String name, String status, Instant createdAt) {
    }

    public record AdminPublicCollegeDetail(
            String slug,
            String name,
            String status,
            String state,
            String city,
            String verificationStatus,
            List<String> sourceUrls
    ) {
    }

    public record VerificationUpdateRequest(VerificationStatus verificationStatus) {
    }
}
