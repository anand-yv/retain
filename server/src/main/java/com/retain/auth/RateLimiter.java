package com.retain.auth;

import java.util.concurrent.ConcurrentHashMap;

/** Small in-memory fixed-window limiter, good enough for a single API instance. */
final class RateLimiter {
    private record Window(long start, int count) {
    }

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
    private final int max;
    private final long windowMillis;

    RateLimiter(int max, long windowMillis) {
        this.max = max;
        this.windowMillis = windowMillis;
    }

    /** @return true if the call is allowed. */
    boolean tryAcquire(String key) {
        long now = System.currentTimeMillis();
        if (windows.size() > 10_000) windows.entrySet().removeIf(e -> now - e.getValue().start() > windowMillis);
        Window w = windows.compute(key, (k, cur) ->
                cur == null || now - cur.start() > windowMillis ? new Window(now, 1) : new Window(cur.start(), cur.count() + 1));
        return w.count() <= max;
    }
}
