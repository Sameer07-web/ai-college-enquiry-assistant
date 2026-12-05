package com.college.enquiry.exception;

/**
 * Thrown when a client exceeds rate limits on authentication or public tracking endpoints.
 */
public class TooManyRequestsException extends RuntimeException {
    public TooManyRequestsException(String message) {
        super(message);
    }
}
