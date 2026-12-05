package com.college.enquiry.security;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Thread-safe fixed-window rate limiter for authentication and public tracking endpoints.
 */
@Service
public class RateLimitService {

    private static final int EVICTION_THRESHOLD = 2_000;

    private static final class WindowCounter {
        private long windowStartEpochSec;
        private final int windowSeconds;
        private int count;

        private WindowCounter(long windowStartEpochSec, int windowSeconds) {
            this.windowStartEpochSec = windowStartEpochSec;
            this.windowSeconds = windowSeconds;
            this.count = 0;
        }
    }

    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    public boolean tryAcquire(String key, int maxAttempts, int windowSeconds) {
        if (maxAttempts <= 0 || windowSeconds <= 0) {
            return true;
        }
        long nowSec = Instant.now().getEpochSecond();
        if (counters.size() >= EVICTION_THRESHOLD) {
            evictExpired(nowSec);
        }
        WindowCounter counter = counters.computeIfAbsent(key, k -> new WindowCounter(nowSec, windowSeconds));
        synchronized (counter) {
            if (nowSec - counter.windowStartEpochSec >= windowSeconds) {
                counter.windowStartEpochSec = nowSec;
                counter.count = 0;
            }
            if (counter.count >= maxAttempts) {
                return false;
            }
            counter.count++;
            return true;
        }
    }

    private void evictExpired(long nowSec) {
        counters.entrySet().removeIf(entry -> {
            WindowCounter c = entry.getValue();
            synchronized (c) {
                return nowSec - c.windowStartEpochSec >= c.windowSeconds;
            }
        });
    }

    public void resetKey(String key) {
        counters.remove(key);
    }

    public void clearAll() {
        counters.clear();
    }
}
