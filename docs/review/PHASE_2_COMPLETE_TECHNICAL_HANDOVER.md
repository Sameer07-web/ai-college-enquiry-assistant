# Phase 2 — Complete Technical Review, Audit & Handover
## AI College Enquiry Assistant

**Document Type:** Definitive Phase 2 Technical Handover  
**Date:** 2026-12-04  
**Scope:** Backend Phase 2 Database Persistence (`V1`–`V3`), Remediation History, Real MySQL 8.4.13 Verification & Phase 3 Handover  
**Current Phase 2 Status:** **APPROVED — Phase 2 database persistence is independently verified.** ([PHASE_2_FINAL_APPROVAL_REPORT.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/review/PHASE_2_FINAL_APPROVAL_REPORT.md))  

---

## 1. Executive Summary

Phase 2 replaced the Phase 1 in-memory `ConcurrentHashMap` storage with durable relational persistence using **Java 21**, **Spring Boot 4.1.1**, **Spring Data JPA / Hibernate**, **Flyway**, and **MySQL 8**. Following an initial **NOT APPROVED** audit (`2026-11-30`), all code/configuration/test defects were remediated, independently re-audited, and verified against a real disposable **MySQL 8.4.13** container (`70/70` Surefire tests passing, `0` failures, `0` errors, `0` skipped). Phase 2 database persistence is formally **APPROVED**, while authentication, authorization, secure multi-tenancy, and public enquiry tracking privacy remain explicitly scoped to **Phase 3**.

---

## 2. Phase 2 Objectives

- Replace in-memory enquiry storage with durable MySQL 8 relational persistence.
- Manage schema DDL exclusively via Flyway (`hibernate.ddl-auto: validate`, `open-in-view: false`).
- Enforce fail-fast database configuration validation without insecure default credentials in production/default profiles.
- Establish tenant-scoped repository queries (`collegeId`), input/length validation, and sanitized database exception handling.
- Introduce foundational tenant/identity tables (`users`, `colleges`, `college_memberships`) and microsecond timestamp precision (`TIMESTAMP(6)`) to support Phase 3 without schema redesign.

---

## 3. Original Architecture (Phase 1 Baseline → Phase 2)

- **Phase 1 Baseline:** Spring Boot 4.1.1 REST API (`HealthController`, `EnquiryController`, `ApiResponse<T>`, `GlobalExceptionHandler`, `CollegeTenant`), backed by volatile in-memory storage.
- **Phase 2 Layered Monolith:** Classic `controller → service → repository → entity` layering under `com.college.enquiry`, with Flyway migrations (`db/migration/`) and `DatabaseConfigValidator` registered via `META-INF/spring.factories`.

---

## 4. Implemented Database Architecture

Four relational tables exist in MySQL 8 (`V1`–`V3`):
- `enquiries`: Prospective student enquiry submissions (`college_id` slug + nullable `college_fk_id` FK to `colleges(id)`).
- `users`: Global user identities (`user_id` UUID, `email_normalized`, `password_hash`, `platform_role`, `enabled`).
- `colleges`: College tenant registry (`id` immutable `BIGINT` PK, `college_id` `VARCHAR(50)` slug, `name`, `status`).
- `college_memberships`: Institutional user-to-college join table (`user_id` → `users(id)`, `college_id` → `colleges(id)`, `role`, `status`).

*(Note: `enquiries.college_fk_id` is intentionally `NULL`able in `V2` for backward compatibility with pre-`V2` enquiries and current `EnquiryService.submitEnquiry()` behavior.)*

---

## 5. Entity Design

| Entity Class | Table | Primary Key | Unique Constraints | Foreign Keys / Relationships | Timestamp Handling |
|---|---|---|---|---|---|
| `EnquiryEntity` (`entity/EnquiryEntity.java`) | `enquiries` | `id` (`BIGINT` Identity) | `uk_enquiries_enquiry_id` (`enquiry_id` `VARCHAR(36)`) | `@ManyToOne(LAZY)` `college` → `college_fk_id` (`fk_enquiries_college` → `colleges(id)`, nullable) | `receivedAt` (`TIMESTAMP(6)` NOT NULL), `@CreationTimestamp createdAt`, `@UpdateTimestamp updatedAt` (nullable) |
| `College` (`entity/College.java`) | `colleges` | `id` (`BIGINT` Identity) | `uk_colleges_college_id` (`college_id` `VARCHAR(50)`) | Referenced by `college_memberships` and `enquiries`; `status` (`CollegeStatus`: `ACTIVE`, `INACTIVE`) | `@CreationTimestamp createdAt`, `@UpdateTimestamp updatedAt` (`TIMESTAMP(6)` NOT NULL) |
| `User` (`entity/User.java`) | `users` | `id` (`BIGINT` Identity) | `uk_users_user_id` (`user_id`), `uk_users_email_normalized` (`email_normalized`) | `platformRole` (`PlatformRole`: `USER`, `PLATFORM_ADMIN`); `passwordHash` nullable until Phase 3 | `@CreationTimestamp createdAt`, `@UpdateTimestamp updatedAt` (`TIMESTAMP(6)` NOT NULL) |
| `CollegeMembership` (`entity/CollegeMembership.java`) | `college_memberships` | `id` (`BIGINT` Identity) | `uk_college_memberships_user_college` (`user_id, college_id`) | `@ManyToOne(LAZY)` `user` (`fk_college_memberships_user` → `users(id)`), `college` (`fk_college_memberships_college` → `colleges(id)`); `role` (`MembershipRole`: `STUDENT`, `COLLEGE_ADMIN`); `status` (`MembershipStatus`: `ACTIVE`, `SUSPENDED`, `REVOKED`) | `@CreationTimestamp createdAt`, `@UpdateTimestamp updatedAt` (`TIMESTAMP(6)` NOT NULL) |

---

## 6. Repository Design

| Repository | Custom / Scoped Methods | Unscoped / Inherited Risk |
|---|---|---|
| `EnquiryRepository` | `findByCollegeId(String)`, `findByEnquiryIdAndCollegeId(String, String)`, `existsByEnquiryIdAndCollegeId(String, String)`, `countByCollegeId(String)` | Extends `JpaRepository<EnquiryEntity, Long>`, leaving inherited `findById(Long)`, `findAll()`, `deleteAllInBatch()` exposed on interface (unused by `EnquiryService`). |
| `CollegeRepository` | `findByCollegeId(String)`, `existsByCollegeId(String)`, `findByStatusOrderByNameAsc(CollegeStatus)`, `findActiveColleges()` | Global tenant registry; requires `PLATFORM_ADMIN` / public-active filtering in Phase 3 controllers. |
| `UserRepository` | `findByEmailNormalized(String)`, `existsByEmailNormalized(String)`, `findByUserId(String)` | Global identity lookup; must be restricted to auth/admin services in Phase 3. |
| `CollegeMembershipRepository` | `findByUserIdAndCollegeId(Long, Long)`, `findByUserUuidAndCollegeSlug(String, String)` (`JOIN FETCH`), `findByUserId(Long)`, `findByUserIdAndStatus(...)`, `findByCollegeIdAndStatus(...)`, `existsByUserIdAndCollegeIdAndStatus(...)`, `existsByUserUuidAndCollegeSlugAndStatus(...)` | Enforces active membership checks without N+1 queries via `JOIN FETCH`. |

**Critical Distinction:** Database-level `collegeId` filtering in `EnquiryRepository` prevents accidental cross-tenant SQL mixing, **not** malicious access. Without authentication and `CollegeMembership` verification, a caller can supply any `collegeId`.

---

## 7. Service-Layer Persistence Behavior

- **`EnquiryService` (`service/EnquiryService.java`):**
  - `submitEnquiry(EnquiryRequest)` (`@Transactional`): Normalizes `collegeId` via `CollegeTenant.requireValid()`, generates UUID, sets `status = "RECEIVED"` and `Instant.now()`, saves `EnquiryEntity`. **Important Observation:** `submitEnquiry()` currently does **not** look up `College` or set `entity.setCollege(...)` (`college_fk_id` remains `NULL`).
  - `getEnquiryById(String, String)` (`@Transactional(readOnly = true)`): Normalizes `collegeId` via `CollegeTenant.requireValid()`, queries `findByEnquiryIdAndCollegeId`, throws `ResourceNotFoundException` (`404`) for both missing and cross-college IDs.
  - `getEnquiriesByCollege(String)` (`@Transactional(readOnly = true)`): Returns unbounded `List<EnquiryResponse>` scoped by `collegeId` (currently unused by any controller).
- **`CollegeService`, `UserService`, `CollegeMembershipService`:**
  - Transactional CRUD with `CollegeTenant.requireValid()` slug normalization, `UserService.normalizeEmail()`, and `DuplicateResourceException` (`409`) on duplicate slugs/emails/memberships. No controllers or password hashing exist yet.

---

## 8. Controller and DTO Integration

- **`EnquiryController` (`/api/v1/enquiries`):**
  - `POST /api/v1/enquiries`: `@Valid @RequestBody EnquiryRequest` (`collegeId` regex `^[a-z0-9-]+$` size `2..50`, `studentName` `2..100`, `studentEmail` `@Email` + `@Size(max=255)`, `category` regex enum, `question` `10..1000`) → `201 Created` `ApiResponse<EnquiryResponse>`.
  - `GET /api/v1/enquiries/{id}`: `@RequestHeader(value = "X-College-Id", required = false)` → `200 OK` `ApiResponse<EnquiryResponse>`, `400` on missing/invalid header, `404` on missing/cross-college ID. **Remains unauthenticated and exposes PII.**
- **`HealthController` (`/api/v1/health`):** Returns raw `HealthResponse` (not wrapped in `ApiResponse<T>`).
- **`GlobalExceptionHandler`:** Sanitizes `MethodArgumentNotValidException` (`400` `ValidationErrorDetail[]`), `HttpMessageNotReadableException` (`400`), `InvalidTenantException` (`400`), `MissingRequestHeaderException` (`400`), `DataIntegrityViolationException` (`409`, zero SQL/constraint leakage), `DuplicateResourceException` (`409`), `ResourceNotFoundException` (`404`), and generic `Exception` (`500`).

---

## 9. Database Configuration

| Profile | Datasource Behavior | `DatabaseConfigValidator` Behavior |
|---|---|---|
| **Default (Prod)** (`application.yaml`) | Binds `${DB_URL:jdbc:mysql://${DB_HOST}:${DB_PORT:3306}/${DB_NAME}?serverTimezone=UTC}`, `${DB_USERNAME}`, `${DB_PASSWORD}` — **zero hardcoded credential defaults**; `ddl-auto: validate`, `open-in-view: false`, `flyway.baseline-on-migrate: false`. | **Enforced:** Fails fast on startup (`IllegalStateException`) listing missing `DB_HOST`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`. |
| **`local`** (`application-local.yaml`) | Provides local MySQL defaults (`localhost:3306/college_enquiry`, `college_app`, `change_me_local_only`, `useSSL=false&allowPublicKeyRetrieval=true`). | Bypassed for `local` profile. |
| **`test`** (`src/test/resources/application.yaml`) | H2 in-memory (`MODE=MySQL;DATABASE_TO_LOWER=TRUE`), `ddl-auto: validate`. | Bypassed for `test` profile and `jdbc:h2:` URLs. |
| **`mysqltest`** (`src/test/resources/application-mysqltest.yaml`) | Real MySQL 8.4 JDBC URL (`${DB_HOST}:${DB_PORT:3306}/${DB_NAME}`), `ddl-auto: validate`, `flyway.enabled: true`. | **Enforced:** Requires `MYSQL_TEST_ALLOW_DESTRUCTIVE=true` and schema name matching `^[A-Za-z0-9][A-Za-z0-9_$-]*_tests?$`. |

---

## 10. Flyway Migration History (Repository Discrepancy Noted)

> **Documentation Discrepancy Found:** Some narrative notes described `V2` as college-only and `V3` as user/membership changes. **Actual repository inspection proves `V2` creates `users`, `colleges`, and `college_memberships` together, while `V3` increases timestamp precision to `TIMESTAMP(6)`.**

| Version | Script Filename | Status |
|---|---|---|
| `V1` | `V1__create_enquiries_table.sql` | Existing (H2 & MySQL 8.4.13 verified) |
| `V2` | `V2__create_users_colleges_and_memberships.sql` | Existing (Untracked in Git; H2 & MySQL 8.4.13 verified) |
| `V3` | `V3__increase_timestamp_precision.sql` | Existing (Untracked in Git; H2 & MySQL 8.4.13 verified) |
| `V4` | *(Not created)* | Planned for Phase 1/3 auth & `enquiries.college_fk_id NOT NULL` |

---

## 11. `V1`–`V3` Migration Details

1. **`V1__create_enquiries_table.sql`:** Creates `enquiries` (`id`, `enquiry_id`, `college_id`, `student_name`, `student_email`, `category`, `question`, `status` default `'RECEIVED'`, `received_at`, `created_at`, `updated_at`), `uk_enquiries_enquiry_id`, and 3 indexes (`idx_enquiries_college_id`, `idx_enquiries_college_received`, `idx_enquiries_email`). Backward-compatible initial schema.
2. **`V2__create_users_colleges_and_memberships.sql`:** Creates `users` (`uk_users_user_id`, `uk_users_email_normalized`, `idx_users_platform_role`), `colleges` (`uk_colleges_college_id`, `idx_colleges_status`), `college_memberships` (`uk_college_memberships_user_college`, `fk_college_memberships_user` + `fk_college_memberships_college` with `ON DELETE RESTRICT`, 3 indexes), and `ALTER TABLE enquiries ADD COLUMN college_fk_id BIGINT NULL` + `fk_enquiries_college` + `idx_enquiries_college_fk_id`. Preserves all pre-existing `enquiries` rows with `college_fk_id = NULL`.
3. **`V3__increase_timestamp_precision.sql`:** Alters `enquiries` (`received_at`, `created_at`, `updated_at`), `users` (`created_at`, `updated_at`), `colleges` (`created_at`, `updated_at`), and `college_memberships` (`created_at`, `updated_at`) to `TIMESTAMP(6)` (9 columns total). Non-destructive precision upgrade.

---

## 12. `V4` Migration Readiness

- **Current State:** `EnquiryService.submitEnquiry()` still leaves `enquiries.college_fk_id` as `NULL`, and `POST /api/v1/enquiries` accepts slugs not yet in `colleges`.
- **Readiness Verdict:** `V4` **cannot** blindly apply `MODIFY COLUMN college_fk_id BIGINT NOT NULL` without:
  1. Updating `EnquiryService.submitEnquiry()` to resolve `College` (`ACTIVE`) and populate `college_fk_id` **before** or alongside `V4`.
  2. Running preflight SQL for `NULL` `college_fk_id` and orphaned `college_id` slugs, deterministically backfilling exact `colleges.college_id` matches, exporting/quarantining unresolved rows (never silently deleting or assigning arbitrary tenants), and aborting (`SIGNAL SQLSTATE '45000'` or Java preflight) if any unresolved rows remain.

---

## 13. Original Audit Findings (`PHASE_2_AUDIT_REPORT.md` — 2026-11-30)

Original audit issued **NOT APPROVED** with 7 `FAIL` and 5 `NOT VERIFIED` findings:
- `C11` (HIGH): Unsafe default DB credentials in `application.yaml`.
- `E3` (CRITICAL): Unscoped `findByEnquiryId` / `existsByEnquiryId` in `EnquiryRepository`.
- `F6` (CRITICAL): Cross-college enquiry lookup on `GET /api/v1/enquiries/{id}`.
- `F4` (HIGH): Missing `@Size(max=255)` on `studentEmail` and unhandled `DataIntegrityViolationException`.
- `F5` (MEDIUM): Inconsistent `collegeId` normalization/validation.
- `H3` (MEDIUM): Shared H2 test pollution and weakened assertions.
- `I2` (MEDIUM): Inaccurate documentation claims.
- `G1`–`G5` (CRITICAL): Real MySQL 8 runtime verification not executed.

---

## 14. Remediation History (`PHASE_2_REMEDIATION_REPORT.md`)

All 7 code/config/test/doc `FAIL` findings were remediated (`27` → `45` H2 tests):
- Isolated local defaults in `application-local.yaml` and added `DatabaseConfigValidator` (`C11`).
- Removed unscoped `EnquiryRepository` methods (`E3`) and wired `X-College-Id` + `findByEnquiryIdAndCollegeId` (`F6`).
- Added `@Size(max=255)` and sanitized `DataIntegrityViolationException` (`409`), `InvalidTenantException` (`400`), `MissingRequestHeaderException` (`400`) (`F4`).
- Centralized `CollegeTenant.requireValid()` (`F5`), added `@BeforeEach` cleanup + `EntityManager.clear()` + exact assertions (`H3`), and corrected docs (`I2`).

---

## 15. Independent Re-Audit Findings (`PHASE_2_REAUDIT_REPORT.md`)

Independently verified all 7 remediations (`PASS`, `45/45` H2 tests, `0` compiler deprecation warnings, `DatabaseConfigValidator` fail-fast verified on `java -jar`), issuing **APPROVED FOR MYSQL VERIFICATION** while keeping `G1`–`G5` (`NOT VERIFIED`) as the sole blocker.

---

## 16. Real MySQL 8.4 Verification (`MYSQL_8_VERIFICATION_REPORT.md` — 2026-12-02)

Executed against a disposable `mysql:8.4` (`8.4.13`) Docker container (`college-enquiry-mysql-verify-tmp` on `127.0.0.1:13306`, schema `college_enquiry_test`) via `.\mvnw.cmd test "-Dspring.profiles.active=mysqltest"`. Disposable container was subsequently removed (`docker rm -f`), leaving the existing `college-enquiry-mysql` container on `:3306` healthy and untouched.

---

## 17. Surefire Test Evidence (`70/70` Passed)

Verified directly in `backend/target/surefire-reports/*.xml` (`spring.profiles.active=mysqltest`, `java.version=21.0.11`, timestamps `2026-12-02 14:07:46`–`14:07:52`):

| Test Class | Tests | Failures | Errors | Skipped |
|---|---:|---:|---:|---:|
| `CollegeEnquiryAssistantApplicationTests` | 1 | 0 | 0 | 0 |
| `DatabaseConfigValidatorTests` | 10 | 0 | 0 | 0 |
| `EnquiryControllerTests` | 9 | 0 | 0 | 0 |
| `HealthControllerTests` | 2 | 0 | 0 | 0 |
| `ApiResponseSerializationTests` | 2 | 0 | 0 | 0 |
| `GlobalExceptionHandlerTests` | 3 | 0 | 0 | 0 |
| `FlywaySchemaAndCompatibilityTests` | 3 | 0 | 0 | 0 |
| `CollegeMembershipRepositoryTests` | 4 | 0 | 0 | 0 |
| `CollegeRepositoryTests` | 3 | 0 | 0 | 0 |
| `UserRepositoryTests` | 4 | 0 | 0 | 0 |
| `EnquiryRepositoryTests` | 4 | 0 | 0 | 0 |
| `EnquiryPersistenceIntegrationTests` | 3 | 0 | 0 | 0 |
| `TenantPersistenceServiceTests` | 4 | 0 | 0 | 0 |
| `CollegeTenantTests` | 18 | 0 | 0 | 0 |
| **Total** | **70** | **0** | **0** | **0** |

---

## 18. Database Schema Verification (MySQL 8.4.13)

- `flyway_schema_history`: Versions `1`, `2`, `3` all `success = 1`.
- Constraints: All PKs, 5 unique constraints (`uk_enquiries_enquiry_id`, `uk_users_user_id`, `uk_users_email_normalized`, `uk_colleges_college_id`, `uk_college_memberships_user_college`), and 3 foreign keys (`fk_college_memberships_user`, `fk_college_memberships_college`, `fk_enquiries_college`) verified.
- Indexes: All 10 non-PK/non-UK indexes verified across all 4 tables.
- Timestamp Precision: All 9 timestamp columns verified at `timestamp(6)` (`DATETIME_PRECISION = 6`).
- Hibernate `ddl-auto: validate`: Passed against `MySQLDialect`.

---

## 19. Transaction & Persistence Verification

- `@Transactional` rollback verified in `CollegeMembershipRepositoryTests`, `CollegeRepositoryTests`, `UserRepositoryTests`, `EnquiryRepositoryTests`.
- Service-layer CRUD, duplicate detection (`409` / `DuplicateResourceException`), cross-college `404` non-disclosure, and historical unmapped enquiry compatibility (`college_fk_id IS NULL`) verified on MySQL 8.4.13.

---

## 20. Security Boundaries (Explicitly Carried Forward to Phase 3)

1. **Client-Controlled Tenant Context:** `collegeId` and `X-College-Id` are unverified client inputs, not authorization.
2. **Unauthenticated `GET /api/v1/enquiries/{id}`:** Exposes student PII (`studentName`, `studentEmail`, `question`) without auth or tracking token.
3. **Public Enquiry Tracking (`POST /api/v1/enquiries/track`):** Not yet implemented on backend; frontend keeps `SECURE_TRACKING_BACKEND_READY = false`.
4. **Multi-Tenancy:** Database filtering is implemented; server-side principal + `CollegeMembership` authorization is not.

---

## 21. Frontend Integration Dependencies

- **F1, F2, F3.1, F3.2:** Approved (`POST /api/v1/enquiries` and `/api/v1/health` integrated via `ApiResponse<T>`).
- **F3.3 (Enquiry Tracking):** Privacy-remediated (`SECURE_TRACKING_BACKEND_READY = false`, disconnected from `GET /api/v1/enquiries/{id}`, prepared for `POST /api/v1/enquiries/track` with 43-char Base64url 256-bit opaque token + `SecureEnquiryTrackingResponse`), `50/50` Vitest tests passing, pending final approval.

---

## 22. Git & Repository Integrity

- `git diff --check`: Exit `0`.
- `git diff --stat`: `8 files changed, 396 insertions(+), 55 deletions(-)` (tracked modifications: `DatabaseConfigValidator.java`, `EnquiryEntity.java`, `GlobalExceptionHandler.java`, `CollegeTenant.java`, `DatabaseConfigValidatorTests.java`, `CollegeTenantTests.java`, `D deployment/docker-compose.yml`, `frontend/README.md`).
- **Untracked Phase 2/3.1 Persistence Files:** `V2`, `V3`, `College.java`, `CollegeMembership.java`, `CollegeStatus.java`, `MembershipRole.java`, `MembershipStatus.java`, `PlatformRole.java`, `User.java`, `DuplicateResourceException.java`, `CollegeMembershipRepository.java`, `CollegeRepository.java`, `UserRepository.java`, `CollegeMembershipService.java`, `CollegeService.java`, `UserService.java`, `FlywaySchemaAndCompatibilityTests.java`, `CollegeMembershipRepositoryTests.java`, `CollegeRepositoryTests.java`, `UserRepositoryTests.java`, `TenantPersistenceServiceTests.java`, `application-mysqltest.yaml`.
- **Other Untracked Milestones:** `frontend/` (F1–F3.3), `docs/product/`, `docs/architecture/`, `docs/planning/`, `docs/review/`, `docs/audits/`, `docs/deployment/docker-compose.yml`, and review ZIPs.
- **Infrastructure Gaps:** `deployment/docker-compose.yml` was deleted and moved untracked to `docs/deployment/docker-compose.yml` (breaking root `compose.yaml`); `.github/workflows/` has no CI workflows yet.

---

## 23. Known Technical Debt

1. `EnquiryService.submitEnquiry()` does not yet resolve `College` or set `college_fk_id`.
2. `EnquiryService.getEnquiriesByCollege()` returns an unbounded `List` with no controller/pagination.
3. `HealthController` returns raw `HealthResponse` instead of `ApiResponse<T>`.
4. `AppProperties.apiPrefix` and `description` are unused/stale (`"Phase 2 Persistence"`).
5. `EnquiryRepository` exposes inherited unscoped `JpaRepository` methods (`findById(Long)`, `findAll()`).
6. `deployment/docker-compose.yml` path mismatch and missing CI workflows.
7. Phase 2 `V2`/`V3` and entity/service/test files remain uncommitted/untracked in Git.

---

## 24. Phase 2 Approval Scope

- **Approved:** Relational persistence foundation (`V1`–`V3`), MySQL 8.4.13 compatibility, Hibernate `ddl-auto: validate`, `70/70` MySQL-backed Surefire tests, CRUD & transaction rollback behavior, fail-fast DB config validation.
- **NOT Approved / Out of Scope:** Authentication, authorization, secure multi-tenancy, `POST /api/v1/enquiries/track`, `GET /api/v1/enquiries/{id}` security, `V4` execution, CI/CD, and production deployment.

---

## 25. Phase 3 Handover Requirements (Authentication, Authorization & Multi-Tenancy)

Phase 3 must build on the approved Phase 2 persistence entities (`User`, `College`, `CollegeMembership`, `EnquiryEntity`) without redesigning `V1`–`V3`, and implement:
1. **Spring Security (`spring-boot-starter-security` + `spring-session-jdbc`):** `HttpOnly`/`Secure`/`SameSite=Lax` sessions, `BCryptPasswordEncoder` (`users.password_hash`), `CookieCsrfTokenRepository` + `SpaCsrfTokenRequestHandler`, strict CORS, and CSP headers.
2. **Authentication & Account Lifecycle:** Student self-registration (`PlatformRole.USER`, gated by `app.auth.self-registration-enabled`), email verification (`verification_tokens`), password reset, login/logout/`/api/v1/auth/me`, and bootstrap provisioning for initial `COLLEGE_ADMIN` / `PLATFORM_ADMIN` accounts.
3. **Server-Derived Tenant Isolation & RBAC:** `TenantContextFilter` + `TenantAccessService` resolving public slugs to immutable `colleges.id` (`college_pk_id`), enforcing `ACTIVE` `CollegeMembership` for `COLLEGE_ADMIN` (and proposed `COLLEGE_STAFF` in Phase 4 `V7`), global `user_fk_id` ownership for students (no per-college `CollegeMembership` required), and `PLATFORM_ADMIN` governance.
4. **Enquiry Security & `V4` Migration:** Populate `enquiries.college_fk_id` + `user_fk_id` (nullable for guests), execute the 6-step `V4` preflight/abort safety gate, restrict/replace `GET /api/v1/enquiries/{id}`, and implement `POST /api/v1/enquiries/track` (43-char Base64url 256-bit CSPRNG token hash, expiry, revocation, rate limiting, privacy-minimized DTO).
