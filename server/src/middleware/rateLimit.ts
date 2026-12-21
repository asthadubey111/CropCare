import type { RequestHandler } from 'express';
import { tooManyRequests } from '../errors';

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

function sweep(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/**
 * Small fixed-window limiter. Adequate for a single Cloud Run instance; use a
 * shared store (Redis / Firestore) when the service scales horizontally.
 */
export function rateLimit(options: {
  windowMs: number;
  max: number;
  keyPrefix?: string;
  key?: (ip: string) => string;
}): RequestHandler {
  const prefix = options.keyPrefix ?? 'global';
  const windowMs = options.windowMs;

  return (req, _res, next) => {
    const now = Date.now();
    sweep(now);

    const ip = req.ip ?? 'unknown';
    const key = `${prefix}:${options.key ? options.key(ip) : ip}`;
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.max) {
      next(tooManyRequests());
      return;
    }
    next();
  };
}
