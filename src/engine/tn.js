// @ts-check

/**
 * Parse a CS 1000E large-system Terminal Number (`l s c u`).
 * @param {string} raw
 * @param {{ virtualLoops?: Set<number> }} [opts]
 * @returns {{ ok: true, l: number, s: number, c: number, u: number, canonical: string } | { ok: false, code: string }}
 */
export function parseTn(raw, opts = {}) {
  const parts = raw.trim().split(/\s+/);
  if (parts.length !== 4) {
    return { ok: false, code: 'SCH0100' };
  }
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  if (nums.some((n) => Number.isNaN(n))) {
    return { ok: false, code: 'SCH0600' };
  }
  const [l, s, c, u] = nums;

  if (l < 0 || l > 252) return { ok: false, code: 'SCH0122' };
  if (l % 4 !== 0) return { ok: false, code: 'SCH0121' };
  if (s < 0 || s > 1) return { ok: false, code: 'SCH0123' };

  const isVirtual = opts.virtualLoops ? opts.virtualLoops.has(l) : false;
  if (isVirtual) {
    if (c < 0 || c > 15) return { ok: false, code: 'SCH0124' };
  } else if (c < 1 || c > 10) {
    // Card 0 is not a line-card slot on a CS 1000E gateway (reference §5.1).
    return { ok: false, code: 'SCH0124' };
  }

  if (u < 0 || u > 31) return { ok: false, code: 'SCH0125' };

  return {
    ok: true,
    l,
    s,
    c,
    u,
    canonical: formatTn({ l, s, c, u }),
  };
}

/**
 * Format a CS 1000E Terminal Number as zero-padded `lll s cc uu`.
 * @param {{ l: number, s: number, c: number, u: number }} tn
 * @returns {string}
 */
export function formatTn({ l, s, c, u }) {
  return `${String(l).padStart(3, '0')} ${s} ${String(c).padStart(2, '0')} ${String(u).padStart(2, '0')}`;
}

/**
 * Parse a card address (`l s c`).
 * @param {string} raw
 * @returns {{ ok: true, l: number, s: number, c: number } | { ok: false, code: string }}
 */
export function parseCardAddress(raw) {
  const parts = raw.trim().split(/\s+/);
  if (parts.length !== 3) return { ok: false, code: 'NPR002' };
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  if (nums.some((n) => Number.isNaN(n))) return { ok: false, code: 'NPR001' };
  const [l, s, c] = nums;
  if (l < 0 || l > 252 || l % 4 !== 0) return { ok: false, code: 'SCH0122' };
  if (s < 0 || s > 1) return { ok: false, code: 'SCH0123' };
  if (c < 1 || c > 10) return { ok: false, code: 'SCH0124' };
  return { ok: true, l, s, c };
}

/**
 * Parse a PRI digital loop channel TN (`loop ch`).
 * @param {string} raw
 * @returns {{ ok: true, loop: number, ch: number, canonical: string } | { ok: false, code: string }}
 */
export function parsePriTn(raw) {
  const parts = raw.trim().split(/\s+/);
  if (parts.length !== 2) return { ok: false, code: 'SCH0100' };
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  if (nums.some((n) => Number.isNaN(n))) return { ok: false, code: 'SCH0600' };
  const [loop, ch] = nums;
  if (loop < 0 || loop > 255) return { ok: false, code: 'SCH0122' };
  if (ch < 1 || ch > 24) return { ok: false, code: 'SCH0125' };
  return {
    ok: true,
    loop,
    ch,
    canonical: `${String(loop).padStart(3, '0')} ${String(ch).padStart(2, '0')}`,
  };
}
