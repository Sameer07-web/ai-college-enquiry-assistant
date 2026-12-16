# Phase 9.2 — Production Architecture

**Date:** 2026-12-16  
**Baseline:** `main` @ `88361c0`

---

## 1. Verified Implemented Components
- **Frontend (`frontend/Dockerfile`):** React 19 + TypeScript + Vite 8.4.0 static bundle served by `nginx:1.27-alpine` on port `80` (`frontend/nginx.conf` proxies `/api/` to `backend:8080`).
- **Backend (`backend/Dockerfile`):** Java 21 + Spring Boot 4.1.1 + Spring Security (JDBC-backed sessions, CSRF, CORS) + Spring Data JPA + Spring AI 2.0.0 + Apache PDFBox, running as non-root `appuser` on port `8080` with `/api/v1/health` healthcheck.
- **Database (`docs/deployment/docker-compose.prod.yml`):** MySQL 8.4 (`mysql:8.4`) with Flyway migrations `V1`–`V16`, internal-only (no host ports exposed), backed by `mysql_data` volume.
- **Vector Store:** Qdrant (`qdrant/qdrant:latest`), internal-only (gRPC `6334`, HTTP `6333`), backed by `qdrant_data` volume. Collections: `college_kb_chunks_gemini` (tenant KB) and `public_college_catalog` (public catalog).
- **AI & Embeddings:** Gemini API (`gemini-2.5-flash` chat, `gemini-embedding-001` 384-dim embeddings) via `GEMINI_API_KEY`; OpenAI compatibility via `AI_API_KEY`.
- **PDF Storage:** Persistent local filesystem root `/var/app/storage/kb` (`DOC_STORAGE_ROOT`) backed by `kb_storage` volume.

---

## 2. Production Architecture Diagram

```mermaid
flowchart LR
    User["Student / Admin Browser (HTTPS)"] --> Proxy["Reverse Proxy / TLS (443)"]
    Proxy --> Nginx["Frontend Container (nginx:1.27-alpine :80)"]
    Nginx -->|"/api/*"| Backend["Backend Container (Spring Boot 4.1.1 / Java 21 :8080)"]
    Backend -->|"JDBC :3306"| MySQL["MySQL 8.4 (mysql_data)"]
    Backend -->|"gRPC :6334"| Qdrant["Qdrant (qdrant_data)"]
    Backend -->|"Filesystem"| PDF["PDF Storage (/var/app/storage/kb -> kb_storage)"]
    Backend -->|"HTTPS"| Gemini["Google Gemini API"]
```

---

## 3. Network & Communication Boundaries
- **Publicly Exposed:** Only the Reverse Proxy (ports `80`/`443` with TLS) -> Frontend Nginx container.
- **Private Docker Network Only:** `backend:8080`, `mysql:3306`, `qdrant:6333/6334`, and `kb_storage` volume.
- **Outbound Internet:** `backend` -> `generativelanguage.googleapis.com` (Gemini API) and optional SMTP relay.

---

## 4. Production Environment Variables (Names Only)
- **Database:** `MYSQL_DATABASE`, `MYSQL_ROOT_PASSWORD`, `COLLEGE_APP_USERNAME`, `COLLEGE_APP_PASSWORD`, `DB_CONTROL_SCHEMA`, `COLLEGE_MIGRATOR_USERNAME`, `COLLEGE_MIGRATOR_PASSWORD`, `COLLEGE_BOOTSTRAP_USERNAME`, `COLLEGE_BOOTSTRAP_PASSWORD`
- **Qdrant:** `QDRANT_HOST`, `QDRANT_GRPC_PORT`, `QDRANT_API_KEY`, `QDRANT_USE_TLS`, `QDRANT_COLLECTION`, `QDRANT_INIT_SCHEMA`
- **AI:** `AI_PROVIDER`, `AI_MODEL_CHAT`, `AI_MODEL_EMBEDDING`, `GEMINI_API_KEY`, `AI_API_KEY`, `AI_CHAT_MODEL`, `AI_EMBEDDING_MODEL`, `APP_RAG_STRICT_CONFIG`
- **Security / Web:** `ALLOWED_ORIGINS`, `SESSION_COOKIE_SECURE`, `MFA_ENCRYPTION_KEY`, `APP_FRONTEND_BASE_URL`, `FRONTEND_HTTP_PORT`
- **Mail (Optional):** `APP_MAIL_ENABLED`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_AUTH`, `SMTP_STARTTLS`, `APP_MAIL_FROM`
