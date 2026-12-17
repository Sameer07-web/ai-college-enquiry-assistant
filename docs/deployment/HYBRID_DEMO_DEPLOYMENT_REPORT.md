# Public Hybrid Demo Deployment Report

**Date:** 2026-12-17  
**Classification:** Public Hybrid Demo Deployment (Not 24/7 Production Hosting)  
**Budget:** ₹0/month (No credit card, no paid services)

---

## 1. Live Endpoints
- **Public Frontend:** `https://ai-college-enquiry-assistant.pages.dev` (`httpClient-Dh34rHVJ.js`, `HAS_TUNNEL=True`)
- **Public Backend Tunnel:** `https://comparing-cabinets-bookmarks-plenty.trycloudflare.com` (exposing local `:8080` only)
- **Private Data Tiers:** MySQL 8.4 (`college-enquiry-mysql`, `:3306`) and Qdrant `1.20.3` (`college-enquiry-qdrant`, `:6333`/`:6334`) remain local-only.

---

## 2. CSRF Root Cause & Fix
- **Root Cause:** `GET /api/v1/auth/csrf` returned the 96-char XOR-masked CSRF token, while `SpaCsrfTokenRequestHandler` in `SecurityConfig.java` only used `plain` (expecting the 36-char raw cookie) whenever `X-XSRF-TOKEN` was present.
- **Fix:**
  - `SecurityConfig.java`: `SpaCsrfTokenRequestHandler.resolveCsrfTokenValue` now decodes XOR-masked header tokens when present and falls back to `plain` for raw cookie headers; `XSRF-TOKEN` cookie uses `SameSite=None; Secure`.
  - `AuthController.java`: `GET /api/v1/auth/csrf` returns `data.token`.
  - `httpClient.ts`: Cross-origin request interceptor fetches `GET /auth/csrf` and attaches `X-XSRF-TOKEN`.

---

## 3. Verification Results (Live Tunnel, `Origin: https://ai-college-enquiry-assistant.pages.dev`)
| Check | Status | Evidence |
| :--- | :--- | :--- |
| **CSRF Token Retrieval** | **PASS** | `GET /api/v1/auth/csrf` -> `CSRF_TOKEN_PRESENT=True` |
| **Student Registration** | **PASS** | `POST /api/v1/auth/register` -> `HTTP 201` |
| **Duplicate Email Rejection** | **PASS** | `POST /api/v1/auth/register` (same email) -> `HTTP 409` |
| **Student Login** | **PASS** | `POST /api/v1/auth/login` -> `HTTP 200` |
| **Protected Student Endpoint** | **PASS** | `GET /api/v1/student/enquiries` (authenticated) -> `HTTP 200` |
| **Missing / Invalid CSRF Rejection** | **PASS** | `POST /api/v1/auth/register` without/invalid `X-XSRF-TOKEN` -> `HTTP 403` |
| **MySQL 8.4 & Qdrant Private** | **PASS** | Only `:8080` is tunneled; `3306` and `6333`/`6334` remain local-only |
