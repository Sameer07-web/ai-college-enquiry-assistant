package com.college.enquiry.service;

import com.college.enquiry.config.AppProperties;
import com.college.enquiry.dto.AuthUserResponse;
import com.college.enquiry.dto.LoginRequest;
import com.college.enquiry.dto.RegisterRequest;
import com.college.enquiry.entity.CollegeMembership;
import com.college.enquiry.entity.MembershipStatus;
import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.entity.VerificationToken;
import com.college.enquiry.entity.VerificationTokenType;
import com.college.enquiry.exception.DuplicateResourceException;
import com.college.enquiry.exception.TooManyRequestsException;
import com.college.enquiry.mail.TransactionalEmailEvent;
import com.college.enquiry.repository.CollegeMembershipRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.repository.VerificationTokenRepository;
import com.college.enquiry.security.RateLimitService;
import com.college.enquiry.security.TrackingTokenService;
import com.college.enquiry.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

/**
 * Handles student registration, credential login, session persistence, logout,
 * email verification, and password recovery.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final CollegeMembershipRepository membershipRepository;
    private final VerificationTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final RateLimitService rateLimitService;
    private final TrackingTokenService tokenService;
    private final AppProperties appProperties;
    private final TotpMfaService totpMfaService;
    private final SessionManagementService sessionManagementService;
    private final ApplicationEventPublisher eventPublisher;
    private final SecurityContextRepository securityContextRepository =
            new HttpSessionSecurityContextRepository();

    public AuthService(
            UserRepository userRepository,
            CollegeMembershipRepository membershipRepository,
            VerificationTokenRepository tokenRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            RateLimitService rateLimitService,
            TrackingTokenService tokenService,
            AppProperties appProperties,
            TotpMfaService totpMfaService,
            SessionManagementService sessionManagementService,
            ApplicationEventPublisher eventPublisher) {
        this.userRepository = userRepository;
        this.membershipRepository = membershipRepository;
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.rateLimitService = rateLimitService;
        this.tokenService = tokenService;
        this.appProperties = appProperties;
        this.totpMfaService = totpMfaService;
        this.sessionManagementService = sessionManagementService;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public AuthUserResponse registerStudent(RegisterRequest request) {
        if (!appProperties.getAuth().isSelfRegistrationEnabled()) {
            throw new AccessDeniedException("Self-registration is currently disabled");
        }

        String trimmedEmail = request.getEmail().trim();
        String normalizedEmail = UserService.normalizeEmail(trimmedEmail);

        if (userRepository.existsByEmailNormalized(normalizedEmail)) {
            throw new DuplicateResourceException("An account with this email already exists");
        }

        User user = new User(
                UUID.randomUUID().toString(),
                trimmedEmail,
                normalizedEmail,
                request.getFullName().trim(),
                PlatformRole.USER,
                true
        );
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setEmailVerified(false);
        User savedUser = userRepository.save(user);

        String rawVerificationToken = tokenService.generateToken();
        VerificationToken verificationToken = new VerificationToken(
                tokenService.hashToken(rawVerificationToken),
                savedUser,
                VerificationTokenType.EMAIL_VERIFICATION,
                Instant.now().plus(24, ChronoUnit.HOURS)
        );
        tokenRepository.save(verificationToken);
        eventPublisher.publishEvent(TransactionalEmailEvent.emailVerification(
                savedUser.getEmail(),
                savedUser.getFullName(),
                rawVerificationToken
        ));

        return buildAuthUserResponse(new UserPrincipal(savedUser), List.of());
    }

    @Transactional
    public AuthUserResponse login(
            LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String normalizedEmail = UserService.normalizeEmail(request.getEmail());
        String rateKey = "login:" + resolveClientIp(httpRequest) + ":" + normalizedEmail;

        if (!rateLimitService.tryAcquire(
                rateKey,
                appProperties.getAuth().getLoginMaxAttempts(),
                appProperties.getAuth().getLoginWindowSeconds())) {
            throw new TooManyRequestsException("Too many login attempts. Please try again later.");
        }

        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(normalizedEmail, request.getPassword()));
        } catch (AuthenticationException ex) {
            throw new BadCredentialsException("Invalid email or password");
        }

        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        totpMfaService.verifyLoginChallenge(principal.getId(), request.getTotpCode());

        rateLimitService.resetKey(rateKey);

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        if (httpRequest.getSession(false) != null) {
            httpRequest.changeSessionId();
        }
        securityContextRepository.saveContext(context, httpRequest, httpResponse);

        return getCurrentUser(principal);
    }

    public void logout(HttpServletRequest request, HttpServletResponse response) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        new SecurityContextLogoutHandler().logout(request, response, authentication);
        SecurityContextHolder.clearContext();
    }

    @Transactional(readOnly = true)
    public AuthUserResponse getCurrentUser(UserPrincipal principal) {
        if (principal == null) {
            throw new AccessDeniedException("Authentication is required");
        }
        List<CollegeMembership> activeMemberships = membershipRepository
                .findByUserIdAndStatus(principal.getId(), MembershipStatus.ACTIVE);
        return buildAuthUserResponse(principal, activeMemberships);
    }

    @Transactional
    public void verifyEmail(String rawToken) {
        String tokenHash = tokenService.hashToken(rawToken.trim());
        VerificationToken token = tokenRepository.findByTokenHashWithUser(tokenHash)
                .filter(t -> t.getTokenType() == VerificationTokenType.EMAIL_VERIFICATION)
                .filter(t -> t.getUsedAt() == null && t.getExpiresAt().isAfter(Instant.now()))
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired verification token"));

        User user = token.getUser();
        user.setEmailVerified(true);
        userRepository.save(user);

        token.setUsedAt(Instant.now());
        tokenRepository.save(token);
    }

    @Transactional
    public void resendVerificationEmail(String email, String clientIp) {
        String normalizedEmail = UserService.normalizeEmail(email);
        String safeIp = (clientIp != null && !clientIp.isBlank()) ? clientIp : "unknown";
        String rateKey = "verify-resend:" + safeIp + ":" + normalizedEmail;
        if (!rateLimitService.tryAcquire(
                rateKey,
                appProperties.getAuth().getVerificationResendMaxAttempts(),
                appProperties.getAuth().getVerificationResendWindowSeconds())) {
            throw new TooManyRequestsException("Too many verification requests. Please try again later.");
        }

        userRepository.findByEmailNormalized(normalizedEmail).ifPresent(user -> {
            if (!user.isEnabled() || user.isEmailVerified()) {
                return;
            }
            invalidateOutstandingTokens(user.getId(), VerificationTokenType.EMAIL_VERIFICATION);
            String rawVerificationToken = tokenService.generateToken();
            VerificationToken verificationToken = new VerificationToken(
                    tokenService.hashToken(rawVerificationToken),
                    user,
                    VerificationTokenType.EMAIL_VERIFICATION,
                    Instant.now().plus(24, ChronoUnit.HOURS)
            );
            tokenRepository.save(verificationToken);
            eventPublisher.publishEvent(TransactionalEmailEvent.emailVerification(
                    user.getEmail(),
                    user.getFullName(),
                    rawVerificationToken
            ));
        });
    }

    @Transactional
    public void requestPasswordReset(String email) {
        requestPasswordReset(email, "internal");
    }

    @Transactional
    public void requestPasswordReset(String email, String clientIp) {
        String normalizedEmail = UserService.normalizeEmail(email);
        String safeIp = (clientIp != null && !clientIp.isBlank()) ? clientIp : "unknown";
        String rateKey = "pwd-reset:" + safeIp + ":" + normalizedEmail;
        if (!rateLimitService.tryAcquire(
                rateKey,
                appProperties.getAuth().getPasswordResetMaxAttempts(),
                appProperties.getAuth().getPasswordResetWindowSeconds())) {
            throw new TooManyRequestsException("Too many password reset requests. Please try again later.");
        }

        userRepository.findByEmailNormalized(normalizedEmail).ifPresent(user -> {
            if (!user.isEnabled()) {
                return;
            }
            invalidateOutstandingTokens(user.getId(), VerificationTokenType.PASSWORD_RESET);
            String rawResetToken = tokenService.generateToken();
            VerificationToken resetToken = new VerificationToken(
                    tokenService.hashToken(rawResetToken),
                    user,
                    VerificationTokenType.PASSWORD_RESET,
                    Instant.now().plus(1, ChronoUnit.HOURS)
            );
            tokenRepository.save(resetToken);
            eventPublisher.publishEvent(TransactionalEmailEvent.passwordReset(
                    user.getEmail(),
                    user.getFullName(),
                    rawResetToken
            ));
        });
    }

    @Transactional
    public void changePassword(UserPrincipal principal, String currentPassword, String newPassword) {
        if (principal == null) {
            throw new AccessDeniedException("Authentication is required");
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new AccessDeniedException("Authentication is required"));
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new BadCredentialsException("Current password is incorrect");
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        String tokenHash = tokenService.hashToken(rawToken.trim());
        VerificationToken token = tokenRepository.findByTokenHashWithUser(tokenHash)
                .filter(t -> t.getTokenType() == VerificationTokenType.PASSWORD_RESET)
                .filter(t -> t.getUsedAt() == null && t.getExpiresAt().isAfter(Instant.now()))
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired reset token"));

        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        if (!user.isEmailVerified()) {
            user.setEmailVerified(true);
        }
        userRepository.save(user);

        token.setUsedAt(Instant.now());
        tokenRepository.save(token);
        sessionManagementService.revokeAllSessionsForUser(user.getEmailNormalized());
    }

    private void invalidateOutstandingTokens(Long userId, VerificationTokenType tokenType) {
        List<VerificationToken> outstanding = tokenRepository
                .findByUser_IdAndTokenTypeAndUsedAtIsNull(userId, tokenType);
        if (outstanding.isEmpty()) {
            return;
        }
        Instant now = Instant.now();
        for (VerificationToken existing : outstanding) {
            existing.setUsedAt(now);
        }
        tokenRepository.saveAll(outstanding);
    }

    private AuthUserResponse buildAuthUserResponse(
            UserPrincipal principal,
            List<CollegeMembership> memberships) {
        List<String> effectiveRoles = principal.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .toList();

        List<AuthUserResponse.MembershipSummary> summaries = memberships.stream()
                .map(m -> new AuthUserResponse.MembershipSummary(
                        m.getCollege().getCollegeId(),
                        m.getCollege().getName(),
                        m.getRole().name(),
                        m.getStatus().name()
                ))
                .toList();

        boolean mfaEnabled = principal.getId() != null && totpMfaService.isMfaEnabled(principal.getId());

        return new AuthUserResponse(
                principal.getUserId(),
                principal.getFullName(),
                principal.getEmail(),
                principal.isEnabled(),
                principal.isEmailVerified(),
                principal.getPlatformRole().name(),
                effectiveRoles,
                summaries,
                mfaEnabled
        );
    }

    private String resolveClientIp(HttpServletRequest request) {
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }
}
