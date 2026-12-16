# Phase 9.3 — Final Readiness Report

**Date:** 2026-12-16  
**Baseline:** `main` @ `35c0985` (Phase 9.2 docs committed; Phase 9.3 docs created)

## 1. Recommended MVP Deployment Configuration
- **VPS Provider & Plan:** DigitalOcean Basic Droplet — 4 vCPU, 8 GB RAM, 160 GB SSD
- **Region:** Bangalore (`blr1`)
- **Domain Registrar:** Cloudflare Registrar (`.com` at $11.17/yr)
- **Estimated Cost:** ~$57.60/mo (~$67.97/mo incl. 18% GST) + $11.17/yr domain -> **~$702–$827/year** (exact total subject to live provider quote/GSTIN)
- **Architecture:** Single VPS running pinned Docker Compose (`nginx:1.27-alpine`, `eclipse-temurin:21-jre-alpine`, `mysql:8.4`, `qdrant/qdrant:v1.13.4`) behind TLS 1.3 reverse proxy with same-origin `/api/*` routing.

## 2. Decisions Requiring User Approval Before Provisioning
1. Approve DigitalOcean `blr1` (4 vCPU / 8 GB RAM) vs. Hetzner `sin` (CPX31).
2. Approve domain name and Cloudflare Registrar purchase.
3. Provide/generate production secrets (`GEMINI_API_KEY`, `AI_API_KEY`, `MFA_ENCRYPTION_KEY`, DB passwords).
4. Approve off-site backup bucket (e.g., Cloudflare R2 or DigitalOcean Spaces).
5. Pin `qdrant/qdrant:v1.13.4` (replacing `:latest`) in `docs/deployment/docker-compose.prod.yml` before launch.
