package com.college.enquiry.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthTokenDtos {

    private AuthTokenDtos() {
    }

    public record VerifyEmailRequest(
            @NotBlank(message = "Verification token is required")
            @Size(min = 16, max = 128, message = "Invalid verification token")
            String token
    ) {
    }

    public record ResendVerificationRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Email must be a well-formed email address")
            @Size(max = 255)
            String email
    ) {
    }

    public record ForgotPasswordRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Email must be a well-formed email address")
            @Size(max = 255)
            String email
    ) {
    }

    public record ResetPasswordRequest(
            @NotBlank(message = "Reset token is required")
            @Size(min = 16, max = 128, message = "Invalid reset token")
            String token,

            @NotBlank(message = "New password is required")
            @Size(min = 8, max = 128, message = "Password must be between 8 and 128 characters")
            @Pattern(
                    regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).+$",
                    message = "Password must contain at least one uppercase letter, lowercase letter, digit, and special character"
            )
            String newPassword
    ) {
    }
}
