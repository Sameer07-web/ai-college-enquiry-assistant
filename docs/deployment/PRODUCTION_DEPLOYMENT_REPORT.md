# Production Deployment Report (₹0 Budget Assessment)

**Date:** 2026-12-16  
**Overall Status:** **BLOCKED** (₹0 hosting constraints cannot satisfy MySQL 8.4 + JVM + persistent PDF storage)

## 1. Free-Tier Feasibility Summary
| Component | Candidate | ₹0 Viable? | Reason / Blocker |
| :--- | :--- | :--- | :--- |
| **Frontend** | Cloudflare Pages | **PASS (Viable)** | Unlimited static bandwidth, 500 builds/mo, no credit card |
| **Vector DB** | Qdrant Cloud Free | **PASS (Viable)** | 1 GB RAM / 4 GB disk, no credit card (sleeps after 7d idle) |
| **MySQL 8.4** | Managed Free Tiers | **BLOCKED** | Aiven retired; Oracle Cloud requires credit card; TiDB is not MySQL 8.4; Filess.io is 10 MB shared |
| **Backend + PDFs** | Render / Koyeb Free | **BLOCKED** | 512 MB RAM, 0.1 vCPU, stateless filesystem (no persistent `/var/app/storage/kb`); Koyeb requires credit card |

## 2. Recommendation
- **₹0 Option:** Not viable without violating architectural constraints (MySQL 8.4 + persistent PDF storage + reliable JVM memory).
- **Lowest-Cost Viable Option:** Single VPS (DigitalOcean `blr1` 4 vCPU / 8 GB RAM or Hetzner `sin` CPX31) running `docs/deployment/docker-compose.prod.yml`.
