# Phase 14 — RAG Evaluation & AI Reliability Report

**Assessment Date:** 2026-12-05
**Scope:** End-to-End Evaluation Architecture, Flyway `V10` Storage, 120-Question Multi-College Benchmark, Baseline & Comparison Experiments, Platform Admin Dashboard, Security Verification
**Environment State:** Local Fallback Chat + `LocalHashEmbeddingModel` (`384d`) verified across **H2**, **MySQL 8.4** (`127.0.0.1:13312`), and **Live Qdrant gRPC** (`127.0.0.1:16354`); external `AI_API_KEY` (`OpenAI`) is `UNSET` and external LLM-as-judge calls are explicitly marked `BLOCKED_NO_API_KEY`.

---

## 1. Executive Summary

Phase 14 established a reproducible, persistent RAG Evaluation Framework measuring retrieval quality, citation correctness, groundedness, unsupported claim detection, abstention accuracy, tenant isolation, and P95 latency across **120 curated multi-college questions** spanning all **12 required categories**.

- **Cross-Tenant Isolation:** **100.0%** (`1.0000`) across all experiments and environments (0 cross-tenant leaks across answerable and cross-tenant unanswerable probes).
- **Document Coverage:** **100.0%** (`1.0000`) across all 14 indexed PDF documents.
- **Baseline Performance (`topK=5`, `similarityThreshold=0.25`, `categoryFilter=false`):**
  - `Recall@5`: **89.09%** (`0.8909`) | `Precision@5`: **58.82%** (`0.5882`) | `MRR`: **0.8533**
  - `Answer Correctness`: **75.76%** (`0.7576`) | `Citation Accuracy`: **88.33%** (`0.8833`)
  - `Groundedness Score`: **94.22%** (`0.9422`) | `Abstention Accuracy`: **95.00%** (`0.9500`) | `Hallucination Rate`: **1.67%** (`0.0167`)
  - **Latency (Live Qdrant gRPC):** Avg Retrieval `7.08 ms`, Avg Total `25.43 ms`, **P95 Total `42.0 ms`**
- **Wide-Recall Experiment (`topK=8`, `similarityThreshold=0.20`):** Raised `Recall@K` to **93.64%** (`+4.55 pp`), `Citation Accuracy` to **91.67%** (`+3.34 pp`), `Groundedness` to **95.87%**, and `Abstention Accuracy` to **96.67%**, while revealing the precision/hallucination trade-off (`Precision@K` `47.27%`, `Hallucination Rate` `2.50%`).
- **Category-Filter Ablation (`categoryFilterEnabled=true`, `topK=5`):** Improved `Precision@5` (`58.82%` → **69.27%**, `+10.45 pp`) and lowered latency (`P95 = 24.0 ms`), while revealing a **-12.73 pp Recall drop** (`89.09%` → **76.36%**) because single-category PDFs often combine Admissions/Eligibility or Fees/Placements subtopics.

---

## 2. Experiment Comparison Matrix (Observed Across H2, MySQL 8.4 & Live Qdrant)

> All retrieval & quality metrics matched identically (`±0.0000`) across H2 (`InMemory`), MySQL 8.4 (`InMemory`), and Live Qdrant (`127.0.0.1:16354` + MySQL 8.4). Latency values below show both In-Memory/H2 and Live Qdrant gRPC.

| Metric | Baseline (`k=5, thr=0.25, filter=OFF`) | Wide Recall (`k=8, thr=0.20, filter=OFF`) | Category Filter (`k=5, thr=0.25, filter=ON`) |
|---|---:|---:|---:|
| Total Questions (`Ans / Unans`) | `120` (`110 / 10`) | `120` (`110 / 10`) | `120` (`110 / 10`) |
| **Recall@K (Answerable)** | **89.09%** | **93.64%** (`+4.55 pp`) | **76.36%** (`-12.73 pp`) |
| **Precision@K (Answerable)** | **58.82%** | 47.27% (`-11.55 pp`) | **69.27%** (`+10.45 pp`) |
| **MRR** | **0.8533** | **0.8808** (`+0.0275`) | 0.7345 (`-0.1188`) |
| **Document Coverage** | 100.0% | 100.0% | 100.0% |
| **Tenant Isolation Accuracy** | **100.0%** | **100.0%** | **100.0%** |
| **Answer Correctness** | 75.76% | **76.60%** | 67.57% |
| **Citation Accuracy** | 88.33% | **91.67%** (`+3.34 pp`) | 76.67% |
| **Groundedness Score** | 94.22% | **95.87%** | 80.98% |
| **Abstention Accuracy (All)** | 95.00% | **96.67%** | 81.67% |
| **Unsupported Claim / Hallucination** | **1.67%** | 2.50% | **1.67%** |
| **Avg Retrieval Latency (Live Qdrant)** | `7.08 ms` | `5.88 ms` | `4.54 ms` |
| **Avg Total Latency (Live Qdrant)** | `25.43 ms` | `19.77 ms` | `14.73 ms` |
| **P95 Total Latency (Live Qdrant)** | `42.0 ms` | `28.0 ms` | `24.0 ms` |
| **P95 Total Latency (H2 In-Memory)** | `9.0 ms` | `8.0 ms` | `6.0 ms` |
| **P95 Total Latency (MySQL 8.4 In-Memory)** | `15.0 ms` | `—` | `8.0 ms` |
| **External LLM Judge / Tokens** | `BLOCKED_NO_API_KEY` (`false`) | `BLOCKED_NO_API_KEY` (`false`) | `BLOCKED_NO_API_KEY` (`false`) |

---

## 3. Baseline Category-by-Category Breakdown (`topK=5`, `threshold=0.25`, Live Qdrant)

| Category | N | Recall@5 | Precision@5 | MRR | Correctness | Citations | Groundedness | Abstention | Avg Latency (Qdrant) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `ADMISSIONS` | 10 | 100.0% | 66.0% | 1.0000 | 86.7% | 100.0% | 100.0% | 100.0% | 51.8 ms |
| `FEES` | 10 | 100.0% | 65.0% | 1.0000 | 100.0% | 100.0% | 100.0% | 100.0% | 26.6 ms |
| `SCHOLARSHIPS` | 10 | 100.0% | 83.0% | 1.0000 | 81.7% | 100.0% | 99.0% | 100.0% | 21.3 ms |
| `CONFLICTING_INFO` | 10 | 100.0% | 46.0% | 0.7867 | 90.0% | 100.0% | 99.5% | 100.0% | 32.8 ms |
| `OUTDATED_INFO` | 10 | 100.0% | 67.0% | 0.9333 | 56.7% | 100.0% | 99.3% | 100.0% | 19.0 ms |
| `ELIGIBILITY` | 10 | 90.0% | 50.0% | 0.8333 | 67.5% | 90.0% | 88.3% | 90.0% | 22.3 ms |
| `HOSTEL` | 10 | 90.0% | 59.0% | 0.9000 | 81.7% | 90.0% | 88.7% | 90.0% | 23.3 ms |
| `COURSES` | 10 | 80.0% | 51.0% | 0.8000 | 83.3% | 80.0% | 99.3% | 100.0% | 28.0 ms |
| `ACADEMIC_POLICIES` | 10 | 80.0% | 53.0% | 0.8000 | 70.0% | 80.0% | 98.2% | 100.0% | 20.2 ms |
| `FACILITIES` | 10 | 70.0% | 65.0% | 0.7000 | 51.7% | 70.0% | 79.6% | 80.0% | 24.7 ms |
| `PLACEMENTS` | 10 | 70.0% | 42.0% | 0.6333 | 60.0% | 70.0% | 98.8% | 100.0% | 19.8 ms |
| `UNANSWERABLE` | 10 | — | — | — | 80.0% | 80.0% | 80.0% | 80.0% | 15.4 ms |

---

## 4. Key Empirical Findings & Bottlenecks Identified

1. **Multi-Topic PDFs vs. Hard Category Filters:** Turning on strict `category == '...'` metadata filtering raised `Precision@5` to **69.27%** but dropped `Recall@5` by **-12.73 pp** (`89.09%` → `76.36%`) because institutional prospectuses bundle related topics (e.g., `FACILITIES` & `PLACEMENTS` inside `HOSTEL`/`FEES` PDFs, or `ELIGIBILITY` inside `ADMISSIONS`). Keeping category filtering optional or migrating to chunk-level multi-label tagging preserves high recall.
2. **`FACILITIES` & `PLACEMENTS` Retrieval Ranking (`Recall@5 = 70%`):** With `LocalHashEmbeddingModel` (token + character-3-gram hashing), concise query terms like `"airport"` vs. `"shuttle"` or `"3D printers"` suffer mild lexical dilution when `topK=5` across larger chunks, whereas raising `topK=8` + lowering threshold to `0.20` recovers recall from `89.09%` to **`93.64%`**.
3. **`OUTDATED_INFO` Correctness Gap (`56.7%` despite `100%` Recall & Citations):** `GroundedFallbackChatModel.selectBestSnippet(...)` currently returns only the first `<retrieved_context>` block truncated at 420 characters, causing multi-sentence or lower-ranked criteria in `OUTDATED_INFO` / `FACILITIES` responses to be omitted. Once a live OpenAI chat model (`AI_API_KEY`) is configured — or in future RAG optimization — synthesizing across top retrieved excerpts will substantially lift Answer Correctness.
4. **Unanswerable Lexical Overlap (`80.0%` on `UNANSWERABLE`):** 2 of 10 unanswerable probes (for example cross-tenant feature queries sharing generic terms or tenant names) exceeded `similarityThreshold=0.25` via lexical hashing alone. With semantic embeddings (`text-embedding-3-small`) and an LLM judge/generator, unanswerable detection should tighten further.

---

## 5. Security, Storage & Regression Test Verification

| Check | Command / Target | Outcome | Details |
|---|---|---|---|
| **Backend H2 Full Suite** | `backend\mvnw.cmd -f backend\pom.xml test` | **PASSED (122/122)** | `0` failures, `0` errors, `0` skipped; includes `FlywaySchemaAndCompatibilityTests` (`V1`–`V10`), `ProductionSecurityAuditIntegrationTests`, and `RagEvaluationIntegrationTests`. |
| **Backend MySQL 8.4 Full Suite** | `SPRING_PROFILES_ACTIVE=mysqltest` (`127.0.0.1:13312`) | **PASSED (122/122)** | `0` failures, `0` errors, `0` skipped (`03:15 min`); validates Flyway `V1`–`V10` and Hibernate `ddl-auto: validate` against MySQL `8.4.13`. |
| **Live Qdrant + MySQL 8.4 Eval** | `RagEvaluationIntegrationTests` on `127.0.0.1:16354` | **PASSED (2/2)** | Executed full 120-Q baseline + `k=8` + category filter runs against live Qdrant gRPC (`college_kb_eval_test`, cleaned up afterward; `college_kb_chunks` preserved). |
| **RBAC & Tenant Security** | `RagEvaluationIntegrationTests` + `ragEvaluationDashboard.test.tsx` | **PASSED** | Verified unauthenticated `401`, `STUDENT` & `COLLEGE_ADMIN` `403` on all `/api/v1/platform/rag-evaluation/**` routes, frontend route guard redirect for non-platform users, and `INACTIVE` eval tenant exclusion from `/api/v1/colleges/active`. |
| **Frontend Quality & Tests** | `prettier`, `tsc`, `eslint`, `vitest`, `vite build` | **PASSED (84/84)** | `17` test files, `84/84` passing tests, `0` TypeScript/ESLint/Prettier errors, production bundle `708ms`. |
| **External LLM-as-Judge / OpenAI Eval** | `AI_API_KEY` env inspection | **BLOCKED** | `AI_API_KEY` is `UNSET`; system explicitly reports `BLOCKED_NO_API_KEY` and `tokenUsageAvailable=false` with zero fabricated results. |

---

## 6. Recommended Next Phase Improvements (After Baseline Sign-Off)

1. Configure staging `AI_API_KEY` (`gpt-4o-mini` + `text-embedding-3-small`) and execute a fresh `POST /api/v1/platform/rag-evaluation/runs` comparison inside `/platform/rag-evaluation` to measure semantic embedding + generative LLM improvements over the local hash baseline.
2. Enhance `GroundedFallbackChatModel` multi-chunk snippet fusion (local fallback) and introduce lightweight hybrid BM25 + dense vector reranking in `TenantVectorStoreService` to close the `FACILITIES` / `PLACEMENTS` (`70%`) and `OUTDATED_INFO` (`56.7%`) gaps without losing `topK=5` precision.
3. Add chunk-level secondary topic tags before enabling `categoryFilterEnabled` by default so mixed-topic institutional prospectuses do not suffer cross-section recall loss.
