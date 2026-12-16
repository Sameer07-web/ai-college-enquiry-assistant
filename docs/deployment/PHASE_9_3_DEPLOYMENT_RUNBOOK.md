# Phase 9.3 — Production Deployment Runbook (20 Steps)

**Date:** 2026-12-16  
**Note:** Do not execute against a live server until Phase 9.3 provisioning is approved.

1. **Provision VPS:** Create DigitalOcean `blr1` 4 vCPU / 8 GB RAM Ubuntu 24.04 LTS Droplet.
2. **Secure SSH:** Add SSH public key, set `PasswordAuthentication no` and `PermitRootLogin no` in `/etc/ssh/sshd_config`, restart `ssh`.
3. **Configure Firewall:** `ufw allow 22/tcp; ufw allow 80/tcp; ufw allow 443/tcp; ufw enable`.
4. **Install Docker:** Install Docker Engine + `docker-compose-plugin` from official Docker apt repo.
5. **Prepare App Directory:** `sudo mkdir -p /opt/college-enquiry && sudo chown $USER:$USER /opt/college-enquiry`.
6. **Clone Repository:** `git clone https://github.com/Sameer07-web/ai-college-enquiry-assistant.git /opt/college-enquiry`.
7. **Configure `.env`:** Copy `.env.example` to `/opt/college-enquiry/docs/deployment/.env`, populate production secrets, `chmod 600`.
8. **Start MySQL & Qdrant:** `docker compose -f docs/deployment/docker-compose.prod.yml up -d mysql qdrant` (verify `healthy`).
9. **Verify Volumes:** `docker volume ls` confirms `mysql_data`, `qdrant_data`.
10. **Run Flyway Migrations:** `docker compose -f docs/deployment/docker-compose.prod.yml --profile migration run --rm migrator`.
11. **Bootstrap Platform Admin:** `docker compose -f docs/deployment/docker-compose.prod.yml --profile bootstrap run --rm bootstrap`.
12. **Start App Services:** `docker compose -f docs/deployment/docker-compose.prod.yml up -d backend frontend`.
13. **Configure Reverse Proxy & HTTPS:** Install Caddy/Nginx on host, terminate TLS 1.3 for `example.com`, proxy to `127.0.0.1:80`.
14. **Configure DNS:** Point `A` record (`@` and `www`) in Cloudflare DNS to VPS IPv4.
15. **Verify Connectivity:** `curl -fsS https://example.com/api/v1/health` returns `{"status":"UP"}`.
16. **Verify Auth & Tenant Isolation:** Test login, `/api/v1/auth/me`, and cross-tenant 403/404 rejection.
17. **Verify PDF Lifecycle:** Upload synthetic PDF as College Admin, verify download SHA-256 and deletion.
18. **Verify Gemini RAG:** Query `/api/v1/public/colleges/{slug}/ask` and `/api/v1/chat/query`.
19. **Configure Automated Backups:** Install daily cron for encrypted MySQL, Qdrant, and `kb_storage` backups.
20. **Perform Restore Test:** Restore backup to isolated container/dir and verify checksums before opening to users.
