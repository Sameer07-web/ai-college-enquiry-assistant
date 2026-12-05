package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.EnquiryResponse;
import com.college.enquiry.dto.Phase4EnquiryDtos.AdminEnquiryDetailResponse;
import com.college.enquiry.dto.Phase4EnquiryDtos.AssignEnquiryRequest;
import com.college.enquiry.dto.Phase4EnquiryDtos.CollegeDashboardResponse;
import com.college.enquiry.dto.Phase4EnquiryDtos.CreateEnquiryReplyRequest;
import com.college.enquiry.dto.Phase4EnquiryDtos.EnquiryResponseItem;
import com.college.enquiry.dto.Phase4EnquiryDtos.PagedEnquiryResponse;
import com.college.enquiry.dto.Phase4EnquiryDtos.UpdateEnquiryStatusRequest;
import com.college.enquiry.dto.Phase6GovernanceDtos.AuditLogItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.CollegeAnalyticsResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.CreateSupportTicketRequest;
import com.college.enquiry.dto.Phase6GovernanceDtos.RolePermissionItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.SupportTicketItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.TenantSubscriptionResponse;
import com.college.enquiry.dto.RagDtos.CollegeChatLogItem;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeMembership;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.entity.MembershipStatus;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.entity.VerificationToken;
import com.college.enquiry.entity.VerificationTokenType;
import com.college.enquiry.exception.DuplicateResourceException;
import com.college.enquiry.mail.TransactionalEmailEvent;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.repository.VerificationTokenRepository;
import com.college.enquiry.security.TrackingTokenService;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.AuditService;
import com.college.enquiry.service.CollegeAiSettingsService;
import com.college.enquiry.service.CollegeAiSettingsService.CollegeAiSettingsResponse;
import com.college.enquiry.service.CollegeAiSettingsService.UpdateCollegeAiSettingsRequest;
import com.college.enquiry.service.CollegeAnalyticsService;
import com.college.enquiry.service.CollegeMembershipService;
import com.college.enquiry.service.ConversationService;
import com.college.enquiry.service.EnquiryService;
import com.college.enquiry.service.EnquiryWorkflowService;
import com.college.enquiry.service.TenantGovernanceService;
import com.college.enquiry.service.UserService;
import com.college.enquiry.tenant.CollegeTenant;
import com.college.enquiry.tenant.TenantAccessService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * College-scoped institutional endpoints for staff and college administrators.
 * Every operation verifies active college status and active membership via {@link TenantAccessService}.
 */
@RestController
@RequestMapping("/api/v1/admin/colleges/{collegeSlug}")
public class CollegeAdminController {

    private final TenantAccessService tenantAccessService;
    private final EnquiryService enquiryService;
    private final EnquiryWorkflowService enquiryWorkflowService;
    private final CollegeMembershipService membershipService;
    private final CollegeMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TrackingTokenService tokenService;
    private final ConversationService conversationService;
    private final CollegeAnalyticsService analyticsService;
    private final TenantGovernanceService tenantGovernanceService;
    private final AuditService auditService;
    private final VerificationTokenRepository verificationTokenRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final CollegeAiSettingsService collegeAiSettingsService;

    public CollegeAdminController(
            TenantAccessService tenantAccessService,
            EnquiryService enquiryService,
            EnquiryWorkflowService enquiryWorkflowService,
            CollegeMembershipService membershipService,
            CollegeMembershipRepository membershipRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            TrackingTokenService tokenService,
            ConversationService conversationService,
            CollegeAnalyticsService analyticsService,
            TenantGovernanceService tenantGovernanceService,
            AuditService auditService,
            VerificationTokenRepository verificationTokenRepository,
            ApplicationEventPublisher eventPublisher,
            CollegeAiSettingsService collegeAiSettingsService) {
        this.tenantAccessService = tenantAccessService;
        this.enquiryService = enquiryService;
        this.enquiryWorkflowService = enquiryWorkflowService;
        this.membershipService = membershipService;
        this.membershipRepository = membershipRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
        this.conversationService = conversationService;
        this.analyticsService = analyticsService;
        this.tenantGovernanceService = tenantGovernanceService;
        this.auditService = auditService;
        this.verificationTokenRepository = verificationTokenRepository;
        this.eventPublisher = eventPublisher;
        this.collegeAiSettingsService = collegeAiSettingsService;
    }

    @GetMapping("/analytics")
    public ResponseEntity<ApiResponse<CollegeAnalyticsResponse>> getAnalytics(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                analyticsService.getCollegeAnalytics(collegeSlug, principal)));
    }

    @GetMapping("/enquiries/export")
    public ResponseEntity<byte[]> exportEnquiriesCsv(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        String normalizedSlug = CollegeTenant.requireValid(collegeSlug);
        String csv = analyticsService.exportCollegeEnquiriesCsv(normalizedSlug, principal);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(new MediaType("text", "csv", StandardCharsets.UTF_8));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename("enquiries-" + normalizedSlug + ".csv")
                .build());
        headers.add("X-Content-Type-Options", "nosniff");
        return new ResponseEntity<>(csv.getBytes(StandardCharsets.UTF_8), headers, HttpStatus.OK);
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<ApiResponse<List<AuditLogItem>>> listAuditLogs(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                tenantGovernanceService.listCollegeAuditLogs(collegeSlug, principal)));
    }

    @GetMapping("/subscription")
    public ResponseEntity<ApiResponse<TenantSubscriptionResponse>> getSubscription(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                tenantGovernanceService.getTenantSubscriptionForCollegeAdmin(collegeSlug, principal)));
    }

    @GetMapping("/permissions")
    public ResponseEntity<ApiResponse<List<RolePermissionItem>>> listRolePermissions(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                analyticsService.listRolePermissions(collegeSlug, principal)));
    }

    @GetMapping("/support-tickets")
    public ResponseEntity<ApiResponse<List<SupportTicketItem>>> listSupportTickets(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                tenantGovernanceService.listCollegeSupportTickets(collegeSlug, principal)));
    }

    @PostMapping("/support-tickets")
    public ResponseEntity<ApiResponse<SupportTicketItem>> createSupportTicket(
            @PathVariable("collegeSlug") String collegeSlug,
            @Valid @RequestBody CreateSupportTicketRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        SupportTicketItem created = tenantGovernanceService.createSupportTicket(collegeSlug, request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Support ticket created", created));
    }

    @GetMapping("/chat-logs")
    public ResponseEntity<ApiResponse<List<CollegeChatLogItem>>> listCollegeChatLogs(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                conversationService.listCollegeChatLogs(collegeSlug, principal)));
    }

    @GetMapping("/ai-settings")
    public ResponseEntity<ApiResponse<CollegeAiSettingsResponse>> getAiSettings(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                collegeAiSettingsService.getSettings(collegeSlug, principal)));
    }

    @PutMapping("/ai-settings")
    public ResponseEntity<ApiResponse<CollegeAiSettingsResponse>> updateAiSettings(
            @PathVariable("collegeSlug") String collegeSlug,
            @Valid @RequestBody UpdateCollegeAiSettingsRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        CollegeAiSettingsResponse updated = collegeAiSettingsService.updateSettings(
                collegeSlug, request, principal);
        return ResponseEntity.ok(ApiResponse.success("AI assistant settings updated", updated));
    }

    @GetMapping("/dashboard")
    public ResponseEntity<ApiResponse<CollegeDashboardResponse>> getDashboard(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        return ResponseEntity.ok(ApiResponse.success(enquiryWorkflowService.getCollegeDashboard(college)));
    }

    @GetMapping("/enquiries")
    public ResponseEntity<ApiResponse<List<EnquiryResponse>>> listCollegeEnquiries(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        List<EnquiryResponse> enquiries = enquiryService.getEnquiriesByCollege(college.getCollegeId());
        return ResponseEntity.ok(ApiResponse.success(enquiries));
    }

    @GetMapping("/enquiries/{enquiryId}")
    public ResponseEntity<ApiResponse<EnquiryResponse>> getCollegeEnquiry(
            @PathVariable("collegeSlug") String collegeSlug,
            @PathVariable("enquiryId") String enquiryId,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        EnquiryResponse enquiry = enquiryService.getEnquiryById(enquiryId, college.getCollegeId());
        return ResponseEntity.ok(ApiResponse.success(enquiry));
    }

    @GetMapping("/enquiries/search")
    public ResponseEntity<ApiResponse<PagedEnquiryResponse>> searchCollegeEnquiries(
            @PathVariable("collegeSlug") String collegeSlug,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "category", required = false) String category,
            @RequestParam(value = "assignedTo", required = false) String assignedTo,
            @RequestParam(value = "unassignedOnly", defaultValue = "false") boolean unassignedOnly,
            @RequestParam(value = "q", required = false) String search,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "20") int size,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        PagedEnquiryResponse result = enquiryWorkflowService.searchCollegeEnquiries(
                college.getCollegeId(), status, category, assignedTo, unassignedOnly, search, page, size);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    @GetMapping("/enquiries/{enquiryId}/detail")
    public ResponseEntity<ApiResponse<AdminEnquiryDetailResponse>> getCollegeEnquiryDetail(
            @PathVariable("collegeSlug") String collegeSlug,
            @PathVariable("enquiryId") String enquiryId,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        return ResponseEntity.ok(ApiResponse.success(
                enquiryWorkflowService.getAdminEnquiryDetail(enquiryId, college.getCollegeId())));
    }

    @PatchMapping("/enquiries/{enquiryId}/status")
    public ResponseEntity<ApiResponse<AdminEnquiryDetailResponse>> updateEnquiryStatus(
            @PathVariable("collegeSlug") String collegeSlug,
            @PathVariable("enquiryId") String enquiryId,
            @Valid @RequestBody UpdateEnquiryStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        AdminEnquiryDetailResponse updated = enquiryWorkflowService.updateStatus(
                enquiryId, college.getCollegeId(), principal, request.status(), request.note());
        auditService.recordCollegeEvent(
                college, principal, "ENQUIRY_STATUS_UPDATED", "ENQUIRY", enquiryId,
                "Updated status to " + request.status()
        );
        return ResponseEntity.ok(ApiResponse.success("Enquiry status updated", updated));
    }

    @PatchMapping("/enquiries/{enquiryId}/assign")
    public ResponseEntity<ApiResponse<AdminEnquiryDetailResponse>> assignEnquiry(
            @PathVariable("collegeSlug") String collegeSlug,
            @PathVariable("enquiryId") String enquiryId,
            @Valid @RequestBody AssignEnquiryRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        AdminEnquiryDetailResponse updated = enquiryWorkflowService.assignEnquiry(
                enquiryId, college, request.assignedToUserId());
        auditService.recordCollegeEvent(
                college, principal, "ENQUIRY_ASSIGNED", "ENQUIRY", enquiryId,
                "Assigned enquiry to user=" + request.assignedToUserId()
        );
        return ResponseEntity.ok(ApiResponse.success("Enquiry assignment updated", updated));
    }

    @PostMapping("/enquiries/{enquiryId}/responses")
    public ResponseEntity<ApiResponse<EnquiryResponseItem>> addEnquiryResponse(
            @PathVariable("collegeSlug") String collegeSlug,
            @PathVariable("enquiryId") String enquiryId,
            @Valid @RequestBody CreateEnquiryReplyRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireStaffOrAdminAccess(principal, collegeSlug);
        EnquiryResponseItem created = enquiryWorkflowService.addResponse(
                enquiryId, college.getCollegeId(), principal, request.responseType(), request.body());
        auditService.recordCollegeEvent(
                college, principal, "ENQUIRY_RESPONSE_ADDED", "ENQUIRY", enquiryId,
                "Added response of type " + request.responseType()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Response recorded", created));
    }

    @PostMapping("/staff/invite")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ResponseEntity<ApiResponse<MemberResponse>> inviteStaffMember(
            @PathVariable("collegeSlug") String collegeSlug,
            @Valid @RequestBody InviteStaffRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        String trimmedEmail = request.email().trim();
        String normalizedEmail = UserService.normalizeEmail(trimmedEmail);
        Optional<User> existingUserOpt = userRepository.findByEmailNormalized(normalizedEmail);
        boolean isNewUser = existingUserOpt.isEmpty();
        User user = existingUserOpt.orElseGet(() -> {
            User created = new User(
                    UUID.randomUUID().toString(),
                    trimmedEmail,
                    normalizedEmail,
                    request.fullName().trim(),
                    PlatformRole.USER,
                    true
            );
            created.setPasswordHash(passwordEncoder.encode(tokenService.generateToken()));
            created.setEmailVerified(false);
            return userRepository.save(created);
        });
        if (membershipRepository.findByUserIdAndCollegeId(user.getId(), college.getId()).isPresent()) {
            throw new DuplicateResourceException("User already holds a membership for this college");
        }
        CollegeMembership membership = membershipService.assignMembership(
                user.getUserId(), college.getCollegeId(), MembershipRole.COLLEGE_STAFF);
        if (isNewUser) {
            String rawInviteToken = tokenService.generateToken();
            verificationTokenRepository.save(new VerificationToken(
                    tokenService.hashToken(rawInviteToken),
                    user,
                    VerificationTokenType.PASSWORD_RESET,
                    Instant.now().plus(48, ChronoUnit.HOURS)
            ));
            eventPublisher.publishEvent(TransactionalEmailEvent.staffInvite(
                    user.getEmail(),
                    user.getFullName(),
                    college.getCollegeId(),
                    college.getName(),
                    rawInviteToken
            ));
        } else {
            eventPublisher.publishEvent(TransactionalEmailEvent.staffAssigned(
                    user.getEmail(),
                    user.getFullName(),
                    college.getCollegeId(),
                    college.getName()
            ));
        }
        auditService.recordCollegeEvent(
                college, principal, "STAFF_INVITED", "MEMBERSHIP", user.getUserId(),
                "Invited staff member " + user.getEmail()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Staff member invited", MemberResponse.from(membership)));
    }

    @GetMapping("/memberships")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<MemberResponse>>> listMembers(
            @PathVariable("collegeSlug") String collegeSlug,
            @RequestParam(value = "includeInactive", defaultValue = "false") boolean includeInactive,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        List<CollegeMembership> raw = includeInactive
                ? membershipRepository.findByCollegeId(college.getId())
                : membershipRepository.findByCollegeIdAndStatus(college.getId(), MembershipStatus.ACTIVE);
        List<MemberResponse> members = raw.stream()
                .map(MemberResponse::from)
                .toList();
        return ResponseEntity.ok(ApiResponse.success(members));
    }

    @PostMapping("/memberships")
    public ResponseEntity<ApiResponse<MemberResponse>> assignMember(
            @PathVariable("collegeSlug") String collegeSlug,
            @Valid @RequestBody AssignMemberRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        if (request.role() == MembershipRole.COLLEGE_ADMIN) {
            throw new AccessDeniedException("College administrators cannot assign COLLEGE_ADMIN or platform roles");
        }
        CollegeMembership created = membershipService.assignMembership(
                request.userId(), college.getCollegeId(), request.role());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Membership assigned", MemberResponse.from(created)));
    }

    @PatchMapping("/memberships/{userId}")
    public ResponseEntity<ApiResponse<MemberResponse>> updateMember(
            @PathVariable("collegeSlug") String collegeSlug,
            @PathVariable("userId") String userId,
            @Valid @RequestBody UpdateMemberRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        College college = tenantAccessService.requireCollegeAdminAccess(principal, collegeSlug);
        if (request.role() != null && request.role() == MembershipRole.COLLEGE_ADMIN) {
            throw new AccessDeniedException("College administrators cannot assign COLLEGE_ADMIN role");
        }
        CollegeMembership updated = null;
        if (request.role() != null) {
            updated = membershipService.updateMembershipRole(userId, college.getCollegeId(), request.role());
        }
        if (request.status() != null) {
            updated = membershipService.updateMembershipStatus(userId, college.getCollegeId(), request.status());
        }
        if (updated == null) {
            throw new IllegalArgumentException("At least one of role or status must be provided");
        }
        auditService.recordCollegeEvent(
                college, principal, "MEMBERSHIP_UPDATED", "MEMBERSHIP", userId,
                "Updated role=" + updated.getRole().name() + ", status=" + updated.getStatus().name()
        );
        return ResponseEntity.ok(ApiResponse.success("Membership updated", MemberResponse.from(updated)));
    }

    public record InviteStaffRequest(
            @NotBlank(message = "Full name is required") String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Valid email is required") String email
    ) {
    }

    public record AssignMemberRequest(
            @NotBlank(message = "User ID is required") String userId,
            @NotNull(message = "Membership role is required") MembershipRole role
    ) {
    }

    public record UpdateMemberRequest(
            MembershipRole role,
            MembershipStatus status
    ) {
    }

    public record MemberResponse(
            String userId,
            String fullName,
            String email,
            String collegeId,
            String role,
            String status
    ) {
        static MemberResponse from(CollegeMembership m) {
            return new MemberResponse(
                    m.getUser().getUserId(),
                    m.getUser().getFullName(),
                    m.getUser().getEmail(),
                    m.getCollege().getCollegeId(),
                    m.getRole().name(),
                    m.getStatus().name()
            );
        }
    }
}
