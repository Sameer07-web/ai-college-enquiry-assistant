# Phase 5 — Test Evidence

**Project:** AI College Enquiry Assistant  
**Milestone:** Phase 5 — Document Management & RAG Knowledge Base  
**Date:** 2026-12-04  

---

## 1. Backend Test Results

### H2 (`.\mvnw.cmd test`)
- **Result:** `Tests run: 93, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`)

### Real MySQL 8.4.13 + Live Qdrant (`.\mvnw.cmd test "-Dspring.profiles.active=mysqltest" "-Dspring.ai.vectorstore.type=qdrant"`)
- **MySQL Container:** Disposable `mysql:8.4` container `college-enquiry-mysql-p5-tmp` on `127.0.0.1:13310` (`VERSION() = 8.4.13`, schema `college_enquiry_test`, `MYSQL_TEST_ALLOW_DESTRUCTIVE=true`).
- **Qdrant Container:** Disposable `qdrant/qdrant:latest` container `college-enquiry-qdrant-p5-tmp` (`127.0.0.1:16333` HTTP, `127.0.0.1:16334` gRPC, collection `college_kb_chunks`).
- **Result:** `Tests run: 93, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`)
- **Cleanup:** Both disposable containers removed (`docker rm -f college-enquiry-mysql-p5-tmp college-enquiry-qdrant-p5-tmp`); existing `college-enquiry-mysql` on `:3306` left untouched and healthy.

### Flyway Schema History Verified on MySQL 8.4.13

| `installed_rank` | `version` | `description` | `script` | `success` |
|---|---|---|---|---|
| 1 | 1 | create enquiries table | `V1__create_enquiries_table.sql` | 1 |
| 2 | 2 | create users colleges and memberships | `V2__create_users_colleges_and_memberships.sql` | 1 |
| 3 | 3 | increase timestamp precision | `V3__increase_timestamp_precision.sql` | 1 |
| 4 | 4 | phase3 auth sessions and enquiry tracking | `V4__phase3_auth_sessions_and_enquiry_tracking.sql` | 1 |
| 5 | 5 | phase4 enquiry workflow student portal notifications | `V5__phase4_enquiry_workflow_student_portal_notifications.sql` | 1 |
| 6 | 6 | phase5 document and rag | `V6__phase5_document_and_rag.sql` | 1 |

### Per-Class Surefire Breakdown

| Test Class | Tests | Failures | Errors | Skipped |
|---|---:|---:|---:|---:|
| `CollegeEnquiryAssistantApplicationTests` | 1 | 0 | 0 | 0 |
| `DatabaseConfigValidatorTests` | 10 | 0 | 0 | 0 |
| `EnquiryControllerTests` | 10 | 0 | 0 | 0 |
| `HealthControllerTests` | 2 | 0 | 0 | 0 |
| `ApiResponseSerializationTests` | 2 | 0 | 0 | 0 |
| `GlobalExceptionHandlerTests` | 3 | 0 | 0 | 0 |
| `FlywaySchemaAndCompatibilityTests` | 3 | 0 | 0 | 0 |
| `Phase4WorkflowAndPortalIntegrationTests` | 4 | 0 | 0 | 0 |
| `PdfDocumentProcessorAndVectorStoreUnitTests` | 2 | 0 | 0 | 0 |
| `Phase5RagIntegrationTests` | 2 | 0 | 0 | 0 |
| `CollegeMembershipRepositoryTests` | 4 | 0 | 0 | 0 |
| `CollegeRepositoryTests` | 3 | 0 | 0 | 0 |
| `EnquiryRepositoryTests` | 4 | 0 | 0 | 0 |
| `UserRepositoryTests` | 4 | 0 | 0 | 0 |
| `Phase3SecurityIntegrationTests` | 11 | 0 | 0 | 0 |
| `TrackingTokenServiceTests` | 3 | 0 | 0 | 0 |
| `EnquiryPersistenceIntegrationTests` | 3 | 0 | 0 | 0 |
| `TenantPersistenceServiceTests` | 4 | 0 | 0 | 0 |
| `CollegeTenantTests` | 18 | 0 | 0 | 0 |
| **Total** | **93** | **0** | **0** | **0** |

---

## 2. Frontend Test & Build Results

- **Vitest (`npm test -- --run`):**
  - **Test Files:** `9 passed (9)`
  - **Tests:** `55 passed (55)` (`0` failed, `0` skipped)
  - Includes new `src/test/phase5RagPortals.test.tsx` (2 tests: College Admin PDF validation + upload/index on `/admin/documents`, Student AI chat + citations + feedback + conversation history & deletion on `/chat` and `/student/chat-history`).
- **TypeScript & Production Bundle (`npm run build`):**
  - `tsc --noEmit && vite build` exited with code `0` (`dist/index.html`, `dist/assets/*.css`, `dist/assets/*.js`).
