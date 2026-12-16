# Public Hybrid Demo Deployment Report

**Date:** 2026-12-16  
**Classification:** Public Hybrid Demo Deployment (Not 24/7 Production Hosting)  
**Budget:** ₹0/month (No credit card, no paid services)

---

## 1. End-to-End Verification Results
| Check | Status | Evidence |
| :--- | :--- | :--- |
| **Cloudflare Pages Frontend** | **PASS** | `https://ai-college-enquiry-assistant.pages.dev` -> `HTTP 200` |
| **Deployed JS Bundle (`index-CFQdE78G.js`)** | **FAIL** | `HAS_TUNNEL=False` in `index-CFQdE78G.js` (bundle still has `/api/v1` or needs a fresh cache-busted build) |
| **Tunnel Backend Health** | **PASS** | `GET https://luxury-certificate-pumps-anticipated.trycloudflare.com/api/v1/health` -> `HTTP 200` (`{"status":"UP","service":"AI College Enquiry Assistant","version":"1.0.0"}`) |
| **Public College Catalog & CORS** | **PASS** | `GET .../api/v1/public/colleges?page=0&size=3` with `Origin: https://ai-college-enquiry-assistant.pages.dev` -> `HTTP 200`, `Access-Control-Allow-Origin: https://ai-college-enquiry-assistant.pages.dev`, `COUNT=3`, `FIRST=Anurag University` |
| **CSRF Protection on POST** | **PASS** | `POST .../api/v1/public/colleges/cbit-hyderabad/ask` without CSRF token -> `403 Access denied` |
| **MySQL 8.4 & Qdrant Private** | **PASS** | Only `:8080` is tunneled; `3306` and `6333`/`6334` remain local-only |
| **Browser E2E Enquiry** | **NOT TESTED** | Blocked until Cloudflare Pages serves a bundle containing `https://luxury-certificate-pumps-anticipated.trycloudflare.com/api/v1` |
