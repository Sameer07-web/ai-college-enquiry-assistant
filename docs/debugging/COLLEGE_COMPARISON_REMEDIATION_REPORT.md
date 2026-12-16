# College Comparison API Fallback Remediation Report

**Date:** 2026-12-16  
**Status:** PASS

## 1. Root Cause
`comparePublicColleges()` in `frontend/src/services/api/studentApi.ts` previously contained a `try/catch` fallback to the tenant-scoped `/api/v1/colleges/compare` endpoint. In production, if any `/api/v1/public/colleges/{slug}` call failed, it could fall back to `/api/v1/colleges/compare`, which queries the tenant `colleges` table (`qa-college-001` only) instead of the `public_colleges` table.

## 2. Changes Made
1. **`frontend/src/services/api/studentApi.ts`**
   - Removed the `try/catch` fallback to `/colleges/compare` in `comparePublicColleges()`.
   - `comparePublicColleges()` now exclusively calls `GET /public/colleges/${encodeURIComponent(slug)}` in parallel via `Promise.all`, preserving the selected college order and failing fast if any selected college is missing or inactive.
2. **`frontend/src/test/collegeDetailAndCompare.test.tsx`**
   - Replaced the legacy `/api/v1/colleges/compare` MSW mock with `/api/v1/public/colleges/mit-coe` and `/api/v1/public/colleges/stanford-eng` mocks.
   - Updated the comparison table assertions to match `MIT College of Engineering` and `Stanford Engineering`.

## 3. Verification Results
Executed from `frontend/`:
- `npm run lint`: PASS (exit code 0)
- `npm test -- --run`: PASS (exit code 0)
- `npm run build` (`tsc --noEmit && vite build`): PASS (exit code 0, built in 1.28s)
- `npx playwright test`: PASS (15/15 passed in 16.7s, exit code 0)

No tenant-scoped `/api/v1/colleges/compare` fallback remains in `comparePublicColleges()`.
