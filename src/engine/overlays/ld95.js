// @ts-check
import { getMemoryStats } from '../../store/rules.js';
import { parseIntRange, parseYesNo } from './station-helpers.js';

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

const VALID_REQS = new Set(['NEW', 'CHG', 'OUT', 'PRT', 'END']);
const VALID_TYPES = new Set(['NAME', 'CPND']);

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: false,
    isReq: true,
    fidelity: 'ntp',
    explain: 'ld95.req',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!VALID_REQS.has(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TYPE: {
    name: 'TYPE',
    colon: false,
    fidelity: 'ntp',
    explain: 'ld95.type',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!VALID_TYPES.has(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  CUST: {
    name: 'CUST',
    optional: true,
    defaultValue: '0',
    fidelity: 'capture',
    explain: 'ld95.cust',
    parse(raw, ctx) {
      const res = parseIntRange(raw, 0, 99);
      if (!res.ok) return res;
      if (!ctx.state.customers[res.value]) return { ok: false, code: 'SCH0152' };
      return res;
    },
  },
  DIG: {
    name: 'DIG',
    optional: true,
    fidelity: 'capture',
    explain: 'ld95.dig',
  },
  PAGE: {
    name: 'PAGE',
    optional: true,
    fidelity: 'capture',
    explain: 'common.page',
  },
  DN_LOOP: {
    name: 'DN',
    optional: true,
    fidelity: 'capture',
    explain: 'ld95.dn',
  },
  SHRT: {
    name: 'SHRT',
    optional: true,
    defaultValue: 'YES',
    fidelity: 'capture',
    explain: 'ld95.shrt',
    parse: parseYesNo,
  },
  ARE_YOU_SURE: {
    name: 'ARE YOU SURE? (YES) NO ',
    optional: true,
    defaultValue: 'NO',
    fidelity: 'ntp',
    explain: 'ld95.confirm',
    parse: parseYesNo,
  },
};

/**
 * Print the post-transaction memory and disk record summary (reference §6.7 capture).
 * @param {any} ctx
 * @param {PbxState} state
 * @param {number} custNum
 */
function printCpndMemSummary(ctx, state, custNum) {
  const mem = getMemoryStats(state);
  const nameCount = Object.keys(state.customers[custNum]?.cpnd?.names || {}).length;
  const diskRecsAvail = Math.max(0, 435 - nameCount);
  ctx.print(`MEM AVAIL: (U/P): ${mem.availU}    USED U P: ${mem.usedU} ${mem.usedP}    TOT: ${mem.total}`);
  ctx.print(`DISK RECS AVAIL: ${diskRecsAvail}`);
}

/**
 * Ask `CUST` and verify the customer's CPND block exists (or does not exist on NEW CPND).
 * @param {any} ctx
 * @param {'mustExist' | 'mustNotExist'} mode
 */
function* askCustForCpnd(ctx, mode) {
  for (;;) {
    const cust = yield ctx.ask(P.CUST);
    const cpnd = ctx.state.customers[cust]?.cpnd;
    if (mode === 'mustExist' && !cpnd) {
      ctx.print('SCH2102');
      ctx.setError('SCH2102', 'ntp');
      continue;
    }
    if (mode === 'mustNotExist' && cpnd) {
      ctx.print('SCH2105');
      ctx.setError('SCH2105', 'ntp');
      continue;
    }
    return cust;
  }
}

/**
 * Prompt `NAME`, `XPLN`, `DISPLAY_FMT` for a single DN in `TYPE NAME` `NEW`/`CHG`.
 * @param {any} ctx
 * @param {number} mxln
 * @param {{ name: string, xpln: number, fmt: string } | null} existing
 */
function* askNameFields(ctx, mxln, existing) {
  const name = yield ctx.ask({
    name: 'NAME',
    optional: Boolean(existing),
    fidelity: 'capture',
    explain: 'ld95.name',
    parse(raw) {
      const t = raw.trim();
      if (t.length > mxln) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: t };
    },
  });
  const finalName = name || (existing ? existing.name : '');

  const xplnRaw = yield ctx.ask({
    name: 'XPLN',
    optional: true,
    fidelity: 'capture',
    explain: 'ld95.xpln',
    parse(raw) {
      return parseIntRange(raw, 1, mxln);
    },
  });
  const finalXpln = xplnRaw !== ''
    ? Number(xplnRaw)
    : (existing && !name ? existing.xpln : finalName.length);

  const fmtRaw = yield ctx.ask({
    name: '  DISPLAY_FMT ',
    optional: true,
    fidelity: 'capture',
    explain: 'ld95.display_fmt',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u === 'FIRST,LAST' || u === 'LAST,FIRST') {
        return { ok: true, value: u };
      }
      return { ok: false, code: 'SCH0101' };
    },
  });
  const finalFmt = fmtRaw || (existing ? existing.fmt : 'FIRST,LAST');

  return { name: finalName, xpln: finalXpln, fmt: finalFmt };
}

/**
 * Handle `TYPE NAME` (`NEW`, `CHG`, `OUT`, `PRT`).
 * @param {any} ctx
 * @param {string} req
 */
function* handleTypeName(ctx, req) {
  const cust = yield* askCustForCpnd(ctx, 'mustExist');
  const draft = ctx.draft();
  const cpnd = draft.customers[cust].cpnd;

  if (req === 'PRT') {
    yield ctx.ask(P.PAGE);
    yield ctx.ask(P.DIG);

    /** @type {string[]} */
    let dnsToPrint = [];
    for (;;) {
      const rawDn = yield ctx.ask({
        name: 'DN',
        optional: true,
        defaultValue: 'ALL',
        fidelity: 'capture',
        explain: 'ld95.dn',
      });
      const upper = rawDn.trim().toUpperCase();
      const allDns = Object.keys(cpnd.names).sort();
      if (upper === 'ALL' || upper === '') {
        dnsToPrint = allDns;
        break;
      }
      const parts = upper.split(/\s+/);
      if (parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
        const min = Number(parts[0]);
        const max = Number(parts[1]);
        dnsToPrint = allDns.filter((d) => Number(d) >= min && Number(d) <= max);
        break;
      }
      if (parts.length === 1 && /^\d+$/.test(parts[0])) {
        if (!cpnd.names[parts[0]]) {
          ctx.print('SCH2115');
          ctx.setError('SCH2115', 'ntp');
          continue;
        }
        dnsToPrint = [parts[0]];
        break;
      }
      ctx.print('SCH0600');
      ctx.setError('SCH0600', 'ntp');
    }

    const shrt = yield ctx.ask(P.SHRT);
    for (const dn of dnsToPrint) {
      const entry = cpnd.names[dn];
      if (!entry) continue;
      if (shrt === 'YES') {
        ctx.print(`    ${dn.padEnd(9, ' ')}${entry.name}`);
      } else {
        ctx.print(`DN   ${dn}`);
        ctx.print(`  NAME ${entry.name}`);
        ctx.print(`  XPLN ${entry.xpln}`);
        ctx.print(`  DISPLAY_FMT ${entry.fmt}`);
      }
    }
    ctx.discard();
    return;
  }

  yield ctx.ask(P.DIG);

  if (req === 'NEW') {
    let added = false;
    for (;;) {
      const rawDn = yield ctx.ask(P.DN_LOOP);
      if (!rawDn) break;
      const dn = rawDn.trim();
      if (!/^\d+$/.test(dn)) {
        ctx.print('SCH0600');
        ctx.setError('SCH0600', 'ntp');
        continue;
      }
      if (cpnd.names[dn]) {
        ctx.print('SCH2116');
        ctx.setError('SCH2116', 'ntp');
        continue;
      }
      cpnd.names[dn] = yield* askNameFields(ctx, cpnd.mxln, null);
      added = true;
    }
    ctx.commit();
    if (added) {
      printCpndMemSummary(ctx, ctx.state, cust);
    }
    return;
  }

  if (req === 'CHG') {
    for (;;) {
      const rawDn = yield ctx.ask(P.DN_LOOP);
      if (!rawDn) break;
      const dn = rawDn.trim();
      if (!/^\d+$/.test(dn)) {
        ctx.print('SCH0600');
        ctx.setError('SCH0600', 'ntp');
        continue;
      }
      if (!cpnd.names[dn]) {
        ctx.print('SCH2115');
        ctx.setError('SCH2115', 'ntp');
        continue;
      }
      cpnd.names[dn] = yield* askNameFields(ctx, cpnd.mxln, cpnd.names[dn]);
    }
    ctx.commit();
    return;
  }

  if (req === 'OUT') {
    for (;;) {
      const rawDn = yield ctx.ask(P.DN_LOOP);
      if (!rawDn) break;
      const upper = rawDn.trim().toUpperCase();
      if (upper === 'ALL') {
        const confirm = yield ctx.ask(P.ARE_YOU_SURE);
        if (confirm === 'YES') {
          cpnd.names = {};
        }
        break;
      }
      if (!/^\d+$/.test(upper)) {
        ctx.print('SCH0600');
        ctx.setError('SCH0600', 'ntp');
        continue;
      }
      if (!cpnd.names[upper]) {
        ctx.print('SCH2115');
        ctx.setError('SCH2115', 'ntp');
        continue;
      }
      delete cpnd.names[upper];
    }
    ctx.commit();
  }
}

/**
 * Ask customer CPND block fields (`NEW` or `CHG`).
 * @param {any} ctx
 * @param {any} base
 */
function* editCpndBlockFields(ctx, base) {
  const askField = function* (name, cur, parse) {
    const val = yield ctx.ask({ name, optional: true, fidelity: 'ntp', explain: 'ld95.cpnd', parse });
    return val !== '' ? val : cur;
  };
  base.cnfg = String(yield* askField('CNFG', base.cnfg)).toUpperCase();
  base.mxln = Number(yield* askField('MXLN', base.mxln, (r) => parseIntRange(r, 1, 27)));
  base.stal = String(yield* askField('STAL', base.stal, parseYesNo));
  base.dfln = Number(yield* askField('DFLN', base.dfln, (r) => parseIntRange(r, 1, 27)));
  base.des = String(yield* askField('DES', base.des, parseYesNo));
  base.resn = String(yield* askField('RESN', base.resn, parseYesNo));
  base.cfwd = String(yield* askField('CFWD', base.cfwd)).toUpperCase();
  base.cfna = String(yield* askField('CFNA', base.cfna)).toUpperCase();
  base.hunt = String(yield* askField('HUNT', base.hunt)).toUpperCase();
  base.pkup = String(yield* askField('PKUP', base.pkup)).toUpperCase();
  base.xfer = String(yield* askField('XFER', base.xfer)).toUpperCase();
  base.aaa = String(yield* askField('AAA', base.aaa)).toUpperCase();
  base.nitc = String(yield* askField('NITC', base.nitc)).toUpperCase();
}

/**
 * Handle `TYPE CPND` (`NEW`, `CHG`, `OUT`, `PRT`, reference §6.7).
 * @param {any} ctx
 * @param {string} req
 */
function* handleTypeCpnd(ctx, req) {
  if (req === 'NEW') {
    const cust = yield* askCustForCpnd(ctx, 'mustNotExist');
    const draft = ctx.draft();
    const block = {
      cnfg: 'ALON',
      mxln: 23,
      stal: 'YES',
      dfln: 13,
      des: 'YES',
      resn: 'YES',
      cfwd: 'F',
      cfna: 'N',
      hunt: 'B',
      pkup: 'P',
      xfer: 'T',
      aaa: 'A',
      nitc: 'NI',
      names: {},
    };
    yield* editCpndBlockFields(ctx, block);
    draft.customers[cust].cpnd = block;
    ctx.commit();
    return;
  }

  const cust = yield* askCustForCpnd(ctx, 'mustExist');

  if (req === 'PRT') {
    const c = ctx.state.customers[cust].cpnd;
    ctx.print('TYPE CPND');
    ctx.print(`CUST ${cust}`);
    ctx.print(`CNFG ${c.cnfg}`);
    ctx.print(`MXLN ${c.mxln}`);
    ctx.print(`STAL ${c.stal}`);
    ctx.print(`DFLN ${c.dfln}`);
    ctx.print(`DES  ${c.des}`);
    ctx.print(`RESN ${c.resn}`);
    ctx.print(`CFWD ${c.cfwd}`);
    ctx.print(`CFNA ${c.cfna}`);
    ctx.print(`HUNT ${c.hunt}`);
    ctx.print(`PKUP ${c.pkup}`);
    ctx.print(`XFER ${c.xfer}`);
    ctx.print(`AAA  ${c.aaa}`);
    ctx.print(`NITC ${c.nitc}`);
    return;
  }

  const draft = ctx.draft();

  if (req === 'CHG') {
    yield* editCpndBlockFields(ctx, draft.customers[cust].cpnd);
    ctx.commit();
    return;
  }

  if (req === 'OUT') {
    const confirm = yield ctx.ask(P.ARE_YOU_SURE);
    if (confirm === 'YES') {
      /** @type {any} */ (draft.customers[cust]).cpnd = null;
      ctx.commit();
    } else {
      ctx.discard();
    }
  }
}

/** @type {OverlayDefinition} */
export const ld95 = {
  id: 95,
  name: 'Calling Party Name Display Administration',
  banner: 'CPND000',
  // Reference §3: no source found for this overlay's banner.
  bannerFidelity: 'approx',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    // LD 95 banner is unverified in reference §3; tagged approx.
    ctx.banner('CPND000');
    ctx.memHeader();
    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;
      const type = yield ctx.ask(P.TYPE);
      if (type === 'NAME') {
        yield* handleTypeName(ctx, req);
      } else if (type === 'CPND') {
        yield* handleTypeCpnd(ctx, req);
      }
    }
  },
};
