# Phase 9.2 — Production Readiness Checklist

**Date:** 2026-12-16  
**Baseline:** `main` @ `88361c0`

---

## 1. Critical Blockers (Must Complete Before Launch)
- [ ] **Production Secrets:** Generate and inject `MYSQL_ROOT_PASSWORD`, `COLLEGE_APP_PASSWORD`, `COLLEGE_MIGRATOR_PASSWORD`, `COLLEGE_BOOTSTRAP_PASSWORD`, `MFA_ENCRYPTION_KEY`, `GEMINI_API_KEY`, and `AI_API_KEY` (never reuse local/QA credentials).
- [ ] **Domain, DNS & HTTPS:** Provision domain, configure DNS A/AAAA record, and terminate TLS (HTTPS) in front of `frontend:80` so `SESSION_COOKIE_SECURE=true` and `ALLOWED_ORIGINS` / `APP_FRONTEND_BASE_URL` work over HTTPS.
- [ ] **Database Migration & Bootstrap:** Run `docker compose -f docs/deployment/docker-compose.prod.yml --profile migration run --rm migrator` and `--profile bootstrap run --rm bootstrap` against the production database.

## 2. Required Before Public Launch
- [ ] **Automated Off-Host Backups:** Schedule encrypted daily backups for `mysql_data` (`mysqldump`), `qdrant_data` (Qdrant snapshots), and `kb_storage` (`/var/app/storage/kb`).
- [ ] **Firewall & Network Hardening:** Allow only ports `80`/`443` (and SSH) on the host firewall; keep `3306`, `6333`, `6334`, and `8080` private.
- [ ] **Monitoring & Alerts:** Monitor `/api/v1/health`, container healthchecks, disk usage, and Gemini API error/latency logs.

## 3. Recommended Improvements
- [ ] Configure `APP_MAIL_ENABLED=true` with production SMTP credentials for password-reset/verification emails.
- [ ] Add log rotation for Docker container logs.

## 4. Future Scalability Improvements
- [ ] Migrate `kb_storage` from local Docker volume to S3-compatible object storage.
- [ ] Move MySQL 8.4 and Qdrant to managed services (Option B / Option C) as traffic grows.
