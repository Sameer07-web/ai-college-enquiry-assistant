package com.college.enquiry.service;

import com.college.enquiry.dto.Phase6GovernanceDtos.AuditLogItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.CreateSupportTicketRequest;
import com.college.enquiry.dto.Phase6GovernanceDtos.OnboardingCollegeRequest;
import com.college.enquiry.dto.Phase6GovernanceDtos.PlatformDashboardResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.PlatformUserItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.SubscriptionPlanItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.SupportTicketItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.TenantSubscriptionResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.UpdateSupportTicketRequest;
import com.college.enquiry.dto.Phase6GovernanceDtos.UpdateTenantSubscriptionRequest;
import com.college.enquiry.dto.Phase6GovernanceDtos.UpdateUserStatusRequest;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeAuditLog;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.MembershipStatus;
import com.college.enquiry.entity.PlatformAuditLog;
import com.college.enquiry.entity.SubscriptionPlan;
import com.college.enquiry.entity.SubscriptionStatus;
import com.college.enquiry.entity.SupportTicket;
import com.college.enquiry.entity.TenantSubscription;
import com.college.enquiry.entity.TicketStatus;
import com.college.enquiry.entity.UsageMetric;
import com.college.enquiry.entity.User;
import com.college.enquiry.exception.DuplicateResourceException;
import com.college.enquiry.exception.ResourceNotFoundException;
import com.college.enquiry.exception.TooManyRequestsException;
import com.college.enquiry.repository.CollegeAuditLogRepository;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.CollegeRepository;
import com.college.enquiry.repository.DocumentRepository;
import com.college.enquiry.repository.EnquiryRepository;
import com.college.enquiry.repository.MessageRepository;
import com.college.enquiry.repository.PlatformAuditLogRepository;
import com.college.enquiry.repository.SubscriptionPlanRepository;
import com.college.enquiry.repository.SupportTicketRepository;
import com.college.enquiry.repository.TenantSubscriptionRepository;
import com.college.enquiry.repository.UsageMetricRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.tenant.CollegeTenant;
import com.college.enquiry.tenant.TenantAccessService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

/**
 * Implements Platform Super Admin governance, college onboarding workflows,
 * SaaS plan/quota enforcement, user session disablement, separated audit logs,
 * and institutional support ticket resolution (G-01..G-07).
 */
@Service
public class TenantGovernanceService {

    private static final List<TicketStatus> OPEN_TICKET_STATUSES =
            List.of(TicketStatus.OPEN, TicketStatus.IN_PROGRESS);
    private static final List<MembershipRole> STAFF_AND_ADMIN_ROLES =
            List.of(MembershipRole.COLLEGE_STAFF, MembershipRole.COLLEGE_ADMIN);

    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final EnquiryRepository enquiryRepository;
    private final DocumentRepository documentRepository;
    private final MessageRepository messageRepository;
    private final CollegeMembershipRepository membershipRepository;
    private final SubscriptionPlanRepository planRepository;
    private final TenantSubscriptionRepository subscriptionRepository;
    private final UsageMetricRepository usageMetricRepository;
    private final PlatformAuditLogRepository platformAuditLogRepository;
    private final CollegeAuditLogRepository collegeAuditLogRepository;
    private final SupportTicketRepository supportTicketRepository;
    private final TenantAccessService tenantAccessService;
    private final AuditService auditService;
    private final SessionManagementService sessionManagementService;

    public TenantGovernanceService(
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            EnquiryRepository enquiryRepository,
            DocumentRepository documentRepository,
            MessageRepository messageRepository,
            CollegeMembershipRepository membershipRepository,
            SubscriptionPlanRepository planRepository,
            TenantSubscriptionRepository subscriptionRepository,
            UsageMetricRepository usageMetricRepository,
            PlatformAuditLogRepository platformAuditLogRepository,
            CollegeAuditLogRepository collegeAuditLogRepository,
            SupportTicketRepository supportTicketRepository,
            TenantAccessService tenantAccessService,
            AuditService auditService,
            SessionManagementService sessionManagementService) {
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.enquiryRepository = enquiryRepository;
        this.documentRepository = documentRepository;
        this.messageRepository = messageRepository;
        this.membershipRepository = membershipRepository;
        this.planRepository = planRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.usageMetricRepository = usageMetricRepository;
        this.platformAuditLogRepository = platformAuditLogRepository;
        this.collegeAuditLogRepository = collegeAuditLogRepository;
        this.supportTicketRepository = supportTicketRepository;
        this.tenantAccessService = tenantAccessService;
        this.auditService = auditService;
        this.sessionManagementService = sessionManagementService;
    }

    @Transactional(readOnly = true)
    public PlatformDashboardResponse getPlatformDashboard() {
        return new PlatformDashboardResponse(
                collegeRepository.count(),
                collegeRepository.countByStatus(CollegeStatus.ACTIVE),
                collegeRepository.countByStatus(CollegeStatus.PENDING_APPROVAL),
                collegeRepository.countByStatus(CollegeStatus.SUSPENDED),
                userRepository.count(),
                enquiryRepository.count(),
                documentRepository.count(),
                messageRepository.count(),
                supportTicketRepository.countByStatusIn(OPEN_TICKET_STATUSES)
        );
    }

    @Transactional(readOnly = true)
    public List<College> listColleges(CollegeStatus statusFilter) {
        if (statusFilter != null) {
            return collegeRepository.findByStatusOrderByNameAsc(statusFilter);
        }
        return collegeRepository.findAllByOrderByNameAsc();
    }

    @Transactional
    public College onboardCollege(OnboardingCollegeRequest request, UserPrincipal actor) {
        String normalizedCollegeId = CollegeTenant.requireValid(request.collegeId());
        if (collegeRepository.existsByCollegeId(normalizedCollegeId)) {
            throw new DuplicateResourceException(
                    "College already exists with identifier: " + normalizedCollegeId);
        }
        CollegeStatus initialStatus = request.initialStatus() != null
                ? request.initialStatus()
                : CollegeStatus.ACTIVE;

        College college = new College(normalizedCollegeId, request.name().trim(), initialStatus);
        College saved = collegeRepository.save(college);

        SubscriptionPlan defaultPlan = planRepository.findByPlanCodeIgnoreCase("PRO")
                .orElseGet(() -> planRepository.findAllByOrderByMonthlyPriceUsdAsc().stream().findFirst().orElse(null));
        if (defaultPlan != null) {
            subscriptionRepository.save(new TenantSubscription(
                    UUID.randomUUID().toString(),
                    saved,
                    defaultPlan,
                    SubscriptionStatus.ACTIVE,
                    Instant.now(),
                    null
            ));
        }

        auditService.recordPlatformEvent(
                actor,
                "COLLEGE_ONBOARDED",
                "COLLEGE",
                saved.getCollegeId(),
                "Created college tenant with initial status " + saved.getStatus().name()
        );
        return saved;
    }

    @Transactional
    public College approveOnboarding(String collegeSlug, UserPrincipal actor) {
        String normalized = CollegeTenant.requireValid(collegeSlug);
        College college = collegeRepository.findByCollegeId(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("College not found with identifier: " + normalized));
        CollegeStatus previous = college.getStatus();
        college.setStatus(CollegeStatus.ACTIVE);
        College updated = collegeRepository.save(college);
        auditService.recordPlatformEvent(
                actor,
                "COLLEGE_APPROVED",
                "COLLEGE",
                updated.getCollegeId(),
                "Transitioned college status from " + previous + " to ACTIVE"
        );
        return updated;
    }

    @Transactional
    public College updateCollegeStatus(String collegeSlug, CollegeStatus newStatus, String reason, UserPrincipal actor) {
        if (newStatus == null) {
            throw new IllegalArgumentException("College status is required");
        }
        String normalized = CollegeTenant.requireValid(collegeSlug);
        College college = collegeRepository.findByCollegeId(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("College not found with identifier: " + normalized));
        CollegeStatus previous = college.getStatus();
        college.setStatus(newStatus);
        College updated = collegeRepository.save(college);
        int revokedSessions = 0;
        if (newStatus == CollegeStatus.SUSPENDED || newStatus == CollegeStatus.INACTIVE) {
            revokedSessions = sessionManagementService.revokeSessionsForCollegeMembers(updated.getId());
        }
        auditService.recordPlatformEvent(
                actor,
                "COLLEGE_STATUS_CHANGED",
                "COLLEGE",
                updated.getCollegeId(),
                "Changed status " + previous + " -> " + newStatus + " (revokedSessions=" + revokedSessions + ")"
                        + (reason != null && !reason.isBlank() ? " | Reason: " + reason.trim() : "")
        );
        return updated;
    }

    @Transactional(readOnly = true)
    public List<SubscriptionPlanItem> listSubscriptionPlans() {
        return planRepository.findAllByOrderByMonthlyPriceUsdAsc().stream()
                .map(p -> new SubscriptionPlanItem(
                        p.getPlanCode(),
                        p.getName(),
                        p.getMonthlyPriceUsd(),
                        p.getMaxDocuments(),
                        p.getMaxAiMessagesPerMonth(),
                        p.getMaxStaffMembers(),
                        p.getMaxStorageMb()
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public TenantSubscriptionResponse getTenantSubscriptionForPlatform(String collegeSlug) {
        College college = resolveCollegeBySlug(collegeSlug);
        return buildTenantSubscriptionResponse(college);
    }

    @Transactional(readOnly = true)
    public TenantSubscriptionResponse getTenantSubscriptionForCollegeAdmin(
            String collegeSlug, UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        return buildTenantSubscriptionResponse(college);
    }

    @Transactional
    public TenantSubscriptionResponse updateTenantSubscription(
            String collegeSlug,
            UpdateTenantSubscriptionRequest request,
            UserPrincipal actor) {
        College college = resolveCollegeBySlug(collegeSlug);
        SubscriptionPlan plan = planRepository.findByPlanCodeIgnoreCase(request.planCode().trim())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Subscription plan not found: " + request.planCode()));

        TenantSubscription sub = subscriptionRepository.findByCollegeIdWithPlan(college.getId())
                .orElseGet(() -> new TenantSubscription(
                        UUID.randomUUID().toString(),
                        college,
                        plan,
                        SubscriptionStatus.ACTIVE,
                        Instant.now(),
                        null
                ));
        sub.setPlan(plan);
        if (request.status() != null) {
            sub.setStatus(request.status());
        }
        subscriptionRepository.save(sub);

        auditService.recordPlatformEvent(
                actor,
                "TENANT_SUBSCRIPTION_UPDATED",
                "COLLEGE",
                college.getCollegeId(),
                "Assigned plan=" + plan.getPlanCode() + ", status=" + sub.getStatus().name()
        );
        return buildTenantSubscriptionResponse(college);
    }

    /**
     * Enforces document count and storage quotas whenever the tenant holds an explicit subscription.
     * Acquires a pessimistic write lock on the college row to prevent concurrent upload race conditions.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void enforceDocumentUploadQuota(College college, long incomingFileBytes) {
        College lockedCollege = collegeRepository.findByIdForUpdate(college.getId()).orElse(college);
        TenantSubscription sub = subscriptionRepository.findByCollegeIdWithPlan(lockedCollege.getId()).orElse(null);
        if (sub == null) {
            return;
        }
        assertSubscriptionActive(sub, "knowledge base uploads");
        SubscriptionPlan plan = sub.getPlan();
        long docCount = documentRepository.countByCollege_Id(lockedCollege.getId());
        if (docCount >= plan.getMaxDocuments()) {
            throw new TooManyRequestsException(
                    "Document quota reached (" + plan.getMaxDocuments() + " files) for plan " + plan.getPlanCode());
        }
        long currentBytes = documentRepository.sumFileSizeBytesByCollegeId(lockedCollege.getId());
        long limitBytes = (long) plan.getMaxStorageMb() * 1024L * 1024L;
        if (currentBytes + incomingFileBytes > limitBytes) {
            throw new TooManyRequestsException(
                    "Storage quota exceeded (" + plan.getMaxStorageMb() + " MB) for plan " + plan.getPlanCode());
        }
    }

    /**
     * Enforces monthly AI message quota when an explicit subscription exists and records usage atomically.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void enforceAndRecordAiQueryQuota(College college) {
        College lockedCollege = collegeRepository.findByIdForUpdate(college.getId()).orElse(college);
        String ym = currentYearMonth();
        TenantSubscription sub = subscriptionRepository.findByCollegeIdWithPlan(lockedCollege.getId()).orElse(null);
        UsageMetric metric = usageMetricRepository.findByCollegeIdAndPeriodYmForUpdate(lockedCollege.getId(), ym)
                .orElseGet(() -> new UsageMetric(lockedCollege, ym));

        if (sub != null) {
            assertSubscriptionActive(sub, "AI assistant queries");
            if (metric.getAiMessagesCount() >= sub.getPlan().getMaxAiMessagesPerMonth()) {
                throw new TooManyRequestsException(
                        "Monthly AI query quota exceeded for plan " + sub.getPlan().getPlanCode());
            }
        }

        metric.setAiMessagesCount(metric.getAiMessagesCount() + 1);
        metric.setDocumentsCount((int) documentRepository.countByCollege_Id(lockedCollege.getId()));
        metric.setStorageBytes(documentRepository.sumFileSizeBytesByCollegeId(lockedCollege.getId()));
        metric.setEnquiriesCount((int) enquiryRepository.countByCollegeId(lockedCollege.getCollegeId()));
        usageMetricRepository.save(metric);
    }

    /**
     * Enforces active institutional staff/admin seat quota for colleges on explicit plans.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void enforceStaffMemberQuota(College college) {
        College lockedCollege = collegeRepository.findByIdForUpdate(college.getId()).orElse(college);
        TenantSubscription sub = subscriptionRepository.findByCollegeIdWithPlan(lockedCollege.getId()).orElse(null);
        if (sub == null) {
            return;
        }
        assertSubscriptionActive(sub, "staff membership provisioning");
        long currentStaff = membershipRepository.countByCollege_IdAndRoleInAndStatus(
                lockedCollege.getId(), STAFF_AND_ADMIN_ROLES, MembershipStatus.ACTIVE);
        if (currentStaff >= sub.getPlan().getMaxStaffMembers()) {
            throw new TooManyRequestsException(
                    "Staff seat quota reached (" + sub.getPlan().getMaxStaffMembers() + ") for plan "
                            + sub.getPlan().getPlanCode());
        }
    }

    private void assertSubscriptionActive(TenantSubscription sub, String actionLabel) {
        if (sub.getStatus() == SubscriptionStatus.SUSPENDED
                || sub.getStatus() == SubscriptionStatus.CANCELLED
                || sub.getStatus() == SubscriptionStatus.PAST_DUE) {
            throw new AccessDeniedException("College subscription is " + sub.getStatus().name()
                    + " and does not allow " + actionLabel);
        }
        if (sub.getEndsAt() != null && sub.getEndsAt().isBefore(Instant.now())) {
            throw new AccessDeniedException("College subscription has expired and does not allow " + actionLabel);
        }
    }

    @Transactional(readOnly = true)
    public List<PlatformUserItem> listPlatformUsers() {
        return userRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(u -> new PlatformUserItem(
                        u.getUserId(),
                        u.getFullName(),
                        u.getEmail(),
                        u.getPlatformRole().name(),
                        u.isEnabled(),
                        u.isEmailVerified(),
                        u.getCreatedAt()
                ))
                .toList();
    }

    @Transactional
    public PlatformUserItem updateUserEnabledStatus(
            String targetUserId,
            UpdateUserStatusRequest request,
            UserPrincipal actor) {
        User target = userRepository.findByUserId(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + targetUserId));
        if (actor != null && actor.getId().equals(target.getId()) && !request.enabled()) {
            throw new IllegalArgumentException("Platform administrator cannot disable their own active account");
        }
        target.setEnabled(request.enabled());
        User saved = userRepository.save(target);

        int revokedSessions = 0;
        if (!saved.isEnabled()) {
            revokedSessions = sessionManagementService.revokeAllSessionsForUser(saved.getEmailNormalized());
        }

        auditService.recordPlatformEvent(
                actor,
                saved.isEnabled() ? "USER_ENABLED" : "USER_DISABLED",
                "USER",
                saved.getUserId(),
                "Enabled=" + saved.isEnabled() + ", revokedSessions=" + revokedSessions
                        + (request.reason() != null && !request.reason().isBlank() ? " | " + request.reason().trim() : "")
        );

        return new PlatformUserItem(
                saved.getUserId(),
                saved.getFullName(),
                saved.getEmail(),
                saved.getPlatformRole().name(),
                saved.isEnabled(),
                saved.isEmailVerified(),
                saved.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<AuditLogItem> listPlatformAuditLogs() {
        return platformAuditLogRepository.findTop100ByOrderByCreatedAtDesc().stream()
                .map(this::toAuditItem)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AuditLogItem> listCollegeAuditLogs(String collegeSlug, UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        return collegeAuditLogRepository.findTop100ByCollege_IdOrderByCreatedAtDesc(college.getId()).stream()
                .map(this::toAuditItem)
                .toList();
    }

    @Transactional
    public SupportTicketItem createSupportTicket(
            String collegeSlug,
            CreateSupportTicketRequest request,
            UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        User creator = userRepository.getReferenceById(principal.getId());
        SupportTicket ticket = new SupportTicket(
                UUID.randomUUID().toString(),
                college,
                creator,
                principal.getEmail(),
                request.subject().trim(),
                request.description().trim(),
                request.priority()
        );
        SupportTicket saved = supportTicketRepository.save(ticket);
        auditService.recordCollegeEvent(
                college,
                principal,
                "SUPPORT_TICKET_CREATED",
                "SUPPORT_TICKET",
                saved.getTicketId(),
                "Priority=" + saved.getPriority().name() + ", Subject=" + saved.getSubject()
        );
        return toTicketItem(saved);
    }

    @Transactional(readOnly = true)
    public List<SupportTicketItem> listCollegeSupportTickets(String collegeSlug, UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        return supportTicketRepository.findByCollegeIdOrderByCreatedAtDesc(college.getId()).stream()
                .map(this::toTicketItem)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SupportTicketItem> listAllSupportTickets() {
        return supportTicketRepository.findAllWithCollegeOrderByCreatedAtDesc().stream()
                .map(this::toTicketItem)
                .toList();
    }

    @Transactional
    public SupportTicketItem updateSupportTicket(
            String ticketId,
            UpdateSupportTicketRequest request,
            UserPrincipal actor) {
        SupportTicket ticket = supportTicketRepository.findByTicketId(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Support ticket not found: " + ticketId));
        ticket.setStatus(request.status());
        if (request.resolutionNote() != null) {
            ticket.setResolutionNote(request.resolutionNote().trim());
        }
        if (actor != null && actor.getId() != null) {
            ticket.setResolvedByUser(userRepository.getReferenceById(actor.getId()));
        }
        SupportTicket saved = supportTicketRepository.save(ticket);
        auditService.recordPlatformEvent(
                actor,
                "SUPPORT_TICKET_UPDATED",
                "SUPPORT_TICKET",
                saved.getTicketId(),
                "Updated ticket for college=" + saved.getCollege().getCollegeId()
                        + " to status=" + saved.getStatus().name()
        );
        return toTicketItem(saved);
    }

    private TenantSubscriptionResponse buildTenantSubscriptionResponse(College college) {
        TenantSubscription sub = subscriptionRepository.findByCollegeIdWithPlan(college.getId()).orElse(null);
        SubscriptionPlan plan = sub != null
                ? sub.getPlan()
                : planRepository.findByPlanCodeIgnoreCase("PRO")
                .orElseGet(() -> planRepository.findAllByOrderByMonthlyPriceUsdAsc().stream().findFirst().orElse(null));

        long docCount = documentRepository.countByCollege_Id(college.getId());
        long storageBytes = documentRepository.sumFileSizeBytesByCollegeId(college.getId());
        long staffCount = membershipRepository.countByCollege_IdAndRoleInAndStatus(
                college.getId(), STAFF_AND_ADMIN_ROLES, MembershipStatus.ACTIVE);
        UsageMetric currentMonth = usageMetricRepository
                .findByCollege_IdAndPeriodYm(college.getId(), currentYearMonth())
                .orElse(null);
        int monthAiMessages = currentMonth != null
                ? currentMonth.getAiMessagesCount()
                : (int) messageRepository.countByCollege_Id(college.getId());

        return new TenantSubscriptionResponse(
                sub != null ? sub.getSubscriptionId() : "default-" + college.getCollegeId(),
                college.getCollegeId(),
                college.getName(),
                plan != null ? plan.getPlanCode() : "PRO",
                plan != null ? plan.getName() : "Campus Pro",
                sub != null ? sub.getStatus().name() : SubscriptionStatus.ACTIVE.name(),
                sub != null ? sub.getStartsAt() : college.getCreatedAt(),
                sub != null ? sub.getEndsAt() : null,
                (int) docCount,
                plan != null ? plan.getMaxDocuments() : 50,
                monthAiMessages,
                plan != null ? plan.getMaxAiMessagesPerMonth() : 5000,
                (int) staffCount,
                plan != null ? plan.getMaxStaffMembers() : 15,
                storageBytes,
                plan != null ? plan.getMaxStorageMb() : 500
        );
    }

    private College resolveCollegeBySlug(String collegeSlug) {
        String normalized = CollegeTenant.requireValid(collegeSlug);
        return collegeRepository.findByCollegeId(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("College not found with identifier: " + normalized));
    }

    private AuditLogItem toAuditItem(PlatformAuditLog log) {
        return new AuditLogItem(
                log.getAuditId(),
                log.getActorEmail(),
                log.getAction(),
                log.getTargetType(),
                log.getTargetId(),
                log.getDetails(),
                log.getCreatedAt()
        );
    }

    private AuditLogItem toAuditItem(CollegeAuditLog log) {
        return new AuditLogItem(
                log.getAuditId(),
                log.getActorEmail(),
                log.getAction(),
                log.getTargetType(),
                log.getTargetId(),
                log.getDetails(),
                log.getCreatedAt()
        );
    }

    private SupportTicketItem toTicketItem(SupportTicket t) {
        return new SupportTicketItem(
                t.getTicketId(),
                t.getCollege().getCollegeId(),
                t.getCollege().getName(),
                t.getCreatedByEmail(),
                t.getSubject(),
                t.getDescription(),
                t.getPriority().name(),
                t.getStatus().name(),
                t.getResolutionNote(),
                t.getCreatedAt(),
                t.getUpdatedAt()
        );
    }

    private String currentYearMonth() {
        return YearMonth.now(ZoneOffset.UTC).toString();
    }
}
