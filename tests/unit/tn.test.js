// @ts-check
import { describe, expect, it } from 'vitest';
import { formatTn, parseCardAddress, parsePriTn, parseTn } from '../../src/engine/tn.js';

describe('TN parsing and formatting', () => {
  it('parses and zero-pads CS 1000E l s c u terminal numbers', () => {
    const res = parseTn('4 0 5 0');
    expect(res).toEqual({ ok: true, l: 4, s: 0, c: 5, u: 0, canonical: '004 0 05 00' });
    expect(formatTn({ l: 4, s: 0, c: 5, u: 0 })).toBe('004 0 05 00');
  });

  it('rejects card 0 on physical superloops and allows card 0 on virtual superloops', () => {
    expect(parseTn('4 0 0 1')).toEqual({ ok: false, code: 'SCH0124' });
    expect(parseTn('96 0 0 1', { virtualLoops: new Set([96]) })).toEqual({
      ok: true,
      l: 96,
      s: 0,
      c: 0,
      u: 1,
      canonical: '096 0 00 01',
    });
  });

  it('enforces superloop multiples of 4, shelf 0-1, unit 0-31, and PRI channels', () => {
    expect(parseTn('5 0 1 0')).toEqual({ ok: false, code: 'SCH0121' });
    expect(parseTn('256 0 1 0')).toEqual({ ok: false, code: 'SCH0122' });
    expect(parseTn('4 2 1 0')).toEqual({ ok: false, code: 'SCH0123' });
    expect(parseTn('4 0 1 32')).toEqual({ ok: false, code: 'SCH0125' });
    expect(parseCardAddress('4 0 1')).toEqual({ ok: true, l: 4, s: 0, c: 1 });
    expect(parsePriTn('12 1')).toEqual({ ok: true, loop: 12, ch: 1, canonical: '012 01' });
  });
});
