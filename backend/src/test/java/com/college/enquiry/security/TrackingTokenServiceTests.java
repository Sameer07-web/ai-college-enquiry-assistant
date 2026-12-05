package com.college.enquiry.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class TrackingTokenServiceTests {

    private final TrackingTokenService tokenService = new TrackingTokenService();

    @Test
    @DisplayName("Should generate 43-character canonical unpadded Base64url tokens representing 32 random bytes")
    void shouldGenerateCanonical32ByteBase64UrlTokens() {
        String token1 = tokenService.generateToken();
        String token2 = tokenService.generateToken();

        assertThat(token1).hasSize(43).doesNotContain("=");
        assertThat(token2).hasSize(43).doesNotContain("=");
        assertThat(token1).isNotEqualTo(token2);
        assertThat(tokenService.isCanonicalToken(token1)).isTrue();
        assertThat(tokenService.isCanonicalToken(token2)).isTrue();
    }

    @Test
    @DisplayName("Should reject non-canonical, padded, wrong-length, or invalid-character tokens")
    void shouldRejectNonCanonicalAndMalformedTokens() {
        assertThat(tokenService.isCanonicalToken(null)).isFalse();
        assertThat(tokenService.isCanonicalToken("")).isFalse();
        assertThat(tokenService.isCanonicalToken("too-short")).isFalse();
        // Ends in 'v' (index 47, non-zero trailing 2 bits -> non-canonical for 32 bytes)
        assertThat(tokenService.isCanonicalToken("A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1v")).isFalse();
        // Ends in 's' (index 44, trailing 2 bits are 00 -> canonical for 32 bytes)
        assertThat(tokenService.isCanonicalToken("A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1s")).isTrue();
        // Contains '=' padding
        assertThat(tokenService.isCanonicalToken("A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1=")).isFalse();
        // Contains invalid character '+'
        assertThat(tokenService.isCanonicalToken("A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1+")).isFalse();
    }

    @Test
    @DisplayName("Should hash tokens with SHA-256 and verify in constant time")
    void shouldHashAndVerifyTokens() {
        String token = tokenService.generateToken();
        String hash = tokenService.hashToken(token);

        assertThat(hash).hasSize(64).isNotEqualTo(token);
        assertThat(tokenService.matchesHash(token, hash)).isTrue();
        assertThat(tokenService.matchesHash("A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1s", hash)).isFalse();
        assertThat(tokenService.matchesHash(token, "bad-hash")).isFalse();
    }
}
