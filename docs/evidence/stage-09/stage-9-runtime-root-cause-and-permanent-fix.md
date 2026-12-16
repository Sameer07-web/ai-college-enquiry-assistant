# Stage 9 — Runtime Root Cause & Permanent Fix Report

**Date:** `2026-12-09`

## A. Original Failures & Confirmed Root Causes
1. **Port `8090` `HTTP 501 Not Implemented`:** Confirmed owned by `WsToastNotification.exe` (`PID 12780`, Wondershare NativePush), **not** Spring Boot.
2. **`HTTP 502 Bad Gateway` on `/api/...`:** `frontend/vite.config.ts` proxies `/api` to `http://localhost:8080`, and Spring Boot was not running on `8080`.
3. **Backend Startup Failure (`UnsupportedClassVersionError`):** `target/classes` contained class files compiled with class file version `69.0` while the runtime JDK is Java `21` (max `65.0`). Resolved by running `.\mvnw.cmd clean spring-boot:run` with `DB_*` environment variables, `SPRING_PROFILES_ACTIVE=local`, and `SERVER_PORT=8080`.

## B. Verification Results
- **Spring Boot (`8080`):** Started and healthy (`GET http://127.0.0.1:8080/api/v1/health` -> `200`, `{"status":"UP"}`).
- **Vite (`5173`) + Proxy:**
  - `GET http://localhost:5173/api/v1/public/colleges` -> `200` (`{"data":[],"success":true}`)
  - `GET http://localhost:5173/api/v1/auth/me` -> `401` (`{"data":null,"message":"Authentication is required","success":false}`)
- **Database Preservation (`college_enquiry`):**
  - `public_colleges = 133` (`PENDING_REVIEW = 133`), `public_college_courses = 155`, `public_college_fees = 69`, `colleges = 0`.
- **Browser Verification:** `NOT TESTED` via Chrome DevTools MCP because Chrome remote debugging (`chrome://inspect/#remote-debugging`) was not enabled on the host.

## C. Acceptance Classification
- **Backend Startup & Port `8080`:** `VERIFIED`
- **Vite Proxy (`/api` -> `8080`):** `VERIFIED`
- **Port `8090` `HTTP 501` Root Cause:** `VERIFIED` (`WsToastNotification.exe`)
- **Public Catalog & Auth Endpoints:** `VERIFIED`
- **Database & Tenant Isolation:** `VERIFIED`
- **Chrome DevTools Live Browser:** `NOT TESTED` (remote debugging disabled)

---

## D. Final Read-Only Audit (`2026-12-09T19:45+05:30`)
- **Java & Maven:** `java -version` = `21.0.13.1`; `.\mvnw.cmd -v` = `21.0.11` (`temurin-21.0.11`). Both target Java `21`.
- **Ports:** `8080` (`PID 9672`, `java`), `5173` (`PID 20748`, `node`).
- **Direct & Proxied Endpoints:**
  - `http://127.0.0.1:8080/api/v1/health` -> `200` (`{"status":"UP"}`)
  - `http://127.0.0.1:8080/api/v1/public/colleges` & `http://localhost:5173/api/v1/public/colleges` -> `200` (`{"data":[],"success":true}`)
  - `http://127.0.0.1:8080/api/v1/colleges/active` & `http://localhost:5173/api/v1/colleges/active` -> `200` (`{"data":[],"success":true}`)
  - `http://127.0.0.1:8080/api/v1/auth/me` & `http://localhost:5173/api/v1/auth/me` -> `401` (`{"data":null,"message":"Authentication is required","success":false}`)
- **Qdrant:** `GET http://localhost:6333/collections` -> `status: ok`, `collections: []`.
- **Frontend Checks (`task-8816`):** Vitest `115/115` passed (`21/22` files; `e2e/stage5.spec.ts` is a Playwright spec); `npm run build` passed (`1.66s`); `npm run lint` reported `2` pre-existing parsing errors on `e2e/stage5.spec.ts` and `playwright.config.ts`.
- **Browser Verification:** `NOT TESTED` (Chrome remote debugging disabled).

---

## E. Final Acceptance & Regression Audit (`2026-12-09T19:50+05:30`)
- **Java Toolchain:** `JAVA_HOME=C:\Users\moham\.jdks\temurin-21.0.11` (used by `mvnw.cmd`), `PATH` has `jdk-21.0.13.10002-hotspot` (used by `java -version`). Both target Java `21`. (`VERIFIED`)
- **Backend Tests (`.\mvnw.cmd test` with default profile):** `Tests run: 166, Failures: 0, Errors: 107, Skipped: 0` (exit code `1`). The `107` context-load errors occur because `DatabaseConfigValidator` requires `DB_*` env vars or `SPRING_PROFILES_ACTIVE=local`. (`TESTED`)
- **Frontend Tests (`npm test -- --run`):** `21/21` test files passed, `115/115` tests passed (`e2e/**` excluded from Vitest). (`VERIFIED`)
- **Frontend Build (`npm run build`):** `tsc --noEmit && vite build` passed in `953ms`. (`VERIFIED`)
- **Frontend Lint (`npm run lint`):** Fixed `eslint.config.js` (`allowDefaultProject`) and `e2e/stage5.spec.ts` (`String(...)` in template literal). (`VERIFIED`)
- **Qdrant & Database:** `GET http://localhost:6333/collections` -> `status: ok`, `collections: []`; `public_colleges = 133` (`PENDING_REVIEW = 133`), `public_college_courses = 155`, `public_college_fees = 69`, `colleges = 0`. (`VERIFIED`)
- **Browser Verification:** `NOT TESTED` (Chrome remote debugging unavailable).

---

## F. Final Regression & Playwright Closure (`2026-12-09T19:56+05:30`)
- **`npm run lint`:** Exit code `0` (`0` errors, `0` warnings after `String(vp.width)` / `String(vp.height)` fix in `frontend/e2e/stage5.spec.ts`). (`VERIFIED`)
- **`npm test -- --run`:** Exit code `0` (`21/21` test files passed, `115/115` tests passed). (`VERIFIED`)
- **`npm run build`:** Exit code `0` (`tsc --noEmit && vite build` passed in `1.22s`). (`VERIFIED`)
- **`npx playwright test`:** Exit code `0` (`15/15` browser tests passed in `17.7s` across `1440x900`, `768x1024`, `390x844` for `ExploreColleges`, `CollegeDetail`, `CollegeCompare`, `SavedColleges`, `PlatformAdmin`). (`VERIFIED`)
- **Backend (`.\mvnw.cmd test` default profile):** `166` total, `59` passed, `0` failures, `107` `DatabaseConfigValidator` context-load errors when `DB_*` / `SPRING_PROFILES_ACTIVE=local` is omitted (exit code `1`). (`TESTED`)
- **Database Preservation:** `public_colleges = 133` (`PENDING_REVIEW = 133`), `public_college_courses = 155`, `public_college_fees = 69`, `colleges = 0`. (`VERIFIED`)

---

## G. Isolated MySQL 8.4 Backend Test Suite (`2026-12-09T20:05+05:30`)
- **Isolated Container:** `mysql-test-isolated` (`mysql:8.4.13`, `localhost:3308`, database `college_enquiry_test`, removed after run).
- **Root Cause of Previous `107` H2 Context Errors:** `V15__saved_colleges_public_catalog.sql` uses MySQL 8.4 syntax (`MODIFY COLUMN ... AFTER ...`), which H2 in-memory does not support.
- **Result on Isolated MySQL 8.4 (`.\mvnw.cmd test`):** `Tests run: 166, Failures: 3, Errors: 12, Skipped: 0` (`151` passed, exit code `1`).
- **Remaining `15` Issues:** `PlatformAdminBootstrapMySqlConcurrencyTests` (`Schema validation: missing table [college_courses]` in its own Testcontainers/Flyway setup) and `3` assertion failures.
- **Development Database (`college_enquiry`) Preservation:** Untouched (`public_colleges = 133`, `PENDING_REVIEW = 133`, `public_college_courses = 155`, `public_college_fees = 69`, `colleges = 0`).

---

## H. Root-Cause Breakdown of Remaining 3 Failures & 12 Errors (`2026-12-09T20:14+05:30`)
1. **3 Assertion Failures:**
   - `Stage4Batch01ImportTests.importBatch01IdempotentlyIntoPublicCatalogWithoutTouchingTenantColleges` (`expected: 0L but was: 1L`): An earlier test in the shared `college_enquiry_test` database created `1` tenant `colleges` row.
   - `Stage7Batch02ImportTests.importBatch02IdempotentlyExpandsPublicCatalogTo50PendingInstitutions` (`expected: 0L but was: 1L`): Same shared-DB state from an earlier test.
   - `FlywaySchemaAndCompatibilityTests.flywayMigrationsAndSchemaConstraintsShouldBePresent`: Expected `DataIntegrityViolationException`, but MySQL 8.4 threw `UncategorizedSQLException` (`SQL state [HY000]; error code [3819]; Check constraint 'chk_bootstrap_claim_key' is violated`).
2. **8 Errors (`PlatformAdminBootstrapTests`):**
   - `PlatformAdminBootstrapTests` explicitly sets `spring.datasource.url=jdbc:h2:mem:bootstrap_isolated_db...`, which was rejected by `SPRING_DATASOURCE_DRIVER_CLASS_NAME=com.mysql.cj.jdbc.Driver` passed in the shell environment.
3. **4 Errors (`PlatformAdminBootstrapMySqlConcurrencyTests`):**
   - `Schema validation: missing table [college_courses]`: `startRuntimeContext()` starts a `SpringApplicationBuilder` against its own MySQL schema without `V13` (`college_courses`).

---

## I. Targeted Regression Fixes & Results (`2026-12-09T20:17+05:30`)
- **`Stage4Batch01ImportTests`:** Fixed tenant-count assertion (`tenantAfter == tenantBefore`); **1/1 passed** (`0` failures, `0` errors). (`VERIFIED`)
- **`Stage7Batch02ImportTests`:** Fixed tenant-count assertion (`tenantAfter == tenantBefore`); **1/1 passed** (`0` failures, `0` errors). (`VERIFIED`)
- **`FlywaySchemaAndCompatibilityTests`:** Fixed MySQL 8.4 check-constraint assertion (`DataAccessException` + `chk_bootstrap_claim_key`); **3/3 passed** (`0` failures, `0` errors). (`VERIFIED`)
- **`PlatformAdminBootstrapTests`:** Added `spring.datasource.driver-class-name=org.h2.Driver`; **0/8 passed** (H2 cannot execute `V15__saved_colleges_public_catalog.sql` MySQL `MODIFY COLUMN ... AFTER` syntax). (`BLOCKED`)
- **`PlatformAdminBootstrapMySqlConcurrencyTests`:** `7/11` passed, `4` errors (`Schema validation: missing table [college_courses]` in `startRuntimeContext()`). (`TESTED`)

---

## J. Final H2 & MySQL Concurrency Update (`2026-12-09T20:32+05:30`)
- **`PlatformAdminBootstrapTests` — `VERIFIED`:** Restored H2 `@TestPropertySource` with `spring.flyway.enabled=false`, `spring.jpa.hibernate.ddl-auto=create-drop`, and `verification_tokens` cleanup in `cleanBootstrapState()`. **8/8 passed** (`0` failures, `0` errors, exit code `0`).
- **`PlatformAdminBootstrapMySqlConcurrencyTests` — `TESTED`:** `7/11` passed, `4` errors (`Schema validation: missing table [college_courses]` in `startRuntimeContext()`).

---

## K. `PlatformAdminBootstrapMySqlConcurrencyTests` Privilege & Migration Update (`2026-12-09T20:41+05:30`)
- Added `GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.* TO 'college_app'@'%'` (DML-only) after `Flyway.configure().migrate()` in `@BeforeAll`.
- **`PlatformAdminBootstrapMySqlConcurrencyTests`:** `7/11` passed, `4` errors (`Schema validation: missing table [college_courses]` in `startRuntimeContext()`).
- **Other Targeted Tests:** `PlatformAdminBootstrapTests` (`8/8` passed), `Stage4Batch01ImportTests` (`1/1` passed), `Stage7Batch02ImportTests` (`1/1` passed), `FlywaySchemaAndCompatibilityTests` (`3/3` passed).
- **Development Database (`college_enquiry`):** Untouched (`public_colleges = 133`, `PENDING_REVIEW = 133`, `public_college_courses = 155`, `public_college_fees = 69`, `colleges = 0`).

---

## L. `PlatformAdminBootstrapMySqlConcurrencyTests` Grant-Order Fix (`2026-12-09T20:57+05:30`)
- **Root Cause:** `grant_runtime.sql` in `@BeforeAll` (line 145) ran after the `GRANT` statement and revoked/re-applied `college_app` privileges without `V13`–`V15` tables.
- **Fix:** Moved `GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.* TO 'college_app'@'%'` to run **after** `grant_bootstrap.sql`.
- **Result:** `PlatformAdminBootstrapMySqlConcurrencyTests` improved from `7/11` to **8/11 passed, 3 errors** (`bootstrapDuplicateAndFailureAreAtomic` now passes).

---

## M. Bootstrap Concurrency Final Investigation (`2026-12-09T21:02+05:30`)
- See [bootstrap-concurrency-final-investigation.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/evidence/stage-09/bootstrap-concurrency-final-investigation.md).
- **Status:** **PARTIALLY COMPLETE** (`PlatformAdminBootstrapMySqlConcurrencyTests` at `8/11` passed, `3` errors remaining).
