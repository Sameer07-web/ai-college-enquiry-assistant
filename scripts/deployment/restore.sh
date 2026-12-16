#!/usr/bin/env bash
set -euo pipefail

# Isolated backup verification & restore script.
# Requires explicit BACKUP_DIR argument. Never modifies production without confirmation.

BACKUP_DIR="${1:-}"
if [[ -z "$BACKUP_DIR" || ! -d "$BACKUP_DIR" ]]; then
  echo "Usage: $0 <backup-directory>" >&2
  exit 1
fi

echo "1. Verifying SHA-256 checksums in ${BACKUP_DIR}..."
(
  cd "$BACKUP_DIR"
  sha256sum -c SHA256SUMS
)

echo "2. Verifying gzip & tar archive integrity..."
gzip -t "${BACKUP_DIR}/mysql.sql.gz"
tar -tzf "${BACKUP_DIR}/kb_storage.tar.gz" >/dev/null

echo "Backup archive verification PASSED for ${BACKUP_DIR}."
