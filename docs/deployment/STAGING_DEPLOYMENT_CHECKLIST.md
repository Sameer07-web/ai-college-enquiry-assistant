# Staging Deployment Checklist — AI College Enquiry Assistant

Use this checklist before, during, and after deploying to staging. Do not deploy publicly without explicit approval.

---

## 1. Pre-Flight Infrastructure & Security Checks

- [ ] Provision Linux VM / container host (minimum 4 vCPU, 8 GB RAM, 40+ GB SSD; Docker Engine + Docker Compose v2 installed).
- [ ] Configure DNS `A`/`AAAA` (or `CNAME`) record for `staging.<your-domain>` pointing to the staging reverse proxy / load balancer IP.
- [ ] Provision TLS certificate (Let's Encrypt / ACM / Managed Cert) terminating HTTPS (`443`) in front of `frontend` port `80` and forwarding `X-Forwarded-Proto: https` and `X-Forwarded-For`.
- [ ] Restrict host firewall: allow `80/443` publicly (or VPN/IP-allowlisted for staging), keep MySQL (`3306`) and Qdrant (`6333`/`6334`) **private** inside the Docker network.
- [ ] Copy `.env.staging.example` to `.env.staging` outside Git and populate all `change_me_*` placeholders:
  - [ ] `MYSQL_DATABASE`, `MYSQL_ROOT_PASSWORD`
  - [ ] Create `college_app` and `college_migrator` out-of-band with credentials stored in the secret manager; do not set `MYSQL_USER`/`MYSQL_PASSWORD` on the MySQL container.
  - [ ] Provision the DBA-controlled environment identity in `college_control` and apply the reviewed principal grants.
  - [ ] Supply migrator credentials only to the migration job, not to the web service.
  - [ ] `QDRANT_API_KEY`
  - [ ] `AI_API_KEY` (valid OpenAI/compatible key when `APP_RAG_STRICT_CONFIG=true`)
  - [ ] `MFA_ENCRYPTION_KEY` (unique 32-byte random secret; never reuse local dev keys)
  - [ ] `ALLOWED_ORIGINS` and `APP_FRONTEND_BASE_URL` (exact `https://staging.<your-domain>`)
  - [ ] `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `APP_MAIL_FROM` (with SPF/DKIM configured if testing real email delivery)

---

## 2. Pre-Deploy Backup & Migration Safety

- [ ] If upgrading an existing staging environment, stop `backend` and take a pre-deploy MySQL backup (`mysqldump --single-transaction`) + Qdrant snapshot + `kb_storage` tarball per [BACKUP_AND_RECOVERY_GUIDE.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/BACKUP_AND_RECOVERY_GUIDE.md).
- [ ] Confirm all applied Flyway migrations are unmodified and any new migrations are reviewed.
- [ ] Run the separate one-shot migration job with `--profile migration`; verify `flyway_schema_history` before starting the web service.
- [ ] Validate Compose interpolation before launch:
  ```bash
  docker compose --env-file .env.staging -f docs/deployment/docker-compose.prod.yml config --quiet
  ```

---

## 3. Build, Launch & Health Verification

- [ ] Build images and start services:
  ```bash
  docker compose --env-file .env.staging -f docs/deployment/docker-compose.prod.yml build
  docker compose --env-file .env.staging -f docs/deployment/docker-compose.prod.yml up -d
  ```
- [ ] Confirm all 4 containers are healthy/running (`mysql`, `qdrant`, `backend`, `frontend`):
  ```bash
  docker compose -f docs/deployment/docker-compose.prod.yml ps
  ```
- [ ] Verify Flyway history through the controlled migration job; confirm backend startup does not execute migrations.
- [ ] Verify public health endpoint over HTTPS:
  ```bash
  curl -fsS https://staging.<your-domain>/api/v1/health
  ```
  Expected: `{"status":"UP","service":"AI College Enquiry Assistant","version":"1.0.0"}`.

---

## 4. Functional & Security Smoke Tests on Staging

- [ ] Verify HTTP -> HTTPS redirect and security headers (`Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`).
- [ ] Register a test student account -> verify email verification delivery (if `APP_MAIL_ENABLED=true`) -> sign in -> confirm `COLLEGE_SESSION` cookie has `HttpOnly`, `Secure`, `SameSite=Lax`.
- [ ] Create/activate a staging college via Platform Admin (`/platform`) -> upload a PDF as College Admin (`/admin/documents`) -> confirm Qdrant indexing (`READY`) -> test AI Chat (`/chat`) citations and out-of-scope abstention.
- [ ] Submit an enquiry -> triage and send an official reply as College Admin -> verify notification badge and student response view.
- [ ] Confirm `db` / `qdrant` / `kb_storage` volumes persist across `docker compose restart backend`.

---

## 5. Rollback Readiness

- [ ] Keep previous container image tags/commits recorded before deployment.
- [ ] Verify rollback procedure in [DEPLOYMENT_GUIDE.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/DEPLOYMENT_GUIDE.md) and pre-deploy backup restore path in [BACKUP_AND_RECOVERY_GUIDE.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/BACKUP_AND_RECOVERY_GUIDE.md).
