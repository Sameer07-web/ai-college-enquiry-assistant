# MySQL 8.4 DBA Provisioning Runbook (`college_control` & Least-Privilege Grants)

**Status:** READ-ONLY Runbook (Awaiting Explicit DBA Authorization)
**Target Database:** `college_enquiry` (Flyway `V12`) & `college_control`
**Reviewed Scripts (`backend/src/main/resources/db/security/mysql8/`):**
- `provision_database_environment_identity.sql`
- `install_principal_reconciler.sql`
- `provision_bootstrap_routines.sql`
- `grant_runtime.sql`
- `grant_bootstrap.sql`

---

## 1. Authentication Architecture Finding
The backend uses **HTTP Session-based authentication** backed by **Spring Session JDBC** (`SPRING_SESSION`, `SPRING_SESSION_ATTRIBUTES`) with **CSRF protection** (`CookieCsrfTokenRepository` / `/api/v1/auth/csrf`), BCrypt (strength 12), and optional MFA. It is **not** stateless JWT.

---

## 2. `grant_runtime.sql` Impact & Role Analysis
- `grant_runtime.sql` executes:
  1. `CALL college_control.reconcile_mysql_principal('college_app', '%');`
  2. `REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'college_app'@'%';`
- **Impact:** `REVOKE ALL PRIVILEGES, GRANT OPTION` strips **all** global, schema, table, and routine privileges for `'college_app'@'%'` across **all** schemas (including `college_enquiry.*` and `college_enquiry_test.*`), **but does not revoke assigned MySQL roles**.
- **Pre-Provisioning Check:** Run `SHOW GRANTS FOR 'college_app'@'%';` and `SELECT * FROM mysql.role_edges WHERE TO_USER='college_app';` to confirm no unintended roles survive.
- **If `college_enquiry_test` is needed locally:** Do **not** replay the old `ALL PRIVILEGES` snapshot. Grant only the minimum required DML (`SELECT, INSERT, UPDATE, DELETE` on `college_enquiry_test.*` for test execution, or use disposable Testcontainers).

---

## 3. Backup & Isolated Restore Procedure
1. **Logical Backup (`college_enquiry` at `V12`):**
   ```powershell
   mysqldump -u root -p --single-transaction --routines --triggers --events --databases college_enquiry > $env:USERPROFILE\DatabaseBackups\college_enquiry_v12_pre_dba.sql
   ```
   - Compute SHA-256 (`Get-FileHash -Algorithm SHA256`).
   - Capture `SHOW GRANTS FOR 'college_app'@'%';` separately.
   - If `college_control` already exists, back it up as well.
2. **Isolated Restore Verification:** Restore into a disposable `mysql:8.4` container (never over `college_enquiry`) and verify `flyway_schema_history` (`V12`) and `users` (`19` rows).
3. **DDL Atomicity Note:** `CREATE DATABASE`, `CREATE TABLE`, `CREATE PROCEDURE`, `CREATE TRIGGER`, `CREATE USER`, `GRANT`, and `REVOKE` cause **implicit commits** in MySQL 8.4 and **cannot** be rolled back with `ROLLBACK`.

---

## 4. Verified Execution Sequence (DBA / `root` Only)

| Step | Action / Script | Rerunnable? | Postcondition | Failure / Recovery |
|---|---|---|---|---|
| 1 | Backup `college_enquiry` (`V12`) + `SHOW GRANTS` | Yes | Verified dump + SHA-256 | Stop if backup/restore check fails |
| 2 | `provision_database_environment_identity.sql` | Yes (`IF NOT EXISTS`) | `college_control.database_environment_identity` created | Drop newly created table if partial |
| 3 | `install_principal_reconciler.sql` | Yes (`DROP/CREATE`) | `reconcile_mysql_principal` & `assert_runtime_security_triggers` installed | Re-run or drop routines |
| 4 | `INSERT INTO college_control.database_environment_identity (singleton_id, environment_type, environment_id, server_identity) VALUES (1, 'LOCAL', '<DBA_APPROVED_ID>', @@server_uuid);` | No (PK `1`) | 1 `LOCAL` row matching `@@server_uuid` | `DELETE` / `UPDATE` row as DBA if wrong ID |
| 5 | `provision_bootstrap_routines.sql` | Yes | `college_bootstrap_executor@localhost` (`ACCOUNT LOCK`), `bootstrap_initial_platform_admin`, triggers | Re-run after fixing error |
| 6 | `grant_runtime.sql` | Yes | `college_app@%` scoped to runtime tables + `SELECT` on `college_control.database_environment_identity` | Re-run; grant `college_enquiry_test` DML if needed |
| 7 | `grant_bootstrap.sql` | Yes | `college_bootstrap@%` has `SELECT` on `database_environment_identity` + `EXECUTE` on `bootstrap_initial_platform_admin` | Re-run |
| 8 | Verify `SHOW GRANTS` & `account_locked = 'Y'` | Yes | All 3 principals match matrix | Stop before bootstrap if any mismatch |

---

## 5. Final Least-Privilege Matrix
- **`college_app@%`:** Per-table runtime `SELECT`/DML on `college_enquiry`; `SELECT` on `college_control.database_environment_identity`; **no** `EXECUTE` on `bootstrap_initial_platform_admin`; **no** global/schema `ALL PRIVILEGES`.
- **`college_bootstrap@%`:** `SELECT` on `college_control.database_environment_identity`; `EXECUTE` on `college_enquiry.bootstrap_initial_platform_admin`; zero direct table DML.
- **`college_bootstrap_executor@localhost` (`ACCOUNT LOCK`, `SET DEFAULT ROLE NONE`):** Scoped `SELECT/INSERT/UPDATE` on `users`, `SELECT/INSERT` on `platform_admin_bootstrap_claim`, `INSERT` on `platform_audit_logs`, `SELECT/INSERT/UPDATE/DELETE` on `platform_admin_bootstrap_stage`, `EXECUTE` on `bootstrap_initial_platform_admin`.

---

## 6. Explicit Stop Conditions
- Stop immediately if `SHOW GRANTS` reveals unexpected global/schema privileges or inherited roles.
- Stop if `@@server_uuid` does not match the intended local MySQL container.
- Do **not** run `bootstrap-platform-admin` until Step 8 verification passes.
