# Final Bug Report — AI College Enquiry Assistant

**Reporting Period:** Visual Audit + Security Audit + Public Website Audit + Final E2E Acceptance  
**Open Defects:** `0` Critical, `0` High, `0` Medium, `0` Low (all confirmed code defects fixed and regression-tested).

---

## Defects Found & Fixed During Final Verification Cycles

| ID | Severity | Page / Module | Summary & Reproduction | Root Cause | Resolution & Regression Check | Status |
|---|---|---|---|---|---|---|
| **BUG-01** | **Medium** | `/admin/enquiries` (`AdminEnquiriesPage.tsx`) | On `390×844` mobile, status badges (`RECEIV...`) and `Triage` / pagination buttons clipped off the right edge. | Grid columns lacked `min-w-0` and rendered HTML `<table>` on `<640px`. | Added `min-w-0` + `matchMedia('(max-width: 639px)')` mobile card layout. Re-captured `admin_enquiries_mobile_390x844.png` + `77/77` Vitest passed. | **FIXED** |
| **BUG-02** | **High** | `GlobalExceptionHandler.java` | Bean validation `400` responses echoed `rejectedValue` for `password`/secret fields. | `handleMethodArgumentNotValid` and `handleConstraintViolation` mapped `rejectedValue` unconditionally. | Added `isSensitiveField(...)` masking (`null`). Verified in `ProductionSecurityAuditIntegrationTests` (`120/120` H2 & MySQL 8.4). | **FIXED** |
| **BUG-03** | **Medium** | `RateLimitService.java` | In-memory `ConcurrentHashMap` never evicted expired rate-limit windows. | Missing expiry sweep on `counters`. | Added `EVICTION_THRESHOLD = 2_000` opportunistic cleanup (`evictExpired`). Verified in H2 & MySQL 8.4 suites. | **FIXED** |
| **BUG-04** | **Medium** | `docs/deployment/.env` & `SecurityConfig.java` | Non-placeholder local passwords in `docs/deployment/.env`; HSTS header omitted in `SecurityConfig`. | Initial local setup values + missing `.httpStrictTransportSecurity(...)`. | Replaced with `change_me_*` placeholders; enabled HSTS (`maxAge=31536000`, `includeSubDomains`). | **FIXED** |
| **BUG-05** | **Medium** | Public Website Layout (`router.tsx`, `PublicLayout.tsx`) | Public pages previously shared `RootLayout` (inheriting sidebar/breadcrumbs) and lacked a 4-column footer, `/about`, `/help`, `/contact`, and per-route meta descriptions. | Single `RootLayout` used for all routes. | Separated `PublicLayout` + `PublicHeader` + 4-column `PublicFooter` + `AboutPage` + `SupportPage` + `useDocumentMeta`. Verified across `13` public routes. | **FIXED** |
| **BUG-06** | **Low** | `PublicHeader.tsx` (`768×1024` & `/colleges/compare`) | At `768px` tablet, desktop links truncated the brand text to `C...`; on `/colleges/compare`, both `Colleges` and `Compare` appeared active. | `md:flex` breakpoint too narrow for 6 links + auth buttons; `/colleges` used `end={false}`. | Switched desktop nav breakpoint to `lg:` (`1024px`) and excluded `/colleges/compare` from `/colleges` active match. Re-verified `public_home_tablet_768x1024.png` & `public_college_compare_desktop_1440x900.png`. | **FIXED** |
