# Product Requirements Document (PRD)
## AI College Enquiry Assistant

**Document Status:** Remediated Planning Deliverable (`v1.0.2` — Pending Technical Approval)  
**Date:** 2026-12-01  
**Target:** Production-Oriented, Multi-Tenant SaaS Platform  

---

## 1. Product Vision

**AI College Enquiry Assistant** is a production-oriented, multi-tenant, AI-powered college discovery and enquiry management SaaS platform. It connects prospective students, registered students, colleges, college administrators/staff, and platform super administrators in a single, tenant-isolated ecosystem.

The platform solves three core problems:
1. **For Students:** Discovering colleges, comparing courses/eligibility/fees, getting instant, accurate, citation-backed answers from official college documents via an AI assistant, and submitting/tracking formal enquiries without waiting days for generic email replies.
2. **For Colleges:** Independently managing their institutional profile, courses, admission/fee policies, official knowledge-base PDFs, staff access, and student enquiry pipelines in a secure, isolated tenant workspace with measurable conversion and engagement analytics.
3. **For Platform Operators:** Onboarding, verifying, activating/suspending, and governing college tenants, subscriptions, usage quotas, and platform-wide auditability.

---

## 2. Target Users

| Segment | Description | Primary Goals |
|---|---|---|
| **Prospective Students** | Unauthenticated or newly exploring applicants researching colleges | Discover colleges, compare courses/fees/eligibility, submit initial enquiries, track enquiry status securely |
| **Registered Students** | Authenticated students actively evaluating or applying to colleges | Ask college-specific AI questions with citations, save/shortlist colleges & courses, manage enquiry history, upload personal docs, receive notifications |
| **College Staff** | Admissions counselors and department coordinators within a college | Triage assigned enquiries, reply to students, add internal notes, update enquiry statuses |
| **College Administrators** | Primary institutional owners/managers for a specific college tenant | Manage college profile, courses, admissions/fees info, staff roles/permissions, upload & manage AI knowledge-base PDFs, view college analytics |
| **Platform Super Administrators** | SaaS platform operators | Onboard & approve colleges, manage tenant lifecycle (active/suspended), manage subscriptions/quotas, monitor usage, inspect audit logs, handle platform support |

---

## 3. Identity, Membership & Permission Model

### 3.1 Verified Existing Entities vs. Proposed Future Changes
- **Verified Existing (in `V2__create_users_colleges_and_memberships.sql` & JPA entities):**
  - `User` (`users` table): Global user identity with `id` (`BIGINT` PK), `user_id` (UUID), `email_normalized`, `password_hash`, `platform_role` (`PlatformRole`: `USER`, `PLATFORM_ADMIN`), `enabled`.
  - `College` (`colleges` table): Tenant record with surrogate `id` (`BIGINT` PK, immutable `college_pk_id`), `college_id` (`VARCHAR(50)` public mutable routing/discovery slug), `name`, `status` (`CollegeStatus`: `ACTIVE`, `INACTIVE` only).
  - `CollegeMembership` (`college_memberships` table & `CollegeMembership.java`): Institutional relationship table where `college_memberships.user_id` (`BIGINT` FK → `users(id)`) and **`college_memberships.college_id` (`BIGINT` FK → `colleges(id)`, mapped via `@JoinColumn(name = "college_id")` in `CollegeMembership.java`, `fk_college_memberships_college`)** reference immutable primary keys—not the `colleges.college_id` `VARCHAR(50)` slug. Links users and colleges with `role` (`MembershipRole`: `STUDENT`, `COLLEGE_ADMIN` only) and `status` (`MembershipStatus`: `ACTIVE`, `SUSPENDED`, `REVOKED`).
  - `EnquiryEntity` (`enquiries` table): Stores `college_id` (`VARCHAR(50)` slug from `V1`) alongside `college_fk_id` (`BIGINT NULL` FK → `colleges(id)` added in `V2`).
- **Proposed Future Changes (Not Yet Implemented):**
  - **Proposed `MembershipRole.COLLEGE_STAFF`:** Add operational staff role to `MembershipRole` + granular `role_permissions` table (`HR-02`).
  - **Proposed `CollegeStatus` Extension (`DEC-11`):** Evaluate adding `SUSPENDED` and `PENDING_APPROVAL` to `CollegeStatus` via migration vs. using `INACTIVE` initially (`HR-03`).
  - **Ownership Columns (`HR-01`):** Add `enquiries.user_fk_id` (nullable for guest enquiries), `student_documents.user_fk_id` (`NOT NULL`), and explicit `student_document_shares` if shared with college staff.
  - **Tracking Token Columns (`CR-03`):** Add `enquiries.tracking_token_hash`, `tracking_token_expires_at`, `tracking_token_revoked_at`.

### 3.2 Student Identity vs. Institutional Membership Resolution
**Design Principle:** One registered student account (`PlatformRole.USER`) must be able to interact with **multiple colleges** (discovering profiles, asking AI questions, submitting/tracking enquiries, saving colleges) **without** requiring a `CollegeMembership` row for every college.
- **Why:** Creating `CollegeMembership` rows for every prospective student–college interaction pollutes institutional membership tables, complicates cross-college discovery, and blurs the boundary between external applicants and internal college staff/administrators.
- **`CollegeMembership` Scope:** Reserved for **institutional personnel** (`COLLEGE_ADMIN`, `COLLEGE_STAFF`) and optional future private/enrolled-student cohorts (`MembershipRole.STUDENT` only when a college restricts internal resources to verified enrolled students).
- **Student Access Rules (Three Core Scenarios):**
  - **Public College Information:** Accessible to prospective and registered students for any `ACTIVE` + `PUBLISHED` college.
  - **Global Student Dashboard & Queries:** Authenticated students (`PlatformRole.USER`) query across multiple colleges using `principal.id` (`user_fk_id` ownership verified on every record, preserving each record's `college_fk_id`/slug) without requiring a single `TenantContext`.
  - **Starting a New College AI Conversation:** Authenticated student + selected college must be `ACTIVE` + AI feature enabled for that college; creates `conversations` row with both `user_fk_id` and `college_fk_id` (no pre-existing resource ownership check required).
  - **Retrieving an Existing AI Conversation:** Verifies `conversation.user_fk_id == principal.id`, verifies `conversation.college_fk_id == resolvedCollegePkId`, verifies college remains `ACTIVE`, and enforces mandatory Qdrant `college_pk_id` filtering.
  - **Student Enquiry & Personal Document Ownership:** `enquiries.user_fk_id` is nullable (guest enquiries use random opaque tracking tokens — `DEC-02`); `student_documents.user_fk_id` is `NOT NULL`. Sharing student docs with staff uses explicit `student_document_shares` permissions.
  - **College Staff & Admin Access:** Requires an `ACTIVE` `CollegeMembership` for the target college's immutable `college_pk_id` and the required `MembershipRole` (`COLLEGE_ADMIN` or proposed `COLLEGE_STAFF`).
  - **Platform Administrator Access:** Requires `PlatformRole.PLATFORM_ADMIN` (never granted via `CollegeMembership`); all cross-tenant actions are recorded in `platform_audit_logs`.

---

## 4. Core Workflows

### Workflow 1: Public College Discovery & Privacy-Safe Enquiry Submission
1. Prospective student visits the landing page and searches/filters active, published colleges.
2. Student views a college profile (overview, courses, admissions, fees, eligibility).
3. Student submits a public enquiry (`POST /api/v1/enquiries` — *implemented*, requires active-college FK validation & rate limiting) and receives a confirmation receipt with `enquiryId` and a privacy-safe tracking mechanism (pending `DEC-02`).
4. Student tracks enquiry status via `/enquiries/track` (*F3.3 implemented in frontend, pending review; public exposure blocked until privacy hardening in Phase 1*).

### Workflow 2: Student Registration, Verification & Portal Usage
1. Student self-registers (`PlatformRole.USER`), receives an email verification link, and verifies their email.
2. Student logs in (server-side HttpOnly session + CSRF), completes academic profile, and manages saved colleges and course shortlists across any number of active colleges.
3. Student views unified enquiry history (`user_fk_id`), receives status/reply notifications, and manages personal documents (kept strictly separate from college knowledge-base documents).

### Workflow 3: AI College Enquiry Assistant (Tenant-Scoped RAG)
1. User selects an `ACTIVE` college (public slug resolved server-side to immutable `college_pk_id`).
2. User submits a natural-language question (authentication policy pending `DEC-08`).
3. Backend embeds the question and queries Qdrant with a **mandatory** `college_pk_id` metadata filter.
4. System evaluates retrieval confidence against a **calibrated, model-specific** evaluation threshold (not a hardcoded universal constant):
   - **Sufficient evidence:** Generates a grounded answer with explicit source document/page citations and follow-up suggestions.
   - **Insufficient evidence:** Transparently abstains and offers to escalate to a formal enquiry.
5. Registered students view conversation history and submit helpful/unhelpful feedback.

### Workflow 4: College Knowledge-Base Document Ingestion (Async & Durable)
1. College administrator uploads a PDF document (prospectus, fee structure, syllabus, admission policy).
2. Backend validates MIME type, `%PDF` magic bytes, size limit, and quarantines/scans the file before marking it safe.
3. Backend persists the file under a tenant-isolated storage key (`college_pk_id`), writes a `documents` record + durable `document_processing_jobs` / outbox entry in MySQL, and returns `202 Accepted`.
4. Async worker extracts text/page numbers via Apache PDFBox, cleans and chunks text, generates embeddings via Spring AI, and upserts vectors into Qdrant with `college_pk_id` payload metadata.
5. Reprocessing, deletion, and failed jobs use idempotent operations, bounded retries, compensating cleanup, and reconciliation checks.

### Workflow 5: College Enquiry Triage & Resolution
1. College admin or staff (`ACTIVE` `CollegeMembership`) views incoming enquiries filtered by status, category, date, or assignee.
2. Staff assigns the enquiry, adds internal notes (invisible to students), updates status (`RECEIVED` → `IN_REVIEW` → `RESPONDED` → `RESOLVED` / `CLOSED`), and sends a formal response.
3. Student receives an in-app and/or email notification and sees the response in their portal.

### Workflow 6: Platform Super Admin Provisioning, Onboarding & Governance
1. **Initial Bootstrap (Pre-Self-Service):** Initial demo colleges and `COLLEGE_ADMIN` accounts are provisioned via controlled seed/CLI or `PLATFORM_ADMIN` bootstrap endpoints (never shipped in production defaults).
2. **Self-Service Onboarding:** Colleges submit onboarding requests; `PLATFORM_ADMIN` approves (`PENDING_APPROVAL` → `ACTIVE`), assigns plans/quotas, monitors usage and platform audit logs, and suspends/reactivates non-compliant tenants.

---

## 5. Functional Requirements Summary

- **FR-01 to FR-03 (Implemented Baseline — H2 Verified; MySQL 8 Pending):** Health diagnostics (`GET /api/v1/health`, `/actuator/health`), `POST /api/v1/enquiries`, `GET /api/v1/enquiries/{id}` (requires privacy hardening before public exposure).
- **FR-04 (Pending F3.3 Review):** Frontend `/enquiries/track` UI.
- **FR-05 (Implemented Backend Persistence — Not Wired/Unverified on MySQL 8):** `V2`/`V3` schema (`users`, `colleges`, `college_memberships`) and persistence services.
- **FR-06 to FR-15 (Target Full SaaS Scope):** Public discovery (`A-01`–`A-08`), Auth/RBAC/MFA (`B-01`–`B-09`), Student Portal (`C-01`–`C-08`), AI RAG Assistant (`D-01`–`D-07`), Enquiry Management (`E-01`–`E-06`), College Admin Portal (`F-01`–`F-07`), Platform Super Admin (`G-01`–`G-07`), Document Management (`H-01`–`H-05`), RAG Knowledge Management (`I-01`–`I-07`), Notifications (`J-01`–`J-04`), Analytics (`K-01`–`K-04`), Production & Commercial Readiness (`L-01`–`L-09`).

---

## 6. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Security & Tenant Isolation** | Server-side resolution of public slugs to immutable internal `college_pk_id` on every SQL query, file path, Qdrant filter, cache key, notification, and export. Client-supplied slugs/headers are never authorization credentials. BCrypt/Argon2 password hashing; HttpOnly/Secure/SameSite=Lax cookies + CSRF + strict XSS controls (CSP). |
| **Performance (Measurable Targets)** | Measured under load test conditions (50 concurrent virtual users, 10,000 enquiries / 1,000 documents dataset, warm JVM): **Internal REST API P95 < 300ms** (excluding external LLM calls). **RAG Retrieval (Qdrant + MySQL) P95 < 500ms**. **End-to-End AI Chat Latency** tracked separately as `internal_overhead + external_llm_ttft` (target total P95 < 4s, subject to external provider SLA). |
| **Reliability & Consistency** | Flyway-managed DDL (`ddl-auto: validate`); durable DB-backed async jobs + transactional outbox + compensating cleanup across MySQL, Qdrant, and file storage; automated daily MySQL & Qdrant backups. |
| **Observability & Auditability** | Structured JSON logging (zero PII/secrets/tokens), correlation IDs, Actuator metrics, and separated **Platform Audit Logs** vs. **College Tenant Audit Logs**. |
| **Accessibility & SEO** | WCAG 2.1 AA compliance (`aria-invalid`, `aria-describedby`, `role="alert"`, 44px mobile touch targets); semantic HTML & sitemap for public college pages. |
| **Rate Limiting & Abuse Prevention** | IP and tenant/user-scoped rate limiting on auth, public enquiries, and AI chat endpoints. |
| **Privacy & Legal Compliance** | Align with **India's Digital Personal Data Protection (DPDP) Act, 2023** (explicit consent notices, purpose limitation, data principal access/correction/erasure, breach notification readiness) and **GDPR** where EU data subjects apply (data export, right to erasure, retention schedules). *Specific legal interpretations and retention durations require qualified legal counsel review.* |

---

## 7. Business & Commercial SaaS Requirements

1. **Multi-Tenant Governance:** Colleges operate independently with strict data isolation; suspended colleges cannot serve AI chat or accept new enquiries.
2. **Subscription & Usage Quotas:** Tiered SaaS plans with enforceable limits on document storage, monthly AI queries, and staff seats.
3. **Auditability & Compliance:** Immutable audit trails separated by platform vs. tenant scope; privacy policy, terms, and data retention/deletion workflows.

---

## 8. Product Boundaries (Out of Scope for Initial Production Releases)

- Native mobile apps (iOS/Android), live ERP/SIS integrations, online tuition/application fee payment collection, voice-to-voice AI, custom LLM fine-tuning, and microservices/Kubernetes.
