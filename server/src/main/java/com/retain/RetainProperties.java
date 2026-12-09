package com.retain;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "retain")
public record RetainProperties(
        boolean devMailbox,
        boolean secureCookies,
        int sessionDays,
        int codeTtlMinutes,
        int maxCodeAttempts,
        /** "mailtrap" to send real email; empty when dev-mailbox is on. */
        String mailProvider,
        String mailApiToken,
        /** Verified sender address (must belong to a domain verified in Mailtrap). */
        String mailFrom,
        String mailFromName,
        /** Browser origins allowed to call the API from another host (e.g. the Vercel URL). */
        List<String> allowedOrigins) {
}
