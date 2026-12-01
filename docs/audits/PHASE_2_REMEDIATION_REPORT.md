# Phase 2 Remediation Report: Database and Persistence

**Project:** AI College Enquiry Assistant (`ai-college-enquiry-assistant`)  
**Scope:** Controlled Remediation of Phase 2 Audit Findings (`docs/audits/PHASE_2_AUDIT_REPORT.md`)  
**Date:** 2026-11-30  
**Build & Test Verification:** `.\mvnw.cmd clean test` and `.\mvnw.cmd package` — **45/45 tests passing on H2**  
**Real MySQL 8 Verification:** **NOT VERIFIED** (MySQL 8 server and Docker daemon unavailable in environment)  
**Final Recommendation:** **READY FOR RE-AUDIT (CODE & H2 TESTS PASS; LIVE MYSQL 8 VERIFICATION REQUIRED BEFORE FINAL APPROVAL)**

---

## 1. Original Audit Findings & Remediation Status

The independent Phase 2 audit (`docs/audits/PHASE_2_AUDIT_REPORT.md`) issued a **NOT APPROVED** verdict with 7 `FAIL` items and 5 `NOT VERIFIED` items. Below is the status of every original finding after remediation:

| Original Finding | Severity | Remediation Status | Evidence |
|---|---|---|---|
| `C11`: Silent fallback defaults (`localhost`, `college_app`, `change_me_local_only`) on missing DB env vars | **HIGH** | **PASS** | Removed credential defaults from `application.yaml`, moved local defaults to `application-local.yaml`, and added `DatabaseConfigValidator`. Verified via `java -jar` failing fast with `IllegalStateException` listing missing `DB_HOST, DB_NAME, DB_USERNAME, DB_PASSWORD`. |
| `E3`: Unscoped repository methods (`findByEnquiryId`, `existsByEnquiryId`) and unused `findByEnquiryIdAndCollegeId` | **CRITICAL** | **PASS** | Removed `findByEnquiryId` and `existsByEnquiryId` from `EnquiryRepository`; replaced with `existsByEnquiryIdAndCollegeId` and wired `findByEnquiryIdAndCollegeId` into `EnquiryService.getEnquiryById`. |
| `F6`: Cross-college enquiry lookup via `GET /api/v1/enquiries/{id}` without `collegeId` scope | **CRITICAL (Security)** | **PASS (Phase 2 Scoping)** | Updated `GET /api/v1/enquiries/{id}` to require `X-College-Id` header context, routed through `EnquiryService.getEnquiryById(id, collegeId)` → `findByEnquiryIdAndCollegeId`. Cross-college requests return `404 Not Found` (`Enquiry not found with ID: ...`); missing/invalid header returns `400 Bad Request`. *(Note: Client-supplied `collegeId` remains temporary Phase 2 context, not server-side authorization; see Section 9.)* |
| `F4`: Missing `@Size(max = 255)` on `EnquiryRequest.studentEmail` & unhandled `DataIntegrityViolationException` | **HIGH** | **PASS** | Added `@Size(max = 255)` to `EnquiryRequest.studentEmail` and added `@ExceptionHandler(DataIntegrityViolationException.class)` (plus `InvalidTenantException` and `MissingRequestHeaderException`) in `GlobalExceptionHandler` returning `409 Conflict` with zero SQL/schema leakage. |
| `F5`: Inconsistent `collegeId` normalization/validation across DTO and service | **MEDIUM** | **PASS** | Centralized `CollegeTenant.requireValid(String)` (trim, lowercase, regex `^[a-z0-9-]{2,50}$`) and applied uniformly in `EnquiryService.submitEnquiry`, `getEnquiryById`, and `getEnquiriesByCollege`. |
| `H3`: Shared H2 test state pollution and missing persistence/isolation/error-handling tests | **MEDIUM** | **PASS** | Added `@BeforeEach` cleanup across DB tests, removed `hasSizeGreaterThanOrEqualTo` weakened assertions, added `EntityManager.clear()`, `updatedAt`, cross-college API/service lookup, `studentEmail > 255`, `DataIntegrityViolationException` leak-prevention, and `DatabaseConfigValidator` tests (`27` → `45` tests). Fixed Jackson 3 `asText()` deprecation warning in `EnquiryControllerTests`. |
| `I2`: Inaccurate documentation claims in `README.md`, `backend/README.md`, `CollegeTenant.java`, `docs/database-design.md` | **MEDIUM** | **PASS** | Updated docs to accurately reflect Phase 2 scoping, temporary tenant-context security limitations, fail-fast DB env vars, `local` profile usage, manual MySQL 8 setup SQL, and pending MySQL 8 runtime verification. Removed premature "verified" and stale "initial scaffold" wording. |
| `G1`–`G5`: Real MySQL 8 connection, Flyway execution, Hibernate `validate`, CRUD, and restart durability | **CRITICAL** | **NOT VERIFIED** | Port `localhost:3306` unreachable (`TcpTestSucceeded: False`), no MySQL service running, Docker Engine daemon not running. |

---

## 2. Changes Implemented

1. **Database Configuration & Fail-Fast Validation:**
   - Removed default DB host, DB name, username, password, and `useSSL=false` fallback from `backend/src/main/resources/application.yaml`; set `spring.flyway.baseline-on-migrate: false`.
   - Added `backend/src/main/resources/application-local.yaml` containing convenient local development defaults matching `deployment/docker-compose.yml`.
   - Implemented `DatabaseConfigValidator` (`ApplicationListener<ApplicationEnvironmentPreparedEvent>` registered via `META-INF/spring.factories`) to fail fast with an explicit error listing missing `DB_HOST`, `DB_NAME`, `DB_USERNAME`, and `DB_PASSWORD` when starting without `local`/`test` profiles or an H2 datasource.
2. **Tenant-Scoped Enquiry Retrieval & Centralized Validation:**
   - Removed unscoped `findByEnquiryId` and `existsByEnquiryId` from `EnquiryRepository`; added `existsByEnquiryIdAndCollegeId`.
   - Added `InvalidTenantException` and `CollegeTenant.requireValid(String)` to centralize blank-check, trimming/lowercasing, and pattern validation (`^[a-z0-9-]{2,50}$`).
   - Updated `EnquiryService.getEnquiryById(String enquiryId, String collegeId)` to require valid college context and query `findByEnquiryIdAndCollegeId`, returning `ResourceNotFoundException` (`404`) when missing or belonging to a different college.
   - Updated `EnquiryController.getEnquiry` to read `X-College-Id` (`CollegeTenant.TENANT_HEADER`) and pass it to `EnquiryService`.
3. **DTO Validation & Exception Handling:**
   - Added `@Size(max = 255)` on `EnquiryRequest.studentEmail` to match `student_email VARCHAR(255) NOT NULL`.
   - Updated `GlobalExceptionHandler` to handle `InvalidTenantException` (`400`), `MissingRequestHeaderException` (`400`), and `DataIntegrityViolationException` (`409`) without exposing SQL statements, table/constraint names, or internal messages.
4. **POM Cleanup & Deprecation Fix:**
   - Removed redundant explicit `flyway-core` declaration in `backend/pom.xml` (managed transitively by `spring-boot-starter-flyway`).
   - Replaced deprecated `JsonNode.asText()` with `asString()` in `EnquiryControllerTests`.
5. **Documentation Updates:**
   - Updated `README.md`, `backend/README.md`, `docs/database-design.md`, and Javadoc in `CollegeTenant.java`, `EnquiryRepository.java`, `EnquiryService.java`, and `EnquiryController.java`.

---

## 3. Files Modified & Added

### Modified Existing Files
- `README.md`
- `backend/README.md`
- `backend/pom.xml`
- `backend/src/main/java/com/college/enquiry/controller/EnquiryController.java`
- `backend/src/main/java/com/college/enquiry/dto/EnquiryRequest.java`
- `backend/src/main/java/com/college/enquiry/exception/GlobalExceptionHandler.java`
- `backend/src/main/java/com/college/enquiry/repository/EnquiryRepository.java`
- `backend/src/main/java/com/college/enquiry/service/EnquiryService.java`
- `backend/src/main/java/com/college/enquiry/tenant/CollegeTenant.java`
- `backend/src/main/resources/application.yaml`
- `backend/src/test/java/com/college/enquiry/controller/EnquiryControllerTests.java`
- `backend/src/test/java/com/college/enquiry/repository/EnquiryRepositoryTests.java`
- `backend/src/test/java/com/college/enquiry/service/EnquiryPersistenceIntegrationTests.java`
- `backend/src/test/java/com/college/enquiry/tenant/CollegeTenantTests.java`
- `docs/database-design.md`

### Added Files (Remediation)
- `backend/src/main/java/com/college/enquiry/config/DatabaseConfigValidator.java`
- `backend/src/main/java/com/college/enquiry/exception/InvalidTenantException.java`
- `backend/src/main/resources/META-INF/spring.factories`
- `backend/src/main/resources/application-local.yaml`
- `backend/src/test/java/com/college/enquiry/config/DatabaseConfigValidatorTests.java`
- `backend/src/test/java/com/college/enquiry/exception/GlobalExceptionHandlerTests.java`
- `docs/audits/PHASE_2_REMEDIATION_REPORT.md`

---

## 4. Tests Added & Improved

| Test Class | Additions / Improvements |
|---|---|
| `DatabaseConfigValidatorTests` *(new, 4 tests)* | Missing env vars fail-fast check, `DB_URL` with missing credentials check, valid env vars pass, `local` profile & H2 datasource skip check. |
| `GlobalExceptionHandlerTests` *(new, 3 tests)* | `DataIntegrityViolationException` returns `409 Conflict` with zero SQL/table/constraint leakage; `MissingRequestHeaderException` returns `400`; generic exception hides internal messages. |
| `EnquiryRepositoryTests` *(4 tests)* | Added `@BeforeEach` DB cleanup, `EntityManager.clear()` full field-mapping verification, `updatedAt` modification check, `countByCollegeId`, `existsByEnquiryIdAndCollegeId`, and exact size assertions (`hasSize(2)`, `hasSize(1)`). |
| `EnquiryPersistenceIntegrationTests` *(3 tests)* | Added `@BeforeEach` cleanup, removed class-level `@Transactional` so `submitEnquiry` commits before verification, verified cross-college lookup throws `ResourceNotFoundException`, blank/invalid `collegeId` throws `InvalidTenantException`, and `getEnquiriesByCollege` normalizes and isolates cleanly with exact counts. |
| `EnquiryControllerTests` *(9 tests)* | Added `@BeforeEach` cleanup, `X-College-Id` on `GET /api/v1/enquiries/{id}`, cross-college `404` non-disclosure test, missing/invalid `X-College-Id` `400` test, and `studentEmail` > 255 characters `400` validation test. |
| `CollegeTenantTests` *(17 tests)* | Added `requireValid` coverage for valid normalization and `InvalidTenantException` on null/blank/invalid IDs. |

---

## 5. Tests Executed

1. `.\mvnw.cmd clean test` (from `backend/`): **PASS** (`01:01 min`, exit code `0`)
2. `.\mvnw.cmd package` (from `backend/`): **PASS** (`54.593 s`, exit code `0`)
3. `java -jar target/college-enquiry-assistant-0.0.1-SNAPSHOT.jar` (no env vars, default profile): **PASS (Expected Fail-Fast)** — exited `1` immediately with `IllegalStateException: Missing required database environment variable(s): DB_HOST, DB_NAME, DB_USERNAME, DB_PASSWORD...`
4. `git diff --check`: **PASS** (exit code `0`, zero whitespace issues)

---

## 6. Test Results

**Total Tests Executed:** `45`  
**Passed:** `45` | **Failed:** `0` | **Errors:** `0` | **Skipped:** `0`

| Test Class | Tests Run | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| `CollegeEnquiryAssistantApplicationTests` | 1 | 1 | 0 | 0 |
| `DatabaseConfigValidatorTests` | 4 | 4 | 0 | 0 |
| `EnquiryControllerTests` | 9 | 9 | 0 | 0 |
| `HealthControllerTests` | 2 | 2 | 0 | 0 |
| `ApiResponseSerializationTests` | 2 | 2 | 0 | 0 |
| `GlobalExceptionHandlerTests` | 3 | 3 | 0 | 0 |
| `EnquiryRepositoryTests` | 4 | 4 | 0 | 0 |
| `EnquiryPersistenceIntegrationTests` | 3 | 3 | 0 | 0 |
| `CollegeTenantTests` | 17 | 17 | 0 | 0 |
| **Total** | **45** | **45** | **0** | **0** |

---

## 7. Remaining Failures

- **None** in automated H2 unit/integration tests (`0` failures, `0` errors).

---

## 8. MySQL Verification Status

**Status: `NOT VERIFIED`**

- `Test-NetConnection localhost -Port 3306` returned `TcpTestSucceeded: False`.
- `Get-Service *mysql*` found no MySQL server service.
- `docker ps -a` failed to connect to Docker Engine (`npipe:////./pipe/dockerDesktopLinuxEngine` unavailable).
- H2 `MODE=MySQL` is **not** equivalent to MySQL 8 and does not verify MySQL 8 DDL, `TIMESTAMP` handling, Flyway execution on MySQL, Hibernate `ddl-auto: validate` against `MySQLDialect`, or persistence across application restarts.

---

## 9. Security Limitations

- **No Authentication or Authorization (Deferred to Phase 3+):** `POST /api/v1/enquiries` and `GET /api/v1/enquiries/{id}` accept client-supplied `collegeId` (JSON body / `X-College-Id` header) without user authentication, JWT validation, or server-side college membership checks.
- **Scoping ≠ Security:** Requiring `X-College-Id` and querying `findByEnquiryIdAndCollegeId` enforces database-level query scoping and prevents accidental/blind UUID lookup across colleges, but **secure multi-tenancy is NOT complete** because a client can still supply any `collegeId` string.
- **No `colleges` Foreign Key:** Arbitrary valid-format `collegeId` values (`^[a-z0-9-]{2,50}$`) can still be submitted until the `colleges` table and membership model are introduced.

---

## 10. Remaining NOT VERIFIED Items

| ID | Item | Status | Reason |
|---|---|---|---|
| `G1` | Connect to real MySQL 8 instance | **NOT VERIFIED** | No MySQL 8 server or Docker daemon available |
| `G2` | Run application against real MySQL 8 | **NOT VERIFIED** | Same as above |
| `G3` | Verify Flyway `V1` migration on real MySQL 8 | **NOT VERIFIED** | Same as above |
| `G4` | Verify Hibernate `ddl-auto: validate` on real MySQL 8 | **NOT VERIFIED** | Same as above |
| `G5` | Create, retrieve, restart persistence, and tenant-scoped query check on real MySQL 8 | **NOT VERIFIED** | Same as above |

---

## 11. Final Recommendation

- All code, configuration, validation, exception-handling, test-isolation, and documentation defects identified in the Phase 2 audit have been **remediated and verified** against H2 (`45/45` passing) and `java -jar` fail-fast startup validation.
- **Before final Phase 2 sign-off**, start a real MySQL 8.4 instance (`docker compose -f deployment/docker-compose.yml up -d mysql` or local MySQL 8), run the application against it using `--spring.profiles.active=local` (or explicit `DB_*` env vars), verify Flyway `V1`, Hibernate `ddl-auto: validate`, `POST`/`GET` round-trip with `X-College-Id`, restart durability, and cross-college `404` isolation, then conduct the follow-up independent audit.
