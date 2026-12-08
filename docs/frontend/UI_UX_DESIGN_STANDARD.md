# Permanent Product-Wide UI/UX Design Standard
## AI College Enquiry Assistant

**Document Status:** Active Permanent Standard
**Effective Date:** 2026-12-05
**Scope:** Platform-wide across all public, student, AI assistant, College Admin, Platform Super Admin, and authentication screens

---

## 1. Product Design Objective

Deliver a distinctive, trustworthy, industry-leading education technology SaaS interface that feels intentionally crafted by an experienced product design team.

- Preserve the platform's recognizable brand identity (`#6d28d9` royal violet accent, clean paper-lavender neutrality, and crisp academic clarity) across public and authenticated experiences.
- Avoid interpreting craft or "Unslop" purely as stripped-down minimalism: **use purposeful color, depth, editorial typography, imagery, data visualizations, and micro-interactions wherever they genuinely improve hierarchy, usability, and visual distinction.**
- Never sacrifice usability, accessibility, security, or functional correctness for aesthetics—or visual craft for bare utilitarian layouts.

---

## 2. Core Design Quality Principles

Every screen, flow, and component decision must balance:

1. Visual originality, clear product identity, and strong editorial/functional hierarchy.
2. Ease of task completion across prospective students, institutional admissions teams, and SaaS administrators.
3. Consistent brand tokens, semantic status colors, typography pairing, and `4px`-grid spacing rhythm.
4. Accessible color contrast, keyboard navigation, and responsive multi-viewport ergonomics.
5. Subtle, purposeful motion with strict reduced-motion support.
6. Performance, clean modular React/TypeScript reuse, strict tenant isolation, and unaltered backend/API integrity.

---

## 3. Product-Wide Coverage

This standard governs all eight product surfaces, tailoring density and visual expression to each role while sharing unified design system foundations:

1. **Public Website & Landing Page** (`/`, `/about`, `/contact`, `/help`, `/privacy`, `/terms`, `/health`)
2. **College Directory, Details & Side-by-Side Comparison** (`/colleges`, `/colleges/:collegeSlug`, `/colleges/compare`)
3. **Student Portal** (`/student/dashboard`, `/student/enquiries`, `/student/saved-colleges`, `/student/chat-history`, `/student/documents`, `/student/profile`, `/student/settings`)
4. **AI Chat Assistant & Floating Robot** (`/chat`, `/admin/chat`, `FloatingAIAssistant`, `RobotMascotAvatar`)
5. **College Admin Portal** (`/admin/dashboard`, `/admin/enquiries`, `/admin/responses`, `/admin/documents`, `/admin/staff`, `/admin/analytics`, `/admin/settings`)
6. **Platform Super Admin Portal** (`/platform`, `/platform/rag-evaluation`)
7. **Authentication & Account Recovery** (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`)
8. **Shared Components & Design System** (`frontend/src/components/`, `frontend/src/layouts/`, `frontend/src/styles/index.css`)

---

## 4. Design System Foundations

All UI changes must reuse and extend the shared system rather than creating duplicate one-off primitives:

- **Color Palette & Hierarchy:**
  - Primary Brand Accent: `#6d28d9` (`hover: #5b21b6`, strong `#4c1d95`). Use purposefully for primary actions, active selections, focus rings, and signature provenance markers.
  - Paper & Neutral Surfaces: `#faf9fc` / `#f7f6fc` page canvas, `#ffffff` raised cards with crisp low-contrast neutral hairlines (`rgba(24, 21, 38, 0.08)` or `--color-border`).
  - Three Clear Ink Roles: Primary ink (`#181526`), secondary copy ink (`#4c4863`), and muted meta ink (`#6d6884` / `#5b5775`), meeting contrast thresholds on every surface.
  - Semantic Status: Restrained emerald success (`#047857`), amber warning (`#b45309`), red destructive (`#b91c1c`), and blue informational (`#1d4ed8`) reserved strictly for meaning.
- **Typography:**
  - `Instrument Serif` (`400`) — Reserved strictly for the public landing page hero display headline (`h1`).
  - `Inter` (`400`, `500`, `600`) — Standard UI family for navigation, body prose, buttons, forms, tables, and dashboard headings (prefer weights `400`–`600` with size/color hierarchy rather than heavy `700+` bolding everywhere).
  - `JetBrains Mono` (`400`, `500`) — Reserved for PDF citations (`prospectus-fees.pdf · p. 1`), document provenance badges, metadata codes, and tabular numeric columns (`tabular-nums`).
  - *Note on Production CSP:* Because Google Fonts CDN (`https://fonts.googleapis.com`, `https://fonts.gstatic.com`) is referenced in `index.html`, production deployments enforcing strict `default-src 'self'` CSP at the edge proxy must either allowlist those two font origins or self-host the `.woff2` assets cleanly.
- **Spacing, Radii & Depth:**
  - Strict `4px` spacing grid across paddings, margins, and gaps; consistent heights/paddings across sibling controls and cards.
  - Nested border-radius rule (`innerRadius = outerRadius - padding`, minimum `4px`): controls `8px–10px`, cards `12px–16px`, containers `16px–20px`.
  - Subtle elevation shadows (`0 1px 2px rgba(...)` / `0 8px 24px rgba(...)`) replacing colored neon glows unless specifically justified inside a visual moment.
- **Standard Interactive States & Component Hygiene:**
  - Single reusable implementations for `Button`, `Input`, `Textarea`, `Select`, `Card`, `Badge`, `LoadingIndicator`, `EmptyState`, `ErrorState`, error banners, confirmation dialogs, and mobile drawers.
  - Consistent iconography (`lucide-react`, stroke `1.5`, crisp alignment).

---

## 5. Visual Design Boundaries

### Encourage
- Thoughtful editorial or workspace compositions tailored to user intent (e.g., an asymmetric `5/7` hero showcasing real source-cited RAG structure, clean tabular/chart hierarchy in analytics portals).
- Purposeful depth, crisp visual proofs using real or explicitly labeled illustrative data, and meaningful micro-interactions (`transition-colors`, crisp press states).
- Cohesive brand warmth balanced with high-legibility negative space.

### Avoid
- Generic AI starter templates, cookie-cutter equal 3-card grids stacked identically with corner badges on every card.
- Hue-gradient saturation across structural chrome, glowing buttons/pills, gratuitous glassmorphism, and arbitrary color tints.
- Hype copy (`AI-Powered`, `Supercharge`, `Ask anything ... and more`), exclamation marks, developer jargon in student UI (`CSRF Protected`, `Tenant-Scoped`), and fabricated institutional metrics or citations.
- Looping decorative motion (`animate-pulse` / continuous bobbing) where UI does not represent active live telemetry, and catch-all `transition-all` declarations.

---

## 6. Accessibility & Industry Standards (WCAG 2.2 AA Target)

Every page and component must uphold:
- Semantic HTML landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), single logical `h1`, unbroken heading hierarchy, and associated `<label>` / `aria-describedby` / `aria-invalid` form wiring.
- Complete keyboard operability, trap-and-restore focus management in drawers/modals (`Escape` dismissal), visible `2px` focus rings (`--color-ring`), and skip-to-main navigation.
- Minimum `>= 4.5:1` contrast for normal text (`>= 3:1` for large text and UI boundaries), touch targets `>= 40px` on mobile controls, readable `>= 12px` metadata text, and `prefers-reduced-motion` compliance.

---

## 7. Multi-Viewport Responsive Standard

Every audited or redesigned screen **must** be verified visually and structurally at:

1. **Desktop:** `1440 × 900`
2. **Tablet:** `768 × 1024`
3. **Mobile:** `390 × 844`

Verification criteria across all three viewports:
- `document.documentElement.scrollWidth <= window.innerWidth` (zero horizontal overflow).
- Unclipped navigation & brand wordmarks (e.g., `College Enquiry` never truncating at `390px`), mobile drawer open/close/routing.
- Adapted column grids (`md:grid-cols-2 lg:grid-cols-3`, mobile card stacking for dense tables) — never blindly shrinking desktop columns into mobile.
- Clean typography scale, reachable form controls, non-overlapping fixed elements/drawers, and touch-safe action spacing.

---

## 8. Engineering, Security & Scope Discipline

- Preserve existing React/TypeScript architecture, TanStack Query caches, Zod validation, `ApiResponse<T>` error contracts, session/CSRF handling, RBAC, and tenant isolation.
- Do not introduce unnecessary npm dependencies or alter Flyway migrations (`V1`–`V10`), backend DTOs, or database data during frontend UI/UX work.
- Do not modify previously approved screens (such as the `/` landing page baseline) unless explicitly fixing a verified regression or approved change.

---

## 9. Mandatory 8-Step UI/UX Redesign Workflow

All future screen audits and redesigns follow this exact gated sequence, stopping between design proposal and implementation, and completing page-by-page without auto-advancing:

1. **STEP 1 — AUDIT:** Inspect existing components, routes, functionality, CSS tokens, and live rendered desktop/tablet/mobile behavior.
2. **STEP 2 — DESIGN PROPOSAL:** Document specific UI/UX defects, hierarchy gaps, and a tailored visual direction + implementation plan.
3. **STEP 3 — APPROVAL:** Present the proposal and **wait for explicit user approval** before editing application code.
4. **STEP 4 — IMPLEMENTATION:** Apply approved edits strictly scoped to target components without side effects on unrelated pages.
5. **STEP 5 — VISUAL VERIFICATION:** Capture and visually inspect live screenshots at `1440 × 900`, `768 × 1024`, and `390 × 844`.
6. **STEP 6 — FUNCTIONAL VERIFICATION:** Verify live routing, API integration, auth boundaries, forms, drawers/dialogs, and `0` console/page/HTTP regressions.
7. **STEP 7 — QUALITY CHECKS:** Run Prettier (`format:check`), TypeScript (`tsc --noEmit`), ESLint (`eslint .`), Vitest (`npx vitest run`), and production Vite build (`npm run build`).
8. **STEP 8 — FINAL REPORT:** Deliver changed files, before/after summary, screenshot evidence, test results, remaining items/risks, and wait for user approval before beginning the next page.

---

## 10. Approved Baseline Reference

- **Public Landing Page (`/`) Baseline (Approved Direction 2026-12-05):** Asymmetric `5/7` editorial hero (`HomePage.tsx`), `Instrument Serif` display hero heading paired with `Inter` UI typography and `JetBrains Mono` citations, clean `#faf9fc` paper background, flat `#6d28d9` header/footer brand mark (`PublicHeader.tsx`, `PublicFooter.tsx`), illustrative RAG citation specimen, and verified responsive parity across `1440×900`, `768×1024`, and `390×844`. Protect from unintended modifications in future passes.

---

## 11. Final Acceptance Principle

A page is **never** considered complete solely because it compiles and automated unit tests pass. Every screen must simultaneously prove:
- Visually crafted, distinctive SaaS polish aligned with the product identity
- Clear hierarchy, intuitive flows, and real or explicitly labeled illustrative data
- WCAG 2.2 AA accessibility and responsive fidelity (`1440×900`, `768×1024`, `390×844`)
- Full functional, API, security, and performance integrity
