# Phase 8 Docker PDF Persistence Report

## 1. Test Summary
- **Image:** `deployment-backend:latest` (Java 21, `appuser`)
- **Isolated Volume:** `phase8_pdf_persist_test_vol` -> `/var/app/storage/kb`
- **Container 1 Write & Hash:** `5758212b1f9845914a11a7358e37db90be8bedee88a8740229a9c8f9dc196f3c  /var/app/storage/kb/colleges/1/test-persist.pdf`
- **Container 2 (Recreated) Read & Hash:** `5758212b1f9845914a11a7358e37db90be8bedee88a8740229a9c8f9dc196f3c  /var/app/storage/kb/colleges/1/test-persist.pdf`
- **Result:** **PASS** (`MATCH=True`)
- **Cleanup:** Removed `phase8_pdf_persist_test_vol` (`docker volume rm`); original production/local storage and database untouched.
