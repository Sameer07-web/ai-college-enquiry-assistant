# Phase 9.3 — Domain & DNS Plan

**Date:** 2026-12-16  
**Status:** Proposed (No domain registered)

## 1. Registrar Comparison (`.com`)
| Registrar | Registration / Renewal | DNS & DNSSEC | Privacy | India Payment |
| :--- | :--- | :--- | :--- | :--- |
| **Cloudflare Registrar** | **$11.17/yr** (at-cost, incl. ICANN) | Full DNSSEC, proxy/WAF | Free WHOIS privacy | International card |
| **Porkbun** | **$11.81/yr** (flat-rate) | DNSSEC supported | Free WHOIS privacy | International card |
| **Namecheap** | ~$12.08 promo / **~$19.98/yr** renewal | DNSSEC supported | Free WHOIS privacy | International card |

## 2. Recommendation & Routing Architecture
- **Recommended Registrar:** **Cloudflare Registrar** (`.com` at **$11.17/yr**).
- **Subdomain Architecture:**
  - `example.com` and `www.example.com` -> Frontend (`nginx:1.27-alpine`)
  - **Same-Origin API Routing (`/api/*`):** Keep `VITE_API_BASE_URL=/api/v1` and proxy `/api/` through `frontend/nginx.conf` to `backend:8080`. Avoids cross-origin cookie/CORS complexity and matches the verified `frontend/Dockerfile` + `nginx.conf`.
