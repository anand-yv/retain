package com.retain.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.util.Set;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * CSRF defence for a cookie-session JSON API: a state-changing request carrying an Origin header must come
 * from the same host that served it. Combined with SameSite=Lax cookies this blocks cross-site form posts.
 */
public class OriginCheckFilter extends OncePerRequestFilter {
    private static final Set<String> SAFE = Set.of("GET", "HEAD", "OPTIONS", "TRACE");

    /** Extra origins (scheme://host[:port]) trusted to call the API, e.g. the Vercel site that proxies to us. */
    private final Set<String> allowed;

    public OriginCheckFilter(java.util.Collection<String> allowedOrigins) {
        this.allowed = allowedOrigins.stream()
                .map(o -> o.trim().replaceAll("/+$", "").toLowerCase(java.util.Locale.ROOT))
                .filter(o -> !o.isEmpty()).collect(java.util.stream.Collectors.toUnmodifiableSet());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String origin = req.getHeader("Origin");
        if (origin != null && !SAFE.contains(req.getMethod()) && !sameHost(origin, req.getHeader("Host")) && !allowed.contains(origin.toLowerCase(java.util.Locale.ROOT))) {
            res.setStatus(HttpServletResponse.SC_FORBIDDEN);
            res.setContentType("application/json");
            res.getWriter().write("{\"message\":\"Cross-site request blocked\"}");
            return;
        }
        chain.doFilter(req, res);
    }

    private static boolean sameHost(String origin, String host) {
        if (host == null) return false;
        try {
            URI uri = URI.create(origin);
            String authority = uri.getPort() == -1 ? uri.getHost() : uri.getHost() + ":" + uri.getPort();
            return authority.equalsIgnoreCase(host);
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
