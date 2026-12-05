package com.college.enquiry.entity;

public enum DocumentCategory {
    ADMISSIONS,
    COURSES,
    FEES,
    SCHOLARSHIPS,
    HOSTEL,
    GENERAL;

    public static DocumentCategory fromString(String raw) {
        if (raw == null || raw.isBlank()) {
            return GENERAL;
        }
        try {
            return DocumentCategory.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Unsupported document category: " + raw);
        }
    }
}
