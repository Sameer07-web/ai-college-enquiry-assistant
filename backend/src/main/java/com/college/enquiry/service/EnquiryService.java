package com.college.enquiry.service;

import com.college.enquiry.config.AppProperties;
import com.college.enquiry.dto.EnquiryRequest;
import com.college.enquiry.dto.EnquiryResponse;
import com.college.enquiry.dto.EnquiryTrackingDtos.SecureEnquiryTrackingRequest;
import com.college.enquiry.dto.EnquiryTrackingDtos.SecureEnquiryTrackingResponse;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeMembership;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.EnquiryEntity;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.MembershipStatus;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.exception.TooManyRequestsException;
import com.college.enquiry.mail.TransactionalEmailEvent;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.RateLimitService;
import com.college.enquiry.security.TrackingTokenService;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.tenant.CollegeTenant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Service managing college enquiries with durable database persistence,
 * server-side ownership/tenant authorization, and privacy-minimized token tracking.
 */
@Service
public class EnquiryService {

    private static final Logger log = LoggerFactory.getLogger(EnquiryService.class);

    private final EnquiryRepository enquiryRepository;
    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final CollegeMembershipRepository membershipRepository;
    private final TrackingTokenService trackingTokenService;
    private final RateLimitService rateLimitService;
    private final AppProperties appProperties;
    private final ApplicationEventPublisher eventPublisher;

    public EnquiryService(
            EnquiryRepository enquiryRepository,
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            CollegeMembershipRepository membershipRepository,
            TrackingTokenService trackingTokenService,
            RateLimitService rateLimitService,
            AppProperties appProperties,
            ApplicationEventPublisher eventPublisher) {
        this.enquiryRepository = enquiryRepository;
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.membershipRepository = membershipRepository;
        this.trackingTokenService = trackingTokenService;
        this.rateLimitService = rateLimitService;
        this.appProperties = appProperties;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public EnquiryResponse submitEnquiry(EnquiryRequest request) {
        return submitEnquiry(request, null);
    }

    @Transactional
    public EnquiryResponse submitEnquiry(EnquiryRequest request, UserPrincipal principal) {
        String normalizedCollegeId = CollegeTenant.requireValid(request.getCollegeId());
        String enquiryId = UUID.randomUUID().toString();

        EnquiryEntity entity = new EnquiryEntity(
                enquiryId,
                normalizedCollegeId,
                request.getStudentName(),
                request.getStudentEmail(),
                request.getCategory().toUpperCase(),
                request.getQuestion(),
                "RECEIVED",
                Instant.now()
        );

        Optional<College> collegeOpt = collegeRepository.findByCollegeId(normalizedCollegeId);
        if (collegeOpt.isPresent()) {
            College college = collegeOpt.get();
            if (college.getStatus() != CollegeStatus.ACTIVE) {
                throw new AccessDeniedException("Target college is not active");
            }
            entity.setCollege(college);
        }

        if (principal != null) {
            entity.setUser(userRepository.getReferenceById(principal.getId()));
        }

        String plaintextToken = trackingTokenService.generateToken();
        entity.setTrackingTokenHash(trackingTokenService.hashToken(plaintextToken));
        entity.setTrackingTokenExpiresAt(
                Instant.now().plus(appProperties.getAuth().getTrackingTokenTtlDays(), ChronoUnit.DAYS));

        EnquiryEntity savedEntity = enquiryRepository.save(entity);
        log.info("Enquiry persisted successfully: id={}, collegeId={}, category={}",
                savedEntity.getEnquiryId(), savedEntity.getCollegeId(), savedEntity.getCategory());

        if (principal == null) {
            eventPublisher.publishEvent(TransactionalEmailEvent.enquiryTracking(
                    savedEntity.getStudentEmail(),
                    savedEntity.getStudentName(),
                    savedEntity.getCollegeId(),
                    savedEntity.getEnquiryId(),
                    plaintextToken
            ));
        }

        return mapToResponse(savedEntity);
    }

    /**
     * Direct college-scoped lookup for internal/authorized service callers.
     */
    @Transactional(readOnly = true)
    public EnquiryResponse getEnquiryById(String enquiryId, String collegeId) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeId);
        return enquiryRepository.findByEnquiryIdAndCollegeId(enquiryId, normalizedCollegeId)
                .map(this::mapToResponse)
                .orElseThrow(() -> {
                    log.warn("Enquiry lookup failed - resource not found in college scope: id={}, collegeId={}",
                            enquiryId, normalizedCollegeId);
                    return new ResourceNotFoundException("Enquiry not found with ID: " + enquiryId);
                });
    }

    /**
     * Authenticated enquiry lookup enforcing student ownership, institutional staff/admin
     * membership, or platform admin privileges. Never permits unauthenticated access.
     */
    @Transactional(readOnly = true)
    public EnquiryResponse getAuthorizedEnquiryById(
            String enquiryId,
            String requestedCollegeSlug,
            UserPrincipal principal) {
        if (principal == null) {
            throw new AccessDeniedException("Authentication is required");
        }

        if (principal.isPlatformAdmin()) {
            return getEnquiryById(enquiryId, requestedCollegeSlug);
        }

        if (requestedCollegeSlug != null && !requestedCollegeSlug.isBlank()) {
            String normalizedSlug = CollegeTenant.requireValid(requestedCollegeSlug);
            Optional<College> collegeOpt = collegeRepository.findByCollegeId(normalizedSlug);
            if (collegeOpt.isPresent()) {
                College college = collegeOpt.get();
                Optional<CollegeMembership> membershipOpt = membershipRepository
                        .findByUserIdAndCollegeId(principal.getId(), college.getId());
                if (membershipOpt.isPresent()) {
                    CollegeMembership m = membershipOpt.get();
                    if (m.getStatus() == MembershipStatus.ACTIVE
                            && (m.getRole() == MembershipRole.COLLEGE_ADMIN
                            || m.getRole() == MembershipRole.COLLEGE_STAFF)
                            && college.getStatus() == CollegeStatus.ACTIVE) {
                        return getEnquiryById(enquiryId, normalizedSlug);
                    }
                }
            }
            // Fall back to student ownership check within the requested college scope
            return enquiryRepository.findByEnquiryIdAndUser_Id(enquiryId, principal.getId())
                    .filter(e -> e.getCollegeId().equals(normalizedSlug))
                    .map(this::mapToResponse)
                    .orElseThrow(() -> new ResourceNotFoundException("Enquiry not found with ID: " + enquiryId));
        }

        return enquiryRepository.findByEnquiryIdAndUser_Id(enquiryId, principal.getId())
                .map(this::mapToResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Enquiry not found with ID: " + enquiryId));
    }

    /**
     * Privacy-minimized public tracking via 256-bit opaque tracking token in POST body.
     * Uses constant-time hash comparison, rate limiting, and non-enumerating errors.
     */
    @Transactional(readOnly = true)
    public SecureEnquiryTrackingResponse trackEnquiryWithToken(
            SecureEnquiryTrackingRequest request,
            String clientIp) {
        String normalizedCollegeId = CollegeTenant.requireValid(request.collegeId());
        String trimmedEnquiryId = request.enquiryId().trim();
        String rateKey = "track:" + (clientIp != null ? clientIp : "unknown") + ":" + trimmedEnquiryId;

        if (!rateLimitService.tryAcquire(
                rateKey,
                appProperties.getAuth().getTrackingMaxAttempts(),
                appProperties.getAuth().getTrackingWindowSeconds())) {
            throw new TooManyRequestsException("Too many tracking attempts. Please try again later.");
        }

        EnquiryEntity entity = enquiryRepository
                .findByEnquiryIdAndCollegeId(trimmedEnquiryId, normalizedCollegeId)
                .orElseThrow(() -> new ResourceNotFoundException("Enquiry not found"));

        Instant now = Instant.now();
        if (entity.getTrackingTokenHash() == null
                || entity.getTrackingTokenRevokedAt() != null
                || entity.getTrackingTokenExpiresAt() == null
                || !entity.getTrackingTokenExpiresAt().isAfter(now)
                || !trackingTokenService.matchesHash(request.trackingToken().trim(), entity.getTrackingTokenHash())) {
            throw new ResourceNotFoundException("Enquiry not found");
        }

        return new SecureEnquiryTrackingResponse(
                entity.getEnquiryId(),
                entity.getCollegeId(),
                entity.getCategory(),
                entity.getStatus(),
                entity.getReceivedAt(),
                entity.getUpdatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<EnquiryResponse> getEnquiriesByCollege(String collegeId) {
        String normalizedCollegeId = CollegeTenant.requireValid(collegeId);
        return enquiryRepository.findByCollegeId(normalizedCollegeId)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<EnquiryResponse> getEnquiriesForStudent(Long userId) {
        return enquiryRepository.findByUser_IdOrderByReceivedAtDesc(userId)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public EnquiryResponse getEnquiryForStudent(String enquiryId, Long userId) {
        return enquiryRepository.findByEnquiryIdAndUser_Id(enquiryId, userId)
                .map(this::mapToResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Enquiry not found with ID: " + enquiryId));
    }

    private EnquiryResponse mapToResponse(EnquiryEntity entity) {
        return new EnquiryResponse(
                entity.getEnquiryId(),
                entity.getCollegeId(),
                entity.getStudentName(),
                entity.getStudentEmail(),
                entity.getCategory(),
                entity.getQuestion(),
                entity.getStatus(),
                entity.getReceivedAt()
        );
    }
}
