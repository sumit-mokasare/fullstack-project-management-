import { apiResponse } from '../utils/api-response.js';

const maxTrackedIps = 50_000;

export const createRateLimiter = ({ windowMs, limit, message }) => {
  const buckets = new Map();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [ip, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(ip);
    }
  }, Math.min(windowMs, 60_000));
  cleanup.unref();

  return (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    let bucket = buckets.get(ip);

    if (!bucket || bucket.resetAt <= now) {
      if (buckets.size >= maxTrackedIps) {
        for (const [trackedIp, trackedBucket] of buckets) {
          if (trackedBucket.resetAt <= now) buckets.delete(trackedIp);
        }
        if (buckets.size >= maxTrackedIps) {
          return res
            .status(503)
            .json(new apiResponse(503, [], 'Rate limiter capacity is temporarily exhausted'));
        }
      }
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(ip, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, limit - bucket.count);
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.set({
      'RateLimit-Limit': String(limit),
      'RateLimit-Remaining': String(remaining),
      'RateLimit-Reset': String(resetSeconds),
    });

    if (bucket.count > limit) {
      res.set('Retry-After', String(resetSeconds));
      return res.status(429).json(new apiResponse(429, [], message));
    }

    return next();
  };
};

export const apiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: 'Too many API requests. Please try again later.',
});

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Too many authentication attempts. Please try again later.',
});
