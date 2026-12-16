# Stage 6B — Persistent Qdrant Integration Evidence

- **Environment:** Docker `29.10.1`, Qdrant (`localhost:6333`), `LocalHashEmbeddingModel` (`384` dimensions, `Cosine` similarity).
- **Application Integration:** `PublicCatalogRagService` injects `ObjectProvider<VectorStore>` (`@Autowired`) and persists/deletes deterministic SHA-256 point IDs (`deterministicPointId(slug, key)`) with `scope = "PUBLIC_CATALOG"`.
- **Live Qdrant Disposable Collection Test (`public_catalog_stage6b_test`):**
  - `AFTER_UPSERT=1` (idempotent upsert twice)
  - `SCROLL_MATCH=1` (`scope == "PUBLIC_CATALOG"`)
  - `AFTER_DELETE=0` (deactivation cleanup)
  - Disposable collection deleted cleanly; existing tenant collections untouched.
