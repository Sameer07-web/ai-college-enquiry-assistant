# Phase 2 Audit Report: Database and Persistence

**Project:** AI College Enquiry Assistant (`ai-college-enquiry-assistant`)  
**Audit Scope:** Phase 2 — Database and Persistence (Spring Data JPA, Hibernate, Flyway, MySQL 8 configuration, H2 test isolation, Entity/Repository/Service/Controller/Tests/Docs)  
**Audit Date:** 2026-11-30  
**Auditor Role:** Independent Code & Architecture Auditor (Read-Only Audit)  
**Final Verdict:** **NOT APPROVED**

---

## 1. Executive Summary

An independent, read-only technical audit of **Phase 2: Database and Persistence** was performed against the workspace at `D:\GitHubProjects\ai-college-enquiry-assistant`.

The Phase 2 implementation successfully replaces Phase 1's in-memory `ConcurrentHashMap` storage with Spring Data JPA (`EnquiryEntity`, `EnquiryRepository`), adds Flyway schema migration (`V1__create_enquiries_table.sql`), configures `hibernate.ddl-auto: validate`, isolates automated tests on in-memory H2 in MySQL compatibility mode, and passes all **27/27** automated tests (`.\mvnw.cmd clean test` and `.\mvnw.cmd package`).

However, the audit identified **critical verification gaps and security/robustness defects** that block approval:

1. **Real MySQL 8 Verification Not Executed (`NOT VERIFIED`):** No MySQL 8 server or Docker daemon is available/running in the environment (`localhost:3306` connection refused; Docker Engine pipe unavailable). Flyway migrations, Hibernate `ddl-auto: validate`, `TIMESTAMP` / descending index DDL compatibility, and persistence across application restarts have **only** been exercised against H2 in-memory `MODE=MySQL`, which cannot substitute for real MySQL 8 verification.
2. **Cross-College Data Exposure on Lookup API (`FAIL`):** `GET /api/v1/enquiries/{id}` (`EnquiryController.getEnquiry` → `EnquiryService.getEnquiryById`) queries `enquiryRepository.findByEnquiryId(enquiryId)` without any `collegeId` scope. Any caller possessing an `enquiryId` UUID can retrieve another college's enquiry (including student PII and question text). Meanwhile, the tenant-scoped `EnquiryRepository.findByEnquiryIdAndCollegeId` method is unused outside repository unit tests.
3. **Client-Controlled `collegeId` Without Server-Side Tenant Authorization (`FAIL`):** `POST /api/v1/enquiries` accepts `collegeId` directly from the unauthenticated request body, and `EnquiryService.getEnquiriesByCollege` trusts a raw `collegeId` parameter. This is database-level filtering only, not multi-tenant security.
4. **Validation & Exception Handling Gap (`FAIL`):** `EnquiryRequest.studentEmail` lacks `@Size(max = 255)` despite `student_email VARCHAR(255) NOT NULL` in the database, and `GlobalExceptionHandler` does not handle `DataIntegrityViolationException`, causing DB length/constraint errors to leak as generic HTTP `500 Internal Server Error`.
5. **Documentation Discrepancies (`FAIL`):** `backend/README.md` inaccurately claims that *"All repository queries enforce college scoping"*, and `README.md` still states the repository contains *"the initial scaffold"* while prematurely marking Phase 2 as *"verified"*.

### Checklist Tally

| Status | Count |
|---|---:|
| **PASS** | 28 |
| **FAIL** | 7 |
| **NOT VERIFIED** | 5 |
| **NOT APPLICABLE** | 0 |
| **Total Checklist Items** | **40** |

---

## 2. Audit Scope

This audit inspected all Phase 1/2 backend source files, configuration files, Flyway SQL migration scripts, Maven build definitions, automated tests, Docker Compose definitions, and documentation in read-only mode:

- **Build & Dependencies:** `backend/pom.xml`
- **Configuration:** `backend/src/main/resources/application.yaml`, `backend/src/test/resources/application.yaml`, `.env.example`, `deployment/docker-compose.yml`
- **Migrations:** `backend/src/main/resources/db/migration/V1__create_enquiries_table.sql`
- **Application Code:** `CollegeEnquiryAssistantApplication`, `AppProperties`, `EnquiryController`, `HealthController`, `EnquiryEntity`, `EnquiryRepository`, `EnquiryService`, `EnquiryRequest`, `EnquiryResponse`, `ApiResponse`, `ValidationErrorDetail`, `HealthResponse`, `GlobalExceptionHandler`, `ResourceNotFoundException`, `CollegeTenant`
- **Tests:** All 7 test classes under `backend/src/test/java/com/college/enquiry/`
- **Documentation:** `README.md`, `backend/README.md`, `docs/database-design.md`, `docs/architecture.md`, `docs/api-outline.md`, `docs/requirements.md`

No source files, configurations, schemas, or existing data were modified during this audit.

---

## 3. Project Structure Findings

| ID | Check | Status | Evidence |
|---|---|---|---|
| A1 | Backend package structure (`com.college.enquiry.*`) | **PASS** | Cleanly layered packages: `config`, `controller`, `dto`, `entity`, `exception`, `repository`, `service`, `tenant` under `backend/src/main/java/com/college/enquiry/`, mirrored by test packages under `backend/src/test/java/com/college/enquiry/`. |
| A2 | Maven dependencies (`backend/pom.xml`) | **PASS** | Uses Spring Boot Parent `4.1.1` and Java `21`. Includes `spring-boot-starter-data-jpa`, `spring-boot-starter-flyway`, `flyway-core`, `flyway-mysql`, `mysql-connector-j` (`runtime`), `h2` (`test`), and `spring-boot-starter-data-jpa-test` (`test`). |

**Observations (Minor):**
- `backend/pom.xml` declares `org.flywaydb:flyway-core` explicitly alongside `org.springframework.boot:spring-boot-starter-flyway`; since the starter already brings `flyway-core` (`12.4.0`), the explicit declaration is redundant (though version-aligned and harmless).
- `backend/src/.gitkeep` remains from the initial Phase 1 scaffold (cosmetic).
- Resolved persistence dependency versions observed via `mvnw dependency:tree`: `hibernate-core:7.4.5.Final`, `flyway-core:12.4.0`, `flyway-mysql:12.4.0`, `mysql-connector-j:9.7.0`, `h2:2.4.240`.

---

## 4. Git Integrity Findings

| ID | Check | Status | Evidence |
|---|---|---|---|
| A3 | Git status, diff cleanliness, and scope | **PASS** | `git status --short` shows 6 modified tracked files and 6 untracked Phase 2 files/directories; `git diff --check` exited `0` with no whitespace errors (`git diff --stat`: `6 files changed, 248 insertions(+), 166 deletions(-)`). All changes belong to Phase 2 persistence and documentation. |
| A4 | No accidentally committed secrets or real credentials | **PASS** | No `.env` or `backend/.env` files exist (`Test-Path` returned `False`). `.gitignore` excludes `.env`, `.env.*` (except `!.env.example`), `*.pem`, `*.key`, `secrets/`, `credentials/`. `application.yaml` and `.env.example` contain only local placeholder defaults. |
| A5 | No generated build artifacts or unexpected files tracked in Git | **PASS** | `git ls-files` contains no `target/`, `.class`, `.jar`, or `.vscode/` artifacts; `target/`, `.vscode/`, and `HELP.md` are properly ignored by `.gitignore` and `backend/.gitignore`. |

**Tracked Modified Files (`git status --short`):**
- `M README.md`
- `M backend/README.md`
- `M backend/pom.xml`
- `M backend/src/main/java/com/college/enquiry/service/EnquiryService.java`
- `M backend/src/main/resources/application.yaml`
- `M backend/src/test/java/com/college/enquiry/controller/EnquiryControllerTests.java`

**Untracked Phase 2 Files:**
- `backend/src/main/java/com/college/enquiry/entity/EnquiryEntity.java`
- `backend/src/main/java/com/college/enquiry/repository/EnquiryRepository.java`
- `backend/src/main/resources/db/migration/V1__create_enquiries_table.sql`
- `backend/src/test/java/com/college/enquiry/repository/EnquiryRepositoryTests.java`
- `backend/src/test/java/com/college/enquiry/service/EnquiryPersistenceIntegrationTests.java`
- `backend/src/test/resources/application.yaml`

*(Note: Phase 2 changes are currently uncommitted in the working tree; CRLF/LF warnings were emitted by Git on Windows for modified files.)*

---

## 5. Maven Build Results

Executed from `backend/` using OpenJDK `21.0.11+10-LTS` (Eclipse Temurin).

| ID | Command | Status | Result Summary |
|---|---|---|---|
| B1 | `.\mvnw.cmd clean test` | **PASS** | Exit code `0` (`38.480 s`). **27 tests run, 27 passed, 0 failed, 0 errors, 0 skipped.** |
| B2 | `.\mvnw.cmd package` | **PASS** | Exit code `0` (`30.024 s`). **27 tests run, 27 passed, 0 failed, 0 errors, 0 skipped.** Built and repackaged `backend/target/college-enquiry-assistant-0.0.1-SNAPSHOT.jar`. |

### Per-Class Test Execution Breakdown (`.\mvnw.cmd clean test`)

| Test Class | Run | Passed | Failed | Skipped | Time |
|---|---:|---:|---:|---:|---:|
| `CollegeEnquiryAssistantApplicationTests` | 1 | 1 | 0 | 0 | 11.24 s |
| `EnquiryControllerTests` | 6 | 6 | 0 | 0 | 2.718 s |
| `HealthControllerTests` | 2 | 2 | 0 | 0 | 0.081 s |
| `ApiResponseSerializationTests` | 2 | 2 | 0 | 0 | 0.105 s |
| `EnquiryRepositoryTests` | 3 | 3 | 0 | 0 | 0.187 s |
| `EnquiryPersistenceIntegrationTests` | 3 | 3 | 0 | 0 | 0.072 s |
| `CollegeTenantTests` | 10 | 10 | 0 | 0 | 0.082 s |
| **Total** | **27** | **27** | **0** | **0** | — |

### Build Warnings Observed
1. **Compiler Deprecation Warning:** `EnquiryControllerTests.java uses or overrides a deprecated API` (triggered by `tools.jackson.databind.JsonNode.asText()` under Jackson 3 in Spring Boot 4.1.1).
2. **Flyway/H2 Version Warning:** `Using H2 2.4.240 which is newer than the version Flyway has been verified with. The latest verified version of H2 is 2.3.232.`
3. **Transitive Maven Repository Metadata Warnings:** HTTP `401` warnings from `flyway-community-db-support` (`maven.pkg.github.com`) and `MavenFeed` (`red-gate.pkgs.visualstudio.com`) when resolving metadata (artifacts still resolved from Maven Central).
4. **JDK Dynamic Agent Warning:** Mockito self-attaching `byte-buddy-agent-1.18.11.jar` warning on JDK 21.

---

## 6. Database Configuration Findings

Evaluated `backend/src/main/resources/application.yaml` and `backend/src/test/resources/application.yaml`:

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| C1 | Database host configurable | **PASS** | `${DB_HOST:localhost}` in `spring.datasource.url`. |
| C2 | Database port configurable | **PASS** | `${DB_PORT:3306}` in `spring.datasource.url`. |
| C3 | Database name configurable | **PASS** | `${DB_NAME:college_enquiry}` in `spring.datasource.url`. |
| C4 | Database username configurable | **PASS** | `${DB_USERNAME:college_app}` in `spring.datasource.username`. |
| C5 | Database password configurable | **PASS** | `${DB_PASSWORD:change_me_local_only}` in `spring.datasource.password` (plus full `${DB_URL:...}` override). |
| C6 | No production credentials hardcoded | **PASS** | No production secrets present; only local-dev fallback defaults exist. |
| C7 | Hibernate `ddl-auto` set to `validate` | **PASS** | Both `src/main/resources/application.yaml` and `src/test/resources/application.yaml` set `spring.jpa.hibernate.ddl-auto: validate` and `open-in-view: false`. |
| C8 | Flyway enabled | **PASS** | `spring.flyway.enabled: ${FLYWAY_ENABLED:true}` in main config; `enabled: true` in test config. |
| C9 | Flyway migration location correct | **PASS** | `locations: classpath:db/migration` matches `src/main/resources/db/migration/V1__create_enquiries_table.sql`. |
| C10 | Test configuration isolated from production | **PASS** | `src/test/resources/application.yaml` configures `jdbc:h2:mem:college_enquiry_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=-1` with `org.h2.Driver`, `sa`, `""`. |
| C11 | Missing environment variables produce clear fail-fast startup errors | **FAIL** | Because every DB property defines a non-empty fallback default (`localhost`, `3306`, `college_enquiry`, `college_app`, `change_me_local_only`), omitting environment variables does **not** trigger a clear missing-variable error. Running `java -jar target/college-enquiry-assistant-0.0.1-SNAPSHOT.jar` without env vars silently fell back to `localhost:3306` and failed at `flywayInitializer` with `Communications link failure` / `Connection refused` (and if a real DB existed with different credentials, it would fail with `Access denied` using the fallback password). |

**Additional Configuration Observations:**
- **`baseline-on-migrate: true` in `application.yaml`:** Enabled globally in main config. For a greenfield database, `baseline-on-migrate: true` risks masking an improperly initialized or unexpected non-empty schema rather than failing migration safely.
- **Fallback JDBC URL flags:** Default URL includes `useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC`; production deployments must override `DB_URL` to enable TLS/SSL.

---

## 7. Flyway Migration Findings

Inspected `backend/src/main/resources/db/migration/V1__create_enquiries_table.sql`:

| ID | Check | Status | Evidence |
|---|---|---|---|
| D1 | Table definition, PK, unique ID, columns, and indexes | **PASS** | Defines `enquiries` with `id BIGINT AUTO_INCREMENT PRIMARY KEY`, `enquiry_id VARCHAR(36) NOT NULL`, `college_id VARCHAR(50) NOT NULL`, `student_name VARCHAR(100) NOT NULL`, `student_email VARCHAR(255) NOT NULL`, `category VARCHAR(50) NOT NULL`, `question VARCHAR(1000) NOT NULL`, `status VARCHAR(30) NOT NULL DEFAULT 'RECEIVED'`, `received_at TIMESTAMP NOT NULL`, `created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`, `updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP`, `CONSTRAINT uk_enquiries_enquiry_id UNIQUE (enquiry_id)`, and 3 indexes (`idx_enquiries_college_id`, `idx_enquiries_college_received`, `idx_enquiries_email`). |
| D2 | Consistency between `V1__create_enquiries_table.sql` and `EnquiryEntity` | **PASS** | Every column name, nullability constraint, and string length in `EnquiryEntity` matches `V1__create_enquiries_table.sql`. |
| D3 | Flyway and Hibernate `ddl-auto: validate` alignment | **PASS** | Verified in test logs: Flyway executes `V1` (`Migrating schema "public" to version "1 - create enquiries table"`) prior to Hibernate `EntityManagerFactory` initialization, and `ddl-auto: validate` succeeds on H2. *(MySQL 8 execution remains unverified; see Section 10.)* |

**Migration Design Observations:**
1. **`TIMESTAMP` vs `DATETIME(6)` / Precision / Y2038:** MySQL `TIMESTAMP` without fractional seconds truncates Java `Instant` nanoseconds to whole seconds and has the 2038-01-19 upper range limit. `DATETIME(6)` (or `TIMESTAMP(6)`) would preserve sub-second precision; `DATETIME(6)` avoids the 2038 limit.
2. **`updated_at` SQL trigger/clause:** `updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP` omits `ON UPDATE CURRENT_TIMESTAMP`. JPA `@UpdateTimestamp` populates it on Hibernate updates, but out-of-band SQL `UPDATE` statements will not refresh `updated_at`.
3. **Descending index syntax:** `(college_id, received_at DESC)` is valid in MySQL 8.0+ and accepted by H2 `MODE=MySQL`, though not yet verified against a real MySQL 8 server.
4. **No `colleges` foreign key yet:** `college_id` has no FK constraint because `colleges` table (planned in `docs/database-design.md`) is not part of `V1`.

---

## 8. Entity and Repository Findings

Inspected `EnquiryEntity.java` and `EnquiryRepository.java`:

| ID | Check | Status | Evidence |
|---|---|---|---|
| E1 | `EnquiryEntity` JPA annotations, ID generation, constraints, timestamps | **PASS** | `@Entity`, `@Table(name = "enquiries")`, `@Id @GeneratedValue(strategy = GenerationType.IDENTITY)`, explicit `@Column` lengths and `nullable = false` constraints, `@CreationTimestamp` (`updatable = false`), `@UpdateTimestamp`. |
| E2 | `EnquiryRepository` Spring Data JPA method definitions | **PASS** | Extends `JpaRepository<EnquiryEntity, Long>` with valid derived queries: `findByEnquiryId`, `findByCollegeId`, `findByEnquiryIdAndCollegeId`, `existsByEnquiryId`, `countByCollegeId`. |
| E3 | Consistent tenant scoping across repository methods and call sites | **FAIL** | `findByEnquiryId(String)` and `existsByEnquiryId(String)` are **not** tenant-scoped. Crucially, production code (`EnquiryService.getEnquiryById`) calls `findByEnquiryId` instead of `findByEnquiryIdAndCollegeId`, leaving the tenant-scoped lookup method unused outside tests. |

**Additional Observations:**
- `category` and `status` are persisted as plain `String` fields rather than Java `enum`s with `@Enumerated(EnumType.STRING)`; valid values are not enforced at the entity or DB constraint level.
- `findByCollegeId(String)` returns an unbounded `List<EnquiryEntity>` with no `Pageable` or sorting, leaving `idx_enquiries_college_received (college_id, received_at DESC)` unused by any query.
- `EnquiryEntity` has no `equals`/`hashCode` override (uses default object reference identity, which is safe for newly constructed entities prior to persistence, though entities detached across persistence contexts will not compare equal by business key `enquiryId`).

---

## 9. Service and API Findings

Inspected `EnquiryService.java`, `EnquiryController.java`, `EnquiryRequest.java`, `EnquiryResponse.java`, and `GlobalExceptionHandler.java`:

| ID | Check | Status | Evidence |
|---|---|---|---|
| F1 | Existing REST API contracts preserved | **PASS** | `POST /api/v1/enquiries` (`201 Created`) and `GET /api/v1/enquiries/{id}` (`200 OK` / `404 Not Found`) preserve `ApiResponse<EnquiryResponse>` payload structure. |
| F2 | In-memory storage replaced with database persistence | **PASS** | `git diff` confirms removal of in-memory `ConcurrentHashMap` from `EnquiryService` and replacement with `EnquiryRepository` persistence. |
| F3 | Transaction boundaries used appropriately | **PASS** | `@Transactional` on `submitEnquiry`; `@Transactional(readOnly = true)` on `getEnquiryById` and `getEnquiriesByCollege`. |
| F4 | Validation and error handling consistency | **FAIL** | 1) `EnquiryRequest.studentEmail` has `@NotBlank` and `@Email` but **no `@Size(max = 255)`**, allowing emails > 255 chars to pass Bean Validation and crash at DB insert against `VARCHAR(255)`.<br>2) `GlobalExceptionHandler` has no handler for `DataIntegrityViolationException`, so DB constraint or truncation failures fall through to the catch-all handler and return HTTP `500`. |
| F5 | College identifier normalization and validation consistency | **FAIL** | `EnquiryRequest.collegeId` enforces `@Pattern(regexp = "^[a-z0-9-]+$")` **before** `EnquiryService.submitEnquiry` calls `CollegeTenant.normalize()`, making normalization unreachable for uppercase/whitespace inputs. Conversely, `EnquiryService.getEnquiriesByCollege` calls `CollegeTenant.normalize()` without calling `CollegeTenant.isValid()`, silently querying invalid/blank identifiers. |
| F6 | API cross-college data isolation / leakage prevention | **FAIL** | `GET /api/v1/enquiries/{id}` calls `enquiryService.getEnquiryById(id)` → `enquiryRepository.findByEnquiryId(id)` with **no `collegeId` parameter or check**, enabling any caller with an `enquiryId` UUID to read another college's enquiry data (`studentName`, `studentEmail`, `question`, `collegeId`). |

**Duplicate Handling Observation:**
- `submitEnquiry` generates a new `UUID.randomUUID().toString()` per request and performs no idempotency/deduplication check for identical submissions, nor does it handle rare UUID constraint collisions gracefully.

---

## 10. Real MySQL Verification Results

| ID | Check | Status | Evidence |
|---|---|---|---|
| G1 | Connect to real MySQL 8 instance | **NOT VERIFIED** | Port check (`Test-NetConnection localhost:3306`) returned `TcpTestSucceeded: False`; no MySQL service/process running (`Get-Service *mysql*` / `Get-Process *mysql*` empty); Docker Engine pipe unavailable (`docker ps -a` failed to connect). |
| G2 | Run application against real MySQL 8 | **NOT VERIFIED** | Running the packaged JAR without MySQL failed on startup with `Communications link failure` / `Connection refused` inside `flywayInitializer`. |
| G3 | Verify Flyway migrations on real MySQL 8 | **NOT VERIFIED** | Not executed; Flyway has only run against H2 2.4.240 in `MODE=MySQL`. |
| G4 | Verify Hibernate `ddl-auto: validate` on real MySQL 8 | **NOT VERIFIED** | Not executed against `MySQLDialect` / MySQL 8 metadata. |
| G5 | Persistence across restart & college-scoped queries on real MySQL 8 | **NOT VERIFIED** | Not executed. H2 in-memory tests do **not** verify real MySQL compatibility or durability across JVM restarts. |

---

## 11. Test Coverage Findings

Inspected all 7 test classes (`27` total tests):

| ID | Check | Status | Evidence |
|---|---|---|---|
| H1 | Enquiry creation, retrieval, and H2 persistence tests | **PASS** | `EnquiryControllerTests` verifies `POST` → `201`, `POST` then `GET` round-trip, validation `400`, malformed JSON `400`, and `404` responses; `EnquiryPersistenceIntegrationTests` verifies `submitEnquiry` persists with `id` and `createdAt`. |
| H2 | Repository constraint and tenant-filtered query tests | **PASS** | `EnquiryRepositoryTests` tests `findByEnquiryId`, unique `enquiry_id` constraint (`DataIntegrityViolationException`), `findByCollegeId`, and `findByEnquiryIdAndCollegeId`. |
| H3 | Comprehensive test quality and isolation coverage | **FAIL** | Significant coverage and test-isolation gaps remain (detailed below). |

### Identified Test Gaps & Quality Issues
1. **Shared In-Memory H2 State Pollution:** `EnquiryControllerTests` is not `@Transactional` and commits `"mit-coe"` and `"stanford-eng"` rows into the shared H2 database (`DB_CLOSE_DELAY=-1`). Subsequent `@Transactional` tests (`EnquiryRepositoryTests`, `EnquiryPersistenceIntegrationTests`) were forced to weaken assertions to `hasSizeGreaterThanOrEqualTo(2)` / `hasSizeGreaterThanOrEqualTo(1)` instead of exact counts.
2. **Same-Transaction Persistence Illusion in Service Tests:** `EnquiryPersistenceIntegrationTests` is annotated `@Transactional`, meaning `enquiryRepository.findByEnquiryId(...)` executes inside the same transaction/EntityManager session as `submitEnquiry(...)` rather than verifying committed DB visibility after flush/clear or across separate transactions.
3. **Missing Cross-College Isolation API Test:** No test verifies that College B cannot retrieve College A's enquiry via `GET /api/v1/enquiries/{id}` (which currently fails in production code).
4. **Untested Repository & Entity Behaviors:** `updatedAt` update lifecycle, `existsByEnquiryId`, `countByCollegeId`, and `receivedAt` ordering are untested.
5. **Untested Boundary & Error Paths:** No test for `studentEmail` > 255 characters, `question` > 1000 characters, `collegeId` normalization in `EnquiryService`, HTTP `405 Method Not Allowed`, or `DataIntegrityViolationException` handling.
6. **No Real MySQL Testcontainers/Integration Profile:** Only H2 `MODE=MySQL` is tested.

---

## 12. Security and Multi-Tenancy Findings

Multi-college tenant isolation is a critical security boundary for this system (`docs/architecture.md`, `CollegeTenant.java`). The audit distinguishes these separate layers:

| Security Layer | Current Phase 2 State | Assessment |
|---|---|---|
| **Database-Level Filtering** | `college_id` column + indexes (`idx_enquiries_college_id`, `idx_enquiries_college_received`) + `findByCollegeId` / `findByEnquiryIdAndCollegeId`. | **Partial** — `findByEnquiryId` bypasses `college_id` and is actively used by `GET /api/v1/enquiries/{id}`. |
| **Tenant Identification** | `EnquiryRequest.collegeId` (client JSON body) and `CollegeTenant.TENANT_HEADER` (`X-College-Id`, defined but unused). | **Client-controlled** — treated as untrusted input. |
| **User Authentication** | Not implemented (planned for later phase). | **Absent** — all endpoints are unauthenticated. |
| **Tenant Membership Validation** | Not implemented (no `users`, `colleges`, or `college_memberships` tables exist yet). | **Absent** — any arbitrary `collegeId` matching `^[a-z0-9-]{2,50}$` is accepted. |
| **Authorization** | Not implemented. | **Absent**. |

### Key Security Findings
1. **Unscoped Direct Object Reference (IDOR-equivalent) on `GET /api/v1/enquiries/{id}`:** Knowing or guessing an `enquiryId` exposes another college's enquiry record (`studentName`, `studentEmail`, `question`, `collegeId`). Even before Phase 3/7 authentication, lookups should require tenant context (`findByEnquiryIdAndCollegeId`) so that repository-level tenant scoping is actually exercised end-to-end, while clearly documenting that client-supplied `collegeId` is not authorization.
2. **Unauthenticated Submission to Arbitrary `collegeId`:** `POST /api/v1/enquiries` allows anyone to insert records under any `collegeId` string without validating college existence or user membership.
3. **Unauthenticated `EnquiryService.getEnquiriesByCollege`:** Currently not exposed via `EnquiryController`, which prevents an unauthenticated dump of all enquiries for a college, but exposes a service-layer method that trusts an unverified `collegeId`.

---

## 13. Documentation Findings

Inspected `README.md` and `backend/README.md`:

| ID | Check | Status | Evidence |
|---|---|---|---|
| I1 | Prerequisites, Java version, MySQL Docker command, env vars, build/test/startup commands documented | **PASS** | `README.md` and `backend/README.md` accurately document Java 21, Spring Boot 4.1.1, `docker compose -f deployment/docker-compose.yml up -d [mysql]`, `DB_*` and `FLYWAY_ENABLED` env vars, `.\mvnw.cmd clean test`, `.\mvnw.cmd package`, `java -jar ...`, and `.\mvnw.cmd spring-boot:run`. |
| I2 | Accuracy and completeness of documentation claims | **FAIL** | 1) **`backend/README.md` (line 240)** falsely states: *"All repository queries enforce college scoping (`findByCollegeId`, `findByEnquiryIdAndCollegeId`)."* In reality, `EnquiryRepository` also defines unscoped `findByEnquiryId` and `existsByEnquiryId`, and `GET /api/v1/enquiries/{id}` uses `findByEnquiryId`.<br>2) **`README.md` (line 5)** states Phase 2 is *"implemented and verified"*, overstating verification before real MySQL 8 testing.<br>3) **`README.md` (line 36)** retains stale Phase 0/1 text: *"The repository currently contains the initial scaffold. Frontend and backend applications will be added incrementally."*<br>4) **Manual (non-Docker) MySQL setup omitted:** Neither README documents manual SQL commands (`CREATE DATABASE`, user creation, grants) for developers using a local MySQL installation instead of Docker, and `backend/README.md` does not reference copying `.env.example` to `.env`.<br>5) **Phase numbering inconsistency:** `README.md` lists MySQL in Phase 2 and Auth/Tenant isolation in Phase 7, whereas `CollegeTenant.java` Javadoc (lines 12, 19–21) refers to Spring Security + JWT claims as *"In Phase 2"*. |

---

## 14. Critical Issues

| Severity | Issue | Location | Impact |
|---|---|---|---|
| **CRITICAL** | **Real MySQL 8 verification not completed** | Runtime environment / MySQL 8 | Flyway migration, Hibernate `ddl-auto: validate` against `MySQLDialect`, descending index DDL, `TIMESTAMP` behavior, and restart durability are unverified on real MySQL 8. |
| **CRITICAL (Security)** | **Cross-college enquiry lookup via `GET /api/v1/enquiries/{id}`** | `EnquiryController.java#L53-L57`, `EnquiryService.java#L70-L78`, `EnquiryRepository.java#L20` | Bypasses `findByEnquiryIdAndCollegeId`; leaks student PII and enquiry contents across college boundaries given any `enquiryId`. |
| **HIGH** | **Unbounded `studentEmail` DTO vs `VARCHAR(255)` + unhandled `DataIntegrityViolationException`** | `EnquiryRequest.java#L23-L25`, `GlobalExceptionHandler.java` | Valid-format emails > 255 chars pass Bean Validation and trigger unhandled HTTP `500` database exceptions. |
| **HIGH** | **Silent fallback defaults on missing DB environment variables** | `backend/src/main/resources/application.yaml#L9-L11` | Missing `DB_PASSWORD` / `DB_HOST` / `DB_USERNAME` silently fall back to local placeholder credentials (`change_me_local_only`) instead of failing fast with an explicit configuration error. |
| **MEDIUM** | **Misleading documentation claims** | `README.md#L5,L36`, `backend/README.md#L240` | Claims all repository queries enforce college scoping and that Phase 2 is verified, creating false assurance during review. |
| **MEDIUM** | **Test pollution & missing persistence/isolation test assertions** | `EnquiryRepositoryTests.java`, `EnquiryPersistenceIntegrationTests.java` | Shared H2 state leaks between test classes; `updatedAt`, `studentEmail` max-length, `EntityManager.clear()`, and cross-college lookup isolation are untested. |

---

## 15. Recommended Fixes

1. **Execute Full Real MySQL 8 Verification (Blocker):**
   - Start MySQL 8.4 (`docker compose -f deployment/docker-compose.yml up -d mysql` or a local MySQL 8 instance), run the packaged JAR against MySQL, confirm Flyway `V1` and Hibernate `validate` succeed, create and retrieve an enquiry via HTTP, restart the app, verify data durability and college-scoped queries, and clean up test rows.
   - Consider adding a MySQL Testcontainers test profile or CI job so MySQL compatibility is continuously verified.
2. **Enforce Tenant Scoping on All Enquiry Operations:**
   - Replace/deprecate unscoped `findByEnquiryId` in `EnquiryService.getEnquiryById` (require `collegeId` and use `findByEnquiryIdAndCollegeId`), and document clearly until Phase 3/7 authentication replaces client-supplied `collegeId` with a server-verified principal/tenant claim.
   - Avoid returning unfiltered cross-tenant records on any HTTP endpoint.
3. **Fix Validation & Database Exception Handling:**
   - Add `@Size(max = 255, message = "Student email must not exceed 255 characters")` to `EnquiryRequest.studentEmail`.
   - Add a `@ExceptionHandler(DataIntegrityViolationException.class)` in `GlobalExceptionHandler` returning a sanitized HTTP `400` or `409` `ApiResponse` without leaking SQL details.
   - Align `CollegeTenant.normalize()` / `CollegeTenant.isValid()` usage between `EnquiryRequest`, `submitEnquiry`, and `getEnquiriesByCollege`.
4. **Harden Configuration & Schema Details:**
   - Separate local-dev defaults into a `local`/`dev` Spring profile (`application-local.yaml`) so production/default profile fails fast if `DB_HOST`, `DB_NAME`, `DB_USERNAME`, or `DB_PASSWORD` are unset.
   - Review `spring.flyway.baseline-on-migrate: true` (disable by default unless explicitly required).
   - Consider `DATETIME(6)` (or `TIMESTAMP(6)`) for `received_at`, `created_at`, `updated_at` in a future migration (or before `V1` is frozen/released) to preserve `Instant` microsecond precision and avoid Y2038 limits, and add `ON UPDATE CURRENT_TIMESTAMP` if direct SQL updates are expected.
5. **Strengthen Automated Tests:**
   - Isolate test data (unique college IDs per test or clean-up/DirtiesContext) and replace `hasSizeGreaterThanOrEqualTo(...)` with exact size assertions.
   - Flush and clear `EntityManager` (or use `TransactionTemplate`) in persistence tests; add tests for `updatedAt`, `studentEmail` > 255 chars, `countByCollegeId`, `existsByEnquiryId`, and cross-college lookup rejection.
   - Replace deprecated `JsonNode.asText()` in `EnquiryControllerTests` with `asString()` (Jackson 3).
6. **Correct Documentation:**
   - Update `backend/README.md` to accurately reflect which repository/API paths enforce `collegeId` filtering, add manual MySQL DB/user setup steps, and align `README.md` status/getting-started text and `CollegeTenant.java` phase references.

---

## 16. Final Phase 2 Verdict

**Verdict: NOT APPROVED**

**Decision Rationale:**
Although the codebase compiles cleanly, passes all 27 automated H2 tests, and establishes a clean JPA/Flyway foundation, **Phase 2 cannot be approved** because:
1. **Real MySQL 8 verification (`NOT VERIFIED`) is a critical requirement** that could not be verified in this environment—H2 `MODE=MySQL` is not proof of real MySQL 8 compatibility.
2. **Critical tenant-scoping, validation, and error-handling gaps (`FAIL`)** exist in the current implementation—most notably `GET /api/v1/enquiries/{id}` querying `findByEnquiryId` without `collegeId` scoping, missing `@Size(max = 255)` on `studentEmail` paired with unhandled `DataIntegrityViolationException`, and inaccurate documentation claiming full repository college scoping.
