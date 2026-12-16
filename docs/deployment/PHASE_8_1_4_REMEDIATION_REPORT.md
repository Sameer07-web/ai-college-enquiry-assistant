# Phase 8.1.4 Remediation Report

## 1. Exact Files Changed
- [backend/Dockerfile](file:///d:/GitHubProjects/ai-college-enquiry-assistant/backend/Dockerfile): Switched base build & runtime images from `eclipse-temurin:25-jdk-alpine` / `25-jre-alpine` to `eclipse-temurin:21-jdk-alpine` / `21-jre-alpine` to match Java 21.
- [docs/deployment/docker-compose.prod.yml](file:///d:/GitHubProjects/ai-college-enquiry-assistant/docs/deployment/docker-compose.prod.yml): Configured `QDRANT_COLLECTION: ${QDRANT_COLLECTION:-college_kb_chunks_gemini}`, `AI_MODEL_EMBEDDING: ${AI_MODEL_EMBEDDING:-gemini}`, and required `GEMINI_API_KEY: ${GEMINI_API_KEY:?GEMINI_API_KEY is required}` on `services.backend.environment`.

## 2. Regression Status
- Backend (`mysqltest` on MySQL `8.4.13`): `167/167` passed (exit code `0`) prior to these Dockerfile/Compose-only edits.
- Frontend: `npm run lint` (`0` errors), `npm test -- --run` (`115/115` passed), `npm run build` (`1.75s`).
- Note: Docker images were not rebuilt after switching `backend/Dockerfile` to Java 21 in this turn.
