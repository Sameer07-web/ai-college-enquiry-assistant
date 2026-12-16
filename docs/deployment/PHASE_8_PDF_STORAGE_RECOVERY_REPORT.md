# Phase 8 PDF Storage Backup & Recovery Report

## 1. Storage Implementation
- **Production Storage Path:** `/var/app/storage/kb` (configured in `backend/Dockerfile` and `docs/deployment/docker-compose.prod.yml`, owned by `appuser:appgroup`).
- **Metadata Mapping:** `college_enquiry.documents.storage_key` maps each document to `<storage-root>/colleges/<college_pk_id>/<document_id>.pdf`.

## 2. Backup & Isolated Restore Evidence
- **Test Document Uploaded:** `DOC_ID=f353d9fe-7fbc-4eaa-becb-b7e396ea61ab`, `STORAGE_KEY=colleges/1/f353d9fe-7fbc-4eaa-becb-b7e396ea61ab.pdf`
- **Backup Archive:** `510` bytes (`kb_backup.zip`)
- **Original SHA-256:** `044450926E2B60FD628D52BF96EF9239560D9E278F38EDFEB34E7203A0AFF997`
- **Restored SHA-256:** `044450926E2B60FD628D52BF96EF9239560D9E278F38EDFEB34E7203A0AFF997`
- **Hash Match:** **PASS** (`HASH_MATCH=True`), then cleaned up via `DELETE /api/v1/colleges/qa-college-001/documents/f353d9fe-7fbc-4eaa-becb-b7e396ea61ab`.

## 3. Production Backup & Restore Procedure
- **Backup:** Archive `/var/app/storage/kb` alongside `mysqldump` and Qdrant snapshots on a synchronized schedule.
- **Restore:** Extract the archive into `/var/app/storage/kb` preserving `colleges/<college_pk_id>/<document_id>.pdf` paths and `chown -R appuser:appgroup /var/app/storage/kb`.
