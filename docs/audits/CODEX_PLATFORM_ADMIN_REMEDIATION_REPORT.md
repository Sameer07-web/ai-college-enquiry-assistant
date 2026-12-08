# Platform Admin Bootstrap Security Remediation Report

**Project:** AI College Enquiry Assistant
**Scope:** Platform Admin bootstrap security corrections
**Date:** 2026-12-07
**Implementation status:** Code changes implemented; complete backend verification remains incomplete because the available JDK is Java 21 while the project targets Java 25, and the MySQL concurrency test was stopped before execution.

## 1. Files modified and created

The following files were changed for this remediation. Several were already untracked or modified in the user's working tree before this work; those prior changes were retained.

- `backend/src/main/java/com/college/enquiry/CollegeEnquiryAssistantApplication.java`
- `backend/src/main/java/com/college/enquiry/security/SecurityConfig.java`
- `backend/src/main/java/com/college/enquiry/service/PlatformAdminBootstrapService.java`
- `backend/src/main/java/com/college/enquiry/cli/PlatformAdminBootstrapCliRunner.java`
- `backend/src/main/java/com/college/enquiry/cli/PlatformAdminBootstrapPreflight.java` (created)
- `backend/src/main/resources/application.yaml`
- `backend/README.md`
- `backend/src/test/java/com/college/enquiry/security/PlatformAdminBootstrapTests.java`
- `backend/src/test/java/com/college/enquiry/security/PlatformAdminBootstrapMySqlConcurrencyTests.java`
- `backend/src/test/java/com/college/enquiry/security/PlatformAdminBootstrapPreflightTests.java` (created)
- `backend/src/test/java/com/college/enquiry/migration/FlywaySchemaAndCompatibilityTests.java`
- `docs/audits/CODEX_PLATFORM_ADMIN_REMEDIATION_REPORT.md` (created)

`backend/src/main/java/com/college/enquiry/config/PasswordEncoderConfig.java`, `V11__platform_admin_bootstrap_claim.sql`, and `V12__enforce_bootstrap_claim_singleton.sql` were existing user work and were not changed by this remediation. The one encoder configuration was retained as the authoritative bean.

## 2. Security fixes implemented

- Removed the second `passwordEncoder` bean from `SecurityConfig`. `PasswordEncoderConfig` remains the single `PasswordEncoder` provider and preserves BCrypt strength 12.
- Added a bootstrap preflight that runs before `SpringApplication.run()`. It requires the exact bootstrap command, one explicit allowlisted profile (`local` or `development`), the explicit `app.platform-admin-bootstrap.enabled=true` opt-in, an expected catalog, and only recognized safety arguments. Passwords and all other unexpected command-line options are rejected.
- CLI mode now uses `WebApplicationType.NONE`. Before context refresh, the CLI installs highest-precedence settings disabling Flyway and Hibernate schema validation. A pre-migrated schema is therefore required for bootstrap. Standard startup still uses the normal Spring Boot path and its existing Flyway behavior.
- Before provisioning, the service obtains JDBC metadata and fails closed unless the URL and catalog are present, the catalog matches the explicitly expected catalog, and the host passes the existing host allowlist. The CLI displays a sanitized endpoint/catalog and requires the operator to type the catalog exactly. Localhost is documented as a screening signal, not proof of database locality; SSH tunnels, proxies, port forwarding, and container forwarding remain operator concerns.
- Password complexity is checked by scanning the `char[]` directly. The service and CLI clear password arrays in `finally` blocks and no longer explicitly create `new String(rawPassword)`. BCrypt's `PasswordEncoder` API may still create its own internal immutable representation.
- Tests assert a single BCrypt-12 bean, required preflight options, `WebApplicationType.NONE`, persistence-safety overrides, target mismatch rejection, password clearing, rollback, and ordinary registration assigning `USER`.
- `V11`/`V12` were preserved. `V12`'s `CHECK (claim_key = 'INITIAL_PLATFORM_ADMIN')` is the database singleton-key guard. This constrains one bootstrap claim; it does not create a global uniqueness constraint on administrator accounts or restrict later authorized administrator management.

## 3. Maven tests executed and actual results

The environment provides Java 21. The project declares Java 25. The native Java 25 compilation attempt failed before running tests with `release version 25 not supported`. To verify the code available here, Maven was rerun with `-Djava.version=21 -Dmaven.compiler.release=21` and a repository under ignored `backend/target`.

- Focused command: `mvn -s target/codex-maven-settings.xml -Djava.version=21 -Dmaven.compiler.release=21 -Dtest=PlatformAdminBootstrapPreflightTests,PlatformAdminBootstrapTests,FlywaySchemaAndCompatibilityTests test`
- Result: **BUILD SUCCESS — 13 tests, 0 failures, 0 errors, 0 skipped.** This included 3 preflight tests, 7 bootstrap integration tests, and 3 migration/schema tests.
- The first focused attempt had two test failures caused by fixture arguments and stale expected error wording. Both were corrected, and the rerun above passed.
- Complete backend command started: `mvn -s target/codex-maven-settings.xml -Djava.version=21 -Dmaven.compiler.release=21 test`.
- The full run passed through preceding test classes without reported failures, but it was interrupted when Testcontainers was starting the MySQL 8.4 container. There is no final Maven summary, so the complete backend suite **is not reported as passed**.

The tests used isolated H2 memory databases. The Testcontainers MySQL database did not reach the application-context or concurrency-test phase before the run was stopped. No configured application database was used.

## 4. Flyway migration verification

The focused migration test applied and validated migrations `V1` through `V12` on H2 in MySQL compatibility mode. It found the named `chk_bootstrap_claim_key` CHECK constraint and attempted to insert a different claim key referencing a valid fixture user; the database rejected the insert. This verifies the intended singleton-key guard on H2.

No migration file was edited, replaced, or reordered. **MySQL 8.4 enforcement of `V12` was not verified in this run.**

## 5. MySQL concurrency test results

The MySQL 8.4 Testcontainers concurrency test was **not completed**. Docker was detected, and the `mysql:8.4` container began starting. The run was interrupted while Testcontainers was waiting for database readiness, before the test's Spring contexts or concurrent provisioning calls ran. Therefore there is no MySQL concurrency result to claim.

## 6. Remaining errors and blockers

- Java 25 is not installed in this environment. Compilation and the focused passing test run used Java 21 overrides, so native Java 25 compilation/runtime compatibility remains unverified.
- The complete backend suite did not finish and has no aggregate result.
- MySQL 8.4 concurrency and MySQL-specific `V12` CHECK enforcement remain unverified.
- A permitted loopback hostname, expected catalog, and operator confirmation cannot prove where a database physically or administratively resides if a tunnel, proxy, port forward, or container route is involved. The command documents this and requires operator verification.
- BCrypt's `PasswordEncoder` interface accepts `CharSequence`; the application avoids explicitly converting the password array to `String`, but the BCrypt implementation may materialize an internal string while hashing.

## 7. Administrator provisioning and data preservation

- **No Platform Admin was provisioned into a configured or existing application database.** The bootstrap CLI command was not executed, no live database was targeted, and no existing database records were changed.
- For accuracy, the existing H2 bootstrap integration test did create a temporary Platform Admin fixture in its isolated in-memory test database as part of the requested successful lifecycle test. That in-memory database belonged to the test JVM and was not an application database. The MySQL concurrency test was interrupted before it could create test records.
- No users were deleted from an existing database. No database reset or Docker volume reset was performed. No commit, push, or deployment was performed.
- Pre-existing tracked and untracked work was preserved; unrelated frontend and RAG source files were not edited.
