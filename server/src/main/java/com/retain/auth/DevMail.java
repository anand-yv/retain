package com.retain.auth;

import java.time.OffsetDateTime;

/** A message that would have been emailed. Returned to the client only in dev-mailbox mode. */
public record DevMail(String to, String subject, String body, String code, OffsetDateTime expiresAt) {
}
