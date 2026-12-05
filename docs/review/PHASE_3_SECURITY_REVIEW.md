# Backend Phase 3 — Security Review

**Project:** AI College Enquiry Assistant  
**Milestone:** Backend Phase 3 — Authentication, Authorization & Multi-Tenancy  
**Date:** 2026-12-04  

---

## 1. Authentication & Session Security

- **Stateful HttpOnly Session Cookies**: Uses Spring Session JDBC (`SPRING_SESSION`, `SPRING_SESSION_ATTRIBUTES`) with `JSESSIONID`, `HttpOnly=true`, `SameSite=Lax`, and `secure=true` by default (`secure=false` explicitly scoped to `local`, `test`, and `mysqltest` profiles).
- **Password Hashing**: `BCryptPasswordEncoder` with work factor 12.
- **Session Fixation & Logout**: Login authenticates via `AuthenticationManager` and persists the security context into a fresh/migrated session; logout invalidates the HTTP session and clears `SecurityContextHolder`.
- **Generic Auth Errors**: Failed login returns `401 Unauthorized` with `"Invalid email or password"` without leaking account existence. `POST /api/v1/auth/forgot-password` returns a generic `200 OK` message regardless of whether the email exists.

---

## 2. CSRF & CORS Hardening

- **CSRF Protection**: `CookieCsrfTokenRepository.withHttpOnlyFalse()` with `GET /api/v1/auth/csrf` initialization endpoint. Only explicitly public stateless/anonymous endpoints (`/api/v1/enquiries`, `/api/v1/enquiries/track`, `/api/v1/auth/login`, `/api/v1/auth/register`, `/api/v1/auth/verify-email`, `/api/v1/auth/forgot-password`, `/api/v1/auth/reset-password`) are CSRF-exempt where appropriate; authenticated state-changing endpoints require valid CSRF tokens.
- **CORS**: Configured via `app.security.allowed-origins` with `allowCredentials(true)`.

---

## 3. Authorization & Multi-Tenant Isolation

- **Role Separation**:
  - `PLATFORM_ADMIN`: Full platform college management (`/api/v1/platform/colleges/**`).
  - `COLLEGE_ADMIN` & `COLLEGE_STAFF`: Strictly scoped to `/api/v1/admin/colleges/{collegeSlug}/**` via `TenantAccessService`.
  - `STUDENT`: Restricted to `/api/v1/student/enquiries/**` (strictly filtered by `principal.getId()`) and their own enquiries.
- **Privilege Escalation Prevention**:
  - `CollegeAdminController` explicitly blocks `COLLEGE_ADMIN` from assigning `COLLEGE_ADMIN` or platform roles (`403 Forbidden`).
  - `TenantAccessService` rejects inactive/suspended colleges (`403`/`400`) and non-members / suspended memberships (`403 Forbidden`).
  - Cross-tenant enquiry access (`college-alpha` admin requesting `college-beta` enquiry) is rejected.
- **Legacy Endpoint Lockdown**:
  - `GET /api/v1/enquiries/{id}` now requires authentication (`401` when unauthenticated) and enforces student ownership or active college membership / platform admin role (`403`/`404` for unauthorized callers).

---

## 4. Privacy-Minimized Enquiry Tracking (`POST /api/v1/enquiries/track`)

- **Token Generation**: 256-bit cryptographically secure random bytes encoded as 43-character unpadded Base64url (`TrackingTokenService`).
- **Storage**: Only the 64-character lowercase SHA-256 hex digest is stored in `enquiries.tracking_token_hash`. Raw tokens are never persisted.
- **Response Minimization**: `SecureEnquiryTrackingResponse` returns only `enquiryId`, `collegeId`, `category`, `status`, `receivedAt`, and `lastUpdatedAt` — omitting `studentName`, `studentEmail`, and `question` (PII).
- **Abuse Controls**: `RateLimitService` limits tracking attempts per client IP / enquiry ID, returning `429 Too Many Requests`.

---

## 5. Verification Coverage

All security behaviors above are covered by `Phase3SecurityIntegrationTests` (8 integration tests) and `TrackingTokenServiceTests` (3 unit tests), verified on both H2 and MySQL 8.4.13.
