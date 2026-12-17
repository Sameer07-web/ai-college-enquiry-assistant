# Hybrid Demo Operations Guide

**Classification:** Public Hybrid Demo Deployment (₹0/month, no credit card; not 24/7 cloud hosting)

---

## 1. Architecture
```text
Browser (HTTPS)
  └─> https://ai-college-enquiry-assistant.pages.dev/api/v1/*   (same-origin, first-party cookies)
        └─> Cloudflare Pages Function (frontend/functions/api/[[path]].ts)
              └─> Cloudflare HTTP/2 Quick Tunnel (*.trycloudflare.com)
                    └─> Local Spring Boot 4.1.1 (:8080)
                          ├─> MySQL 8.4 (college-enquiry-mysql, :3306, private)
                          ├─> Qdrant 1.20.3 (college-enquiry-qdrant, :6333/:6334, private)
                          └─> Local PDF Storage (/var/app/storage/kb)
```

---

## 2. Startup & Shutdown
- **Start everything:**
  ```powershell
  .\scripts\deployment\start-hybrid-demo.ps1
  ```
- **Stop everything (preserves all Docker volumes & PDFs):**
  ```powershell
  .\scripts\deployment\stop-hybrid-demo.ps1
  ```

---

## 3. Updating Tunnel URL After Restart
1. Copy the new `https://<random>.trycloudflare.com` URL printed by `start-hybrid-demo.ps1`.
2. Update `BACKEND_ORIGIN` in **Cloudflare Dashboard → Workers & Pages → `ai-college-enquiry-assistant` → Settings → Environment variables → Production**.
3. Trigger a fresh deployment so the Pages Function picks up the new `BACKEND_ORIGIN`:
   ```powershell
   cd frontend
   npx wrangler pages deploy dist --project-name=ai-college-enquiry-assistant --branch=main --commit-dirty=true
   ```

---

## 4. Process Tracking, Health Checks & Limitations
- **PID Tracking:** `start-hybrid-demo.ps1` records the launched Spring Boot PID and `startTimeUtc` in `.hybrid-demo.pid.json` (git-ignored). `stop-hybrid-demo.ps1` validates both before stopping and never kills unrelated port-8080 processes.
- **Health Checks:** Startup verifies MySQL (`healthy`), Qdrant (`http://127.0.0.1:6333/readyz`), local backend (`/api/v1/health`), Quick Tunnel (`/api/v1/health`), and Cloudflare Pages proxy (`https://ai-college-enquiry-assistant.pages.dev/api/v1/health`).
- **Limitations:** MySQL (`3306`) and Qdrant (`6333`/`6334`) remain private; Quick Tunnel URLs are temporary and change on restart; Pages proxy availability depends on `BACKEND_ORIGIN` matching the active tunnel URL.
