package com.college.enquiry.phase6;

import com.college.enquiry.config.AppProperties;
import com.college.enquiry.rag.DocumentStorageService;
import com.college.enquiry.repository.UserMfaSecretRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.service.CollegeAnalyticsService;
import com.college.enquiry.service.TotpMfaService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.nio.file.Path;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

class Phase6UnitTests {

    @Test
    @DisplayName("TOTP encrypts secrets at rest with AES-256-GCM and validates RFC 6238 codes strictly within +/- 1 step")
    void totpShouldEncryptAtRestAndValidateWindow() {
        AppProperties props = new AppProperties();
        props.getSecurity().setMfaEncryptionKey("unit-test-mfa-encryption-key-32b!");
        TotpMfaService mfaService = new TotpMfaService(
                mock(UserMfaSecretRepository.class),
                mock(UserRepository.class),
                new BCryptPasswordEncoder(4),
                props
        );
        String secret = TotpMfaService.encodeBase32("12345678901234567890".getBytes());
        String encrypted = mfaService.encryptSecret(secret);
        assertThat(encrypted).startsWith("enc:v1:");
        assertThat(encrypted).doesNotContain(secret);
        assertThat(mfaService.decryptSecret(encrypted)).isEqualTo(secret);

        Instant baseTime = Instant.ofEpochSecond(1_700_000_015L);
        String currentCode = mfaService.generateCodeAtInstant(secret, baseTime);
        assertThat(currentCode).matches("^[0-9]{6}$");
        assertThat(mfaService.verifyCodeAtInstant(secret, currentCode, baseTime)).isTrue();
        assertThat(mfaService.verifyCodeAtInstant(secret, currentCode, baseTime.plusSeconds(30))).isTrue();
        assertThat(mfaService.verifyCodeAtInstant(secret, currentCode, baseTime.plusSeconds(90))).isFalse();
        assertThat(mfaService.verifyCodeAtInstant(secret, "abcdef", baseTime)).isFalse();
        assertThat(mfaService.verifyCodeAtInstant(secret, "", baseTime)).isFalse();
    }

    @Test
    @DisplayName("CSV cell sanitizer neutralizes formula injection prefixes including leading tabs/whitespace")
    void csvSanitizerShouldPreventFormulaInjection() {
        assertThat(CollegeAnalyticsService.sanitizeCsvCell("=1+1"))
                .isEqualTo("\"'=1+1\"");
        assertThat(CollegeAnalyticsService.sanitizeCsvCell("+SUM(A1:A2)"))
                .isEqualTo("\"'+SUM(A1:A2)\"");
        assertThat(CollegeAnalyticsService.sanitizeCsvCell("-1+2"))
                .isEqualTo("\"'-1+2\"");
        assertThat(CollegeAnalyticsService.sanitizeCsvCell("@SUM(A1:A2)"))
                .isEqualTo("\"'@SUM(A1:A2)\"");
        assertThat(CollegeAnalyticsService.sanitizeCsvCell("  =2+2"))
                .isEqualTo("\"'  =2+2\"");
        assertThat(CollegeAnalyticsService.sanitizeCsvCell("\t=1+1"))
                .isEqualTo("\"'\t=1+1\"");
        assertThat(CollegeAnalyticsService.sanitizeCsvCell("\tfoo"))
                .isEqualTo("\"'\tfoo\"");
        assertThat(CollegeAnalyticsService.sanitizeCsvCell("\nfoo"))
                .isEqualTo("\"' foo\"");
        assertThat(CollegeAnalyticsService.sanitizeCsvCell("Aditi \"A\" Sharma"))
                .isEqualTo("\"Aditi \"\"A\"\" Sharma\"");
        assertThat(CollegeAnalyticsService.sanitizeCsvCell("Normal Safe Value"))
                .isEqualTo("\"Normal Safe Value\"");
    }

    @Test
    @DisplayName("DocumentStorageService rejects path traversal segments and escaped absolute paths")
    void storageServiceShouldRejectPathTraversal() {
        AppProperties props = new AppProperties();
        props.getRag().setStorageRoot(Path.of("target", "test-storage-guard").toString());
        DocumentStorageService storageService = new DocumentStorageService(props);

        assertThatThrownBy(() -> storageService.load("../../etc/passwd"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> storageService.save("/tmp/outside.pdf", new byte[]{1}))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> storageService.deleteIfExists("students/1/../2/doc.pdf"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
