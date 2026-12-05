# Phase 4 — Implementation Report

**Project:** AI College Enquiry Assistant  
**Milestone:** Phase 4 — Enquiry Management, Student Portal & Notifications  
**Date:** 2026-12-04  
**Status:** PARTIALLY COMPLETE (`C-08` deferred pending RAG `conversations` schema; all other Phase 4 features `E-01`–`E-05`, `C-01`–`C-04`, `C-07`, `F-01`, `F-05`, `J-01`, `J-03` complete)

---

## 1. Phase 4 Feature Checklist

| Feature ID | Feature Name | Status | Implementation Summary |
|---|---|---|---|
| **E-01** | College Enquiry Listing, Search & Filtering | **Implemented** | `GET /api/v1/admin/colleges/{collegeSlug}/enquiries/search` with `status`, `category`, `assignedTo`, `unassignedOnly`, `q`, `page`, `size` + `AdminEnquiriesPage`. |
| **E-02** | Enquiry Status Workflow Management | **Implemented** | `PATCH /api/v1/admin/colleges/{collegeSlug}/enquiries/{enquiryId}/status` (`RECEIVED`, `IN_REVIEW`, `RESPONDED`, `RESOLVED`, `CLOSED`) + `enquiry_status_history`. |
| **E-03** | Enquiry Assignment to Staff | **Implemented** | `PATCH /api/v1/admin/colleges/{collegeSlug}/enquiries/{enquiryId}/assign` (admin-only, validates active membership in same college). |
| **E-04** | Official Responses to Students | **Implemented** | `POST /api/v1/admin/colleges/{collegeSlug}/enquiries/{enquiryId}/responses` (`PUBLIC`), auto-transitions to `RESPONDED`, notifies student. |
| **E-05** | Internal Staff Notes | **Implemented** | `POST /api/v1/admin/colleges/{collegeSlug}/enquiries/{enquiryId}/responses` (`INTERNAL_NOTE`), strictly excluded from student DTOs. |
| **C-01** | Student Dashboard | **Implemented** | `GET /api/v1/student/dashboard` + `StudentDashboardPage`. |
| **C-02** | Student Profile & Academic Information | **Implemented** | `GET/PUT /api/v1/student/profile` (`student_profiles`) + `StudentProfilePage`. |
| **C-03** | Student Enquiry History & Live Tracking | **Implemented** | `GET /api/v1/student/enquiries/{id}/detail` (`PUBLIC` replies + status timeline) + `StudentEnquiriesPage`. |
| **C-04** | Saved Colleges | **Implemented** | `GET/POST/DELETE /api/v1/student/saved-colleges` (`saved_colleges`) + `GET /api/v1/colleges/active` + `SavedCollegesPage`. |
| **C-07** | Account Settings & Privacy Controls | **Implemented** | `POST /api/v1/auth/change-password` + `AccountSettingsPage`. |
| **C-08** | Student AI Conversation History | **Deferred** | Depends on RAG `conversations` / `messages` schema (future RAG phase, not yet in repository). |
| **F-01** | College Admin Dashboard | **Implemented** | `GET /api/v1/admin/colleges/{collegeSlug}/dashboard` + `AdminDashboardPage` (`indexedDocumentsCount` and `aiQueriesCount` return `0` until RAG phase). |
| **F-05** | Staff Management (Invite, Assign, Suspend) | **Implemented** | `POST /api/v1/admin/colleges/{collegeSlug}/staff/invite`, `/memberships`, `role_permissions` table + `AdminStaffPage`. |
| **J-01** | In-App Notification Center | **Implemented** | `/api/v1/notifications`, `/unread-count`, `/{id}/read`, `/read-all` + `AppHeader` live notification bell. |
| **J-03** | Enquiry Event Notifications | **Implemented** | Automatically creates `ENQUIRY_REPLY`, `ENQUIRY_STATUS_UPDATED`, and `ENQUIRY_ASSIGNED` notifications. |

---

## 2. Database Changes (`V5`)

Created forward-only Flyway migration:
- `backend/src/main/resources/db/migration/V5__phase4_enquiry_workflow_student_portal_notifications.sql`

Schema additions:
- `enquiries.assigned_to_user_id` (`BIGINT NULL`, FK `fk_enquiries_assigned_to` -> `users.id`)
- `enquiry_responses` (`response_id`, `enquiry_fk_id`, `author_user_fk_id`, `response_type`, `body`, `created_at`)
- `enquiry_status_history` (`enquiry_fk_id`, `changed_by_user_fk_id`, `from_status`, `to_status`, `note`, `created_at`)
- `student_profiles` (`user_fk_id` unique, `phone`, `city`, `state`, `academic_stream`, `target_degree`, `gpa_or_percentage`, `graduation_year`, timestamps)
- `saved_colleges` (`user_fk_id`, `college_fk_id`, unique `(user_fk_id, college_fk_id)`)
- `notifications` (`notification_id` unique, `user_fk_id`, `type`, `title`, `message`, `reference_id`, `is_read`, `created_at`, `read_at`)
- `role_permissions` (`role_name`, `permission_key` seeded for `COLLEGE_STAFF` and `COLLEGE_ADMIN`)

---

## 3. Backend Files Created & Modified

- **Entities & Enums:** `EnquiryStatus.java`, `EnquiryResponseType.java`, `EnquiryResponseEntity.java`, `EnquiryStatusHistory.java`, `StudentProfile.java`, `SavedCollege.java`, `Notification.java`, `RolePermission.java`, updated `EnquiryEntity.java`.
- **Repositories:** `EnquiryResponseRepository.java`, `EnquiryStatusHistoryRepository.java`, `StudentProfileRepository.java`, `SavedCollegeRepository.java`, `NotificationRepository.java`, `RolePermissionRepository.java`, updated `EnquiryRepository.java`.
- **DTOs & Services:** `Phase4EnquiryDtos.java`, `StudentPortalDtos.java`, `NotificationDtos.java`, `EnquiryWorkflowService.java`, `StudentPortalService.java`, `NotificationService.java`, updated `AuthService.java`.
- **Controllers & Security:** `StudentPortalController.java`, `NotificationController.java`, `PublicCollegeController.java`, updated `CollegeAdminController.java`, `StudentEnquiryController.java`, `AuthController.java`, `SecurityConfig.java`.

---

## 4. Frontend Files Created & Modified

- **API & Auth:** `httpClient.ts` (`withCredentials: true`, XSRF header/cookie), `authApi.ts`, `notificationsApi.ts`, `studentApi.ts`, `adminApi.ts`, `AuthContext.tsx`, `ProtectedRoute.tsx`, `LoginPage.tsx`, `RegisterPage.tsx`.
- **Student Portal:** `StudentDashboardPage.tsx`, `StudentProfilePage.tsx`, `StudentEnquiriesPage.tsx`, `SavedCollegesPage.tsx`, `AccountSettingsPage.tsx`.
- **College Admin / Staff Portal:** `AdminDashboardPage.tsx`, `AdminEnquiriesPage.tsx`, `AdminStaffPage.tsx`.
- **Shell & Routing:** Updated `App.tsx`, `router.tsx`, `navigation.ts`, `AppSidebar.tsx`, `AppHeader.tsx` (live notification bell when authenticated, preserving guest placeholders when unauthenticated).
- **Preserved Constraint:** `SECURE_TRACKING_BACKEND_READY = false` in `frontend/src/services/api/enquiriesApi.ts` remains untouched.

---

## 5. Deferred Work

- **`C-08` (Student AI Conversation History):** Deferred because the RAG/AI Chat `conversations` and `messages` tables (`V6` in `IMPLEMENTATION_ROADMAP.md`) have not yet been implemented in the repository.
- **Transactional Email Trigger (`J-02`/`J-03` email delivery):** `spring-boot-starter-mail` is not configured in `pom.xml`; `J-03` currently delivers durable in-app notifications.
