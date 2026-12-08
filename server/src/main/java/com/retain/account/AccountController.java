package com.retain.account;

import com.retain.auth.AuthService;
import com.retain.auth.CurrentUser;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/account")
class AccountController {
    private final AuthService auth;

    AccountController(AuthService auth) {
        this.auth = auth;
    }

    /** Permanently deletes the account and everything synced under it. */
    @DeleteMapping
    ResponseEntity<Void> delete(@AuthenticationPrincipal CurrentUser user) {
        auth.deleteAccount(user.id());
        var clear = ResponseCookie.from("retain_session", "").path("/").maxAge(0).build();
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, clear.toString()).build();
    }
}
