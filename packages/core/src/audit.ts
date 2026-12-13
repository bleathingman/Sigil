import { isIP } from 'node:net';
import type { AuditActorType, DbClient, Prisma } from '@sigil/db';
import { newId } from './ids.ts';
import type { RequestMeta, UserContext } from './context.ts';

/**
 * Truncates an IP to its network prefix (/24 for IPv4, /48 for IPv6) before it is stored.
 * Enough for abuse investigation; not enough to identify a household.
 */
export function ipPrefix(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const version = isIP(ip);
  if (version === 4) return `${ip.split('.').slice(0, 3).join('.')}.0/24`;
  if (version === 6) {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
    if (mapped?.[1]) return ipPrefix(mapped[1]);
    const groups = expandIPv6(ip).slice(0, 3);
    return `${groups.join(':')}::/48`;
  }
  return null;
}

function expandIPv6(ip: string): string[] {
  const [head = '', tail = ''] = ip.split('::');
  const headParts = head ? head.split(':') : [];
  const tailParts = tail ? tail.split(':') : [];
  const missing = 8 - headParts.length - tailParts.length;
  return [...headParts, ...Array<string>(Math.max(missing, 0)).fill('0'), ...tailParts].map(
    (group) => group.toLowerCase().replace(/^0+(?=.)/, ''),
  );
}

const SENSITIVE_KEY = /pass(word)?|secret|token|key|code|otp|authorization|cookie/i;

/** Removes values of sensitive-looking keys so secrets can never end up in the audit trail. */
export function redactMetadata(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactMetadata);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [
        key,
        SENSITIVE_KEY.test(key) ? '[redacted]' : redactMetadata(inner),
      ]),
    );
  }
  return value;
}

export interface AuditEntry {
  workspaceId?: string | null;
  actorType: AuditActorType;
  actorId?: string | null;
  actorLabel?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
  meta?: RequestMeta;
}

/** Appends an audit entry. Pass the transaction client so the entry commits with the change it records. */
export async function recordAudit(db: DbClient, entry: AuditEntry): Promise<void> {
  await db.auditLog.create({
    data: {
      id: newId('auditLog'),
      workspaceId: entry.workspaceId ?? null,
      actorType: entry.actorType,
      actorId: entry.actorId ?? null,
      actorLabel: entry.actorLabel ?? null,
      action: entry.action,
      targetType: entry.targetType ?? null,
      targetId: entry.targetId ?? null,
      metadata: entry.metadata
        ? (redactMetadata(entry.metadata) as Prisma.InputJsonValue)
        : undefined,
      ipPrefix: ipPrefix(entry.meta?.ip),
      requestId: entry.meta?.requestId ?? null,
    },
  });
}

/** Convenience for the common case of a signed-in user acting. */
export function userAudit(
  ctx: UserContext,
  entry: Omit<AuditEntry, 'actorType' | 'actorId' | 'actorLabel' | 'meta'>,
): AuditEntry {
  return {
    ...entry,
    // Staff acting through the admin console use actorType STAFF (admin helpers, Phase 6).
    actorType: 'USER',
    actorId: ctx.actor.userId,
    actorLabel: ctx.actor.email,
    meta: ctx.meta,
  };
}
