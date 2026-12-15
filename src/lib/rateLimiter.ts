/**
 * Client-Side Rate Limiter
 * Provides basic protection against brute force attacks
 * 
 * NOTE: This is CLIENT-SIDE protection only. True rate limiting
 * must be implemented on the backend/Firebase side.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

interface RateLimitConfig {
  maxAttempts: number;
  windowMs: number;
  blockDurationMs: number;
}

// Rate limit configurations for different actions
const RATE_LIMIT_CONFIGS: Record<string, RateLimitConfig> = {
  'auth:login': {
    maxAttempts: 5, // 5 failed login attempts
    windowMs: 15 * 60 * 1000, // within 15 minutes
    blockDurationMs: 15 * 60 * 1000, // block for 15 minutes
  },
  'auth:register': {
    maxAttempts: 3, // 3 registration attempts
    windowMs: 60 * 60 * 1000, // within 1 hour
    blockDurationMs: 60 * 60 * 1000, // block for 1 hour
  },
  'auth:passwordReset': {
    maxAttempts: 3, // 3 password reset requests
    windowMs: 60 * 60 * 1000, // within 1 hour
    blockDurationMs: 60 * 60 * 1000, // block for 1 hour
  },
  'auth:deleteAccount': {
    maxAttempts: 2, // 2 deletion attempts
    windowMs: 60 * 60 * 1000, // within 1 hour
    blockDurationMs: 60 * 60 * 1000, // block for 1 hour
  },
  'upload:image': {
    maxAttempts: 10, // 10 image uploads
    windowMs: 60 * 60 * 1000, // within 1 hour
    blockDurationMs: 60 * 60 * 1000, // block for 1 hour
  },
};

interface RateLimitData {
  attempts: number[];
  blockedUntil: number;
}

const sessionState = new Map<string, RateLimitData>();
const pendingOperations = new Map<string, Promise<unknown>>();
const MAX_SESSION_ENTRIES = 512;

// Serialize the complete read/update/write cycle so simultaneous taps cannot
// each consume the same remaining attempt. Clearing participates in this queue.
function withRateLimitLock<T>(key: string, operation: () => Promise<T>): Promise<T> {
  const previous = pendingOperations.get(key) || Promise.resolve();
  const next = previous.catch(() => {}).then(operation);
  pendingOperations.set(key, next);
  return next.finally(() => {
    if (pendingOperations.get(key) === next) pendingOperations.delete(key);
  });
}

async function readRateLimit(key: string, now: number): Promise<RateLimitData> {
  const cached = sessionState.get(key);
  if (cached) return cached;
  try {
    const raw = await AsyncStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      attempts: Array.isArray(parsed?.attempts)
        ? parsed.attempts.filter((time: unknown): time is number => typeof time === 'number' && Number.isFinite(time) && time >= 0 && time <= now)
        : [],
      blockedUntil: typeof parsed?.blockedUntil === 'number' && Number.isFinite(parsed.blockedUntil) && parsed.blockedUntil > 0
        ? parsed.blockedUntil : 0,
    };
  } catch {
    return { attempts: [], blockedUntil: 0 };
  }
}

function rememberRateLimit(key: string, data: RateLimitData): void {
  sessionState.delete(key);
  sessionState.set(key, data);
  if (sessionState.size > MAX_SESSION_ENTRIES) sessionState.delete(sessionState.keys().next().value!);
}

async function saveRateLimit(key: string, data: RateLimitData): Promise<void> {
  rememberRateLimit(key, data);
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Enforce the session state even if persistent storage is full/unavailable.
  }
}

/**
 * Check if an action is rate limited
 * @param action Action identifier (e.g., 'auth:login')
 * @param identifier Optional additional identifier (e.g., email address for per-user limits)
 * @returns Object with allowed status and optional retry time
 */
export async function checkRateLimit(
  action: string,
  identifier?: string
): Promise<{ allowed: boolean; retryAfter?: number; attemptsRemaining?: number }> {
  const config = RATE_LIMIT_CONFIGS[action];
  
  // If no config exists for this action, allow it
  if (!config) {
    return { allowed: true };
  }

  const key = `ratelimit:${action}${identifier ? ':' + identifier : ''}`;
  return withRateLimitLock(key, async () => {
    const now = Date.now();
    const data = await readRateLimit(key, now);

    // Check if currently blocked
    if (data.blockedUntil && now < data.blockedUntil) {
      const retryAfter = Math.ceil((data.blockedUntil - now) / 1000);
      return { allowed: false, retryAfter };
    }

    // Clear block if it has expired
    if (data.blockedUntil && now >= data.blockedUntil) {
      data.blockedUntil = 0;
      data.attempts = [];
    }

    // Remove attempts outside the time window
    data.attempts = data.attempts.filter(
      (timestamp: number) => now - timestamp < config.windowMs
    );

    // Check if limit exceeded
    if (data.attempts.length >= config.maxAttempts) {
      data.blockedUntil = now + config.blockDurationMs;
      await saveRateLimit(key, data);
      const retryAfter = Math.ceil(config.blockDurationMs / 1000);
      return { allowed: false, retryAfter };
    }

    // Record this attempt
    data.attempts.push(now);
    await saveRateLimit(key, data);

    return { allowed: true, attemptsRemaining: config.maxAttempts - data.attempts.length };
  });
}

/**
 * Clear rate limit for an action (e.g., after successful login)
 * @param action Action identifier
 * @param identifier Optional identifier
 */
export async function clearRateLimit(
  action: string,
  identifier?: string
): Promise<void> {
  const key = `ratelimit:${action}${identifier ? ':' + identifier : ''}`;
  await withRateLimitLock(key, async () => {
    rememberRateLimit(key, { attempts: [], blockedUntil: 0 });
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // Successful authentication must not fail because cache cleanup failed.
    }
  });
}

/**
 * Format retry time in human-readable format
 * @param seconds Number of seconds
 * @returns Formatted string
 */
export function formatRetryAfter(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} second${seconds !== 1 ? 's' : ''}`;
  }
  
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) {
    return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
  }
  
  const hours = Math.ceil(minutes / 60);
  return `${hours} hour${hours !== 1 ? 's' : ''}`;
}
