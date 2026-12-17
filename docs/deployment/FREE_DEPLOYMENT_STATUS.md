# Free Deployment Status (₹0/month, No Credit Card)

**Date:** 2026-12-16  
**Overall Application Status:** **BLOCKED** (Static frontend is live on Cloudflare Pages, but Backend JVM + MySQL 8.4 + Persistent PDF Storage are blocked under ₹0/no-card constraints)

---

## 1. Component-by-Component Status
| Component | Provider / Target | Status | Public URL | Verified Evidence & Limits |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | Cloudflare Pages | **DEPLOYED BUT NOT FULLY FUNCTIONAL** | `https://ai-college-enquiry-assistant.pages.dev` | Verified `HTTP 200` (`1713` bytes, `<div id="root">` present). Static React/Vite bundle loads, but `/api/v1/*` calls fail because no public backend is deployed. |
| **Vector DB** | Qdrant Cloud Free | **READY BUT NOT DEPLOYED** | *None yet* | ₹0, 1 GB RAM, 4 GB disk, 0.5 vCPU, no credit card (sleeps after 7d idle; deleted after 4w suspended). |
| **Database (MySQL 8.4)** | Managed Free Tiers | **BLOCKED** | *None* | Aiven retired free MySQL; Oracle Cloud Always Free requires a credit card; TiDB Cloud is TiDB (not MySQL 8.4); Filess.io Free is 10 MB shared MySQL. |
| **Backend (Java 21 + Spring Boot 4.1.1)** | Render / Koyeb / Northflank | **BLOCKED** | *None* | Render Free (512 MB RAM, 0.1 vCPU, sleeps after 15m, stateless); Koyeb Free (512 MB RAM, credit card required); Northflank Sandbox (restricted sandbox). |
| **PDF Storage (`/var/app/storage/kb`)** | Free Container Disks | **BLOCKED** | *None* | Free container tiers are ephemeral/stateless; uploaded PDFs are lost on restart/redeploy. |

---

## 2. Frontend Integration & CORS Notes
- `frontend/src` defaults `VITE_API_BASE_URL` to `/api/v1` (same-origin). When hosted on Cloudflare Pages without a reverse proxy, `VITE_API_BASE_URL` must point to the future public backend HTTPS URL, and `ALLOWED_ORIGINS` on the backend must include `https://ai-college-enquiry-assistant.pages.dev`.

---

## 3. Recommended Next Action
1. **Option 1 (Recommended):** Approve a low-cost single VPS (e.g., Hetzner `sin` CPX31 or DigitalOcean `blr1`) running `docs/deployment/docker-compose.prod.yml`.
2. **Option 2 (₹0 with Credit Card):** Approve Oracle Cloud Always Free (ARM/AMD + MySQL HeatWave) if you are willing to provide a credit card for identity verification only.
