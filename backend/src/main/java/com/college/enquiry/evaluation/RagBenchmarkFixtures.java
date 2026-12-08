package com.college.enquiry.evaluation;

import com.college.enquiry.entity.DocumentCategory;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;

/**
 * Deterministic synthetic institutional PDF fixture definitions for Phase 14 RAG evaluation.
 * All names, dates, fee figures, and policies belong exclusively to fictional evaluation colleges
 * ({@code eval-aurora-tech}, {@code eval-veritas-univ}, {@code eval-meridian-arts}).
 */
public final class RagBenchmarkFixtures {

    public static final String BENCHMARK_DATASET_CODE = "RAG_BENCHMARK_V1";
    public static final String BENCHMARK_DATASET_NAME = "Phase 14 Multi-College RAG Benchmark v1.0";
    public static final String BENCHMARK_DATASET_VERSION = "1.0.0";
    public static final String BENCHMARK_FIXTURE_SCOPE = "SYNTHETIC_MULTI_COLLEGE_3_TENANTS_120Q";
    public static final String BENCHMARK_RESOURCE_PATH = "evaluation/rag_benchmark_v1.json";

    public record CollegeFixtureSpec(String slug, String displayName) {
    }

    public record DocumentFixtureSpec(
            String collegeSlug,
            String filename,
            DocumentCategory category,
            List<String> pages) {
    }

    public static final List<CollegeFixtureSpec> COLLEGES = List.of(
            new CollegeFixtureSpec("eval-aurora-tech", "Aurora Institute of Technology (Eval Fixture)"),
            new CollegeFixtureSpec("eval-veritas-univ", "Veritas National University (Eval Fixture)"),
            new CollegeFixtureSpec("eval-meridian-arts", "Meridian College of Science and Design (Eval Fixture)")
    );

    public static final List<DocumentFixtureSpec> DOCUMENTS = List.of(
            // =========================================================================
            // 1. AURORA INSTITUTE OF TECHNOLOGY (eval-aurora-tech)
            // =========================================================================
            new DocumentFixtureSpec(
                    "eval-aurora-tech",
                    "aurora-admissions-2026.pdf",
                    DocumentCategory.ADMISSIONS,
                    List.of(
                            "Aurora Institute of Technology Admissions Bulletin 2026. Regular undergraduate "
                                    + "admissions open on January 15, 2026 and the Priority Application Deadline is "
                                    + "April 30, 2026. Late applications are accepted until May 20, 2026 with a late "
                                    + "processing fee of INR 1,500. Selection combines Aurora Engineering Test (AET-2026) "
                                    + "at 70 percent weightage and Class XII PCM aggregate at 30 percent weightage. "
                                    + "Direct admissions are offered via the Aurora Olympiad Track for national finalists.",
                            "Aurora Admissions Document Verification and Counseling Schedule. Shortlisted applicants "
                                    + "attend online counseling Round 1 on June 10, 2026 and Round 2 on June 24, 2026. "
                                    + "Mandatory documents at seat confirmation include original Class X marksheet, "
                                    + "Class XII provisional certificate, AET-2026 rank card, government photo ID, "
                                    + "and medical fitness form signed by a registered practitioner. Seat acceptance "
                                    + "confirmation requires paying the refundable seat lock deposit within 5 business days."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-aurora-tech",
                    "aurora-courses-eligibility-2026.pdf",
                    DocumentCategory.COURSES,
                    List.of(
                            "Aurora Undergraduate Courses and Seat Intake 2026. B.Tech Computer Science and "
                                    + "Engineering (CSE) offers 180 seats over 8 semesters requiring 160 credits, with "
                                    + "tracks in Distributed Systems and Applied Machine Learning. B.Tech Electronics "
                                    + "and Robotics offers 120 seats. B.Tech Sustainable Energy Engineering offers 60 seats. "
                                    + "M.Tech Data Science is a 2-year, 4-semester program with 40 seats and mandatory "
                                    + "semester-long research thesis.",
                            "Aurora Program Eligibility Requirements 2026. For B.Tech programs, candidates must "
                                    + "have passed Class XII with Physics, Chemistry, and Mathematics with a minimum "
                                    + "aggregate of 75 percent (65 percent for reserved categories) and be born on or "
                                    + "after July 1, 2004. For M.Tech Data Science, candidates must hold a four-year "
                                    + "B.E. or B.Tech degree with at least 6.5 CGPA on a 10-point scale plus a valid "
                                    + "GATE score in CS, DA, or EC.",
                            "Aurora Academic Policies and Grading Regulations. Minimum attendance required to sit "
                                    + "for end-semester examinations is 75 percent per registered course, relaxable to "
                                    + "65 percent only for documented medical hospitalization approved by the Dean. "
                                    + "Aurora follows a 10-point relative grading scale; minimum CGPA to graduate is "
                                    + "5.0 with zero active F grades. First-year students cannot drop core lab courses."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-aurora-tech",
                    "aurora-fees-2026.pdf",
                    DocumentCategory.FEES,
                    List.of(
                            "Aurora Fee Schedule Academic Year 2026-27 (Supersedes Prospectus Draft). Annual B.Tech "
                                    + "tuition fee is INR 240,000, payable in two equal semester installments of INR 120,000. "
                                    + "The revised one-time refundable caution deposit is INR 20,000. Mandatory laboratory "
                                    + "and technology access charge is INR 18,000 per year. M.Tech Data Science annual "
                                    + "tuition is INR 160,000.",
                            "Aurora Fee Refund and Installment Policy. Full 100 percent tuition refund applies if "
                                    + "withdrawal notice is submitted at least 15 days before orientation (orientation date "
                                    + "August 3, 2026). Withdrawals within 15 days after classes commence incur a "
                                    + "10 percent administrative deduction; zero tuition refund applies after 30 days. "
                                    + "Installment extensions up to 21 days require Finance Office pre-approval."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-aurora-tech",
                    "aurora-scholarships-2026.pdf",
                    DocumentCategory.SCHOLARSHIPS,
                    List.of(
                            "Aurora Scholarships and Financial Aid 2026. The Aurora Founder Merit Scholarship awards "
                                    + "100 percent tuition waiver for students ranked in the Top 200 of AET-2026 and "
                                    + "maintaining a semester SGPA of 9.0 or higher. The Aurora Access Means Grant covers "
                                    + "50 percent tuition for families with annual household income below INR 600,000. "
                                    + "Women in Engineering Excellence Award provides INR 50,000 per year for top-100 "
                                    + "female AET entrants."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-aurora-tech",
                    "aurora-hostel-facilities-placements-2026.pdf",
                    DocumentCategory.HOSTEL,
                    List.of(
                            "Aurora Residential Hostels and Dining Services. First-year B.Tech students are "
                                    + "guaranteed twin-sharing rooms in Polaris Hall or Vega Hall at INR 78,000 per "
                                    + "academic year including laundry and high-speed Wi-Fi. Compulsory hostel mess fee "
                                    + "is INR 52,000 per year serving vegetarian and non-vegetarian meals. Hostel curfew "
                                    + "is 11:00 PM on weekdays and 12:30 AM on weekends.",
                            "Aurora Campus Facilities and Laboratories. The Turing Innovation Library stays open "
                                    + "24 hours during examination weeks and 7:00 AM to 11:00 PM on normal days, housing "
                                    + "95,000 print volumes and IEEE digital subscriptions. Facilities include an Nvidia "
                                    + "DGX AI computing cluster, 6 cleanroom robotics bays, an Olympic 8-lane swimming "
                                    + "pool, and a 24x7 campus clinic with 2 ambulances.",
                            "Aurora Career Placements 2025-26 Cohort Report. Among 342 participating B.Tech "
                                    + "graduates, 93.4 percent received job offers across 118 visiting recruiters. "
                                    + "Median compensation package was INR 14.8 LPA, mean package was INR 17.2 LPA, "
                                    + "and highest domestic package was INR 46.0 LPA. Top recruiting sectors were "
                                    + "cloud infrastructure, semiconductor verification, and fintech."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-aurora-tech",
                    "aurora-prospectus-draft-conflict-2025.pdf",
                    DocumentCategory.GENERAL,
                    List.of(
                            "Aurora Preliminary Draft Prospectus 2025-26 (Superseded Conflict Notice). Note: This "
                                    + "earlier preliminary draft listed the refundable caution deposit as INR 10,000 "
                                    + "and annual hostel rent as INR 68,000. Those preliminary 2025 figures were "
                                    + "superseded by the 2026 official fee schedule setting caution deposit at INR 20,000 "
                                    + "and hostel rent at INR 78,000. In 2024, AET exams were paper-based; from 2026 "
                                    + "onwards AET is strictly computer-based."
                    )
            ),

            // =========================================================================
            // 2. VERITAS NATIONAL UNIVERSITY (eval-veritas-univ)
            // =========================================================================
            new DocumentFixtureSpec(
                    "eval-veritas-univ",
                    "veritas-admissions-eligibility-2026.pdf",
                    DocumentCategory.ADMISSIONS,
                    List.of(
                            "Veritas National University Admissions Handbook 2026. Undergraduate applications open "
                                    + "February 1, 2026 and close May 15, 2026. Veritas conducts the Veritas National "
                                    + "Entrance Exam (VNEE-2026) across 42 test centers on May 30, 2026. Results publish "
                                    + "June 12, 2026 and academic orientation begins August 10, 2026. International "
                                    + "applicants may substitute SAT score of 1380 or higher for VNEE.",
                            "Veritas Eligibility Criteria and Courses Overview. B.S. Honours Quantitative Economics "
                                    + "(90 seats) requires Class XII Mathematics with 80 percent overall aggregate. "
                                    + "B.Tech Bioengineering (75 seats) requires Biology or Biotechnology alongside "
                                    + "Physics, Chemistry, and Mathematics with 70 percent aggregate. MBA Technology "
                                    + "Management (120 seats) requires a bachelor degree with 60 percent marks plus "
                                    + "GMAT 650+ or CAT 90 percentile."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-veritas-univ",
                    "veritas-courses-policies-2026.pdf",
                    DocumentCategory.COURSES,
                    List.of(
                            "Veritas Academic Programs and Curricular Policies. B.S. Honours Quantitative Economics "
                                    + "runs 8 semesters (144 credits) with a mandatory senior econometrics capstone. "
                                    + "Students may declare a minor in Computer Science after Semester 2 provided CGPA "
                                    + "is at least 7.5. Veritas enforces a strict zero-tolerance plagiarism policy "
                                    + "resulting in automatic course failure on second offense and an 80 percent minimum "
                                    + "class attendance mandate."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-veritas-univ",
                    "veritas-fees-scholarships-2026.pdf",
                    DocumentCategory.FEES,
                    List.of(
                            "Veritas Tuition and Fees 2026-27. B.S. Honours Quantitative Economics annual tuition "
                                    + "is USD 8,400 for domestic scholars or INR 690,000, while B.Tech Bioengineering "
                                    + "is INR 310,000 per year. MBA Technology Management total program fee is INR 1,450,000 "
                                    + "over two years, excluding residential housing. Late fee penalty after the semester "
                                    + "due date is INR 500 per day up to 14 days.",
                            "Veritas Career Outcomes 2025-26 Placements. Veritas recorded a 91.0 percent placement "
                                    + "rate across MBA and B.Tech cohorts with 84 recruiters. MBA median salary reached "
                                    + "INR 21.5 LPA and B.Tech Bioengineering median package reached INR 12.4 LPA. "
                                    + "Global research fellowships funded 18 percent of graduating Economics majors."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-veritas-univ",
                    "veritas-scholarships-circular-2026.pdf",
                    DocumentCategory.SCHOLARSHIPS,
                    List.of(
                            "Veritas Scholarships & Circular 2026-04 (Supersedes 2024 Stipend Rule). The Veritas "
                                    + "Chancellor Fellowship covers 75 percent tuition plus INR 15,000 monthly research "
                                    + "stipend (revised up from the archived 2024 rule of INR 10,000 monthly stipend). "
                                    + "Under the Need-Based Opportunity Bursary (cap increased from 25 percent in 2025 "
                                    + "to 60 percent in Circular 2026-04), eligible low-income students receive up to "
                                    + "60 percent tuition remission upon submitting verified tax returns."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-veritas-univ",
                    "veritas-hostel-campus-2026.pdf",
                    DocumentCategory.HOSTEL,
                    List.of(
                            "Veritas Residential Halls and Campus Infrastructure. Veritas houses undergraduates in "
                                    + "single-occupancy air-cooled rooms in Horizon Quadrangle at INR 94,000 per year "
                                    + "plus INR 58,000 dining plan. Pets are prohibited in university residences. "
                                    + "Campus facilities include a Biosafety Level-2 wet laboratory, Bloomberg Financial "
                                    + "Trading Lab with 24 terminals, 25-meter indoor athletic center, and electric shuttle "
                                    + "buses connecting academic blocks every 10 minutes."
                    )
            ),

            // =========================================================================
            // 3. MERIDIAN COLLEGE OF SCIENCE AND DESIGN (eval-meridian-arts)
            // =========================================================================
            new DocumentFixtureSpec(
                    "eval-meridian-arts",
                    "meridian-courses-admissions-2026.pdf",
                    DocumentCategory.COURSES,
                    List.of(
                            "Meridian College Courses and Portfolio Admissions 2026. Flagship B.Des Interaction "
                                    + "Design (60 seats, 8 semesters) blends human-computer interaction with industrial "
                                    + "prototyping. B.Sc Applied Data Science (80 seats, 6 semesters) focuses on statistical "
                                    + "modeling and visualization. Admission requires passing the Meridian Creative "
                                    + "Aptitude Test (MCAT-D 2026) held April 18, 2026 plus submitting an online design "
                                    + "or analytics portfolio by May 5, 2026.",
                            "Meridian Eligibility, Transfer Credit and Academic Policy 2026. Candidates for B.Des "
                                    + "must pass Class XII from any recognized stream with minimum 60 percent marks; "
                                    + "B.Sc Applied Data Science strictly requires Class XII Mathematics with 70 percent "
                                    + "aggregate. Up to 24 credits may transfer from accredited institutions upon faculty "
                                    + "review. Studio courses mandate 85 percent attendance and portfolio jury defense."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-meridian-arts",
                    "meridian-fees-scholarships-placements-2026.pdf",
                    DocumentCategory.FEES,
                    List.of(
                            "Meridian Tuition, Studio Fees and Scholarships 2026-27. B.Des Interaction Design annual "
                                    + "tuition is INR 295,000 including CAD software licensing; B.Sc Applied Data "
                                    + "Science annual tuition is INR 185,000. Annual studio material consumables fee is "
                                    + "INR 14,000. The Meridian Atelier Grant awards 40 percent tuition reduction based "
                                    + "on portfolio excellence and household income under INR 800,000.",
                            "Meridian Placements, Facilities and Studio Dormitories 2026. Placements for 2025-26 "
                                    + "achieved 89.5 percent placement within 90 days of graduation with B.Des median "
                                    + "CTC at INR 11.6 LPA and B.Sc Data Science median CTC at INR 13.2 LPA. Facilities "
                                    + "feature CNC woodshop, 18 SLA 3D printers, usability eye-tracking lab, and "
                                    + "Studio Loft dormitories costing INR 82,000 per year (curfew 11:30 PM daily)."
                    )
            ),
            new DocumentFixtureSpec(
                    "eval-meridian-arts",
                    "meridian-policy-addendum-2026.pdf",
                    DocumentCategory.GENERAL,
                    List.of(
                            "Meridian Policy Addendum 2026 & Archived 2024 Portfolio Rule Update. Conflict "
                                    + "resolution: Early 2025 website brochure stated late-fee penalty as INR 2,000 flat; "
                                    + "Addendum 2026-B supersedes that figure and sets late-fee penalty at INR 250 per "
                                    + "day capped at INR 3,000. Archived 2024 in-person physical sketchbook submission "
                                    + "rule is retired; all 2026 portfolios must be submitted digitally as a single PDF."
                    )
            )
    );

    private RagBenchmarkFixtures() {
    }

    /**
     * Generates a valid multi-page searchable PDF using Apache PDFBox for benchmark document ingestion.
     */
    public static byte[] renderPdf(String title, List<String> pages) {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDType1Font boldFont = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font bodyFont = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            for (int pageIdx = 0; pageIdx < pages.size(); pageIdx++) {
                PDPage page = new PDPage(PDRectangle.LETTER);
                doc.addPage(page);

                try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                    float y = 740f;
                    cs.beginText();
                    cs.setFont(boldFont, 12f);
                    cs.newLineAtOffset(54f, y);
                    cs.showText(sanitizeAscii(title + " - Page " + (pageIdx + 1)));
                    cs.endText();

                    y -= 28f;
                    String content = sanitizeAscii(pages.get(pageIdx));
                    List<String> wrappedLines = wrapWords(content, 82);

                    cs.beginText();
                    cs.setFont(bodyFont, 10.5f);
                    cs.newLineAtOffset(54f, y);
                    cs.setLeading(15f);
                    for (String line : wrappedLines) {
                        cs.showText(line);
                        cs.newLine();
                    }
                    cs.endText();
                }
            }
            doc.save(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to render benchmark PDF fixture: " + title, ex);
        }
    }

    private static List<String> wrapWords(String text, int maxCharsPerLine) {
        List<String> lines = new java.util.ArrayList<>();
        String[] words = text.trim().split("\\s+");
        StringBuilder current = new StringBuilder();
        for (String word : words) {
            if (current.isEmpty()) {
                current.append(word);
            } else if (current.length() + 1 + word.length() <= maxCharsPerLine) {
                current.append(' ').append(word);
            } else {
                lines.add(current.toString());
                current.setLength(0);
                current.append(word);
            }
        }
        if (!current.isEmpty()) {
            lines.add(current.toString());
        }
        return lines;
    }

    private static String sanitizeAscii(String text) {
        if (text == null) {
            return "";
        }
        return text.replaceAll("[^\\x20-\\x7E]", " ");
    }
}
