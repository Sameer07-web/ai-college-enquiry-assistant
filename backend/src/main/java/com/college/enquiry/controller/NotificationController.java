package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.NotificationDtos.NotificationItem;
import com.college.enquiry.dto.NotificationDtos.UnreadCountResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.NotificationPreferencesDto;
import com.college.enquiry.dto.Phase6GovernanceDtos.UpdateNotificationPreferencesRequest;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.ComplianceAndPreferencesService;
import com.college.enquiry.service.NotificationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Authenticated user-scoped in-app notification endpoints (J-01, J-04).
 */
@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final ComplianceAndPreferencesService complianceAndPreferencesService;

    public NotificationController(
            NotificationService notificationService,
            ComplianceAndPreferencesService complianceAndPreferencesService) {
        this.notificationService = notificationService;
        this.complianceAndPreferencesService = complianceAndPreferencesService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<NotificationItem>>> listNotifications(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                notificationService.getNotifications(principal.getId())));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<ApiResponse<UnreadCountResponse>> getUnreadCount(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                new UnreadCountResponse(notificationService.getUnreadCount(principal.getId()))));
    }

    @PatchMapping("/{notificationId}/read")
    public ResponseEntity<ApiResponse<NotificationItem>> markAsRead(
            @PathVariable("notificationId") String notificationId,
            @AuthenticationPrincipal UserPrincipal principal) {
        NotificationItem updated = notificationService.markAsRead(notificationId, principal.getId());
        return ResponseEntity.ok(ApiResponse.success("Notification marked as read", updated));
    }

    @PostMapping("/read-all")
    public ResponseEntity<ApiResponse<Void>> markAllAsRead(
            @AuthenticationPrincipal UserPrincipal principal) {
        notificationService.markAllAsRead(principal.getId());
        return ResponseEntity.ok(ApiResponse.success("All notifications marked as read", null));
    }

    @GetMapping("/preferences")
    public ResponseEntity<ApiResponse<NotificationPreferencesDto>> getPreferences(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                complianceAndPreferencesService.getPreferences(principal.getId())));
    }

    @PutMapping("/preferences")
    public ResponseEntity<ApiResponse<NotificationPreferencesDto>> updatePreferences(
            @Valid @RequestBody UpdateNotificationPreferencesRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        NotificationPreferencesDto updated = complianceAndPreferencesService.updatePreferences(
                principal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Notification preferences updated", updated));
    }
}
