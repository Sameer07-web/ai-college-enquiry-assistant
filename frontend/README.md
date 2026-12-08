# Frontend — AI College Enquiry Assistant

React + TypeScript + Vite web application for the multi-tenant **AI College Enquiry Assistant**.

## Project Overview

The frontend provides public college discovery and enquiry workflows, authenticated student experiences, college administration, and Platform Super Admin governance. It consumes the Spring Boot API through typed service modules, uses cookie-backed sessions and CSRF protection, and renders RAG answers with citations where available.

## Technology Stack

- **UI & Build:** React 19, TypeScript (strict mode), Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Routing & Server State:** React Router 8, TanStack Query v5
- **HTTP & Validation:** Axios, React Hook Form, Zod v4, Lucide React
- **Testing & Quality:** Vitest 5, React Testing Library, MSW 3, ESLint 10, Prettier 3

## Prerequisites

- **Node.js:** `24.15.0` (Node 24 LTS line, declared in [`.nvmrc`](.nvmrc) and `engines.node` in [`package.json`](package.json))
- **npm:** `11.x` (bundled with Node 24)
- **Backend (optional for live proxy testing):** Spring Boot API running on `http://localhost:8080`

## Installation

From the `frontend/` directory:

```bash
npm ci
```

## Environment Configuration

Copy `.env.example` to `.env.local` if you need to override defaults:

```bash
cp .env.example .env.local
```

| Variable            | Default   | Description                                                  |
| ------------------- | --------- | ------------------------------------------------------------ |
| `VITE_API_BASE_URL` | `/api/v1` | Base path for backend API requests (proxied in dev via Vite) |

> **Security:** Never place API keys, database passwords, tokens, or backend secrets in `VITE_*` variables. Do not commit `.env` or `.env.local` files.

## Available Commands

Run all commands from `frontend/`:

- **Development server** (starts Vite on `http://localhost:5173` and proxies `/api` to `http://localhost:8080`):
  ```bash
  npm run dev
  ```
- **Production build** (runs `tsc --noEmit` followed by `vite build`):
  ```bash
  npm run build
  ```
- **Preview production build:**
  ```bash
  npm run preview
  ```
- **Type check:**
  ```bash
  npm run typecheck
  ```
- **Lint:**
  ```bash
  npm run lint
  ```
- **Format / Format check:**
  ```bash
  npm run format
  npm run format:check
  ```
- **Tests** (watch mode and single run using Vitest + MSW mocks):
  ```bash
  npm run test
  npm run test:run
  ```

## Implemented frontend coverage

- **Public experience:** Landing/about/help/contact/legal/health pages, active college directory, college detail and comparison, public enquiry submission, and private-token enquiry tracking.
- **Authentication and account security:** Registration, login, email verification, password recovery/change, MFA enrollment/verification, active-session listing and revocation.
- **Student portal:** Dashboard, profile, enquiries, saved colleges, document upload/download/delete, data export, notification center/preferences, AI chat, answer feedback and conversation history.
- **College administration:** Enquiry queues, search/filter/detail, assignment, status updates and public/internal responses; document upload/reprocess/download/delete; staff membership management; analytics/export; audit and support views; subscription/permissions views; chat logs; AI persona and retrieval settings.
- **Platform administration:** Dashboard/analytics, college onboarding and lifecycle, subscription plans, user status, college-admin assignment, support tickets, audit logs and RAG evaluation.
- **Shared UX:** Responsive shell and mobile navigation, role-aware client routes, breadcrumbs, skip navigation, reusable controls, loading/empty/error states and notification menu.
- **API architecture:** Central Axios client with cookie credentials, CSRF header configuration, 15-second timeout, typed `ApiResponse<T>` handling and normalized errors. Mutations initialize CSRF where required.
- **Validation:** TypeScript strict-mode checks, ESLint, Vitest/Testing Library/MSW and Vite production build. Mock-backed tests do not establish live API, database or browser E2E behavior.

For the route/API inventory, verified gaps and prioritized follow-up, see [the frontend audit](../docs/frontend/FRONTEND_AUDIT.md) and [completion roadmap](../docs/frontend/FRONTEND_COMPLETION_ROADMAP.md). Product-wide visual and accessibility conventions are in [UI_UX_DESIGN_STANDARD.md](../docs/frontend/UI_UX_DESIGN_STANDARD.md).
