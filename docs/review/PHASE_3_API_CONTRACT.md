# Backend Phase 3 — API Contract

**Project:** AI College Enquiry Assistant  
**Milestone:** Backend Phase 3 — Authentication, Authorization & Multi-Tenancy  
**Date:** 2026-12-04  

All responses use the standard `ApiResponse<T>` envelope (`success`, `message`, `data`, `timestamp`).

---

## 1. Authentication (`/api/v1/auth`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/auth/csrf` | Public | Initializes `XSRF-TOKEN` cookie (`CsrfToken`). |
| `POST` | `/api/v1/auth/register` | Public | Registers a new `STUDENT` account (`201 Created`). |
| `POST` | `/api/v1/auth/login` | Public | Authenticates email/password, establishes `JSESSIONID` (`200 OK` / `401`). |
| `POST` | `/api/v1/auth/logout` | Authenticated (CSRF) | Invalidates current session and clears security context (`200 OK`). |
| `GET` | `/api/v1/auth/me` | Authenticated | Returns current `AuthUserResponse` (`200 OK` / `401`). |
| `POST` | `/api/v1/auth/verify-email` | Public | Verifies single-use email verification token (`200 OK`). |
| `POST` | `/api/v1/auth/forgot-password` | Public | Requests password reset token; generic `200 OK` response. |
| `POST` | `/api/v1/auth/reset-password` | Public | Resets password using single-use reset token (`200 OK`). |

---

## 2. Public & Secure Enquiry Endpoints (`/api/v1/enquiries`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/enquiries` | Public / Optional Session | Submits enquiry (`201 Created`); returns `EnquiryResponse` including one-time 43-char Base64url `trackingToken`. Associates `user_fk_id` when authenticated and `college_fk_id` when college exists. |
| `POST` | `/api/v1/enquiries/track` | Public (Rate-limited) | Validates `enquiryId` + `trackingToken` against `tracking_token_hash`; returns PII-minimized `SecureEnquiryTrackingResponse` (`enquiryId`, `collegeId`, `category`, `status`, `receivedAt`, `lastUpdatedAt`). |
| `GET` | `/api/v1/enquiries/{id}` | Authenticated | Enforces student ownership or active college membership / `PLATFORM_ADMIN` role (`401` if unauthenticated). |

---

## 3. Student Portal (`/api/v1/student/enquiries`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/student/enquiries` | Authenticated | Lists enquiries owned by the authenticated user (`principal.getId()`). |
| `GET` | `/api/v1/student/enquiries/{id}` | Authenticated | Retrieves a single enquiry owned by the authenticated user. |

---

## 4. College Admin & Staff Portal (`/api/v1/admin/colleges/{collegeSlug}`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/admin/colleges/{collegeSlug}/enquiries` | `COLLEGE_STAFF` / `COLLEGE_ADMIN` / `PLATFORM_ADMIN` | Lists enquiries scoped to `{collegeSlug}` (requires `ACTIVE` college and `ACTIVE` membership). |
| `GET` | `/api/v1/admin/colleges/{collegeSlug}/enquiries/{enquiryId}` | `COLLEGE_STAFF` / `COLLEGE_ADMIN` / `PLATFORM_ADMIN` | Retrieves a college-scoped enquiry. |
| `GET` | `/api/v1/admin/colleges/{collegeSlug}/memberships` | `COLLEGE_ADMIN` / `PLATFORM_ADMIN` | Lists active memberships for `{collegeSlug}`. |
| `POST` | `/api/v1/admin/colleges/{collegeSlug}/memberships` | `COLLEGE_ADMIN` / `PLATFORM_ADMIN` | Assigns `COLLEGE_STAFF` membership (`COLLEGE_ADMIN` assignment blocked with `403`). |
| `PATCH` | `/api/v1/admin/colleges/{collegeSlug}/memberships/{userId}` | `COLLEGE_ADMIN` / `PLATFORM_ADMIN` | Updates member role or status (`COLLEGE_ADMIN` role assignment blocked with `403`). |

---

## 5. Platform Super Admin (`/api/v1/platform/colleges`)

All endpoints require `ROLE_PLATFORM_ADMIN` (`@PreAuthorize("hasRole('PLATFORM_ADMIN')")`).

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/v1/platform/colleges` | Creates a new college tenant (`201 Created`). |
| `GET` | `/api/v1/platform/colleges` | Lists active colleges. |
| `PATCH` | `/api/v1/platform/colleges/{collegeSlug}/status` | Updates college status (`ACTIVE` / `INACTIVE`). |
| `POST` | `/api/v1/platform/colleges/{collegeSlug}/admins` | Assigns `COLLEGE_ADMIN` membership for `{collegeSlug}` (`201 Created`). |
