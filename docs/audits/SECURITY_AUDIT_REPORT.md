# Security Audit Report — AI College Enquiry Assistant

**Audit Date:** 2026-12-05  
**Scope:** Full-stack Spring Boot 4 / Spring Security / Spring AI + React 19 / TypeScript + MySQL 8.4 + Qdrant application

---

## 1. Executive Classification Summary

| Severity | Open | Fixed in This Audit | Summary |
|---|---|---|---|
| **Critical** | 0 | 0 | No critical RCE, SQLi, auth bypass, or cross-tenant data leak found. |
| **High** | 0 | 1 | Validation error `rejectedValue` secret redaction in `GlobalExceptionHandler`. |
| **Medium** | 1 (Architectural) | 3 | Fixed: `RateLimitService` unbounded map eviction, `docs/deployment/.env` placeholder cleanup, `SecurityConfig` HSTS. Open architectural note: `RateLimitService` is per-JVM in-memory (needs Redis/distributed store for multi-replica deployments). |
| **Low** | 1 | 1 | Fixed: explicit HikariCP pool bounds in `application.yaml`. Open: `XSRF-TOKEN` cookie relies on TLS + reverse proxy in production when `SESSION_COOKIE_SECURE=true`. |

---

## 2. Detailed Findings & Remediation Status

### 2.1 Fixed Issues
1. **[HIGH — FIXED] Password / Secret Echo in Bean Validation Error Responses**
   - **Location:** `backend/src/main/java/com/college/enquiry/exception/GlobalExceptionHandler.java`
   - **Finding:** `handleMethodArgumentNotValid` and `handleConstraintViolation` previously returned `fieldError.getRejectedValue()` verbatim inside `ValidationErrorDetail`, echoing submitted passwords/tokens/codes back in HTTP `400` JSON payloads.
   - **Remediation:** Added `isSensitiveField(...)` redaction returning `null` for `rejectedValue` whenever the field/path contains `password`, `secret`, `token`, `totp`, `code`, or `key`. Verified by `ProductionSecurityAuditIntegrationTests.validationRedactsSecretsAndLoginRateLimiterBlocksBruteForce`.

2. **[MEDIUM — FIXED] Unbounded In-Memory Growth in `RateLimitService`**
   - **Location:** `backend/src/main/java/com/college/enquiry/security/RateLimitService.java`
   - **Finding:** `ConcurrentHashMap<String, WindowCounter>` never evicted expired windows, creating an unbounded heap growth risk under sustained traffic or distributed scanning.
   - **Remediation:** Stored `windowSeconds` per counter and added bounded opportunistic eviction (`EVICTION_THRESHOLD = 2_000`) to purge expired windows before inserting new keys.

3. **[MEDIUM — FIXED] Non-Placeholder Local Credentials in `docs/deployment/.env`**
   - **Location:** `docs/deployment/.env`, `.env.example`
   - **Finding:** `docs/deployment/.env` contained concrete local password strings (`CollegeApp_Local_2026_Strong!`) instead of placeholders, and root `.env.example` lacked production variables (`MFA_ENCRYPTION_KEY`, `ALLOWED_ORIGINS`, `SESSION_COOKIE_SECURE`, `QDRANT_*`, `SMTP_*`).
   - **Remediation:** Replaced `docs/deployment/.env` credentials with `change_me_local_only` / `change_me_root_local_only` placeholders and expanded `.env.example` with complete placeholder-only variables.

4. **[MEDIUM — FIXED] Missing HTTP Strict Transport Security (HSTS) Header**
   - **Location:** `backend/src/main/java/com/college/enquiry/security/SecurityConfig.java`
   - **Finding:** `SecurityFilterChain` configured `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `CSP`, but omitted HSTS (`Strict-Transport-Security`).
   - **Remediation:** Enabled `httpStrictTransportSecurity(hsts -> hsts.includeSubDomains(true).maxAgeInSeconds(31536000))`.

### 2.2 Open / Architectural Items
1. **[MEDIUM — ARCHITECTURAL] Single-Node In-Memory Rate Limiter (`RateLimitService`)**
   - `RateLimitService` protects `/api/v1/auth/login`, `/api/v1/enquiries/track`, `/api/v1/auth/forgot-password`, `/api/v1/auth/resend-verification`, and `/api/v1/chat/**` per JVM instance. For multi-replica horizontal scaling behind a load balancer, replace or back `RateLimitService` with a shared Redis/Bucket4j store and ensure reverse-proxy `X-Forwarded-For` handling (`server.forward-headers-strategy: native`) is locked down to trusted ingress CIDRs.
2. **[LOW] CSRF Cookie `SameSite` & `Secure` Alignment**
   - `CookieCsrfTokenRepository.withHttpOnlyFalse()` exposes `XSRF-TOKEN` to the SPA by design. Production deployments MUST terminate TLS at the ingress/reverse proxy and set `SESSION_COOKIE_SECURE=true`.

---

## 3. Verified Security Controls

- **Authentication & Sessions:** BCrypt (`strength = 12`), JDBC-backed `SPRING_SESSION` (`30m` timeout, `HttpOnly`, `SameSite=Lax`, `SESSION_COOKIE_SECURE` default `true`), `sessionFixation().changeSessionId()`, `ActiveUserSessionFilter` re-validating `enabled` and `platformRole` on every request, TOTP MFA (`AES-256` encrypted secrets via `MFA_ENCRYPTION_KEY`), session listing & revocation (`/api/v1/auth/sessions`).
- **RBAC & Multi-Tenant Isolation:** `TenantAccessService` resolves public `collegeSlug` to immutable `College#id` and verifies `ACTIVE` college + `ACTIVE` `CollegeMembership` (`COLLEGE_ADMIN` / `COLLEGE_STAFF`) server-side. Cross-tenant negative tests in `ProductionSecurityAuditIntegrationTests` (`5/5` passed on H2) confirm College A cannot access College B enquiries, documents, or Qdrant/vector chunks, Student A cannot access Student B private enquiries/vault documents/chat history, and Platform Admin cannot enter college admin routes without membership.
- **SQL Injection & XSS:** Zero native SQL string concatenation (`nativeQuery` count: `0`; parameterized JPQL across repositories). Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, or `localStorage`/`sessionStorage` token storage in `frontend/src`.
- **File Uploads & Storage:** `PdfDocumentProcessor` enforces max size (`10MB` app / `15MB` multipart), `.pdf` extension, PDF MIME types, `%PDF-` magic-byte header verification, and rejects encrypted PDFs. `DocumentStorageService` enforces `..` rejection, `.normalize()` prefix checks, symlink chain rejection, and `.toRealPath()` verification.
- **AI/RAG Security:** `TenantVectorStoreService` mandates non-null `college_pk_id` on every index, search, and delete call. `ChatService` sanitizes prompt input (`{`, `}`, `<`, `>`), wraps retrieved excerpts in `<retrieved_context>`, validates every returned citation against MySQL `DocumentChunkEntity` scoped by `college_pk_id`, and abstains/refuses on insufficient evidence or prompt-injection attempts.
