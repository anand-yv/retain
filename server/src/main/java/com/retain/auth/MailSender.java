package com.retain.auth;

import java.util.Optional;

/**
 * Delivers login codes. The only implementation today is {@link DevMailSender}; a real SMTP/API sender
 * can replace it without touching {@link AuthService}.
 */
public interface MailSender {
    /** @return the message, if this sender wants it shown to the caller (dev inbox); otherwise empty. */
    Optional<DevMail> sendLoginCode(String to, String code, java.time.OffsetDateTime expiresAt);
}
