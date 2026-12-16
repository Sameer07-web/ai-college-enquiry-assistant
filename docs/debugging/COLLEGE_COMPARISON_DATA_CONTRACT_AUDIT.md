# College Comparison API Contract and Data Integrity Audit

**Date:** 2026-12-16  
**Scope:** Read-only audit of `comparePublicColleges()` in `frontend/src/services/api/studentApi.ts`, `PublicCollegeComparisonItem`, `CollegeComparePage.tsx`, and `PublicCatalogController` (`GET /api/v1/public/colleges/{slug}`).

---

## 1. Executive Summary

`GET /api/v1/public/colleges/{slug}` (handled by `PublicCatalogController#getPublicCollegeDetail`) returns `ApiResponse<PublicCatalogDetail>`, which represents **structured public catalog data** (`public_colleges`, `public_college_profiles`, `public_college_courses`, `public_college_fees`, `public_college_sources`).

By contrast, `PublicCollegeComparisonItem` in `frontend/src/services/api/studentApi.ts` was designed for the **tenant-scoped** `/api/v1/colleges/compare` endpoint (`PublicCollegeController#compareColleges`), which returns **document-indexing metadata** (AI assistant name, indexed PDF counts by category, and PDF document highlights).

Because `PublicCatalogDetail` has a different schema:
- **Genuinely unavailable in `PublicCatalogDetail`:** `assistantName`, `totalIndexedDocuments`, `admissionsDocumentsCount`, `scholarshipsDocumentsCount`, `hostelDocumentsCount`, `coursesHighlights`, `feesHighlights`, and `updatedAt`.
- **Available in `PublicCatalogDetail` but mapped inaccurately in `studentApi.ts`:**
  - `fees` is **not** a top-level field on `PublicCatalogDetail` — fees are nested inside each `CourseDto.fees` (`courses[].fees[]`). As a result, `d.fees?.length ?? 0` in `studentApi.ts` always evaluates to `0`, even when courses have fee records.
  - `courses.length` is the count of structured `CourseDto` records, not indexed PDF documents, and `totalIndexedDocuments` is computed as `(d.courses?.length ?? 0) + (d.fees?.length ?? 0)`.

---

## 2. Actual Backend DTO Definitions

From `backend/src/main/java/com/college/enquiry/controller/PublicCatalogController.java`:

```java
public record PublicCatalogDetail(
        String slug,
        String name,
        String status,
        String officialWebsite,
        String state,
        String district,
        String city,
        String address,
        String institutionType,
        String affiliatedUniversity,
        String accreditation,
        String verificationStatus,
        List<CourseDto> courses,
        List<SourceDto> sources
) {
}

public record CourseDto(
        String courseName,
        String degree,
        String branch,
        String duration,
        String eligibility,
        Integer intake,
        String verificationStatus,
        List<FeeDto> fees
) {
}

public record FeeDto(
        String feeCategory,
        BigDecimal tuitionFee,
        BigDecimal hostelFee,
        String currency,
        String academicYear,
        String verificationStatus,
        String sourceUrl
) {
}

public record SourceDto(
        String sourceUrl,
        String sourceType,
        LocalDate dateCollected,
        Instant lastVerifiedAt,
        String verificationStatus
) {
}
```

---

## 3. Investigation Findings (Questions 1–8)

1. **What fields does `GET /api/v1/public/colleges/{slug}` actually return?**  
   `slug`, `name`, `status`, `officialWebsite`, `state`, `district`, `city`, `address`, `institutionType`, `affiliatedUniversity`, `accreditation`, `verificationStatus`, `courses` (`List<CourseDto>`), and `sources` (`List<SourceDto>`).
2. **Does the response include `assistantName`?**  
   **No.** `PublicCatalogDetail` has no `assistantName` field.
3. **Does it include indexed document counts?**  
   **No.** It returns structured `courses` and `sources`, not tenant-indexed PDF document counts.
4. **Does it include courses and fees?**  
   **Yes, nested.** `courses` is `List<CourseDto>`, and each `CourseDto` contains `fees: List<FeeDto>` (with `feeCategory`, `tuitionFee`, `hostelFee`, `currency`, `academicYear`, `verificationStatus`, `sourceUrl`). There is no top-level `fees` array.
5. **Does it include document highlights?**  
   **No.** There are no `coursesHighlights` or `feesHighlights` (`PublicCollegeDocumentSection[]`) in `PublicCatalogDetail`.
6. **Can public endpoints legitimately supply the information expected by `PublicCollegeComparisonItem`?**  
   **Partially.** `PublicCatalogController` can supply `slug`, `name`, `status`, structured `courses`, nested `fees`, and `sources` (and `lastVerifiedAt` on sources). It cannot supply tenant-specific `assistantName` or tenant-indexed PDF document counts/highlights without querying tenant tables (`colleges`, `documents`), which would violate tenant isolation for public catalog records.
7. **Every field currently replaced by a hardcoded default or empty array in `comparePublicColleges()` (`studentApi.ts`):**
   - `assistantName`: hardcoded `'AI Admission Assistant'`
   - `admissionsDocumentsCount`: hardcoded `0`
   - `scholarshipsDocumentsCount`: hardcoded `0`
   - `hostelDocumentsCount`: hardcoded `0`
   - `coursesHighlights`: hardcoded `[]`
   - `feesHighlights`: hardcoded `[]`
   - `updatedAt`: `d.updatedAt ?? ''` (always `''` because `PublicCatalogDetail` has no `updatedAt` field)
   - `feesDocumentsCount`: `d.fees?.length ?? 0` (always `0` because `fees` is nested under `courses[].fees`, not top-level `d.fees`)
8. **Are these fields genuinely unavailable, or is the frontend mapping incomplete?**  
   - **Genuinely unavailable** in `PublicCatalogDetail`: `assistantName`, `totalIndexedDocuments`, `admissionsDocumentsCount`, `scholarshipsDocumentsCount`, `hostelDocumentsCount`, `coursesHighlights`, `feesHighlights`, and top-level `updatedAt`.
   - **Incomplete/incorrect frontend mapping**: `feesDocumentsCount` reads `d.fees?.length` instead of summing `course.fees?.length` across `d.courses`, and `coursesDocumentsCount` / `totalIndexedDocuments` conflate structured course/fee records with indexed PDF documents.

---

## 4. Field-by-Field Mapping Table

| `PublicCollegeComparisonItem` Field | Type | Current `studentApi.ts` Mapping | `PublicCatalogDetail` Source | Status |
| :--- | :--- | :--- | :--- | :--- |
| `collegeId` | `string` | `d.slug` | `slug` | **Exact match** |
| `name` | `string` | `d.name` | `name` | **Exact match** |
| `status` | `string` | `d.status` | `status` | **Exact match** |
| `assistantName` | `string` | `'AI Admission Assistant'` | *Not present* | **Hardcoded default (unavailable)** |
| `totalIndexedDocuments` | `number` | `(d.courses?.length ?? 0) + (d.fees?.length ?? 0)` | *Not present* | **Synthetic count (`d.fees` always undefined)** |
| `coursesDocumentsCount` | `number` | `d.courses?.length ?? 0` | `courses.length` | **Mapped from structured courses** |
| `feesDocumentsCount` | `number` | `d.fees?.length ?? 0` | `courses[].fees.length` | **Broken mapping (top-level `d.fees` does not exist)** |
| `admissionsDocumentsCount` | `number` | `0` | *Not present* | **Hardcoded `0` (unavailable)** |
| `scholarshipsDocumentsCount` | `number` | `0` | *Not present* | **Hardcoded `0` (unavailable)** |
| `hostelDocumentsCount` | `number` | `0` | *Not present* | **Hardcoded `0` (unavailable)** |
| `coursesHighlights` | `PublicCollegeDocumentSection[]` | `[]` | *Not present* | **Hardcoded `[]` (unavailable)** |
| `feesHighlights` | `PublicCollegeDocumentSection[]` | `[]` | *Not present* | **Hardcoded `[]` (unavailable)** |
| `updatedAt` | `string` | `d.updatedAt ?? ''` | *Not present* | **Always `''` (unavailable)** |
