package com.retain.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/** Authenticates requests that carry a valid session cookie. */
public class SessionFilter extends OncePerRequestFilter {
    public static final String COOKIE = "retain_session";
    private final AuthService auth;

    public SessionFilter(AuthService auth) {
        this.auth = auth;
    }

    public static String tokenFrom(HttpServletRequest req) {
        if (req.getCookies() == null) return null;
        for (Cookie c : req.getCookies()) if (COOKIE.equals(c.getName())) return c.getValue();
        return null;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String token = tokenFrom(req);
        if (token != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            auth.findSession(token).ifPresent(user -> {
                var authn = new UsernamePasswordAuthenticationToken(user, token, List.of());
                SecurityContextHolder.getContext().setAuthentication(authn);
            });
        }
        chain.doFilter(req, res);
    }
}
