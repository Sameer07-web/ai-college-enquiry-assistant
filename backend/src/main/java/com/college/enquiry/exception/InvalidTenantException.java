package com.college.enquiry.exception;

/**
 * Exception thrown when a tenant/college context header or parameter is missing or malformed.
 */
public class InvalidTenantException extends RuntimeException {

    public InvalidTenantException(String message) {
        super(message);
    }
}
