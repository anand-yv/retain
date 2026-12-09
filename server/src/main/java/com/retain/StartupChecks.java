package com.retain;

import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Component;

/** Refuses to boot in a configuration that would be unsafe on a public server. */
@Component
class StartupChecks {
    private final RetainProperties props;

    StartupChecks(RetainProperties props) {
        this.props = props;
    }

    @PostConstruct
    void check() {
        if (props.devMailbox() && props.secureCookies()) {
            throw new IllegalStateException(
                    "RETAIN_DEV_MAILBOX=true hands login codes to anyone; it must not run with secure cookies (production).");
        }
    }
}
