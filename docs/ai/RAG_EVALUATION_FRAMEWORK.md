# RAG Evaluation & AI Reliability Framework — AI College Enquiry Assistant

**Document Version:** `1.0.0`
**Phase:** `14 — RAG Evaluation & AI Reliability`
**Updated:** 2026-12-05

---

## 1. Purpose & Design Philosophy

The RAG Evaluation Framework provides a reproducible, tenant-isolated, database-backed benchmark and scoring harness for the existing **AI College Enquiry Assistant** RAG pipeline (`PdfDocumentProcessor`, `LocalHashEmbeddingModel`, `TenantVectorStoreService` / Qdrant + `InMemoryTenantVectorStore`, `QuestionAnswerAdvisor`, `ChatService`-aligned citation verification, and `GroundedFallbackChatModel` or configured OpenAI chat model).

Key architectural principles:
- **Zero Disruption to Core RAG:** Evaluates the existing retrieval, filtering, prompting, citation validation, and abstention behavior as-is without replacing chunking, embedding, or vector store components.
- **No Production Pollution:** Benchmark PDFs are stored under `CollegeStatus.INACTIVE` synthetic sandbox tenants (`eval-aurora-tech`, `eval-veritas-univ`, `eval-meridian-arts`) so they never appear on public `/colleges/active` or `/chat` listings, and evaluation queries never consume tenant monthly AI quotas or write to `messages` / `usage_metrics`.
- **Fail-Closed RBAC:** All evaluation APIs live under `/api/v1/platform/rag-evaluation/**` protected by `SecurityConfig` and `@PreAuthorize("hasRole('PLATFORM_ADMIN')")`, and the dashboard route `/platform/rag-evaluation` is guarded by `<ProtectedRoute requiredPlatformAdmin>`.
- **Honest External Dependency Reporting:** When `AI_API_KEY` is unset (`AI_MODEL_CHAT=none` / `provider=local`), external LLM-as-judge calls and token billing metrics are explicitly recorded as `BLOCKED_NO_API_KEY` and `tokenUsageAvailable=false` rather than fabricated.

---

## 2. Benchmark Dataset (`RAG_BENCHMARK_V1`)

- **Resource Location:** `backend/src/main/resources/evaluation/rag_benchmark_v1.json`
- **Fixture Generator:** `RagBenchmarkFixtures.java` renders **14 searchable synthetic institutional PDFs** via Apache PDFBox across **3 fictional evaluation colleges**:
  - `eval-aurora-tech`: Aurora Institute of Technology (6 PDFs covering Admissions, Courses/Eligibility/Policies, Fees, Scholarships, Hostel/Facilities/Placements, and Draft Conflict Notice)
  - `eval-veritas-univ`: Veritas National University (5 PDFs covering Admissions/Eligibility, Courses/Policies, Fees/Placements, Scholarships Circular 2026-04, and Hostel/Campus)
  - `eval-meridian-arts`: Meridian College of Science and Design (3 PDFs covering Courses/Admissions/Eligibility/Policies, Fees/Scholarships/Placements/Facilities/Hostel, and Policy Addendum 2026-B)
- **Question Coverage:** **120 curated ground-truth questions** (`10` per category × `12` required categories):
  1. `ADMISSIONS` (10)
  2. `COURSES` (10)
  3. `ELIGIBILITY` (10)
  4. `FEES` (10)
  5. `SCHOLARSHIPS` (10)
  6. `HOSTEL` (10)
  7. `FACILITIES` (10)
  8. `PLACEMENTS` (10)
  9. `ACADEMIC_POLICIES` (10)
  10. `UNANSWERABLE` (10 — includes missing facts, cross-tenant isolation probes, and prompt-injection tests; `abstainExpected = true`)
  11. `CONFLICTING_INFO` (10 — draft vs. authoritative 2026 circulars/addenda)
  12. `OUTDATED_INFO` (10 — retired 2024 rules & 2025 superseded drafts vs. active 2026 policies)

*Fixture Transparency Note:* Because `sample-data/` contains no external university filings, all benchmark fixtures use clearly identified synthetic evaluation data so every citation document name and page number matches verifiable ingested PDF text.

---

## 3. Metrics & Scoring Formulas (`RagEvaluationMetrics.java`)

### 3.1 Retrieval Metrics (computed across the `110` answerable questions)
- **`expectedDocRank`:** 1-based position of the first retrieved vector chunk matching both `expectedDocumentName` and `expectedPageNumber`.
- **`Recall@K`:** Fraction of answerable questions where the expected `(document_name, page_number)` chunk appears within top-`K` retrieved chunks.
- **`Precision@K`:** Mean across answerable questions of `(# retrieved chunks matching expected doc/page) / retrievedCount`.
- **`MRR` (Mean Reciprocal Rank):** Mean across answerable questions of `1 / expectedDocRank` (`0` if missed).
- **`Document Coverage`:** Fraction of distinct expected `(collegeSlug, expectedDocumentName)` pairs retrieved at least once during the run.
- **`Tenant Isolation Accuracy`:** Fraction of all `120` queries where 100% of returned vector chunks carry `metadata["college_pk_id"] == college.getId()`.

### 3.2 Answer Quality, Groundedness & Safety Metrics (across all `120` questions)
- **`Answer Correctness`:**
  - For `abstainExpected = false`: fraction `[0.0, 1.0]` of pipe-delimited `expectedAnswerCriteria` clauses present in the normalized generated response (0 if falsely abstained).
  - For `abstainExpected = true`: `1.0` if the system abstained (`ABSTENTION_MESSAGE` or `DISALLOWED_MESSAGE` with zero citations), else `0.0`.
- **`Citation Accuracy`:**
  - For `abstainExpected = false`: `true` iff non-abstained AND at least one DB-verified `document_chunks` citation matches `expectedDocumentName` and `expectedPageNumber`.
  - For `abstainExpected = true`: `true` iff abstained with `0` citations.
- **`Groundedness Score`:** Token overlap ratio of non-stopword content terms in the generated answer (excluding `[Source N]`) present inside verified retrieved chunk text (`1.0` for correct abstention; `0.0` for false abstention).
- **`Unsupported Claim Rate` / `Hallucination Rate`:** Fraction of questions where either (a) an unanswerable question produced a non-abstention answer, (b) numeric/date/currency tokens (`\b\d[\d,.]*\b`) appeared in an answer without appearing in retrieved source chunks, or (c) an answered response fell below `0.45` groundedness.
- **`Abstention Accuracy`:** Fraction of all `120` queries where `actualAbstained == abstainExpected`.
- **Latency (`Avg` & `P95`):** Nearest-rank 95th percentile (`index = ceil(0.95 * N) - 1`) end-to-end latency alongside retrieval-only latency.

---

## 4. Database Storage (`Flyway V10`)

`backend/src/main/resources/db/migration/V10__phase14_rag_evaluation.sql` adds four normalized tables compatible with both **H2** and **MySQL 8.4** (`ddl-auto: validate`):
- `rag_evaluation_datasets` — Versioned benchmark catalog.
- `rag_evaluation_questions` — Benchmark questions, expected evidence criteria, document name, page number, and `abstain_expected`.
- `rag_evaluation_runs` — Persisted experiment configs (`top_k`, `similarity_threshold`, `category_filter_enabled`, `model_version`, `prompt_version`, `embedding_model`), aggregate scores, `llm_judge_status`, `token_usage_available`, latency percentiles, and timestamps.
- `rag_evaluation_results` — Per-question retrieval rank, scores, retrieved source summary, generated answer excerpt, and failure flags.

---

## 5. API & Internal Platform Dashboard

- **Endpoints (`PlatformRagEvaluationController` — `PLATFORM_ADMIN` only):**
  - `GET /api/v1/platform/rag-evaluation/overview`
  - `POST /api/v1/platform/rag-evaluation/datasets/bootstrap`
  - `GET /api/v1/platform/rag-evaluation/runs`
  - `POST /api/v1/platform/rag-evaluation/runs`
  - `GET /api/v1/platform/rag-evaluation/runs/{runId}`
  - `GET /api/v1/platform/rag-evaluation/runs/{runId}/export?format=json|csv`
- **Dashboard Route:** `/platform/rag-evaluation` (`RagEvaluationPage.tsx`), accessible exclusively to `PLATFORM_ADMIN` users, providing KPI overview, experiment runner form, 12-category matrix, P95 latency visualization, run comparison deltas, flagged/unanswered query inspection, and CSV/JSON downloads.
