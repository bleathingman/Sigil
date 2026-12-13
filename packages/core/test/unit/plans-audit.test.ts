import { describe, expect, it } from 'vitest';
import { ipPrefix, redactMetadata } from '../../src/audit.ts';
import { effectiveLimits, withinLimit } from '../../src/plans.ts';
import { slugify } from '../../src/workspaces.ts';
import { TEST_LIMITS } from '../helpers.ts';

describe('plan limits', () => {
  it('merges workspace overrides over plan limits', () => {
    const limits = effectiveLimits(TEST_LIMITS, { maxMembers: null, maxScripts: 50 });
    expect(limits.maxMembers).toBeNull();
    expect(limits.maxScripts).toBe(50);
    expect(limits.maxServices).toBe(TEST_LIMITS.maxServices);
  });

  it('rejects malformed stored limits instead of silently defaulting', () => {
    expect(() => effectiveLimits({ ...TEST_LIMITS, maxMembers: -1 }, null)).toThrow();
    expect(() => effectiveLimits({ ...TEST_LIMITS, unknown: 1 }, null)).toThrow();
    expect(() => effectiveLimits(TEST_LIMITS, { maxMembers: 'lots' })).toThrow();
  });

  it('treats null as unlimited', () => {
    expect(withinLimit(null, 1_000_000)).toBe(true);
    expect(withinLimit(3, 2)).toBe(true);
    expect(withinLimit(3, 3)).toBe(false);
    expect(withinLimit(3, 1, 2)).toBe(true);
  });
});

describe('audit helpers', () => {
  it('truncates IPs to /24 and /48', () => {
    expect(ipPrefix('203.0.113.77')).toBe('203.0.113.0/24');
    expect(ipPrefix('2001:db8:abcd:12::1')).toBe('2001:db8:abcd::/48');
    expect(ipPrefix('::ffff:198.51.100.9')).toBe('198.51.100.0/24');
    expect(ipPrefix('not-an-ip')).toBeNull();
    expect(ipPrefix(null)).toBeNull();
  });

  it('redacts secret-looking keys at any depth', () => {
    expect(
      redactMetadata({
        email: 'a@b.c',
        password: 'x',
        nested: { apiToken: 'y', list: [{ secret: 'z' }] },
      }),
    ).toEqual({
      email: 'a@b.c',
      password: '[redacted]',
      nested: { apiToken: '[redacted]', list: [{ secret: '[redacted]' }] },
    });
  });
});

describe('slugify', () => {
  it('produces url-safe slugs', () => {
    expect(slugify('Acme Scripts')).toBe('acme-scripts');
    expect(slugify('  Équipe Ñandú!! ')).toBe('equipe-nandu');
    expect(slugify('!!')).toBe('workspace');
    expect(slugify('a'.repeat(80))).toHaveLength(32);
  });
});
