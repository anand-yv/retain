package com.retain;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "retain")
public record RetainProperties(
        boolean devMailbox,
        boolean secureCookies,
        int sessionDays,
        int codeTtlMinutes,
        int maxCodeAttempts) {
}
