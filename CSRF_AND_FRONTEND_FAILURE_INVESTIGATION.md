# CSRF and Frontend Failure Investigation

**Date:** 2026-12-17  
**Branch / HEAD:** `main` @ `8a9839b7903cbdd1a1026017cc8caa0664f591c2`  
**Scope:** Read-only investigation. No source, test, or config files were modified.

---

## 1. Executive Summary
All three test failures from the 8-track audit are **confirmed** and explained:
1. **`Phase4SessionAndMfaRemediationTests.activeSessionsJdbcPersistenceIsolationAndRevocation`** (HTTP 403): **Confirmed application defect** (`SecurityConfig.java` line 76 sets `Secure=true` on `XSRF-TOKEN` unconditionally).
2. **`Phase4SessionAndMfaRemediationTests.mfaDisableSupportsTotpAndOneTimeRecoveryCodes`** (HTTP 403): **Confirmed application defect** (same root cause).
3. **`studentPortalPhase4.test.tsx:390`** (`Compare Shortlisted` still in document): **Test synchronization issue** (missing `await waitFor(...)` for React Query refetch after `DELETE`).

---

## 2. Backend CSRF Failures (`Phase4SessionAndMfaRemediationTests.java`)
- **Files:** `backend/src/main/java/com/college/enquiry/security/SecurityConfig.java#L74-L76`, `backend/src/test/java/com/college/enquiry/phase6/Phase4SessionAndMfaRemediationTests.java#L151-L169`
- **Root Cause:** `SecurityConfig.java` line 76 configures `csrfTokenRepository.setCookieCustomizer(cookie -> cookie.sameSite("None").secure(true))` unconditionally. `Phase4SessionAndMfaRemediationTests` uses `java.net.http.HttpClient` over plain `http://localhost:<port>`, which refuses to send `Secure=true` cookies over HTTP, causing Spring Security CSRF validation to reject `POST /api/v1/auth/login` with `403`.
- **Safest Proposed Fix:** Gate `.sameSite("None").secure(true)` on `SecurityConfig.java` behind `sessionCookieSecure` / `sessionCookieSameSite` (`${SESSION_COOKIE_SECURE:true}` / `${SESSION_COOKIE_SAME_SITE:lax}`), keeping `Secure=true` in production HTTPS while allowing `mysqltest` (`SESSION_COOKIE_SECURE=false`) over `http://localhost`.

---

## 3. Frontend Failure (`studentPortalPhase4.test.tsx:390`)
- **File:** `frontend/src/test/studentPortalPhase4.test.tsx#L385-L391`
- **Root Cause:** Line 387 waits for the `"College removed from your saved shortlist"` toast, but line 390 immediately asserts `Compare Shortlisted` is removed before React Query's `invalidateQueries` refetch settles.
- **Safest Proposed Fix:** Wrap line 390 in `await waitFor(() => { expect(screen.queryByRole('link', { name: /Compare Shortlisted/i })).not.toBeInTheDocument(); });`.
