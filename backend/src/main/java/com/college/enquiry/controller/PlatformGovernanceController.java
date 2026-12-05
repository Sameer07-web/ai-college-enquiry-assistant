package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.AuditLogItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.PlatformAnalyticsResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.PlatformDashboardResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.PlatformUserItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.SubscriptionPlanItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.SupportTicketItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.UpdateSupportTicketRequest;
import com.college.enquiry.dto.Phase6GovernanceDtos.UpdateUserStatusRequest;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.CollegeAnalyticsService;
import com.college.enquiry.service.TenantGovernanceService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Platform Super Admin governance, analytics, plans, users, audit log, and support ticket endpoints (G-01..G-07, K-04).
 * Strictly restricted to {@code PLATFORM_ADMIN}.
 */
@RestController
@RequestMapping("/api/v1/platform")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class PlatformGovernanceController {

    private final TenantGovernanceService tenantGovernanceService;
    private final CollegeAnalyticsService collegeAnalyticsService;

    public PlatformGovernanceController(
            TenantGovernanceService tenantGovernanceService,
            CollegeAnalyticsService collegeAnalyticsService) {
        this.tenantGovernanceService = tenantGovernanceService;
        this.collegeAnalyticsService = collegeAnalyticsService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<ApiResponse<PlatformDashboardResponse>> getPlatformDashboard() {
        return ResponseEntity.ok(ApiResponse.success(tenantGovernanceService.getPlatformDashboard()));
    }

    @GetMapping("/analytics")
    public ResponseEntity<ApiResponse<PlatformAnalyticsResponse>> getPlatformAnalytics() {
        return ResponseEntity.ok(ApiResponse.success(collegeAnalyticsService.getPlatformAnalytics()));
    }

    @GetMapping("/plans")
    public ResponseEntity<ApiResponse<List<SubscriptionPlanItem>>> listPlans() {
        return ResponseEntity.ok(ApiResponse.success(tenantGovernanceService.listSubscriptionPlans()));
    }

    @GetMapping("/users")
    public ResponseEntity<ApiResponse<List<PlatformUserItem>>> listUsers() {
        return ResponseEntity.ok(ApiResponse.success(tenantGovernanceService.listPlatformUsers()));
    }

    @PatchMapping("/users/{userId}/status")
    public ResponseEntity<ApiResponse<PlatformUserItem>> updateUserStatus(
            @PathVariable("userId") String userId,
            @Valid @RequestBody UpdateUserStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        PlatformUserItem updated = tenantGovernanceService.updateUserEnabledStatus(userId, request, principal);
        return ResponseEntity.ok(ApiResponse.success("User status updated", updated));
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<ApiResponse<List<AuditLogItem>>> listPlatformAuditLogs() {
        return ResponseEntity.ok(ApiResponse.success(tenantGovernanceService.listPlatformAuditLogs()));
    }

    @GetMapping("/support-tickets")
    public ResponseEntity<ApiResponse<List<SupportTicketItem>>> listAllSupportTickets() {
        return ResponseEntity.ok(ApiResponse.success(tenantGovernanceService.listAllSupportTickets()));
    }

    @PatchMapping("/support-tickets/{ticketId}")
    public ResponseEntity<ApiResponse<SupportTicketItem>> updateSupportTicket(
            @PathVariable("ticketId") String ticketId,
            @Valid @RequestBody UpdateSupportTicketRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        SupportTicketItem updated = tenantGovernanceService.updateSupportTicket(ticketId, request, principal);
        return ResponseEntity.ok(ApiResponse.success("Support ticket updated", updated));
    }
}
