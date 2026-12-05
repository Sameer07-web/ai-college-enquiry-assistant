package com.college.enquiry.exception;

/**
 * Exception thrown when attempting to persist a resource that violates a uniqueness rule.
 */
public class DuplicateResourceException extends RuntimeException {

    public DuplicateResourceException(String message) {
        super(message);
    }
}
