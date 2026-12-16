# Stage 6D — Grounded AI Providers & Citations Evidence

- **AI Provider Architecture:** `ChatService.java` injects `AIProviderFactory` (`@Autowired(required = false)`) and exposes `getActiveAiProviderName()`, unifying `OpenAIProvider`, `GeminiProvider`, and `GroundedFallbackAIProvider` alongside `ChatClient`.
- **Citations:** `PublicCatalogRagService.PublicCitation(title, sourceUrl, institutionSlug, verificationStatus, academicYear)` is derived directly from MySQL `PublicCollegeProfile` and `PublicCollegeFee` records.
- **Verification Labels:** `VERIFIED -> CONFIRMED`, `NEEDS_REVIEW -> AWAITING_VERIFICATION`, `OUTDATED -> OUTDATED`, `NOT_VERIFIED -> UNVERIFIED`, missing fees -> `Unavailable`.
