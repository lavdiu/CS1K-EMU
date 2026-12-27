// @ts-check
import { formatRdb, formatLtm } from '../format/rdb.js';

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 */

const GATE_NAMES = ['NET', 'FTR', 'TIM', 'RDR', 'LDN', 'NIT', 'INT', 'ATT', 'CDR', 'PWD', 'ANI', 'FFC'];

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
 * Parse a route number, verifying it exists.
 * @param {string} raw
 * @param {any} ctx
 * @returns {{ ok: true, value: any } | { ok: false, code: string }}
 */
function parseRout(raw, ctx) {
  if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
  const rout = Number(raw.trim());
  if (!ctx.state.routes[rout]) return { ok: false, code: 'SCH0101' };
  return { ok: true, value: rout };
}

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: true,
    isReq: true,
    choices: ['PRT', 'LTM', 'END'],
    error: 'SCH0099',
    fidelity: 'ntp',
    explain: 'ld21.req',
  },
  TYPE: {
    name: 'TYPE',
    colon: true,
    choices: ['CDB', ...GATE_NAMES, 'RDB'],
    error: 'SCH0099',
    fidelity: 'ntp',
    explain: 'ld21.type',
  },
  CUST: {
    name: 'CUST',
    defaultValue: '0',
    parse: parseCust,
    fidelity: 'capture',
    explain: 'common.cust',
  },
  ROUT: {
    name: 'ROUT',
    optional: true,
    parse: parseRout,
    fidelity: 'capture',
    explain: 'ld21.rout',
  },
};

/**
 * Format one or all customer gates (fidelity: approx).
 * @param {any} customer
 * @param {string} type
 * @returns {string[]}
 */
function formatCustomerGates(customer, type) {
  /** @type {string[]} */
  const lines = [
    `TYPE ${type}`,
    `CUST ${String(customer.cust).padStart(2, '0')}`,
  ];
  const gatesToPrint = type === 'CDB' ? GATE_NAMES : [type];
  for (const gate of gatesToPrint) {
    const data = customer.gates?.[gate] || {};
    lines.push(`${gate}_DATA`);
    for (const [k, v] of Object.entries(data)) {
      lines.push(v === '' ? `  ${k}` : `  ${k} ${v}`);
    }
  }
  return lines;
}

/** @type {OverlayDefinition} */
export const ld21 = {
  id: 21,
  name: 'ld21',
  banner: 'PT1000',
  mode: 'prompt',
  fidelity: 'capture',
  prompts: P,
  *run(ctx) {
    ctx.banner('PT1000');
    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      if (req === 'PRT') {
        const type = yield ctx.ask(P.TYPE);
        const cust = yield ctx.ask(P.CUST);

        if (type === 'RDB') {
          const routVal = yield ctx.ask(P.ROUT);
          const routes = routVal !== ''
            ? [ctx.state.routes[routVal]]
            : Object.values(ctx.state.routes)
                .filter((r) => r.cust === cust)
                .sort((a, b) => a.rout - b.rout);

          for (const route of routes) {
            if (!route || route.cust !== cust) continue;
            ctx.print('');
            ctx.printLines(formatRdb(route));
          }
          continue;
        }

        // CDB or individual gate
        const customer = ctx.state.customers[cust];
        ctx.print('');
        ctx.printLines(formatCustomerGates(customer, type));
        ctx.setError('', 'approx');
        continue;
      }

      if (req === 'LTM') {
        const cust = yield ctx.ask(P.CUST);
        const routVal = yield ctx.ask(P.ROUT);
        const routes = routVal !== ''
          ? [ctx.state.routes[routVal]]
          : Object.values(ctx.state.routes)
              .filter((r) => r.cust === cust)
              .sort((a, b) => a.rout - b.rout);

        for (const route of routes) {
          if (!route || route.cust !== cust) continue;
          ctx.print('');
          ctx.printLines(formatLtm(route, ctx.state.trunks));
        }
      }
    }
  },
};
