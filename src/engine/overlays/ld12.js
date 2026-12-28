// @ts-check
import { parseTn } from '../tn.js';
import { getVirtualLoops } from '../../store/rules.js';

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').ConsoleEntry} ConsoleEntry
 */

const CONSOLE_TYPES = ['2250', '1250', 'ATT', 'PWR'];
const CONSOLE_CLS_ALLOWED = new Set([
  'CNDA', 'CNDD', 'DNDA', 'DNDD', 'ICDA', 'ICDD', 'ABDA', 'ABDD', 'NITE',
]);
const CONSOLE_KEY_FEATS = new Set([
  'BVR', 'BGN', 'DCW', 'MTM', 'MDT', 'EES', 'NITE', 'POSB', 'TRN', 'RGA', 'PRK', 'NUL',
]);

/**
 * Format a console block for printout (shared with LD 20).
 * @param {ConsoleEntry} con
 * @returns {string[]}
 */
export function formatConsoleBlock(con) {
  const lines = [
    `DES  ${con.des}`,
    `TN   ${con.tn}`,
  ];
  if (con.setn) lines.push(`SETN ${con.setn}`);
  lines.push(`TYPE ${con.type}`);
  lines.push(`CUST ${con.cust}`);
  if (con.type !== 'PWR') {
    lines.push(`ANUM ${con.anum}`);
    lines.push(`IADN ${con.iadn || ''}`.trimEnd());
    lines.push(`CLS  ${(con.cls || []).join(' ')}`.trimEnd());
    lines.push(`NITE ${con.nightMode ? 'YES' : 'NO'}`);
    const keyNums = Object.keys(con.keys || {}).map(Number).sort((a, b) => a - b);
    if (keyNums.length === 0) {
      lines.push('KEY  00');
    } else {
      keyNums.forEach((k, idx) => {
        const entry = con.keys[k];
        const prefix = idx === 0 ? 'KEY  ' : '     ';
        const num = String(k).padStart(2, '0');
        const detail = entry.arg ? `${entry.feat} ${entry.arg}` : entry.feat;
        lines.push(`${prefix}${num} ${detail}`);
      });
    }
  }
  return lines;
}

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: true,
    isReq: true,
    choices: ['NEW', 'CHG', 'OUT', 'PRT', 'END'],
    error: 'SCH0099',
    fidelity: 'approx',
    explain: 'ld12.req',
  },
  TYPE: {
    name: 'TYPE',
    colon: true,
    choices: CONSOLE_TYPES,
    error: 'SCH0099',
    fidelity: 'approx',
    explain: 'ld12.type',
  },
  TN: {
    name: 'TN',
    fidelity: 'approx',
    explain: 'common.tn',
    parse(raw, ctx) {
      const virtualLoops = getVirtualLoops(ctx.state);
      const profile = ctx.state.meta.profile || 'CS1000E';
      const res = parseTn(raw, { virtualLoops, profile });
      if (!res.ok) return { ok: false, code: res.code };
      if (virtualLoops.has(res.l)) return { ok: false, code: 'SCH1967' };
      const loop = ctx.state.hardware.superloops[res.l];
      const card = loop?.shelves?.[res.s]?.cards?.[res.c];
      if (!card || card.kind !== 'DLC') return { ok: false, code: 'SCH0126' };
      return { ok: true, value: res.canonical };
    },
  },
  SETN: {
    name: 'SETN',
    optional: true,
    fidelity: 'approx',
    explain: 'ld12.setn',
    parse(raw, ctx) {
      const virtualLoops = getVirtualLoops(ctx.state);
      const profile = ctx.state.meta.profile || 'CS1000E';
      const res = parseTn(raw, { virtualLoops, profile });
      if (!res.ok) return { ok: false, code: res.code };
      if (virtualLoops.has(res.l)) return { ok: false, code: 'SCH1967' };
      const loop = ctx.state.hardware.superloops[res.l];
      const card = loop?.shelves?.[res.s]?.cards?.[res.c];
      if (!card || card.kind !== 'DLC') return { ok: false, code: 'SCH0126' };
      return { ok: true, value: res.canonical };
    },
  },
  CUST: {
    name: 'CUST',
    optional: true,
    defaultValue: '0',
    fidelity: 'ntp',
    explain: 'common.cust',
    parse(raw, ctx) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const c = Number(raw.trim());
      if (!ctx.state.customers[c]) return { ok: false, code: 'SCH0152' };
      return { ok: true, value: c };
    },
  },
  DES: {
    name: 'DES',
    optional: true,
    fidelity: 'approx',
    explain: 'common.des',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!/^[A-Z0-9_-]{1,6}$/.test(u)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: u };
    },
  },
  ANUM: {
    name: 'ANUM',
    optional: true,
    fidelity: 'approx',
    explain: 'ld12.anum',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 1 || n > 63) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  IADN: {
    name: 'IADN',
    optional: true,
    fidelity: 'approx',
    explain: 'ld12.iadn',
    parse(raw) {
      const t = raw.trim();
      if (!/^\d{3,7}$/.test(t)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: t };
    },
  },
  CLS: {
    name: 'CLS',
    optional: true,
    fidelity: 'approx',
    explain: 'ld12.cls',
    parse(raw) {
      const tokens = raw.trim().toUpperCase().split(/\s+/).filter(Boolean);
      for (const tok of tokens) {
        if (!CONSOLE_CLS_ALLOWED.has(tok)) return { ok: false, code: 'SCH1510' };
      }
      return { ok: true, value: tokens };
    },
  },
  KEY: {
    name: 'KEY',
    optional: true,
    fidelity: 'approx',
    explain: 'ld12.key',
  },
};

/**
 * Apply console CLS tokens, flipping opposing pairs cleanly.
 * @param {string[]} current
 * @param {string[]} updates
 * @returns {string[]}
 */
function mergeConsoleCls(current, updates) {
  const pairs = [
    ['CNDA', 'CNDD'],
    ['DNDA', 'DNDD'],
    ['ICDA', 'ICDD'],
    ['ABDA', 'ABDD'],
  ];
  const set = new Set(current);
  for (const tok of updates) {
    for (const [a, b] of pairs) {
      if (tok === a) set.delete(b);
      if (tok === b) set.delete(a);
    }
    set.add(tok);
  }
  return Array.from(set);
}

/** @type {OverlayDefinition} */
export const ld12 = {
  id: 12,
  name: 'Attendant Console Administration',
  banner: 'ATT000',
  bannerFidelity: 'approx',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('ATT000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const type = yield ctx.ask(P.TYPE);
      /** @type {PbxState} */
      const state = ctx.state;
      const consoles = state.consoles || {};

      if (req === 'PRT') {
        const tn = yield ctx.ask({ ...P.TN, optional: true });
        ctx.approx();
        const entries = Object.values(consoles)
          .filter((c) => (!tn || c.tn === tn) && (type === 'ATT' || c.type === type))
          .sort((a, b) => a.tn.localeCompare(b.tn));
        if (entries.length === 0) {
          ctx.print('SCH0128');
          ctx.setError('SCH0128', 'approx');
          continue;
        }
        for (const con of entries) {
          for (const line of formatConsoleBlock(con)) {
            ctx.print(line);
          }
        }
        continue;
      }

      const tn = yield ctx.ask(P.TN);
      const existing = consoles[tn];

      if (req === 'OUT') {
        if (!existing) {
          ctx.print('SCH0128');
          ctx.setError('SCH0128', 'approx');
          continue;
        }
        const draft = ctx.draft();
        delete draft.consoles[tn];
        ctx.commit();
        ctx.approx();
        ctx.memHeader();
        continue;
      }

      if (req === 'NEW') {
        if (existing || state.terminals[tn] || state.trunks[tn]) {
          ctx.print('SCH0127');
          ctx.setError('SCH0127', 'ntp');
          continue;
        }
        const setn = type === 'PWR' ? '' : yield ctx.ask(P.SETN);
        const cust = yield ctx.ask(P.CUST);
        const des = yield ctx.ask({
          ...P.DES,
          optional: false,
          parse(raw) {
            const u = raw.trim().toUpperCase();
            if (!u) return { ok: false, code: 'SCH0617' };
            if (!/^[A-Z0-9_-]{1,6}$/.test(u)) return { ok: false, code: 'SCH0600' };
            return { ok: true, value: u };
          },
        });
        const usedAnums = new Set(Object.values(consoles).map((c) => c.anum));
        let nextAnum = 1;
        while (usedAnums.has(nextAnum) && nextAnum < 63) nextAnum += 1;

        const anum = type === 'PWR'
          ? 0
          : yield ctx.ask({ ...P.ANUM, defaultValue: String(nextAnum) });
        const iadn = type === 'PWR' ? '' : (yield ctx.ask(P.IADN)) || '';
        const clsUpdates = type === 'PWR' ? [] : (yield ctx.ask(P.CLS)) || [];
        const cls = mergeConsoleCls(['CNDA', 'DNDA', 'ICDA', 'ABDA'], clsUpdates);

        /** @type {Record<number, { feat: string, arg?: string }>} */
        const keys = {};
        if (type !== 'PWR') {
          for (;;) {
            const rawKey = yield ctx.ask(P.KEY);
            if (!rawKey) break;
            const parts = rawKey.trim().toUpperCase().split(/\s+/);
            const kNum = Number(parts[0]);
            const feat = parts[1];
            if (!/^\d{1,2}$/.test(parts[0]) || kNum < 0 || kNum > 19) {
              ctx.print('SCH0461');
              ctx.setError('SCH0461', 'ntp');
              continue;
            }
            if (!feat || !CONSOLE_KEY_FEATS.has(feat)) {
              ctx.print('SCH0362');
              ctx.setError('SCH0362', 'capture');
              continue;
            }
            if (feat === 'NUL') {
              delete keys[kNum];
            } else {
              keys[kNum] = parts.length > 2 ? { feat, arg: parts.slice(2).join(' ') } : { feat };
            }
          }
        }

        const draft = ctx.draft();
        if (!draft.consoles) draft.consoles = {};
        draft.consoles[tn] = {
          tn,
          setn: setn || undefined,
          type,
          cust,
          des,
          anum: Number(anum),
          iadn,
          cls,
          keys,
          status: 'IDLE',
          nightMode: cls.includes('NITE'),
        };
        ctx.commit();
        ctx.approx();
        ctx.memHeader();
        continue;
      }

      if (req === 'CHG') {
        if (!existing) {
          ctx.print('SCH0128');
          ctx.setError('SCH0128', 'approx');
          continue;
        }
        const des = (yield ctx.ask(P.DES)) || existing.des;
        const iadn = existing.type === 'PWR' ? '' : ((yield ctx.ask(P.IADN)) || existing.iadn);
        const clsUpdates = existing.type === 'PWR' ? [] : ((yield ctx.ask(P.CLS)) || []);
        const nextCls = mergeConsoleCls(existing.cls || [], clsUpdates);
        const nextKeys = structuredClone(existing.keys || {});

        if (existing.type !== 'PWR') {
          for (;;) {
            const rawKey = yield ctx.ask(P.KEY);
            if (!rawKey) break;
            const parts = rawKey.trim().toUpperCase().split(/\s+/);
            const kNum = Number(parts[0]);
            const feat = parts[1];
            if (!/^\d{1,2}$/.test(parts[0]) || kNum < 0 || kNum > 19) {
              ctx.print('SCH0461');
              ctx.setError('SCH0461', 'ntp');
              continue;
            }
            if (!feat || !CONSOLE_KEY_FEATS.has(feat)) {
              ctx.print('SCH0362');
              ctx.setError('SCH0362', 'capture');
              continue;
            }
            if (feat === 'NUL') {
              delete nextKeys[kNum];
            } else {
              nextKeys[kNum] = parts.length > 2 ? { feat, arg: parts.slice(2).join(' ') } : { feat };
            }
          }
        }

        const draft = ctx.draft();
        draft.consoles[tn] = {
          ...existing,
          des,
          iadn,
          cls: nextCls,
          keys: nextKeys,
          nightMode: nextCls.includes('NITE'),
        };
        ctx.commit();
        ctx.approx();
        ctx.memHeader();
      }
    }
  },
};
