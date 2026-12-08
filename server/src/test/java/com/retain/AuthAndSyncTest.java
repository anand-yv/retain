package com.retain;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.*;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AuthAndSyncTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> pg = new PostgreSQLContainer<>("postgres:17-alpine");

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("retain.dev-mailbox", () -> "true");
    }

    @Autowired TestRestTemplate http;
    @Autowired ObjectMapper json;

    private HttpHeaders jsonHeaders(String cookie) {
        var h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        if (cookie != null) h.add(HttpHeaders.COOKIE, cookie);
        return h;
    }

    private ResponseEntity<JsonNode> post(String path, Object body, String cookie) {
        return http.exchange(path, HttpMethod.POST, new HttpEntity<>(body, jsonHeaders(cookie)), JsonNode.class);
    }

    private ResponseEntity<JsonNode> get(String path, String cookie) {
        return http.exchange(path, HttpMethod.GET, new HttpEntity<>(jsonHeaders(cookie)), JsonNode.class);
    }

    /** Runs the whole email-code flow and returns the session cookie. */
    private String signIn(String email) {
        var req = post("/api/auth/request", Map.of("email", email), null);
        assertThat(req.getStatusCode()).isEqualTo(HttpStatus.OK);
        String code = req.getBody().get("devMail").get("code").asText();
        var res = post("/api/auth/verify", Map.of("email", email, "code", code), null);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        String cookie = res.getHeaders().getFirst(HttpHeaders.SET_COOKIE);
        assertThat(cookie).contains("HttpOnly").contains("SameSite=Lax");
        return cookie.split(";")[0];
    }

    @Test
    void protectedEndpointsRequireSession() {
        assertThat(get("/api/auth/me", null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(get("/api/sync/pull", null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void emailCodeLoginCreatesAccountAndSession() {
        String cookie = signIn("Ada@Example.com");
        var me = get("/api/auth/me", cookie);
        assertThat(me.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(me.getBody().get("email").asText()).isEqualTo("ada@example.com");
    }

    @Test
    void wrongCodeIsRejectedAndLocksAfterTooManyAttempts() {
        var req = post("/api/auth/request", Map.of("email", "bob@example.com"), null);
        String real = req.getBody().get("devMail").get("code").asText();
        String wrong = real.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) {
            assertThat(post("/api/auth/verify", Map.of("email", "bob@example.com", "code", wrong), null).getStatusCode())
                    .isEqualTo(HttpStatus.BAD_REQUEST);
        }
        // Even the correct code is refused once attempts are exhausted.
        assertThat(post("/api/auth/verify", Map.of("email", "bob@example.com", "code", real), null).getStatusCode())
                .isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
    }

    @Test
    void codeCannotBeReused() {
        var req = post("/api/auth/request", Map.of("email", "reuse@example.com"), null);
        String code = req.getBody().get("devMail").get("code").asText();
        assertThat(post("/api/auth/verify", Map.of("email", "reuse@example.com", "code", code), null).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(post("/api/auth/verify", Map.of("email", "reuse@example.com", "code", code), null).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void invalidEmailIsRejected() {
        assertThat(post("/api/auth/request", Map.of("email", "nope"), null).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void syncIsLastWriteWinsAndIsolatedPerUser() {
        String a = signIn("sync-a@example.com");
        String b = signIn("sync-b@example.com");

        Map<String, Object> v1 = Map.of("kind", "topics", "id", "11111111-1111-1111-1111-111111111111", "updatedAt", 1000, "deleted", false,
                "data", Map.of("title", "Old"));
        Map<String, Object> v2 = Map.of("kind", "topics", "id", "11111111-1111-1111-1111-111111111111", "updatedAt", 2000, "deleted", false,
                "data", Map.of("title", "New"));
        Map<String, Object> stale = Map.of("kind", "topics", "id", "11111111-1111-1111-1111-111111111111", "updatedAt", 1500, "deleted", false,
                "data", Map.of("title", "Stale"));

        assertThat(post("/api/sync/push", Map.of("changes", List.of(v1)), a).getBody().get("accepted").asInt()).isEqualTo(1);
        assertThat(post("/api/sync/push", Map.of("changes", List.of(v2)), a).getBody().get("accepted").asInt()).isEqualTo(1);
        assertThat(post("/api/sync/push", Map.of("changes", List.of(stale)), a).getBody().get("accepted").asInt()).isZero();

        JsonNode pulled = get("/api/sync/pull?since=0", a).getBody();
        assertThat(pulled.get("changes")).hasSize(1);
        assertThat(pulled.get("changes").get(0).get("data").get("title").asText()).isEqualTo("New");
        assertThat(pulled.get("hasMore").asBoolean()).isFalse();

        // Incremental pull from the cursor returns nothing new.
        long cursor = pulled.get("cursor").asLong();
        assertThat(get("/api/sync/pull?since=" + cursor, a).getBody().get("changes")).isEmpty();

        // Another account sees none of it.
        assertThat(get("/api/sync/pull?since=0", b).getBody().get("changes")).isEmpty();
    }

    @Test
    void pushRejectsUnknownKinds() {
        String c = signIn("kinds@example.com");
        var bad = Map.of("kind", "secrets", "id", "x", "updatedAt", 1, "deleted", false, "data", Map.of());
        assertThat(post("/api/sync/push", Map.of("changes", List.of(bad)), c).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void crossSiteOriginIsBlockedOnWrites() {
        String c = signIn("csrf@example.com");
        var h = jsonHeaders(c);
        h.add("Origin", "https://evil.example");
        var res = http.exchange("/api/account", HttpMethod.DELETE, new HttpEntity<>(h), JsonNode.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(get("/api/auth/me", c).getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void logoutEndsSessionAndDeleteAccountErasesData() {
        String c = signIn("bye@example.com");
        post("/api/sync/push", Map.of("changes", List.of(Map.of("kind", "plans", "id", "p1", "updatedAt", 5, "deleted", false, "data", Map.of("title", "x")))), c);

        var out = post("/api/auth/logout", null, c);
        assertThat(out.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(get("/api/auth/me", c).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        String again = signIn("bye@example.com");
        assertThat(get("/api/sync/pull?since=0", again).getBody().get("changes")).hasSize(1);
        var del = http.exchange(URI.create("/api/account"), HttpMethod.DELETE, new HttpEntity<>(jsonHeaders(again)), Void.class);
        assertThat(del.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(get("/api/auth/me", again).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        // Signing up again with the same email yields a fresh, empty account.
        String fresh = signIn("bye@example.com");
        assertThat(get("/api/sync/pull?since=0", fresh).getBody().get("changes")).isEmpty();
    }
}
