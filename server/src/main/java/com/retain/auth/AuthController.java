package com.retain.auth;

import com.retain.RetainProperties;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
class AuthController {
    private static final String EMAIL_RE = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$";

    record CodeRequest(@NotBlank(message = "Email is required") @Size(max = 254, message = "Email is too long")
                       @Pattern(regexp = EMAIL_RE, message = "Enter a valid email address") String email) {
    }

    record VerifyRequest(@NotBlank @Size(max = 254) @Pattern(regexp = EMAIL_RE, message = "Enter a valid email address") String email,
                         @Pattern(regexp = "\\d{6}", message = "The code is 6 digits") String code) {
    }

    record UserView(UUID id, String email) {
    }

    private final AuthService auth;
    private final RetainProperties props;

    AuthController(AuthService auth, RetainProperties props) {
        this.auth = auth;
        this.props = props;
    }

    @PostMapping("/request")
    Map<String, Object> request(@Valid @RequestBody CodeRequest body, HttpServletRequest req) {
        return auth.requestCode(body.email(), req.getRemoteAddr())
                .<Map<String, Object>>map(m -> Map.of("devMail", m))
                .orElse(Map.of());
    }

    @PostMapping("/verify")
    ResponseEntity<UserView> verify(@Valid @RequestBody VerifyRequest body, HttpServletRequest req) {
        var login = auth.verify(body.email(), body.code(), req.getRemoteAddr());
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie(login.sessionToken(), Duration.ofDays(props.sessionDays())).toString())
                .body(new UserView(login.user().id(), login.user().email()));
    }

    @GetMapping("/me")
    UserView me(@AuthenticationPrincipal CurrentUser user) {
        return new UserView(user.id(), user.email());
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(Authentication authentication) {
        if (authentication != null && authentication.getCredentials() instanceof String token) auth.logout(token);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO).toString()).build();
    }

    private ResponseCookie cookie(String value, Duration maxAge) {
        return ResponseCookie.from(SessionFilter.COOKIE, value)
                .httpOnly(true).secure(props.secureCookies()).sameSite("Lax").path("/").maxAge(maxAge).build();
    }
}
