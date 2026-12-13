import { describe, expect, it } from 'vitest';
import { encodeBase32, ID_PREFIX, isId, newId } from '../../src/ids.ts';

describe('ids', () => {
  it('encodes base32 (Crockford) correctly', () => {
    expect(encodeBase32(new Uint8Array([0]))).toBe('00');
    expect(encodeBase32(new Uint8Array([0xff]))).toBe('zw');
    expect(encodeBase32(new Uint8Array([0xde, 0xad, 0xbe, 0xef]))).toBe('vtpvxvr');
  });

  it('produces prefixed 128-bit ids with the expected shape', () => {
    for (const kind of Object.keys(ID_PREFIX) as (keyof typeof ID_PREFIX)[]) {
      const id = newId(kind);
      expect(id.startsWith(`${ID_PREFIX[kind]}_`)).toBe(true);
      expect(id.split('_')[1]).toHaveLength(26);
      expect(isId(kind, id)).toBe(true);
    }
  });

  it('never repeats across many generations', () => {
    const ids = new Set(Array.from({ length: 20_000 }, () => newId('workspace')));
    expect(ids.size).toBe(20_000);
  });

  it('rejects malformed or wrong-kind ids', () => {
    expect(isId('workspace', newId('user'))).toBe(false);
    expect(isId('workspace', 'ws_short')).toBe(false);
    expect(isId('workspace', 'ws_ILOUILOUILOUILOUILOUILOUIL')).toBe(false);
    expect(isId('workspace', 42)).toBe(false);
  });
});
