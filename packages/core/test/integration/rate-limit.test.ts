import { afterAll, describe, expect, it } from 'vitest';
import { randomToken } from '../../src/crypto.ts';
import { consumeRateLimit, enforceRateLimit } from '../../src/rate-limit.ts';
import { getRedis } from '../../src/redis.ts';

afterAll(async () => {
  await getRedis().quit();
});

describe('fixed-window rate limiter (Redis)', () => {
  it('allows exactly `max` hits per window', async () => {
    const key = `test:${randomToken(8)}`;
    const results = [];
    for (let i = 0; i < 5; i += 1)
      results.push(await consumeRateLimit(key, { window: 60, max: 3 }));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false, false]);
    expect(results[3]?.retryAfter).toBeGreaterThan(0);
    await expect(enforceRateLimit(key, { window: 60, max: 3 })).rejects.toThrow(/Too many/);
  });

  it('is atomic under concurrency', async () => {
    const key = `test:${randomToken(8)}`;
    const results = await Promise.all(
      Array.from({ length: 50 }, () => consumeRateLimit(key, { window: 60, max: 10 })),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(10);
  });
});
