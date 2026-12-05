# Backend Phase 3 — Test & Verification Evidence

**Project:** AI College Enquiry Assistant  
**Milestone:** Backend Phase 3 — Authentication, Authorization & Multi-Tenancy  
**Date:** 2026-12-04  

---

## 1. H2 Test Suite Execution (`.\mvnw.cmd test`)

- **Command:** `.\mvnw.cmd test` (in `backend/`)
- **Result:** `Tests run: 82, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`)

---

## 2. Real MySQL 8.4.13 Verification (`-Dspring.profiles.active=mysqltest`)

- **Container:** Disposable `mysql:8.4` container `college-enquiry-mysql-phase3-tmp` on `127.0.0.1:13306`
- **Database Version:** `8.4.13` (`SELECT VERSION();`)
- **Schema:** `college_enquiry_test` (`MYSQL_TEST_ALLOW_DESTRUCTIVE=true`)
- **Command:** `.\mvnw.cmd test "-Dspring.profiles.active=mysqltest"`
- **Result:** `Tests run: 82, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`, 02:22 min)
- **Cleanup:** Disposable container `college-enquiry-mysql-phase3-tmp` removed (`docker rm -f college-enquiry-mysql-phase3-tmp`); existing `college-enquiry-mysql` container on `:3306` left untouched and healthy.

### Flyway Schema History Verified on MySQL 8.4.13

| `installed_rank` | `version` | `description` | `script` | `success` |
|---|---|---|---|---|
| 1 | 1 | create enquiries table | `V1__create_enquiries_table.sql` | 1 |
| 2 | 2 | create users colleges and memberships | `V2__create_users_colleges_and_memberships.sql` | 1 |
| 3 | 3 | increase timestamp precision | `V3__increase_timestamp_precision.sql` | 1 |
| 4 | 4 | phase3 auth sessions and enquiry tracking | `V4__phase3_auth_sessions_and_enquiry_tracking.sql` | 1 |

### Tables Verified in `college_enquiry_test`

- `SPRING_SESSION`
- `SPRING_SESSION_ATTRIBUTES`
- `college_memberships`
- `colleges`
- `enquiries`
- `flyway_schema_history`
- `users`
- `verification_tokens`

---

## 3. Per-Class Surefire Breakdown (Latest Run)

| Test Class | Tests | Failures | Errors | Skipped | Time (s) |
|---|---:|---:|---:|---:|---:|
| `CollegeEnquiryAssistantApplicationTests` | 1 | 0 | 0 | 0 | 43.24 |
| `DatabaseConfigValidatorTests` | 10 | 0 | 0 | 0 | 0.315 |
| `EnquiryControllerTests` | 10 | 0 | 0 | 0 | 8.426 |
| `HealthControllerTests` | 2 | 0 | 0 | 0 | 0.254 |
| `ApiResponseSerializationTests` | 2 | 0 | 0 | 0 | 0.062 |
| `GlobalExceptionHandlerTests` | 3 | 0 | 0 | 0 | 0.159 |
| `FlywaySchemaAndCompatibilityTests` | 3 | 0 | 0 | 0 | 0.907 |
| `CollegeMembershipRepositoryTests` | 4 | 0 | 0 | 0 | 0.817 |
| `CollegeRepositoryTests` | 3 | 0 | 0 | 0 | 0.335 |
| `EnquiryRepositoryTests` | 4 | 0 | 0 | 0 | 0.352 |
| `UserRepositoryTests` | 4 | 0 | 0 | 0 | 0.364 |
| `Phase3SecurityIntegrationTests` | 8 | 0 | 0 | 0 | 47.686 |
| `TrackingTokenServiceTests` | 3 | 0 | 0 | 0 | 0.036 |
| `EnquiryPersistenceIntegrationTests` | 3 | 0 | 0 | 0 | 1.878 |
| `TenantPersistenceServiceTests` | 4 | 0 | 0 | 0 | 9.526 |
| `CollegeTenantTests` | 18 | 0 | 0 | 0 | 1.819 |
| **Total** | **82** | **0** | **0** | **0** | — |
