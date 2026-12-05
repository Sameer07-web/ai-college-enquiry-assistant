# Frontend F3 Readiness Audit
## AI College Enquiry Assistant

**Audit Date:** 2026-12-01  
**Audit Scope:** `frontend/` (F1 Foundation & F2 Application Shell / Design System)  
**Audit Mode:** Strictly Read-Only (no source files modified, no dependencies installed, no commits)  
**Baseline Verification:** `tsc --noEmit` (pass), `eslint .` (pass), `prettier --check .` (pass), `vitest run` (4 test files, 26/26 tests passing)

---

## 1. Executive Summary

The `frontend/` application is in a **healthy, well-structured state** following Milestones F1 and F2. Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint (`strictTypeChecked`), Prettier, and an isolated Vitest + React Testing Library + MSW v3 test harness are all operational and passing.

Typed API clients (`healthApi.ts`, `enquiriesApi.ts`), Zod validation schemas (`enquiry.schema.ts`), and TanStack Query hooks (`enquiryQueries.ts`) already exist for `GET /api/v1/health`, `POST /api/v1/enquiries`, and `GET /api/v1/enquiries/{id}`. However, **no enquiry UI, routes, or form components exist yet**, and several minor architectural gaps (missing `Select` UI primitive, exact-match breadcrumb resolution, unmapped surface CSS tokens) should be addressed as part of F3.

Because backend authentication, authorization, and college directory APIs are **not yet completed**, F3 should prioritize **public enquiry submission and enquiry tracking** against the existing verified APIs (`POST /api/v1/enquiries`, `GET /api/v1/enquiries/{id}`), deferring authentication UI and AI RAG chat until their respective backend contracts are locked.

---

## 2. Inspected Architecture & File Inventory

### 2.1 Tech Stack & Tooling (`frontend/package.json`)
- **Runtime:** React `19.3.1`, React DOM `19.3.1`, React Router `8.5.3`, TanStack Query `5.108.4`, Axios `1.21.1`, React Hook Form `7.92.0`, `@hookform/resolvers` `7.0.10`, Zod `4.6.7`, Lucide React `1.85.0`.
- **Build & Styling:** Vite `6.3.0` (`@vitejs/plugin-react`), Tailwind CSS `4.3.5` (`@tailwindcss/vite`), TypeScript `~5.9.3`.
- **Quality & Testing:** Vitest `5.1.2`, React Testing Library `16.3.3`, `@testing-library/user-event` `14.6.13`, `@testing-library/jest-dom` `8.0.0`, MSW `3.0.8`, ESLint `10.16.0`, Prettier `3.10.1`.
- **Dev Proxy (`vite.config.ts`):** Proxies `/api` to `http://localhost:8080` (`changeOrigin: true`) on port `5173`.
- **Environment (`frontend/.env.example`):** `VITE_API_BASE_URL=/api/v1`.

### 2.2 Folder Structure (`frontend/src/`)
| Directory / File | Responsibility | Status |
|---|---|---|
| `src/main.tsx` | Mounts React `StrictMode` root and imports `styles/index.css` | Complete |
| `src/app/App.tsx` | Wraps app in `ErrorBoundary`, `QueryClientProvider`, `RouterProvider` | Complete |
| `src/app/queryClient.ts` | `createAppQueryClient()` with 30s `staleTime`, 5m `gcTime`, smart 1x retry (skips `<500` `ApiClientError`) | Complete |
| `src/app/router.tsx` | `createBrowserRouter` with `/` (`HomePage`), `/health` (`HealthPage`), `*` (`NotFoundPage`) | Needs F3 routes |
| `src/app/pages/` | `HomePage.tsx`, `HealthPage.tsx`, `NotFoundPage.tsx` | Complete for F2 |
| `src/layouts/` | `RootLayout.tsx`, `AppHeader.tsx`, `AppSidebar.tsx`, `navigation.ts` | Needs F3 nav & breadcrumb updates |
| `src/components/ui/` | `Avatar`, `Badge`, `Button`, `buttonVariants`, `Card`, `Input`, `Separator`, `Textarea` | Missing `Select` & alert/banner primitive |
| `src/components/feedback/` | `EmptyState`, `ErrorBoundary`, `ErrorState`, `LoadingIndicator` | Complete |
| `src/components/shared/` | `PageHeader` | Complete |
| `src/services/api/` | `httpClient.ts`, `apiTypes.ts`, `apiErrors.ts`, `healthApi.ts`, `enquiriesApi.ts` | Complete for Phase 2 APIs |
| `src/features/enquiries/` | `types/enquiry.types.ts`, `schemas/enquiry.schema.ts`, `services/enquiryQueries.ts` | Foundation only; no UI/pages |
| `src/styles/index.css` | Tailwind v4 `@theme inline` + `:root` CSS custom properties | Minor token mapping gap |
| `src/utils/cn.ts` | Lightweight className joiner (`ClassValue[]`) | Complete |
| `src/test/` | `setup.ts`, `msw/server.ts`, `msw/handlers.ts`, `api.test.ts`, `app.test.tsx`, `designSystem.test.tsx`, `shell.test.tsx` | 26/26 passing |

---

## 3. Existing Functionality Verification (F1 & F2)

### 3.1 Working Functionality
- **HTTP Client & Error Normalization (`httpClient.ts`, `apiErrors.ts`):**
  - Single Axios instance (`15_000ms` timeout, JSON headers, `VITE_API_BASE_URL` normalization).
  - Response interceptor normalizes Axios timeouts (`TIMEOUT`), network failures (`NETWORK_ERROR`), backend `ApiResponse` validation arrays (`VALIDATION_ERROR` with `ValidationErrorDetail[]`), and HTTP errors (`HTTP_ERROR`) into `ApiClientError`.
  - `unwrapApiResponse<T>` safely unwraps `ApiResponse<T>` envelopes.
- **Health Diagnostics (`HealthPage.tsx`, `healthApi.ts`):**
  - Fetches `GET /api/v1/health` (raw `HealthResponse` without `ApiResponse` wrapper).
  - Handles loading skeleton, `UP` (emerald badge), `DOWN` (destructive badge + `role="alert"`), and error/retry states.
- **Application Shell & Accessibility (`RootLayout.tsx`, `AppHeader.tsx`, `AppSidebar.tsx`):**
  - Skip-to-main-content link (`#main-content`, `tabIndex={-1}`).
  - Mobile drawer (`lg:hidden`) with `role="dialog"`, `aria-modal="true"`, `inert` on background wrapper, body scroll lock, focus trap (`Tab`/`Shift+Tab`, `focusin` containment), `Escape` dismissal, desktop breakpoint auto-close (`matchMedia`), and context-aware focus restoration.
  - Non-auth header placeholders (`Notifications`, `Guest Preview`) clearly labeled as placeholders.
- **Design System Components (`components/ui/`, `components/feedback/`):**
  - Accessible `Input` and `Textarea` with `useId()`, `required` indicator, `aria-invalid`, and single `aria-describedby` (error takes precedence over hint, preventing dangling IDs).
  - `Button` with `isLoading` (`aria-busy`, `Loader2` spinner, auto-disabled).

### 3.2 Issues, Gaps & Architectural Inconsistencies Identified

1. **Unused Enquiry Foundation (`features/enquiries/`):**
   - `enquiryRequestSchema`, `useSubmitEnquiryMutation`, and `useEnquiryQuery` are implemented and typed, but **not wired to any page, form, or route**.
   - `enquiryQueries.ts` has **0 unit/hook tests** (only `enquiriesApi.ts` and `enquiryRequestSchema` are tested in `api.test.ts`).

2. **Missing `Select` UI Primitive (`components/ui/`):**
   - `EnquiryRequest.category` is a constrained enum (`ADMISSIONS | COURSES | FEES | SCHOLARSHIPS | HOSTEL | GENERAL`), but `src/components/ui/` has only `Input` and `Textarea`—no accessible `Select` component matching `Input`'s `label`/`hint`/`error`/`aria-describedby` contract.

3. **Exact-Match Breadcrumb Resolution (`layouts/navigation.ts`):**
   - `resolveRouteContext(pathname)` only checks `pathname === '/'` and `pathname === '/health'`. Any new static or parameterized route (e.g., `/enquiries/new`, `/enquiries/track`, `/enquiries/:id`) will fall through to `{ section: 'Platform', pageTitle: 'Page Not Found' }` unless refactored to support route patterns/prefixes.

4. **College ID Case-Sensitivity UX Mismatch (`enquiry.schema.ts` vs. `enquiriesApi.ts`):**
   - `collegeIdSchema` trims whitespace and validates `/^[a-z0-9-]+$/`, rejecting uppercase characters (matching `EnquiryRequest.java` `@Pattern`).
   - Meanwhile, `getEnquiryById()` and `enquiryKeys.detail()` automatically call `.trim().toLowerCase()`.
   - On submission, typing `MIT-COE` fails client validation unless normalized or clearly hinted/guided in the UI.

5. **Unmapped Surface/Border CSS Tokens (`styles/index.css`):**
   - `:root` defines `--color-success-surface`, `--color-warning-surface`, `--color-destructive-surface`, `--color-info-surface` (and `-border` tokens), but they are **omitted from `@theme inline`**. Consequently, `Badge.tsx`, `ErrorState.tsx`, `HealthPage.tsx`, and `AppSidebar.tsx` use hardcoded Tailwind palette classes (`bg-emerald-50`, `bg-red-50/70`, `bg-blue-50`) instead of semantic tokens.

6. **Ad-hoc Dark Button Overrides (`NotFoundPage.tsx`, `ErrorBoundary.tsx`):**
   - Both files pass `className="bg-slate-900 text-white hover:bg-slate-800"` to `Button`/`buttonVariants({ variant: 'secondary' })` rather than using a standard variant.

7. **Hardcoded Milestone Label in Sidebar (`AppSidebar.tsx`):**
   - Footer displays `<Badge variant="primary" size="sm">F2</Badge>` and `Foundation preview · No auth active`. Should be updated or generalized as F3 features land.

8. **Unchecked Mutation Cache Seeding (`enquiryQueries.ts`):**
   - `useSubmitEnquiryMutation` does not seed `queryClient.setQueryData(enquiryKeys.detail(data.enquiryId, data.collegeId), data)` on success, which would enable instant transition from submission confirmation to enquiry tracking without a redundant network round-trip.

---

## 4. Backend API Readiness Assessment

Based on direct inspection of `EnquiryController.java`, `EnquiryRequest.java`, `EnquiryResponse.java`, and `docs/audits/F3_BACKEND_READINESS_AUDIT.md`:

| Endpoint | Status | Request / Headers | Response | Auth / Tenancy |
|---|---|---|---|---|
| `GET /api/v1/health` | **Ready** | None | `200` raw `HealthResponse` (`status`, `service`, `version`) | Public |
| `POST /api/v1/enquiries` | **Ready** | JSON `EnquiryRequest` (`collegeId`, `studentName`, `studentEmail`, `category`, `question`) | `201` `ApiResponse<EnquiryResponse>`; `400` `ValidationErrorDetail[]`; `409` conflict | None (client-supplied `collegeId` slug) |
| `GET /api/v1/enquiries/{id}` | **Ready** | Path `id` (UUID); Header `X-College-Id` | `200` `ApiResponse<EnquiryResponse>`; `400` invalid tenant; `404` not found / wrong college | None (client-supplied `X-College-Id` filter) |
| `GET /api/v1/colleges` | **Not Available** | — | — | No college directory API exists yet |
| `GET /api/v1/enquiries` (list) | **Not Available** | — | — | `EnquiryService.getEnquiriesByCollege` has no controller endpoint |
| Auth / Session / RBAC | **Not Available** | — | — | No Spring Security, login, registration, or CSRF/CORS config |
| AI RAG / Chat / Citations | **Not Available** | — | — | No Qdrant, Spring AI, or document ingestion endpoints |

### Frontend Development Independence
- **Can be built immediately against real backend + MSW:**
  1. **Public Enquiry Submission** (`POST /api/v1/enquiries`) with full Zod + React Hook Form validation, server `ValidationErrorDetail[]` field mapping, and rich success/error states.
  2. **Enquiry Tracking / Lookup** (`GET /api/v1/enquiries/{id}` + `X-College-Id`) with URL search-param support (`?enquiryId=...&collegeId=...`), direct link sharing, and clear 400/404/network error handling.
  3. **Student-Facing Enquiry Hub** combining submission + tracking + recent session-local enquiry references (in-memory / React Query cache only—no `localStorage` auth or fake security).
- **Must remain deferred (blocked on backend contracts):**
  - Authentication UI (login, registration, protected routes, user profile) — backend Spring Security & session/CORS contracts are not finalized.
  - College switcher backed by verified memberships — no `GET /api/v1/colleges` or `/me/memberships` API exists.
  - AI Chat & Document Citations — no RAG endpoints exist.

---

## 5. Testing & Quality Baseline

- **Test Runner:** Vitest `5.1.2` with `jsdom` and MSW `3.0.8` (`onUnhandledFrame: 'error'`).
- **Observed Test Run (`npm run test:run`):**
  - `src/test/designSystem.test.tsx`: 5/5 passed
  - `src/test/api.test.ts`: 6/6 passed
  - `src/test/app.test.tsx`: 8/8 passed
  - `src/test/shell.test.tsx`: 7/7 passed
  - **Total:** 4 test files, **26/26 tests passed** (`tsc --noEmit`, `eslint .`, `prettier --check .` all exited with code `0`).

---

## 6. Risks & Unresolved Questions

1. **College Identifier UX without a Directory Endpoint:** Since `GET /api/v1/colleges` does not exist yet, users must enter a `collegeId` slug (e.g., `mit-coe`). Should F3 provide a free-text `Input` with format hints and examples, or an optional static list of sample college suggestions in UI copy while keeping the input open?
2. **CORS Configuration for Separate Origins:** In local dev, Vite proxies `/api` to `localhost:8080`, avoiding CORS. If deployed separately before F3 backend security lands, backend CORS must be configured.
3. **Public vs. Authenticated Enquiry Transition:** When backend Phase 3 auth lands later, `POST /api/v1/enquiries` may remain public or require auth/membership. Keeping enquiry forms decoupled from auth assumptions (no fake login gates or `localStorage` tokens) ensures clean forward compatibility.
