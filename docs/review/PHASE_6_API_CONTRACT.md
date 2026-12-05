# Phase 6 — API Contract

**Base Prefix:** `/api/v1`  
**Envelope:** `ApiResponse<T> { success, message, data, timestamp }` (except binary/CSV file downloads with `X-Content-Type-Options: nosniff` + `Content-Disposition: attachment`).

---

## 1. Platform Super Admin APIs (`ROLE_PLATFORM_ADMIN` Only)

| Method | Path | Request / Query | Response `data` |
|---|---|---|---|
| `GET` | `/platform/dashboard` | — | `PlatformDashboardResponse` (tenant/user/enquiry/doc/AI/ticket counts) |
| `GET` | `/platform/analytics` | — | `PlatformAnalyticsResponse` (status breakdowns & per-tenant table) |
| `GET` | `/platform/colleges` | `?status=ACTIVE\|PENDING_APPROVAL\|SUSPENDED\|INACTIVE` | `CollegeSummary[]` |
| `POST` | `/platform/colleges` | `{ collegeId, name, initialStatus? }` | `CollegeSummary` (`201`) |
| `POST` | `/platform/colleges/{collegeSlug}/approve` | — | `CollegeSummary` (`ACTIVE`) |
| `PATCH` | `/platform/colleges/{collegeSlug}/status` | `{ status, reason? }` | `CollegeSummary` |
| `GET` | `/platform/colleges/{collegeSlug}/subscription` | — | `TenantSubscriptionResponse` |
| `PUT` | `/platform/colleges/{collegeSlug}/subscription` | `{ planCode, status? }` | `TenantSubscriptionResponse` |
| `POST` | `/platform/colleges/{collegeSlug}/admins` | `{ userId }` | `userId` (`201`) |
| `GET` | `/platform/plans` | — | `SubscriptionPlanItem[]` (`FREE`, `PRO`, `ENTERPRISE`) |
| `GET` | `/platform/users` | — | `PlatformUserItem[]` |
| `PATCH` | `/platform/users/{userId}/status` | `{ enabled, reason? }` | `PlatformUserItem` (disabling revokes active `SPRING_SESSION`s) |
| `GET` | `/platform/audit-logs` | — | `AuditLogItem[]` |
| `GET` | `/platform/support-tickets` | — | `SupportTicketItem[]` |
| `PATCH` | `/platform/support-tickets/{ticketId}` | `{ status, resolutionNote? }` | `SupportTicketItem` |

---

## 2. College Analytics, Export, Audit & Support APIs

| Method | Path | Access | Notes |
|---|---|---|---|
| `GET` | `/admin/colleges/{collegeSlug}/analytics` | Staff or College Admin | Enquiry status/category/trend breakdowns, doc/AI query/abstention/feedback counts, top 5 questions |
| `GET` | `/admin/colleges/{collegeSlug}/enquiries/export` | College Admin only | `text/csv; charset=UTF-8`, `nosniff`, formula-injection sanitized |
| `GET` | `/admin/colleges/{collegeSlug}/audit-logs` | College Admin only | Tenant-scoped `CollegeAuditLog` items (`top 100`) |
| `GET` | `/admin/colleges/{collegeSlug}/subscription` | College Admin only | Current plan, quota limits, and current usage snapshot |
| `GET` | `/admin/colleges/{collegeSlug}/permissions` | College Admin only | Role-to-permission matrix from `role_permissions` |
| `GET` | `/admin/colleges/{collegeSlug}/support-tickets` | College Admin only | College-scoped support tickets |
| `POST` | `/admin/colleges/{collegeSlug}/support-tickets` | College Admin only | `{ subject, description, priority }` → `SupportTicketItem` (`201`) |

---

## 3. Auth, TOTP MFA & Session Revocation APIs

| Method | Path | Body / Response |
|---|---|---|
| `POST` | `/auth/login` | `{ email, password, totpCode? }` (`totpCode` mandatory when user has MFA enabled) |
| `GET` | `/auth/mfa/status` | `{ enabled, verifiedAt }` |
| `POST` | `/auth/mfa/setup` | `{ secretBase32, otpauthUri }` |
| `POST` | `/auth/mfa/verify` | `{ code }` (`6` digits) → `{ enabled: true, verifiedAt }` |
| `POST` | `/auth/mfa/disable` | `{ currentPassword, code }` → `{ enabled: false, verifiedAt: null }` |
| `GET` | `/auth/sessions` | `ActiveSessionItem[]` (`sessionId`, `createdAt`, `lastAccessedAt`, `expiresAt`, `current`) |
| `DELETE` | `/auth/sessions/{sessionId}` | Revokes owned active `SPRING_SESSION` (`404` if not owned) |
| `DELETE` | `/auth/sessions` | Revokes all active sessions except current session |

---

## 4. Notification Preferences, Student Vault & Compliance Export

| Method | Path | Access & Behavior |
|---|---|---|
| `GET` / `PUT` | `/notifications/preferences` | Read/update `{ emailEnquiryUpdates, emailAiDigest, inAppEnabled }` |
| `GET` | `/student/documents` | Lists personal PDF vault items (`user_fk_id` scoped) |
| `POST` | `/student/documents` | Multipart `file` (`.pdf`, `%PDF-`), `title?`, `notes?` → stored privately in `students/{user_pk_id}/{uuid}.pdf`, never Qdrant |
| `GET` | `/student/documents/{documentId}/download` | Authenticated owner only; `application/pdf`, `attachment`, `nosniff` |
| `DELETE` | `/student/documents/{documentId}` | Authenticated owner only |
| `GET` | `/student/data-export` | Authenticated owner DPDP/GDPR JSON export without password hashes or MFA secrets |
