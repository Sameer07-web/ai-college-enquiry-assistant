# Stage 9C-C — Controlled Approval Batch Plan

**Date:** `2026-12-09` | **Status:** Proposed (Awaiting Explicit User Authorization)

## 1. Proposed Batch 1 (5 Verified Telangana Institutions)
| # | Slug | Name | Rationale |
|---|---|---|---|
| 1 | `iiit-hyderabad` | International Institute of Information Technology Hyderabad | Telangana flagship Deemed University; 2025-26 B.Tech tuition (INR 450,000/yr) & courses verified via iiit.ac.in |
| 2 | `cbit-hyderabad` | Chaitanya Bharathi Institute of Technology | Telangana autonomous engineering; 2025-26 B.E. tuition (INR 183,000/yr) verified via TAFRC G.O.Ms.No.06 & cbit.ac.in |
| 3 | `vasavi-college-of-engineering` | Vasavi College of Engineering | Telangana autonomous engineering; 2025-26 B.E. tuition (INR 175,000/yr) verified via TAFRC & vce.ac.in |
| 4 | `nalsar-hyderabad` | NALSAR University of Law | Telangana National Law University; 2025-26 B.A. LL.B. tuition (INR 165,000/yr) verified via nalsar.ac.in |
| 5 | `university-of-hyderabad` | University of Hyderabad | Telangana Central University (IoE); official courses verified via uohyd.ac.in (fees left unavailable) |

## 2. Subsequent Batch 2 (69 Remaining APPROVAL_READY Institutions)
- Includes the remaining `69` `APPROVAL_READY` institutions (`50` Pan-India from Batch 01/02 + `19` Telangana from Batch 03/04).

## 3. Excluded / Manual-Review Batch (59 Institutions)
- All `59` `NEEDS_MANUAL_REVIEW` institutions remain excluded from approval until manual source verification is completed.

## 4. Pre-Approval & Post-Approval Checks
- **Pre-Approval:** Verify `PLATFORM_ADMIN` authorization, `PlatformPublicCollegeController` audit logging, and `PENDING_REVIEW -> ACTIVE` transition.
- **Post-Approval:** Verify `GET /api/v1/public/colleges` returns only `ACTIVE` institutions, `PENDING_REVIEW` returns `404`, and Qdrant `public_college_catalog` indexes only `ACTIVE` institutions.
