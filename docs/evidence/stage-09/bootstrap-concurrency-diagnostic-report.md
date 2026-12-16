# Bootstrap Concurrency Diagnostic Report (Read-Only)

## 1. Summary
- **Test Class:** `com.college.enquiry.service.PlatformAdminBootstrapMySqlConcurrencyTests`
- **Result:** `Tests run: 11, Failures: 0, Errors: 3, Skipped: 0` (exit code `1`)
- **Failing Methods:**
  1. `bootstrapRejectsTargetSwitchBeforeAnyProcedureWrite` (`PlatformAdminBootstrapMySqlConcurrencyTests.java:547` -> `startRuntimeContext:882`)
  2. `concurrentBootstrapHasOneAuditedWinnerAndFullyRolledBackLoser` (`PlatformAdminBootstrapMySqlConcurrencyTests.java:774` -> `startRuntimeContext:882`)
  3. `runtimePrivilegesPermitApplicationWritesButProtectControlIdentityAndSchema` (`PlatformAdminBootstrapMySqlConcurrencyTests.java:261` -> `startRuntimeContext:882`)

## 2. First Causal Exception & Stage
- **Stage:** Hibernate schema validation during `SpringApplicationBuilder.run(...)` (`startRuntimeContext:882`).
- **Top Exception:** `org.springframework.beans.factory.BeanCreationException: Error creating bean with name 'entityManagerFactory'`
- **First Causal Exception:** `org.hibernate.tool.schema.spi.SchemaManagementException: Schema validation: missing table [college_courses]` at `AbstractSchemaValidator.validateTable(AbstractSchemaValidator.java:128)`.

## 3. Execution Sequence & Passing vs. Failing Comparison
- `@BeforeAll` (`provisionDisposableDatabase`) starts the MySQL 8.4 Testcontainer, creates `college_enquiry`, runs `Flyway.configure().migrate()` as `root`, runs `grant_runtime.sql` + `grant_bootstrap.sql`, and grants `SELECT, INSERT, UPDATE, DELETE ON college_enquiry.* TO 'college_app'@'%'`.
- `bootstrapDuplicateAndFailureAreAtomic` (which also calls `startRuntimeContext()`) **passed**, proving `college_courses` was created and visible to `college_app` initially.
- The 3 failing methods all fail inside `startRuntimeContext()` (`SpringApplicationBuilder` with `--spring.profiles.active=development`, `--spring.flyway.enabled=false`, `--spring.datasource.username=college_app`), indicating either `college_app` privileges or schema state changed between tests or `grant_runtime.sql` is re-invoked.

## 4. Security Note on `college_enquiry.*` Grant
- `GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.* TO 'college_app'@'%'` is database-wide DML; for `runtimePrivilegesPermitApplicationWritesButProtectControlIdentityAndSchema`, table-level DML grants on application tables only (excluding `flyway_schema_history` and `college_control.*`) are safer.
