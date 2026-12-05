# Backend Phase 3 — Independent Security & Code Audit

**Project:** AI College Enquiry Assistant  
**Milestone:** Backend Phase 3 — Authentication, Authorization & Multi-Tenancy  
**Audit Date:** 2026-12-04  
**Auditor:** Independent Senior Java Security Engineer & Application Security Auditor  
**Final Verdict:** **APPROVED WITH NON-BLOCKING FINDINGS**

---

## 1. Overall Security Assessment

Backend Phase 3 establishes a solid stateful session authentication, RBAC, and multi-tenant isolation foundation for the modular monolith. All critical and high-risk paths — password hashing, role assignment on registration, cross-tenant isolation, student enquiry ownership, legacy `GET /api/v1/enquiries/{id}` lockdown, and privacy-minimized `POST /api/v1/enquiries/track` token verification — are enforced server-side.

During this audit, two **MEDIUM** defects were identified in the initial Phase 3 code:
1. **Session fixation gap in custom REST login (`AuthService.login`)** when a pre-existing `HttpSession` was present.
2. **Client-spoofable `X-Forwarded-For` header parsing** in `AuthService.resolveClientIp` and `EnquiryController.trackEnquiry`, which could bypass IP-based rate limiting.

Both **MEDIUM** defects were remediated during the audit and verified with new automated integration tests across both H2 and real MySQL 8.4.13 (`85/85` tests passing in each environment). No **CRITICAL** or **HIGH** vulnerabilities remain.

---

## 2. Authentication Audit Findings

- **Password Hashing (`INFORMATIONAL` — Pass):** `SecurityConfig.passwordEncoder()` uses `BCryptPasswordEncoder(12)`. `AuthService.registerStudent()` and `AuthService.resetPassword()` encode passwords before persistence. `AuthUserResponse` does not include `passwordHash`.
- **Duplicate Registration & Role Injection (`INFORMATIONAL` — Pass):** `AuthService.registerStudent()` normalizes email via `UserService.normalizeEmail()`, rejects duplicates with `DuplicateResourceException` (`409 Conflict`), and hardcodes `PlatformRole.USER`. `RegisterRequest` accepts only `fullName`, `email`, and `password`.
- **Login Enumeration & Disabled Users (`INFORMATIONAL` — Pass):** `CustomUserDetailsService` loads `UserPrincipal` where `isEnabled()` delegates to `user.isEnabled()`. `AuthService.login()` catches all `AuthenticationException` subtypes (bad password, unknown email, disabled account) and throws `BadCredentialsException("Invalid email or password")`. `GlobalExceptionHandler` returns `401 Unauthorized` with `"Invalid email or password"`.
- **Session Creation & Logout (`INFORMATIONAL` — Pass):** Spring Session JDBC (`SPRING_SESSION`, `SPRING_SESSION_ATTRIBUTES`) stores stateful sessions under `COLLEGE_SESSION` (`HttpOnly=true`, `SameSite=Lax`, `secure=${SESSION_COOKIE_SECURE:true}`, `timeout=30m`). `AuthService.logout()` invokes `SecurityContextLogoutHandler.logout()` and clears `SecurityContextHolder`.
- **Session Fixation (`MEDIUM` — Remediated):** `AuthService.login()` previously saved the `SecurityContext` into any existing `HttpSession` without rotating the session ID. **Remediated** by calling `httpRequest.changeSessionId()` whenever `httpRequest.getSession(false) != null` prior to `securityContextRepository.saveContext(...)`. Verified by `Phase3SecurityIntegrationTests.shouldRotateSessionIdOnLoginToPreventSessionFixation`.
- **CSRF & CORS (`INFORMATIONAL` — Pass):** `SecurityConfig` configures `CookieCsrfTokenRepository.withHttpOnlyFalse()`, `SpaCsrfTokenRequestHandler`, `CsrfCookieFilter`, and `allowedOrigins` defaulting to `http://localhost:5173` with `allowCredentials(true)`.
- **Mid-Session Account Disablement (`LOW` — Remaining Non-Blocking Risk):** `UserPrincipal` is serialized into `SPRING_SESSION_ATTRIBUTES` at login. If an administrator sets `users.enabled = false`, existing active sessions for that user remain valid until expiration (`30m`) or logout.

---

## 3. Authorization Audit Findings

- **Platform Super Admin (`INFORMATIONAL` — Pass):** `/api/v1/platform/colleges/**` is protected by both `SecurityConfig` (`.requestMatchers("/api/v1/platform/**").hasRole("PLATFORM_ADMIN")`) and `PlatformAdminController` (`@PreAuthorize("hasRole('PLATFORM_ADMIN')")`).
- **College Admin & Staff (`INFORMATIONAL` — Pass):** `CollegeAdminController` routes all `/api/v1/admin/colleges/{collegeSlug}/**` operations through `TenantAccessService.requireStaffOrAdminAccess()` or `requireCollegeAdminAccess()`. `CollegeAdminController` explicitly blocks `COLLEGE_ADMIN` from assigning `COLLEGE_ADMIN` or platform roles (`403 Forbidden`).
- **Student Endpoints (`INFORMATIONAL` — Pass):** `StudentEnquiryController` (`/api/v1/student/enquiries/**`) scopes all reads strictly by `principal.getId()`.
- **Self-Service College Admin Status Mutation (`LOW` — Remaining Non-Blocking Risk):** In `CollegeAdminController.updateMember()`, `request.role()` is prevented from assigning `COLLEGE_ADMIN`, whereas `request.status()` does not explicitly block a `COLLEGE_ADMIN` from suspending another `COLLEGE_ADMIN` in the same college.

---

## 4. Multi-Tenancy Audit Findings

- **Tenant Resolution & Membership Validation (`INFORMATIONAL` — Pass):** `TenantAccessService` resolves the URL `{collegeSlug}` to `College.id`, rejects inactive colleges (`AccessDeniedException`), and verifies an `ACTIVE` `CollegeMembership` with an allowed `MembershipRole` for `(principal.getId(), college.getId())`.
- **Cross-Tenant & Header Spoofing Protection (`INFORMATIONAL` — Pass):**
  - `CollegeAdminController` uses the verified `college.getCollegeId()` from `TenantAccessService`, never raw headers.
  - `EnquiryService.getAuthorizedEnquiryById()` checks active membership on the requested college before calling `getEnquiryById(enquiryId, normalizedSlug)` (which queries `findByEnquiryIdAndCollegeId`), or falls back to `findByEnquiryIdAndUser_Id(enquiryId, principal.getId())`. Spoofing `X-College-Id` cannot leak another tenant's enquiry.
  - Concurrent requests across different tenant sessions (`college-alpha` vs `college-beta`) were tested in `Phase3SecurityIntegrationTests.shouldIsolateConcurrentTenantRequestsWithoutCrossTalk` with zero cross-contamination.
- **Repository Scoping (`INFORMATIONAL` — Pass):** `EnquiryRepository` exposes `findByCollegeId`, `findByEnquiryIdAndCollegeId`, `findByUser_IdOrderByReceivedAtDesc`, and `findByEnquiryIdAndUser_Id`.

---

## 5. Enquiry Access Audit Findings

- **Legacy `GET /api/v1/enquiries/{id}` Lockdown (`INFORMATIONAL` — Pass):** Unauthenticated callers receive `401 Unauthorized`. Authenticated callers are restricted by `EnquiryService.getAuthorizedEnquiryById()` to student ownership, active institutional membership for that college, or `PLATFORM_ADMIN` (with valid `X-College-Id`).
- **Enquiry Submission (`INFORMATIONAL` — Pass):** `EnquiryService.submitEnquiry()` rejects `INACTIVE` registered colleges (`403 Forbidden`), populates `college_fk_id` when the college exists, and associates `user_fk_id` when `principal != null`.

---

## 6. Enquiry Tracking & Rate-Limiting Findings

- **Token Generation, Hashing & Comparison (`INFORMATIONAL` — Pass):** `TrackingTokenService` generates 32-byte (`256-bit`) `SecureRandom` tokens encoded as 43-character unpadded Base64url, stores only 64-character SHA-256 hex digests in `enquiries.tracking_token_hash`, validates canonical encoding, and compares hashes in constant time using `MessageDigest.isEqual()`.
- **PII Minimization & Non-Enumeration (`INFORMATIONAL` — Pass):** `SecureEnquiryTrackingResponse` exposes only `enquiryId`, `collegeId`, `category`, `status`, `receivedAt`, and `lastUpdatedAt` (zero PII). Missing enquiries, wrong tokens, revoked tokens, and expired tokens all return identical `404 Not Found` (`"Enquiry not found"`).
- **Rate-Limit `X-Forwarded-For` Spoofing (`MEDIUM` — Remediated):** `AuthService.resolveClientIp()` and `EnquiryController.trackEnquiry()` previously read the raw `X-Forwarded-For` header directly, allowing any client to bypass IP rate limits. **Remediated** by using `httpRequest.getRemoteAddr()` (relying on `server.forward-headers-strategy: native` for trusted proxies). Verified by `Phase3SecurityIntegrationTests.shouldRateLimitTrackingAndRejectExpiredOrRevokedTokens`.
- **In-Memory Rate Limiter Scope (`LOW` — Remaining Non-Blocking Risk):** `RateLimitService` uses an in-memory `ConcurrentHashMap` without scheduled eviction or distributed backing (acceptable for single-node Phase 3; Phase 6A/6B hardening should add bounded eviction / Redis if scaled horizontally).
- **Frontend Readiness Flag (`INFORMATIONAL` — Pass):** Verified `SECURE_TRACKING_BACKEND_READY: boolean = false` in `frontend/src/services/api/enquiriesApi.ts` and matching 43-character canonical Base64url Zod validation in `frontend/src/features/enquiries/schemas/enquiry.schema.ts`. Note that `EnquiryResponse` does not yet return the initial `trackingToken` to callers; enabling the end-to-end public tracking UI remains gated behind `SECURE_TRACKING_BACKEND_READY = false`.

---

## 7. Migration (`V4`) Audit Findings

- **V1–V3 Integrity (`INFORMATIONAL` — Pass):** `V1`, `V2`, and `V3` remain unmodified.
- **V4 Forward-Only Schema (`INFORMATIONAL` — Pass):** `V4__phase3_auth_sessions_and_enquiry_tracking.sql` adds `users.email_verified`, `verification_tokens`, `enquiries` tracking/user columns (`user_fk_id`, `tracking_token_hash`, `tracking_token_expires_at`, `tracking_token_revoked_at`), deterministic `college_fk_id` backfill (leaving unmapped legacy rows `NULL`), and `SPRING_SESSION` / `SPRING_SESSION_ATTRIBUTES`.
- **MySQL 8.4 & Hibernate Validation (`INFORMATIONAL` — Pass):** Verified on MySQL `8.4.13` with `spring.jpa.hibernate.ddl-auto=validate`.

---

## 8. Test Evidence

All 85 backend tests (including 11 integration tests in `Phase3SecurityIntegrationTests` and 3 unit tests in `TrackingTokenServiceTests`) were executed **after the final remediation edits** on both H2 and a disposable MySQL `8.4.13` container (`college-enquiry-mysql-audit-tmp` on `127.0.0.1:13307`, removed after verification):

- **H2 (`.\mvnw.cmd test`):** `Tests run: 85, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`)
- **MySQL 8.4.13 (`.\mvnw.cmd test "-Dspring.profiles.active=mysqltest"`):** `Tests run: 85, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`)
- **MySQL `flyway_schema_history`:** Versions `1`, `2`, `3`, `4` all recorded with `success = 1`.

| Test Class | Tests | Failures | Errors | Skipped |
|---|---:|---:|---:|---:|
| `CollegeEnquiryAssistantApplicationTests` | 1 | 0 | 0 | 0 |
| `DatabaseConfigValidatorTests` | 10 | 0 | 0 | 0 |
| `EnquiryControllerTests` | 10 | 0 | 0 | 0 |
| `HealthControllerTests` | 2 | 0 | 0 | 0 |
| `ApiResponseSerializationTests` | 2 | 0 | 0 | 0 |
| `GlobalExceptionHandlerTests` | 3 | 0 | 0 | 0 |
| `FlywaySchemaAndCompatibilityTests` | 3 | 0 | 0 | 0 |
| `CollegeMembershipRepositoryTests` | 4 | 0 | 0 | 0 |
| `CollegeRepositoryTests` | 3 | 0 | 0 | 0 |
| `EnquiryRepositoryTests` | 4 | 0 | 0 | 0 |
| `UserRepositoryTests` | 4 | 0 | 0 | 0 |
| `Phase3SecurityIntegrationTests` | 11 | 0 | 0 | 0 |
| `TrackingTokenServiceTests` | 3 | 0 | 0 | 0 |
| `EnquiryPersistenceIntegrationTests` | 3 | 0 | 0 | 0 |
| `TenantPersistenceServiceTests` | 4 | 0 | 0 | 0 |
| `CollegeTenantTests` | 18 | 0 | 0 | 0 |
| **Total** | **85** | **0** | **0** | **0** |

---

## 9. Confirmed Vulnerabilities (During Audit)

| ID | Severity | Finding | Status |
|---|---|---|---|
| `AUD-P3-01` | **MEDIUM** | Custom REST `AuthService.login()` did not rotate pre-existing `HttpSession` IDs (session fixation exposure). | **Remediated & Verified** |
| `AUD-P3-02` | **MEDIUM** | Raw `X-Forwarded-For` parsing in `AuthService.resolveClientIp()` and `EnquiryController.trackEnquiry()` allowed rate-limit bypass. | **Remediated & Verified** |

---

## 10. Remediations Performed

1. **`backend/src/main/java/com/college/enquiry/service/AuthService.java`**:
   - Added `if (httpRequest.getSession(false) != null) { httpRequest.changeSessionId(); }` before `securityContextRepository.saveContext(context, httpRequest, httpResponse)` in `login()`.
   - Updated `resolveClientIp()` to use `request.getRemoteAddr()`.
2. **`backend/src/main/java/com/college/enquiry/controller/EnquiryController.java`**:
   - Updated `trackEnquiry()` to use `httpRequest.getRemoteAddr()`.
3. **`backend/src/test/java/com/college/enquiry/security/Phase3SecurityIntegrationTests.java`**:
   - Added `shouldRotateSessionIdOnLoginToPreventSessionFixation`, `shouldRateLimitTrackingAndRejectExpiredOrRevokedTokens`, and `shouldIsolateConcurrentTenantRequestsWithoutCrossTalk`.

---

## 11. Remaining Risks

| ID | Severity | Risk | Recommendation |
|---|---|---|---|
| `RISK-P3-01` | **LOW** | Disabling a user (`users.enabled = false`) does not immediately revoke existing serialized `SPRING_SESSION` rows until `30m` idle timeout or logout. | Add a session-revocation check or `FindByIndexNameSessionRepository` cleanup on user disablement in Phase 6A. |
| `RISK-P3-02` | **LOW** | `RateLimitService` uses an unbounded in-memory `ConcurrentHashMap` (single-node only). | Add periodic expired-entry eviction and/or Redis-backed rate limiting before multi-instance production deployment (Phase 6A/6B). |
| `RISK-P3-03` | **LOW** | `CollegeAdminController.updateMember()` blocks `COLLEGE_ADMIN` role assignment, but does not block status changes targeting another `COLLEGE_ADMIN` in the same college. | Restrict status mutations on `COLLEGE_ADMIN` targets to `PLATFORM_ADMIN` if desired. |
| `RISK-P3-04` | **INFORMATIONAL** | `POST /api/v1/enquiries` generates and hashes a 256-bit tracking token, while `EnquiryResponse` does not yet expose `trackingToken` (`SECURE_TRACKING_BACKEND_READY = false` on frontend). | Deliver `trackingToken` in the submission confirmation/email flow when enabling `SECURE_TRACKING_BACKEND_READY = true`. |

---

## 12. Git Integrity Findings

- `git diff --check` exited with code `0` (no whitespace errors).
- `V1`, `V2`, and `V3` migrations are unmodified; `V4` is forward-only.
- `frontend/src/services/api/enquiriesApi.ts` retains `SECURE_TRACKING_BACKEND_READY = false`.
- No files were staged, committed, pushed, reset, stashed, or discarded.
- Existing `college-enquiry-mysql` container on `:3306` remained untouched and healthy throughout verification.
