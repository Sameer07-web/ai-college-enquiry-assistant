package com.college.enquiry.controller;

import com.college.enquiry.dto.ApiResponse;
import com.college.enquiry.dto.AuthTokenDtos.ForgotPasswordRequest;
import com.college.enquiry.dto.AuthTokenDtos.ResendVerificationRequest;
import com.college.enquiry.dto.AuthTokenDtos.ResetPasswordRequest;
import com.college.enquiry.dto.AuthTokenDtos.VerifyEmailRequest;
import com.college.enquiry.dto.AuthUserResponse;
import com.college.enquiry.dto.LoginRequest;
import com.college.enquiry.dto.Phase6GovernanceDtos.ActiveSessionItem;
import com.college.enquiry.dto.Phase6GovernanceDtos.MfaDisableRequest;
import com.college.enquiry.dto.Phase6GovernanceDtos.MfaSetupResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.MfaStatusResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.MfaVerifyRequest;
import com.college.enquiry.dto.RegisterRequest;
import com.college.enquiry.dto.StudentPortalDtos.ChangePasswordRequest;
import com.college.enquiry.security.UserPrincipal;
import com.college.enquiry.service.AuthService;
import com.college.enquiry.service.SessionManagementService;
import com.college.enquiry.service.TotpMfaService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Authentication endpoints for student registration, login, logout, session user profile,
 * CSRF initialization, email verification, password recovery, TOTP MFA (B-09), and session revocation (B-08).
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final TotpMfaService totpMfaService;
    private final SessionManagementService sessionManagementService;

    public AuthController(
            AuthService authService,
            TotpMfaService totpMfaService,
            SessionManagementService sessionManagementService) {
        this.authService = authService;
        this.totpMfaService = totpMfaService;
        this.sessionManagementService = sessionManagementService;
    }

    @GetMapping("/csrf")
    public ResponseEntity<ApiResponse<java.util.Map<String, String>>> csrf(CsrfToken csrfToken) {
        String token = csrfToken.getToken();
        return ResponseEntity.ok(ApiResponse.success(
                "CSRF token initialized",
                java.util.Map.of("token", token)));
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthUserResponse>> register(
            @Valid @RequestBody RegisterRequest request) {
        AuthUserResponse response = authService.registerStudent(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Account registered successfully", response));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthUserResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        AuthUserResponse response = authService.login(request, httpRequest, httpResponse);
        return ResponseEntity.ok(ApiResponse.success("Login successful", response));
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        authService.logout(httpRequest, httpResponse);
        return ResponseEntity.ok(ApiResponse.success("Logged out successfully", null));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<AuthUserResponse>> me(
            @AuthenticationPrincipal UserPrincipal principal) {
        AuthUserResponse response = authService.getCurrentUser(principal);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/verify-email")
    public ResponseEntity<ApiResponse<Void>> verifyEmail(
            @Valid @RequestBody VerifyEmailRequest request) {
        authService.verifyEmail(request.token());
        return ResponseEntity.ok(ApiResponse.success("Email verified successfully", null));
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<ApiResponse<Void>> resendVerification(
            @Valid @RequestBody ResendVerificationRequest request,
            HttpServletRequest httpRequest) {
        authService.resendVerificationEmail(request.email(), resolveClientIp(httpRequest));
        return ResponseEntity.ok(ApiResponse.success(
                "If an unverified account exists for that email, a verification email has been sent",
                null));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request,
            HttpServletRequest httpRequest) {
        authService.requestPasswordReset(request.email(), resolveClientIp(httpRequest));
        return ResponseEntity.ok(ApiResponse.success(
                "If an account exists for that email, password reset instructions have been queued",
                null));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request.token(), request.newPassword());
        return ResponseEntity.ok(ApiResponse.success("Password has been reset successfully", null));
    }

    @PostMapping("/change-password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest) {
        authService.changePassword(principal, request.currentPassword(), request.newPassword());
        HttpSession session = httpRequest.getSession(false);
        String currentSessionId = session != null ? session.getId() : null;
        if (principal != null) {
            sessionManagementService.revokeOtherSessionsForUser(principal.getEmail(), currentSessionId);
        }
        return ResponseEntity.ok(ApiResponse.success("Password changed successfully", null));
    }

    @GetMapping("/mfa/status")
    public ResponseEntity<ApiResponse<MfaStatusResponse>> getMfaStatus(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(totpMfaService.getStatus(principal.getId())));
    }

    @PostMapping("/mfa/setup")
    public ResponseEntity<ApiResponse<MfaSetupResponse>> beginMfaEnrollment(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                "Scan the secret or URI with an authenticator app and verify with a 6-digit code",
                totpMfaService.beginEnrollment(principal)));
    }

    @PostMapping("/mfa/verify")
    public ResponseEntity<ApiResponse<MfaStatusResponse>> verifyMfaEnrollment(
            @Valid @RequestBody MfaVerifyRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        MfaStatusResponse status = totpMfaService.verifyAndEnable(principal.getId(), request.code());
        return ResponseEntity.ok(ApiResponse.success("MFA enabled successfully", status));
    }

    @PostMapping("/mfa/disable")
    public ResponseEntity<ApiResponse<MfaStatusResponse>> disableMfa(
            @Valid @RequestBody MfaDisableRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        MfaStatusResponse status = totpMfaService.disableMfa(
                principal.getId(), request.currentPassword(), request.code());
        return ResponseEntity.ok(ApiResponse.success("MFA disabled successfully", status));
    }

    @GetMapping("/sessions")
    public ResponseEntity<ApiResponse<List<ActiveSessionItem>>> listActiveSessions(
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest) {
        HttpSession session = httpRequest.getSession(false);
        String currentSessionId = session != null ? session.getId() : null;
        return ResponseEntity.ok(ApiResponse.success(
                sessionManagementService.listUserSessions(principal.getEmail(), currentSessionId)));
    }

    @DeleteMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<Void>> revokeSession(
            @PathVariable("sessionId") String sessionId,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        sessionManagementService.revokeSessionForUser(principal.getEmail(), sessionId);
        HttpSession session = httpRequest.getSession(false);
        if (session != null && session.getId().equals(sessionId)) {
            authService.logout(httpRequest, httpResponse);
        }
        return ResponseEntity.ok(ApiResponse.success("Session revoked", null));
    }

    @DeleteMapping("/sessions")
    public ResponseEntity<ApiResponse<Integer>> revokeOtherSessions(
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest) {
        HttpSession session = httpRequest.getSession(false);
        String currentSessionId = session != null ? session.getId() : null;
        int revoked = sessionManagementService.revokeOtherSessionsForUser(
                principal.getEmail(), currentSessionId);
        return ResponseEntity.ok(ApiResponse.success("Other active sessions revoked", revoked));
    }

    private String resolveClientIp(HttpServletRequest request) {
        return request != null && request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }
}
