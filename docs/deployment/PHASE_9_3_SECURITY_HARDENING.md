# Phase 9.3 — Security Hardening Checklist

**Date:** 2026-12-16

- **Server Access:** SSH key-only authentication, `PermitRootLogin no`, UFW firewall allowing only `22`, `80`, `443`.
- **Docker:** Backend runs as non-root `appuser`; MySQL and Qdrant have zero host `ports:` bindings.
- **Transport & Cookies:** Let's Encrypt TLS 1.3; `SESSION_COOKIE_SECURE=true`, `HttpOnly` session cookies, CSRF enabled, strict `ALLOWED_ORIGINS`.
- **Secrets:** `.env` with `chmod 600` on host (never committed); `GEMINI_API_KEY`, `AI_API_KEY`, `MFA_ENCRYPTION_KEY`, and DB passwords fail closed via `:?` in `docker-compose.prod.yml`.
- **Tenant & PDF Isolation:** Server-side `TenantAccessService` and `SecurityConfig` RBAC; PDFs stored outside webroot in `/var/app/storage/kb` and served only via authorized `DocumentController` endpoints.
- **Backups:** Encrypt off-site backups with `age` or `gpg` before upload.
