# Frontend F3 Implementation Roadmap
## AI College Enquiry Assistant

**Roadmap Date:** 2026-12-01  
**Target Phase:** Frontend Milestone F3 (Public Enquiry Experience & Tracking)  
**Prerequisites:** F1 (Foundation) & F2 (Application Shell & Design System) — Approved & Verified

---

## 1. Strategic Sequencing & Prioritization

Based on the verified backend readiness (`GET /api/v1/health`, `POST /api/v1/enquiries`, `GET /api/v1/enquiries/{id}` available; auth and RAG APIs not yet built), F3 should be delivered as **three small, independently testable milestones** (`F3.1` → `F3.2` → `F3.3`), followed by **deferred placeholders** (`F3.4+`) gated on backend contracts:

1. **F3.1 — Design System Form Primitives & Navigation Readiness** *(Prep)*
   - Add the missing `Select` UI component, generalize `resolveRouteContext()` for nested/dynamic routes, and add unit tests for `enquiryQueries.ts`.
2. **F3.2 — Public Enquiry Submission & Confirmation Flow** *(Recommended First User-Facing Milestone)*
   - Build `/enquiries/new` using React Hook Form + `enquiryRequestSchema` + `useSubmitEnquiryMutation`, mapping backend `ValidationErrorDetail[]` to form fields and rendering a rich confirmation receipt with copyable `enquiryId` and one-click link to track status.
3. **F3.3 — Enquiry Tracking & Student Enquiry Hub**
   - Build `/enquiries/track` (supporting `?enquiryId=...&collegeId=...` query params and manual lookup) using `useEnquiryQuery`, plus a unified `/enquiries` landing/hub or `HomePage` quick-actions connecting submission and tracking.
4. **Deferred (Post-F3 / Backend-Gated):**
   - **F4 — Authentication & Role-Based Shell UI:** Deferred until backend Spring Security, session/CSRF, and `/auth/*` contracts are completed.
   - **F5 — AI RAG Chat & Citation Drawer:** Deferred until backend RAG/vector search endpoints are implemented.

---

## 2. Milestone Breakdown

### Milestone F3.1 — Form Primitives, Routing Prep & Query Hook Tests
- **Scope:**
  - Create accessible `Select` component in `src/components/ui/Select.tsx` matching `Input` and `Textarea` (`label`, `hint`, `error`, `required`, `aria-invalid`, single `aria-describedby`, `useId()`).
  - Refactor `resolveRouteContext(pathname)` in `src/layouts/navigation.ts` to support `/enquiries`, `/enquiries/new`, and `/enquiries/track` without falling back to `Page Not Found`.
  - Add `onSuccess` cache seeding in `useSubmitEnquiryMutation` (`queryClient.setQueryData(enquiryKeys.detail(...), data)`) or keep optional/clean.
  - Add unit tests for `useSubmitEnquiryMutation` and `useEnquiryQuery` (currently 0% tested).
- **Pages & Components:**
  - `src/components/ui/Select.tsx` (new)
  - `src/layouts/navigation.ts` (update)
  - `src/features/enquiries/services/enquiryQueries.ts` (optional cache seeding)
- **API Dependencies:** None (uses existing `enquiriesApi.ts` + MSW).
- **Mock API Requirements:** Existing MSW handlers in `src/test/msw/handlers.ts` suffice.
- **Acceptance Criteria:**
  - `Select` supports keyboard navigation, accessible labels, `aria-invalid`, and error/hint precedence identical to `Input`.
  - `resolveRouteContext` returns accurate section/title for `/enquiries/*` routes.
  - `tsc --noEmit`, `eslint .`, `prettier --check .`, and `vitest run` pass.
- **Unit & Integration Tests:**
  - `designSystem.test.tsx`: `Select` label, hint, error, `aria-describedby`, and selection change tests.
  - `api.test.ts` (or `enquiryQueries.test.tsx`): `useEnquiryQuery` disabled when params blank, enabled when provided; `useSubmitEnquiryMutation` success and `ApiClientError` propagation.
- **Dependencies:** None (builds directly on F1/F2).

---

### Milestone F3.2 — Public Enquiry Submission & Result States
- **Scope:**
  - Build the public enquiry submission page at `/enquiries/new` with React Hook Form + `zodResolver(enquiryRequestSchema)`.
  - Fields: `collegeId` (slug input with lowercase/hyphen guidance), `studentName`, `studentEmail`, `category` (`Select` with `ENQUIRY_CATEGORIES`), and `question` (`Textarea` with character count guidance up to 1000 chars).
  - Map backend `400 VALIDATION_ERROR` (`ApiClientError.validationErrors`) back onto matching React Hook Form fields via `setError`, and display non-field errors (`NETWORK_ERROR`, `TIMEOUT`, `409`, `5xx`) in an accessible `ErrorState` / alert banner.
  - Render an actionable **Submission Confirmation Card** upon `201 Created` showing `enquiryId`, `collegeId`, `status` (`RECEIVED`), `receivedAt`, a "Submit another enquiry" reset action, and a "Track this enquiry" link (`/enquiries/track?enquiryId=...&collegeId=...`).
  - Add "Submit Enquiry" to `primaryNavItems` in `navigation.ts` and as a primary CTA on `HomePage.tsx`.
- **Pages & Components:**
  - `src/app/pages/NewEnquiryPage.tsx` (new)
  - `src/features/enquiries/components/EnquiryForm.tsx` (new)
  - `src/features/enquiries/components/EnquirySuccessCard.tsx` (new)
  - `src/app/router.tsx`, `src/layouts/navigation.ts`, `src/app/pages/HomePage.tsx` (wire route & nav)
- **API Dependencies:**
  - `POST /api/v1/enquiries` (`submitEnquiry` + `useSubmitEnquiryMutation`)
- **Mock API Requirements:**
  - Extend `msw/handlers.ts` (or per-test `server.use`) to test:
    - `201 Created` returning `ApiResponse<EnquiryResponse>` echoing submitted fields.
    - `400 Bad Request` returning `ApiResponse<ValidationErrorDetail[]>` for field-level server errors.
    - `409 Conflict` / `500` / network failure error states.
- **Acceptance Criteria:**
  - Client-side Zod validation prevents invalid submissions and announces field errors accessibly.
  - Submit button shows loading state (`isLoading`, `aria-busy`) and prevents duplicate submissions while pending.
  - Server-side `ValidationErrorDetail[]` maps to the corresponding form inputs; general errors render `role="alert"`.
  - Successful submission displays the confirmation receipt with `enquiryId` and navigation to tracking.
  - Responsive across mobile (`375px`) and desktop (`1280px+`).
- **Unit & Integration Tests:**
  - `enquirySubmission.test.tsx`:
    - Renders form, validates empty/invalid fields client-side before network call.
    - Submits valid payload, verifies `POST /api/v1/enquiries` body, renders confirmation receipt.
    - Maps backend `400` `ValidationErrorDetail[]` to specific field errors.
    - Displays `ErrorState` / alert on `500` or network error without losing user input.
- **Dependencies:** `F3.1` (`Select` component, route context).

---

### Milestone F3.3 — Enquiry Tracking & Student Enquiry Experience
- **Scope:**
  - Build `/enquiries/track` page allowing students to look up an enquiry by `enquiryId` (UUID) and `collegeId` (sent via `X-College-Id`).
  - Support URL query parameters (`?enquiryId=...&collegeId=...`) so links from `EnquirySuccessCard` or bookmarks auto-populate and trigger lookup cleanly.
  - Validate lookup inputs (`collegeIdSchema` + non-empty/UUID format check on `enquiryId`) before issuing `GET /api/v1/enquiries/{id}`.
  - Display loading (`LoadingIndicator`), not-found (`404` `EmptyState` / `ErrorState` with clear wrong-ID-or-college guidance), invalid-tenant (`400`), and full **Enquiry Detail Card** (status `Badge`, category `Badge`, `receivedAt` formatted timestamp, student details, and submitted question).
  - Add "Track Enquiry" to `primaryNavItems` in `navigation.ts` and update `HomePage.tsx` quick actions.
- **Pages & Components:**
  - `src/app/pages/TrackEnquiryPage.tsx` (new)
  - `src/features/enquiries/components/EnquiryLookupForm.tsx` (new)
  - `src/features/enquiries/components/EnquiryDetailCard.tsx` (new)
  - `src/app/router.tsx`, `src/layouts/navigation.ts`, `src/app/pages/HomePage.tsx`
- **API Dependencies:**
  - `GET /api/v1/enquiries/{id}` with `X-College-Id` header (`getEnquiryById` + `useEnquiryQuery`)
- **Mock API Requirements:**
  - MSW handlers for `GET /api/v1/enquiries/:id`:
    - `200 OK` when `X-College-Id` matches.
    - `400 Bad Request` when `X-College-Id` is missing/invalid.
    - `404 Not Found` when `enquiryId` or `collegeId` does not match.
- **Acceptance Criteria:**
  - Lookup form validates `enquiryId` and `collegeId` before triggering query.
  - Visiting `/enquiries/track?enquiryId=<uuid>&collegeId=<slug>` automatically loads and renders the enquiry (or uses cached data if navigated directly from `F3.2`).
  - `404` and `400` responses show clear, non-technical error messages with retry/edit options.
  - Responsive layout and keyboard accessibility verified.
- **Unit & Integration Tests:**
  - `enquiryTracking.test.tsx`:
    - Manual lookup submits `GET /api/v1/enquiries/{id}` with normalized `X-College-Id` header and renders details.
    - Query-param deep link auto-fetches and displays enquiry.
    - Handles `404 Not Found` and `400 Invalid Tenant` gracefully.
    - End-to-end flow test: submit enquiry on `/enquiries/new` → click "Track this enquiry" → verify `/enquiries/track` renders the enquiry.
- **Dependencies:** `F3.1`, `F3.2` (for confirmation-to-tracking deep link).

---

### Deferred Milestones (Blocked on Backend Contracts — Do Not Start in F3)

| Milestone | Feature | Blocking Backend Dependency |
|---|---|---|
| **F4 (Auth UI)** | Login, registration, logout, protected routes, real `AppHeader` user profile | Spring Security, `/api/v1/auth/*`, session/CSRF or token contract, CORS |
| **F5 (College Context)** | College directory selector & authorized college switching | `GET /api/v1/colleges`, `/api/v1/me/memberships`, server-side tenant authorization |
| **F6 (AI RAG Chat)** | Conversational student Q&A, streaming/loading, citation drawer, feedback | RAG query endpoint, vector store (Qdrant), document citation schema |

---

## 3. Architectural Constraints & Guardrails

1. **Preserve F1 & F2:** Do not break or regress existing `RootLayout`, `HealthPage`, `ErrorBoundary`, or `httpClient` behavior.
2. **Strict TypeScript & Quality Gates:** All new code must pass `tsc --noEmit`, `eslint .` (`strictTypeChecked`, no `any`, no `console.log`), `prettier --check .`, and `vitest run`.
3. **No Fake Auth or Security Simulation:** Do not add mock login screens, JWT/session `localStorage` persistence, or client-side role checks presented as real security.
4. **No Hardcoded Production Responses:** All API calls must go through `services/api/` and `httpClient`; mocks belong strictly in `src/test/msw/`.
5. **Accessibility & Responsiveness:** Maintain `aria-invalid`, `aria-describedby`, `role="alert"`, `44px` minimum touch targets on mobile controls, and responsive grid/card layouts.

---

## 4. Recommended Testing Strategy

- **Unit Tests:** Test `Select` in `designSystem.test.tsx`, schema edge cases in `api.test.ts`, and TanStack Query hook behavior (`enquiryQueries`).
- **Component & Integration Tests (MSW):** Test full user flows (`userEvent`) for `EnquiryForm`, `NewEnquiryPage`, and `TrackEnquiryPage` including `201`, `400` field errors, `404`, `500`, and network failures.
- **Shell & Routing Tests:** Update `shell.test.tsx` and `app.test.tsx` to cover new sidebar/mobile-drawer navigation links and breadcrumb context on `/enquiries/new` and `/enquiries/track`.
- **Verification Command:** Run `npm run typecheck && npm run lint && npm run format:check && npm run test:run && npm run build` before marking each milestone complete.
