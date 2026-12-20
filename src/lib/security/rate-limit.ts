const bucketMap = new Map<string, number[]>();

/**
 * Simple sliding-window rate limiter per user+action to protect AI & upload routes from bursts.
 */
export function checkRateLimit(
  key: string,
  maxRequests = 30,
  windowMs = 60_000
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const timestamps = (bucketMap.get(key) ?? []).filter((t) => now - t < windowMs);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    return { ok: false, retryAfterSec: Math.ceil((windowMs - (now - oldest)) / 1000) };
  }

  timestamps.push(now);
  bucketMap.set(key, timestamps);
  return { ok: true, retryAfterSec: 0 };
}
