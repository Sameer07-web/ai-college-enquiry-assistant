# F3 Backend Readiness Audit & Security Architecture Report
## AI College Enquiry Assistant

**Audit Phase:** F3.0 — Complete Backend Audit & Architecture Design  
**Audit Date:** 2026-12-01  
**Audit Mode:** Strictly Read-Only (No Java, TypeScript, Flyway, Maven, or configuration files modified)  
**Repository:** `d:\GitHubProjects\ai-college-enquiry-assistant`

> **Evidence Classification Legend:**  
> - **[VERIFIED FACT]:** Directly observed in repository files or tool output during this audit.  
> - **[REPORTED]:** Stated in project READMEs/docs/previous audit logs, not directly re-executed here.  
> - **[RECOMMENDATION]:** Architectural or security proposal for F3.  
> - **[ASSUMPTION]:** Explicit design assumption requiring confirmation in F3.0.  
> - **[NOT VERIFIED]:** Capability not exercised or not testable in this read-only audit.

---

## 1. Executive Summary

- **[VERIFIED FACT]** The backend is a Java `21` / Spring Boot `4.1.1` modular monolith (`com.college.enquiry`) implementing Phase 1 (foundation, health endpoints, standardized `ApiResponse<T>`, centralized `GlobalExceptionHandler`) and Phase 2 (Flyway `V1` schema, Spring Data JPA `EnquiryEntity`/`EnquiryRepository`, fail-fast `DatabaseConfigValidator`).
- **[VERIFIED FACT]** Automated Maven execution (`.\mvnw.cmd test`) passes **`45/45` tests (`0` failures, `0` errors, `0` skipped, exit code `0`)** against in-memory **H2 `2.4.240`** (`H2Dialect`, `MODE=MySQL`).
- **[VERIFIED FACT]** **Zero authentication, authorization, or trusted multi-tenancy exists:** `backend/pom.xml` has no `spring-boot-starter-security`, no `User` / `College` / `CollegeMembership` entities or tables exist, no CORS or CSRF configuration exists, and `/api/v1/enquiries` trusts client-supplied `collegeId` / `X-College-Id`.
- **[NOT VERIFIED]** Automated MySQL `8.4` integration tests and Testcontainers MySQL profiles do not exist; live MySQL `8.4.13` verification reported in [README.md#L5](file:///d:/GitHubProjects/ai-college-enquiry-assistant/README.md#L5) was not re-executed against the running `college-enquiry-mysql` container during this read-only audit.
- **[VERIFIED FACT]** Workspace infrastructure outside `backend/` has an unresolved move: `deployment/docker-compose.yml` is deleted (`D`) in Git and relocated untracked to `docs/deployment/docker-compose.yml`, breaking [compose.yaml#L1](file:///d:/GitHubProjects/ai-college-enquiry-assistant/compose.yaml#L1).
- **[RECOMMENDATION]** **F3.0 has not yet been approved.** Lock the F3.0 decisions (HttpOnly cookie session + CSRF vs. JWT, `/api/v1/` canonical prefix, public vs. authenticated `POST /api/v1/enquiries`, self-registration scope) and restore `deployment/` before starting `F3.1`.

---

## 2. Verified Project Baseline

| Layer | Current Status | Evidence |
|---|---|---|
| **Backend Phase 1** | **[REPORTED] Complete / [VERIFIED FACT] Present** | `HealthController`, `ApiResponse`, `GlobalExceptionHandler`, Bean Validation |
| **Backend Phase 2** | **[REPORTED] Approved / [VERIFIED FACT] H2 Verified** | Flyway `V1`, JPA `EnquiryEntity`, `EnquiryRepository`, `45/45` H2 tests passing |
| **MySQL 8.4.13** | **[REPORTED] Previously Verified / [NOT VERIFIED] Automated** | `docker ps` shows `college-enquiry-mysql` (`mysql:8.4`) running on `:3306`; no automated MySQL test suite exists |
| **Qdrant / Spring AI / PDFBox** | **[VERIFIED FACT] Not Implemented** | Absent from `backend/pom.xml`; Qdrant port `6333` closed (`False`) |
| **Frontend F0–F2** | **[REPORTED] Approved** | `frontend/` React 19 + TS + Vite 8 + Tailwind v4 + `26/26` Vitest/MSW tests (per F2 handover) |
| **Backend & Frontend F3** | **[VERIFIED FACT] Not Started** | Zero Spring Security, auth endpoints, or tenant membership tables exist |
| **CI/CD Workflows** | **[VERIFIED FACT] Not Implemented** | `.github/workflows/` contains only `.gitkeep` and `README.md` ([workflows/README.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/.github/workflows/README.md)) |

---

## 3. Backend Architecture

- **[VERIFIED FACT] Build System ([backend/pom.xml](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/pom.xml)):**
  - Parent: `org.springframework.boot:spring-boot-starter-parent:4.1.1` ([pom.xml#L5-L9](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/pom.xml#L5-L9)).
  - Java: `21` ([pom.xml#L30](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/pom.xml#L30)); host JDK `21.0.13.1` LTS (Maven executed on `21.0.11`).
  - Maven Wrapper: `3.3.4` downloading Apache Maven `3.10.0` ([maven-wrapper.properties#L1-L3](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/.mvn/wrapper/maven-wrapper.properties#L1-L3)), scripts [mvnw](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/mvnw) (LF) and [mvnw.cmd](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/mvnw.cmd) (CRLF) enforced via [.gitattributes](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/.gitattributes).
  - Dependencies ([pom.xml#L32-L89](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/pom.xml#L32-L89)): `spring-boot-starter-actuator`, `spring-boot-starter-validation`, `spring-boot-starter-webmvc`, `spring-boot-starter-data-jpa`, `spring-boot-starter-flyway`, `org.flywaydb:flyway-mysql`, `com.mysql:mysql-connector-j` (`runtime`), plus test starters (`h2`, `actuator-test`, `data-jpa-test`, `validation-test`, `webmvc-test`).
- **[VERIFIED FACT] Architectural Style:** Classic layered Spring Boot monolith (`controller` → `service` → `repository` → `entity`), `open-in-view: false` ([application.yaml#L16](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/resources/application.yaml#L16)), Flyway-managed DDL + Hibernate `ddl-auto: validate` ([application.yaml#L14-L20](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/resources/application.yaml#L14-L20)).
- **[VERIFIED FACT] Inconsistencies, Coupling & Dead/Unused Code:**
  1. **Unused `AppProperties.apiPrefix`:** [AppProperties.java#L17](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/config/AppProperties.java#L17) binds `app.api-prefix: "/api/v1"` ([application.yaml#L26](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/resources/application.yaml#L26)), yet controllers hardcode `@RequestMapping("/api/v1/...")` and [CollegeEnquiryAssistantApplication.java#L31](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/CollegeEnquiryAssistantApplication.java#L31) hardcodes `/api/v1/health`.
  2. **Stale Default Description:** [AppProperties.java#L16](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/config/AppProperties.java#L16) defaults `description` to `"Phase 1 Foundation"`, overridden to `"Phase 2 Persistence"` in [application.yaml#L25](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/resources/application.yaml#L25), and unused at runtime.
  3. **Unused Service Method:** [EnquiryService.getEnquiriesByCollege](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/service/EnquiryService.java#L95-L102) has no controller endpoint and returns an unbounded `List<EnquiryResponse>` without sorting or pagination (`idx_enquiries_college_received` is unused).
  4. **Duplicated/Asymmetric Tenant Validation:** [EnquiryRequest.java#L15-L16](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/dto/EnquiryRequest.java#L15-L16) applies `@Pattern("^[a-z0-9-]+$")` and `@Size(2..50)` *before* `submitEnquiry` calls `CollegeTenant.requireValid(...)` (rejecting `" MIT-COE "`), while `GET /api/v1/enquiries/{id}` delegates straight to `CollegeTenant.requireValid(...)` (which trims and lowercases first).
  5. **Mixed Response Envelopes:** `HealthController` returns raw `HealthResponse`; `EnquiryController` and `GlobalExceptionHandler` return `ApiResponse<T>`.
  6. **Scaffolding Artifacts:** `backend/src/.gitkeep` and unused empty `resources/static/` & `resources/templates/` directories exist.

---

## 4. Package Responsibilities

| Package | Files | Responsibility |
|---|---|---|
| `com.college.enquiry` | [CollegeEnquiryAssistantApplication.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/CollegeEnquiryAssistantApplication.java#L11-L34) | Spring Boot entry point (`@SpringBootApplication`) and startup URL logging (`ApplicationReadyEvent`) |
| `com.college.enquiry.config` | [AppProperties.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/config/AppProperties.java), [DatabaseConfigValidator.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/config/DatabaseConfigValidator.java) | App metadata binding (`app.*`) and fail-fast startup validation of `DB_*` env vars via `META-INF/spring.factories` |
| `com.college.enquiry.controller` | [HealthController.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/controller/HealthController.java), [EnquiryController.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/controller/EnquiryController.java) | HTTP routing, `@Valid` DTO validation, `X-College-Id` header extraction, HTTP status mapping |
| `com.college.enquiry.dto` | [ApiResponse.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/dto/ApiResponse.java), [EnquiryRequest.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/dto/EnquiryRequest.java), [EnquiryResponse.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/dto/EnquiryResponse.java), [HealthResponse.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/dto/HealthResponse.java), [ValidationErrorDetail.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/dto/ValidationErrorDetail.java) | API wire contracts, Bean Validation annotations, error payload structure |
| `com.college.enquiry.entity` | [EnquiryEntity.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/entity/EnquiryEntity.java) | JPA ORM entity mapping to `enquiries` table |
| `com.college.enquiry.repository` | [EnquiryRepository.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/repository/EnquiryRepository.java) | Spring Data JPA persistence & `collegeId`-filtered query methods |
| `com.college.enquiry.service` | [EnquiryService.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/service/EnquiryService.java) | Transactional enquiry creation/retrieval, tenant normalization, entity-to-DTO mapping |
| `com.college.enquiry.tenant` | [CollegeTenant.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/tenant/CollegeTenant.java) | `X-College-Id` constant, slug regex `^[a-z0-9-]{2,50}$`, `isValid`, `normalize`, `requireValid` |
| `com.college.enquiry.exception` | [GlobalExceptionHandler.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/exception/GlobalExceptionHandler.java), [InvalidTenantException.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/exception/InvalidTenantException.java), [ResourceNotFoundException.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/exception/ResourceNotFoundException.java) | Centralized `@RestControllerAdvice` sanitization preventing SQL/stacktrace exposure |

---

## 5. Database and Entity Relationships

### 5.1 Current-State Schema & Entity Audit ([VERIFIED FACT])

Only **1 Flyway migration** ([V1__create_enquiries_table.sql](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/resources/db/migration/V1__create_enquiries_table.sql#L1-L18)) and **1 JPA entity** ([EnquiryEntity.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/entity/EnquiryEntity.java#L17-L159)) exist.

| Column (`enquiries`) | SQL Type (`V1`) | JPA Field & Constraints (`EnquiryEntity`) | Notes |
|---|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT PRIMARY KEY` | `Long id` (`@Id @GeneratedValue(IDENTITY)`) | Surrogate PK (`#L21-L23`) |
| `enquiry_id` | `VARCHAR(36) NOT NULL` | `String enquiryId` (`nullable = false, unique = true, length = 36`) | `CONSTRAINT uk_enquiries_enquiry_id UNIQUE (enquiry_id)` (`#L13`) |
| `college_id` | `VARCHAR(50) NOT NULL` | `String collegeId` (`nullable = false, length = 50`) | Plain string; **NO foreign key** |
| `student_name` | `VARCHAR(100) NOT NULL` | `String studentName` (`nullable = false, length = 100`) | Matches DTO `@Size(2..100)` |
| `student_email` | `VARCHAR(255) NOT NULL` | `String studentEmail` (`nullable = false, length = 255`) | Matches DTO `@Email @Size(max=255)` |
| `category` | `VARCHAR(50) NOT NULL` | `String category` (`nullable = false, length = 50`) | Plain `String` (not Java `@Enumerated`) |
| `question` | `VARCHAR(1000) NOT NULL` | `String question` (`nullable = false, length = 1000`) | Matches DTO `@Size(10..1000)` |
| `status` | `VARCHAR(30) NOT NULL DEFAULT 'RECEIVED'` | `String status` (`nullable = false, length = 30`) | Plain `String` |
| `received_at` | `TIMESTAMP NOT NULL` | `Instant receivedAt` (`nullable = false`) | Seconds precision in MySQL `TIMESTAMP`; Y2038 limit |
| `created_at` | `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP` | `@CreationTimestamp Instant createdAt` (`updatable = false`) | Hibernate-populated |
| `updated_at` | `TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP` | `@UpdateTimestamp Instant updatedAt` | No SQL `ON UPDATE CURRENT_TIMESTAMP` |

- **Indexes:** `idx_enquiries_college_id (college_id)`, `idx_enquiries_college_received (college_id, received_at DESC)`, `idx_enquiries_email (student_email)` (`V1#L16-L18`).
- **Relationships / Cascades:** **None** (`0` FKs, `0` JPA associations).
- **Transaction Boundaries:** `EnquiryService.submitEnquiry` (`@Transactional`, `#L44`), `getEnquiryById` and `getEnquiriesByCollege` (`@Transactional(readOnly = true)`, `#L77, #L95`).
- **Naming Convention:** `snake_case` SQL tables/columns, `uk_<table>_<col>` unique constraints, `idx_<table>_<desc>` indexes.

### 5.2 Support for Multi-Tenancy & Auth Entities ([VERIFIED FACT])
1. Colleges: **Not supported** (no `colleges` table/entity).
2. Users: **Not supported** (no `users` table/entity).
3. College memberships: **Not supported** (no `college_memberships` table/entity).
4. College-specific roles: **Not supported**.
5. Enquiry ownership: **Not supported** (no `user_id` FK; `student_email` is unverified text).
6. Tenant-scoped data access: **Database column + repository filter only** (`college_id` column without FK or server-verified ownership).

### 5.3 Current-State ER Diagram ([VERIFIED FACT])
```text
+-----------------------------------+
|             enquiries             |
+-----------------------------------+
| PK  id : BIGINT AUTO_INCREMENT    |
| UK  enquiry_id : VARCHAR(36)      |
| IDX college_id : VARCHAR(50)      |  <-- Plain string slug (NO FK)
|     student_name : VARCHAR(100)   |
| IDX student_email : VARCHAR(255)  |
|     category : VARCHAR(50)        |
|     question : VARCHAR(1000)      |
|     status : VARCHAR(30)          |
| IDX received_at : TIMESTAMP       |
|     created_at : TIMESTAMP        |
|     updated_at : TIMESTAMP        |
+-----------------------------------+
```

*(Target-state F3 ER design is separated in Section 16 below.)*

---

## 6. API Inventory

| Method | Full URL | Controller & Lines | Request DTO / Headers | Response DTO & Statuses | Auth / Authz | Tenant Handling |
|---|---|---|---|---|---|---|
| `GET` | `/api/v1/health` | [HealthController#L24-L32](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/controller/HealthController.java#L24-L32) | None | `200` raw `HealthResponse` (`status`, `service`, `version`) | Public (no security) | None |
| `GET` | `/actuator/health` | Spring Boot Actuator ([application.yaml#L28-L35](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/resources/application.yaml#L28-L35)) | None | `200` `{"status":"UP"}` (`show-details: when_authorized`) | Public | None |
| `POST` | `/api/v1/enquiries` | [EnquiryController#L42-L50](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/controller/EnquiryController.java#L42-L50) | `@Valid @RequestBody EnquiryRequest` (`collegeId`, `studentName`, `studentEmail`, `category`, `question`) | `201` `ApiResponse<EnquiryResponse>`; `400` (`ValidationErrorDetail[]` or malformed JSON/tenant); `409` (`DataIntegrityViolationException`) | **None** | Client supplies `collegeId` in JSON body; `CollegeTenant.requireValid` validates regex only — **NOT authorization** |
| `GET` | `/api/v1/enquiries/{id}` | [EnquiryController#L59-L65](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/controller/EnquiryController.java#L59-L65) | Path `id`; `@RequestHeader(value="X-College-Id", required=false)` | `200` `ApiResponse<EnquiryResponse>`; `400` (`InvalidTenantException` if missing/blank/invalid); `404` (`ResourceNotFoundException` if missing or wrong college) | **None** | Client supplies `X-College-Id` header; `findByEnquiryIdAndCollegeId` filters SQL — **NOT authorization** |

- **[VERIFIED FACT] Server-Side Ownership Check:** **None.** Any caller knowing an `enquiryId` and its `collegeId` (or choosing an arbitrary `collegeId` on `POST`) can read or create enquiries without authentication or membership validation.
- **[RECOMMENDATION] Canonical API Prefix:** Standardize all future endpoints on **`/api/v1/`** (matching `HealthController`, `EnquiryController`, `application.yaml#L26`, and frontend `VITE_API_BASE_URL=/api/v1`), and update [docs/api-outline.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/api-outline.md) from `/api/...` to `/api/v1/...`.

---

## 7. Security Implementation Inventory

| Capability | Status | Evidence (File & Lines) |
|---|---|---|
| Spring Security dependencies | **NOT IMPLEMENTED** | Absent from [backend/pom.xml#L32-L89](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/pom.xml#L32-L89) |
| `SecurityFilterChain` | **NOT IMPLEMENTED** | No security config class under `com.college.enquiry` |
| `AuthenticationManager` | **NOT IMPLEMENTED** | Absent |
| `AuthenticationProvider` | **NOT IMPLEMENTED** | Absent |
| `UserDetailsService` | **NOT IMPLEMENTED** | Absent |
| `PasswordEncoder` (BCrypt / Argon2) | **NOT IMPLEMENTED** | Absent |
| JWT implementation | **NOT IMPLEMENTED** | No JWT dependencies or filters |
| Session management | **NOT IMPLEMENTED** | Default servlet/stateless behavior with no security sessions |
| Authentication endpoints | **NOT IMPLEMENTED** | Only `HealthController` & `EnquiryController` exist |
| Authorization rules | **NOT IMPLEMENTED** | All endpoints publicly accessible |
| Method-level security (`@EnableMethodSecurity`) | **NOT IMPLEMENTED** | No `@PreAuthorize` / `@Secured` anywhere |
| CORS configuration | **NOT IMPLEMENTED** | No `CorsConfigurationSource` / `WebMvcConfigurer` / `@CrossOrigin` |
| CSRF configuration | **NOT IMPLEMENTED** | Spring Security absent |
| Cookie configuration | **NOT IMPLEMENTED** | No `server.servlet.session.cookie.*` in `application.yaml` |
| Security headers | **NOT IMPLEMENTED** | No Spring Security header filters (`CSP`, `X-Frame-Options`, `HSTS`, etc.) |
| College membership checks | **NOT IMPLEMENTED** | No `colleges` or `college_memberships` tables or checks |
| Tenant context | **PARTIALLY IMPLEMENTED** | [CollegeTenant.java#L25-L71](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/tenant/CollegeTenant.java#L25-L71) validates slug syntax only; no authenticated `TenantContext` holder |
| Role-based access control | **NOT IMPLEMENTED** | No roles exist |
| Error sanitization (`@RestControllerAdvice`) | **IMPLEMENTED** | [GlobalExceptionHandler.java#L112-L166](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/exception/GlobalExceptionHandler.java#L112-L166), tested in [GlobalExceptionHandlerTests.java#L31-L58](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/exception/GlobalExceptionHandlerTests.java#L31-L58) |

---

## 8. Tenant Isolation Analysis

Evaluating against the target pipeline (`Authenticated User → College Membership → Verified College Context → Tenant Authorization → Tenant-scoped Data Access`):

1. **Can a caller access another college's data today? — YES ([VERIFIED FACT]).** By changing the `X-College-Id` header on `GET /api/v1/enquiries/{id}` or `collegeId` in `POST /api/v1/enquiries`, any unauthenticated client can target any tenant slug.
2. **Multiple colleges per user / multiple users per college:** **NOT IMPLEMENTED** (no `users` or `college_memberships` tables).
3. **College-specific roles & membership revocation:** **NOT IMPLEMENTED**.
4. **Tenant context resolution:** **NOT IMPLEMENTED** — `CollegeTenant.requireValid` ([CollegeTenant.java#L61-L71](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/tenant/CollegeTenant.java#L61-L71)) only normalizes and regex-checks strings (`^[a-z0-9-]{2,50}$`).
5. **Repository-level filtering:** **PARTIALLY IMPLEMENTED** — [EnquiryRepository.java#L21-L36](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/repository/EnquiryRepository.java#L21-L36) scopes all custom queries by `collegeId`, **but** extends `JpaRepository<EnquiryEntity, Long>`, leaving inherited unscoped methods (`findById(Long)`, `findAll()`, `deleteAllInBatch()`) exposed on the interface.
6. **Tenant ownership validation:** **NOT IMPLEMENTED** — `GET /api/v1/enquiries/{id}` does not verify whether the caller owns the enquiry or administers that college.
7. **Future Qdrant isolation:** **NOT IMPLEMENTED** — Qdrant is defined in [docs/deployment/docker-compose.yml#L21-L30](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/docker-compose.yml#L21-L30) without backend integration; every vector payload must carry verified `college_id` and mandatory filter clauses when Phase 4 begins.
8. **Assessment of `CollegeTenantTests` ([CollegeTenantTests.java#L1-L50](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/tenant/CollegeTenantTests.java#L1-L50)):** Its `17` unit tests verify regex acceptance/rejection, whitespace trimming, lowercasing, and `InvalidTenantException`. **They prove string-syntax validation only — they do NOT prove authentication, membership authorization, or secure multi-tenancy.**

---

## 9. Authentication Strategy Comparison ([RECOMMENDATION])

### 9.1 Option A (Server-Side Sessions + HttpOnly Cookies) vs. Option B (Stateless JWT)

| Criterion | Option A: Spring Security Server-Side Session (`HttpOnly` Cookie) | Option B: Stateless Bearer JWT (`Authorization: Bearer`) |
|---|---|---|
| **XSS Token Theft** | **Protected** (`HttpOnly` prevents JS `document.cookie` reads) | **Vulnerable** if stored in `localStorage`/`sessionStorage`; moving JWT into `HttpOnly` cookie reintroduces CSRF |
| **CSRF Protection** | **Required** (`CookieCsrfTokenRepository` + `SpaCsrfTokenRequestHandler` + `SameSite=Lax`) | Not required when sent solely via `Authorization` header |
| **Session & Logout Revocation** | **Immediate** (server `invalidate()` destroys session at once) | **Cannot revoke** without a server-side token blocklist |
| **Membership & Role Revocation** | **Immediate** when `TenantAccessService` / `UserDetailsService` loads active memberships per request (or on session reload) | **Stale claims risk** if roles/college IDs are embedded in JWT until expiry (`exp`) |
| **Refresh-Token Complexity** | **None** (sliding session timeout via Spring Session / container) | **High** (refresh token DB table, rotation, reuse detection, clock skew) |
| **React Integration** | Axios `withCredentials: true` + CSRF header (`X-XSRF-TOKEN`); works natively with Vite `/api` proxy | Manual token storage, Axios request interceptor, 401 refresh queue |
| **Deployment & Ops** | Single Spring Boot modular monolith works out-of-the-box; add `spring-session-jdbc` in MySQL for multi-node/restart persistence | Requires asymmetric/symmetric signing key rotation (`JWT_SECRET` / JWKS) |
| **Multi-College Fit** | **Superior** — immediate enforcement when a student/admin loses access to a college | Weak without DB checks on every request (negating stateless benefit) |

### 9.2 Recommendation & Cookie-Session Security Controls
**[RECOMMENDATION]:** Implement **Option A — Spring Security Server-Side Sessions using `HttpOnly` Cookies** backed by MySQL (`spring-session-jdbc` for durability across restarts and horizontal safety).

Required configuration controls if Option A is approved in `F3.0`:
1. **`HttpOnly`:** `true` (blocks JavaScript access to session cookie).
2. **`Secure`:** `true` in staging/production (`SERVER_SERVLET_SESSION_COOKIE_SECURE:true`, configurable `false` only in `application-local.yaml` for plain `http://localhost`).
3. **`SameSite`:** `Lax` (prevents cross-site POST CSRF while allowing top-level navigation).
4. **Session Fixation Protection:** Spring Security default `changeSessionId()` on login.
5. **Session Expiration:** `server.servlet.session.timeout` (e.g., `30m` idle timeout) + clean `401` JSON `ApiResponse` via `AuthenticationEntryPoint`.
6. **Logout Invalidation:** `POST /api/v1/auth/logout` triggers `SecurityContextLogoutHandler`, invalidates `HttpSession`, and clears `JSESSIONID`/`SESSION` and `XSRF-TOKEN` cookies.
7. **CSRF Token Handling:** `CookieCsrfTokenRepository.withHttpOnlyFalse()` paired with Spring Security's `SpaCsrfTokenRequestHandler` (for SPA Axios `X-XSRF-TOKEN` header), enforcing CSRF on all state-changing routes including `/api/v1/auth/login` and `/logout`.
8. **CORS with Credentials:** Explicit `ALLOWED_ORIGINS` list (e.g. `http://localhost:5173` in local profile), `allowCredentials(true)`, never `*`.
9. **Session Concurrency:** Configure `SessionRegistry` / `maximumSessions` (e.g. max `3`–`5` active sessions or configurable) if desired, plus forced invalidation on password reset/account disable.
10. **Production HTTPS:** Enforce TLS termination at reverse proxy with `server.forward-headers-strategy: native` (or `framework`) so `Secure` cookies and redirects behave accurately behind proxies.

---

## 10. Public Enquiry and Registration Design ([RECOMMENDATION])

### 10.1 Should `POST /api/v1/enquiries` Remain Public?
Currently, `POST /api/v1/enquiries` captures prospective student enquiries (`studentName`, `studentEmail`, `category`, `question` — [EnquiryRequest.java#L12-L35](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/dto/EnquiryRequest.java#L12-L35)) before a student has an account, whereas Phase 3+ AI chat (`/api/v1/chat/ask`) and admin dashboards require authenticated memberships.

**[RECOMMENDATION] Hybrid Separation (Clear Boundary):**
- **Option 1 (Recommended if prospective lead-form stays in product):** Keep `POST /api/v1/enquiries` public for prospective students **only** if hardened with:
  1. Server validation that `collegeId` exists and is `ACTIVE` in `colleges` (return `400`/`404` for unknown slugs — do not allow arbitrary tenant creation).
  2. **Disable or authenticate `GET /api/v1/enquiries/{id}`:** An unauthenticated `GET` returning `studentName` + `studentEmail` + `question` is an unauthenticated PII lookup risk even with `X-College-Id`. Require authentication (`COLLEGE_ADMIN` of that college, or the authenticated `userId` owner if submitted while logged in)!
  3. Rate limiting (IP/college bucket, e.g., Bucket4j or reverse-proxy limit) + basic spam/length controls.
- **Option 2 (Simpler F3 MVP if `/enquiries` was only Phase 1–2 demo scaffolding):** Authenticate both `POST` and `GET /api/v1/enquiries/**` in F3, deriving `userId` from `Principal` and verifying `ACTIVE` `CollegeMembership` for `X-College-Id`.
- **Decision required in `F3.0`** before writing `SecurityFilterChain`.

### 10.2 Self-Registration in F3?
**[RECOMMENDATION]:** **Defer open self-registration (`POST /api/v1/auth/register`) unless explicitly required for student onboarding**, or restrict self-registration strictly to `STUDENT` role on explicit active colleges (never allowing self-assignment of `COLLEGE_ADMIN` or `PLATFORM_ADMIN`). For MVP (`2` demo colleges per [docs/project-overview.md#L31](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/project-overview.md#L31)), admin-provisioned accounts + dev seed data (never shipped in production profile!) eliminate unverified email spoofing and fake multi-tenant membership abuse in F3.

---

## 11. Configuration and Secret Management

Inspected [application.yaml](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/resources/application.yaml#L1-L41), [application-local.yaml](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/resources/application-local.yaml#L1-L7), [src/test/resources/application.yaml](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/resources/application.yaml#L1-L39), [.env.example](file:///d:/GitHubProjects/ai-college-enquiry-assistant/.env.example#L1-L15), [.gitignore](file:///d:/GitHubProjects/ai-college-enquiry-assistant/.gitignore#L1-L51), [docs/deployment/docker-compose.yml](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/docker-compose.yml#L1-L33), and `docs/deployment/.env` *(keys only inspected; no credential values exposed)*.

| Area | Current State ([VERIFIED FACT]) | Risk & F3 Requirement |
|---|---|---|
| **Prod/Default DB Config** | No default passwords in `application.yaml`; `DatabaseConfigValidator` fails fast if `DB_HOST`/`DB_NAME`/`DB_USERNAME`/`DB_PASSWORD` missing | Low risk today; keep validator active in F3 |
| **Local Profile** | `application-local.yaml` sets `useSSL=false&allowPublicKeyRetrieval=true` and local fallback credentials | **Risk:** Never activate `local` profile in staging/prod; also fallback password in `application-local.yaml` mismatches `docs/deployment/.env` |
| **Test Config** | Isolated H2 in-memory URL in `src/test/resources/application.yaml` | Safe isolation, but hides MySQL DDL/collation differences |
| **Docker Compose** | `deployment/docker-compose.yml` deleted (`D`) and moved to `docs/deployment/` | **Risk:** Breaks `compose.yaml` and team onboarding until restored |
| **Env Files & Secrets** | `.env` ignored by `.gitignore:2:.env`; no secrets committed in `git ls-files` | Safe; keep `AI_API_KEY`, DB credentials, and session/seed secrets out of Git |
| **Actuator** | Exposes `health,info` with `show-details: when_authorized` (`application.yaml#L28-L35`) | Must configure `/actuator/health` `permitAll` and restrict `/actuator/info` / health details behind auth in `SecurityFilterChain` |
| **Logging** | `EnquiryService#L61-L62` logs IDs/categories without PII | Must explicitly forbid logging passwords, `Cookie`, `Set-Cookie`, `X-XSRF-TOKEN`, or user secrets |

---

## 12. Test Evidence

### 12.1 Directly Verified Maven Execution (`.\mvnw.cmd test`)
- **Command:** `.\mvnw.cmd test` in `backend/` ([VERIFIED FACT])
- **Exit Code:** `0` (`BUILD SUCCESS`, elapsed `01:25 min`)
- **Totals:** **`45` tests run, `0` failures, `0` errors, `0` skipped** (confirmed identically in both console output and `backend/target/surefire-reports/*.txt`)
- **Database Engine:** **H2 `2.4.240`** (`jdbc:h2:mem:college_enquiry_test;MODE=MySQL`, `H2Dialect`; Flyway logged `H2 2.4.240` newer than verified `2.3.232`).

| Test Class | Run | Fail | Skip | Type & What It Verifies |
|---|---:|---:|---:|---|
| [CollegeEnquiryAssistantApplicationTests](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/CollegeEnquiryAssistantApplicationTests.java) | 1 | 0 | 0 | Spring context + Flyway `V1` + Hibernate `validate` on H2 |
| [DatabaseConfigValidatorTests](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/config/DatabaseConfigValidatorTests.java) | 4 | 0 | 0 | Unit (`MockEnvironment`) missing env vars fail-fast & `local`/H2 skip |
| [EnquiryControllerTests](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/controller/EnquiryControllerTests.java) | 9 | 0 | 0 | MockMvc + H2: `POST` `201`, `GET` `200`, cross-college `X-College-Id` `404`, missing/invalid header `400`, `studentEmail > 255` `400`, malformed JSON `400`, unmapped `404` |
| [HealthControllerTests](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/controller/HealthControllerTests.java) | 2 | 0 | 0 | MockMvc: `/api/v1/health` & `/actuator/health` return `UP` |
| [ApiResponseSerializationTests](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/dto/ApiResponseSerializationTests.java) | 2 | 0 | 0 | Jackson 3 serialization of `ApiResponse` |
| [GlobalExceptionHandlerTests](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/exception/GlobalExceptionHandlerTests.java) | 3 | 0 | 0 | Standalone MockMvc stub: `409` SQL leak prevention, `400` missing header, `500` message hiding |
| [EnquiryRepositoryTests](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/repository/EnquiryRepositoryTests.java) | 4 | 0 | 0 | `@Transactional` JPA + `EntityManager.clear()`, `updatedAt`, unique UUID constraint, `collegeId` filtering |
| [EnquiryPersistenceIntegrationTests](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/service/EnquiryPersistenceIntegrationTests.java) | 3 | 0 | 0 | Cross-transaction commit, `ResourceNotFoundException`, `InvalidTenantException`, `getEnquiriesByCollege` |
| [CollegeTenantTests](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/java/com/college/enquiry/tenant/CollegeTenantTests.java) | 17 | 0 | 0 | Unit regex, `normalize`, and `requireValid` tests |

- **Security Tests:** **`0` implemented.**

---

## 13. MySQL Verification Status

| Verification Category | Status | Evidence & Notes |
|---|---|---|
| **H2 Automated Tests** | **VERIFIED** | `45/45` passed against H2 `2.4.240` (`H2Dialect`). **Does NOT prove MySQL compatibility.** |
| **Testcontainers MySQL Tests** | **NOT IMPLEMENTED / NOT VERIFIED** | No Testcontainers dependency or test profile exists in `backend/`. |
| **Docker Container Status** | **RUNNING (`Healthy`)** | `docker ps` observed `college-enquiry-mysql` (`mysql:8.4`, `Up 2 hours (healthy)`) on `localhost:3306`. |
| **Local MySQL `8.4.13` Tests** | **[REPORTED] / [NOT VERIFIED] in Audit** | [README.md#L5](file:///d:/GitHubProjects/ai-college-enquiry-assistant/README.md#L5) & [backend/README.md#L15-L20](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/README.md#L15-L20) report prior manual Phase 2 verification; no automated MySQL tests or logs are committed. |
| **Manual SQL Verification** | **NOT EXECUTED** | Skipped intentionally to preserve read-only audit constraints (zero DB queries/modifications executed). |

---

## 14. Architecture and Security Risks

1. **CRITICAL — Unauthenticated Arbitrary Tenant Access:** Any caller can submit or read enquiries for any `collegeId` slug via request JSON or `X-College-Id`.
2. **HIGH — Missing Foreign Key & Orphan Tenant Data:** `enquiries.college_id` has no FK to `colleges`. Adding an FK in `V2` will fail on existing databases containing unseeded test slugs unless `V2` handles cleanup/backfill carefully.
3. **HIGH — Filter-Chain Lockout on F1/F2 Frontend & Existing Tests:** Adding `spring-boot-starter-security` locks `/api/v1/health` and `/api/v1/enquiries` unless `SecurityFilterChain` permits health checks and tests adopt `spring-security-test`.
4. **MEDIUM — Unauthenticated PII Exposure on `GET /api/v1/enquiries/{id}`:** Returns `studentName`, `studentEmail`, `question` without caller identity verification.
5. **MEDIUM — Inherited Unscoped `JpaRepository` Methods:** `EnquiryRepository` exposes `findById(Long)`, `findAll()`, `deleteById(Long)`.
6. **MEDIUM — H2 vs. MySQL 8 Divergence:** Case-insensitive MySQL collations (`utf8mb4_unicode_ci`) vs. H2 case sensitivity, plus `TIMESTAMP` precision/Y2038 limits, are untested in CI.
7. **MEDIUM — No CORS Configuration & Broken `deployment/` Path:** Cross-origin cookie auth and Docker Compose commands will fail until resolved.

---

## 15. Proposed F3 Architecture ([RECOMMENDATION])

1. **User & Role Model:**
   - **Global `PlatformRole` (`USER`, `PLATFORM_ADMIN`)** on `UserEntity` (allows platform bootstrap/creating colleges cleanly).
   - **College-Scoped `CollegeRole` (`STUDENT`, `COLLEGE_ADMIN`)** on `CollegeMembershipEntity` (`UNIQUE (user_id, college_id)`).
   - *Why hybrid global + college-scoped roles?* A user can be a `STUDENT` at `college-a` and a `COLLEGE_ADMIN` at `college-b` (multi-college support), while `PLATFORM_ADMIN` handles cross-college provisioning without inflating normal user privileges.
2. **Password Hashing:** `BCryptPasswordEncoder` (strength `12` in prod, `10` in test) via `PasswordEncoder` bean.
3. **Authentication & Session Management:** Spring Security `SecurityFilterChain` + `HttpSession` (persisted via `spring-session-jdbc` in MySQL) using `HttpOnly; SameSite=Lax` cookie + `CookieCsrfTokenRepository.withHttpOnlyFalse()` + `SpaCsrfTokenRequestHandler`. JSON endpoints: `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`.
4. **Current User Resolution:** Custom `UserPrincipal` implementing `UserDetails` (storing immutable `id`, `userUuid`, `email`, `platformRole`, `enabled` — **not** stale college lists; memberships queried/validated against DB!).
5. **Server-Side Tenant Context & Authorization:**
   - `TenantContext` (`ThreadLocal` holder storing verified `collegeDbId`, `collegeSlug`, `collegeRole`, cleared unconditionally in `OncePerRequestFilter` `finally` block).
   - `TenantAccessService` / filter reads requested `X-College-Id`, validates syntax via `CollegeTenant.requireValid`, verifies `CollegeEntity.status == ACTIVE` and `CollegeMembershipEntity` (`user_id`, `college_id`, `status == ACTIVE`), and throws `AccessDeniedException` (`403`) if unauthorized.
6. **Method-Level Security:** `@EnableMethodSecurity` (`@PreAuthorize`) enforcing `COLLEGE_ADMIN` / `STUDENT` / `PLATFORM_ADMIN` checks at service/controller boundaries.
7. **Tenant-Scoped Repositories & Cross-Tenant Prevention:** Switch new/updated repositories to extend Spring Data `Repository<T, Long>` (exposing *only* `college_id`-scoped methods, hiding `findAll()` / `findById(Long)`), and enforce `created_by_user_id` ownership checks when `STUDENT` accesses enquiries.

---

## 16. Proposed Database Design ([RECOMMENDATION] — Target State Only)

```text
+--------------------+       +-------------------------+       +--------------------+
|       users        |       |   college_memberships   |       |      colleges      |
+--------------------+       +-------------------------+       +--------------------+
| PK id : BIGINT     |<--+   | PK id : BIGINT          |   +-->| PK id : BIGINT     |
| UK user_id : UUID  |   +---| FK user_id : BIGINT     |   |   | UK college_id (50) |
| UK email : VC(255) |       | FK college_id : BIGINT  |---+   |    name : VC(150)  |
|    full_name       |       |    role : VC(30)        |       |    status : VC(30) |
|    password_hash   |       |    status : VC(30)      |       |    created_at      |
|    platform_role   |       | UK (user_id, college_id)|       |    updated_at      |
|    enabled : BOOL  |       +-------------------------+       +--------------------+
+--------------------+                                                    ^
         ^                                                                | FK (college_id)
         | FK (optional created_by_user_id, nullable if public POST kept) |
         +----------------------------------------+                       |
                                                  v                       |
                                         +--------------------------------+----+
                                         |              enquiries              |
                                         +-------------------------------------+
                                         | PK  id, UK enquiry_id, college_id   |
                                         | FK  created_by_user_id (nullable)   |
                                         +-------------------------------------+
```

*Note:* `Flyway` `V2` will create `colleges`, `users`, `college_memberships` (and `SPRING_SESSION` / `SPRING_SESSION_ATTRIBUTES` if `spring-session-jdbc` is adopted, or in `V3`), and migrate/constrain `enquiries`.

---

## 17. Incremental F3 Roadmap

| Milestone | Scope | Expected Files | DB Migrations | API Changes | Security Risks | Required Tests | Acceptance Criteria | Independent Review |
|---|---|---|---|---|---|---|---|---|
| **F3.0** *(Current)* | Lock auth transport, `/api/v1/`, `POST /enquiries` public vs auth policy, registration scope, restore `deployment/` | Docs only | None | None | Ambiguous policy leading to rework | None | Written F3.0 sign-off | Mandatory before F3.1 |
| **F3.1** | `College`, `User`, `CollegeMembership` entities, repos, Flyway `V2` (+ `enquiries` FK plan) | `V2__*.sql`, `entity/*`, `repository/*`, `EnquiryEntity` | `colleges`, `users`, `college_memberships`, `enquiries` FK | None | FK failure on orphan rows; H2/MySQL drift | JPA & Flyway tests on H2 **and real MySQL 8.4** | `V2` migrates & validates cleanly on MySQL 8.4 | Schema & migration review |
| **F3.2** | `spring-boot-starter-security`, `BCrypt`, `SecurityConfig`, JSON `401`/`403`, CSRF/CORS, `/api/v1/auth/{login,logout,me}` | `pom.xml`, `SecurityConfig`, `security/*`, `AuthController`, `dto/auth/*`, `application*.yaml` | Optional `SPRING_SESSION` (`V3`) | `POST /api/v1/auth/login`, `/logout`, `GET /api/v1/auth/me` | Lockout of `/health`, CSRF misconfig, credential logging | MockMvc login/logout/me, CSRF, CORS, `401` on protected endpoints | Default-deny active; `/api/v1/health` public; login/logout verified | Security config & auth review |
| **F3.3** | `@EnableMethodSecurity`, `PlatformRole`/`CollegeRole`, `CollegeController` (`GET /api/v1/colleges`) | `CollegeController`, `CollegeService`, `SecurityConfig` | None | `GET /api/v1/colleges` (authorized only) | Role escalation (`STUDENT` vs `COLLEGE_ADMIN`) | `@PreAuthorize` MockMvc & service tests | Users see only active member colleges | RBAC matrix review |
| **F3.4** | `TenantContext` (`ThreadLocal`), `TenantAccessService`, `TenantContextFilter` (`X-College-Id` verified against DB) | `tenant/TenantContext`, `security/TenantContextFilter`, `TenantAccessService` | None | Protected tenant endpoints require verified `X-College-Id` | `ThreadLocal` leak across threads; trusting unverified header | Filter/service tests: valid, invalid, non-member `403`, suspended `403`, cleanup test | Unauthorized `X-College-Id` fails `403`; `ThreadLocal` cleared | Tenant filter review |
| **F3.5** | Bind `EnquiryController`/`Service` to verified `TenantContext` & `UserPrincipal`; replace unscoped `JpaRepository` | `EnquiryController`, `EnquiryService`, `EnquiryRepository` | None (or `created_by_user_id` if not in `V2`) | `Enquiry` endpoints enforce server tenant + ownership/admin | Same-college student-to-student IDOR | Ownership & admin-vs-student enquiry tests | Zero cross-tenant or same-college IDOR | Data-access review |
| **F3.6** | Cross-tenant security test suite + real MySQL `8.4` integration verification + GitHub Actions CI | `security/*Tests.java`, `.github/workflows/ci.yml` | None | None | H2 masking MySQL security bugs | Full 2-college matrix (`mit-coe`, `stanford-eng`), multi-college user, revoked membership, CSRF/CORS on MySQL 8.4 | `100%` security tests pass on H2 & MySQL 8.4 | Independent security audit |
| **F3.7** | Frontend auth integration (`LoginPage`, `AuthContext`, `TenantContext`, `ProtectedRoute`, `CollegeSwitcher`, cache clear) | `frontend/src/features/auth/*`, `contexts/*`, `services/api/*` | None | Consumes `/api/v1/auth/*` & `/api/v1/colleges` | Stale TanStack Query cache leaking across colleges | Vitest + MSW auth/tenant tests + live Spring Boot E2E | Unauthenticated redirects; college switch clears cache; E2E passes | Frontend + E2E review |

---

## 18. Files Expected to Change (F3.1–F3.7)

- **Backend:** `backend/pom.xml`, `backend/src/main/resources/application*.yaml`, `backend/src/main/resources/db/migration/V2__*.sql` (and `V3` if JDBC session), `config/SecurityConfig.java`, `security/*`, `entity/{UserEntity,CollegeEntity,CollegeMembershipEntity,EnquiryEntity}.java`, `repository/*`, `controller/{AuthController,CollegeController,EnquiryController}.java`, `service/{AuthService,CollegeService,TenantAccessService,EnquiryService}.java`, `tenant/TenantContext.java`, `exception/GlobalExceptionHandler.java`, `src/test/...`.
- **Root / CI / Hygiene:** `deployment/docker-compose.yml` (restore), `.github/workflows/ci.yml`.
- **Frontend (F3.7 only):** `frontend/src/services/api/{httpClient.ts,authApi.ts,collegesApi.ts}`, `frontend/src/contexts/*`, `frontend/src/features/auth/*`, `frontend/src/app/router.tsx`.

---

## 19. Outstanding Decisions (Required Before F3.1)

1. **Auth Transport:** Approve **HttpOnly Cookie Session + CSRF (`SameSite=Lax`)** vs. JWT Bearer.
2. **Enquiry Access Policy:** Decide whether `POST /api/v1/enquiries` stays public prospective submission (hardened with active `colleges` lookup + rate limiting, while `GET /api/v1/enquiries/{id}` becomes authenticated) or becomes fully authenticated.
3. **Self-Registration Scope:** Confirm whether F3 includes student self-registration or uses admin-provisioned / dev-seeded accounts only.
4. **Canonical API Prefix:** Confirm `/api/v1/` and align [docs/api-outline.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/api-outline.md).
5. **Infrastructure Hygiene:** Restore `docs/deployment/` to `deployment/`.

---

## 20. Final Readiness Assessment

- **F3.0 Status:** **AUDIT COMPLETE — PENDING ARCHITECTURAL REVIEW.**
- **F3 Implementation Status:** **NOT STARTED (`F3.1`–`F3.7` blocked pending F3.0 sign-off).**
- **Overall Assessment:** The Phase 1–2 codebase provides a clean, well-tested (`45/45` on H2) starting point, but **zero authentication, authorization, or server-enforced multi-tenancy exists today**. Proceeding directly into F3 implementation without locking the F3.0 auth transport, public-enquiry policy, and `V2` foreign-key migration strategy risks rework and cross-tenant security defects.

*F3.0 has not yet been approved. No F3 implementation has started. Independent architectural review is pending.*
