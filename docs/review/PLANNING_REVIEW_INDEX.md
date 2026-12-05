# Planning Review Index
## AI College Enquiry Assistant

**Package Version:** `1.0.3-final-planning`  
**Review Date:** 2026-12-02  
**Archive:** `ai-college-planning-review-v1.0.3-final.zip`  
**Status:** Final Remediated Baseline (`v1.0.3-final`) — Ready for Independent Technical Approval & Freeze  

---

## 1. Packaged Deliverables

| # | Document Path | Purpose | Version | Primary Dependencies |
|---|---|---|---|---|
| 1 | `docs/product/PRODUCT_REQUIREMENTS.md` | Product vision, target users, 3-scenario student authz model, `V2` `college_memberships.college_id` FK terminology, measurable NFRs, DPDP/GDPR compliance | `1.0.3-final` | Verified repo baseline (`README.md`, `V2`, `CollegeMembership.java`) |
| 2 | `docs/product/COMPLETE_FEATURE_INVENTORY.md` | Catalogs all 81 unique features (`A-01`–`L-09`) with `college_pk_id` Qdrant alignment, status, role, FE/BE/DB/security specs, AC, and P0–P3 priority | `1.0.2` | `PRODUCT_REQUIREMENTS.md`, verified codebase & migrations (`V1`–`V3`) |
| 3 | `docs/architecture/PRODUCT_ARCHITECTURE_ROADMAP.md` | System, FE, BE, immutable `college_pk_id` 10-surface isolation, 12-state document lifecycle, `V4` safety gate, Decision Register (`DEC-01`–`DEC-11`) | `1.0.3-final` | `COMPLETE_FEATURE_INVENTORY.md`, `F3_BACKEND_READINESS_AUDIT.md` |
| 4 | `docs/planning/IMPLEMENTATION_ROADMAP.md` | Sequences all 81 features into Phases 0–5, 6A (Release 3 gate), 6B (Release 4/5 gate) with `V1`–`V8` sequencing and `V4` preflight/abort safety | `1.0.3-final` | `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md` |
| 5 | `docs/planning/DEPENDENCY_MATRIX.md` | Maps active blockers (`BLK-01`–`BLK-07`), cross-layer dependencies (including Phase 6A vs. 6B), and critical path to Releases 3–5 | `1.0.3-final` | `COMPLETE_FEATURE_INVENTORY.md`, `IMPLEMENTATION_ROADMAP.md` |
| 6 | `docs/planning/RELEASE_STRATEGY.md` | Stages all 81 features across 5 releases with Phase 6A gating Release 3 and Phase 6B gating Releases 4 & 5 | `1.0.3-final` | `COMPLETE_FEATURE_INVENTORY.md`, `IMPLEMENTATION_ROADMAP.md` |
| 7 | `docs/review/PLANNING_REVIEW_INDEX.md` | Master index for independent technical review, summarizing versions, assumptions, and decisions requiring sign-off | `1.0.3-final` | All 6 planning documents above |

---

## 2. Verified Baseline Summary (Facts Observed in Repository)

- **Backend:** Java 21 / Spring Boot `4.1.1` modular monolith (`70/70` H2 tests passing). Phase 1–2 (`V1`) + untracked `V2`/`V3` tenant persistence (`User`, `College`, `CollegeMembership`) exist, **but** real MySQL 8 verification (`G1`–`G5`) is pending and Spring Security, Spring AI, Qdrant, and PDFBox are not yet in `backend/pom.xml`.
- **Frontend:** React 19 / TypeScript / Vite 8 / Tailwind v4 (`tsc --noEmit`, `eslint .`, and `52/52` Vitest/MSW tests passing). F0–F3.2 are approved; F3.3 (`TrackEnquiryPage`) is implemented and pending formal review (for internal/alpha use only until Phase 1 PII hardening).
- **Infrastructure:** `deployment/docker-compose.yml` was moved untracked to `docs/deployment/docker-compose.yml` (breaking root `compose.yaml`); `.github/workflows/` has no CI workflows yet.

---

## 3. Known Assumptions

1. **Modular Monolith Retention:** The platform remains a Spring Boot modular monolith + React SPA deployed via Docker Compose + TLS reverse proxy.
2. **Existing Technology Stack:** All new work uses the approved stack (Java 21, Spring Boot 4.1.1, MySQL 8, Flyway, Spring AI, Qdrant, Apache PDFBox, React, TypeScript, Vite, Tailwind v4, React Query, RHF, Zod).
3. **Immutable Tenant Isolation:** Public slugs (`colleges.college_id`) are routing/discovery identifiers only; all internal isolation uses immutable `colleges.id` (`college_pk_id`).
4. **Sequential Security Gating:** Phase 0 (`L-01`–`L-03`, F3.3 internal review) is **internal-only**; public deployment is blocked until Phase 1 (`DEC-01`, `DEC-02`, `DEC-03`, immutable tenant isolation) completes.
5. **Legal Review Required:** DPDP Act 2023 (India) and GDPR retention/deletion interpretations (`L-09`) require qualified legal counsel sign-off before commercial launch.

---

## 4. Outstanding Decisions Requiring Approval (`DEC-01`–`DEC-11`)

Full trade-off analysis (alternatives, pros/cons, security, cost, dependencies) is documented in `docs/architecture/PRODUCT_ARCHITECTURE_ROADMAP.md` Section 10. **None are marked approved.**

| ID | Decision Topic | Proposed Option | Status |
|---|---|---|---|
| **DEC-01** | Auth & Session Mechanism | Server-side sessions (`HttpOnly`, `Secure`, `SameSite=Lax`) via `spring-session-jdbc` + CSRF + strict CSP/XSS controls | **Requires Approval** |
| **DEC-02** | Public Enquiry Tracking Privacy (`A-07`) | 256-bit CSPRNG opaque tracking token (hash stored in MySQL, POST-body verification, expiry/revocation) + authenticated `user_fk_id` ownership (email-only match forbidden) | **Requires Approval** |
| **DEC-03** | Public Enquiry Submission (`POST /api/v1/enquiries`) | Keep public in Release 3 with active-college FK validation + IP rate limiting | **Requires Approval** |
| **DEC-04** | AI Chat & Embedding Provider | Configurable Spring AI provider (OpenAI / Gemini / Ollama) with model-specific threshold calibration | **Requires Approval** |
| **DEC-05** | Document Binary Storage | `DocumentStorageService` abstraction (local Docker volume for dev/MVP, S3-compatible for prod) | **Requires Approval** |
| **DEC-06** | Transactional Email Provider | `spring-boot-starter-mail` (SMTP) with async dispatch | **Requires Approval** |
| **DEC-07** | Admin MFA Enforcement Policy | Mandatory TOTP MFA for `PLATFORM_ADMIN` & `COLLEGE_ADMIN` by commercial launch (`Release 4`) | **Requires Approval** |
| **DEC-08** | Public AI Preview vs. Authenticated AI | Authenticated students only for MVP (`Release 2–3`), revisit throttled public preview later | **Requires Approval** |
| **DEC-09** | Initial College & Admin Provisioning | Controlled CLI/seed + `PLATFORM_ADMIN` bootstrap before self-service onboarding (`G-02`) | **Requires Approval** |
| **DEC-10** | Cross-System Document & Vector Consistency | Durable DB-backed job + transactional outbox + idempotent workers + compensating cleanup + reconciliation | **Requires Approval** |
| **DEC-11** | College Suspension Status (`HR-03`) | Add `SUSPENDED` & `PENDING_APPROVAL` to `CollegeStatus` within the same Phase 2 Flyway `V5` migration (no second `V5`) vs. reusing `INACTIVE` initially | **Requires Approval** |
