# Stage 6E — Security & Failure Resilience Evidence

- **Public/Private Isolation:** `PublicCatalogRagService` filters `PUBLIC_CATALOG` and `ACTIVE` status server-side; `PENDING_REVIEW` and `INACTIVE` institutions return `found=false` and `0` indexed chunks.
- **Prompt-Injection Protection:** `sanitizeUntrustedText(...)` redacts instruction-override phrases (`[REDACTED]`) before indexing or prompt assembly.
- **Tests (`PublicCatalogRagTests`):** `3/3` passed (`excludesPendingAndInactiveInstitutionsFromRetrievalAndIndexing`, `indexesActiveInstitutionWithDeterministicIdsAndCleansUpOnDeactivation`, `distinguishesVerifiedNeedsReviewOutdatedAndMissingFeesAndSanitizesPromptInjection`).
