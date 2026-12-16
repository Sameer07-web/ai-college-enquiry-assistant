# College Comparison Fallback Security & Correctness Audit

## 1. Findings
1. **Is `/api/v1/colleges/compare` tenant-table-backed?** Yes — `PublicCollegeController` queries the tenant `colleges` table (containing only `qa-college-001`), not `public_colleges`.
2. **Can production execution reach this fallback?** Yes — if any selected slug in `Promise.all` fails on `/public/colleges/{slug}`, the `catch` block falls back to `/colleges/compare`, reintroducing the original `404` / tenant-table mismatch.
3. **Why was the fallback introduced?** Solely to satisfy legacy MSW mocks in `frontend/src/test/collegeDetailAndCompare.test.tsx`.
4. **Recommendation:** **Remove** the `/colleges/compare` fallback from `comparePublicColleges()` in [studentApi.ts](file:///d:/GitHubProjects/ai-college-enquiry-assistant/frontend/src/services/api/studentApi.ts) and update `collegeDetailAndCompare.test.tsx` to mock `/api/v1/public/colleges/:slug` instead.
5. **Anonymous Access & Ordering:** `/api/v1/public/colleges/{slug}` is `permitAll()` in `SecurityConfig.java`, and `Promise.all` preserves selected slug order and fails fast on any missing/inactive college.
