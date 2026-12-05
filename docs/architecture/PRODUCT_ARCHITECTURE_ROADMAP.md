# Product Architecture Roadmap
## AI College Enquiry Assistant

**Document Status:** Remediated Architecture Roadmap (`v1.0.3` — Pending Technical Approval)  
**Date:** 2026-12-02  
**Architectural Style:** Spring Boot 4.1.1 Modular Monolith + React 19 SPA  

---

## 1. System Architecture

The system follows a **modular monolith** architecture to maximize development velocity, transactional integrity within MySQL, and operational simplicity while enforcing strict internal module boundaries.

```text
[Browser / React 19 SPA]
        │  HTTPS (Cookies + X-XSRF-TOKEN + CSP)
        ▼
[Reverse Proxy (Nginx / Caddy)] ──► Serves static Vite build & terminates TLS
        │  /api/v1/*
        ▼
[Spring Boot 4.1.1 Modular Monolith (Java 21)]
  ├── auth & security      (Spring Security, Spring Session JDBC, RBAC, MFA)
  ├── tenant & college     (Slug->college_pk_id resolution, Courses, Fees)
  ├── enquiry              (Public & Staff Enquiry Lifecycle, Notes, Replies)
  ├── student              (Profiles, Saved Colleges, Shortlists, Personal Docs)
  ├── document             (Quarantine, Validation, Storage Abstraction, Outbox)
  ├── rag & ai             (PDFBox, Chunking, Spring AI, Qdrant Client)
  ├── notification         (In-App Notifications, SMTP Email)
  └── platform & audit     (Super Admin, Quotas, Platform/Tenant Audit Logs)
        │                       │                       │
        ▼                       ▼                       ▼
   [MySQL 8.4]             [Qdrant]           [Object / File Storage]
 (Relational + Sessions   (Tenant Vectors    (Tenant-Isolated KB &
  + Durable Job Outbox)    by college_pk_id)  Student-Isolated Vault)
```

---

## 2. Frontend Architecture

**Verified Baseline:** React 19, TypeScript 5.9, Vite 8, Tailwind CSS v4, React Router 8, Axios, TanStack Query v5, React Hook Form, Zod v4, Lucide React, Vitest + RTL + MSW.

### Target Evolution
1. **Route & Role Structure:**
   - **Public Routes:** `/`, `/colleges`, `/colleges/:collegeSlug`, `/enquiries/new`, `/enquiries/track`, `/faq`, `/legal/*`.
   - **Auth Routes:** `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`.
   - **Protected Student Routes (`/student/*`):** Dashboard, Profile, Saved Colleges, Shortlists, Enquiries, AI Chat (`/chat`, `/colleges/:collegeSlug/chat`), Personal Documents, Notifications, Settings.
   - **Protected College Admin/Staff Routes (`/admin/*`):** Dashboard, Enquiries, College Profile, Courses/Fees/Admissions, Knowledge-Base Documents, Staff, Analytics.
   - **Protected Platform Super Admin Routes (`/platform/*`):** Tenants, Onboarding Approvals, Subscriptions/Quotas, Audit Logs, Platform Analytics.
2. **Auth, CSRF & XSS Defense:**
   - Enable `withCredentials: true` and `X-XSRF-TOKEN` in `httpClient.ts`.
   - Enforce strict Content Security Policy (CSP) headers, React automatic output encoding, zero `dangerouslySetInnerHTML`, and strict URL/markdown sanitization for AI responses.
   - Replace `AppHeader.tsx` placeholders with `useAuth()` (`GET /api/v1/auth/me`) and `TenantSwitcher` (for institutional staff/admins holding multiple `CollegeMembership`s).

---

## 3. Backend Architecture

**Verified Baseline:** Java 21, Spring Boot 4.1.1, Spring WebMVC, Spring Data JPA (`open-in-view: false`), Flyway (`ddl-auto: validate`), MySQL 8 connector, `DatabaseConfigValidator`, `GlobalExceptionHandler`, `ApiResponse<T>`.

### Target Evolution
- **Package Modularization:** Cohesive feature packages (`auth`, `tenant`, `college`, `enquiry`, `student`, `document`, `rag`, `notification`, `platform`, `common`).
- **Canonical API Contract:** Standardize on `/api/v1/` and `ApiResponse<T>` / `PageResponse<T>`.
- **Async Execution:** Bounded `ThreadPoolTaskExecutor` polling a durable MySQL `document_processing_jobs` / `outbox_events` table for PDF ingestion, Qdrant sync, and email dispatch.
- **Rate Limiting:** Token-bucket rate limiting on `/api/v1/auth/**`, `POST /api/v1/enquiries`, `GET /api/v1/enquiries/**`, and `/api/v1/**/chat/**`.

---

## 4. Multi-Tenant Architecture & Immutable Tenant Isolation

**Critical Correction:** Public slugs (`colleges.college_id`, e.g., `mit-coe`) are mutable/human-readable routing identifiers and **must never be treated as authorization credentials or primary isolation keys**. All internal tenant isolation must use the **immutable internal college identifier** (`colleges.id` `BIGINT` primary key, `college_pk_id`).

### 4.1 Ten-Surface Isolation Model
1. **Tenant Resolution:** `TenantContextFilter` extracts the requested slug (`X-College-Id` or path `{collegeSlug}`), queries `CollegeRepository` to resolve it to immutable `college_pk_id` (`Long`) and `CollegeStatus`, and binds a request-scoped `TenantContext(collegePkId, collegeSlug, status)` cleared in `finally`. Unknown or `SUSPENDED`/`INACTIVE` colleges fail closed (`404`/`403`).
2. **Tenant Authorization & Student Endpoint Separation:**
   - **Institutional Endpoints (`/api/v1/admin/colleges/{collegeSlug}/**`):** `TenantAccessService` verifies an `ACTIVE` `CollegeMembership` matching `(principal.id, tenantContext.collegePkId)` and checks `MembershipRole` (`COLLEGE_ADMIN` or proposed `COLLEGE_STAFF`) / permissions.
   - **Global Student Endpoints (`/api/v1/student/**` — Scenario A: Global Student Dashboard):** Authenticated student (`PlatformRole.USER`) queries across multiple colleges using `principal.id` (`user_fk_id`). Ownership is verified on every returned resource while preserving each record's `college_fk_id`/slug; **no single `TenantContext` is required**.
   - **College-Scoped Student Endpoints (`/api/v1/colleges/{collegeSlug}/chat/**`):**
     - *Scenario B (Starting a New AI Conversation):* Requires authenticated student, resolved `college_pk_id` with `CollegeStatus == ACTIVE`, and AI feature enabled for that college; creates `conversations` row with both `user_fk_id` and `college_fk_id` (no pre-existing resource ownership check).
     - *Scenario C (Retrieving an Existing Conversation):* Verifies `conversation.user_fk_id == principal.id`, verifies `conversation.college_fk_id == resolvedCollegePkId`, verifies college remains `ACTIVE`, and enforces mandatory Qdrant `college_pk_id` filtering.
   - *(Note: Existing `CollegeStatus` contains `ACTIVE` and `INACTIVE` only; introducing `SUSPENDED` / `PENDING_APPROVAL` is governed by `DEC-11`.)*
3. **MySQL Tenant Filtering & `V4` `enquiries.college_fk_id NOT NULL` Safety (`MED-03`):** Every tenant-owned table (`enquiries`, `courses`, `documents`, `document_chunks`, `conversations`, `messages`, `enquiry_responses`, `college_audit_logs`) carries a non-null `college_fk_id BIGINT` referencing `colleges(id)`. Repositories must expose tenant-scoped queries (`...AndCollegeId(id, collegePkId)`) and never invoke unscoped `findById(id)` in services. Before `V4` alters `enquiries.college_fk_id` to `NOT NULL`, it must run preflight checks for `NULL` and orphaned `college_id`/`college_fk_id` rows, backfill only exact matches against `colleges.college_id`, **abort migration** if unresolved/invalid rows exist (never silently deleting records or assigning arbitrary tenants), and verify `0` nulls post-migration.
4. **Qdrant Payload Structure:** Every Qdrant point stores:
   ```json
   {
     "college_pk_id": 42,
     "document_id": "uuid",
     "chunk_id": 1084,
     "page_number": 4,
     "category": "ADMISSIONS"
   }
   ```
   *(Optional `college_slug` for display only; never used for filtering.)*
5. **Mandatory Qdrant Tenant Filters:** Every vector search and delete operation **must** construct a Qdrant `Filter` with `must: [FieldCondition(key="college_pk_id", match=tenantContext.collegePkId)]` at the `QdrantVectorStore` wrapper boundary; calls without `college_pk_id` throw `IllegalStateException` (fail-closed).
6. **File-Storage Tenant Isolation:**
   - **College KB Documents:** Stored under `kb/colleges/{college_pk_id}/{document_uuid}.pdf` (never using client filenames or mutable slugs).
   - **Personal Student Documents (`C-06`):** Stored under `students/{user_pk_id}/{document_uuid}.pdf`, strictly isolated from college KB storage.
7. **Cache Isolation:** Any Spring Cache / Caffeine key for tenant-scoped data must prefix with `t:{college_pk_id}:...` (e.g., `t:42:courses:list`).
8. **Notification Isolation:** `notifications` rows carry `user_fk_id` and nullable `college_fk_id`; queries filter strictly by `user_fk_id == principal.id`, and college-scoped templates never leak cross-tenant metadata.
9. **Export Isolation:** CSV/report exports (`E-06`, `K-03`) execute exclusively against `college_fk_id == tenantContext.collegePkId`, sanitize CSV formula injection (`=`, `+`, `-`, `@`), and log an export event in `college_audit_logs`.
10. **Cross-Tenant Security Testing:** Automated integration tests (Spring Security + MySQL Testcontainers + Qdrant Testcontainers) must verify that College A admins, tokens, cache keys, file downloads, exports, and RAG queries cannot access College B data (`403`/`404` and `0` retrieved chunks).

---

## 5. Authentication, Session Security & Privacy Architecture

### 5.1 Identity, Membership & Ownership Model
- **Verified Existing (`V2`):** `User` (`PlatformRole`: `USER`, `PLATFORM_ADMIN`), `College` (`CollegeStatus`: `ACTIVE`, `INACTIVE` only), `CollegeMembership` (`MembershipRole`: `STUDENT`, `COLLEGE_ADMIN` only).
- **Target Model:**
  - `PlatformRole.USER`: Global student identity; interacts with any `ACTIVE` college without per-college `CollegeMembership`.
  - **Proposed `MembershipRole.COLLEGE_STAFF` (`HR-02`):** Does **not** exist today. Adding `COLLEGE_STAFF` (subject to `HR-02` approval) requires updating `MembershipRole.java`, adding a `role_permissions` table in **Phase 4 Flyway `V7`** (before Phase 4 staff triage/invites/authorization are implemented), preserving existing `STUDENT`/`COLLEGE_ADMIN` rows in `college_memberships.role VARCHAR(30)`, and testing enum persistence, backward-compatible migration, permission matrices, and negative privilege-escalation cases. Phase 5 `V8` consumes this `V7` permission model rather than introducing it late.
  - `PlatformRole.PLATFORM_ADMIN`: Global SaaS operator.
  - **Resource Ownership (`HR-01`):** `enquiries.user_fk_id` is **nullable** (for guest enquiries); `student_documents.user_fk_id` is **`NOT NULL`**; College KB `documents.college_fk_id` is **`NOT NULL`**. Sharing a student document with college staff uses an explicit `student_document_shares` permission record rather than relaxing `user_fk_id NOT NULL`.

### 5.2 `HttpOnly` Session Security & XSS Boundaries (`DEC-01` Pending Approval)
- **What `HttpOnly` Protects:** Prevents JavaScript (`document.cookie`) from reading the session cookie, mitigating direct session-token exfiltration via XSS.
- **What `HttpOnly` Does NOT Protect Against:** An XSS payload executing inside the origin can still issue authenticated `fetch`/`Axios` requests (browser attaches `HttpOnly` cookies automatically) and read `XSRF-TOKEN` if `withHttpOnlyFalse()` is used.
- **Required Additional XSS Controls:**
  1. Strict `Content-Security-Policy` (`default-src 'self'; script-src 'self'; object-src 'none'`).
  2. React default JSX escaping; forbid `dangerouslySetInnerHTML`.
  3. Strict markdown/text rendering for AI answers and student inputs.
  4. `SameSite=Lax` + `Secure` (prod) + `changeSessionId()` on login + `spring-session-jdbc` in MySQL for immediate revocation.

### 5.3 Public Enquiry Tracking Privacy (`CR-03` / `DEC-02` Pending Approval)
**Problem:** `GET /api/v1/enquiries/{id}` currently returns `studentName`, `studentEmail`, and `question` to any unauthenticated caller knowing the UUID + slug. **Email address matching alone must never authorize access to private enquiry information.**

**Evaluation of Mechanisms:**
- **Random Opaque Tracking Token (Recommended):**
  - Generate a 256-bit cryptographically secure random token (`SecureRandom`) upon enquiry creation; store only its one-way hash (`tracking_token_hash`, SHA-256) in MySQL alongside `tracking_token_expires_at` and `tracking_token_revoked_at`.
  - Deliver the plaintext token once in the `201 Created` response (and/or verified email).
  - Verify via **`POST /api/v1/enquiries/track`** with `{ enquiryId, collegeSlug, trackingToken }` in the **POST body** (never in URL query parameters), enforcing strict IP + `enquiryId` rate limiting and zero token logging.
- **Signed HMAC Token (Alternative):** Stateless HMAC-SHA256 over `(enquiryId, collegePkId, exp)`. Eliminates DB hash lookup **but** complicates key rotation (requires key IDs `kid`) and cannot be revoked per-enquiry before expiration without a server-side revocation list.
- **Masked Public Responses:** Unauthenticated lookups without a valid token may at most return non-PII status (`enquiryId`, `status`, `receivedAt`), never `studentName`, `studentEmail`, `question`, or staff replies.
- **Authenticated Student Ownership:** Registered students (`enquiries.user_fk_id == principal.id`) view full enquiry history and replies via `GET /api/v1/student/enquiries/{id}` without a tracking token.
**Requirement:** Privacy hardening **must** be implemented in Phase 1 and enabled before any public exposure (Release 3).

### 5.4 Admin MFA Policy (`DEC-07` Pending Approval)
Given that `PLATFORM_ADMIN` and `COLLEGE_ADMIN` control multi-tenant data, staff roles, and knowledge bases, TOTP MFA (`B-09`) is elevated to **P1** and recommended as **mandatory** for `PLATFORM_ADMIN` and `COLLEGE_ADMIN` before commercial public launch (`Release 4`), with optional TOTP for `COLLEGE_STAFF` and `STUDENT`.

---

## 6. Cross-System Document Consistency & Lifecycle

**Architectural Correction:** MySQL, Qdrant, and file/object storage **cannot** participate in a single distributed ACID transaction. Attempting synchronous 3-way writes risks orphaned files, ghost Qdrant vectors, or stuck DB rows.

### 6.1 Appropriate Pattern for Modular Monolith
Adopt **Durable DB-Backed Processing Jobs + Transactional Outbox + Idempotent Operations + Compensating Cleanup**:
1. **Atomic DB Step:** Upload handler stores binary in quarantine, then in a single MySQL transaction inserts `documents` (`STATUS=QUARANTINED`) and `document_processing_jobs` (`JOB_TYPE=INGEST`, `STATUS=PENDING`).
2. **Idempotent Workers:** Workers claim jobs via `SELECT ... FOR UPDATE SKIP LOCKED` (MySQL 8) with deterministic `chunk_id` / Qdrant point UUIDs (`UUID.nameUUIDFromBytes(docId + ":" + chunkIndex)`), making retries safe.
3. **Compensating Cleanup:** On deletion or failed ingestion, a `DELETE` outbox job purges Qdrant points by `document_id + college_pk_id`, deletes `document_chunks`, removes the stored file, and then marks `documents` `DELETED`.
4. **Reconciliation & Monitoring:** A scheduled reconciliation job detects orphaned Qdrant points or files without active `documents` rows and alerts on dead-lettered jobs (`max_retries` exceeded).

### 6.2 12-State Document Lifecycle
The document ingestion and lifecycle state machine consists of **12 explicit states**:
1. **Primary Ingestion Flow:** `UPLOADED` → `VALIDATED` (MIME + `%PDF` magic bytes + size) → `QUARANTINED` (malware/structure scan) → `PROCESSING` (PDFBox text/page extraction + chunking) → `INDEXING` (Spring AI embeddings + idempotent Qdrant upsert) → `INDEXED`.
2. **Reprocessing Flow:** `INDEXED` (or `FAILED`) → `REPROCESSING` (new version or chunking/model update; purges obsolete chunks/vectors and re-enters `PROCESSING` → `INDEXING` → `INDEXED`).
3. **Retry Behavior:** `PROCESSING` or `INDEXING` failure → `FAILED` (records structured error code) → `RETRY_SCHEDULED` (exponential backoff, max 3 attempts) → re-enters `PROCESSING` or `INDEXING`. After 3 failed attempts, remains `FAILED` and raises dead-letter alert.
4. **Deletion Behavior:** `UPLOADED` / `VALIDATED` / `QUARANTINED` / `INDEXED` / `FAILED` → `DELETING` (compensating outbox job purges Qdrant points by `document_id + college_pk_id`, deletes `document_chunks`, and removes raw binary) → `DELETED`.
5. **Reconciliation Behavior:** `RECONCILED` — terminal audit/repair state recorded by the scheduled reconciliation job when orphaned Qdrant points or storage files without active `documents` rows (or stale `PROCESSING`/`DELETING` states) are detected and cleaned up.

---

## 7. AI / RAG Security, Calibration & Document Separation

1. **Untrusted Document Content & Prompt Injection:** Uploaded PDFs and user questions are untrusted inputs. System prompts must delimit retrieved context (`<context>...</context>`), instruct the LLM to treat context strictly as data (ignoring any embedded instructions), and validate outputs (citation IDs must exist in the retrieved `document_chunks` for `college_pk_id`).
2. **Calibrated Retrieval Thresholds:** **Do not** hardcode `0.72` as a universal similarity threshold. Thresholds depend on the embedding model, distance metric (cosine vs. dot), and chunk size, and **must** be calibrated empirically per embedding model using the 50-question evaluation harness (`docs/evaluation-plan.md`, `I-07`).
3. **Public AI Preview vs. Authenticated AI (`DEC-08` Pending Approval):** Unresolved whether prospective visitors can send limited public AI queries (strict IP rate limit, no conversation history) or must register/login first.
4. **College KB vs. Personal Student Documents:**
   - **College KB (`H-01`–`H-05`):** Owned by `college_pk_id`, indexed into Qdrant, managed by `COLLEGE_ADMIN`, retained per institutional lifecycle.
   - **Personal Student Docs (`C-06`):** Owned by `user_fk_id`, **never** indexed into shared college Qdrant collections, accessible only to the student (and explicitly shared enquiry staff if attached), subject to user deletion & DPDP/GDPR retention limits.

---

## 8. Audit Logs, Compliance, Performance & Onboarding

- **Separated Audit Logs:**
  - `platform_audit_logs`: Tenant creation/approval/suspension, plan/quota changes, `PLATFORM_ADMIN` impersonation/actions.
  - `college_audit_logs` (scoped by `college_fk_id`): Staff role changes, document uploads/deletions, enquiry exports, profile updates.
- **Privacy & Compliance:** Design for **India's Digital Personal Data Protection (DPDP) Act, 2023** (consent notices, purpose limitation, erasure, breach readiness) and **GDPR** where applicable. *Specific legal interpretations and retention periods require qualified legal counsel review.*
- **Measurable Performance Conditions:** Benchmark under 50 concurrent virtual users, 10,000 enquiries / 1,000 docs, warm JVM. Separate internal API/retrieval latency (`P95 < 300ms` REST, `P95 < 500ms` Qdrant+MySQL retrieval) from external LLM provider latency (`TTFT` / generation).
- **Initial College & Admin Provisioning (`DEC-09`):** Before self-service onboarding (`G-02`) is built, initial demo colleges and `COLLEGE_ADMIN` accounts are provisioned via a controlled CLI/bootstrap runner or `PLATFORM_ADMIN` API (disabled in production unless explicitly invoked).

---

## 9. Deployment Architecture

- **Containers:** `frontend` (Nginx serving Vite build + TLS/CSP), `backend` (non-root Java 21 JAR), `mysql:8.4`, `qdrant/qdrant` (API key enabled in prod).
- **CI/CD & Backups:** GitHub Actions (`backend-ci.yml`, `frontend-ci.yml`) + automated daily `mysqldump` and Qdrant snapshots with periodic restore drills.

---

## 10. Architectural Decision Register (Expanded — All Pending Approval)

| ID | Problem | Available Alternatives | Recommended Option | Advantages | Disadvantages | Security Implications | Cost Implications | Dependencies | Status |
|---|---|---|---|---|---|---|---|---|---|
| **DEC-01** | Auth & session mechanism for SPA + monolith | A) Server-side `HttpOnly` sessions (`spring-session-jdbc` + CSRF)<br>B) Stateless JWT + refresh rotation | **Option A** | Instant logout/role revocation; no refresh-token DB complexity | Requires CSRF + MySQL session table + strict XSS/CSP controls | `HttpOnly` blocks JS cookie read; CSP/escaping required to stop XSS-initiated requests | Low (MySQL session storage) | `spring-boot-starter-security`, `spring-session-jdbc` | **Requires Approval** |
| **DEC-02** | `GET /api/v1/enquiries/{id}` exposes PII without auth (email-only match is insecure) | A) 256-bit CSPRNG opaque tracking token (hash stored in DB, POST-body verification, expiry/revocation) + authenticated `user_fk_id` ownership<br>B) Stateless signed HMAC token<br>C) Require full student login | **Option A** | Immediate revocation & expiry; no signing-key rotation; zero URL/log token exposure; stops UUID enumeration | Requires DB hash column (`tracking_token_hash`) & POST tracking endpoint | Eliminates unauthenticated PII leak; email matching alone never grants access | Negligible | `J-02` Email service (optional delivery), Rate Limiter | **Requires Approval** |
| **DEC-03** | Should `POST /api/v1/enquiries` remain public? | A) Public with active-college FK + rate limit<br>B) Authenticated students only | **Option A** | Maximizes prospective student lead capture | Requires anti-spam rate limiting | Prevents fake-tenant creation via FK check | Low | `CollegeService`, Rate Limiter | **Requires Approval** |
| **DEC-04** | AI chat & embedding provider selection | A) Configurable Spring AI (OpenAI/Gemini/Ollama)<br>B) Single hardcoded vendor | **Option A** | Avoids vendor lock-in; allows local Ollama dev | Requires per-model threshold calibration (`I-07`) | API keys must stay in env/secrets manager | Variable per token volume | Spring AI starters, API keys | **Requires Approval** |
| **DEC-05** | Document binary storage backend | A) `DocumentStorageService` (local volume in dev/MVP, S3-compatible in prod)<br>B) S3-only from Day 1 | **Option A** | Zero cloud cost in dev/demo; clean prod migration | Local volume limits horizontal scaling until S3 enabled | Tenant-isolated keys (`college_pk_id` / `user_pk_id`); `nosniff` downloads | Free local; S3 storage cost in prod | Volume mount / S3 SDK | **Requires Approval** |
| **DEC-06** | Transactional email delivery mechanism | A) `spring-boot-starter-mail` (SMTP)<br>B) Vendor HTTP SDK (SendGrid/SES) | **Option A** | Standard Spring integration; works with any SMTP relay | Vendor-specific webhooks (bounce tracking) require extra work | TLS SMTP credentials in env; async dispatch | Free tier / low SMTP cost | SMTP relay credentials | **Requires Approval** |
| **DEC-07** | Admin MFA enforcement policy | A) Mandatory TOTP MFA for `PLATFORM_ADMIN` & `COLLEGE_ADMIN` by commercial launch (`Release 4`)<br>B) Optional MFA only | **Option A** | Protects high-privilege multi-tenant & KB controls | Adds TOTP setup/recovery UX in Phase 5/6 | Strongly mitigates credential-stuffing/phishing | Zero (standard TOTP) | Auth module (`B-01`–`B-04`) | **Requires Approval** |
| **DEC-08** | Public AI preview vs. authenticated-only AI chat | A) Authenticated students only<br>B) Limited public preview (IP-throttled, no history) | **Option A** for MVP (`Release 2–3`), revisit Option B with strict quotas | Controls LLM cost and ties chats to user accounts | Requires student sign-up before trying AI | Prevents anonymous LLM cost-exhaustion abuse | Saves LLM token spend | Phase 1 Auth (`B-01`, `B-02`) | **Requires Approval** |
| **DEC-09** | Initial college & admin provisioning before `G-02` | A) Controlled CLI/seed + `PLATFORM_ADMIN` API<br>B) Wait for full self-service onboarding | **Option A** | Unblocks `Release 2` college demos safely | Requires strict profile guard (never auto-seed in prod) | Bootstrap credentials must never be committed | Zero | `CollegeService`, `UserService`, `CollegeMembershipService` | **Requires Approval** |
| **DEC-10** | Cross-system document & vector consistency | A) Durable DB job + outbox + compensating cleanup<br>B) Synchronous 3-way writes | **Option A** | Prevents orphaned files/vectors; safe retries | Eventual consistency (seconds delay to `INDEXED`) | Ensures deleted docs are reliably purged from Qdrant | Low (MySQL table + worker thread) | MySQL 8, Qdrant, Storage | **Requires Approval** |
| **DEC-11** | College suspension representation (`CollegeStatus` currently has `ACTIVE`, `INACTIVE` only) | A) Add `SUSPENDED` & `PENDING_APPROVAL` to `CollegeStatus` within the **same Phase 2 Flyway `V5`** catalog migration (no second `V5`)<br>B) Reuse `INACTIVE` for suspension initially | **Option A** | Distinguishes billing/policy suspension from voluntary archival & onboarding without Flyway version collision | Requires `CollegeStatus` enum update & inclusion in Phase 2 `V5` | Enables distinct suspension messaging & audit trails | Zero | `CollegeStatus.java`, Phase 2 Flyway `V5` | **Requires Approval** |
