package com.college.enquiry.service;

import com.college.enquiry.config.AppProperties;
import com.college.enquiry.dto.Phase6GovernanceDtos.MfaSetupResponse;
import com.college.enquiry.dto.Phase6GovernanceDtos.MfaStatusResponse;
import com.college.enquiry.entity.User;
import com.college.enquiry.entity.UserMfaSecret;
import com.college.enquiry.repository.UserMfaSecretRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.UserPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;

/**
 * RFC 6238 TOTP MFA enrollment, AES-256-GCM secret encryption at rest,
 * anti-replay time-step tracking, hashed recovery codes, and login verification (B-09).
 */
@Service
public class TotpMfaService {

    private static final String BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final String RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final String ENC_PREFIX = "enc:v1:";
    private static final String DEFAULT_DEV_KEY = "dev-only-fallback-mfa-encryption-key-change-in-prod";
    private static final int SECRET_NUM_BYTES = 20;
    private static final int TIME_STEP_SECONDS = 30;
    private static final int ALLOWED_WINDOW_STEPS = 1;
    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_BITS = 128;
    private static final int RECOVERY_CODE_COUNT = 8;
    private static final String ISSUER = "CollegeEnquiryAssistant";

    private final SecureRandom secureRandom = new SecureRandom();
    private final UserMfaSecretRepository mfaSecretRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AppProperties appProperties;

    public TotpMfaService(
            UserMfaSecretRepository mfaSecretRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            AppProperties appProperties) {
        this.mfaSecretRepository = mfaSecretRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.appProperties = appProperties;
    }

    @Transactional(readOnly = true)
    public MfaStatusResponse getStatus(Long userPkId) {
        return mfaSecretRepository.findByUser_Id(userPkId)
                .map(s -> new MfaStatusResponse(s.isEnabled(), s.getVerifiedAt()))
                .orElse(new MfaStatusResponse(false, null));
    }

    @Transactional(readOnly = true)
    public boolean isMfaEnabled(Long userPkId) {
        if (userPkId == null) {
            return false;
        }
        return mfaSecretRepository.findByUser_Id(userPkId)
                .map(UserMfaSecret::isEnabled)
                .orElse(false);
    }

    @Transactional
    public MfaSetupResponse beginEnrollment(UserPrincipal principal) {
        if (principal == null) {
            throw new AccessDeniedException("Authentication is required");
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new AccessDeniedException("Authentication is required"));

        String secretBase32 = generateBase32Secret();
        String encryptedSecret = encryptSecret(secretBase32);

        UserMfaSecret record = mfaSecretRepository.findByUserIdForUpdate(user.getId())
                .orElseGet(() -> new UserMfaSecret(user, encryptedSecret));
        record.setSecretBase32(encryptedSecret);
        record.setEnabled(false);
        record.setVerifiedAt(null);
        record.setLastUsedTimeStep(null);
        record.setRecoveryCodesHash(null);
        mfaSecretRepository.save(record);

        String label = URLEncoder.encode(ISSUER + ":" + user.getEmail(), StandardCharsets.UTF_8);
        String encodedIssuer = URLEncoder.encode(ISSUER, StandardCharsets.UTF_8);
        String otpauthUri = "otpauth://totp/" + label
                + "?secret=" + secretBase32
                + "&issuer=" + encodedIssuer
                + "&digits=6&period=30";
        return new MfaSetupResponse(secretBase32, otpauthUri);
    }

    @Transactional
    public MfaStatusResponse verifyAndEnable(Long userPkId, String code) {
        UserMfaSecret record = mfaSecretRepository.findByUserIdForUpdate(userPkId)
                .orElseThrow(() -> new IllegalStateException("MFA enrollment has not been initiated"));

        String decryptedSecret = decryptSecret(record.getSecretBase32());
        long matchedStep = findMatchedTimeStep(decryptedSecret, code, Instant.now());
        if (matchedStep < 0) {
            throw new BadCredentialsException("Invalid MFA verification code");
        }
        if (record.getLastUsedTimeStep() != null && matchedStep <= record.getLastUsedTimeStep()) {
            throw new BadCredentialsException("MFA verification code has already been used");
        }

        List<String> plaintextRecoveryCodes = generateRecoveryCodes();
        String hashedRecoveryList = plaintextRecoveryCodes.stream()
                .map(TotpMfaService::hashRecoveryCode)
                .reduce((a, b) -> a + "," + b)
                .orElse("");

        record.setEnabled(true);
        record.setVerifiedAt(Instant.now());
        record.setLastUsedTimeStep(matchedStep);
        record.setRecoveryCodesHash(hashedRecoveryList);
        UserMfaSecret saved = mfaSecretRepository.save(record);
        return new MfaStatusResponse(saved.isEnabled(), saved.getVerifiedAt(), plaintextRecoveryCodes);
    }

    @Transactional
    public MfaStatusResponse disableMfa(Long userPkId, String currentPassword, String code) {
        User user = userRepository.findById(userPkId)
                .orElseThrow(() -> new AccessDeniedException("Authentication is required"));
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new BadCredentialsException("Current password is incorrect");
        }
        UserMfaSecret record = mfaSecretRepository.findByUserIdForUpdate(userPkId)
                .orElseThrow(() -> new IllegalStateException("MFA is not enabled on this account"));
        if (record.isEnabled()) {
            verifyOrConsumeCode(record, code);
        }
        record.setEnabled(false);
        record.setVerifiedAt(null);
        record.setLastUsedTimeStep(null);
        record.setRecoveryCodesHash(null);
        mfaSecretRepository.save(record);
        return new MfaStatusResponse(false, null);
    }

    @Transactional
    public void verifyLoginChallenge(Long userPkId, String providedCode) {
        UserMfaSecret record = mfaSecretRepository.findByUserIdForUpdate(userPkId).orElse(null);
        if (record == null || !record.isEnabled()) {
            return;
        }
        if (providedCode == null || providedCode.isBlank()) {
            throw new BadCredentialsException("MFA verification code is required");
        }
        verifyOrConsumeCode(record, providedCode.trim());
        mfaSecretRepository.saveAndFlush(record);
    }

    private void verifyOrConsumeCode(UserMfaSecret record, String providedCode) {
        String trimmed = providedCode.trim();
        if (trimmed.matches("^[0-9]{6}$")) {
            String decryptedSecret = decryptSecret(record.getSecretBase32());
            long matchedStep = findMatchedTimeStep(decryptedSecret, trimmed, Instant.now());
            if (matchedStep < 0) {
                throw new BadCredentialsException("Invalid MFA verification code");
            }
            if (record.getLastUsedTimeStep() != null && matchedStep <= record.getLastUsedTimeStep()) {
                throw new BadCredentialsException("MFA verification code has already been used");
            }
            record.setLastUsedTimeStep(matchedStep);
            return;
        }

        if (consumeRecoveryCode(record, trimmed)) {
            return;
        }
        throw new BadCredentialsException("Invalid MFA verification code");
    }

    private boolean consumeRecoveryCode(UserMfaSecret record, String rawRecoveryCode) {
        String existing = record.getRecoveryCodesHash();
        if (existing == null || existing.isBlank()) {
            return false;
        }
        String candidateHash = hashRecoveryCode(rawRecoveryCode);
        List<String> hashes = new ArrayList<>(Arrays.asList(existing.split(",")));
        int matchedIndex = -1;
        for (int i = 0; i < hashes.size(); i++) {
            String h = hashes.get(i).trim();
            if (!h.isEmpty() && constantTimeEquals(h, candidateHash)) {
                matchedIndex = i;
            }
        }
        if (matchedIndex < 0) {
            return false;
        }
        hashes.remove(matchedIndex);
        record.setRecoveryCodesHash(String.join(",", hashes));
        return true;
    }

    public boolean verifyCode(String base32Secret, String code) {
        return verifyCodeAtInstant(base32Secret, code, Instant.now());
    }

    public boolean verifyCodeAtInstant(String base32Secret, String code, Instant now) {
        return findMatchedTimeStep(base32Secret, code, now) >= 0;
    }

    public long findMatchedTimeStep(String base32Secret, String code, Instant now) {
        if (base32Secret == null || base32Secret.isBlank() || code == null) {
            return -1L;
        }
        String cleanCode = code.trim();
        if (!cleanCode.matches("^[0-9]{6}$")) {
            return -1L;
        }
        long currentWindow = now.getEpochSecond() / TIME_STEP_SECONDS;
        for (int offset = -ALLOWED_WINDOW_STEPS; offset <= ALLOWED_WINDOW_STEPS; offset++) {
            long candidateStep = currentWindow + offset;
            if (candidateStep < 0) {
                continue;
            }
            String expected = generateCodeForCounter(base32Secret, candidateStep);
            if (constantTimeEquals(expected, cleanCode)) {
                return candidateStep;
            }
        }
        return -1L;
    }

    public String generateCodeAtInstant(String base32Secret, Instant instant) {
        long counter = instant.getEpochSecond() / TIME_STEP_SECONDS;
        return generateCodeForCounter(base32Secret, counter);
    }

    public String encryptSecret(String plaintextBase32) {
        byte[] iv = new byte[GCM_IV_LENGTH];
        secureRandom.nextBytes(iv);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, resolveAesKey(), new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] ciphertext = cipher.doFinal(plaintextBase32.getBytes(StandardCharsets.UTF_8));
            byte[] combined = new byte[iv.length + ciphertext.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(ciphertext, 0, combined, iv.length, ciphertext.length);
            return ENC_PREFIX + Base64.getEncoder().encodeToString(combined);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Failed to encrypt MFA secret", ex);
        }
    }

    public String decryptSecret(String storedValue) {
        if (storedValue == null || !storedValue.startsWith(ENC_PREFIX)) {
            return storedValue;
        }
        byte[] combined = Base64.getDecoder().decode(storedValue.substring(ENC_PREFIX.length()));
        if (combined.length <= GCM_IV_LENGTH) {
            throw new IllegalStateException("Corrupted encrypted MFA secret");
        }
        byte[] iv = Arrays.copyOfRange(combined, 0, GCM_IV_LENGTH);
        byte[] ciphertext = Arrays.copyOfRange(combined, GCM_IV_LENGTH, combined.length);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, resolveAesKey(), new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] plainBytes = cipher.doFinal(ciphertext);
            return new String(plainBytes, StandardCharsets.UTF_8);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Failed to decrypt MFA secret", ex);
        }
    }

    private SecretKeySpec resolveAesKey() {
        String configured = appProperties != null && appProperties.getSecurity() != null
                ? appProperties.getSecurity().getMfaEncryptionKey()
                : "";
        String material = (configured != null && !configured.isBlank()) ? configured.trim() : DEFAULT_DEV_KEY;
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(material.getBytes(StandardCharsets.UTF_8));
            return new SecretKeySpec(digest, "AES");
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private List<String> generateRecoveryCodes() {
        List<String> codes = new ArrayList<>(RECOVERY_CODE_COUNT);
        for (int i = 0; i < RECOVERY_CODE_COUNT; i++) {
            StringBuilder sb = new StringBuilder(9);
            for (int c = 0; c < 8; c++) {
                if (c == 4) {
                    sb.append('-');
                }
                sb.append(RECOVERY_ALPHABET.charAt(secureRandom.nextInt(RECOVERY_ALPHABET.length())));
            }
            codes.add(sb.toString());
        }
        return codes;
    }

    private static String hashRecoveryCode(String rawCode) {
        String normalized = rawCode.trim().toUpperCase(Locale.ROOT);
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(normalized.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private String generateCodeForCounter(String base32Secret, long counter) {
        byte[] key = decodeBase32(base32Secret);
        byte[] counterBytes = ByteBuffer.allocate(8).putLong(counter).array();
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] hash = mac.doFinal(counterBytes);
            int offset = hash[hash.length - 1] & 0x0F;
            int binary = ((hash[offset] & 0x7F) << 24)
                    | ((hash[offset + 1] & 0xFF) << 16)
                    | ((hash[offset + 2] & 0xFF) << 8)
                    | (hash[offset + 3] & 0xFF);
            int otp = binary % 1_000_000;
            return String.format(Locale.ROOT, "%06d", otp);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Failed to compute TOTP code", ex);
        }
    }

    private String generateBase32Secret() {
        byte[] buffer = new byte[SECRET_NUM_BYTES];
        secureRandom.nextBytes(buffer);
        return encodeBase32(buffer);
    }

    public static String encodeBase32(byte[] data) {
        StringBuilder sb = new StringBuilder((data.length * 8 + 4) / 5);
        int buffer = 0;
        int bitsLeft = 0;
        for (byte b : data) {
            buffer = (buffer << 8) | (b & 0xFF);
            bitsLeft += 8;
            while (bitsLeft >= 5) {
                sb.append(BASE32_ALPHABET.charAt((buffer >> (bitsLeft - 5)) & 0x1F));
                bitsLeft -= 5;
            }
        }
        if (bitsLeft > 0) {
            sb.append(BASE32_ALPHABET.charAt((buffer << (5 - bitsLeft)) & 0x1F));
        }
        return sb.toString();
    }

    public static byte[] decodeBase32(String base32) {
        String normalized = base32.trim().replace("=", "").toUpperCase(Locale.ROOT);
        int outLen = (normalized.length() * 5) / 8;
        byte[] result = new byte[outLen];
        int buffer = 0;
        int bitsLeft = 0;
        int index = 0;
        for (int i = 0; i < normalized.length(); i++) {
            int val = BASE32_ALPHABET.indexOf(normalized.charAt(i));
            if (val < 0) {
                throw new IllegalArgumentException("Invalid Base32 TOTP secret");
            }
            buffer = (buffer << 5) | val;
            bitsLeft += 5;
            if (bitsLeft >= 8) {
                result[index++] = (byte) ((buffer >> (bitsLeft - 8)) & 0xFF);
                bitsLeft -= 8;
            }
        }
        return result;
    }

    private boolean constantTimeEquals(String a, String b) {
        if (a.length() != b.length()) {
            return false;
        }
        int diff = 0;
        for (int i = 0; i < a.length(); i++) {
            diff |= a.charAt(i) ^ b.charAt(i);
        }
        return diff == 0;
    }
}
