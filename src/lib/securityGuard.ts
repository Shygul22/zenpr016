/**
 * Client-side rate limiting & login attempt protection.
 * Complements edge WAF / Cloudflare rate-limiting rules.
 */

interface AttemptRecord {
  count: number;
  firstAttemptAt: number;
  lockedUntil: number;
}

const PREFIX = "ott_rate_limit:";

export const checkRateLimit = (
  actionKey: string,
  maxAttempts = 5,
  windowMs = 60_000,
  lockoutMs = 60_000
): { allowed: boolean; retryAfterSec: number } => {
  try {
    const now = Date.now();
    const raw = localStorage.getItem(`${PREFIX}${actionKey}`);
    const record: AttemptRecord = raw
      ? (JSON.parse(raw) as AttemptRecord)
      : { count: 0, firstAttemptAt: now, lockedUntil: 0 };

    if (record.lockedUntil > now) {
      return {
        allowed: false,
        retryAfterSec: Math.ceil((record.lockedUntil - now) / 1000),
      };
    }

    if (now - record.firstAttemptAt > windowMs) {
      localStorage.setItem(
        `${PREFIX}${actionKey}`,
        JSON.stringify({ count: 1, firstAttemptAt: now, lockedUntil: 0 })
      );
      return { allowed: true, retryAfterSec: 0 };
    }

    const nextCount = record.count + 1;
    const lockedUntil = nextCount > maxAttempts ? now + lockoutMs : 0;

    localStorage.setItem(
      `${PREFIX}${actionKey}`,
      JSON.stringify({
        count: nextCount,
        firstAttemptAt: record.firstAttemptAt,
        lockedUntil,
      })
    );

    if (lockedUntil > 0) {
      return {
        allowed: false,
        retryAfterSec: Math.ceil(lockoutMs / 1000),
      };
    }

    return { allowed: true, retryAfterSec: 0 };
  } catch {
    return { allowed: true, retryAfterSec: 0 };
  }
};

export const resetRateLimit = (actionKey: string): void => {
  localStorage.removeItem(`${PREFIX}${actionKey}`);
};
