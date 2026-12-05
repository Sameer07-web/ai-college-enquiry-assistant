# Planning Review Remediation Report
## AI College Enquiry Assistant

**Remediation Version:** `v1.0.1`  
**Date:** 2026-12-01  
**Archive:** `ai-college-planning-review-v1.0.1.zip`  
**Mode:** Documentation Remediation Only (Zero Source Code, Migration, or Dependency Changes)  

---

## 1. Original Review Findings & Changes Made

| # | Finding | Changes Made | Documents Affected |
|---|---|---|---|
| **1** | **Student Identity vs. `CollegeMembership` Ambiguity** | Resolved identity model: global `User` (`PlatformRole.USER`) interacts with any `ACTIVE` college via `user_fk_id` ownership without per-college `CollegeMembership`. `CollegeMembership` is reserved for institutional staff/admins (`COLLEGE_ADMIN`, `COLLEGE_STAFF`) or explicit private cohorts. Verified existing entities (`V2`) clearly separated from future changes. | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md`, `DEPENDENCY_MATRIX.md` |
| **2** | **Mutable Slug Used for Tenant Isolation** | Corrected tenant identification: public slugs (`colleges.college_id`) are for routing/discovery only. All internal isolation uses immutable `colleges.id` (`college_pk_id`). Documented 10-surface isolation: resolution, authorization, MySQL filtering, Qdrant payload (`college_pk_id`), mandatory Qdrant filters, file storage, cache keys (`t:{college_pk_id}:`), notifications, exports, and cross-tenant security testing. | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md`, `DEPENDENCY_MATRIX.md` |
| **3** | **Cross-System Document Consistency Assumption** | Explicitly rejected single ACID transactions across MySQL + Qdrant + File Storage. Defined 10-state lifecycle (`UPLOADED` → `VALIDATED` → `QUARANTINED` → `PROCESSING` → `INDEXING` → `INDEXED` + `REPROCESSING`/`DELETING`/`FAILED`/`RETRY_SCHEDULED`/`RECONCILED`) using durable DB-backed jobs (`FOR UPDATE SKIP LOCKED`), transactional outbox, idempotent operations, compensating cleanup, and reconciliation. | `PRODUCT_REQUIREMENTS.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md`, `DEPENDENCY_MATRIX.md` |
| **4** | **Auth & Release Consistency** | Reconciled admin auth/provisioning (`DEC-09` bootstrap vs. `G-04`), student self-registration (`B-02`), email verification (`B-05`), password recovery (`B-06`), RBAC (`B-07`), and tenant authorization across Phases 0–6 and Releases 1–5. Private demo (`Release 2`) uses provisioned accounts; public self-registration + email verification + privacy hardening are mandatory before public `Release 3`. | `IMPLEMENTATION_ROADMAP.md`, `RELEASE_STRATEGY.md`, `DEPENDENCY_MATRIX.md` |
| **5** | **Enquiry Tracking Privacy (`A-07`)** | Evaluated signed opaque tracking tokens, email verification/OTP, masked public responses, and authenticated student ownership (`DEC-02`). Updated **Phase 0** and **Release 1** acceptance criteria to **explicitly block public exposure** until privacy hardening completes in Phase 1. | `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md`, `RELEASE_STRATEGY.md`, `DEPENDENCY_MATRIX.md` |
| **6A** | **`HttpOnly` Session Boundaries & XSS** | Documented that `HttpOnly` blocks JS `document.cookie` reads but not XSS-driven authenticated requests; mandated strict CSP, React escaping, zero `dangerouslySetInnerHTML`, and sanitized AI/user rendering. | `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md` |
| **6B/6C** | **RAG Security & Retrieval Thresholds** | Addressed untrusted PDF prompt-injection defenses, output citation validation, mandatory `college_pk_id` Qdrant filters, and removed `0.72` as a universal threshold—requiring model-specific calibration via the 50-question evaluation harness (`I-07`). | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md` |
| **6D** | **Audit Logs Separation** | Separated `platform_audit_logs` (tenant lifecycle, quotas, `PLATFORM_ADMIN` actions) from `college_audit_logs` (`college_fk_id`-scoped staff, document, and export events). | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md` |
| **6E** | **College KB vs. Personal Student Docs** | Strictly separated College KB docs (`H-01`–`H-05`, `kb/colleges/{college_pk_id}/`, indexed in Qdrant) from Personal Student docs (`C-06`, `students/{user_pk_id}/`, never indexed in Qdrant). | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md`, `RELEASE_STRATEGY.md` |
| **6F** | **Public AI Preview vs. Authenticated AI** | Explicitly captured as unresolved decision `DEC-08` (recommended authenticated-only for MVP `Release 2–3`, revisit throttled public preview later). | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md` |
| **6G** | **Privacy & Compliance (DPDP / GDPR)** | Added India's DPDP Act 2023 and GDPR retention/erasure/consent requirements (`L-09`), explicitly marked for qualified legal counsel review. | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md`, `PLANNING_REVIEW_INDEX.md` |
| **6H** | **Admin MFA Reevaluation (`B-09`)** | Elevated `B-09` from P2 to **P1** and recommended mandatory TOTP MFA for `PLATFORM_ADMIN` and `COLLEGE_ADMIN` by commercial launch (`Release 4`, `DEC-07`). | `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md`, `RELEASE_STRATEGY.md` |
| **6I** | **Measurable Performance Conditions** | Defined load-test conditions (50 concurrent users, 10k enquiries / 1k docs, warm JVM) and separated internal API/retrieval latency (`P95 < 300ms` / `< 500ms`) from external LLM latency. | `PRODUCT_REQUIREMENTS.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md` |
| **6J** | **Initial College & Admin Provisioning** | Documented controlled CLI/seed + `PLATFORM_ADMIN` bootstrap (`DEC-09`) for initial demo colleges/admins prior to self-service onboarding (`G-02`). | `PRODUCT_REQUIREMENTS.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md`, `RELEASE_STRATEGY.md` |
| **8** | **Expanded Architectural Decision Register** | Expanded register (`DEC-01`–`DEC-10`) with all 10 required fields (Problem, Alternatives, Recommended Option, Advantages, Disadvantages, Security, Cost, Dependencies, Approval Status = `Requires Approval`). | `PRODUCT_ARCHITECTURE_ROADMAP.md`, `PLANNING_REVIEW_INDEX.md` |

---

## 2. Feature ID Coverage Validation (Reproducible Range-Expanding Check)

Executed via Node.js (`node -e`) expanding range expressions (e.g., `I-01`–`I-07`, `A-01`..`A-08`) after stripping markdown backticks:
- **Total Unique Feature IDs in `COMPLETE_FEATURE_INVENTORY.md`:** `81` (`A-01`–`L-09`)
- **Expanded IDs Matched in `IMPLEMENTATION_ROADMAP.md`:** `81` (`Missing in Roadmap: []`)
- **Expanded IDs Matched in `RELEASE_STRATEGY.md`:** `81` (`Missing in Release: []`)

---

## 3. Outstanding Decisions Requiring Approval

All 10 decisions (`DEC-01` through `DEC-10`) remain marked **`Requires Approval`** in `PRODUCT_ARCHITECTURE_ROADMAP.md` (Section 10) and `PLANNING_REVIEW_INDEX.md` (Section 4):
- `DEC-01` (HttpOnly Session + CSRF vs. JWT)
- `DEC-02` (Enquiry Tracking Privacy Mechanism)
- `DEC-03` (Public Enquiry Submission Policy)
- `DEC-04` (AI Chat & Embedding Provider)
- `DEC-05` (Document Binary Storage Backend)
- `DEC-06` (Transactional Email Delivery)
- `DEC-07` (Admin MFA Enforcement Policy)
- `DEC-08` (Public AI Preview vs. Authenticated AI)
- `DEC-09` (Initial College & Admin Provisioning)
- `DEC-10` (Cross-System Document & Vector Consistency Pattern)

---

## 4. Remaining Risks

1. **Real MySQL 8 Verification (`BLK-01`):** Flyway `V1`–`V3` and Hibernate `ddl-auto: validate` are still unverified against a live MySQL 8.4 container / Testcontainers suite.
2. **Broken `deployment/docker-compose.yml` Path (`BLK-02`):** Root `compose.yaml` references `deployment/docker-compose.yml`, which is deleted in Git and located untracked under `docs/deployment/`.
3. **Unauthenticated PII Endpoint (`BLK-04`):** `GET /api/v1/enquiries/{id}` must not be exposed publicly until `DEC-02` is implemented in Phase 1.
4. **Legal Interpretation (`L-09`):** DPDP Act 2023 and GDPR retention/deletion specifics require qualified legal counsel review prior to `Release 3`/`Release 4`.

---

## 5. Git Status Summary (No Changes Staged or Committed)

- **Newly Created / Updated Planning & Review Files:**
  - `docs/product/PRODUCT_REQUIREMENTS.md` (`v1.0.1`)
  - `docs/product/COMPLETE_FEATURE_INVENTORY.md` (`v1.0.1`)
  - `docs/architecture/PRODUCT_ARCHITECTURE_ROADMAP.md` (`v1.0.1`)
  - `docs/planning/IMPLEMENTATION_ROADMAP.md` (`v1.0.1`)
  - `docs/planning/DEPENDENCY_MATRIX.md` (`v1.0.1`)
  - `docs/planning/RELEASE_STRATEGY.md` (`v1.0.1`)
  - `docs/review/PLANNING_REVIEW_INDEX.md` (`v1.0.1`)
  - `docs/review/PLANNING_REVIEW_REMEDIATION_REPORT.md`
  - `ai-college-planning-review-v1.0.1.zip`
- **Source Code / Migrations / Dependencies:** **0** files modified by this remediation. Pre-existing working tree changes (`8 files changed, 396 insertions(+), 55 deletions(-)` in `git diff --stat`) remain untouched.
