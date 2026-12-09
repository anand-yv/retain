package com.retain.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.retain.RetainProperties;
import com.retain.web.ApiException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Sends the login code through Brevo's transactional email HTTP API. HTTPS is used on purpose: free hosts such
 * as Render block outbound SMTP ports. Nothing is returned to the caller, so the code only exists in the inbox.
 */
@Component
@ConditionalOnProperty(name = "retain.mail-provider", havingValue = "brevo")
class BrevoMailSender implements MailSender {
    private static final Logger log = LoggerFactory.getLogger(BrevoMailSender.class);
    private static final URI ENDPOINT = URI.create("https://api.brevo.com/v3/smtp/email");

    private final RetainProperties props;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    BrevoMailSender(RetainProperties props, ObjectMapper json) {
        if (isBlank(props.brevoApiKey()) || isBlank(props.mailFrom())) {
            throw new IllegalStateException("retain.mail-provider=brevo needs BREVO_API_KEY and RETAIN_MAIL_FROM");
        }
        this.props = props;
        this.json = json;
    }

    @Override
    public Optional<DevMail> sendLoginCode(String to, String code, OffsetDateTime expiresAt) {
        int minutes = props.codeTtlMinutes();
        String text = "Your Retain verification code is " + code + ".\n\nIt expires in " + minutes
                + " minutes. If you didn't ask for it, you can ignore this email.";
        String html = "<div style=\"font-family:Arial,sans-serif;max-width:420px;margin:auto;color:#2a2723\">"
                + "<p style=\"font-size:15px\">Use this code to sign in to <b>Retain</b>:</p>"
                + "<p style=\"font-size:32px;font-weight:700;letter-spacing:6px;background:#f6d86b;"
                + "display:inline-block;padding:10px 18px;border-radius:4px;margin:4px 0\">" + code + "</p>"
                + "<p style=\"font-size:13px;color:#6b665c\">It expires in " + minutes
                + " minutes. If you didn't ask for it, you can ignore this email.</p></div>";
        try {
            String body = json.writeValueAsString(Map.of(
                    "sender", Map.of("name", props.mailFromName(), "email", props.mailFrom()),
                    "to", List.of(Map.of("email", to)),
                    "subject", code + " is your Retain verification code",
                    "htmlContent", html,
                    "textContent", text));
            var req = HttpRequest.newBuilder(ENDPOINT)
                    .timeout(Duration.ofSeconds(10))
                    .header("api-key", props.brevoApiKey())
                    .header("content-type", "application/json")
                    .header("accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            var res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() / 100 != 2) {
                log.error("Brevo rejected the email ({}): {}", res.statusCode(), res.body());
                throw unavailable();
            }
        } catch (java.io.IOException e) {
            log.error("Could not reach Brevo", e);
            throw unavailable();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw unavailable();
        }
        return Optional.empty();
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "We couldn't send the email right now. Please try again in a minute.");
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
