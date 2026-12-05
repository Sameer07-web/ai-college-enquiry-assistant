# Phase 5 — Security Review

**Project:** AI College Enquiry Assistant  
**Milestone:** Phase 5 — Document Management & RAG Knowledge Base  
**Date:** 2026-12-04  

---

## 1. Document Ingestion & Storage Security

- **File Validation (`H-01`):** `PdfDocumentProcessor.validateAndExtract()` checks non-empty file, size limit (`10 MB` default via `app.rag.max-file-size-bytes` and `spring.servlet.multipart.max-file-size`), sanitizes filenames, verifies `.pdf` / `application/pdf`, checks `%PDF-` magic bytes, and rejects encrypted/corrupt/empty-text PDFs with `400 Bad Request`.
- **Tenant-Isolated Storage & Safe Downloads (`H-04`):** `DocumentStorageService` stores binaries strictly under `colleges/{collegePkId}/{documentId}.pdf` with canonical path normalization checks (`resolved.startsWith(rootDirectory)`). `DocumentController.downloadDocument()` enforces active institutional membership and returns `X-Content-Type-Options: nosniff` + `Content-Disposition: attachment`.
- **Role Enforcement (`F-07`):** Only `COLLEGE_ADMIN` with an `ACTIVE` `CollegeMembership` in `{collegeSlug}` can upload, reprocess, or delete that college's knowledge-base documents (`403 Forbidden` for students, cross-tenant admins, and `COLLEGE_STAFF` mutations).

---

## 2. RAG Tenant Isolation (`D-07`, `I-04`, `I-05`)

- **Membership-Derived Student Context:** `POST /api/v1/chat/query` accepts only `question` and optional `conversationId` (`ChatQueryRequest` intentionally omits `collegeId`), deriving the college strictly from the authenticated user's active membership. `POST /api/v1/colleges/{collegeSlug}/chat/query` rejects users without an active membership for `{collegeSlug}` with `403 Forbidden`.
- **Mandatory Vector Filter & Type Symmetry:** `TenantVectorStoreService` throws `IllegalStateException` if `collegePkId` is null/non-positive, stores `college_pk_id` consistently as a canonical string, and passes `college_pk_id == '<pk>'` to Spring AI's `QuestionAnswerAdvisor`. During live Qdrant testing, type mismatch between `Long` payload storage and integer filter literals was caught and fixed so Qdrant `QdrantFilterExpressionConverter` evaluates keyword equality deterministically.
- **Database Citation Verification:** `ChatService.validateRetrievedCitations()` cross-checks every vector returned by `QuestionAnswerAdvisor` against MySQL `DocumentChunkEntity` scoped by `college.getId()` before persisting or returning any citation.

---

## 3. Prompt Injection, Rate Limiting & Privacy Controls

- **Prompt & Template Sanitization:** `ChatService.sanitizePromptInput()` replaces `{`, `}`, `<`, `>` in user questions before passing them to `QuestionAnswerAdvisor`'s `PromptTemplate`, preventing StringTemplate (`ST4`) injection errors and delimiter breakout.
- **Abuse & Rate Limiting:** `ChatService` rate-limits AI chat queries (default 5 requests per 60s per user → `429 Too Many Requests`). `ConversationService` rate-limits conversation deletions (10 per 60s per user) and enforces `(conversationId, userId)` / `(messageId, userId)` ownership on all history and feedback endpoints.
- **XSS Prevention:** All React chat responses, citations, and history views render strictly via JSX text nodes without `dangerouslySetInnerHTML`.
- **Credential & Config Safety:** `RagConfigValidator` fails fast if `QDRANT_HOST` or `AI_API_KEY` are missing when strict RAG validation is enabled (`application.yaml` production defaults), while keeping API keys externalized via environment variables.
