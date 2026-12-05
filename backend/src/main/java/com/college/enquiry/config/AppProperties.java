package com.college.enquiry.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Application-level configuration properties.
 * Maps configuration with the "app" prefix in application.yaml.
 */
@Component
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private String name = "AI College Enquiry Assistant";
    private String version = "1.0.0";
    private String description = "AI College Enquiry Assistant - Phase 3 Authentication & Multi-Tenancy";
    private String apiPrefix = "/api/v1";
    private Auth auth = new Auth();
    private Security security = new Security();
    private Rag rag = new Rag();
    private Mail mail = new Mail();

    public AppProperties() {
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getVersion() {
        return version;
    }

    public void setVersion(String version) {
        this.version = version;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getApiPrefix() {
        return apiPrefix;
    }

    public void setApiPrefix(String apiPrefix) {
        this.apiPrefix = apiPrefix;
    }

    public Auth getAuth() {
        return auth;
    }

    public void setAuth(Auth auth) {
        this.auth = auth;
    }

    public Security getSecurity() {
        return security;
    }

    public void setSecurity(Security security) {
        this.security = security;
    }

    public Rag getRag() {
        return rag;
    }

    public void setRag(Rag rag) {
        this.rag = rag;
    }

    public Mail getMail() {
        return mail;
    }

    public void setMail(Mail mail) {
        this.mail = mail;
    }

    public static class Auth {
        private boolean selfRegistrationEnabled = true;
        private int loginMaxAttempts = 5;
        private int loginWindowSeconds = 300;
        private int trackingMaxAttempts = 10;
        private int trackingWindowSeconds = 300;
        private int trackingTokenTtlDays = 90;
        private int passwordResetMaxAttempts = 5;
        private int passwordResetWindowSeconds = 300;
        private int verificationResendMaxAttempts = 5;
        private int verificationResendWindowSeconds = 300;

        public boolean isSelfRegistrationEnabled() {
            return selfRegistrationEnabled;
        }

        public void setSelfRegistrationEnabled(boolean selfRegistrationEnabled) {
            this.selfRegistrationEnabled = selfRegistrationEnabled;
        }

        public int getLoginMaxAttempts() {
            return loginMaxAttempts;
        }

        public void setLoginMaxAttempts(int loginMaxAttempts) {
            this.loginMaxAttempts = loginMaxAttempts;
        }

        public int getLoginWindowSeconds() {
            return loginWindowSeconds;
        }

        public void setLoginWindowSeconds(int loginWindowSeconds) {
            this.loginWindowSeconds = loginWindowSeconds;
        }

        public int getTrackingMaxAttempts() {
            return trackingMaxAttempts;
        }

        public void setTrackingMaxAttempts(int trackingMaxAttempts) {
            this.trackingMaxAttempts = trackingMaxAttempts;
        }

        public int getTrackingWindowSeconds() {
            return trackingWindowSeconds;
        }

        public void setTrackingWindowSeconds(int trackingWindowSeconds) {
            this.trackingWindowSeconds = trackingWindowSeconds;
        }

        public int getTrackingTokenTtlDays() {
            return trackingTokenTtlDays;
        }

        public void setTrackingTokenTtlDays(int trackingTokenTtlDays) {
            this.trackingTokenTtlDays = trackingTokenTtlDays;
        }

        public int getPasswordResetMaxAttempts() {
            return passwordResetMaxAttempts;
        }

        public void setPasswordResetMaxAttempts(int passwordResetMaxAttempts) {
            this.passwordResetMaxAttempts = passwordResetMaxAttempts;
        }

        public int getPasswordResetWindowSeconds() {
            return passwordResetWindowSeconds;
        }

        public void setPasswordResetWindowSeconds(int passwordResetWindowSeconds) {
            this.passwordResetWindowSeconds = passwordResetWindowSeconds;
        }

        public int getVerificationResendMaxAttempts() {
            return verificationResendMaxAttempts;
        }

        public void setVerificationResendMaxAttempts(int verificationResendMaxAttempts) {
            this.verificationResendMaxAttempts = verificationResendMaxAttempts;
        }

        public int getVerificationResendWindowSeconds() {
            return verificationResendWindowSeconds;
        }

        public void setVerificationResendWindowSeconds(int verificationResendWindowSeconds) {
            this.verificationResendWindowSeconds = verificationResendWindowSeconds;
        }
    }

    public static class Security {
        private List<String> allowedOrigins = List.of("http://localhost:5173");
        private String mfaEncryptionKey = "";

        public List<String> getAllowedOrigins() {
            return allowedOrigins;
        }

        public void setAllowedOrigins(List<String> allowedOrigins) {
            this.allowedOrigins = allowedOrigins;
        }

        public String getMfaEncryptionKey() {
            return mfaEncryptionKey;
        }

        public void setMfaEncryptionKey(String mfaEncryptionKey) {
            this.mfaEncryptionKey = mfaEncryptionKey;
        }
    }

    public static class Rag {
        private String provider = "local";
        private boolean strictConfigValidation = false;
        private String storageRoot = "./storage/kb";
        private long maxFileSizeBytes = 10_485_760L;
        private int chunkSizeChars = 1200;
        private int chunkOverlapChars = 200;
        private int topK = 5;
        private double similarityThreshold = 0.25d;
        private int chatMaxAttempts = 5;
        private int chatWindowSeconds = 60;

        public String getProvider() {
            return provider;
        }

        public void setProvider(String provider) {
            this.provider = provider;
        }

        public boolean isStrictConfigValidation() {
            return strictConfigValidation;
        }

        public void setStrictConfigValidation(boolean strictConfigValidation) {
            this.strictConfigValidation = strictConfigValidation;
        }

        public String getStorageRoot() {
            return storageRoot;
        }

        public void setStorageRoot(String storageRoot) {
            this.storageRoot = storageRoot;
        }

        public long getMaxFileSizeBytes() {
            return maxFileSizeBytes;
        }

        public void setMaxFileSizeBytes(long maxFileSizeBytes) {
            this.maxFileSizeBytes = maxFileSizeBytes;
        }

        public int getChunkSizeChars() {
            return chunkSizeChars;
        }

        public void setChunkSizeChars(int chunkSizeChars) {
            this.chunkSizeChars = chunkSizeChars;
        }

        public int getChunkOverlapChars() {
            return chunkOverlapChars;
        }

        public void setChunkOverlapChars(int chunkOverlapChars) {
            this.chunkOverlapChars = chunkOverlapChars;
        }

        public int getTopK() {
            return topK;
        }

        public void setTopK(int topK) {
            this.topK = topK;
        }

        public double getSimilarityThreshold() {
            return similarityThreshold;
        }

        public void setSimilarityThreshold(double similarityThreshold) {
            this.similarityThreshold = similarityThreshold;
        }

        public int getChatMaxAttempts() {
            return chatMaxAttempts;
        }

        public void setChatMaxAttempts(int chatMaxAttempts) {
            this.chatMaxAttempts = chatMaxAttempts;
        }

        public int getChatWindowSeconds() {
            return chatWindowSeconds;
        }

        public void setChatWindowSeconds(int chatWindowSeconds) {
            this.chatWindowSeconds = chatWindowSeconds;
        }
    }

    public static class Mail {
        private boolean enabled = false;
        private String fromAddress = "no-reply@college-assistant.local";
        private String fromName = "AI College Enquiry Assistant";
        private String frontendBaseUrl = "http://localhost:5173";

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public String getFromAddress() {
            return fromAddress;
        }

        public void setFromAddress(String fromAddress) {
            this.fromAddress = fromAddress;
        }

        public String getFromName() {
            return fromName;
        }

        public void setFromName(String fromName) {
            this.fromName = fromName;
        }

        public String getFrontendBaseUrl() {
            return frontendBaseUrl;
        }

        public void setFrontendBaseUrl(String frontendBaseUrl) {
            this.frontendBaseUrl = frontendBaseUrl;
        }
    }
}
