package com.college.enquiry.phase6;

import com.college.enquiry.entity.PlatformRole;
import com.college.enquiry.entity.User;
import com.college.enquiry.entity.UserMfaSecret;
import com.college.enquiry.repository.UserMfaSecretRepository;
import com.college.enquiry.repository.UserRepository;
import com.college.enquiry.security.RateLimitService;
import com.college.enquiry.service.TotpMfaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(properties = {
        "spring.session.store-type=jdbc",
        "spring.autoconfigure.exclude="
})
class Phase4SessionAndMfaRemediationTests {

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserMfaSecretRepository userMfaSecretRepository;

    @Autowired
    private TotpMfaService totpMfaService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private RateLimitService rateLimitService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User studentA;
    private User studentB;

    @BeforeEach
    void setup() {
        rateLimitService.clearAll();
        jdbcTemplate.update("DELETE FROM SPRING_SESSION_ATTRIBUTES");
        jdbcTemplate.update("DELETE FROM SPRING_SESSION");
        deleteIfPresent("session.student.a@example.test");
        deleteIfPresent("session.student.b@example.test");

        studentA = createStudent("session.student.a@example.test", "Session Student A");
        studentB = createStudent("session.student.b@example.test", "Session Student B");
    }

    private void deleteIfPresent(String email) {
        userRepository.findByEmailNormalized(email).ifPresent(existing -> {
            userMfaSecretRepository.findByUser_Id(existing.getId())
                    .ifPresent(userMfaSecretRepository::delete);
            userRepository.delete(existing);
        });
    }

    private User createStudent(String email, String fullName) {
        User u = new User(
                UUID.randomUUID().toString(),
                email,
                email,
                fullName,
                PlatformRole.USER,
                true
        );
        u.setPasswordHash(passwordEncoder.encode("Password#123"));
        u.setEmailVerified(true);
        return userRepository.save(u);
    }

    private record ClientSession(HttpClient client, CookieManager cookies) {
        String xsrfToken() {
            return cookies.getCookieStore().getCookies().stream()
                    .filter(c -> "XSRF-TOKEN".equals(c.getName()))
                    .map(HttpCookie::getValue)
                    .findFirst()
                    .orElse("");
        }
    }

    private ClientSession newClient() {
        CookieManager cm = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        HttpClient client = HttpClient.newBuilder().cookieHandler(cm).build();
        return new ClientSession(client, cm);
    }

    private String baseUrl(String path) {
        return "http://localhost:" + port + path;
    }

    private void initCsrf(ClientSession session) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(baseUrl("/api/v1/auth/csrf"))).GET().build();
        HttpResponse<String> res = session.client().send(req, HttpResponse.BodyHandlers.ofString());
        assertThat(res.statusCode()).isEqualTo(200);
    }

    private HttpResponse<String> postJson(ClientSession session, String path, String json) throws Exception {
        initCsrf(session);
        HttpRequest req = HttpRequest.newBuilder(URI.create(baseUrl(path)))
                .header("Content-Type", "application/json")
                .header("X-XSRF-TOKEN", session.xsrfToken())
                .POST(HttpRequest.BodyPublishers.ofString(json))
                .build();
        return session.client().send(req, HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> get(ClientSession session, String path) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(baseUrl(path))).GET().build();
        return session.client().send(req, HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> delete(ClientSession session, String path) throws Exception {
        initCsrf(session);
        HttpRequest req = HttpRequest.newBuilder(URI.create(baseUrl(path)))
                .header("X-XSRF-TOKEN", session.xsrfToken())
                .DELETE()
                .build();
        return session.client().send(req, HttpResponse.BodyHandlers.ofString());
    }

    private void login(ClientSession session, String email, String totpCode) throws Exception {
        String body = totpCode == null
                ? "{\"email\":\"" + email + "\",\"password\":\"Password#123\"}"
                : "{\"email\":\"" + email + "\",\"password\":\"Password#123\",\"totpCode\":\"" + totpCode + "\"}";
        HttpResponse<String> res = postJson(session, "/api/v1/auth/login", body);
        assertThat(res.statusCode()).isEqualTo(200);
    }

    @Test
    @DisplayName("Defect 1: JDBC-backed active sessions list 1/2 user sessions, isolate users, exclude expired rows, reject unauthenticated, and revoke cleanly")
    void activeSessionsJdbcPersistenceIsolationAndRevocation() throws Exception {
        // 6. Unauthorized access rejected
        ClientSession anon = newClient();
        assertThat(get(anon, "/api/v1/auth/sessions").statusCode()).isIn(401, 403);
        assertThat(delete(anon, "/api/v1/auth/sessions/some-id").statusCode()).isIn(401, 403);

        // 1. One authenticated session
        ClientSession sA1 = newClient();
        login(sA1, studentA.getEmailNormalized(), null);
        HttpResponse<String> oneSessionRes = get(sA1, "/api/v1/auth/sessions");
        assertThat(oneSessionRes.statusCode()).isEqualTo(200);
        JsonNode oneData = objectMapper.readTree(oneSessionRes.body()).get("data");
        assertThat(oneData.size()).isEqualTo(1);
        assertThat(oneData.get(0).get("current").asBoolean()).isTrue();

        // 2. Two authenticated sessions for the same user
        ClientSession sA2 = newClient();
        login(sA2, studentA.getEmailNormalized(), null);
        HttpResponse<String> twoSessionRes = get(sA1, "/api/v1/auth/sessions");
        assertThat(twoSessionRes.statusCode()).isEqualTo(200);
        JsonNode twoData = objectMapper.readTree(twoSessionRes.body()).get("data");
        assertThat(twoData.size()).isEqualTo(2);

        String otherSessionId = null;
        int currentCount = 0;
        for (JsonNode item : twoData) {
            if (item.get("current").asBoolean()) {
                currentCount++;
            } else {
                otherSessionId = item.get("sessionId").asText();
            }
        }
        assertThat(currentCount).isEqualTo(1);
        assertThat(otherSessionId).isNotBlank();

        // 3. Sessions belonging to different users are isolated
        ClientSession sB = newClient();
        login(sB, studentB.getEmailNormalized(), null);
        JsonNode bData = objectMapper.readTree(get(sB, "/api/v1/auth/sessions").body()).get("data");
        assertThat(bData.size()).isEqualTo(1);
        assertThat(objectMapper.readTree(get(sA1, "/api/v1/auth/sessions").body()).get("data").size()).isEqualTo(2);

        // Cross-user revocation rejected with 404
        assertThat(delete(sB, "/api/v1/auth/sessions/" + otherSessionId).statusCode()).isEqualTo(404);

        // 5. Expired sessions are excluded & invalid session cookie is rejected
        long now = System.currentTimeMillis();
        jdbcTemplate.update(
                "INSERT INTO SPRING_SESSION (PRIMARY_ID, SESSION_ID, CREATION_TIME, LAST_ACCESS_TIME, MAX_INACTIVE_INTERVAL, EXPIRY_TIME, PRINCIPAL_NAME) VALUES (?, ?, ?, ?, ?, ?, ?)",
                UUID.randomUUID().toString(),
                UUID.randomUUID().toString(),
                now - 120_000L,
                now - 90_000L,
                30,
                now - 60_000L,
                studentA.getEmailNormalized()
        );
        assertThat(objectMapper.readTree(get(sA1, "/api/v1/auth/sessions").body()).get("data").size()).isEqualTo(2);

        ClientSession forged = newClient();
        HttpRequest forgedReq = HttpRequest.newBuilder(URI.create(baseUrl("/api/v1/auth/sessions")))
                .header("Cookie", "COLLEGE_SESSION=invalid-forged-session-id")
                .GET()
                .build();
        assertThat(forged.client().send(forgedReq, HttpResponse.BodyHandlers.ofString()).statusCode()).isIn(401, 403);

        // 4. Revocation of another active session invalidates sA2 immediately
        assertThat(delete(sA1, "/api/v1/auth/sessions/" + otherSessionId).statusCode()).isEqualTo(200);
        assertThat(objectMapper.readTree(get(sA1, "/api/v1/auth/sessions").body()).get("data").size()).isEqualTo(1);
        assertThat(get(sA2, "/api/v1/auth/me").statusCode()).isEqualTo(401);
    }

    private record MfaEnrollment(String secret, String recoveryCode1, String recoveryCode2) {}

    private MfaEnrollment enrollMfa(ClientSession session) throws Exception {
        HttpResponse<String> setupRes = postJson(session, "/api/v1/auth/mfa/setup", "{}");
        assertThat(setupRes.statusCode()).isEqualTo(200);
        String secret = objectMapper.readTree(setupRes.body()).get("data").get("secretBase32").asText();
        String code = totpMfaService.generateCodeAtInstant(secret, Instant.now());

        HttpResponse<String> verifyRes = postJson(session, "/api/v1/auth/mfa/verify", "{\"code\":\"" + code + "\"}");
        assertThat(verifyRes.statusCode()).isEqualTo(200);
        JsonNode codes = objectMapper.readTree(verifyRes.body()).get("data").get("recoveryCodes");
        assertThat(codes.size()).isGreaterThanOrEqualTo(2);
        return new MfaEnrollment(secret, codes.get(0).asText(), codes.get(1).asText());
    }

    @Test
    @DisplayName("Defect 2: MFA disable supports 6-digit TOTP and single-use recovery codes while rejecting invalid, reused, malformed, and unauthorized attempts")
    void mfaDisableSupportsTotpAndOneTimeRecoveryCodes() throws Exception {
        // 6. Unauthorized disable attempt
        ClientSession anon = newClient();
        assertThat(postJson(anon, "/api/v1/auth/mfa/disable",
                "{\"currentPassword\":\"Password#123\",\"code\":\"123456\"}").statusCode()).isIn(401, 403);

        ClientSession sA = newClient();
        login(sA, studentA.getEmailNormalized(), null);
        MfaEnrollment enrolled = enrollMfa(sA);

        // 5. Malformed input rejected with 400
        assertThat(postJson(sA, "/api/v1/auth/mfa/disable",
                "{\"currentPassword\":\"Password#123\",\"code\":\"bad-code!\"}").statusCode()).isEqualTo(400);
        assertThat(postJson(sA, "/api/v1/auth/mfa/disable",
                "{\"currentPassword\":\"Password#123\",\"code\":\"12345\"}").statusCode()).isEqualTo(400);
        assertThat(postJson(sA, "/api/v1/auth/mfa/disable",
                "{\"currentPassword\":\"Password#123\",\"code\":\"\"}").statusCode()).isEqualTo(400);

        // 3. Invalid recovery code (well-formed format, wrong value) rejected with 401
        assertThat(postJson(sA, "/api/v1/auth/mfa/disable",
                "{\"currentPassword\":\"Password#123\",\"code\":\"ZZZZ-9999\"}").statusCode()).isEqualTo(401);

        // 4. Reused recovery code: consume recoveryCode1 during login, then reject on disable
        ClientSession sAOther = newClient();
        login(sAOther, studentA.getEmailNormalized(), enrolled.recoveryCode1());
        assertThat(postJson(sA, "/api/v1/auth/mfa/disable",
                "{\"currentPassword\":\"Password#123\",\"code\":\"" + enrolled.recoveryCode1() + "\"}").statusCode()).isEqualTo(401);

        // 2. Valid unused recovery code disables MFA cleanly
        HttpResponse<String> disableByRecovery = postJson(sA, "/api/v1/auth/mfa/disable",
                "{\"currentPassword\":\"Password#123\",\"code\":\"" + enrolled.recoveryCode2() + "\"}");
        assertThat(disableByRecovery.statusCode()).isEqualTo(200);
        assertThat(objectMapper.readTree(disableByRecovery.body()).get("data").get("enabled").asBoolean()).isFalse();

        // 1. Re-enroll and verify valid 6-digit TOTP code disables MFA cleanly (preserving anti-replay)
        MfaEnrollment reEnrolled = enrollMfa(sA);
        UserMfaSecret secretRow = userMfaSecretRepository.findByUser_Id(studentA.getId()).orElseThrow();
        secretRow.setLastUsedTimeStep((Instant.now().getEpochSecond() / 30L) - 2L);
        userMfaSecretRepository.saveAndFlush(secretRow);
        String nextTotp = totpMfaService.generateCodeAtInstant(reEnrolled.secret(), Instant.now());

        HttpResponse<String> disableByTotp = postJson(sA, "/api/v1/auth/mfa/disable",
                "{\"currentPassword\":\"Password#123\",\"code\":\"" + nextTotp + "\"}");
        assertThat(disableByTotp.statusCode()).isEqualTo(200);
        assertThat(objectMapper.readTree(disableByTotp.body()).get("data").get("enabled").asBoolean()).isFalse();
    }
}
