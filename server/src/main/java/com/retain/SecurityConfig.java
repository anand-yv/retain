package com.retain;

import com.retain.auth.AuthService;
import com.retain.auth.SessionFilter;
import com.retain.web.OriginCheckFilter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
class SecurityConfig {

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http, AuthService auth, RetainProperties props) throws Exception {
        var session = new SessionFilter(auth);
        http
                // Stateless cookie-session API: CSRF is handled by SameSite=Lax cookies + the Origin check below.
                .csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers("/api/auth/request", "/api/auth/verify").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().denyAll())
                .exceptionHandling(e -> e.authenticationEntryPoint((req, res, ex) -> {
                    res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    res.setContentType("application/json");
                    res.getWriter().write("{\"message\":\"Not signed in\"}");
                }))
                .addFilterBefore(session, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(new OriginCheckFilter(props.allowedOrigins()), SessionFilter.class);
        return http.build();
    }
}
