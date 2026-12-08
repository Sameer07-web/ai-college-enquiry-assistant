# Frontend Completion Roadmap

This roadmap is based on the implementation audit in [FRONTEND_AUDIT.md](./FRONTEND_AUDIT.md). Existing functionality is not scheduled for a rewrite. Backend contracts must be approved and implemented before dependent UI behavior is added.

## Priority 0 — close confirmed frontend integration defects

- [x] Enable the existing privacy-safe `POST /api/v1/enquiries/track` contract and keep the tracking token in the request body only.
- [x] Initialize CSRF before public enquiry submission and tracking mutations.
- [x] Remove stale tracking-page messaging that claimed the secure endpoint was pending and the GET endpoint was public.
- [x] Explain anonymous token delivery by email and authenticated enquiry ownership in the success state; never display or persist the secret token.
- [x] Correct frontend documentation to describe the portal surfaces that exist.
- [x] Correct the identified notification and RAG-evaluation MSW fixtures.
- [x] Keep the floating assistant greeting from overlaying the public homepage hero.
- [x] Run frontend validation: production build, lint, and serial Vitest (20 files; 111/111 passed).
- [x] Run focused floating-assistant regression tests (4/4 passed).
- [ ] Complete a browser E2E run. HTTP probes passed, but no Playwright recording completed.
- [x] Capture and inspect homepage screenshots at 1440 × 900, 768 × 1024, and 390 × 844; measured zero horizontal overflow at these viewports.
- [ ] Complete keyboard/screen-reader review, contrast measurement, and portal-state visual review.

## Priority 1 — backend contract decisions

1. Decide whether college admins need editable public college profile/branding fields. If yes, define authorization, validation, audit and tenant-ownership rules in a backend contract before creating a form. Current admin APIs provide AI persona settings, not public college-profile editing.
2. Confirm anonymous enquiry submission email delivery and token-delivery failure behavior in the deployed email configuration. The frontend receives only the enquiry reference; the backend currently delivers the private token by transactional email.
3. Decide whether authenticated students should see saved colleges and enquiry history when their email is unverified or account restrictions apply. The UI must follow the server's current policy rather than making local assumptions.
4. Confirm whether public AI chat is intended. Current chat endpoints are authenticated and the floating public widget offers sign-in/register guidance instead of issuing an unauthenticated chat request.

## Priority 2 — deterministic end-to-end acceptance

- Establish an isolated local test profile with disposable persistence and deterministic email capture. Do not use a production/staging database or create real admin identities.
- Add browser-driven flows for:
  - Public college directory → detail → comparison.
  - Anonymous enquiry submission → captured email token → token-based tracking.
  - Student login → profile update → saved college → enquiry/document workflows.
  - College Admin login → enquiry assignment/reply/status → document upload/reprocess.
  - Platform Admin login → college lifecycle/subscription and RAG evaluation.
  - Logout/session revocation and forbidden-role direct-route/API checks.
- Verify that tokens never enter query strings, browser storage, logs or rendered tracking output.
- Capture layouts at `1440 × 900`, `768 × 1024` and `390 × 844`; check horizontal overflow, keyboard navigation, focus return, status announcements and accessible names.
- Keep external AI keys and live email providers optional; use isolated deterministic fixtures for repeatable test runs.

## Priority 3 — release gates and operational ownership

- Run the frontend checks under the declared Node 24 runtime. Current environment checks ran under Node 26 and are not an equivalent certification.
- Require the complete backend suite and MySQL 8.4 security integration tests for a release involving the APIs this frontend consumes.
- Verify the actual deployment environment's API base URL, same-site session cookies, CSRF cookie/header behavior, CORS allowlist, and CSP/font policy.
- Publish a release checklist that distinguishes unit/MSW coverage, browser E2E, live integration, and manual accessibility results. Do not label mock-backed tests as end-to-end evidence.

## Completion status

The secure tracking integration, CSRF initialization, confirmation copy, fixtures, and documentation updates are implemented. The final complete-suite and browser acceptance gates remain open as recorded above; backend/API-dependent work must not be simulated in the frontend.
