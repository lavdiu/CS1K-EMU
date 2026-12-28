// @ts-check
import { parsePriTn, parseTn } from '../tn.js';
import { getVirtualLoops } from '../../store/rules.js';

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 */

/**
 * Parse either a PRI channel TN (`loop ch`) or an analog trunk TN (`l s c u`).
 * @param {string} raw
 * @param {any} ctx
 * @returns {{ ok: true, value: any } | { ok: false, code: string }}
 */
function parseTrunkTn(raw, ctx) {
  const parts = raw.trim().split(/\s+/);
  if (parts.length === 2) {
    const p = parsePriTn(raw, { maxCh: 31 });
    if (!p.ok) return p;
    const dloop = ctx.state.hardware.dloops[p.loop];
    if (!dloop) return { ok: false, code: 'SCH0122' };
    const isE1 = dloop.kind === 'PRI2';
    const maxBearer = isE1 ? 30 : 23;
    if (p.ch > maxBearer) return { ok: false, code: 'SCH0125' };
    return {
      ok: true,
      value: { kind: 'pri', loop: p.loop, ch: p.ch, maxBearer, canonical: p.canonical },
    };
  }
  if (parts.length === 4) {
    const p = parseTn(raw, { virtualLoops: getVirtualLoops(ctx.state) });
    if (!p.ok) return p;
    const card = ctx.state.hardware.superloops[p.l]?.shelves[p.s]?.cards[p.c];
    if (!card || card.kind !== 'XTRK') return { ok: false, code: 'SCH0126' };
    return {
      ok: true,
      value: { kind: 'analog', l: p.l, s: p.s, c: p.c, u: p.u, canonical: p.canonical },
    };
  }
  return { ok: false, code: 'SCH0100' };
}

/** @type {Record<string, PromptSpec>} */
const P = {
  REQ: {
    name: 'REQ',
    colon: true,
    isReq: true,
    allowCount: true,
    choices: ['NEW', 'CHG', 'OUT', 'MOV', 'END'],
    fidelity: 'ntp',
    explain: 'ld14.req',
  },
  TYPE: {
    name: 'TYPE',
    colon: true,
    choices: ['DID', 'COT', 'TIE', 'WAT'],
    fidelity: 'ntp',
    explain: 'ld14.type',
  },
  TN: {
    name: 'TN',
    fidelity: 'capture',
    explain: 'ld14.tn',
    parse: parseTrunkTn,
  },
  TOTN: {
    name: 'TOTN',
    fidelity: 'ntp',
    explain: 'ld14.totn',
    parse: parseTrunkTn,
  },
  DES: { name: 'DES', optional: true, fidelity: 'capture', explain: 'ld14.des' },
  CUST: {
    name: 'CUST',
    optional: true,
    fidelity: 'capture',
    explain: 'common.cust',
    parse(val, ctx) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      const c = Number(val);
      if (!ctx.state.customers[c]) return { ok: false, code: 'SCH0152' };
      return { ok: true, value: c };
    },
  },
  NCOS: {
    name: 'NCOS',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      const n = Number(val);
      if (n < 0 || n > 99) return { ok: false, code: 'SCH0099' };
      return { ok: true, value: n };
    },
  },
  RTMB: {
    name: 'RTMB',
    optional: true,
    fidelity: 'capture',
    parse(val, ctx) {
      const parts = val.trim().split(/\s+/);
      if (parts.length !== 2 || !/^\d+$/.test(parts[0]) || !/^\d+$/.test(parts[1])) {
        return { ok: false, code: 'SCH0100' };
      }
      const route = Number(parts[0]);
      const member = Number(parts[1]);
      if (!ctx.state.routes[route]) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: /** @type {[number, number]} */ ([route, member]) };
    },
  },
  TGAR: {
    name: 'TGAR',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  CLS: {
    name: 'CLS',
    optional: true,
    fidelity: 'capture',
  },
};

/**
 * Format trunk TN at offset i from a starting parsed TN.
 * @param {any} base
 * @param {number} offset
 */
function trunkTnAt(base, offset) {
  if (base.kind === 'pri') {
    const ch = base.ch + offset;
    return `${String(base.loop).padStart(3, '0')} ${String(ch).padStart(2, '0')}`;
  }
  const u = base.u + offset;
  return `${String(base.l).padStart(3, '0')} ${base.s} ${String(base.c).padStart(2, '0')} ${String(u).padStart(2, '0')}`;
}

/** @type {OverlayDefinition} */
export const ld14 = {
  id: 14,
  name: 'Trunks',
  banner: 'TRK000',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'ntp',
  prompts: P,
  *run(ctx) {
    ctx.banner('TRK000');
    ctx.memHeader();

    for (;;) {
      const reqRaw = yield ctx.ask(P.REQ);
      const [verb, countStr] = reqRaw.split(' ');
      if (verb === 'END') return;
      const count = countStr ? Math.max(1, Number(countStr)) : 1;

      const type = yield ctx.ask(P.TYPE);
      const tnInfo = yield ctx.ask(P.TN);

      if (verb === 'NEW') {
        if (ctx.state.trunks[tnInfo.canonical]) {
          ctx.print('SCH0127');
          ctx.setError('SCH0127', 'ntp');
          continue;
        }
        const des = yield ctx.ask(P.DES);
        const cust = yield ctx.ask(P.CUST);
        const ncos = yield ctx.ask(P.NCOS);
        const rtmb = yield ctx.ask(P.RTMB);
        const tgar = yield ctx.ask(P.TGAR);
        const cls = yield ctx.ask(P.CLS);

        const draft = ctx.draft();
        const baseRoute = rtmb ? rtmb[0] : 0;
        const baseMember = rtmb ? rtmb[1] : 1;
        const clsList = cls ? cls.toUpperCase().split(/\s+/).filter(Boolean) : ['UNR', 'DTN'];

        for (let i = 0; i < count; i += 1) {
          const tn = trunkTnAt(tnInfo, i);
          if (tnInfo.kind === 'pri') {
            const ch = tnInfo.ch + i;
            if (ch > (tnInfo.maxBearer ?? 23)) break;
            draft.hardware.dloops[tnInfo.loop].channels[ch] = {
              kind: 'BEARER',
              status: 'IDLE',
              route: baseRoute,
            };
          }
          draft.trunks[tn] = {
            type,
            des: des ? des.toUpperCase() : '',
            cust: cust === '' ? 0 : cust,
            ncos: ncos === '' ? 0 : ncos,
            rtmb: [baseRoute, baseMember + i],
            tgar: tgar === '' ? 1 : tgar,
            cls: clsList,
            status: 'IDLE',
          };
        }
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (verb === 'CHG') {
        const existing = ctx.state.trunks[tnInfo.canonical];
        if (!existing) {
          ctx.print('SCH0128');
          ctx.setError('SCH0128', 'ntp');
          continue;
        }
        if (existing.type !== type) {
          ctx.print('SCH0130');
          ctx.setError('SCH0130', 'ntp');
          continue;
        }
        const des = yield ctx.ask(P.DES);
        const cust = yield ctx.ask(P.CUST);
        const ncos = yield ctx.ask(P.NCOS);
        const rtmb = yield ctx.ask(P.RTMB);
        const tgar = yield ctx.ask(P.TGAR);
        const cls = yield ctx.ask(P.CLS);

        const draft = ctx.draft();
        const trk = draft.trunks[tnInfo.canonical];
        if (des) trk.des = des.toUpperCase();
        if (cust !== '') trk.cust = cust;
        if (ncos !== '') trk.ncos = ncos;
        if (rtmb) trk.rtmb = rtmb;
        if (tgar !== '') trk.tgar = tgar;
        if (cls) trk.cls = cls.toUpperCase().split(/\s+/).filter(Boolean);
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (verb === 'OUT') {
        if (!ctx.state.trunks[tnInfo.canonical]) {
          ctx.print('SCH0128');
          ctx.setError('SCH0128', 'ntp');
          continue;
        }
        const draft = ctx.draft();
        for (let i = 0; i < count; i += 1) {
          const tn = trunkTnAt(tnInfo, i);
          delete draft.trunks[tn];
          if (tnInfo.kind === 'pri') {
            const ch = tnInfo.ch + i;
            if (draft.hardware.dloops[tnInfo.loop]?.channels[ch]) {
              draft.hardware.dloops[tnInfo.loop].channels[ch] = { kind: 'BEARER', status: 'UNEQ' };
            }
          }
        }
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (verb === 'MOV') {
        const existing = ctx.state.trunks[tnInfo.canonical];
        if (!existing) {
          ctx.print('SCH0128');
          ctx.setError('SCH0128', 'ntp');
          continue;
        }
        const toTn = yield ctx.ask(P.TOTN);
        if (ctx.state.trunks[toTn.canonical]) {
          ctx.print('SCH0127');
          ctx.setError('SCH0127', 'ntp');
          continue;
        }
        const draft = ctx.draft();
        draft.trunks[toTn.canonical] = { ...draft.trunks[tnInfo.canonical] };
        delete draft.trunks[tnInfo.canonical];
        if (tnInfo.kind === 'pri' && draft.hardware.dloops[tnInfo.loop]?.channels[tnInfo.ch]) {
          draft.hardware.dloops[tnInfo.loop].channels[tnInfo.ch] = { kind: 'BEARER', status: 'UNEQ' };
        }
        if (toTn.kind === 'pri' && draft.hardware.dloops[toTn.loop]) {
          draft.hardware.dloops[toTn.loop].channels[toTn.ch] = {
            kind: 'BEARER',
            status: 'IDLE',
            route: draft.trunks[toTn.canonical].rtmb[0],
          };
        }
        ctx.commit();
        ctx.memHeader();
      }
    }
  },
};
