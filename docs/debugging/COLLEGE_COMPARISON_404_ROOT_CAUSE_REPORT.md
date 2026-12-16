# College Comparison 404 Root Cause Report

## 1. Root Cause
- **Failing Endpoint:** `comparePublicColleges()` in [studentApi.ts](file:///d:/GitHubProjects/ai-college-enquiry-assistant/frontend/src/services/api/studentApi.ts#L204-L215) calls `GET /api/v1/colleges/compare?collegeIds=...` (and `fetchPublicCollegeDetail()` calls `GET /api/v1/colleges/{slug}`), which routes to `PublicCollegeController` (backed by the tenant `colleges` table, containing only `qa-college-001`).
- **Database Verification (`college_enquiry.public_colleges`):** All 4 requested slugs exist and are `ACTIVE`:
  - `82` | `cbit-hyderabad` | `ACTIVE`
  - `125` | `gdc-begumpet-women` | `ACTIVE`
  - `123` | `govt-college-of-nursing-hyderabad` | `ACTIVE`
  - `85` | `griet-hyderabad` | `ACTIVE`
- **Live HTTP Evidence:**
  - `GET http://localhost:8080/api/v1/colleges/cbit-hyderabad` -> `HTTP 404`
  - `GET http://localhost:8080/api/v1/public/colleges/cbit-hyderabad` -> `HTTP 200`
- **HTTP 401s:** Expected for anonymous visitors when the frontend checks `/api/v1/auth/me`.

## 2. Recommended Minimal Fix (Awaiting Approval)
Update `CollegeComparePage.tsx` / `comparePublicColleges` (and `publicCatalogApi.ts`) to fetch comparison data from `/api/v1/public/colleges/{slug}` (or `/api/v1/public/colleges/compare`) so it queries `public_colleges` instead of the tenant `colleges` table.
