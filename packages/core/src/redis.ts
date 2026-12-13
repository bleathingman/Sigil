import { Redis } from 'ioredis';

const globalForRedis = globalThis as unknown as { sigilRedis?: Redis };

/** Shared Redis/Valkey connection (one per process; reused across dev hot reloads). */
export function getRedis(): Redis {
  if (!globalForRedis.sigilRedis) {
    const url = process.env.REDIS_URL;
    if (!url) throw new Error('REDIS_URL is not set');
    globalForRedis.sigilRedis = new Redis(url, {
      maxRetriesPerRequest: 2,
      enableAutoPipelining: true,
    });
  }
  return globalForRedis.sigilRedis;
}
