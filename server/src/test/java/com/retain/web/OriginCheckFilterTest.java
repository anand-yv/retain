package com.retain.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class OriginCheckFilterTest {
    private int post(OriginCheckFilter f, String origin, String host) throws Exception {
        var req = new MockHttpServletRequest("POST", "/api/auth/request");
        if (origin != null) req.addHeader("Origin", origin);
        req.addHeader("Host", host);
        var res = new MockHttpServletResponse();
        f.doFilter(req, res, new MockFilterChain());
        return res.getStatus();
    }

    @Test
    void sameHostAndAllowListedOriginsPass_othersAreBlocked() throws Exception {
        var f = new OriginCheckFilter(List.of("https://retain.vercel.app/"));
        assertThat(post(f, "https://api.example.com", "api.example.com")).isEqualTo(200);
        assertThat(post(f, "https://retain.vercel.app", "retain-api.onrender.com")).isEqualTo(200);
        assertThat(post(f, null, "retain-api.onrender.com")).isEqualTo(200);
        assertThat(post(f, "https://evil.example", "retain-api.onrender.com")).isEqualTo(403);
    }
}
