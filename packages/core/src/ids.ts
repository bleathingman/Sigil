import { randomBytes } from 'node:crypto';

/** Crockford base32 alphabet (lowercase): no i, l, o, u — unambiguous when read aloud or copied. */
const CROCKFORD = '0123456789abcdefghjkmnpqrstvwxyz';

/** Encodes bytes as Crockford base32 (no padding). */
export function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += CROCKFORD[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += CROCKFORD[(value << (5 - bits)) & 31];
  return out;
}

/**
 * Prefixes for every application-generated identifier. IDs are 128 random bits, so they are
 * unguessable and leak no ordering or volume information (ARCHITECTURE D13).
 */
export const ID_PREFIX = {
  user: 'usr',
  session: 'sess',
  account: 'acc',
  verification: 'vrf',
  twoFactor: 'tfa',
  workspace: 'ws',
  membership: 'mem',
  invitation: 'inv',
  plan: 'plan',
  auditLog: 'aud',
  request: 'req',
} as const;

export type IdKind = keyof typeof ID_PREFIX;

export function newId(kind: IdKind): string {
  return `${ID_PREFIX[kind]}_${encodeBase32(randomBytes(16))}`;
}

const ID_PATTERN = /^[a-z]{2,5}_[0-9a-hjkmnp-tv-z]{26}$/;

/** True when `value` has the shape of an ID of the given kind. Use to reject garbage input early. */
export function isId(kind: IdKind, value: unknown): value is string {
  return (
    typeof value === 'string' && ID_PATTERN.test(value) && value.startsWith(`${ID_PREFIX[kind]}_`)
  );
}
