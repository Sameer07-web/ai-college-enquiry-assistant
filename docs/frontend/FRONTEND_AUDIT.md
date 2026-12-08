# Frontend Implementation Audit

## Executive summary

The React application already contains public discovery and enquiry flows, authentication and account security, a student portal, college administration, Platform Super Admin governance, and RAG evaluation. These areas are backed by typed API clients and route-level UI guards. Server-side Spring Security and service authorization remain authoritative; a hidden route or a client-side role check is not a security boundary.

The audit found a material integration gap: the public tracking UI was disabled even though the backend implements token-verified `POST /api/v1/enquiries/track`. The UI also described an obsolete unauthenticated, PII-returning GET endpoint; the current security configuration requires authentication for that endpoint and the controller authorizes access. The tracking UI has now been enabled against the token endpoint, CSRF initialization is explicit for enquiry mutations, and copy describes the token delivery path without exposing the token.

This audit records the repository state and APIs inspected. It is not a security approval, live-service verification, or WCAG conformance certification.

## Application surfaces and route coverage

Routes are declared in `frontend/src/app/router.tsx`; page modules are lazy-loaded through `frontend/src/app/lazyPages.tsx`.

| Surface                 | Routes and current capability                                                                                                                                                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public site             | `/`, `/about`, `/help`, `/contact`, `/privacy`, `/terms`, `/health`; shared public header/footer and responsive layouts                                                                                                                                                                  |
| College discovery       | `/colleges`, `/colleges/compare`, `/colleges/:collegeSlug`; active directory, detail and comparison use public college APIs                                                                                                                                                              |
| Public enquiries        | `/enquiries/new` submits an enquiry; `/enquiries/track` uses the private-token POST contract and does not read tokens from URL parameters                                                                                                                                                |
| Authentication          | `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`; session-backed authentication and route guards                                                                                                                                                            |
| Student                 | `/student/dashboard`, `/student/enquiries`, `/student/saved-colleges`, `/student/documents`, `/student/profile`, `/student/settings`, `/student/chat-history`; dashboard, enquiry/profile data, saved colleges, document operations, account security and conversation history           |
| College administration  | `/admin/dashboard`, `/admin/enquiries`, `/admin/responses`, `/admin/documents`, `/admin/staff`, `/admin/chat`, `/admin/analytics`, `/admin/settings`; queue, response/status/assignment, knowledge-base management, membership management, analytics, support/audit data and AI settings |
| Platform administration | `/platform`, `/platform/rag-evaluation`; college lifecycle, subscriptions, user status, support, audit, analytics, admin assignment and RAG evaluation                                                                                                                                   |
| Shared application      | Error boundary, skip link, breadcrumbs, responsive navigation, notification menu, loading/empty/error states and shared form controls                                                                                                                                                    |

## Backend contract coverage inspected

The frontend API modules in `frontend/src/services/api/` call corresponding controllers under `backend/src/main/java/com/college/enquiry/controller/`. The inspected controller routes cover:

- Authentication, email verification/recovery, MFA and session management.
- Public active-college listing/detail/comparison and health.
- Public enquiry submission and token-verified tracking; authenticated enquiry detail.
- Student dashboard, profile, enquiries, saved colleges, documents and data export.
- Chat query/history/feedback and public college assistant profile. Chat query/history remain authenticated.
- College-scoped enquiries, memberships, staff invitation, documents, analytics, exports, audit logs, subscription/permissions, support tickets, chat logs and AI settings.
- Platform dashboard/analytics, colleges, plans/subscriptions, user status, support/audit and RAG evaluation.
- Notifications and notification preferences.

Mutating browser API calls use the shared Axios client with cookie credentials and CSRF header configuration. The enquiry client now explicitly initializes the CSRF cookie before public submission and token lookup, rather than relying on an earlier page request to have initialized it.

## Findings and disposition

| ID    | Finding                                                                                                                                                                                                                                                                           | Disposition                                                                                                                                            |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FE-01 | Secure public tracking was hard-disabled while `EnquiryController` and `EnquiryService` already implement token-verified POST lookup with rate limiting, non-enumerating failures and a PII-minimized response. The page copy incorrectly described GET-by-ID as unauthenticated. | Fixed in `enquiriesApi.ts`, `TrackEnquiryPage.tsx` and focused tests. The UI calls only the POST token contract and validates the response at runtime. |
| FE-02 | Public enquiry writes could depend on an unrelated earlier GET to initialize the CSRF cookie.                                                                                                                                                                                     | Fixed by explicitly initializing CSRF in `submitEnquiry` and `trackEnquiryWithToken`.                                                                  |
| FE-03 | The success screen did not explain how an anonymous submitter obtains the private token. Backend code sends it by transactional email for anonymous submissions; authenticated submissions are linked to the account.                                                             | Fixed in `EnquirySuccessCard.tsx`; token content is never rendered or stored by the frontend.                                                          |
| FE-04 | Frontend README described the project as only milestones F1–F2 and listed authentication, student and admin portals as deferred, contradicting current routes and code.                                                                                                           | README updated to reflect inspected implementation and link to this audit and roadmap.                                                                 |
| FE-05 | Baseline MSW test fixtures emitted a TanStack Query undefined-data warning for notification unread count, and a RAG test made an unhandled detail request after triggering a run.                                                                                                 | Corrected the affected fixtures/handler; verify in final test rerun.                                                                                   |
| FE-06 | The college-admin UI has AI assistant settings but no college profile/branding editor. The inspected `CollegeAdminController` exposes no corresponding profile read/update route.                                                                                                 | Backend/API contract dependency; do not simulate persistence or invent an endpoint in the frontend.                                                    |
| FE-07 | The project has no Playwright package, E2E script or checked-in Playwright configuration. Vitest/MSW and Testing Library cover components and route behavior, but do not prove a live browser-to-Spring API flow.                                                                 | Record as an acceptance gap. A safe browser/E2E setup needs a deterministic test backend/fixture strategy and explicitly provisioned test identities.  |
| FE-08 | Existing tests use mocked API responses; no live Spring Boot, MySQL, Qdrant or email-provider stack was started as part of this frontend audit.                                                                                                                                   | Live integration, delivery and persistence behavior remain unverified here.                                                                            |
| FE-09 | The floating assistant greeting occupied the bottom-right of the public homepage and visually obscured part of the hero citation card at the inspected desktop viewport.                                                                                                          | Fixed by keeping the launcher available while suppressing its greeting card on `/`; added a focused regression assertion.                              |

## Accessibility and responsive implementation notes

The shared shell includes semantic navigation/main landmarks, a skip link, breadcrumbs, visible focus behavior, an Escape-dismissable mobile navigation drawer and reusable labeled form controls. Components use status, alert and live-region semantics in relevant async flows. Existing UI tests exercise shell interactions and selected portal states.

This is source/test evidence, not proof that every page meets WCAG 2.2 AA. Full keyboard and screen-reader review, contrast measurement, and layout checks at desktop/tablet/mobile viewports remain release-verification work. No assumption is made that automated component tests establish visual or assistive-technology conformance.

## Validation baseline before this remediation

- `npm run test:run -- --reporter=dot`: 19 test files, 98 tests passed; stderr included the two fixture issues recorded above.
- `npm run build`: TypeScript check and Vite production build succeeded.
- `npm run lint`: succeeded.
- Environment reported Node `v26.12.1`, while `frontend/package.json` declares Node `^24.15.0`; successful local checks do not certify the declared runtime line.

## Post-change verification evidence

- `npm run test:run -- --reporter=dot --maxWorkers=1 --fileParallelism=false`: 20 test files, 111 passed, 0 failed, 0 skipped.
- `npm run build` (including `tsc --noEmit`) and `npm run lint` passed.
- `npm run format:check` still reports four files: the generated `.tsupgrader/runtime-validation/eval-plan.json` and `standalone-result.json`, plus `frontend/src/features/auth/authTokenUrl.ts` and `frontend/src/test/ragEvaluationDashboard.test.tsx`. These were not formatted as part of this design pass.
- Homepage screenshots were captured and visually inspected at 1440 × 900, 768 × 1024, and 390 × 844. Browser measurements reported no horizontal overflow at any of the three sizes. See `ui-ux-screenshots/`.
- The live browser reached Vite, but the backend API proxy returned 502 for session and active-college requests because no backend was running. The homepage displayed its unavailable-directory error state; no fabricated college results were substituted. No live portal/API or database behavior was verified.
- The project has no configured Playwright script/configuration. Screenshot capture is not browser E2E evidence; keyboard/screen-reader review, contrast measurement, and portal flows remain unverified.
- The current environment reports Node 26.12.1 while `frontend/package.json` declares Node `^24.15.0`; successful checks do not certify the declared runtime line.

## Scope and safety

The audit did not execute bootstrap, Flyway, database grant scripts, or database writes. It did not modify backend source or database records. Pre-existing worktree changes were treated as user-owned.
