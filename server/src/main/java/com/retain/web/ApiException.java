package com.retain.web;

import org.springframework.http.HttpStatus;

/** An error that should reach the client as {"message": "..."} with the given status. */
public class ApiException extends RuntimeException {
    private final HttpStatus status;

    public ApiException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus status() {
        return status;
    }
}
