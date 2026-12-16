# Phase 9.3 — Production Server Design

**Date:** 2026-12-16  
**Status:** Proposed (Pinned image versions recommended)

## 1. Pinned Container Images
- **Reverse Proxy:** Host Nginx / Caddy with Let's Encrypt TLS 1.3
- **Frontend:** `nginx:1.27-alpine` (built with `node:22-alpine`)
- **Backend:** `eclipse-temurin:21-jre-alpine` (built with `eclipse-temurin:21-jdk-alpine`)
- **Database:** `mysql:8.4` (pin exact `8.4.x` patch tag before launch)
- **Vector Store:** `qdrant/qdrant:v1.13.4` (replace mutable `:latest` in `docker-compose.prod.yml` with pinned tag before launch)

## 2. Network & Storage Layout
```mermaid
flowchart LR
    Internet["HTTPS :443"] --> Proxy["Host Reverse Proxy (TLS 1.3)"]
    Proxy -->|"127.0.0.1:80"| FE["Frontend (nginx:1.27-alpine)"]
    FE -->|"/api/*"| BE["Backend (Java 21 :8080)"]
    BE -->|"Internal Docker Net"| DB["MySQL 8.4 (mysql_data)"]
    BE -->|"Internal Docker Net"| QD["Qdrant (qdrant_data)"]
    BE -->|"Volume"| KB["/var/app/storage/kb (kb_storage)"]
```
- **Public Ports:** `22` (SSH key-only), `80` (HTTP->HTTPS redirect), `443` (HTTPS).
- **Private Ports:** `3306` (MySQL), `6333`/`6334` (Qdrant), `8080` (Backend).
