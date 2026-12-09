package com.retain;

import jakarta.annotation.PostConstruct;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

/** Refuses to boot in a configuration that would be unsafe on a public server. */
@Component
class StartupChecks {
    private final RetainProperties props;
    private final Environment env;

    StartupChecks(RetainProperties props, Environment env) {
        this.props = props;
        this.env = env;
    }

    @PostConstruct
    void check() {
        if (env.acceptsProfiles(Profiles.of("prod")) && (props.devMailbox() || !props.secureCookies())) {
            throw new IllegalStateException("The prod profile needs dev-mailbox=false and secure-cookies=true.");
        }
        if (env.acceptsProfiles(Profiles.of("prod"))) {
            requireSet("DB_URL (spring.datasource.url)", env.getProperty("spring.datasource.url"));
            requireSet("DB_USER (spring.datasource.username)", env.getProperty("spring.datasource.username"));
            requireSet("DB_PASSWORD (spring.datasource.password)", env.getProperty("spring.datasource.password"));
            requireSet("BREVO_API_KEY", props.mailApiKey());
            requireSet("RETAIN_MAIL_FROM", props.mailFrom());
            requireSet("RETAIN_ALLOWED_ORIGINS", String.join(",", props.allowedOrigins()));
        }
        if (props.devMailbox() && props.secureCookies()) {
            throw new IllegalStateException(
                    "RETAIN_DEV_MAILBOX=true hands login codes to anyone; it must not run with secure cookies (production).");
        }
    }

    /** Spring leaves an unset ${VAR} as literal text, so blank AND placeholder-looking values both count as missing. */
    private static void requireSet(String name, String value) {
        if (value == null || value.isBlank() || value.contains("${")) {
            throw new IllegalStateException("Missing required setting for the prod profile: " + name);
        }
    }
}
