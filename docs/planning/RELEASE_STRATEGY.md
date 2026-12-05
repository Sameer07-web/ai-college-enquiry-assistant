# Release Strategy
## AI College Enquiry Assistant

**Document Status:** Remediated Planning Deliverable (`v1.0.2` — Pending Technical Approval)  
**Date:** 2026-12-01  

Features are staged across **five progressive releases**. Public exposure is strictly gated on authentication, immutable tenant isolation, and enquiry PII privacy hardening.

---

## Release 1: Internal Development Release (Alpha / Internal Gate Only)
- **Target Audience:** Engineering team & internal technical reviewers (**NOT for public exposure**).
- **Included Scope:**
  - Backend Phase 1–2 + `V2`/`V3` tenant persistence verified against **real MySQL 8.4** (`L-01`).
  - Frontend F0–F3.3 (Health check, Public Enquiry Submission, Enquiry Tracking UI).
  - Restored `deployment/docker-compose.yml` (`L-02`) and GitHub Actions CI (`L-03`).
- **Exit Criteria:**
  - `70+` backend tests passing on H2 & MySQL 8 Testcontainers; `52+` frontend tests passing.
  - F3.3 approved for internal testing; **public deployment explicitly blocked** until `A-07` privacy hardening (`DEC-02`) completes in Phase 1.

---

## Release 2: College Demonstration Release (Private Controlled Beta)
- **Target Audience:** Academic evaluators and 2–3 pilot colleges using **provisioned/seeded accounts only** (`DEC-09`) and synthetic PDFs.
- **Feature Gates (`HR-04`, `HR-05`):**
  - `app.auth.self-registration-enabled=false` (public student self-registration is **disabled** in Release 2 even though implemented in Phase 1).
  - `A-06` (Enquiry Submission with real college selector) is **enabled only for controlled private-beta users**; general public exposure of `A-06` and `A-07` is **deferred to Release 3**.
- **Included Scope (Core P0 Demo):**
  - **Auth & Immutable Tenant Isolation (`B-01`, `B-03`, `B-04`, `B-07`):** HttpOnly session login/logout, CSRF, CSP, RBAC, `TenantAccessService` (`college_pk_id`), provisioned demo `COLLEGE_ADMIN` & demo `USER` accounts (`DEC-09`).
  - **Discovery & Controlled Enquiry (`A-01`, `A-02`, `A-04`, `A-06` beta-gated):** Searchable active college directory, basic college profile, and enquiry form with real college selector for private-beta testers.
  - **Durable Document Ingestion & RAG (`F-07`, `H-01`, `H-05`, `I-01`–`I-05`, `D-01`, `D-03`, `D-05`, `D-07`):** Admin PDF upload, quarantine/PDFBox extraction, durable outbox indexing, Qdrant `college_pk_id`-filtered search, grounded AI chat with citations and calibrated abstention.
  - **RAG Evaluation (`I-07`):** 50-question evaluation harness (`docs/evaluation-plan.md`) with 0 cross-tenant leaks.
- **Boundary:** Not open to public self-registration; zero unauthenticated PII exposure.

---

## Release 3: MVP Release (Controlled Public Launch)
- **Target Audience:** General prospective & registered students and onboarded pilot colleges.
- **Feature Gates Enabled (`HR-04`, `HR-05`, `HR-06`):**
  - `app.auth.self-registration-enabled=true` (enables public student self-registration).
  - Enables general public exposure of `A-06` (enquiry submission) and `A-07` (privacy-hardened POST-body opaque token tracking implemented in Phase 1).
- **Included Scope (Remaining P0 — Mandatory Before Public Exposure):**
  - **Student Self-Registration & Account Recovery (`B-02`, `B-05`, `B-06`, `J-02`):** Public student registration (`PlatformRole.USER`), email verification, password reset via transactional email.
  - **Enquiry Privacy & Abuse Hardening (`A-06`, `A-07`):** Active-college FK enforcement, rate limiting, and privacy-hardened enquiry tracking (`DEC-02`: 256-bit opaque tracking token in POST body / authenticated `user_fk_id` ownership).
  - **Enquiry Triage & Replies (`E-01`, `E-02`, `E-04`, `C-03`):** College staff can list, filter, update status, and reply to enquiries; registered students view their own enquiry history.
  - **Production Essentials (`Phase 6A` — `L-04`, `L-05`, `L-06`, `L-08`):** Dockerized deployment behind HTTPS reverse proxy, rate limiting, structured logging, Privacy Policy & Terms of Service (DPDP Act 2023 / GDPR notices).
- **Exit Criteria:** **Phase 6A must pass before Release 3 can launch.** Security review passed; zero unauthenticated PII exposure; MySQL + Qdrant + outbox persistence verified across restarts.

---

## Release 4: Public Production Release (Commercial v1.0)
- **Target Audience:** General public, multiple commercial colleges, SaaS operators.
- **Included Scope (P1 Complete Initial Product):**
  - **Rich Catalog & Admin Ops (`A-05`, `A-08`, `F-01`–`F-04`, `H-02`–`H-04`):** College admin dashboard, structured Courses, Admissions, Fees, Eligibility management, FAQs/Help Center, async upload progress, categorization, and secure downloads.
  - **Complete Student Portal (`C-01`, `C-02`, `C-04`, `C-07`, `C-08`):** Dashboard, academic profile, saved colleges, AI conversation history, account settings.
  - **Staff Collaboration & Notifications (`E-03`, `E-05`, `F-05`, `J-01`, `J-03`):** Staff invitations, enquiry assignment, internal notes, in-app notification bell & email alerts.
  - **AI Enhancements (`D-02`, `D-04`, `D-06`, `I-06`):** Multi-turn chat context, suggested/follow-up questions, feedback, document reprocessing.
  - **Platform Super Admin, MFA & Audit (`B-09`, `G-01`–`G-04`, `G-06`, `K-01`, `K-04`):** Mandatory Admin TOTP MFA (`DEC-07`), college onboarding approval, activation/suspension, separated platform & college audit logs, college & platform dashboards.
  - **Ops Reliability (`Phase 6B` — `L-07`):** Automated daily MySQL + Qdrant backups and tested restore runbook.
- **Exit Criteria:** Phase 5 & Phase 6B (`L-07`) verified.

---

## Release 5: Future Commercial Expansion (v2.0+ / P2–P3)
- **Target Audience:** Enterprise/multi-campus institutions and high-volume SaaS growth.
- **Included Scope (P2 & P3):**
  - **Monetization (`G-05`):** Subscription plans, automated billing/invoicing, self-serve quota upgrades.
  - **Advanced Discovery & Student Vault (`A-03`, `C-05`, `C-06`):** Multi-faceted filtering, side-by-side course comparison, personal student document vault (isolated from college KB).
  - **Enterprise Security & Compliance (`Phase 6B` — `B-08`, `L-09`; `Phase 5` — `F-06`, `J-04`):** Active session management, granular custom staff permissions, notification preferences, automated DPDP/GDPR data export & account deletion.
  - **Analytics & CRM (`E-06`, `K-02`, `K-03`, `G-07`):** Conversion funnels, sanitized CSV exports, support ticketing.
  - **Future P3 Ideas:** OCR for scanned PDFs, multilingual AI chat, custom college domains, CRM webhooks.
