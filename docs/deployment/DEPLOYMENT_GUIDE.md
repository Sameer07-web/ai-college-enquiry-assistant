# Deployment Guide — AI College Enquiry Assistant

This guide covers deploying the full-stack application (MySQL 8.4, Qdrant,
Spring Boot backend, React/Nginx frontend) with separate runtime, migrator, and
DBA database principals.

---

## 1. Prerequisites

- Docker Engine + Docker Compose v2
- TLS-terminating reverse proxy (Nginx, Caddy, Traefik, or Cloud ALB) in front of `frontend` port `80`
- Provisioned secrets (never commit `.env` to Git):
  - `MYSQL_DATABASE`, `MYSQL_ROOT_PASSWORD`
  - `COLLEGE_APP_PASSWORD`, `COLLEGE_MIGRATOR_PASSWORD`
  - `AI_API_KEY` (when `AI_PROVIDER=openai`), `AI_CHAT_MODEL`, `AI_EMBEDDING_MODEL`
  - `MFA_ENCRYPTION_KEY` (minimum 16 chars; 32-byte random secret recommended)
  - `QDRANT_API_KEY`
  - `ALLOWED_ORIGINS` and `APP_FRONTEND_BASE_URL` (exact `https://...` origin)
  - `APP_MAIL_ENABLED=true` and `SMTP_*` credentials

---

## 2. Domain, DNS, TLS, Nginx Routing & SMTP Requirements

### 2.1 Domain & DNS
- Point an `A`/`AAAA` (or `CNAME`) record for staging (e.g., `staging.<your-domain>`) and production (`app.<your-domain>`) to the edge TLS reverse proxy or load balancer.
- Keep MySQL (`3306`) and Qdrant (`6333`/`6334`) **unbound from public interfaces** (internal Docker network only).

### 2.2 TLS Termination & Nginx Routing
- `frontend/nginx.conf` listens on container port `80`, serves the Vite SPA (`try_files $uri $uri/ /index.html`), enforces `client_max_body_size 16M` (aligned with Spring Boot `16MB` multipart limit), sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and proxies `/api/` to `http://backend:8080/api/`.
- Because `application.yaml` defaults `SESSION_COOKIE_SECURE=true` and configures `server.forward-headers-strategy: native`, the edge TLS proxy **MUST**:
  1. Terminate HTTPS (`443`) with a valid TLS 1.2+/1.3 certificate and redirect HTTP (`80`) -> HTTPS (`301`/`308`).
  2. Pass `X-Forwarded-Proto: https`, `X-Forwarded-For`, and `Host` headers to the `frontend` Nginx container (which forwards them to `backend:8080`).
  3. Match `ALLOWED_ORIGINS` and `APP_FRONTEND_BASE_URL` to the exact `https://...` origin.

### 2.3 Transactional Email (SMTP)
- When `APP_MAIL_ENABLED=true`, configure an authenticated SMTP relay (`SMTP_PORT=587`, `SMTP_AUTH=true`, `SMTP_STARTTLS=true`, or `465` SMTPS) with `APP_MAIL_FROM` matching a domain with valid **SPF**, **DKIM**, and **DMARC** records so verification, password-reset, and enquiry-tracking emails are delivered reliably.

---

## 3. Environment Configuration

- **Staging:** Copy `.env.staging.example` to `.env.staging` outside Git and replace every `change_me_*` placeholder. Follow [STAGING_DEPLOYMENT_CHECKLIST.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/STAGING_DEPLOYMENT_CHECKLIST.md).
- **Production:** Copy `.env.example` to `.env` outside Git and replace every `change_me_*` placeholder:
   ```bash
   cp .env.staging.example .env.staging   # or cp .env.example .env
   ```
- Ensure `SESSION_COOKIE_SECURE=true` and `APP_RAG_STRICT_CONFIG=true` in staging/production (`RagConfigValidator` fails fast on startup if `QDRANT_HOST`, `AI_API_KEY`, or `MFA_ENCRYPTION_KEY` is missing).

---

## 4. Build & Start Stack

Use `docs/deployment/docker-compose.prod.yml` with your environment file (`.env.staging` or `.env`):

```bash
docker compose --env-file .env.staging -f docs/deployment/docker-compose.prod.yml config --quiet
docker compose --env-file .env.staging -f docs/deployment/docker-compose.prod.yml build
docker compose --env-file .env.staging -f docs/deployment/docker-compose.prod.yml up -d
```

### Deployment Ordering
1. **MySQL 8.4** starts and passes `mysqladmin ping` healthcheck (`mysql_data` volume persisted).
2. **Qdrant** starts and passes `/readyz` healthcheck (`qdrant_data` volume persisted).
3. Before migration, a DBA provisions the trusted `college_control.database_environment_identity` row (including `@@server_uuid`), creates the runtime, migrator, and bootstrap principals, installs the principal reconciler, and applies the controlled migration grants. See [DATABASE_SECURITY_AND_MIGRATIONS.md](./DATABASE_SECURITY_AND_MIGRATIONS.md).
4. Execute the one-shot `migrator` service with `--profile migration` and verify Flyway history. The web service never runs Flyway and never receives migrator or bootstrap credentials.
5. After V11/V12, have the DBA install the protected bootstrap procedures/triggers and apply runtime/bootstrap grants. Invoke the interactive `bootstrap` Compose profile only as a separate approved operation; it is not part of normal deployment.
6. **Backend (`backend/Dockerfile`)** starts as non-root `appuser` with `college_app`, validates the existing schema (`ddl-auto: validate`), initializes Qdrant schema (`QDRANT_INIT_SCHEMA=true`), and exposes `/api/v1/health` + `/actuator/health`.
7. **Frontend (`frontend/Dockerfile` + `frontend/nginx.conf`)** serves the compiled Vite SPA and proxies `/api/` to `backend:8080`.

---

## 5. Database Migration Strategy

- All schema changes MUST be added as new versioned Flyway scripts in `backend/src/main/resources/db/migration/`.
- Never edit or delete an applied migration (checksum validation will fail fast).
- Always take a MySQL backup before rolling out a release containing a new Flyway migration.
- Execute migrations only with the dedicated one-shot `college_migrator` job. Never add migrator credentials to the web service.

---

## 6. Health Verification & Rollback

### Post-Deploy Smoke Checks
```bash
docker compose -f docs/deployment/docker-compose.prod.yml ps
curl -fsS https://your-domain.example.com/api/v1/health
```
Expected JSON: `{"status":"UP","service":"AI College Enquiry Assistant","version":"1.0.0"}`.

### Rollback Procedure
1. **Application-only rollback (no schema change):**
   - Pin/redeploy the previous backend & frontend container image tags and restart `backend` and `frontend` without touching `mysql_data`, `qdrant_data`, or `kb_storage` volumes.
2. **Rollback after a schema migration:**
   - Stop `backend` (`docker compose ... stop backend`).
   - Restore the pre-deploy MySQL backup (see [BACKUP_AND_RECOVERY_GUIDE.md](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/BACKUP_AND_RECOVERY_GUIDE.md)).
   - Start the previous `backend` image tag and verify `/api/v1/health`.
