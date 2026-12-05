# Backend Phase 3 — Implementation Report

**Project:** AI College Enquiry Assistant  
**Milestone:** Backend Phase 3 — Authentication, Authorization & Multi-Tenancy  
**Date:** 2026-12-04  
**Status:** COMPLETE  

---

## 1. Executive Summary

Backend Phase 3 has been implemented and verified across both H2 (MySQL compatibility mode) and real MySQL 8.4.13 (`mysqltest` profile). All 82 backend tests pass with 0 failures, 0 errors, and 0 skipped tests. Approved Phase 2 migrations (`V1`–`V3`) and frontend source files (`SECURE_TRACKING_BACKEND_READY = false` in `frontend/src/services/api/enquiriesApi.ts`) remain untouched.

---

## 2. Database & Migration Changes (`V4`)

Created forward-only Flyway migration:
- `backend/src/main/resources/db/migration/V4__phase3_auth_sessions_and_enquiry_tracking.sql`

Changes applied by `V4`:
1. **`users.email_verified`**: `BOOLEAN NOT NULL DEFAULT FALSE`.
2. **`verification_tokens` table**: Stores hashed single-use email verification and password reset tokens (`id`, `token_hash` unique, `token_type`, `user_fk_id`, `expires_at`, `used_at`, `created_at`).
3. **`enquiries` Phase 3 columns**:
   - `user_fk_id` (`BIGINT NULL`, FK to `users.id`)
   - `tracking_token_hash` (`VARCHAR(64) NULL`, unique index `uk_enquiries_tracking_token_hash`)
   - `tracking_token_expires_at` (`TIMESTAMP(6) NULL`)
   - `tracking_token_revoked_at` (`TIMESTAMP(6) NULL`)
4. **Deterministic `college_fk_id` backfill**: Backfills `enquiries.college_fk_id` where `enquiries.college_id` matches an existing `colleges.college_id`, leaving legacy/unmapped rows `NULL`.
5. **Spring Session JDBC schema**: Creates `SPRING_SESSION` and `SPRING_SESSION_ATTRIBUTES` tables compatible with MySQL 8.4 and H2 (`MODE=MySQL`).

---

## 3. Security, Session & Configuration Changes

- **`backend/pom.xml`**: Added `spring-boot-starter-security`, `spring-session-jdbc`, and `spring-security-test` (`test` scope).
- **YAML configuration**:
  - `backend/src/main/resources/application.yaml`: Configured `spring.session.store-type: jdbc`, `spring.session.jdbc.initialize-schema: never`, `HttpOnly` + `SameSite=Lax` + `secure: true` session cookie defaults, `app.auth.*`, and `app.security.allowed-origins`.
  - `backend/src/main/resources/application-local.yaml`, `backend/src/test/resources/application.yaml`, `backend/src/test/resources/application-mysqltest.yaml`: Configured `server.servlet.session.cookie.secure: false` for local HTTP / test environments.
- **Security infrastructure (`com.college.enquiry.security`)**:
  - `SecurityConfig`: Stateful `JSESSIONID` session management, CSRF protection (`CookieCsrfTokenRepository`), CORS allowlist, `BCryptPasswordEncoder` (strength 12), public/authenticated route authorization, and JSON `401`/`403` handlers.
  - `UserPrincipal` & `CustomUserDetailsService`: Loads `User` and active `CollegeMembership` authorities (`ROLE_PLATFORM_ADMIN`, `ROLE_STUDENT`, `ROLE_COLLEGE_STAFF`, `ROLE_COLLEGE_ADMIN`).
  - `RateLimitService`: Fixed-window rate limiting on login, forgot-password, registration, and enquiry tracking endpoints.
  - `TrackingTokenService`: Generates 256-bit CSPRNG opaque tracking tokens (43-character unpadded Base64url) and stores SHA-256 hex digests.
- **Tenant enforcement (`com.college.enquiry.tenant.TenantAccessService`)**:
  - Resolves colleges by slug, enforces `ACTIVE` college status, and verifies active institutional membership (`COLLEGE_STAFF` or `COLLEGE_ADMIN`) or `PLATFORM_ADMIN` override.

---

## 4. Entities, Repositories, Services & Controllers

- **Entities & Enums**:
  - Updated `MembershipRole` (`COLLEGE_STAFF`, `COLLEGE_ADMIN`).
  - Updated `User` (`emailVerified` field).
  - Updated `EnquiryEntity` (`user`, `trackingTokenHash`, `trackingTokenExpiresAt`, `trackingTokenRevokedAt`).
  - Added `VerificationToken` and `VerificationTokenType`.
- **Repositories**:
  - Added `VerificationTokenRepository`.
  - Updated `EnquiryRepository` with `findByUser_IdOrderByReceivedAtDesc` and `findByEnquiryIdAndUser_Id`.
- **Services**:
  - `AuthService`: Registration, session-based login (with session fixation protection), logout, current user lookup, email verification, and password reset.
  - `EnquiryService`: Associates authenticated student `user_fk_id` and active `college_fk_id` on submission, issues 256-bit tracking tokens, validates `POST /api/v1/enquiries/track` tokens with SHA-256 + rate limiting, and enforces ownership/tenant access on `GET /api/v1/enquiries/{id}`.
- **Controllers**:
  - `AuthController` (`/api/v1/auth/*`)
  - `EnquiryController` (`/api/v1/enquiries`, `/api/v1/enquiries/track`, `/api/v1/enquiries/{id}`)
  - `StudentEnquiryController` (`/api/v1/student/enquiries/*`)
  - `CollegeAdminController` (`/api/v1/admin/colleges/{collegeSlug}/*`)
  - `PlatformAdminController` (`/api/v1/platform/colleges/*`)
- **Exception Handling**:
  - `GlobalExceptionHandler`: Handles `TooManyRequestsException` (`429`), `AccessDeniedException` (`403`), and `AuthenticationException` (`401`, returning `"Invalid email or password"`).

---

## 5. Preserved Constraints

- `V1__create_enquiries_table.sql`, `V2__create_users_colleges_and_memberships.sql`, `V3__increase_timestamp_precision.sql` were NOT modified.
- `frontend/src/services/api/enquiriesApi.ts` retains `SECURE_TRACKING_BACKEND_READY = false`.
- No Git staging, commits, resets, stashes, or discards were performed.
