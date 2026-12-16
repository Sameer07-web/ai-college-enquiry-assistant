# Phase 8 PDF Storage Final Approval Report

## 1. Storage Root & Endpoint
- **Storage Root Property:** `app.rag.storage-root` (`/var/app/storage/kb` in `backend/Dockerfile` and `docs/deployment/docker-compose.prod.yml`).
- **Download Endpoint:** `GET /api/v1/colleges/{collegeSlug}/documents/{documentId}/download` ([DocumentController.java](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/src/main/java/com/college/enquiry/controller/DocumentController.java#L58-L69)).

## 2. Live Download & Checksum Evidence
- **Uploaded Document:** `DOC_ID=85758d28-693f-4421-b3fe-762357954a95`
- **Download HTTP Status:** `200` (**PASS**)
- **Original SHA-256:** `044450926E2B60FD628D52BF96EF9239560D9E278F38EDFEB34E7203A0AFF997`
- **Downloaded SHA-256:** `044450926E2B60FD628D52BF96EF9239560D9E278F38EDFEB34E7203A0AFF997`
- **Checksum Match:** **PASS** (`HASH_MATCH=True`)
- **Cleanup:** Test document deleted via `DELETE .../documents/85758d28-693f-4421-b3fe-762357954a95`; temp files removed.
- **Note:** Restarting a separate isolated container instance was not executed in this turn.
