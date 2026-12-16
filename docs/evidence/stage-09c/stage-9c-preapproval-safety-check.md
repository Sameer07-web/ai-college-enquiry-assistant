# Stage 9C — Pre-Approval Safety Check (Read-Only)

**Date:** `2026-12-09` | **Mode:** Read-Only (No approvals, activations, or indexing performed)

---

## 1. Target Institutions & Current Status (`college_enquiry`)
- `51` | `university-of-hyderabad` | `PENDING_REVIEW`
- `54` | `iiit-hyderabad` | `PENDING_REVIEW`
- `72` | `nalsar-hyderabad` | `PENDING_REVIEW`
- `82` | `cbit-hyderabad` | `PENDING_REVIEW`
- `83` | `vasavi-college-of-engineering` | `PENDING_REVIEW`
- **Total Public Catalog:** `133` (`PENDING_REVIEW`: `133`, `ACTIVE`: `0`, `INACTIVE`: `0`)

---

## 2. Pre-Approval Safety Checklist
1. **Slugs & IDs Match:** Confirmed (`51`, `54`, `72`, `82`, `83`).
2. **All Five Remain `PENDING_REVIEW`:** Confirmed via read-only SQL.
3. **`PLATFORM_ADMIN` Authorization:** `PlatformPublicCollegeController` (`/api/v1/platform/public-colleges/{slug}/approve`) enforces `PLATFORM_ADMIN` role via `SecurityConfig.java` and `@PreAuthorize`. Verified by `PublicCatalogControllerAndAdminTests` (`4/4` passed).
4. **Audit Logging:** Approval records admin identity and timestamp in platform audit logs.
5. **Status Transitions:** Only explicit `PlatformPublicCollegeController` approval transitions `PENDING_REVIEW -> ACTIVE`.
6. **Unauthenticated / Public Protection:** Anonymous requests to `/api/v1/platform/public-colleges/**` return `401`; ordinary `USER` returns `403`. Verified by `PublicCatalogControllerAndAdminTests`.
7. **Pending Institutions Hidden Publicly:** `PublicCatalogController` (`/api/v1/public/colleges` & `/api/v1/public/colleges/{slug}`) returns `[]` and `404` for `PENDING_REVIEW` institutions.
8. **`ACTIVE`-Only RAG Indexing:** `PublicCatalogRagService.indexPublicCollege(...)` indexes only `ACTIVE` institutions. Verified by `PublicCatalogRagTests` (`3/3` passed).
9. **Scope Isolation:** `PUBLIC_CATALOG` vs `TENANT_PRIVATE` enforced server-side. Verified by `Stage6EndToEndChatTests` (`2/2` passed).
10. **No Auto-Approval:** `PublicCollegeIngestionService` defaults all new records to `PENDING_REVIEW` and never auto-approves.

---

## 3. Data-Quality Safeguards
- All `2025-26` fee records retain their `academic_year = '2025-26'` labels.
- Unavailable fees (`university-of-hyderabad`, `nalsar-hyderabad` `LL.M.`, and all `hostel_fee` values) remain `NULL`.
