// @ts-check
import { getDnIndex } from '../../store/rules.js';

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
    choices: ['LST', 'PRT', 'END'],
    fidelity: 'approx',
    explain: 'ld83.req',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!['LST', 'PRT', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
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
  TYPE: {
    name: 'TYPE',
    optional: true,
    defaultValue: 'ALL',
    fidelity: 'approx',
    explain: 'ld83.type',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!['ALL', 'SL1', '500', 'IP'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
};

/** @type {OverlayDefinition} */
export const ld83 = {
  id: 83,
  name: 'Directory Number Listing',
  banner: 'DNL000',
  bannerFidelity: 'approx',
  mode: 'prompt',
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('DNL000');

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const cust = yield ctx.ask(P.CUST);
      const typeFilter = yield ctx.ask(P.TYPE);
      /** @type {PbxState} */
      const state = ctx.state;
      const dnIndex = getDnIndex(state);
      const cpnd = state.customers[cust]?.cpnd?.names || {};

      ctx.approx();
      const dns = Object.keys(dnIndex).sort();
      for (const dn of dns) {
        const apps = dnIndex[dn].filter((a) => {
          const term = state.terminals[a.tn];
          if (!term || term.cust !== cust) return false;
          if (typeFilter === '500') return term.type === '500';
          if (typeFilter === 'SL1') return term.type !== '500' && term.registered === undefined;
          if (typeFilter === 'IP') return term.registered !== undefined;
          return true;
        });
        for (const a of apps) {
          const name = cpnd[dn]?.name || '';
          const marp = a.marp ? 'MARP' : '    ';
          ctx.print(`DN ${dn.padEnd(6, ' ')} TN ${a.tn.padEnd(12, ' ')} KEY ${String(a.key).padStart(2, '0')} ${marp} ${name}`);
        }
      }
    }
  },
};
