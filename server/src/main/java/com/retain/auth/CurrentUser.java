package com.retain.auth;

import java.util.UUID;

/** The authenticated principal placed in the security context by {@link SessionFilter}. */
public record CurrentUser(UUID id, String email) {
}
