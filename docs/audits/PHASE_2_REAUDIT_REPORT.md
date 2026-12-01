# Phase 2 Re-Audit Report: Database and Persistence

**Project:** AI College Enquiry Assistant (`ai-college-enquiry-assistant`)  
**Re-Audit Scope:** Independent, Read-Only Verification of Phase 2 Remediation (`docs/audits/PHASE_2_AUDIT_REPORT.md` and `docs/audits/PHASE_2_REMEDIATION_REPORT.md`)  
**Date:** 2026-11-30  
**Runtime Environment:** Windows, OpenJDK `21.0.11+10-LTS`, Spring Boot `4.1.1`, H2 `2.4.240` (`MODE=MySQL`)  
**Final Verdict:** **APPROVED FOR MYSQL VERIFICATION**

---

## 1. Executive Summary

An independent, strictly read-only re-audit was performed against the remediated Phase 2 codebase, configuration, tests, build artifacts, Git working tree, and documentation.

All **7 `FAIL` findings** from the original Phase 2 audit (`C11`, `E3`, `F4`, `F5`, `F6`, `H3`, `I2`) have been **independently verified as resolved (`PASS`)**:
- Production/default configuration (`application.yaml`) contains zero hardcoded credential defaults and fails fast via `DatabaseConfigValidator` (`META-INF/spring.factories`) on Spring Boot `4.1.1`.
- Unscoped repository lookup methods (`findByEnquiryId`, `existsByEnquiryId`) have been removed; `GET /api/v1/enquiries/{id}` requires `X-College-Id` and enforces `findByEnquiryIdAndCollegeId`, returning `404` on mismatched or non-existent IDs without disclosing cross-tenant existence.
- `EnquiryRequest.studentEmail` enforces `@Size(max = 255)`, `CollegeTenant.requireValid(...)` centralizes normalization/validation, and `GlobalExceptionHandler` handles `DataIntegrityViolationException` (`409`), `InvalidTenantException` (`400`), and `MissingRequestHeaderException` (`400`) without leaking SQL or schema details.
- Automated tests (`45/45` passing in both `.\mvnw.cmd clean test` and `.\mvnw.cmd package`, `0` compiler deprecation warnings) are cleanly isolated (`@BeforeEach` cleanup, exact size assertions, `EntityManager.clear()`, `updatedAt`, cross-college API/service checks, and validator/exception handler tests).
- Documentation accurately distinguishes Phase 2 scoping from Phase 3+ authentication/authorization and explicitly marks real MySQL 8 execution as pending.

**Real MySQL 8 verification (`G1`–`G5`) remains `NOT VERIFIED`** because no MySQL 8 server or running Docker daemon is available in this environment (`localhost:3306` connection refused; Docker Engine pipe unavailable). Phase 2 **cannot** be marked fully approved until live MySQL 8 verification succeeds.

---

## 2. Independent Verification of Remediation Findings

| ID | Original Finding | Remediation Implemented | Independent Verification Evidence | Status |
|---|---|---|---|---|
| `C11` | Silent fallback defaults (`localhost`, `college_app`, `change_me_local_only`) on missing DB env vars | Removed credential defaults from `application.yaml`; isolated local defaults in `application-local.yaml`; added `DatabaseConfigValidator` registered in `META-INF/spring.factories`. | Inspected `application.yaml` (lines 8–19), `application-local.yaml` (lines 1–7), `spring.factories` (line 1), and `DatabaseConfigValidator.java`. Executed `java -jar target/college-enquiry-assistant-0.0.1-SNAPSHOT.jar` with no env vars: exited `1` immediately with `IllegalStateException: Missing required database environment variable(s): DB_HOST, DB_NAME, DB_USERNAME, DB_PASSWORD...`. Executed with `--spring.profiles.active=local`: loaded `"local"` profile and proceeded to `flywayInitializer` (failing only on `Communications link failure` because MySQL is not running). | **PASS** |
| `E3` | Unscoped `EnquiryRepository` methods (`findByEnquiryId`, `existsByEnquiryId`) and unused `findByEnquiryIdAndCollegeId` | Removed `findByEnquiryId` and `existsByEnquiryId`; added `existsByEnquiryIdAndCollegeId`; wired `findByEnquiryIdAndCollegeId` into `EnquiryService`. | Inspected `EnquiryRepository.java` (lines 16–37): all 4 custom methods require `collegeId`. Inspected `EnquiryService.java` (lines 45–102): all lookups use `findByEnquiryIdAndCollegeId` or `findByCollegeId`. | **PASS** |
| `F6` | `GET /api/v1/enquiries/{id}` retrieved enquiries across colleges without `collegeId` | Updated `EnquiryController.getEnquiry` to accept `X-College-Id` and pass it to `EnquiryService.getEnquiryById(id, collegeId)`. | Inspected `EnquiryController.java` (lines 59–65) and `EnquiryService.java` (lines 78–87). Verified in `EnquiryControllerTests` (`shouldReturnNotFoundWhenAccessingEnquiryFromDifferentCollege`, `shouldRejectMissingOrInvalidCollegeHeaderOnGetEnquiry`) and `EnquiryPersistenceIntegrationTests`. Missing/invalid header returns `400`; mismatched college returns `404` with identical message (`Enquiry not found with ID: ...`) and null `data`. Documented as temporary context only (not authentication). | **PASS** |
| `F4` | Missing `@Size(max = 255)` on `studentEmail` and unhandled `DataIntegrityViolationException` | Added `@Size(max = 255)` on `EnquiryRequest.studentEmail`; added `@ExceptionHandler` for `DataIntegrityViolationException`, `InvalidTenantException`, and `MissingRequestHeaderException` in `GlobalExceptionHandler`. | Inspected `EnquiryRequest.java` (lines 23–26) and `GlobalExceptionHandler.java` (lines 90–121). Verified `EnquiryControllerTests.shouldRejectStudentEmailLongerThan255Characters` (`400`) and `GlobalExceptionHandlerTests.shouldHandleDataIntegrityViolationWithoutLeakingSqlDetails` (`409` with `success: false` and zero SQL/table/constraint strings). | **PASS** |
| `F5` | Inconsistent `collegeId` normalization & validation | Centralized `CollegeTenant.requireValid(String)` and invoked it in all `EnquiryService` methods. | Inspected `CollegeTenant.java` (lines 61–71) and `EnquiryService.java` (lines 46, 79, 97). Verified in `CollegeTenantTests` and `EnquiryPersistenceIntegrationTests`. *(Minor symmetry note in Section 5.)* | **PASS** |
| `H3` | Shared H2 test pollution, weakened assertions (`>=`), missing `EntityManager.clear()`, `updatedAt`, and cross-college tests | Added `@BeforeEach` DB cleanup, exact counts (`hasSize(2)`, `hasSize(1)`), `EntityManager.clear()`, `updatedAt` check, cross-college API/service tests, `studentEmail > 255` test, `GlobalExceptionHandlerTests`, and `DatabaseConfigValidatorTests`. Fixed deprecated `JsonNode.asText()`. | Inspected all test files (`45` tests total). Confirmed `EntityManager.clear()` in `EnquiryRepositoryTests` (lines 35, 58, 98, 103, 144), removed class-level `@Transactional` in `EnquiryPersistenceIntegrationTests`, exact size assertions across tests, and zero `javac` deprecation warnings during build. | **PASS** |
| `I2` | Inaccurate documentation claims & missing manual MySQL setup | Updated `README.md`, `backend/README.md`, `docs/database-design.md`, and Javadoc in `CollegeTenant`, `EnquiryRepository`, `EnquiryService`, `EnquiryController`. | Inspected `README.md` (lines 5, 36), `backend/README.md` (lines 14–27, 78–108, 224–276), and `docs/database-design.md` (lines 3–5). Verified premature `"verified"` and stale `"initial scaffold"` claims are removed, unscoped-query claim is corrected, manual MySQL 8 SQL setup is documented, and real MySQL 8 is explicitly marked pending / not verified. | **PASS** |

---

## 3. Verification Command Results

All commands were executed independently from the workspace during this re-audit:

| Command | Result | Details |
|---|---|---|
| `.\mvnw.cmd clean test` | **PASS** | Exit code `0` (`01:07 min`). **45 tests run, 0 failures, 0 errors, 0 skipped.** Zero `javac` deprecation warnings. |
| `.\mvnw.cmd package` | **PASS** | Exit code `0` (`01:00 min`). **45 tests run, 0 failures, 0 errors, 0 skipped.** Repackaged `backend/target/college-enquiry-assistant-0.0.1-SNAPSHOT.jar`. |
| `git diff --check` | **PASS** | Exit code `0` (no whitespace errors; standard Git CRLF/LF warnings on Windows). |
| `java -jar target/college-enquiry-assistant-0.0.1-SNAPSHOT.jar` (no env vars) | **PASS** | Exited `1` immediately in `DatabaseConfigValidator.validate` with `IllegalStateException` listing missing `DB_HOST, DB_NAME, DB_USERNAME, DB_PASSWORD`. |
| `java -jar ... --spring.profiles.active=local` | **PASS (Config)** | Activated `"local"` profile, bypassed env-var check, resolved `application-local.yaml`, and attempted MySQL connection at `localhost:3306` (failing with `Communications link failure` since MySQL is down). |

### Per-Class Test Verification (`45/45` Passed)

| Test Class | Run | Passed | Failed | Skipped |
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

## 4. Real MySQL 8 Verification Status

| ID | Verification Item | Status | Evidence |
|---|---|---|---|
| `G1` | Connect to real MySQL 8 instance | **NOT VERIFIED** | `Test-NetConnection localhost -Port 3306` → `TcpTestSucceeded: False`; `Get-Service *mysql*` empty; `docker ps -a` failed to connect to Docker Engine pipe. |
| `G2` | Run application against real MySQL 8 | **NOT VERIFIED** | No live MySQL 8 instance available. |
| `G3` | Verify Flyway `V1` migration on real MySQL 8 | **NOT VERIFIED** | Executed on H2 `2.4.240` `MODE=MySQL` only. |
| `G4` | Verify Hibernate `ddl-auto: validate` on real MySQL 8 | **NOT VERIFIED** | Executed against `H2Dialect` only; `MySQLDialect` schema validation unverified. |
| `G5` | Create, retrieve, restart persistence, and cross-college isolation on real MySQL 8 | **NOT VERIFIED** | Requires live MySQL 8 instance. |

---

## 5. Remaining Issues & Observations

### Blocking for Final Phase 2 Sign-Off
1. **Live MySQL 8 Execution (`G1`–`G5`, `NOT VERIFIED`):** Must run against a real MySQL 8 instance to confirm Flyway `V1__create_enquiries_table.sql`, Hibernate `ddl-auto: validate`, `POST`/`GET` round-trip, restart durability, and tenant-scoped queries.

### Non-Blocking Minor Observations & Deferred Scope
1. **Phase 3+ Authentication & Authorization (Out of Scope for Phase 2):** Client-supplied `collegeId` (`X-College-Id` header and `EnquiryRequest.collegeId`) is requested tenant context only—not authentication, membership verification, or authorization. Secure multi-tenancy is deferred to Phase 3+.
2. **Minor Input Symmetry (`POST` vs `GET`):** `EnquiryRequest.collegeId` enforces `@Pattern(regexp = "^[a-z0-9-]+$")` on `POST` (rejecting uppercase/whitespace), while `GET /api/v1/enquiries/{id}` uses `CollegeTenant.requireValid` (which trims and lowercases before pattern matching). Both prevent invalid identifiers safely.
3. **`V1` `TIMESTAMP` & `updated_at` Precision:** `V1__create_enquiries_table.sql` uses `TIMESTAMP` (seconds precision, Y2038 upper bound) without `ON UPDATE CURRENT_TIMESTAMP` (handled by Hibernate `@UpdateTimestamp` in JPA). Acceptable for Phase 2; `DATETIME(6)` can be evaluated in future migrations if needed.
4. **H2 Compatibility Warning:** Flyway `12.4.0` logs a warning that H2 `2.4.240` is newer than its latest verified H2 version (`2.3.232`). All tests pass, and this affects test scope only.
5. **Working Tree State:** Phase 2 changes remain uncommitted (`MM`/`M`/`A`/`AM`/`??`), per audit/remediation rules.

---

## 6. Final Verdict & Recommendation

**Final Verdict: APPROVED FOR MYSQL VERIFICATION**

**Rationale:**
All code, configuration, tenant-scoping, validation, exception-handling, test-isolation, and documentation issues from the initial Phase 2 audit have been verified as resolved (`45/45` H2 tests passing, `.\mvnw.cmd package` succeeding, `git diff --check` clean, and `DatabaseConfigValidator` confirmed active in Spring Boot `4.1.1`). Because no real MySQL 8 instance is available in the environment, Phase 2 is **not** yet fully approved; it is approved to proceed directly to live **MySQL 8 verification** (start MySQL 8.4, run the packaged JAR with `--spring.profiles.active=local` or explicit `DB_*` env vars, verify Flyway `V1`, Hibernate `validate`, `POST`/`GET` with `X-College-Id`, restart durability, and cross-college `404` behavior) prior to final Phase 2 sign-off.
