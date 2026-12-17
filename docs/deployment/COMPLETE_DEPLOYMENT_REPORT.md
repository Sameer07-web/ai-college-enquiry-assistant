# Complete Deployment Report

**Date:** 2026-12-16  
**Overall Status:** **BLOCKED** (Strict ₹0/month + no-credit-card constraint prevents deploying MySQL 8.4, Backend JVM, and Persistent PDF Storage)

---

## 1. Component Deployment Status
| Component | Provider | Status | Public URL | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | Cloudflare Pages | **DEPLOYED BUT NOT VERIFIED (E2E)** | `https://ai-college-enquiry-assistant.pages.dev` | Live `HTTP 200` static bundle; backend API calls fail until backend is deployed. |
| **Backend (Java 21 + Spring Boot 4.1.1)** | — | **BLOCKED** | *None* | Free tiers (Render/Koyeb 512 MB RAM, 0.1 vCPU, ephemeral disk) cannot reliably run JVM + PDFBox + persistent `/var/app/storage/kb`. |
| **Database (MySQL 8.4)** | — | **BLOCKED** | *None* | Aiven retired free MySQL; Oracle Cloud Always Free requires a credit card; TiDB is not MySQL 8.4; Filess.io is 10 MB shared. |
| **Vector DB (Qdrant)** | Qdrant Cloud Free | **NOT DEPLOYED** | *None* | 1 GB RAM / 4 GB disk free tier is viable (no card), awaiting backend deployment. |
| **PDF Storage (`/var/app/storage/kb`)** | — | **BLOCKED** | *None* | Requires persistent volume (no free container disk persistence). |

---

## 2. Cheapest Viable Alternatives (Awaiting User Approval)
1. **Oracle Cloud Always Free (₹0/month, Credit Card Required for Verification):** ARM Ampere (up to 4 OCPU / 24 GB RAM) + persistent block volume + MySQL HeatWave, running `docs/deployment/docker-compose.prod.yml`.
2. **Hetzner Cloud CPX31 (`sin`):** ~€30.49–€32.00/mo (+ ~€0.50 IPv4) for 4 vCPU, 8 GB RAM, 160 GB NVMe.
3. **DigitalOcean Basic Droplet (`blr1`, Bangalore):** $48.00/mo base for 4 vCPU, 8 GB RAM, 160 GB SSD.
