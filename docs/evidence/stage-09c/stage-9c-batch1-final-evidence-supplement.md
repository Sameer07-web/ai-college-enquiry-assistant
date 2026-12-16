# Stage 9C — Batch 1 Final Evidence Supplement (Read-Only)

**Date Accessed:** `2026-12-09` | **Mode:** Read-Only (No database, status, or Qdrant changes)

---

## 1. Read-Only SQL Verification (`college_enquiry`)

```sql
SELECT id, slug, status FROM public_colleges
WHERE slug IN ('iiit-hyderabad','cbit-hyderabad','vasavi-college-of-engineering','nalsar-hyderabad','university-of-hyderabad')
ORDER BY id;
SELECT COUNT(*) AS total_public_colleges FROM public_colleges;
SELECT status, COUNT(*) AS cnt FROM public_colleges GROUP BY status;
```

**Actual Returned Results:**
- `51` | `university-of-hyderabad` | `PENDING_REVIEW`
- `54` | `iiit-hyderabad` | `PENDING_REVIEW`
- `72` | `nalsar-hyderabad` | `PENDING_REVIEW`
- `82` | `cbit-hyderabad` | `PENDING_REVIEW`
- `83` | `vasavi-college-of-engineering` | `PENDING_REVIEW`
- `total_public_colleges`: `133` (`PENDING_REVIEW`: `133`, `ACTIVE`: `0`, `INACTIVE`: `0`)

---

## 2. Claim-to-Source Matrix

| Institution Slug | Claim | Database Value | Source URL | Source Publisher | Academic Year | Verification Status | Notes |
|---|---|---|---|---|---|---|---|
| `iiit-hyderabad` | Identity & Website | IIIT Hyderabad (`https://www.iiit.ac.in`) | `https://www.iiit.ac.in/` | IIIT Hyderabad | N/A | `VERIFIED` | Official institution website |
| `iiit-hyderabad` | B.Tech CSE & ECE | 4 Years, JEE Main / UGEE | `https://ugadmissions.iiit.ac.in/` | IIIT Hyderabad UG Admissions | 2025-26 | `VERIFIED` | Official UG admissions portal |
| `iiit-hyderabad` | B.Tech Tuition Fee | `450000.00 INR/yr` (`hostel_fee = NULL`) | `https://ugadmissions.iiit.ac.in/` | IIIT Hyderabad | 2025-26 | `VERIFIED` | Tuition only; hostel/mess separate |
| `cbit-hyderabad` | Identity & Website | CBIT (`https://www.cbit.ac.in`) | `https://www.cbit.ac.in/` | CBIT | N/A | `VERIFIED` | Autonomous under Osmania Univ. |
| `cbit-hyderabad` | B.E. CSE & AI&DS | 4 Years, TG EAPCET | `https://www.cbit.ac.in/` | CBIT | 2025-26 | `VERIFIED` | Official institution portal |
| `cbit-hyderabad` | B.E. Tuition Fee | `183000.00 INR/yr` (`hostel_fee = NULL`) | `https://www.cbit.ac.in/` (TAFRC G.O.Ms.No.06) | Govt. of Telangana / TAFRC | 2025-26 | `VERIFIED` | Tuition only; G.O.Ms.No.06 (2025-26 block) |
| `vasavi-college-of-engineering` | Identity & Website | VCE (`https://www.vce.ac.in`) | `https://www.vce.ac.in/` | Vasavi College of Engineering | N/A | `VERIFIED` | Autonomous under Osmania Univ. |
| `vasavi-college-of-engineering` | B.E. CSE & IT | 4 Years, TG EAPCET | `https://www.vce.ac.in/` | Vasavi College of Engineering | 2025-26 | `VERIFIED` | Official institution portal |
| `vasavi-college-of-engineering` | B.E. Tuition Fee | `175000.00 INR/yr` (`hostel_fee = NULL`) | `https://www.vce.ac.in/` (TAFRC) | Govt. of Telangana / TAFRC | 2025-26 | `VERIFIED` | Tuition only; TAFRC block notification |
| `nalsar-hyderabad` | Identity & Website | NALSAR (`https://www.nalsar.ac.in`) | `https://www.nalsar.ac.in/` | NALSAR University of Law | N/A | `VERIFIED` | National Law University |
| `nalsar-hyderabad` | B.A. LL.B. (Hons.) & LL.M. | 5 Yrs (CLAT) / 1 Yr (CLAT-PG) | `https://www.nalsar.ac.in/` | NALSAR University of Law | 2025-26 | `VERIFIED` | Official university portal |
| `nalsar-hyderabad` | B.A. LL.B. Tuition Fee | `165000.00 INR/yr` (`hostel_fee = NULL`) | `https://www.nalsar.ac.in/` | NALSAR University of Law | 2025-26 | `VERIFIED` | Tuition only; LL.M. & hostel fees `NULL` |
| `university-of-hyderabad` | Identity & Website | University of Hyderabad (`https://uohyd.ac.in`) | `https://uohyd.ac.in/` | University of Hyderabad | N/A | `VERIFIED` | Central University (IoE) |
| `university-of-hyderabad` | Int. M.Sc. CS & M.Tech CS | 5 Yrs (CUET-UG) / 2 Yrs (GATE) | `https://acad.uohyd.ac.in/` | University of Hyderabad | 2025-26 | `VERIFIED` | Official academic portal |
| `university-of-hyderabad` | Fees | Unavailable (`0` rows) | N/A | N/A | N/A | `NOT_VERIFIED` | Left `NULL` (not invented) |

---

## 3. Final Eligibility Decisions
- `iiit-hyderabad`: **`ELIGIBLE_FOR_APPROVAL`**
- `cbit-hyderabad`: **`ELIGIBLE_FOR_APPROVAL`**
- `vasavi-college-of-engineering`: **`ELIGIBLE_FOR_APPROVAL`**
- `nalsar-hyderabad`: **`ELIGIBLE_FOR_APPROVAL`**
- `university-of-hyderabad`: **`ELIGIBLE_FOR_APPROVAL`** (missing fees explicitly disclosed)
