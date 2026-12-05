# Planning Review Remediation Report (v1.0.2)
## AI College Enquiry Assistant

**Remediation Version:** `v1.0.2`  
**Date:** 2026-12-01  
**Archive:** `ai-college-planning-review-v1.0.2.zip`  
**Mode:** Documentation Remediation Only (Zero Source Code, Migration, or Dependency Changes)  

---

## 1. Findings Addressed & Corrections Made

| Finding ID | Finding | Correction Implemented | Documents Affected |
|---|---|---|---|
| **CR-01** | Qdrant Tenant Identifier (`I-04`, `I-05` referenced `college_id`) | Replaced `college_id` in `I-04` and `I-05` with immutable internal `college_pk_id` (`colleges.id`). Confirmed public slugs are for discovery/routing only across all 6 planning documents. | `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `PRODUCT_REQUIREMENTS.md`, `IMPLEMENTATION_ROADMAP.md`, `DEPENDENCY_MATRIX.md`, `RELEASE_STRATEGY.md` |
| **CR-02** | Student Authorization Model | Clarified three scenarios: (A) Global Student Dashboard (`/api/v1/student/**` — queries across colleges by `principal.id` without a single `TenantContext`), (B) Starting a New College AI Conversation (`ACTIVE` college + AI enabled -> creates `conversations` with `user_fk_id` + `college_fk_id`), (C) Retrieving Existing Conversation (verifies owner + `college_fk_id` + `ACTIVE` college + Qdrant `college_pk_id` filter). Distinguished global vs. college-scoped student endpoints. | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md`, `DEPENDENCY_MATRIX.md` |
| **CR-03** | Enquiry Tracking Security (`DEC-02`) | Explicitly forbade email-only authorization. Documented 256-bit CSPRNG random opaque tracking token (only `tracking_token_hash` stored in MySQL, expiry, revocation, delivery, **POST-body** verification via `POST /api/v1/enquiries/track`, rate limiting, zero URL/log exposure) vs. authenticated student ownership (`/api/v1/student/enquiries/{id}`), plus separate evaluation of stateless HMAC key rotation/revocation. | `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `PRODUCT_REQUIREMENTS.md`, `IMPLEMENTATION_ROADMAP.md`, `PLANNING_REVIEW_INDEX.md` |
| **HR-01** | Personal Document Ownership | Corrected data model: `enquiries.user_fk_id` nullable (guest enquiries), `student_documents.user_fk_id NOT NULL`, College KB `documents.college_fk_id NOT NULL`. Sharing student docs with college staff uses explicit `student_document_shares` permissions. | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md`, `DEPENDENCY_MATRIX.md` |
| **HR-02** | `COLLEGE_STAFF` Role | Marked `MembershipRole.COLLEGE_STAFF` as a **proposed future addition** (existing `MembershipRole.java` has `STUDENT` and `COLLEGE_ADMIN` only). Documented enum/schema change (`role_permissions`), Flyway dependency, backward compatibility, and test requirements. | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `IMPLEMENTATION_ROADMAP.md` |
| **HR-03** | College Suspension Status | Marked `CollegeStatus.SUSPENDED` / `PENDING_APPROVAL` as **proposed future additions** (existing `CollegeStatus.java` has `ACTIVE` and `INACTIVE` only) and added `DEC-11` (`Requires Approval`). | `PRODUCT_REQUIREMENTS.md`, `COMPLETE_FEATURE_INVENTORY.md`, `PRODUCT_ARCHITECTURE_ROADMAP.md`, `DEPENDENCY_MATRIX.md`, `PLANNING_REVIEW_INDEX.md` |
| **HR-04** | Release Feature Gating | Added explicit feature gate `app.auth.self-registration-enabled` (`false` in Release 2 provisioned-only beta; `true` in Release 3 public launch) reconciling Phase 1 implementation with Release 2 & 3. | `IMPLEMENTATION_ROADMAP.md`, `RELEASE_STRATEGY.md` |
| **HR-05** | Public Enquiry Submission (`A-06`) in Release 2 | Clarified `A-06` is **enabled only for controlled private-beta users** in Release 2 (for testing real college selector + enquiry form), while general public exposure is deferred to Release 3. | `RELEASE_STRATEGY.md` |
| **HR-06** | Privacy Implementation vs. Release Enablement | Explicitly separated Phase 1 privacy implementation (`A-07` opaque token, `B-02` feature-gated registration) from Release 3 general public enablement. Zero releases expose unauthenticated PII. | `IMPLEMENTATION_ROADMAP.md`, `RELEASE_STRATEGY.md` |

---

## 2. Cross-Document & 81-Feature ID Validation

Executed via Node.js (`node -e`) with range expansion (`[A-L]-01..09`) against `COMPLETE_FEATURE_INVENTORY.md`:
- **Table definitions in Inventory:** `81` (`Unique: 81`)
- **Unexpected IDs in Inventory:** `[]`
- **Matched in `IMPLEMENTATION_ROADMAP.md`:** `81` (`Missing: []`)
- **Matched in `RELEASE_STRATEGY.md`:** `81` (`Missing: []`)

---

## 3. Unresolved Decisions (`DEC-01`–`DEC-11` — All `Requires Approval`)

All 11 architectural decisions (`DEC-01` through `DEC-11`) in `PRODUCT_ARCHITECTURE_ROADMAP.md` (Section 10) and `PLANNING_REVIEW_INDEX.md` (Section 4) remain marked **`Requires Approval`**, including newly added **`DEC-11`** (`CollegeStatus.SUSPENDED` vs. `INACTIVE`) and updated **`DEC-02`** (random opaque tracking token via POST body).

---

## 4. Git Status (Nothing Staged or Committed)

- **Zero** Java, React, Flyway migration, API, or dependency files were modified.
- Only planning/review documentation and `ai-college-planning-review-v1.0.2.zip` were created/updated; nothing was staged or committed.
