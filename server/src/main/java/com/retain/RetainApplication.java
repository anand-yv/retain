package com.retain;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class) // we authenticate via session cookies, not users/passwords
@ConfigurationPropertiesScan
public class RetainApplication {
    public static void main(String[] args) {
        SpringApplication.run(RetainApplication.class, args);
    }
}
