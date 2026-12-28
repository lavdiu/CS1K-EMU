// @ts-check
import { formatTn, parseTn } from '../tn.js';
import { getDnIndex, getUnusedDns, getVirtualLoops, isIpSetType } from '../../store/rules.js';
import { formatTnb, getTnbFidelity } from '../format/tnb.js';
import { formatDnb } from '../format/dnb.js';
import { formatConsoleBlock } from './ld12.js';
import { formatGroupHuntBlock } from './ld18.js';

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').TerminalEntry} TerminalEntry
 */

const DIGITAL_TYPES = ['2006', '2008', '2016', '2216', '2616', '3901', '3902', '3903', '3904', '3905'];
const IP_TYPES = [
  '1110', '1120', '1140', '1150', '1165',
  '1210', '1220', '1230',
  '2001P2', '2002P1', '2002P2', '2004P1', '2004P2',
  '2007', '2033', '2050PC', '2050MC',
];
const ALL_SET_TYPES = ['500', ...DIGITAL_TYPES, ...IP_TYPES];
const TRUNK_TYPES = ['COT', 'DID', 'TIE'];
const LINKED_REQS = ['NEW', 'CHG', 'OUT', 'MOV', 'CPY', 'CHGTYP'];

/**
 * Parse a TN filter: full TN `l s c u`, card `l s c`, shelf `l s`, loop `l`, or blank.
 * @param {string} raw
 * @param {any} ctx
 * @returns {{ ok: true, value: any } | { ok: false, code: string }}
 */
function parseTnScope(raw, ctx) {
  const parts = raw.trim().split(/\s+/);
  const virtualLoops = getVirtualLoops(ctx.state);
  const profile = ctx.state.meta.profile || 'CS1000E';

  if (profile === 'OPT11C' && parts.length === 2) {
    const res = parseTn(raw, { virtualLoops, profile });
    if (!res.ok) return { ok: false, code: res.code };
    return { ok: true, value: { kind: /** @type {'unit'} */ ('unit'), l: res.l, s: res.s, c: res.c, u: res.u, canonical: res.canonical } };
  }

  if (parts.length === 4) {
    const res = parseTn(raw, { virtualLoops, profile });
    if (!res.ok) return { ok: false, code: res.code };
    return { ok: true, value: { kind: /** @type {'unit'} */ ('unit'), l: res.l, s: res.s, c: res.c, u: res.u, canonical: res.canonical } };
  }

  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  if (nums.some((n) => Number.isNaN(n))) {
    return { ok: false, code: 'SCH0600' };
  }

  if (profile === 'OPT11C' && parts.length === 1) {
    const [c] = nums;
    if (c < 1 || c > 10) return { ok: false, code: 'SCH0124' };
    return { ok: true, value: { kind: /** @type {'card'} */ ('card'), l: 0, s: 0, c } };
  }

  if (parts.length === 3) {
    const [l, s, c] = nums;
    if (l < 0 || l > 252) return { ok: false, code: 'SCH0122' };
    if (l % 4 !== 0) return { ok: false, code: 'SCH0121' };
    if (s < 0 || s > 1) return { ok: false, code: 'SCH0123' };
    const isVirt = virtualLoops.has(l);
    if (isVirt ? (c < 0 || c > 15) : (c < 1 || c > 10)) return { ok: false, code: 'SCH0124' };
    return { ok: true, value: { kind: /** @type {'card'} */ ('card'), l, s, c } };
  }

  if (parts.length === 2) {
    const [l, s] = nums;
    if (l < 0 || l > 252) return { ok: false, code: 'SCH0122' };
    if (l % 4 !== 0) return { ok: false, code: 'SCH0121' };
    if (s < 0 || s > 1) return { ok: false, code: 'SCH0123' };
    return { ok: true, value: { kind: /** @type {'shelf'} */ ('shelf'), l, s } };
  }

  if (parts.length === 1) {
    const [l] = nums;
    if (l < 0 || l > 252) return { ok: false, code: 'SCH0122' };
    if (l % 4 !== 0) return { ok: false, code: 'SCH0121' };
    return { ok: true, value: { kind: /** @type {'loop'} */ ('loop'), l } };
  }

  return { ok: false, code: 'SCH0100' };
}

/**
 * Parse a customer number, verifying the customer block exists.
 * @param {string} raw
 * @param {any} ctx
 * @returns {{ ok: true, value: any } | { ok: false, code: string }}
 */
function parseCust(raw, ctx) {
  if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
  const cust = Number(raw.trim());
  if (!ctx.state.customers[cust]) return { ok: false, code: 'SCH0152' };
  return { ok: true, value: cust };
}

/**
 * Test whether a canonical `lll s cc uu` TN matches a parsed TN scope.
 * @param {string} tn
 * @param {any} scope
 * @returns {boolean}
 */
function tnMatchesScope(tn, scope) {
  if (!scope) return true;
  if (scope.kind === 'unit') return tn === scope.canonical;
  const nums = tn.split(' ').map(Number);
  if (nums.length === 2) {
    const [c] = nums;
    if (scope.kind === 'card') return scope.l === 0 && scope.s === 0 && c === scope.c;
    if (scope.kind === 'shelf') return scope.l === 0 && scope.s === 0;
    if (scope.kind === 'loop') return scope.l === 0;
    return true;
  }
  const [l, s, c] = nums;
  if (scope.kind === 'card') return l === scope.l && s === scope.s && c === scope.c;
  if (scope.kind === 'shelf') return l === scope.l && s === scope.s;
  if (scope.kind === 'loop') return l === scope.l;
  return true;
}

/**
 * Parse `DN` range (`xxxx` or `xxxx yyyy`) for LUDN.
 * @param {string} raw
 * @returns {{ ok: true, value: any } | { ok: false, code: string }}
 */
function parseDnRange(raw) {
  const parts = raw.trim().split(/\s+/);
  if (parts.length > 2) return { ok: false, code: 'SCH0100' };
  if (parts.some((p) => !/^\d+$/.test(p))) return { ok: false, code: 'SCH0600' };
  if (parts.length === 1) {
    const n = Number(parts[0]);
    return { ok: true, value: { min: n, max: n } };
  }
  const min = Number(parts[0]);
  const max = Number(parts[1]);
  if (min > max) return { ok: false, code: 'SCH0600' };
  return { ok: true, value: { min, max } };
}

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: true,
    isReq: true,
    allowCount: true,
    choices: ['PRT', 'LTN', 'LUC', 'LUDU', 'LUU', 'LUVU', 'END', ...LINKED_REQS],
    error: 'SCH0099',
    fidelity: 'capture',
    explain: 'ld20.req',
  },
  PRT_TYPE: {
    name: 'TYPE',
    colon: true,
    choices: [
      'TNB', 'DNB', 'LUDN',
      ...ALL_SET_TYPES,
      '2000', 'BCS', 'SCL', 'HNT', 'GHT', 'HTL',
      '2250', '1250', 'ATT',
      ...TRUNK_TYPES,
    ],
    error: 'SCH0099',
    fidelity: 'capture',
    explain: 'ld20.type',
  },
  LSNO: {
    name: 'LSNO',
    optional: true,
    fidelity: 'approx',
    explain: 'ld18.lsno',
    parse(raw) {
      const u = raw.trim();
      if (!/^\d{1,4}$/.test(u)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: u.padStart(4, '0') };
    },
  },
  LIST_TYPE: {
    name: 'TYPE',
    colon: true,
    choices: [...ALL_SET_TYPES, '2000', 'BCS', ...TRUNK_TYPES],
    error: 'SCH0099',
    fidelity: 'capture',
    explain: 'ld20.type',
  },
  TN: {
    name: 'TN',
    optional: true,
    parse: parseTnScope,
    fidelity: 'capture',
    explain: 'common.tn',
  },
  CUST: {
    name: 'CUST',
    defaultValue: '0',
    parse: parseCust,
    fidelity: 'capture',
    explain: 'common.cust',
  },
  DN_DNB: {
    name: 'DN',
    optional: true,
    parse(raw, ctx) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const dn = raw.trim();
      const idx = getDnIndex(ctx.state);
      if (!idx[dn] || idx[dn].length === 0) return { ok: false, code: 'SCH0231' };
      return { ok: true, value: dn };
    },
    fidelity: 'capture',
    explain: 'ld20.dn',
  },
  DN_LUDN: {
    name: 'DN',
    optional: true,
    parse: parseDnRange,
    fidelity: 'capture',
    explain: 'ld20.ludn_dn',
  },
  DATE: {
    name: 'DATE',
    optional: true,
    fidelity: 'capture',
    explain: 'ld20.date',
  },
  PAGE: {
    name: 'PAGE',
    optional: true,
    fidelity: 'capture',
    explain: 'ld20.page',
  },
  DES: {
    name: 'DES',
    optional: true,
    fidelity: 'capture',
    explain: 'ld20.des',
  },
};

/**
 * Filter terminals by TYPE (`TNB`, set type, `2000`, `BCS`).
 * @param {TerminalEntry} term
 * @param {string} type
 * @returns {boolean}
 */
function matchesTypeFilter(term, type) {
  if (type === 'TNB') return true;
  if (type === '2000') return term.type !== '500' && !isIpSetType(term.type);
  if (type === 'BCS') return term.type !== '500';
  return term.type === type;
}

/**
 * Handle `PRT` for `TNB` or a set type (`2616`, `3904`, `500`, `1140`, `2000`, `BCS`, ...).
 * @param {any} ctx
 * @param {string} type
 */
function* runPrtTnb(ctx, type) {
  const tnScope = yield ctx.ask(P.TN);
  yield ctx.ask(P.DATE);
  yield ctx.ask(P.PAGE);
  const desFilter = yield ctx.ask(P.DES);

  const terminals = ctx.state.terminals;
  if (tnScope && tnScope.kind === 'unit') {
    const term = terminals[tnScope.canonical];
    if (!term) {
      ctx.print('SCH0128');
      ctx.setError('SCH0128', 'ntp');
      return;
    }
    if (!matchesTypeFilter(term, type)) {
      ctx.print('SCH0130');
      ctx.setError('SCH0130', 'ntp');
      return;
    }
  }

  const cpndNames = ctx.state.customers[0]?.cpnd?.names || {};
  const entries = Object.entries(terminals)
    .filter(([tn, term]) => {
      if (!tnMatchesScope(tn, tnScope)) return false;
      if (!matchesTypeFilter(term, type)) return false;
      if (desFilter && term.des.toUpperCase() !== desFilter.toUpperCase()) return false;
      return true;
    })
    .sort(([a], [b]) => a.localeCompare(b));

  for (let i = 0; i < entries.length; i += 1) {
    const [tn, term] = entries[i];
    if (i > 0) ctx.print('');
    ctx.printLines(formatTnb(tn, term, cpndNames));
    const fid = getTnbFidelity(term);
    if (fid === 'approx') ctx.approx();
  }
}

/**
 * Handle `PRT` -> `DNB`.
 * @param {any} ctx
 */
function* runPrtDnb(ctx) {
  const cust = yield ctx.ask(P.CUST);
  const dnFilter = yield ctx.ask(P.DN_DNB);
  yield ctx.ask(P.DATE);
  yield ctx.ask(P.PAGE);
  const desFilter = yield ctx.ask(P.DES);

  const idx = getDnIndex(ctx.state);
  const dns = dnFilter ? [dnFilter] : Object.keys(idx).sort();
  let printedAny = false;

  for (const dn of dns) {
    let apps = (idx[dn] || []).filter((a) => {
      const term = ctx.state.terminals[a.tn];
      if (!term || term.cust !== cust) return false;
      if (desFilter && term.des.toUpperCase() !== desFilter.toUpperCase()) return false;
      return true;
    });
    if (apps.length === 0) continue;
    if (!printedAny) {
      ctx.print('');
      printedAny = true;
    } else {
      ctx.print('');
    }
    ctx.printLines(formatDnb(dn, apps, ctx.state, cust));
  }
}

/**
 * Handle `PRT` -> `LUDN`.
 * @param {any} ctx
 */
function* runPrtLudn(ctx) {
  const cust = yield ctx.ask(P.CUST);
  const range = yield ctx.ask(P.DN_LUDN);
  const unused = range
    ? getUnusedDns(ctx.state, range.min, range.max)
    : getUnusedDns(ctx.state);

  ctx.print(`CUSTOMER ${String(cust).padStart(2, '0')}  - UNUSED DNS:`);
  for (let i = 0; i < unused.length; i += 10) {
    const chunk = unused.slice(i, i + 10);
    ctx.print(chunk.map((d) => d.padEnd(8, ' ')).join('').trimEnd());
  }
}

/**
 * List unused voice units (`LUVU`, `LUU`) matching `type` and optional `tnScope`.
 * @param {any} ctx
 * @param {string} type
 * @param {any} tnScope
 * @param {{ includeData?: boolean }} [opts]
 */
function collectUnusedUnits(ctx, type, tnScope, opts = {}) {
  const state = ctx.state;
  const results = [];
  const isTrunk = TRUNK_TYPES.includes(type);
  const isAnalog = type === '500';
  const isIp = isIpSetType(type);

  const loopNums = Object.keys(state.hardware.superloops)
    .map(Number)
    .sort((a, b) => a - b);

  for (const l of loopNums) {
    const loop = state.hardware.superloops[l];
    if (loop.kind === 'VIRTUAL') {
      if (!isIp) continue;
      for (const sStr of Object.keys(loop.shelves || {}).sort()) {
        const s = Number(sStr);
        for (let u = 0; u < 32; u += 1) {
          const tn = formatTn({ l, s, c: 0, u });
          if (!tnMatchesScope(tn, tnScope)) continue;
          if (!state.terminals[tn]) {
            results.push({ type, tn, cden: '8D', suffix: 'VCE' });
          }
        }
      }
      continue;
    }

    if (isIp) continue;

    for (const sStr of Object.keys(loop.shelves || {}).sort()) {
      const s = Number(sStr);
      const cards = loop.shelves[s]?.cards || {};
      for (const cStr of Object.keys(cards).map(Number).sort((a, b) => a - b).map(String)) {
        const c = Number(cStr);
        const card = cards[c];
        const isShort = state.meta.profile === 'OPT11C' && l === 0;
        if (isTrunk && card.kind === 'XTRK') {
          for (let u = 0; u < 8; u += 1) {
            const tn = formatTn({ l, s, c, u, isShort });
            if (!tnMatchesScope(tn, tnScope)) continue;
            if (!state.trunks[tn]) {
              results.push({ type, tn, cden: '4D', suffix: 'TRK' });
            }
          }
        } else if (isAnalog && card.kind === 'ALC') {
          for (let u = 0; u < 16; u += 1) {
            const tn = formatTn({ l, s, c, u, isShort });
            if (!tnMatchesScope(tn, tnScope)) continue;
            if (!state.terminals[tn]) {
              results.push({ type, tn, cden: '4D', suffix: 'VCE' });
            }
          }
        } else if (!isTrunk && !isAnalog && card.kind === 'DLC') {
          const maxU = opts.includeData ? 32 : 16;
          for (let u = 0; u < maxU; u += 1) {
            const tn = formatTn({ l, s, c, u, isShort });
            if (!tnMatchesScope(tn, tnScope)) continue;
            if (!state.terminals[tn]) {
              results.push({ type, tn, cden: '8D', suffix: u < 16 ? 'VCE' : 'DTA' });
            }
          }
        }
      }
    }
  }
  return results;
}

/** @type {OverlayDefinition} */
export const ld20 = {
  id: 20,
  name: 'ld20',
  banner: 'PT0000',
  mode: 'prompt',
  fidelity: 'capture',
  prompts: P,
  *run(ctx) {
    ctx.banner('PT0000');
    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const verb = req.split(' ')[0];
      if (LINKED_REQS.includes(verb)) {
        if (ctx.delegateLinked) {
          const res = ctx.delegateLinked(req, ctx);
          if (res && typeof res[Symbol.iterator] === 'function') {
            yield* res;
          }
        } else {
          ctx.print('OVL003 11');
          ctx.setError('OVL003', 'ntp');
        }
        continue;
      }

      if (verb === 'PRT') {
        const type = yield ctx.ask(P.PRT_TYPE);
        if (type === 'TNB' || ALL_SET_TYPES.includes(type) || type === '2000' || type === 'BCS') {
          yield* runPrtTnb(ctx, type);
          continue;
        }
        if (type === 'DNB') {
          yield* runPrtDnb(ctx);
          continue;
        }
        if (type === 'LUDN') {
          yield* runPrtLudn(ctx);
          continue;
        }
        if (type === 'HNT' || type === 'HTL') {
          const cust = yield ctx.ask(P.CUST);
          yield ctx.ask(P.DATE);
          yield ctx.ask(P.PAGE);
          const desFilter = yield ctx.ask(P.DES);
          // Approx output for HNT/HTL (no verbatim capture in reference §6.5).
          for (const [tn, term] of Object.entries(ctx.state.terminals).sort(([a], [b]) => a.localeCompare(b))) {
            if (term.cust !== cust) continue;
            if (desFilter && term.des.toUpperCase() !== desFilter.toUpperCase()) continue;
            if (type === 'HNT' && term.hunt) {
              ctx.print(`TN ${tn}  TYPE ${term.type}  HUNT ${term.hunt}`);
            } else if (type === 'HTL') {
              const hotKey = Object.entries(term.keys || {}).find(([, k]) => k.feat === 'HOT');
              if (hotKey) {
                ctx.print(`TN ${tn}  TYPE ${term.type}  KEY ${hotKey[0].padStart(2, '0')} HOT ${hotKey[1].arg || ''}`);
              }
            }
          }
          continue;
        }
        if (TRUNK_TYPES.includes(type)) {
          const tnScope = yield ctx.ask(P.TN);
          yield ctx.ask(P.DATE);
          yield ctx.ask(P.PAGE);
          const desFilter = yield ctx.ask(P.DES);
          // Approx printout for trunk types under LD 20 PRT.
          for (const [tn, trunk] of Object.entries(ctx.state.trunks).sort(([a], [b]) => a.localeCompare(b))) {
            if (trunk.type !== type) continue;
            if (tnScope && tnScope.kind === 'unit' && tn !== tnScope.canonical) continue;
            if (desFilter && trunk.des.toUpperCase() !== desFilter.toUpperCase()) continue;
            ctx.print(`TN   ${tn}  TYPE ${trunk.type}  DES ${trunk.des}  RTMB ${trunk.rtmb[0]} ${trunk.rtmb[1]}`);
          }
          continue;
        }
        if (type === '2250' || type === '1250' || type === 'ATT') {
          const tnScope = yield ctx.ask(P.TN);
          yield ctx.ask(P.DATE);
          yield ctx.ask(P.PAGE);
          const desFilter = yield ctx.ask(P.DES);
          ctx.approx();
          const consoles = Object.values(ctx.state.consoles || {})
            .filter((c) => type === 'ATT' || c.type === type)
            .filter((c) => tnMatchesScope(c.tn, tnScope))
            .filter((c) => !desFilter || c.des.toUpperCase() === desFilter.toUpperCase())
            .sort((a, b) => a.tn.localeCompare(b.tn));
          if (consoles.length === 0) {
            ctx.print('SCH0128');
            ctx.setError('SCH0128', 'approx');
            continue;
          }
          for (const con of consoles) {
            for (const line of formatConsoleBlock(con)) {
              ctx.print(line);
            }
          }
          continue;
        }
        if (type === 'GHT') {
          const lsno = yield ctx.ask(P.LSNO);
          ctx.approx();
          const hunts = ctx.state.groupHunts || {};
          if (lsno) {
            const gh = hunts[lsno];
            if (!gh) {
              ctx.print('SCH0231');
              ctx.setError('SCH0231', 'approx');
              continue;
            }
            for (const line of formatGroupHuntBlock(gh)) {
              ctx.print(line);
            }
          } else {
            const list = Object.values(hunts).sort((a, b) => a.lsno.localeCompare(b.lsno));
            if (list.length === 0) {
              ctx.print('NO GHT CONFIGURED');
            } else {
              for (const gh of list) {
                for (const line of formatGroupHuntBlock(gh)) {
                  ctx.print(line);
                }
              }
            }
          }
          continue;
        }
        if (type === 'SCL') {
          yield ctx.ask(P.CUST);
          const lists = Object.values(ctx.state.speedCalls || {}).sort((a, b) => a.lsno.localeCompare(b.lsno));
          if (lists.length === 0) {
            ctx.print('NO SCL CONFIGURED');
          } else {
            ctx.approx();
            for (const sc of lists) {
              ctx.print(`TYPE SSC  LSNO ${sc.lsno}  NCOS ${sc.ncos}  DNSZ ${sc.dnsz}`);
              for (const [idx, num] of Object.entries(sc.entries || {}).sort(([a], [b]) => a.localeCompare(b))) {
                ctx.print(`  ENTR ${idx} ${num}`);
              }
            }
          }
          continue;
        }
      }

      if (verb === 'LUVU') {
        const type = yield ctx.ask(P.LIST_TYPE);
        const tnScope = yield ctx.ask(P.TN);
        const listType = type === '2000' || type === 'BCS' ? '2616' : type;
        const rows = collectUnusedUnits(ctx, listType, tnScope);
        for (const r of rows) {
          ctx.print(`TYPE ${r.type} TN   ${r.tn}  ${r.cden} ${r.suffix}`);
        }
        continue;
      }

      if (verb === 'LUU') {
        // fidelity: approx (reference §6.5 marks LUU output [UNV]).
        const type = yield ctx.ask(P.LIST_TYPE);
        const tnScope = yield ctx.ask(P.TN);
        const listType = type === '2000' || type === 'BCS' ? '2616' : type;
        const rows = collectUnusedUnits(ctx, listType, tnScope, { includeData: true });
        for (const r of rows) {
          ctx.print(`TYPE ${r.type} TN   ${r.tn}  ${r.cden} ${r.suffix}`);
        }
        continue;
      }

      if (verb === 'LUDU') {
        // fidelity: approx (reference §6.5).
        const tnScope = yield ctx.ask(P.TN);
        const rows = collectUnusedUnits(ctx, '2616', tnScope, { includeData: true }).filter((r) => r.suffix === 'DTA');
        for (const r of rows) {
          ctx.print(`TN   ${r.tn}  ${r.cden} ${r.suffix}`);
        }
        continue;
      }

      if (verb === 'LTN') {
        // fidelity: approx (reference §6.5 marks LTN output [UNV]).
        const type = yield ctx.ask(P.LIST_TYPE);
        const tnScope = yield ctx.ask(P.TN);
        for (const [tn, term] of Object.entries(ctx.state.terminals).sort(([a], [b]) => a.localeCompare(b))) {
          if (!tnMatchesScope(tn, tnScope)) continue;
          if (!matchesTypeFilter(term, type)) continue;
          ctx.print(`TYPE ${term.type} TN   ${tn}  DES ${term.des}`);
        }
        continue;
      }

      if (verb === 'LUC') {
        // fidelity: approx (reference §6.5).
        const tnScope = yield ctx.ask(P.TN);
        for (const [lStr, loop] of Object.entries(ctx.state.hardware.superloops)) {
          const l = Number(lStr);
          if (loop.kind === 'VIRTUAL') continue;
          for (const sStr of Object.keys(loop.shelves || {}).sort()) {
            const s = Number(sStr);
            const cards = loop.shelves[s]?.cards || {};
            for (let c = 1; c <= 10; c += 1) {
              if (tnScope && tnScope.kind === 'loop' && l !== tnScope.l) continue;
              if (tnScope && tnScope.kind === 'shelf' && (l !== tnScope.l || s !== tnScope.s)) continue;
              if (tnScope && tnScope.kind === 'card' && (l !== tnScope.l || s !== tnScope.s || c !== tnScope.c)) continue;
              if (!cards[c]) {
                ctx.print(`CARD ${String(l).padStart(3, '0')} ${s} ${String(c).padStart(2, '0')}  UNEQ`);
              }
            }
          }
        }
        continue;
      }
    }
  },
};
