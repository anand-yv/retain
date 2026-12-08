package com.retain.auth;

import java.time.OffsetDateTime;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Pretends to send email: logs it and hands it back so the UI can render a dummy inbox. */
@Component
@ConditionalOnProperty(name = "retain.dev-mailbox", havingValue = "true")
class DevMailSender implements MailSender {
    private static final Logger log = LoggerFactory.getLogger(DevMailSender.class);

    @Override
    public Optional<DevMail> sendLoginCode(String to, String code, OffsetDateTime expiresAt) {
        log.warn("DEV MAILBOX — login code for {} is {} (not emailed)", to, code);
        return Optional.of(new DevMail(
                to,
                "Your Retain verification code",
                "Use this code to sign in to Retain. It expires in 10 minutes. If you didn't ask for it, ignore this email.",
                code,
                expiresAt));
    }
}
