# Phase 4 — Security Review

**Project:** AI College Enquiry Assistant  
**Milestone:** Phase 4 — Enquiry Management, Student Portal & Notifications  
**Date:** 2026-12-04  

---

## 1. Tenant Isolation & Authorization Controls

- **College Admin & Staff Triage (`CollegeAdminController` + `TenantAccessService`):**
  - Every `/api/v1/admin/colleges/{collegeSlug}/**` endpoint resolves `{collegeSlug}` server-side via `TenantAccessService.requireStaffOrAdminAccess()` or `requireCollegeAdminAccess()`, verifying `CollegeStatus.ACTIVE` and `MembershipStatus.ACTIVE`.
  - Cross-tenant access (e.g., `college-beta` staff requesting `college-alpha` enquiry detail) is rejected with `403 Forbidden`.
  - Enquiry assignment (`PATCH .../assign`) requires `COLLEGE_ADMIN` (`403 Forbidden` for `COLLEGE_STAFF`) and verifies that the target assignee holds an `ACTIVE` `COLLEGE_STAFF` or `COLLEGE_ADMIN` membership in the **same college** (`403 Forbidden` if assigning staff from another college).
- **Internal Staff Notes Isolation (`E-05`):**
  - `EnquiryWorkflowService.getStudentEnquiryDetail()` queries `EnquiryResponseRepository.findByEnquiryIdAndTypeWithAuthor(entity.getId(), EnquiryResponseType.PUBLIC)` and maps to `StudentEnquiryDetailResponse.publicResponses`.
  - `INTERNAL_NOTE` entries are never included in student DTOs and never trigger student notifications. Verified by `Phase4WorkflowAndPortalIntegrationTests`.
- **Student Portal Ownership (`C-01`–`C-04`, `C-07`):**
  - All `/api/v1/student/**` endpoints derive ownership exclusively from `@AuthenticationPrincipal UserPrincipal principal.getId()`.
  - `StudentPortalService.saveCollege()` rejects `INACTIVE` colleges with `403 Forbidden`.
  - `AuthService.changePassword()` verifies `currentPassword` against `BCrypt` hash before updating `passwordHash`.
- **Notification Isolation (`J-01`, `J-03`):**
  - `NotificationService.markAsRead()` queries `findByNotificationIdAndUser_Id(notificationId, userId)` so users cannot read or mutate another user's notifications (`404 Not Found`).

---

## 2. Frontend Security Controls

- `httpClient.ts` configures `withCredentials: true` and `xsrfCookieName: 'XSRF-TOKEN'` / `xsrfHeaderName: 'X-XSRF-TOKEN'`; mutating API calls invoke `ensureCsrfToken()` when needed.
- `ProtectedRoute` enforces authenticated session checks and active institutional membership checks on `/student/*` and `/admin/*` routes.
- `SECURE_TRACKING_BACKEND_READY = false` remains preserved in `frontend/src/services/api/enquiriesApi.ts`.
