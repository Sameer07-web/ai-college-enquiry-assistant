# Backup and Recovery Guide — AI College Enquiry Assistant

Stateful production data resides in **three persistent stores**:
1. **MySQL 8.4 (`mysql_data`)** — users, colleges, memberships, enquiries, responses, conversations, citations, audit logs, and `SPRING_SESSION`.
2. **Qdrant (`qdrant_data`)** — vector embeddings and `college_pk_id` metadata payloads.
3. **Document Binary Storage (`kb_storage` / `DOC_STORAGE_ROOT`)** — uploaded college PDFs (`colleges/{collegePkId}/{documentId}.pdf`) and student vault PDFs (`students/{userPkId}/{documentId}.pdf`).

---

## 1. Backup Procedures

### 1.1 MySQL 8.4 Logical Backup (Consistent Snapshot)
Run without locking reads for InnoDB tables using `--single-transaction`:
```bash
docker exec college-enquiry-mysql-prod sh -c \
  'mysqldump --single-transaction --routines --triggers -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' \
  | gzip > "backups/mysql_${MYSQL_DATABASE}_$(date +%Y%m%d_%H%M%S).sql.gz"
```

### 1.2 Qdrant Snapshot Backup
Trigger a Qdrant collection snapshot via HTTP API (include `api-key` header if `QDRANT_API_KEY` is configured):
```bash
curl -fsS -X POST "http://127.0.0.1:6333/collections/college_kb_chunks/snapshots" \
  -H "api-key: ${QDRANT_API_KEY}"
```
Download or archive `/qdrant/storage/snapshots/` from `qdrant_data` to off-host encrypted storage.

### 1.3 Document Binary Storage (`kb_storage`)
Archive the `kb_storage` volume (keeping permissions intact):
```bash
docker run --rm -v kb_storage:/source:ro -v "$(pwd)/backups":/backup alpine \
  tar czf "/backup/kb_storage_$(date +%Y%m%d_%H%M%S).tar.gz" -C /source .
```

---

## 2. Recovery Procedures

> **Important:** Stop `backend` before restoring MySQL, Qdrant, or `kb_storage` so in-flight transactions and document ingestion jobs do not diverge.

```bash
docker compose -f docs/deployment/docker-compose.prod.yml stop backend
```

### 2.1 Restore MySQL 8.4
```bash
gunzip -c backups/mysql_college_enquiry_YYYYMMDD_HHMMSS.sql.gz | \
  docker exec -i college-enquiry-mysql-prod sh -c \
  'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"'
```

### 2.2 Restore Document Binaries (`kb_storage`)
```bash
docker run --rm -v kb_storage:/target -v "$(pwd)/backups":/backup alpine \
  sh -c 'rm -rf /target/* && tar xzf /backup/kb_storage_YYYYMMDD_HHMMSS.tar.gz -C /target'
```

### 2.3 Restore Qdrant Vectors (or Re-Index from MySQL + `kb_storage`)
- **Option A (Snapshot Restore):** Restore the Qdrant snapshot via `/collections/college_kb_chunks/snapshots/recover`.
- **Option B (Deterministic Re-Index):** If Qdrant data is lost while MySQL + `kb_storage` are intact, start `backend` with `QDRANT_INIT_SCHEMA=true` and trigger `POST /api/v1/colleges/{collegeSlug}/documents/{documentId}/reprocess` for active `READY` documents to regenerate embeddings from stored PDFs.

### 2.4 Restart & Verify
```bash
docker compose -f docs/deployment/docker-compose.prod.yml start backend
curl -fsS http://127.0.0.1:80/api/v1/health
```
