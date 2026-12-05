package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.OnboardingCollegeRequest;
import com.college.enquiry.dto.Phase6GovernanceDtos.TenantSubscriptionResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.UpdateTenantSubscriptionRequest;
import com.college.enquiry.entity.College;
import com.college.enquiry.entity.CollegeMembership;
import com.college.enquiry.entity.CollegeStatus;
import com.college.enquiry.entity.MembershipRole;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.AuditService;
import com.college.enquiry.service.CollegeMembershipService;
import com.college.enquiry.service.TenantGovernanceService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Platform Super Admin college lifecycle, onboarding approval, subscription plan,
 * and admin provisioning endpoints restricted exclusively to {@code PLATFORM_ADMIN}.
 */
@RestController
@RequestMapping("/api/v1/platform/colleges")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class PlatformAdminController {

    private final CollegeMembershipService membershipService;
    private final TenantGovernanceService tenantGovernanceService;
    private final AuditService auditService;

    public PlatformAdminController(
            CollegeMembershipService membershipService,
            TenantGovernanceService tenantGovernanceService,
            AuditService auditService) {
        this.membershipService = membershipService;
        this.tenantGovernanceService = tenantGovernanceService;
        this.auditService = auditService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<CollegeSummary>> createCollege(
            @Valid @RequestBody CreateCollegeRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        College created = tenantGovernanceService.onboardCollege(
                new OnboardingCollegeRequest(request.collegeId(), request.name(), request.initialStatus()),
                principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("College created", CollegeSummary.from(created)));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CollegeSummary>>> listColleges(
            @RequestParam(value = "status", required = false) CollegeStatus status) {
        List<CollegeSummary> colleges = tenantGovernanceService.listColleges(status).stream()
                .map(CollegeSummary::from)
                .toList();
        return ResponseEntity.ok(ApiResponse.success(colleges));
    }

    @PostMapping("/{collegeSlug}/approve")
    public ResponseEntity<ApiResponse<CollegeSummary>> approveCollege(
            @PathVariable("collegeSlug") String collegeSlug,
            @AuthenticationPrincipal UserPrincipal principal) {
        College approved = tenantGovernanceService.approveOnboarding(collegeSlug, principal);
        return ResponseEntity.ok(ApiResponse.success("College onboarding approved", CollegeSummary.from(approved)));
    }

    @PatchMapping("/{collegeSlug}/status")
    public ResponseEntity<ApiResponse<CollegeSummary>> updateCollegeStatus(
            @PathVariable("collegeSlug") String collegeSlug,
            @Valid @RequestBody UpdateCollegeStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        College updated = tenantGovernanceService.updateCollegeStatus(
                collegeSlug, request.status(), request.reason(), principal);
        return ResponseEntity.ok(ApiResponse.success("College status updated", CollegeSummary.from(updated)));
    }

    @GetMapping("/{collegeSlug}/subscription")
    public ResponseEntity<ApiResponse<TenantSubscriptionResponse>> getTenantSubscription(
            @PathVariable("collegeSlug") String collegeSlug) {
        return ResponseEntity.ok(ApiResponse.success(
                tenantGovernanceService.getTenantSubscriptionForPlatform(collegeSlug)));
    }

    @PutMapping("/{collegeSlug}/subscription")
    public ResponseEntity<ApiResponse<TenantSubscriptionResponse>> updateTenantSubscription(
            @PathVariable("collegeSlug") String collegeSlug,
            @Valid @RequestBody UpdateTenantSubscriptionRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        TenantSubscriptionResponse updated = tenantGovernanceService.updateTenantSubscription(
                collegeSlug, request, principal);
        return ResponseEntity.ok(ApiResponse.success("Tenant subscription updated", updated));
    }

    @PostMapping("/{collegeSlug}/admins")
    public ResponseEntity<ApiResponse<String>> assignCollegeAdmin(
            @PathVariable("collegeSlug") String collegeSlug,
            @Valid @RequestBody AssignAdminRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        CollegeMembership membership = membershipService.assignMembership(
                request.userId(), collegeSlug, MembershipRole.COLLEGE_ADMIN);
        auditService.recordPlatformEvent(
                principal,
                "COLLEGE_ADMIN_ASSIGNED",
                "MEMBERSHIP",
                collegeSlug + ":" + membership.getUser().getUserId(),
                "Assigned COLLEGE_ADMIN to user " + membership.getUser().getEmail()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(
                        "College admin assigned",
                        membership.getUser().getUserId()));
    }

    public record CreateCollegeRequest(
            @NotBlank(message = "College identifier is required") String collegeId,
            @NotBlank(message = "College name is required") String name,
            CollegeStatus initialStatus
    ) {
    }

    public record UpdateCollegeStatusRequest(
            @NotNull(message = "College status is required") CollegeStatus status,
            @Size(max = 300) String reason
    ) {
    }

    public record AssignAdminRequest(
            @NotBlank(message = "User ID is required") String userId
    ) {
    }

    public record CollegeSummary(String collegeId, String name, String status) {
        static CollegeSummary from(College c) {
            return new CollegeSummary(c.getCollegeId(), c.getName(), c.getStatus().name());
        }
    }
}
