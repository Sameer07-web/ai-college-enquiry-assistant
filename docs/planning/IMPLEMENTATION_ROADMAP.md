# Implementation Roadmap
## AI College Enquiry Assistant

**Document Status:** Remediated Planning Deliverable (`v1.0.3` — Pending Technical Approval)  
**Date:** 2026-12-02  

This roadmap sequences work from the **verified current baseline** (Backend Phase 1–2 H2-verified + untracked `V2`/`V3` tenant persistence; Frontend F0–F3.2 approved, F3.3 implemented pending review) toward a production-ready commercial SaaS platform.

### Authoritative Flyway Migration Sequence

| Version | Status | Phase | Scope (Single Authoritative Definition) |
|---|---|---|---|
| `V1` | **Existing (H2 Verified; MySQL 8 Pending)** | Baseline | `enquiries` table & indexes |
| `V2` | **Existing (Untracked; MySQL 8 Pending)** | Baseline | `users`, `colleges`, `college_memberships`, `enquiries.college_fk_id` |
| `V3` | **Existing (Untracked; MySQL 8 Pending)** | Baseline | `TIMESTAMP(6)` precision |
| `V4` | **Proposed** | Phase 1 | `SPRING_SESSION`, `verification_tokens`, `users.email_verified`, `enquiries.user_fk_id`, `tracking_token_*`, `enquiries.college_fk_id NOT NULL` |
| `V5` | **Proposed (Single `V5`)** | Phase 2 | `colleges` profile extension, `courses`, `admission_cycles`, `fee_structures`, `eligibility_criteria`, plus `CollegeStatus` (`SUSPENDED`/`PENDING_APPROVAL`) adjustments if `DEC-11` Option A is approved |
| `V6` | **Proposed** | Phase 3 | `documents`, `document_chunks`, `document_processing_jobs`, `conversations`, `messages`, `message_citations`, `message_feedback` |
| `V7` | **Proposed (Subject to `HR-02`)** | Phase 4 | `enquiry_responses`, `enquiry_status_history`, `enquiries.assigned_to_user_id`, `student_profiles`, `saved_colleges`, `notifications`, plus `role_permissions` & `MembershipRole.COLLEGE_STAFF` compatibility |
| `V8` | **Proposed (Consumes `V7`)** | Phase 5 | `subscription_plans`, `tenant_subscriptions`, `usage_metrics`, `platform_audit_logs`, `college_audit_logs`, `support_tickets`, `course_shortlists`, `student_documents`, `student_document_shares`, `notification_preferences`, `user_mfa_secrets` |

---

## Phase 0: Baseline Stabilization, F3.3 Sign-Off & Real MySQL 8 Verification
- **Objective:** Close all pending verification gates on existing code (including internal review of Frontend F3.3; enquiry tracking privacy hardening is owned by Phase 1) before adding new features.
- **Features:** `L-01` (MySQL 8 verification), `L-02` (Docker Compose fix), `L-03` (CI/CD workflows).
- **Dependencies:** Docker Desktop / MySQL 8.4 availability.
- **Implementation Order:** 1) F3.3 code review → 2) Restore `deployment/docker-compose.yml` → 3) Run live MySQL 8 verification (`G1`–`G5`) + Testcontainers profile → 4) Enable GitHub Actions CI (`backend-ci.yml`, `frontend-ci.yml`).
- **Required Backend Readiness:** `mvnw test` + MySQL 8 Testcontainers passing (`V1`–`V3`).
- **Required Frontend Work:** None (F3.3 already implemented; fix review findings only).
- **Testing Requirements:** MySQL 8 integration tests for `V1`–`V3`, Hibernate `ddl-auto: validate`, and existing persistence services.
- **Security Requirements:** Keep `.env` untracked; **block any public deployment** of `GET /api/v1/enquiries/{id}` until Phase 1 privacy hardening (`DEC-02`) is complete.
- **Acceptance Criteria:** CI green on `backend/` and `frontend/`; MySQL 8 verification signed off; F3.3 approved for **internal/alpha use only** (not public exposure).
- **Definition of Done:** F3.3 approved; `V1`–`V3` verified on MySQL 8; CI running on every PR; public exposure explicitly gated on Phase 1.

---

## Phase 1: Authentication, Session Security, Privacy Hardening & Immutable Tenant Isolation (P0)
- **Objective:** Establish server-side authentication, RBAC, CSRF/XSS controls, immutable `college_pk_id` tenant isolation, and enquiry tracking privacy before any public or demo exposure.
- **Features:** `B-01`, `B-02`, `B-03`, `B-04`, `B-05`, `B-06`, `B-07`, `J-02` (Transactional Email), `A-06` & `A-07` security/privacy hardening.
- **Dependencies:** Phase 0 complete; Decisions `DEC-01`, `DEC-02`, `DEC-03`, `DEC-06`, `DEC-09` approved.
- **Implementation Order:**
  1. Add `spring-boot-starter-security`, `spring-session-jdbc`, `spring-boot-starter-mail`.
  2. **Proposed Flyway `V4` & Safe `enquiries.college_fk_id NOT NULL` Strategy (`MED-03`):**
     - Add `SPRING_SESSION` tables, `verification_tokens`, `users.email_verified`, `enquiries.user_fk_id` (nullable), `enquiries.tracking_token_hash`, `tracking_token_expires_at`, `tracking_token_revoked_at`.
     - **Safe `enquiries.college_fk_id NOT NULL` Enforcement (6-Step Gate — Never silently delete records or assign arbitrary tenant IDs):**
       1. *Preflight NULL Check:* Identify rows where `college_fk_id IS NULL` (`SELECT id, enquiry_id, college_id FROM enquiries WHERE college_fk_id IS NULL`).
       2. *Preflight Orphan Check:* Identify rows whose `college_id` slug has no matching `colleges.college_id` (`LEFT JOIN colleges c ON e.college_id = c.college_id WHERE c.id IS NULL`) or invalid `college_fk_id` (`LEFT JOIN colleges c ON e.college_fk_id = c.id WHERE e.college_fk_id IS NOT NULL AND c.id IS NULL`).
       3. *Explicit Invalid-Record Handling:* Backfill `college_fk_id` only from exact `colleges.college_id` matches; export/quarantine any unresolved or orphaned rows for operator remediation.
       4. *Migration-Abort Behavior:* Abort `V4` (`SIGNAL SQLSTATE '45000'` or pre-migration Java check) if any `NULL` or orphaned rows remain after deterministic backfill.
       5. *Validation Before `NOT NULL`:* Assert `COUNT(*) == 0` for `college_fk_id IS NULL` before executing `ALTER TABLE enquiries MODIFY COLUMN college_fk_id BIGINT NOT NULL`.
       6. *Post-Migration Verification:* Verify `0` nulls, active `fk_enquiries_college` constraint, and Hibernate `ddl-auto: validate` pass.
  3. Implement `SecurityFilterChain` (`HttpOnly` cookie session, `CookieCsrfTokenRepository` + `SpaCsrfTokenRequestHandler`, strict CORS, CSP headers, `BCryptPasswordEncoder`).
  4. Clearly separate auth/provisioning flows & feature gates (`HR-04`, `HR-06`):
     - **Admin Authentication & Provisioning (`B-03`, `B-04`, `DEC-09`):** Bootstrap CLI/seed for initial `PLATFORM_ADMIN` & demo `COLLEGE_ADMIN` accounts (disabled in prod defaults).
     - **Student Self-Registration, Verification & Recovery (`B-02`, `B-05`, `B-06`):** Implemented behind explicit feature gate `app.auth.self-registration-enabled` (`false` in Release 2 provisioned-only beta; `true` in Release 3 public launch).
  5. Implement `TenantContextFilter` + `TenantAccessService` (`B-07`): Resolve public slugs to immutable `college_pk_id`; enforce `CollegeMembership` (`ACTIVE`, `COLLEGE_ADMIN` — and proposed `COLLEGE_STAFF` once added) for institutional endpoints, and `CollegeStatus.ACTIVE` + `user_fk_id` ownership for global/college-scoped student endpoints (no per-college `CollegeMembership` required for students).
  6. Harden `POST /api/v1/enquiries` (`A-06`: active `college_pk_id` FK + rate limit) and enquiry tracking (`A-07`: `POST /api/v1/enquiries/track` with 256-bit CSPRNG opaque token in POST body, never URL/logs + `/api/v1/student/enquiries/{id}` for authenticated owners). **Privacy hardening is implemented here in Phase 1; general public enablement occurs in Release 3 (`HR-06`).**
  7. Frontend **F4**: `httpClient` (`withCredentials`, CSRF), `useAuth()`, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `ProtectedRoute`, `RoleGuard`, real `AppHeader`.
- **Testing Requirements:** Spring Security `@WebMvcTest` & MySQL integration tests (401/403/CSRF/XSS headers/cross-tenant isolation/public PII masking); Vitest + MSW auth & privacy tests.
- **Security Requirements:** Zero plaintext passwords; single-use hashed tokens; rate limiting on auth/enquiry endpoints; session invalidation on logout/password reset.
- **Acceptance Criteria:** Unauthenticated callers cannot access protected routes or student PII; cross-tenant calls fail closed (`403`/`404`).
- **Definition of Done:** Auth, RBAC, immutable `college_pk_id` isolation, and enquiry privacy verified on MySQL 8.

---

## Phase 2: Public College Discovery & Structured Catalog (P0/P1)
- **Objective:** Enable prospective and registered students to discover active colleges, browse profiles, courses, fees, and eligibility, and submit enquiries using real colleges.
- **Features:** `A-01`, `A-02`, `A-04`, `A-05`, `A-08`, `F-02`, `F-03`, `F-04`.
- **Dependencies:** Phase 1 (Admin auth & immutable `college_pk_id` tenant enforcement); `DEC-11` approval status.
- **Implementation Order:**
  1. **Proposed Flyway `V5` (Single Authoritative `V5`):** Extend `colleges` (profile metadata, city, state, accreditation, `is_published`), add `courses`, `admission_cycles`, `fee_structures`, `eligibility_criteria` (all with `college_fk_id`), **and** if `DEC-11` Option A is approved, incorporate `CollegeStatus` (`SUSPENDED`, `PENDING_APPROVAL`) schema/data adjustments into this same `V5` migration (never create a second `V5` migration; existing `CollegeStatus` has `ACTIVE` and `INACTIVE` only).
  2. Public read APIs (`/api/v1/public/colleges/**`) returning `ACTIVE` + `PUBLISHED` colleges only.
  3. College Admin CRUD APIs (`/api/v1/admin/colleges/{collegeSlug}/profile`, `/courses`, `/admissions`, `/fees`) resolving slug to `college_pk_id`.
  4. Frontend: Commercial `HomePage`, `/colleges` directory, `/colleges/:collegeSlug` tabbed profile, `/faq`, and searchable college selector in `EnquiryForm`.
- **Testing Requirements:** Public vs. admin authorization tests, pagination/filter tests, frontend RTL/MSW tests.
- **Security Requirements:** Unpublished/suspended colleges return `404` on public endpoints; cache keys prefixed with `t:{college_pk_id}:`.
- **Acceptance Criteria:** Students can search colleges, view courses/fees/eligibility, and submit an enquiry to a selected active college.
- **Definition of Done:** Public discovery & college catalog CRUD verified end-to-end.

---

## Phase 3: Document Management & Tenant-Scoped RAG Knowledge Base (P0)
- **Objective:** Deliver durable, tenant-isolated college PDF ingestion and citation-backed AI Q&A without cross-system consistency gaps.
- **Features:** `F-07`, `H-01`, `H-02`, `H-03`, `H-04`, `H-05`, `I-01`–`I-07`, `D-01`–`D-07`.
- **Dependencies:** Phase 1 (Auth & `college_pk_id` isolation), Phase 2 (Active colleges), `DEC-04`, `DEC-05`, `DEC-08`, `DEC-10` approved, Qdrant & AI keys.
- **Implementation Order:**
  1. Add `spring-ai-*`, `qdrant` client, `apache-pdfbox` to `backend/pom.xml`.
  2. Flyway `V6`: `documents`, `document_chunks`, `document_processing_jobs` (outbox/retry/reconciliation), `conversations`, `messages`, `message_citations`, `message_feedback` (all carrying `college_fk_id`).
  3. Implement `DocumentStorageService` (`kb/colleges/{college_pk_id}/{uuid}.pdf`), upload validation (MIME, `%PDF` magic bytes, size), quarantine scan hook, and durable async worker (`FOR UPDATE SKIP LOCKED`) for PDFBox → chunking → embeddings → idempotent Qdrant upsert (`college_pk_id` payload).
  4. Implement compensating deletion/reprocessing outbox jobs + scheduled reconciliation job.
  5. Implement `RagService` (mandatory `college_pk_id` Qdrant filter, prompt-injection delimiters, output citation validation, **model-calibrated** abstention threshold) + `ChatController`.
  6. Frontend: Admin Document & KB portal (`/admin/documents`); Student AI Chat UI (`/colleges/:collegeSlug/chat`, `/chat`) with citations drawer, suggested/follow-up questions, abstention-to-enquiry escalation, and feedback.
  7. Run 50-question RAG Evaluation Harness (`docs/evaluation-plan.md`, `I-07`) to calibrate thresholds and verify 0 cross-tenant leaks.
- **Testing Requirements:** PDFBox tests, Qdrant Testcontainer cross-tenant isolation tests, outbox retry/compensating cleanup tests, RAG evaluation harness, frontend MSW tests.
- **Security Requirements:** Mandatory `college_pk_id` filter in Qdrant wrapper; prompt-injection defense; AI rate/quota limits; `nosniff` + `attachment` downloads.
- **Acceptance Criteria:** 0 cross-tenant retrieval leaks; calibrated retrieval threshold documented; durable cleanup on doc deletion verified.
- **Definition of Done:** RAG pipeline, outbox consistency, and evaluation harness pass end-to-end.

---

## Phase 4: Enquiry Management, Student Portal & Notifications (P0/P1)
- **Objective:** Complete the two-sided enquiry loop, registered student portal (with isolated personal docs), and notifications.
- **Features:** `E-01`–`E-05`, `C-01`–`C-04`, `C-07`, `C-08`, `F-01`, `F-05`, `J-01`, `J-03`.
- **Dependencies:** Phase 1 (Auth), Phase 2 (Colleges/Courses), Phase 3 (AI Chat history), and `HR-02` (`COLLEGE_STAFF`) approval.
- **Implementation Order:**
  1. **Proposed Flyway `V7`:** `enquiry_responses` (`PUBLIC` | `INTERNAL_NOTE`), `enquiry_status_history`, `enquiries.assigned_to_user_id`, `student_profiles`, `saved_colleges`, `notifications`, **plus** (subject to `HR-02` approval) `role_permissions` and `MembershipRole.COLLEGE_STAFF` support (preserving existing `STUDENT` and `COLLEGE_ADMIN` rows in `college_memberships.role VARCHAR(30)`).
  2. Backend: College staff enquiry triage/reply/note/assign APIs; Student portal APIs (dashboard, profile, enquiry history, saved colleges); In-app notification + email trigger on enquiry reply.
  3. Frontend: `/admin/enquiries` triage workspace; `/admin/staff` invite/role management; `/student/*` portal pages; live `AppHeader` notification bell.
- **Testing Requirements:** Internal note visibility tests (never leaked to student DTOs); enum compatibility & `V7` migration tests preserving `STUDENT`/`COLLEGE_ADMIN` memberships; staff permission matrix & negative escalation tests; notification isolation tests.
- **Security Requirements:** Strict separation of `INTERNAL_NOTE` vs. `PUBLIC` responses; staff limited to `college_pk_id`.
- **Acceptance Criteria:** Staff can triage, assign, add internal notes, and reply; students receive notifications and view full history.
- **Definition of Done:** Full student-to-college enquiry lifecycle verified end-to-end.

---

## Phase 5: Platform Super Admin, Analytics, Admin MFA & Commercial SaaS (P1/P2)
- **Objective:** Enable SaaS governance, separated platform/tenant audit logs, Admin MFA, personal student document vault, and analytics.
- **Features:** `G-01`–`G-07`, `K-01`–`K-04`, `B-09` (Admin MFA), `E-06` (CSV export), `F-06` (Granular permissions), `A-03` (Advanced filters), `C-05`, `C-06` (Personal student docs), `J-04`.
- **Dependencies:** Phases 1–4; `DEC-07` approved.
- **Implementation Order:**
  1. **Proposed Flyway `V8` (consumes `V7` `role_permissions` model):** `subscription_plans`, `tenant_subscriptions`, `usage_metrics`, `platform_audit_logs`, `college_audit_logs`, `support_tickets`, `course_shortlists`, `student_documents` (`user_fk_id NOT NULL`, `students/{user_pk_id}/{uuid}.pdf`, never indexed in Qdrant), `student_document_shares`, `notification_preferences`, `user_mfa_secrets`.
  2. Backend: Platform Admin APIs (onboarding approval, suspension enforcement, quota checks, separated audit log queries, platform analytics); College Analytics & CSV export (formula-injection sanitized); Admin TOTP MFA enrollment & enforcement.
  3. Frontend: `/platform/*` Super Admin console; `/admin/analytics` & exports; `/student/documents` & course comparison; Admin MFA setup UI.
- **Testing Requirements:** Quota/suspension enforcement tests, MFA enforcement tests, CSV export tenant isolation tests, separated audit log tests.
- **Security Requirements:** `PLATFORM_ADMIN` & `COLLEGE_ADMIN` MFA enforced per `DEC-07`; personal student docs isolated from college KB.
- **Acceptance Criteria:** Suspended colleges blocked immediately; Admin MFA active; separated audit logs queryable.
- **Definition of Done:** Platform governance, MFA, and analytics verified.

---

## Phase 6A: Minimum Production Hardening for Public MVP Launch (P0/P1 — Release 3 Gate)
- **Objective:** Deliver the minimum production security, observability, and legal baseline required before any public launch (`Release 3`).
- **Features:** `L-04` (Rate Limiting & Abuse Protection), `L-05` (Structured Logging, Monitoring & Alerting baseline), `L-06` (HTTPS / Reverse Proxy & Security Headers), `L-08` (Legal Pages — Privacy Policy & Terms of Service).
- **Dependencies:** Phases 0–4 (Phase 1 Auth/Privacy, Phase 2 Catalog, Phase 3 RAG, Phase 4 Enquiry/Notification loop). **Does NOT depend on Phase 5.**
- **Implementation Order:**
  1. Production `Dockerfile`s + Nginx/Caddy TLS reverse proxy (`L-06`: HTTPS, HSTS, CSP, `X-Frame-Options`, `forward-headers-strategy: native`).
  2. Token-bucket rate limiting (`L-04`) across `/api/v1/auth/**`, `POST /api/v1/enquiries`, `POST /api/v1/enquiries/track`, and `/api/v1/**/chat/**`.
  3. Structured JSON logging, Actuator/Prometheus metrics, and health/error alerting (`L-05`: zero PII/tokens in logs).
  4. Public legal pages `/privacy` and `/terms` (`L-08`) with DPDP Act 2023 / GDPR notices.
- **Testing Requirements:** Security header scan, rate-limit burst tests (`429`), TLS/proxy forwarding verification, zero-PII log inspection.
- **Security Requirements:** Zero exposed secrets, TLS 1.2/1.3 only, non-root containers, enforced rate limits.
- **Acceptance Criteria:** Security headers & HTTPS verified; rate limits active; structured logging & alerts operational; `/privacy` & `/terms` live.
- **Definition of Done:** **Release 3 (`MVP Release`) launch gate passed.**

---

## Phase 6B: Commercial Hardening, Compliance & Scale Readiness (P1/P2 — Release 4 & 5 Gate)
- **Objective:** Complete commercial-grade reliability, disaster recovery, performance benchmarking, active session controls, and DPDP/GDPR data-rights automation.
- **Features:** `L-07` (Automated Backups & DR Runbook — Release 4), `L-09` (DPDP/GDPR Data Retention, Export & Account Deletion — Release 5), `B-08` (Active Session Management & Revocation — Release 5).
- **Dependencies:** Phases 0–5 and Phase 6A.
- **Implementation Order:**
  1. Automated daily `mysqldump` + Qdrant snapshot backup scripts and tested restore drill (`L-07` — required for Release 4).
  2. Measurable load & performance benchmarking (50 concurrent users, 10k enquiries / 1k docs, warm JVM; internal API P95 < 300ms separate from external LLM latency).
  3. Active session management & user-initiated session revocation (`B-08` — Release 5).
  4. Automated DPDP Act 2023 & GDPR data export/deletion workflows (`L-09` — Release 5, pending legal counsel sign-off).
- **Testing Requirements:** Load tests (k6/JMeter), OWASP ZAP scan, backup-restore verification drill, session revocation & GDPR export/erasure tests.
- **Security Requirements:** Encrypted off-site backups, verified session invalidation, compliant data-erasure audit trail.
- **Acceptance Criteria:** Verified backup restore (`L-07`), performance targets met, `B-08` & `L-09` verified.
- **Definition of Done:** Commercial `Release 4` (`L-07`) and `Release 5` (`B-08`, `L-09`) production checklists 100% signed off.
