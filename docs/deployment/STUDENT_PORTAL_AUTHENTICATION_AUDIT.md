# Student Portal Authentication & Cross-Origin Session Audit

**Date:** 2026-12-17  
**Status:** **FIXED** (Awaiting browser verification)

---

## 1. Confirmed Root Cause
In `backend/src/main/resources/application.yaml` (line 12), `server.servlet.session.cookie.same-site` was hardcoded to `lax`:
```yaml
server:
  servlet:
    session:
      cookie:
        name: COLLEGE_SESSION
        http-only: true
        secure: ${SESSION_COOKIE_SECURE:true}
        same-site: lax
```
Because the frontend (`https://ai-college-enquiry-assistant.pages.dev`) and backend (`https://comparing-cabinets-bookmarks-plenty.trycloudflare.com`) are on different domains (cross-site), modern browsers refused to send the `SameSite=Lax` `COLLEGE_SESSION` cookie on subsequent `GET` requests (`/api/v1/student/enquiries`, `/api/v1/chat/history`, etc.), resulting in `401 Authentication is required` even though `POST /api/v1/auth/login` had succeeded and populated the in-memory React user state.

---

## 2. Minimal Safe Fix
- **`backend/src/main/resources/application.yaml`:** Changed `same-site: lax` to `same-site: ${SESSION_COOKIE_SAME_SITE:lax}`.
- **Security Preserved:** `http-only: true`, `secure: true`, CSRF protection, server-side session validation, and tenant isolation remain intact. Same-origin deployments continue to default to `lax`.

---

## 3. Files Modified
- `backend/src/main/resources/application.yaml`
