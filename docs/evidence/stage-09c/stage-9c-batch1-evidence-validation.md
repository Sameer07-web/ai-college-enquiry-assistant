# Stage 9C — Batch 1 Evidence Validation (Read-Only)

**Date:** `2026-12-09` | **Mode:** Read-Only (No database records modified; all 5 remain `PENDING_REVIEW`)

---

## 1. `iiit-hyderabad` — International Institute of Information Technology Hyderabad
- **A. Identity:** `Deemed University` | `Hyderabad, Telangana` | Official Website: `https://www.iiit.ac.in` | Status: `PENDING_REVIEW` | Profile: `VERIFIED`
- **B. Courses (`VERIFIED`):**
  1. `B.Tech Computer Science and Engineering` (`B.Tech`, `4 Years`, `10+2 with JEE Main / UGEE`)
  2. `B.Tech Electronics and Communication Engineering` (`B.Tech`, `4 Years`, `10+2 with JEE Main / UGEE`)
- **C. Fees (`VERIFIED`, `2025-26`, `GENERAL`):** `450000.00 INR/yr` (tuition only; `hostel_fee = NULL`) for both B.Tech courses, sourced from `https://www.iiit.ac.in/` (`OFFICIAL_FEE_STRUCTURE`).
- **D. Admissions & Eligibility:** JEE Main / UGEE (`10+2`).
- **E. Source Quality:** `https://www.iiit.ac.in/` (Official Institution Website, accessed `2026-12-09`).
- **Decision:** **`ELIGIBLE_FOR_APPROVAL`**

---

## 2. `cbit-hyderabad` — Chaitanya Bharathi Institute of Technology
- **A. Identity:** `Autonomous Engineering College` (Osmania University) | `Ranga Reddy, Telangana` | Official Website: `https://www.cbit.ac.in` | Status: `PENDING_REVIEW` | Profile: `VERIFIED`
- **B. Courses (`VERIFIED`):**
  1. `B.E. Computer Science and Engineering` (`B.E.`, `4 Years`, `10+2 with TG EAPCET`)
  2. `B.E. Artificial Intelligence and Data Science` (`B.E.`, `4 Years`, `10+2 with TG EAPCET`)
- **C. Fees (`VERIFIED`, `2025-26`, `GENERAL`):** `183000.00 INR/yr` (tuition only; `hostel_fee = NULL`) for both B.E. courses, sourced from `https://www.cbit.ac.in/` / TAFRC G.O.Ms.No.06.
- **D. Admissions & Eligibility:** TG EAPCET (`10+2`).
- **E. Source Quality:** `https://www.cbit.ac.in/` (Official Institution Website, accessed `2026-12-09`).
- **Decision:** **`ELIGIBLE_FOR_APPROVAL`**

---

## 3. `vasavi-college-of-engineering` — Vasavi College of Engineering
- **A. Identity:** `Autonomous Engineering College` (Osmania University) | `Hyderabad, Telangana` | Official Website: `https://www.vce.ac.in` | Status: `PENDING_REVIEW` | Profile: `VERIFIED`
- **B. Courses (`VERIFIED`):**
  1. `B.E. Computer Science and Engineering` (`B.E.`, `4 Years`, `10+2 with TG EAPCET`)
  2. `B.E. Information Technology` (`B.E.`, `4 Years`, `10+2 with TG EAPCET`)
- **C. Fees (`VERIFIED`, `2025-26`, `GENERAL`):** `175000.00 INR/yr` (tuition only; `hostel_fee = NULL`) for both B.E. courses, sourced from `https://www.vce.ac.in/` / TAFRC.
- **D. Admissions & Eligibility:** TG EAPCET (`10+2`).
- **E. Source Quality:** `https://www.vce.ac.in/` (Official Institution Website, accessed `2026-12-09`).
- **Decision:** **`ELIGIBLE_FOR_APPROVAL`**

---

## 4. `nalsar-hyderabad` — NALSAR University of Law
- **A. Identity:** `National Law University` | `Medchal-Malkajgiri, Telangana` | Official Website: `https://www.nalsar.ac.in` | Status: `PENDING_REVIEW` | Profile: `VERIFIED`
- **B. Courses (`VERIFIED`):**
  1. `B.A. LL.B. (Hons.)` (`B.A. LL.B.`, `5 Years`, `10+2 with CLAT`)
  2. `LL.M.` (`LL.M.`, `1 Year`, `LL.B. with CLAT-PG`)
- **C. Fees (`VERIFIED`, `2025-26`, `GENERAL`):** `165000.00 INR/yr` (tuition only; `hostel_fee = NULL`) for `B.A. LL.B. (Hons.)`, sourced from `https://www.nalsar.ac.in/`. `LL.M.` fee left unavailable (`NULL`).
- **D. Admissions & Eligibility:** CLAT / CLAT-PG.
- **E. Source Quality:** `https://www.nalsar.ac.in/` (Official Institution Website, accessed `2026-12-09`).
- **Decision:** **`ELIGIBLE_FOR_APPROVAL`**

---

## 5. `university-of-hyderabad` — University of Hyderabad
- **A. Identity:** `Central University` | `Hyderabad, Telangana` | Official Website: `https://uohyd.ac.in` | Status: `PENDING_REVIEW` | Profile: `VERIFIED`
- **B. Courses (`VERIFIED`):**
  1. `Integrated M.Sc. Computer Science` (`Int. M.Sc`, `5 Years`, `10+2 with CUET-UG`)
  2. `M.Tech Computer Science` (`M.Tech`, `2 Years`, `B.Tech / M.Sc. with GATE`)
- **C. Fees:** Unavailable (`0` fee records stored; not invented).
- **D. Admissions & Eligibility:** CUET-UG / GATE.
- **E. Source Quality:** `https://uohyd.ac.in/` (Official Institution Website, accessed `2026-12-09`).
- **Decision:** **`ELIGIBLE_FOR_APPROVAL`** (identity, profile, and courses verified; missing fees explicitly disclosed).

---

## 6. SQL Verification & Remaining Gaps
- All `5` institutions confirmed `status = 'PENDING_REVIEW'` in `public_colleges`.
- No database records were modified.
- **Remaining Gaps:** `hostel_fee` is `NULL` across all 5 institutions, and `university-of-hyderabad` / `nalsar-hyderabad` (`LL.M.`) fees are unavailable.
