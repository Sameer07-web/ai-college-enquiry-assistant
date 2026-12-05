# Frontend — AI College Enquiry Assistant

React + TypeScript + Vite web application for the **AI College Enquiry Assistant** (Milestone F2: Application Shell & Design System).

## Project Overview

This frontend serves a multi-college, Retrieval-Augmented Generation (RAG) enquiry platform where students ask questions grounded in approved institutional documents and administrators manage college documents. Milestone F1 established the core client architecture, strict TypeScript tooling, centralized HTTP layer, and isolated test harness; Milestone F2 adds the centralized design system and responsive enterprise SaaS application shell.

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

## Current Implemented Features (Milestones F1–F2)

- **Design System (`src/styles/index.css`, `src/components/`):** Semantic CSS custom property tokens and reusable accessible UI/feedback components (`Button`, `Input`, `Textarea`, `Card`, `Badge`, `Avatar`, `Separator`, `LoadingIndicator`, `EmptyState`, `ErrorState`, `PageHeader`).
- **Application Shell (`src/layouts/`):** Responsive SaaS shell (`RootLayout`, `AppSidebar`, `AppHeader`) with desktop sidebar, mobile navigation drawer (`Escape` + focus return), breadcrumb context, skip link, and non-auth header placeholders.
- **Routing & Pages (`src/app/`):** Error boundary (`ErrorBoundary` with generic error fallback and page reload), `/` product overview page, `/health` backend connectivity page (`UP`/`DOWN`/error/retry states), and `*` 404 fallback route.
- **Centralized HTTP Client (`src/services/api/httpClient.ts`):** Single Axios instance configured via `VITE_API_BASE_URL`, 15s timeout, `ApiResponse<T>` unwrapping, and normalized error handling (`ApiClientError` preserving `ValidationErrorDetail[]`).
- **Typed Backend Integrations:**
  - `GET /api/v1/health` (`getBackendHealth`) returning raw `HealthResponse`.
  - `POST /api/v1/enquiries` (`submitEnquiry`) and `GET /api/v1/enquiries/{id}` (`getEnquiryById` with explicit `X-College-Id` parameter).
- **Enquiry Validation & Query Hooks:** Zod schemas (`enquiryRequestSchema`) and TanStack Query hooks (`useEnquiryQuery`, `useSubmitEnquiryMutation`).
- **Automated Test Suite:** 26 Vitest + React Testing Library + MSW tests across 4 test files covering design system components, application shell & accessible modal drawer, routing, health states (`UP`, `DOWN`, and network/HTTP errors), error boundary recovery, error normalization, payload serialization, and explicit `X-College-Id` handling. _(MSW tests validate client behavior against mocked responses, not live Spring Boot/MySQL persistence.)_

## Deliberately Deferred to Later Milestones

- **Authentication & Authorization (F3):** Login, registration, password reset, session/token handling, and role-based route protection (pending backend Spring Security).
- **Student Dashboard & Authorized College Switching (F4):** College switcher backed by server-verified membership APIs.
- **AI Chat & Citations (F5–F6):** Conversational RAG interface, conversation history, citation drawers with document names/page numbers, insufficient-evidence fallbacks, and answer feedback.
- **Admin Dashboard & Document Management (F7–F8):** PDF upload, processing status polling, college/user management, and usage analytics.
