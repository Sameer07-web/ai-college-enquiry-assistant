# Stage 8C — Isolated Import Verification

- **Pre-Stage-8 Backup:** `C:\Users\moham\DatabaseBackups\college_enquiry_pre_stage8_20261209.sql`
- **SHA-256:** `4A02239C6C58FE7BDAC64782A1852359A689AE26A0F288D8B1E6A1205F47F36D`
- **Isolated Instance:** `mysql-stage8-isolated` (`mysql:8.4.13`, `localhost:3308`), restored from backup (`50` initial `public_colleges`).
- **Test Executed:** `Stage8Batch03ImportTests.importBatch03TelanganaIdempotently`
- **Result:** `1/1` passed (`0` failures, `0` errors), verifying `133` total `public_colleges`, `133` `PENDING_REVIEW`, `0` rejected records, idempotent re-run (`0` duplicate creations), and unchanged tenant `colleges = 0`.
- **Cleanup:** `mysql-stage8-isolated` removed after verification.
