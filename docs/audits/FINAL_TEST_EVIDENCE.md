# Final Test Evidence — AI College Enquiry Assistant

**Evidence Timestamp:** 2026-12-05

---

## 1. Automated Suite Results

1. **Frontend Quality Gate (`frontend/`):**
   - `npm run format:check`: **PASSED**
   - `npm run typecheck`: **PASSED**
   - `npm run lint`: **PASSED** (`0` errors, `0` warnings)
   - `npm run test:run`: **78/78 PASSED** (`15/15` files, `31.02s`)
   - `npm run build`: **PASSED** (`751ms` Vite production bundle)
2. **Backend Automated H2 Suite (`backend/`):**
   - `.\mvnw.cmd test`: **120/120 PASSED** (`0` failures, `0` errors, `0` skipped)
3. **Backend Automated MySQL 8.4 Suite (`backend/`):**
   - `SPRING_PROFILES_ACTIVE=mysqltest`, `MYSQL_TEST_ALLOW_DESTRUCTIVE=true`, `college_enquiry_test`: **120/120 PASSED** (`0` failures, `0` errors, `0` skipped, `08:15 min`)

---

## 2. Live Browser E2E & Database Verification Evidence

- **MySQL 8.4 & Qdrant Health:** `mysqld is alive`, `all shards are ready`, Flyway `V1`–`V9` `success = 1`.
- **Live Acceptance E2E (`run_acceptance_e2e.mjs`):**
  - `consoleErrors: []`, `pageErrors: []`, `unexpectedHttpErrors: []`
  - **Public Routes (`13` checked):** `/`, `/about`, `/colleges`, `/colleges/mit-coe`, `/colleges/compare?colleges=mit-coe,stanford-eng`, `/login`, `/register`, `/forgot-password`, `/help`, `/contact`, `/privacy`, `/terms`, `/unknown-acceptance-404` -> all `hasSidebar: false`, `hasFooter: true`, `brokenImages: 0`, `overflow: false`.
  - **Live Negative Security Checks:**
    - Unauthenticated `/api/v1/student/dashboard` -> `401`
    - Student -> `/api/v1/admin/colleges/mit-coe/enquiries` -> `403`; `/api/v1/platform/dashboard` -> `403`
    - College A Admin (`mit-coe`) -> `/api/v1/admin/colleges/stanford-eng/enquiries` -> `403`; `/api/v1/colleges/stanford-eng/documents` -> `403`; `/api/v1/colleges/stanford-eng/chat/query` -> `403`; `/api/v1/platform/dashboard` -> `403`
  - **Responsive Viewport Metrics:**
    - `home_desktop` (`1440×900`): `sw=1425, iw=1440` (`0` overflow)
    - `home_tablet` (`768×1024`): `sw=753, iw=768` (`0` overflow)
    - `home_mobile` (`390×844`): `sw=390, iw=390` (`0` overflow)

---

## 3. Captured & Visually Inspected Browser Screenshots

- **Acceptance Run (`1440×900`):** `acc_student_dashboard_1440x900.png`, `acc_admin_dashboard_1440x900.png`, `acc_admin_enquiries_1440x900.png`, `acc_ai_chat_1440x900.png`, `acc_platform_1440x900.png`
- **Public Website (`1440×900`, `768×1024`, `390×844`):** `public_home_desktop_1440x900.png`, `public_home_tablet_768x1024.png`, `public_home_mobile_390x844.png`, `public_about_desktop_1440x900.png`, `public_colleges_desktop_1440x900.png`, `public_colleges_tablet_768x1024.png`, `public_colleges_mobile_390x844.png`, `public_college_detail_desktop_1440x900.png`, `public_college_compare_desktop_1440x900.png`, `public_login_desktop_1440x900.png`, `public_register_desktop_1440x900.png`
- **Admin Enquiry Management (`1440×900`, `768×1024`, `390×844`):** `admin_enquiries_desktop_1440x900.png`, `admin_enquiries_triage_desktop_1440x900.png`, `admin_enquiries_tablet_768x1024.png`, `admin_enquiries_mobile_390x844.png`
