package com.retain.auth;

import com.retain.RetainProperties;
import com.retain.web.ApiException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    /** Max codes per email in any 10-minute window. */
    private static final int CODES_PER_WINDOW = 5;

    private final JdbcClient jdbc;
    private final MailSender mail;
    private final RetainProperties props;
    private final RateLimiter perIp = new RateLimiter(30, 10 * 60_000L);

    public AuthService(JdbcClient jdbc, MailSender mail, RetainProperties props) {
        this.jdbc = jdbc;
        this.mail = mail;
        this.props = props;
    }

    public static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    @Transactional
    public Optional<DevMail> requestCode(String rawEmail, String clientIp) {
        if (!perIp.tryAcquire(clientIp)) throw tooMany();
        String email = normalize(rawEmail);
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);

        int recent = jdbc.sql("SELECT count(*) FROM login_codes WHERE email = :e AND created_at > :since")
                .param("e", email).param("since", now.minusMinutes(10)).query(Integer.class).single();
        if (recent >= CODES_PER_WINDOW) throw tooMany();

        // Only the newest code is valid.
        jdbc.sql("UPDATE login_codes SET consumed = TRUE WHERE email = :e AND NOT consumed").param("e", email).update();

        String code = Tokens.sixDigitCode();
        OffsetDateTime expires = now.plusMinutes(props.codeTtlMinutes());
        jdbc.sql("INSERT INTO login_codes (email, code_hash, expires_at) VALUES (:e, :h, :x)")
                .param("e", email).param("h", Tokens.codeHash(email, code)).param("x", expires).update();
        return mail.sendLoginCode(email, code, expires);
    }

    public record Login(CurrentUser user, String sessionToken) {
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Login verify(String rawEmail, String code, String clientIp) {
        if (!perIp.tryAcquire("v:" + clientIp)) throw tooMany();
        String email = normalize(rawEmail);
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);

        var row = jdbc.sql("""
                SELECT id, code_hash, attempts FROM login_codes
                WHERE email = :e AND NOT consumed AND expires_at > :now
                ORDER BY created_at DESC LIMIT 1 FOR UPDATE
                """).param("e", email).param("now", now)
                .query((rs, n) -> new Object[]{rs.getLong("id"), rs.getString("code_hash"), rs.getInt("attempts")})
                .optional().orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "That code has expired. Request a new one."));
        long id = (Long) row[0];
        int attempts = (Integer) row[2];
        if (attempts >= props.maxCodeAttempts()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many wrong attempts. Request a new code.");
        }
        if (!Tokens.constantTimeEquals((String) row[1], Tokens.codeHash(email, code))) {
            jdbc.sql("UPDATE login_codes SET attempts = attempts + 1 WHERE id = :id").param("id", id).update();
            throw new ApiException(HttpStatus.BAD_REQUEST, "That code isn't right. Check it and try again.");
        }
        jdbc.sql("UPDATE login_codes SET consumed = TRUE WHERE id = :id").param("id", id).update();

        UUID userId = jdbc.sql("""
                INSERT INTO users (id, email) VALUES (:id, :e)
                ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
                RETURNING id
                """).param("id", UUID.randomUUID()).param("e", email).query(UUID.class).single();

        String token = Tokens.sessionToken();
        jdbc.sql("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (:h, :u, :x)")
                .param("h", Tokens.sha256(token)).param("u", userId).param("x", now.plusDays(props.sessionDays())).update();
        return new Login(new CurrentUser(userId, email), token);
    }

    /** Resolve a cookie token to its user, or empty if unknown/expired. */
    public Optional<CurrentUser> findSession(String token) {
        return jdbc.sql("""
                SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = :h AND s.expires_at > :now
                """).param("h", Tokens.sha256(token)).param("now", OffsetDateTime.now(ZoneOffset.UTC))
                .query((rs, n) -> new CurrentUser(rs.getObject("id", UUID.class), rs.getString("email"))).optional();
    }

    public void logout(String token) {
        jdbc.sql("DELETE FROM sessions WHERE token_hash = :h").param("h", Tokens.sha256(token)).update();
    }

    /** Deletes the user; sessions and synced records go with them (ON DELETE CASCADE). */
    public void deleteAccount(UUID userId) {
        jdbc.sql("DELETE FROM users WHERE id = :id").param("id", userId).update();
    }

    private static ApiException tooMany() {
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many attempts. Please wait a few minutes.");
    }
}
