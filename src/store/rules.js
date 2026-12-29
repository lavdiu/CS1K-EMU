// @ts-check

/**
 * @typedef {import('./schema.js').PbxState} PbxState
 * @typedef {import('./schema.js').TerminalEntry} TerminalEntry
 */

/**
 * Build a derived index of DN -> list of appearances.
 * @param {PbxState} state
 * @returns {Record<string, Array<{ tn: string, key: number, feat: string, marp: boolean, type: string }>>}
 */
export function getDnIndex(state) {
  /** @type {Record<string, Array<{ tn: string, key: number, feat: string, marp: boolean, type: string }>>} */
  const index = {};

  for (const [tn, term] of Object.entries(state.terminals)) {
    if (term.type === '500' && term.dn) {
      if (!index[term.dn]) index[term.dn] = [];
      index[term.dn].push({
        tn,
        key: 0,
        feat: 'DN',
        marp: term.marp ?? true,
        type: term.type,
      });
      continue;
    }

    for (const [keyStr, keyDef] of Object.entries(term.keys || {})) {
      if (!keyDef || !keyDef.dn) continue;
      if (!['SCR', 'SCN', 'MCR', 'MCN', 'ACD'].includes(keyDef.feat)) continue;
      if (!index[keyDef.dn]) index[keyDef.dn] = [];
      index[keyDef.dn].push({
        tn,
        key: Number(keyStr),
        feat: keyDef.feat,
        marp: Boolean(keyDef.marp),
        type: term.type,
      });
    }
  }

  return index;
}

/**
 * The number a phone is known by: its DN, or the DN on key 0.
 * @param {import('./schema.js').TerminalEntry | undefined} term
 * @returns {string}
 */
export function primaryDn(term) {
  return term?.dn || term?.keys?.[0]?.dn || '';
}

/**
 * Whether the practice fault outside the switch (phone, cable or port) kills this port.
 * A bad phone or cable moves along with the number; a bad port stays where it is.
 * @param {PbxState} state
 * @param {string} tn
 * @returns {boolean}
 */
export function isLineDead(state, tn) {
  const fault = state.lineFault;
  if (!fault) return false;
  return fault.part === 'port' ? fault.tn === tn : primaryDn(state.terminals[tn]) === fault.dn;
}

/**
 * Return the current MARP appearance for a DN, if any.
 * @param {PbxState} state
 * @param {string} dn
 * @returns {{ tn: string, key: number, feat: string } | null}
 */
export function getMarpHolder(state, dn) {
  const apps = getDnIndex(state)[dn] || [];
  const hit = apps.find((a) => a.marp);
  return hit ? { tn: hit.tn, key: hit.key, feat: hit.feat } : null;
}

/**
 * Compute unused DNs inside the seeded numbering blocks (4100-4399).
 * @param {PbxState} state
 * @param {number} [min=4100]
 * @param {number} [max=4399]
 * @returns {string[]}
 */
export function getUnusedDns(state, min = 4100, max = 4399) {
  const used = new Set(Object.keys(getDnIndex(state)));
  // Voicemail target DN 5555 sits outside 4100-4399; reserve nothing extra inside unless used.
  const out = [];
  for (let n = min; n <= max; n += 1) {
    const s = String(n);
    if (!used.has(s)) out.push(s);
  }
  return out;
}

/**
 * Compute licence and capacity counts from current store state.
 * The totals (88 / 336 / 64 ...) are lab values, not taken from a real system.
 * @param {PbxState} state
 */
export function getLicenceCounts(state) {
  let analogUsed = 0;
  let digitalUsed = 0;
  let ipUsed = 0;

  for (const term of Object.values(state.terminals)) {
    if (term.type === '500') analogUsed += 1;
    else if (['1110', '1120', '1140', '1150', '1165', '1210', '1220', '1230', '2001P2', '2002P1', '2002P2', '2004P1', '2004P2', '2007', '2033', '2050PC', '2050MC'].includes(term.type)) {
      ipUsed += 1;
    } else {
      digitalUsed += 1;
    }
  }

  const trunksUsed = Object.keys(state.trunks).length;
  const tnsUsed = Object.keys(state.terminals).length + trunksUsed;
  const dchUsed = Object.keys(state.hardware.dchannels).length;

  return {
    analog: { total: 88, used: analogUsed, left: Math.max(0, 88 - analogUsed) },
    digital: { total: 336, used: digitalUsed, left: Math.max(0, 336 - digitalUsed) },
    ip: { total: 64, used: ipUsed, left: Math.max(0, 64 - ipUsed) },
    acd: { total: 80, used: 0, left: 80 },
    ast: { total: 120, used: 0, left: 120 },
    tns: { total: 32760, used: tnsUsed, left: Math.max(0, 32760 - tnsUsed) },
    trunks: { total: 32760, used: trunksUsed, left: Math.max(0, 32760 - trunksUsed) },
    dch: { total: 255, used: dchUsed, left: Math.max(0, 255 - dchUsed) },
  };
}

/**
 * Compute simulated memory header numbers matching CS 1000 format.
 * @param {PbxState} state
 */
export function getMemoryStats(state) {
  const counts = getLicenceCounts(state);
  const nameCount = Object.keys(state.customers[0]?.cpnd?.names || {}).length;
  const usedU = 420000 + counts.tns.used * 1840 + nameCount * 240;
  const usedP = 110414;
  const total = 5308415;
  const availU = Math.max(0, total - usedU - usedP);
  return {
    availU,
    usedU,
    usedP,
    total,
    diskKbytes: 193 + Math.ceil((counts.tns.used + nameCount) * 0.5),
    tnsAvail: 32767 - counts.tns.used,
    tnsUsed: counts.tns.used,
    tnsTotal: 32767,
  };
}

/**
 * Check whether a set type mnemonic is an IP phone.
 * @param {string} type
 * @returns {boolean}
 */
export function isIpSetType(type) {
  return [
    '1110', '1120', '1140', '1150', '1165',
    '1210', '1220', '1230',
    '2001P2', '2002P1', '2002P2', '2004P1', '2004P2',
    '2007', '2033', '2050PC', '2050MC',
  ].includes(type);
}

/**
 * Return the set of virtual superloop numbers in hardware.
 * @param {PbxState} state
 * @returns {Set<number>}
 */
export function getVirtualLoops(state) {
  const set = new Set();
  for (const [k, loop] of Object.entries(state.hardware.superloops || {})) {
    if (loop.kind === 'VIRTUAL') set.add(Number(k));
  }
  return set;
}

/**
 * Max key index allowed per set type.
 * @param {string} type
 * @returns {{ min: number, max: number, invalidRange?: [number, number] }}
 */
export function getKeyRange(type) {
  if (type === '2008') return { min: 0, max: 7 };
  if (type === '2616') return { min: 0, max: 15 };
  if (['3903', '3904', '3905'].includes(type)) {
    return { min: 0, max: 31, invalidRange: [12, 15] };
  }
  if (type.startsWith('2004')) return { min: 0, max: 31 };
  if (['1110', '1120', '1140', '1150', '1165'].includes(type)) {
    return { min: 0, max: 26 };
  }
  return { min: 0, max: 15 };
}
