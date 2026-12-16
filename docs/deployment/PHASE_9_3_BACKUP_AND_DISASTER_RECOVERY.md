# Phase 9.3 — Backup & Disaster Recovery Plan

**Date:** 2026-12-16

## 1. Backup Scope, Frequency & Retention
| Asset | Method | Frequency | Retention | Encryption |
| :--- | :--- | :--- | :--- | :--- |
| **MySQL 8.4 (`mysql_data`)** | `mysqldump --single-transaction` | Daily (02:00 UTC) | 30 days | `age` / `gpg` |
| **Qdrant (`qdrant_data`)** | Qdrant Snapshot API | Daily (02:30 UTC) | 14 days | `age` / `gpg` |
| **PDFs (`kb_storage`)** | `tar -czf` of `/var/app/storage/kb` | Daily (03:00 UTC) | 30 days | `age` / `gpg` |
| **Config (`.env`, Compose)** | Encrypted off-site copy | On every change | 90 days | `age` / `gpg` |

## 2. Recovery Objectives
- **RPO (Recovery Point Objective):** 24 hours (daily automated backups).
- **RTO (Recovery Time Objective):** < 2 hours (provision fresh VPS, restore volumes, start Compose).
- **Off-Site Destination:** Object storage (e.g., Cloudflare R2 / AWS S3 / DigitalOcean Spaces) in a separate region.
- **Verification:** Backup reliability is only claimed after executing Step 20 (isolated restore drill).
