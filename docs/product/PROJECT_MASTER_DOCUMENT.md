# Project Master Document — AI College Enquiry Assistant

**Document Version:** `2.0.0`  
**Updated:** 2026-12-05  
**Architecture:** Multi-Tenant SaaS Modular Monolith (Spring Boot 4.1.1 / Java 21 + React 19 / TypeScript / Vite 8 / MySQL 8.4 / Qdrant)

---

## 1. Platform Overview

**AI College Enquiry Assistant** is a multi-tenant, tenant-isolated SaaS platform enabling prospective and registered students to discover institutions, inspect official Courses & Fees knowledge documents, compare colleges side by side, ask citation-backed AI assistant questions, and submit/track formal enquiries managed by college admissions teams and governed by a Platform Super Admin.

---

## 2. Implemented Architecture & Persistence

### Backend (`backend/`)
- **Database Schema (`V1`–`V10` Flyway migrations, `ddl-auto: validate`):**
  - `V1`: Core `enquiries` table and tenant/category indexes.
  - `V2`–`V3`: `users`, `colleges`, `college_memberships`, `enquiries.college_fk_id`, and `TIMESTAMP(6)` precision.
  - `V4`: `SPRING_SESSION` JDBC sessions, `verification_tokens`, `users.email_verified`, `enquiries.user_fk_id`, `tracking_token_*` (SHA-256 hashed 256-bit tokens).
  - `V5`: `enquiry_responses`, `enquiry_status_history`, `student_profiles`, `saved_colleges`, `notifications`, `role_permissions`.
  - `V6`: `documents`, `document_chunks`, `document_processing_jobs`, `conversations`, `messages`, `message_citations`, `message_feedback`.
  - `V7`–`V8`: `subscription_plans`, `tenant_subscriptions`, `usage_metrics`, `platform_audit_logs`, `college_audit_logs`, `support_tickets`, `user_mfa_secrets`, `student_documents`, `notification_preferences`.
  - `V9`: `college_ai_settings` (per-college assistant persona, welcome message, abstention fallback notice, `top_k`, and `similarity_threshold`).
  - `V10`: `rag_evaluation_datasets`, `rag_evaluation_questions`, `rag_evaluation_runs`, `rag_evaluation_results` (Phase 14 RAG benchmark, run history, and per-question retrieval/groundedness telemetry).
- **Tenant Isolation & Security:**
  - Server-side slug-to-immutable-`college_pk_id` resolution via `TenantAccessService` (`ACTIVE` college and `ACTIVE` institutional membership checks).
  - `HttpOnly` JDBC sessions (`COLLEGE_SESSION`), SPA CSRF (`CookieCsrfTokenRepository` + `SpaCsrfTokenRequestHandler`), strict CORS allowlist, CSP (`default-src 'self'; frame-ancestors 'none'; object-src 'none'`), TOTP MFA with AES-256 encrypted secrets, and `ActiveUserSessionFilter` live account/role re-validation.
  - Pessimistic row locking (`findByIdForUpdate`) for document upload, AI query, and staff seat quota enforcement under MySQL `REPEATABLE READ`.
- **AI/RAG & Document Pipeline:**
  - Apache PDFBox extraction with `%PDF-` magic-byte verification, size cap, symlink-safe storage (`DocumentStorageService`), failure state persistence (`FAILED` + `errorMessage`), and post-commit vector/file cleanup.
  - Mandatory `college_pk_id` metadata filtering in `TenantVectorStoreService` (supports Qdrant 384-dim and InMemory fallback) + `QuestionAnswerAdvisor` + DB-verified chunk citations + abstention on insufficient evidence.
- **Transactional Email:**
  - `TransactionalEmailEventListener` (`@TransactionalEventListener(AFTER_COMMIT)` + `@Async("mailTaskExecutor")`) dispatching via `SmtpTransactionalEmailService` (`app.mail.enabled=true`) or `NoOpTransactionalEmailService` (`app.mail.enabled=false`).

### Frontend (`frontend/`)
- **Permanent UI/UX Design Standard:** All public, student, admin, platform, and authentication interfaces adhere to [UI_UX_DESIGN_STANDARD.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/frontend/UI_UX_DESIGN_STANDARD.md) (accessibility target WCAG 2.2 AA, `1440×900` / `768×1024` / `390×844` responsive verification, 8-step gated audit/approval/implementation workflow, and protection of approved screens).
- **Design System:** Brand violet accent (`#6d28d9`), paper-neutral tokens (`--color-background`, `--color-surface`, `--color-border`), editorial landing typography (`Instrument Serif` hero display `h1` only, `Inter` UI/body, `JetBrains Mono` PDF citations/metadata), Lucide icons (`1.5` stroke), and local assets (`public/favicon.svg`, `public/campus-hero.jpg`).
- **Public Portal:**
  - `/` (`HomePage` with asymmetric `5/7` editorial hero, `/campus-hero.jpg`, source-cited RAG specimen preview, numbered capabilities, and role pathways), dedicated `PublicLayout` / `PublicHeader` / 4-column `PublicFooter`, `/about`, `/contact`, `/help`, `/colleges` (`ExploreCollegesPage`), `/colleges/:collegeSlug` (`CollegeDetailPage` with structured Courses, Fees, and Policy sections), `/colleges/compare` (`CollegeComparePage` side-by-side comparison for up to 4 active colleges), `/enquiries/new`, `/enquiries/track`, `/health`, `/privacy`, `/terms`.
- **Authentication & Recovery:**
  - `/login`, `/register` (dual password visibility toggles + soft-lavender framed cards), `/verify-email`, `/forgot-password`, `/reset-password` (hash fragment `#token=` extraction with history scrub).
- **Student Portal:**
  - `/student/dashboard`, `/student/enquiries`, `/student/saved-colleges`, `/chat`, `/student/chat-history`, `/student/documents` (private Personal Vault excluded from Qdrant), `/student/profile`, `/student/settings` (password, TOTP MFA, active sessions, notification preferences, DPDP/GDPR JSON export).
- **College Admin & Staff Portal:**
  - `/admin/dashboard` (KPIs + 30-day Enquiry Trend chart + Quick Actions), `/admin/enquiries` (filtered paginated triage + official replies/internal notes), `/admin/responses`, `/admin/documents`, `/admin/staff`, `/admin/chat`, `/admin/analytics` (KPIs, CSV export, role permissions, audit logs, support tickets, chat logs), `/admin/settings`.
- **Platform Super Admin Portal:**
  - `/platform` (`PlatformAdminPage`: tenant onboarding/approval/suspension, initial `COLLEGE_ADMIN` assignment, subscription plan management, cross-tenant analytics, user enable/disable, support ticket resolution, platform audit logs).
  - `/platform/rag-evaluation` (`RagEvaluationPage`: internal RAG evaluation benchmark runner, Recall@K/MRR/Precision@K/Citation/Groundedness/Abstention KPIs, 12-category breakdown, P95 latency analysis, run comparison deltas, flagged query table, and JSON/CSV report exports).

---

## 3. Verified Quality & Test Coverage

| Suite | Scope | Latest Verified Result |
|---|---|---|
| **Frontend Quality Gate** | `prettier --check .`, `tsc --noEmit`, `eslint .`, `vite build` | **PASSED** (`3.08s` production build, lazy route chunks, `0` warnings) |
| **Frontend Unit & Integration** | Vitest + React Testing Library + MSW (`16` files, incl. `FloatingAIAssistant`) | **81/81 PASSED** |
| **Backend Automated (H2)** | `./mvnw.cmd test` (includes `ProductionSecurityAuditIntegrationTests`) | **120/120 PASSED** |
| **Backend Automated (MySQL 8.4)** | `./mvnw.cmd test -Dspring.profiles.active=mysqltest` (with `ProductionSecurityAuditIntegrationTests` & Flyway `V1`–`V9`) | **120/120 PASSED** (`08:15 min`) |
| **Live Browser E2E (Chromium)** | Public, Detail/Compare, Student, College Admin, Platform Admin, Floating AI Robot Assistant across `1440x900`, `768x1024`, `390x844` | **PASSED** (`0` console/page/HTTP errors, `0` horizontal overflow) |
| **Phase 13 Release Readiness** | [PHASE_13_RELEASE_READINESS_REPORT.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/audits/PHASE_13_RELEASE_READINESS_REPORT.md) (MySQL backup/restore, Qdrant `384`-dim snapshot, Docker images `prod-check`, mocked SMTP `3/3`) | **READY FOR STAGING** (Live external `SMTP` & `AI_API_KEY` **BLOCKED** pending credentials; Next Phase: **Phase 14 — RAG Evaluation & AI Reliability**) |
| **Phase 14 — RAG Evaluation & AI Reliability** | [RAG_EVALUATION_FRAMEWORK.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/ai/RAG_EVALUATION_FRAMEWORK.md), [PHASE_14_RAG_EVALUATION_REPORT.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/audits/PHASE_14_RAG_EVALUATION_REPORT.md) (`120`-Q benchmark across `12` categories & `3` synthetic tenants; H2 `122/122`, MySQL 8.4 `122/122`, Live Qdrant `127.0.0.1:16354`, Frontend `84/84`) | **PASSED** (`89.09%` Recall@5 / `93.64%` at `k=8`, `100%` tenant isolation, `94.22%` groundedness, `95.0%` abstention; Live OpenAI LLM-as-judge **BLOCKED_NO_API_KEY** pending `AI_API_KEY`) |
| **Public Website Audit & Footer** | Dedicated `PublicLayout` (no sidebar/breadcrumbs), `PublicHeader`, 4-column `PublicFooter`, `AboutPage` (`/about`), `SupportPage` (`/help`, `/contact`), custom 404, per-route titles/meta (`useDocumentMeta`), verified at `1440x900`, `768x1024`, `390x844` | **PASSED** (`0` console/page/HTTP errors, `0` overflow across all public routes) |
| **Final E2E Acceptance Test** | [FINAL_ACCEPTANCE_TEST_REPORT.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/audits/FINAL_ACCEPTANCE_TEST_REPORT.md), [FINAL_BUG_REPORT.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/audits/FINAL_BUG_REPORT.md), [FINAL_TEST_EVIDENCE.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/audits/FINAL_TEST_EVIDENCE.md) | **PASSED FOR STAGING** (`354/356` passed, `0` failed, `2` external SMTP/OpenAI blocked in `local` profile) |
| **Final Visual Audit (Chromium)** | Rendered screenshot inspection vs. UI collage across `1440x900`, `768x1024`, `390x844`: Student Dashboard, College Admin Dashboard, Enquiry Management (queue + triage detail), Sidebars & Headers, Mobile Drawer, College Detail & Comparison | **PASSED** (`AdminEnquiriesPage` mobile card layout added `<640px` to eliminate status badge & action clipping; 0 console/page/HTTP errors, 0 horizontal overflow) |
| **Production Readiness & Security Audit** | [SECURITY_AUDIT_REPORT.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/audits/SECURITY_AUDIT_REPORT.md), [PRODUCTION_READINESS_REPORT.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/audits/PRODUCTION_READINESS_REPORT.md), [DEPLOYMENT_GUIDE.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/DEPLOYMENT_GUIDE.md), [STAGING_DEPLOYMENT_CHECKLIST.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/STAGING_DEPLOYMENT_CHECKLIST.md), [BACKUP_AND_RECOVERY_GUIDE.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/BACKUP_AND_RECOVERY_GUIDE.md), [.env.staging.example](file:///d:/GitHubProjects/ai-college-enquiry-assistant/.env.staging.example) | **READY FOR STAGING** (`backend/Dockerfile` + `frontend/Dockerfile` built, `docker-compose.prod.yml` validated with `.env.example` & `.env.staging.example`; prod secrets/TLS pending before public launch) |

---

## 4. Production Deployment Notes & Deferred Items

- **External AI / Email Providers:** Production deployment requires configuring `AI_API_KEY`, `QDRANT_HOST`, `MFA_ENCRYPTION_KEY`, and `APP_MAIL_ENABLED=true` with SMTP credentials. Local/test verification ran with `LocalHashEmbeddingModel`, `GroundedFallbackChatModel`, Qdrant (`127.0.0.1:16354`), and `NoOpTransactionalEmailService` (`SmtpTransactionalEmailService` verified via mocked `JavaMailSender` tests).
- **Deferred Enhancements:** Payment gateway billing automation, external OAuth2 social login, dedicated malware/antivirus scanner integration, and native mobile applications remain out of scope for this release.
