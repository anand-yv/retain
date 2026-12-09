package com.retain.auth;

import com.retain.RetainProperties;
import com.retain.web.ApiException;
import io.mailtrap.client.MailtrapClient;
import io.mailtrap.config.MailtrapConfig;
import io.mailtrap.factory.MailtrapClientFactory;
import io.mailtrap.model.request.emails.Address;
import io.mailtrap.model.request.emails.MailtrapMail;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Emails the login code through Mailtrap's sending API (HTTPS, so it also works on hosts that block SMTP).
 * Nothing is returned to the caller: the code exists only in the user's inbox.
 */
@Component
@ConditionalOnProperty(name = "retain.mail-provider", havingValue = "mailtrap")
class MailtrapMailSender implements MailSender {
    private static final Logger log = LoggerFactory.getLogger(MailtrapMailSender.class);

    private final RetainProperties props;
    private final MailtrapClient client;

    MailtrapMailSender(RetainProperties props) {
        if (isBlank(props.mailApiToken()) || isBlank(props.mailFrom())) {
            throw new IllegalStateException("retain.mail-provider=mailtrap needs MAILTRAP_API_TOKEN and RETAIN_MAIL_FROM");
        }
        this.props = props;
        this.client = MailtrapClientFactory.createMailtrapClient(
                new MailtrapConfig.Builder().token(props.mailApiToken()).build());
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
            client.send(MailtrapMail.builder()
                    .from(new Address(props.mailFrom(), props.mailFromName()))
                    .to(List.of(new Address(to)))
                    .subject(code + " is your Retain verification code")
                    .text(text)
                    .html(html)
                    .category("Login code")
                    .build());
        } catch (Exception e) {
            log.error("Mailtrap could not send the login email", e);
            throw new ApiException(HttpStatus.BAD_GATEWAY, "We couldn't send the email right now. Please try again in a minute.");
        }
        return Optional.empty();
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
