# MySQL 8.4 Verification Report
## AI College Enquiry Assistant

**Verification Date:** 2026-12-02  
**Target:** Backend Database Persistence (`V1`–`V3` Flyway Migrations, JPA Entities, Repositories & Services)  
**Environment:** Windows, OpenJDK `21.0.11`, Spring Boot `4.1.1`, Disposable Docker `mysql:8.4` (`8.4.13`)  
**Verdict:** **PASS — Real MySQL 8.4.13 Persistence Verified (Zero Failures, Zero Skipped Tests)**  

---

## 1. MySQL Server & Configuration Summary (No Credentials Exposed)

- **MySQL Server Version:** `8.4.13` (`mysql:8.4` disposable container `college-enquiry-mysql-verify-tmp` on `127.0.0.1:13306`)
- **Existing Dev Database Protection:** The user's existing `college-enquiry-mysql` container on `:3306` was **never modified, reset, or touched**.
- **Spring Profile & Safety Guard:**
  - Profile: `mysqltest` ([application-mysqltest.yaml](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/test/resources/application-mysqltest.yaml))
  - `DatabaseConfigValidator` safety guard enforced `MYSQL_TEST_ALLOW_DESTRUCTIVE=true` and `_test`-suffixed schema name (`college_enquiry_test`).
  - Driver: `com.mysql.cj.jdbc.Driver` (`HikariPool-1` connected to `127.0.0.1:13306/college_enquiry_test`).
  - Hibernate: `spring.jpa.hibernate.ddl-auto=validate`, `open-in-view=false`.
  - Flyway: `spring.flyway.enabled=true`, `baseline-on-migrate=false`, `locations=classpath:db/migration`.

---

## 2. Flyway Migration Execution (`V1`–`V3`)

Observed directly in `flyway_schema_history`:

| `installed_rank` | `version` | `description` | `script` | `success` |
|---:|---|---|---|---:|
| `1` | `1` | `create enquiries table` | `V1__create_enquiries_table.sql` | `1` (TRUE) |
| `2` | `2` | `create users colleges and memberships` | `V2__create_users_colleges_and_memberships.sql` | `1` (TRUE) |
| `3` | `3` | `increase timestamp precision` | `V3__increase_timestamp_precision.sql` | `1` (TRUE) |

---

## 3. Schema, Constraint, Index & Timestamp Precision Verification

### 3.1 Constraints (`information_schema.table_constraints`)

| Table | Constraint Name | Type |
|---|---|---|
| `college_memberships` | `PRIMARY` | `PRIMARY KEY` |
| `college_memberships` | `fk_college_memberships_college` | `FOREIGN KEY` (`college_id` → `colleges(id)`) |
| `college_memberships` | `fk_college_memberships_user` | `FOREIGN KEY` (`user_id` → `users(id)`) |
| `college_memberships` | `uk_college_memberships_user_college` | `UNIQUE` (`user_id, college_id`) |
| `colleges` | `PRIMARY` | `PRIMARY KEY` |
| `colleges` | `uk_colleges_college_id` | `UNIQUE` (`college_id`) |
| `enquiries` | `PRIMARY` | `PRIMARY KEY` |
| `enquiries` | `fk_enquiries_college` | `FOREIGN KEY` (`college_fk_id` → `colleges(id)`) |
| `enquiries` | `uk_enquiries_enquiry_id` | `UNIQUE` (`enquiry_id`) |
| `users` | `PRIMARY` | `PRIMARY KEY` |
| `users` | `uk_users_email_normalized` | `UNIQUE` (`email_normalized`) |
| `users` | `uk_users_user_id` | `UNIQUE` (`user_id`) |

### 3.2 Indexes (`information_schema.statistics`)

- **`college_memberships`:** `PRIMARY (id)`, `uk_college_memberships_user_college (user_id,college_id)`, `idx_college_memberships_user_id (user_id)`, `idx_college_memberships_college_id (college_id)`, `idx_college_memberships_status (status)`.
- **`colleges`:** `PRIMARY (id)`, `uk_colleges_college_id (college_id)`, `idx_colleges_status (status)`.
- **`enquiries`:** `PRIMARY (id)`, `uk_enquiries_enquiry_id (enquiry_id)`, `idx_enquiries_college_id (college_id)`, `idx_enquiries_college_received (college_id,received_at)`, `idx_enquiries_email (student_email)`, `idx_enquiries_college_fk_id (college_fk_id)`.
- **`users`:** `PRIMARY (id)`, `uk_users_user_id (user_id)`, `uk_users_email_normalized (email_normalized)`, `idx_users_platform_role (platform_role)`.

### 3.3 Microsecond Timestamp Precision (`information_schema.columns`)

All 9 timestamp columns across all 4 tables verified at `timestamp(6)` (`DATETIME_PRECISION = 6`):
- `enquiries.received_at` (`NO`), `enquiries.created_at` (`NO`), `enquiries.updated_at` (`YES`)
- `users.created_at` (`NO`), `users.updated_at` (`NO`)
- `colleges.created_at` (`NO`), `colleges.updated_at` (`NO`)
- `college_memberships.created_at` (`NO`), `college_memberships.updated_at` (`NO`)

---

## 4. Automated Test Execution Against MySQL 8.4.13

### 4.1 Test Command
```powershell
cd backend
.\mvnw.cmd test "-Dspring.profiles.active=mysqltest"
```
*(Executed with `DB_HOST=127.0.0.1`, `DB_PORT=13306`, `DB_NAME=college_enquiry_test`, `MYSQL_TEST_ALLOW_DESTRUCTIVE=true`, and disposable container credentials.)*

### 4.2 Exact Per-Class Test Totals (`70/70` Passed)

| Test Class | Run | Passed | Failed | Errors | Skipped | Time (s) |
|---|---:|---:|---:|---:|---:|---:|
| `CollegeEnquiryAssistantApplicationTests` | 1 | 1 | 0 | 0 | 0 | 12.22 |
| `DatabaseConfigValidatorTests` | 10 | 10 | 0 | 0 | 0 | 0.235 |
| `EnquiryControllerTests` | 9 | 9 | 0 | 0 | 0 | 2.766 |
| `HealthControllerTests` | 2 | 2 | 0 | 0 | 0 | 0.080 |
| `ApiResponseSerializationTests` | 2 | 2 | 0 | 0 | 0 | 0.023 |
| `GlobalExceptionHandlerTests` | 3 | 3 | 0 | 0 | 0 | 0.058 |
| `FlywaySchemaAndCompatibilityTests` | 3 | 3 | 0 | 0 | 0 | 0.454 |
| `CollegeMembershipRepositoryTests` | 4 | 4 | 0 | 0 | 0 | 0.474 |
| `CollegeRepositoryTests` | 3 | 3 | 0 | 0 | 0 | 0.247 |
| `UserRepositoryTests` | 4 | 4 | 0 | 0 | 0 | 0.173 |
| `EnquiryRepositoryTests` | 4 | 4 | 0 | 0 | 0 | 0.219 |
| `EnquiryPersistenceIntegrationTests` | 3 | 3 | 0 | 0 | 0 | 0.241 |
| `TenantPersistenceServiceTests` | 4 | 4 | 0 | 0 | 0 | 0.552 |
| `CollegeTenantTests` | 18 | 18 | 0 | 0 | 0 | 0.088 |
| **Total** | **70** | **70** | **0** | **0** | **0** | **38.015 (Maven total)** |

- **Failed / Skipped Tests:** `0` failures, `0` errors, `0` skipped.
- **Verified Capabilities on Real MySQL 8.4.13:**
  - Flyway `V1`–`V3` clean execution & `ddl-auto: validate` pass.
  - Historical unmapped enquiry compatibility (`college_fk_id IS NULL`) & FK integrity enforcement.
  - `@Transactional` rollback behavior (`CollegeMembershipRepositoryTests`, `CollegeRepositoryTests`, `UserRepositoryTests`, `EnquiryRepositoryTests`).
  - Service-layer CRUD, duplicate email/slug rejection, cross-college isolation, and microsecond timestamp precision.

---

## 5. Remaining Blockers & Final Recommendation

- **Remaining Blockers for Backend Phase 2 Sign-Off:** None for database persistence on MySQL 8.4.13. (Note: `V2` and `V3` and their corresponding JPA/repository/service files remain untracked in Git; `deployment/docker-compose.yml` path mismatch and GitHub Actions CI workflows remain pending Phase 0 cleanup.)
- **Note on Testcontainers:** Testcontainers is not currently in `backend/pom.xml`; verification used a disposable `mysql:8.4` Docker container via the existing `mysqltest` profile. Adding Testcontainers to CI is recommended in Phase 0 (`L-01`).
- **Final Recommendation:** **Recommend Backend Phase 2 (Database Persistence & `V1`–`V3` Schema Compatibility) for Independent Technical Approval**, while noting that Phase 3 authentication, authorization, and `GET /api/v1/enquiries/{id}` privacy hardening remain pending.
