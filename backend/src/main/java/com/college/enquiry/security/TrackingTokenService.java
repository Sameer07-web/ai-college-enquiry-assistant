package com.college.enquiry.security;

import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.regex.Pattern;

/**
 * Generates and verifies 256-bit cryptographically secure random opaque tracking tokens
 * encoded as canonical 43-character unpadded Base64url strings, storing only SHA-256 hashes.
 */
@Service
public class TrackingTokenService {

    private static final int TOKEN_BYTE_LENGTH = 32;
    private static final Pattern CANONICAL_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{43}$");

    private final SecureRandom secureRandom = new SecureRandom();

    public String generateToken() {
        byte[] bytes = new byte[TOKEN_BYTE_LENGTH];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public boolean isCanonicalToken(String token) {
        if (token == null || !CANONICAL_PATTERN.matcher(token).matches()) {
            return false;
        }
        try {
            byte[] decoded = Base64.getUrlDecoder().decode(token);
            if (decoded.length != TOKEN_BYTE_LENGTH) {
                return false;
            }
            String reencoded = Base64.getUrlEncoder().withoutPadding().encodeToString(decoded);
            return reencoded.equals(token);
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    public String hashToken(String plaintextToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(plaintextToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }

    public boolean matchesHash(String plaintextToken, String expectedHexHash) {
        if (!isCanonicalToken(plaintextToken) || expectedHexHash == null || expectedHexHash.length() != 64) {
            return false;
        }
        byte[] actual = hashToken(plaintextToken).getBytes(StandardCharsets.US_ASCII);
        byte[] expected = expectedHexHash.getBytes(StandardCharsets.US_ASCII);
        return MessageDigest.isEqual(actual, expected);
    }
}
