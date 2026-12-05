# Dependency Matrix & Critical Path Analysis
## AI College Enquiry Assistant

**Document Status:** Remediated Planning Deliverable (`v1.0.3` — Pending Technical Approval)  
**Date:** 2026-12-02  

---

## 1. Current Active Blockers (Verified Repository State)

| Blocker ID | Blocker | Impacted Components | Resolution Required |
|---|---|---|---|
| **BLK-01** | **No Real MySQL 8 Verification** (`G1`–`G5` unverified) | Phase 2 sign-off, `V2`/`V3` Flyway validation, `V4+` schema evolution | Start MySQL 8.4 container, run `V1`–`V3` + Testcontainers MySQL suite |
| **BLK-02** | **Broken `deployment/docker-compose.yml` Path** (`deployment/` deleted; moved untracked to `docs/deployment/`) | `compose.yaml` onboarding, local MySQL + Qdrant startup | Restore `deployment/docker-compose.yml` or update `compose.yaml` |
| **BLK-03** | **Missing Spring Security & Auth Endpoints** (`pom.xml` has no `spring-boot-starter-security`) | Frontend F4, Student Portal, College Admin Portal, Platform Admin, AI Chat, Enquiry PII protection | Implement Phase 1 Auth, Session/CSRF/CSP, and `TenantAccessService` |
| **BLK-04** | **Unauthenticated PII Exposure on `GET /api/v1/enquiries/{id}`** | Public exposure of Enquiry Tracking (`F3.3` / `A-07`) | **Blocks any public release** until hardened (`DEC-02`) |
| **BLK-05** | **Missing AI/RAG & Document Dependencies** (No Spring AI, Qdrant client, or PDFBox in `pom.xml`) | Document ingestion (`H-*`), RAG KB (`I-*`), AI Assistant (`D-*`) | Add dependencies, Qdrant service, and AI provider credentials |
| **BLK-06** | **Empty CI/CD Workflows** (`.github/workflows/` has only `.gitkeep`) | Automated quality gates across PRs | Add `backend-ci.yml` and `frontend-ci.yml` |
| **BLK-07** | **Unapproved Architectural Decisions (`DEC-01`–`DEC-11`)** | Phase 1, Phase 2 & Phase 3 implementation start | Obtain formal technical approval on decision register |

---

## 2. Cross-Layer Dependency Matrix

| Module / Capability | Depends On (Backend) | Depends On (Database) | Depends On (Frontend) | Depends On (External Services) |
|---|---|---|---|---|
| **Public Enquiry Hardening (`A-06`/`A-07`)** | `CollegeService` active check, rate limiter, tracking token/PII masking (`DEC-02`) | `V2` (`colleges`), `V4` (`tracking_token_hash`, `college_fk_id NOT NULL`) | Searchable college selector (`A-02`), tracking token/verification UI | SMTP (if token emailed) |
| **Auth, Sessions & RBAC (`B-01`–`B-07`)** | `spring-boot-starter-security`, `spring-session-jdbc`, `UserService`, `CollegeMembershipService` | `V2` (`users`, `college_memberships`), `V4` (`SPRING_SESSION`, `verification_tokens`) | `httpClient` (`withCredentials`, CSRF), `useAuth()`, `ProtectedRoute`, CSP | SMTP / Email provider (`B-05`, `B-06`) |
| **Immutable Tenant Isolation (`TenantAccessService`)** | `TenantContextFilter` (slug → `college_pk_id`), `CollegeMembershipRepository` (staff/admin only) | `V2` (`colleges.id`), `college_fk_id` on all tenant tables | `TenantSwitcher` (for staff/admin with multiple memberships) | None |
| **College Discovery & Catalog (`A-02`–`A-05`, `F-02`–`F-04`)** | `Auth` (Admin CRUD), `PublicCollegeController`, `AdminCollegeController` | Proposed `V5` (`colleges` extended + `DEC-11` status if approved, `courses`, `admission_cycles`, `fee_structures`, `eligibility_criteria`) | `/colleges`, `/colleges/:slug`, `/admin/profile`, `/admin/courses` | Optional object storage for logos |
| **Durable Document Ingestion (`H-01`–`H-05`, `DEC-10`)** | `Auth` + `TenantAccessService` (`COLLEGE_ADMIN`), `DocumentStorageService`, quarantine/PDFBox validation, outbox worker | `V6` (`documents`, `document_chunks`, `document_processing_jobs`) | `/admin/documents` upload UI & status polling | Local volume (dev/MVP) or S3-compatible storage (prod) |
| **RAG Knowledge Base (`I-01`–`I-07`)** | `Durable Document Ingestion`, Spring AI `EmbeddingModel`, Qdrant wrapper (`college_pk_id` filter), evaluation harness | `V6` (`documents`, `document_chunks`) | Admin reprocess/status UI | **Qdrant** (`:6333/:6334`), **AI Embedding API** (`DEC-04`) |
| **AI Chat Assistant (`D-01`–`D-07`)** | `Auth` (`DEC-08`), `TenantAccessService`, `RAG Knowledge Base`, prompt-injection/output validation, `RateLimiter` | `V6` (`conversations`, `messages`, `message_citations`, `message_feedback`) | `/chat`, `/colleges/:slug/chat`, citation drawer | **Qdrant**, **AI Chat LLM API** (`DEC-04`) |
| **Enquiry Management (`E-01`–`E-06`)** | `Auth` + `TenantAccessService` (`COLLEGE_ADMIN` / proposed `COLLEGE_STAFF`), `NotificationService`, CSV sanitizer | Proposed `V7` (`enquiry_responses`, `enquiry_status_history`, `assigned_to_user_id`, `role_permissions` per `HR-02`) | `/admin/enquiries` triage table & reply drawer | SMTP / Email provider |
| **Student Portal & Personal Docs (`C-01`–`C-08`)** | `Auth` (`PlatformRole.USER` — global `user_fk_id` queries, no per-college membership), `EnquiryService`, `DocumentStorageService` (`students/{user_pk_id}/`) | `V7` (`student_profiles`, `saved_colleges`), `V8` (`course_shortlists`, `student_documents.user_fk_id NOT NULL`, `student_document_shares`) | `/student/*` protected routes | None |
| **Notifications (`J-01`–`J-04`)** | `Auth`, `@Async` executor, `JavaMailSender` (`DEC-06`) | `V7` (`notifications`), `V8` (`notification_preferences`) | `AppHeader` bell dropdown & `/student/settings` | SMTP / Transactional Email |
| **Super Admin, MFA & Audit (`G-*`, `K-*`, `B-09`)** | `Auth` (`PLATFORM_ADMIN`), `AuditLogService` (platform vs. tenant), `QuotaService`, TOTP MFA (`DEC-07`) | `V8` (`subscription_plans`, `tenant_subscriptions`, `platform_audit_logs`, `college_audit_logs`, `user_mfa_secrets`) | `/platform/*`, `/admin/analytics`, MFA setup | None |
| **MVP Production Hardening (`Phase 6A`: `L-04`, `L-05`, `L-06`, `L-08`)** | Actuator, structured logging, rate limits, `forward-headers-strategy` | None | Nginx static build + TLS + CSP + `/privacy`, `/terms` | Docker, Reverse Proxy, GitHub Actions |
| **Commercial Hardening & Compliance (`Phase 6B`: `L-07`, `L-09`, `B-08`)** | `Phase 6A`, `Phase 5`, `spring-session-jdbc` revocation (`B-08`), DPDP/GDPR export/delete (`L-09`) | Automated `mysqldump` + Qdrant snapshots | Session management UI, data export/delete UI | Off-site backup storage, Legal Counsel Review |

---

## 3. Critical Path to MVP (Release 3)

```text
[Phase 0: MySQL 8 Verification, F3.3 Internal Review, CI Setup]
        │
        ▼
[Phase 1: Auth + HttpOnly/CSP + Immutable college_pk_id Isolation + Enquiry PII Hardening]
        │
        ├───────────────────────────────────────┐
        ▼                                       ▼
[Phase 2: Public College Directory & Catalog]   [Phase 3A: Quarantine + PDFBox + Outbox + Qdrant]
        │                                       │
        └───────────────────┬───────────────────┘
                            ▼
            [Phase 3B: Tenant-Filtered RAG AI Chat + Calibrated Evaluation]
                            │
                            ▼
            [Phase 4: Staff Enquiry Triage + Replies + Notifications]
                            │
                            ▼
            [Phase 6A: MVP Hardening (L-04, L-05, L-06, L-08)] ──► [RELEASE 3: PUBLIC MVP]
                            │
                            ▼
            [Phase 5: Super Admin, MFA, Analytics] ──► [Phase 6B (L-07 Backups)] ──► [RELEASE 4: v1.0]
                                                                    │
                                                                    ▼
                                                       [Phase 6B (B-08, L-09)] ──► [RELEASE 5: v2.0+]
```
