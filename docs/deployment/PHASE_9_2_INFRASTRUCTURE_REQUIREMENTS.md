# Phase 9.2 — Infrastructure Requirements & Deployment Options

**Date:** 2026-12-16  
**Baseline:** `main` @ `88361c0`

---

## 1. Component Resource Requirements

| Component | Dev (Local) | MVP Production (Recommended) | Future Scale |
| :--- | :--- | :--- | :--- |
| **App Server (Backend + Frontend)** | 2 vCPU, 4 GB RAM | **2–4 vCPU, 4–8 GB RAM**, 20 GB SSD | Horizontal stateless backend + CDN for frontend |
| **MySQL 8.4** | Docker container | **2 vCPU, 4 GB RAM**, 40 GB SSD (`mysql_data`) | Managed MySQL with read replica & automated PITR |
| **Qdrant** | Docker container | **2 vCPU, 2–4 GB RAM**, 20 GB SSD (`qdrant_data`) | Dedicated Qdrant Cloud / clustered node |
| **PDF Storage (`kb_storage`)** | Local volume | **20–50 GB SSD** (`/var/app/storage/kb`) | S3-compatible object storage |
| **Reverse Proxy & TLS** | Vite dev proxy | **Nginx / Caddy** with Let's Encrypt TLS 1.3 | Cloud Load Balancer + WAF |

---

## 2. Deployment Options Comparison

| Criterion | Option A: Single VPS + Docker Compose | Option B: Managed MySQL + VPS (App & Qdrant) | Option C: Fully Managed (App + DB + Qdrant Cloud) |
| :--- | :--- | :--- | :--- |
| **Architecture** | All containers on 1 VPS using `docker-compose.prod.yml` | Managed MySQL; Backend, Frontend, Qdrant on 1 VPS | Managed App platform + Managed MySQL + Qdrant Cloud |
| **Operational Complexity** | **Low** — single host, existing Compose file | **Medium** — separate DB backups/networking | **High** — multi-service IAM, VPC peering, secrets sync |
| **Cost Category** | **Lowest** (1 VPS; requires live provider quote) | **Moderate** (VPS + Managed DB; requires live quote) | **Highest** (3 managed services; requires live quote) |
| **Reliability & Backups** | Cron `mysqldump` + Qdrant snapshots + `kb_storage` tar | Managed automated DB backups + VPS snapshots | Multi-AZ SLA across all tiers |
| **Scaling Limits** | Vertical scaling on single host | App/Qdrant vertical; DB managed | Independent horizontal scaling |

### Recommended Initial Architecture
**Option A (Single VPS running `docs/deployment/docker-compose.prod.yml` behind a TLS reverse proxy)** is recommended for initial MVP launch: it matches the already-verified Compose stack, minimizes operational overhead and cost, keeps MySQL and Qdrant private, and can later graduate to Option B/C without code changes.
