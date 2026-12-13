import { errors } from './errors.ts';
import { getRedis } from './redis.ts';

export interface RateLimitRule {
  /** Window length in seconds. */
  window: number;
  /** Maximum requests per window. */
  max: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Seconds until the window resets when not allowed, otherwise null. */
  retryAfter: number | null;
}

// Increment-and-check in one atomic step, so concurrent requests cannot all slip past a stale read.
const FIXED_WINDOW = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then redis.call('EXPIRE', KEYS[1], ARGV[1]); ttl = tonumber(ARGV[1]) end
return {count, ttl}
`;

/** Records one hit against `key` and reports whether it is within `rule`. */
export async function consumeRateLimit(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
  const [count, ttl] = (await getRedis().eval(FIXED_WINDOW, 1, `rl:${key}`, rule.window)) as [
    number,
    number,
  ];
  const allowed = count <= rule.max;
  return {
    allowed,
    remaining: Math.max(rule.max - count, 0),
    retryAfter: allowed ? null : Math.max(ttl, 1),
  };
}

/** Like `consumeRateLimit` but throws RATE_LIMITED when the limit is exceeded. */
export async function enforceRateLimit(key: string, rule: RateLimitRule): Promise<void> {
  const result = await consumeRateLimit(key, rule);
  if (!result.allowed) throw errors.rateLimited(result.retryAfter ?? rule.window);
}
