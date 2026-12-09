package com.retain;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class StartupChecksTest {
    private static RetainProperties props(boolean devMailbox, boolean secureCookies) {
        return new RetainProperties(devMailbox, secureCookies, 30, 10, 5, "", "", "", "Retain", List.of());
    }

    private static MockEnvironment env(String profile) {
        var e = new MockEnvironment();
        e.setActiveProfiles(profile);
        return e;
    }

    private static MockEnvironment prodEnv(String dbUrl) {
        var e = env("prod");
        e.setProperty("spring.datasource.url", dbUrl);
        e.setProperty("spring.datasource.username", "u");
        e.setProperty("spring.datasource.password", "p");
        return e;
    }

    private static RetainProperties prodProps(String apiKey, String from, List<String> origins) {
        return new RetainProperties(false, true, 30, 10, 5, "brevo", apiKey, from, "Retain", origins);
    }

    @Test
    void prodRefusesDevMailboxOrInsecureCookies() {
        assertThatThrownBy(() -> new StartupChecks(props(true, true), env("prod")).check()).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new StartupChecks(props(false, false), env("prod")).check()).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void prodNeedsEverySetting() {
        var origins = List.of("https://retain.vercel.app");
        assertThatCode(() -> new StartupChecks(prodProps("key", "a@b.co", origins), prodEnv("jdbc:postgresql://h/db")).check()).doesNotThrowAnyException();
        // unset ${VARS} stay as literal text in Spring, and blanks are missing too
        assertThatThrownBy(() -> new StartupChecks(prodProps("${BREVO_API_KEY}", "a@b.co", origins), prodEnv("jdbc:postgresql://h/db")).check()).hasMessageContaining("BREVO_API_KEY");
        assertThatThrownBy(() -> new StartupChecks(prodProps("key", "", origins), prodEnv("jdbc:postgresql://h/db")).check()).hasMessageContaining("RETAIN_MAIL_FROM");
        assertThatThrownBy(() -> new StartupChecks(prodProps("key", "a@b.co", List.of()), prodEnv("jdbc:postgresql://h/db")).check()).hasMessageContaining("RETAIN_ALLOWED_ORIGINS");
        assertThatThrownBy(() -> new StartupChecks(prodProps("key", "a@b.co", origins), prodEnv("${DB_URL}")).check()).hasMessageContaining("DB_URL");
    }

    @Test
    void devAllowsTheDevMailbox() {
        assertThatCode(() -> new StartupChecks(props(true, false), env("dev")).check()).doesNotThrowAnyException();
    }
}
