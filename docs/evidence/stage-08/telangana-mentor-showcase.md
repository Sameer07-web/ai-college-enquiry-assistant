# Telangana Statewide Higher Education Showcase

## Executive Summary
- **Total Public Catalog Institutions:** `133` (`50` Pan-India + `83` new Telangana institutions)
- **Total Telangana Institutions:** `85` (`2` from Batch 01 + `83` from Batch 03)
- **District Coverage:** All `33` districts of Telangana represented
- **Governance:** All `133` institutions are `PENDING_REVIEW` awaiting `PLATFORM_ADMIN` review/approval; none are prematurely exposed as `ACTIVE` or indexed into Qdrant.

## Architecture Highlights
- **Source-Grounded Data:** Every institution carries official website and source provenance (`TGCHE`, `CCETS/DOST`, `JNTUH`, `Osmania University`, `KNRUHS`, `SBTET`, and official university portals).
- **Hybrid MySQL + Qdrant RAG:** Approved (`ACTIVE`) public institutions are retrieved via `PublicCatalogRagService` (`publicCatalogVectorStore`), strictly separated from `TENANT_PRIVATE` documents.
- **Multi-Tenant Isolation:** Tenant `colleges` registry remains `0` and completely isolated from the public catalog.
