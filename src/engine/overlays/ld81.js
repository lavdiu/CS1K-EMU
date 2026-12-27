// @ts-check

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: false,
    isReq: true,
    choices: ['LST', 'CNT', 'END'],
    fidelity: 'approx',
    explain: 'ld81.req',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!['LST', 'CNT', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  CUST: {
    name: 'CUST',
    optional: true,
    defaultValue: '0',
    fidelity: 'ntp',
    explain: 'common.cust',
    parse(raw, ctx) {
      if (!/^\d+$/.test(raw)) return { ok: false, code: 'SCH0600' };
      const c = Number(raw);
      if (!ctx.state.customers[c]) return { ok: false, code: 'SCH0152' };
      return { ok: true, value: c };
    },
  },
  FEAT: {
    name: 'FEAT',
    fidelity: 'approx',
    explain: 'ld81.feat',
    parse(raw) {
      return { ok: true, value: raw.trim().toUpperCase() };
    },
  },
};

/** @type {OverlayDefinition} */
export const ld81 = {
  id: 81,
  name: 'Feature and Station Listing',
  banner: 'LST000',
  bannerFidelity: 'approx',
  mode: 'prompt',
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('LST000');

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const cust = yield ctx.ask(P.CUST);
      const feat = yield ctx.ask(P.FEAT);
      /** @type {PbxState} */
      const state = ctx.state;

      const matches = Object.entries(state.terminals)
        .filter(([, term]) => {
          if (term.cust !== cust) return false;
          if (term.type.toUpperCase() === feat) return true;
          if (Object.values(term.cls || {}).includes(feat)) return true;
          if (Object.values(term.keys || {}).some((k) => k.feat === feat)) return true;
          if ((term.ftr || []).some((f) => f.feat === feat)) return true;
          return false;
        })
        .sort(([a], [b]) => a.localeCompare(b));

      ctx.approx();
      if (req === 'CNT') {
        ctx.print(`CUST ${cust} FEAT ${feat}: COUNT = ${matches.length}`);
      } else {
        for (const [tn, term] of matches) {
          ctx.print(`TN   ${tn}  TYPE ${term.type.padEnd(6, ' ')} DES ${term.des}`);
        }
        ctx.print(`TOTAL ${matches.length}`);
      }
    }
  },
};
