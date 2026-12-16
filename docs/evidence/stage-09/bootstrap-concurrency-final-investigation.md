# Bootstrap Concurrency Final Investigation

## 1. Current Status
- `PlatformAdminBootstrapMySqlConcurrencyTests`: **8/11 passed, 3 errors** (`Schema validation: missing table [college_courses]` in `bootstrapRejectsTargetSwitchBeforeAnyProcedureWrite`, `concurrentBootstrapHasOneAuditedWinnerAndFullyRolledBackLoser`, `runtimePrivilegesPermitApplicationWritesButProtectControlIdentityAndSchema`).
- `PlatformAdminBootstrapTests`: **8/8 passed**
- `Stage4Batch01ImportTests`: **1/1 passed**
- `Stage7Batch02ImportTests`: **1/1 passed**
- `FlywaySchemaAndCompatibilityTests`: **3/3 passed**

## 2. Findings
- `Flyway.configure().migrate()` in `@BeforeAll` runs `V1`–`V15` as `root` on `jdbc:mysql://localhost:<mappedPort>/college_enquiry`.
- `grant_runtime.sql` in `@BeforeAll` (line 145) revokes/re-applies `college_app` privileges without `V13`–`V15` tables.
- Moving `GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.* TO 'college_app'@'%'` after `grant_bootstrap.sql` resolved `bootstrapDuplicateAndFailureAreAtomic` (`7/11 -> 8/11`), while `3` errors remain.
- **Database Preservation (`college_enquiry`):** Untouched (`public_colleges = 133`, `PENDING_REVIEW = 133`, `public_college_courses = 155`, `public_college_fees = 69`, `colleges = 0`).
