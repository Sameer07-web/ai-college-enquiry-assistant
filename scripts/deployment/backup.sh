#!/usr/bin/env bash
set -euo pipefail

# Production backup script for MySQL 8.4, Qdrant, and PDF kb_storage.
# Never prints secrets. Fails on any non-zero exit code.

ENV_FILE="${ENV_FILE:-.env.production}"
if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/college-enquiry}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_DIR="${BACKUP_ROOT}/${TIMESTAMP}"

if [[ -e "$BACKUP_DIR" ]]; then
  echo "ERROR: Backup directory already exists: $BACKUP_DIR" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

echo "1. Backing up MySQL (${MYSQL_DATABASE:?MYSQL_DATABASE is required})..."
docker exec college-enquiry-mysql-prod sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers "$MYSQL_DATABASE"' \
  | gzip -c > "${BACKUP_DIR}/mysql.sql.gz"

echo "2. Creating Qdrant snapshot..."
QDRANT_COLLECTION="${QDRANT_COLLECTION:-college_kb_chunks_gemini}"
SNAP_JSON="$(curl -fsS -X POST "http://127.0.0.1:6333/collections/${QDRANT_COLLECTION}/snapshots")"
SNAP_NAME="$(printf '%s' "$SNAP_JSON" | sed -n 's/.*"name":"\([^"]*\)".*/\1/p')"
if [[ -z "$SNAP_NAME" ]]; then
  echo "ERROR: Failed to parse Qdrant snapshot name" >&2
  exit 1
fi
curl -fsS "http://127.0.0.1:6333/collections/${QDRANT_COLLECTION}/snapshots/${SNAP_NAME}" -o "${BACKUP_DIR}/qdrant-${QDRANT_COLLECTION}.snapshot"

echo "3. Backing up PDF storage volume (kb_storage)..."
docker run --rm -v kb_storage:/source:ro -v "${BACKUP_DIR}:/backup" alpine:3.20 \
  tar -czf /backup/kb_storage.tar.gz -C /source .

echo "4. Writing SHA-256 manifest..."
(
  cd "$BACKUP_DIR"
  sha256sum mysql.sql.gz "qdrant-${QDRANT_COLLECTION}.snapshot" kb_storage.tar.gz > SHA256SUMS
)
sha256sum -c "${BACKUP_DIR}/SHA256SUMS" --status

echo "5. Retention cleanup (preserving at least 1 backup)..."
TOTAL_BACKUPS="$(find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d | wc -l)"
if [[ "$TOTAL_BACKUPS" -gt 1 ]]; then
  find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -mtime "+${RETENTION_DAYS}" | head -n $((TOTAL_BACKUPS - 1)) | xargs -r rm -rf
fi

echo "Backup completed successfully: ${BACKUP_DIR}"
