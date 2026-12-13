import 'server-only';
import { isIP } from 'node:net';
import { headers } from 'next/headers';
import type { RequestMeta } from '@sigil/core/context';

/**
 * Client IP from X-Forwarded-For, with the same rule Better Auth applies for rate limiting:
 * only a header holding exactly one valid address is trusted. A multi-hop chain could start with
 * a client-supplied value, so it yields null rather than a spoofable address. Production must run
 * behind a reverse proxy that OVERWRITES this header (Caddy does by default); see SECURITY.md.
 */
export function clientIp(h: Headers): string | null {
  const entries = (h.get('x-forwarded-for') ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (entries.length !== 1) return null;
  const [ip] = entries;
  return ip && isIP(ip) !== 0 ? ip : null;
}

export async function getRequestMeta(): Promise<RequestMeta> {
  const h = await headers();
  return {
    requestId: h.get('x-request-id') ?? `req_${crypto.randomUUID().replaceAll('-', '')}`,
    ip: clientIp(h),
    userAgent: h.get('user-agent')?.slice(0, 512) ?? null,
  };
}
