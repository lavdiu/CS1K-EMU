// @ts-check
import { isIpSetType } from '../../store/rules.js';
import {
  checkDnArrangement,
  checkDnPrefixConflict,
  createDefaultCls,
  formatTn,
  formatTnbDate,
  getSetFamily,
  parseClearOrString,
  parseClsTokens,
  parseIntRange,
  parseKeyInput,
  parseTnWithCtx,
  parseYesNo,
  reconcileMarpOnDn,
  resolveMarpPrompt,
  runInlineCpnd,
  runInlineVmb,
  validateLd11Type,
  validateTnPlacement,
} from './station-helpers.js';

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').TerminalEntry} TerminalEntry
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

const DN_KEY_FEATS = new Set(['SCR', 'SCN', 'MCR', 'MCN', 'ACD']);

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: true,
    isReq: true,
    allowCount: true,
    choices: ['NEW', 'CHG', 'OUT', 'MOV', 'MOV PAIR', 'CPY', 'CHGTYP', 'END'],
    fidelity: 'ntp',
    explain: 'ld11.req',
    parse(val) {
      const parts = val.split(' ');
      const verb = parts[0];
      if (verb === 'CPY') {
        const count = parts[1] !== undefined ? Number(parts[1]) : 1;
        if (!Number.isInteger(count) || count < 1 || count > 32) {
          return { ok: false, code: 'SCH0099', line: `SCH0099 ${val}?` };
        }
        return { ok: true, value: `CPY ${count}` };
      }
      if ((verb === 'NEW' || verb === 'OUT') && parts[1] !== undefined) {
        const count = Number(parts[1]);
        if (!Number.isInteger(count) || count < 1 || count > 32) {
          return { ok: false, code: 'SCH0099', line: `SCH0099 ${val}?` };
        }
      }
      return { ok: true, value: val };
    },
  },
  TYPE: {
    name: 'TYPE',
    colon: true,
    fidelity: 'ntp',
    explain: 'ld11.type',
    parse(raw) {
      return validateLd11Type(raw);
    },
  },
  TN: {
    name: 'TN',
    fidelity: 'capture',
    explain: 'common.tn',
    parse: parseTnWithCtx,
  },
  TOTN: {
    name: 'TOTN',
    fidelity: 'capture',
    explain: 'ld11.totn',
    parse: parseTnWithCtx,
  },
  CFTN: {
    name: 'CFTN',
    fidelity: 'capture',
    explain: 'ld11.cftn',
    parse: parseTnWithCtx,
  },
  DES_NEW: {
    name: 'DES',
    optional: true,
    fidelity: 'ntp',
    explain: 'ld11.des',
    parse(raw) {
      const t = raw.trim();
      if (t.length > 6) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: t };
    },
  },
  DES_OPT: {
    name: 'DES',
    optional: true,
    fidelity: 'ntp',
    explain: 'ld11.des',
    parse(raw) {
      const t = raw.trim();
      if (t.length > 6) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: t };
    },
  },
  ECHG: {
    name: 'ECHG',
    optional: true,
    defaultValue: 'NO',
    fidelity: 'capture',
    explain: 'common.echg',
    parse: parseYesNo,
  },
  ITEM: {
    name: 'ITEM',
    optional: true,
    fidelity: 'capture',
    explain: 'common.item',
  },
  KEY: {
    name: 'KEY',
    optional: true,
    fidelity: 'capture',
    explain: 'ld11.key',
  },
  DN: {
    name: 'DN',
    optional: true,
    fidelity: 'capture',
    explain: 'common.dn',
    parse(raw) {
      const t = raw.trim();
      if (!/^\d+$/.test(t)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: t };
    },
  },
  NEWTYP: {
    name: 'NEWTYP',
    fidelity: 'ntp',
    explain: 'ld11.newtyp',
    parse(raw) {
      return validateLd11Type(raw);
    },
  },
  PROCEED: {
    name: 'PROCEED',
    fidelity: 'ntp',
    explain: 'ld11.proceed',
    parse: parseYesNo,
  },
};

/**
 * Ask a single optional field with a validator/parser on `ctx`.
 * @param {any} ctx
 * @param {string} name
 * @param {string} explain
 * @param {(raw: string, ctx: any) => { ok: true, value: any } | { ok: false, code: string }} [parse]
 * @param {'capture' | 'ntp' | 'approx'} [fidelity='ntp']
 */
function* askOpt(ctx, name, explain, parse, fidelity = 'ntp') {
  return yield ctx.ask({
    name,
    optional: true,
    fidelity,
    explain,
    parse,
  });
}

/**
 * Parse a `CUST` prompt value and verify it exists in `state.customers`.
 * @param {string} raw
 * @param {any} ctx
 * @returns {{ ok: true, value: number } | { ok: false, code: string }}
 */
function parseCust(raw, ctx) {
  const res = parseIntRange(raw, 0, 99);
  if (!res.ok) return res;
  if (!ctx.state.customers[res.value]) {
    return { ok: false, code: 'SCH0152' };
  }
  return res;
}

/**
 * Parse a `ZONE` prompt value and verify it exists in `state.zones`.
 * @param {string} raw
 * @param {any} ctx
 * @returns {{ ok: true, value: number } | { ok: false, code: string }}
 */
function parseZone(raw, ctx) {
  const res = parseIntRange(raw, 0, 255);
  if (!res.ok) return res;
  if (!ctx.state.zones[res.value]) {
    return { ok: false, code: 'SCH1550' };
  }
  return res;
}

/**
 * Parse an existing TN that must already hold a terminal matching `expectedType`.
 * @param {any} ctx
 * @param {PromptSpec} spec
 * @param {string} expectedType
 */
function* askExistingSetTn(ctx, spec, expectedType) {
  for (;;) {
    const tn = yield ctx.ask(spec);
    const term = ctx.state.terminals[tn.canonical];
    if (!term) {
      ctx.print('SCH0128');
      ctx.setError('SCH0128', 'ntp');
      continue;
    }
    if (term.type !== expectedType) {
      ctx.print('SCH0130');
      ctx.setError('SCH0130', 'ntp');
      continue;
    }
    return tn;
  }
}

/**
 * Parse an optional YES/NO flag.
 * @param {string} raw
 * @returns {{ ok: true, value: 'YES' | 'NO' } | { ok: false, code: string }}
 */
function parseYesNoOpt(raw) {
  return parseYesNo(raw);
}

/**
 * Parse a numeric string field (e.g. FDN, HUNT).
 * @param {string} raw
 * @returns {{ ok: true, value: string } | { ok: false, code: string }}
 */
function parseDigitsOrClear(raw) {
  const val = parseClearOrString(raw);
  if (val === '') return { ok: true, value: '' };
  if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
  return { ok: true, value: val };
}

/**
 * Run `KEY` programming loop for `NEW` or `ECHG NO` walk.
 * @param {any} ctx
 * @param {PbxState} draft
 * @param {string} tnCanonical
 * @param {TerminalEntry} term
 * @param {boolean} requireIpKey0
 */
function* runKeyLoop(ctx, draft, tnCanonical, term, requireIpKey0) {
  const isIp = isIpSetType(term.type);
  for (;;) {
    const rawKey = yield ctx.ask(P.KEY);
    if (!rawKey) {
      if (requireIpKey0 && (!term.keys[0] || !DN_KEY_FEATS.has(term.keys[0].feat))) {
        ctx.print('SCH1968');
        ctx.setError('SCH1968', 'ntp');
        continue;
      }
      break;
    }
    const parsed = parseKeyInput(rawKey, term.type, term.keys, draft);
    if (!parsed.ok) {
      ctx.print(parsed.code);
      ctx.setError(parsed.code, 'ntp');
      continue;
    }
    if (parsed.action === 'clear') {
      const oldDef = term.keys[parsed.key];
      const oldDn = oldDef && oldDef.dn && DN_KEY_FEATS.has(oldDef.feat) ? oldDef.dn : null;
      const hadMarp = Boolean(oldDef && oldDef.marp);
      delete term.keys[parsed.key];
      if (oldDn && hadMarp) {
        const res = reconcileMarpOnDn(draft, oldDn, null, null);
        if (res.movedTo) {
          ctx.print(`SCH5524 DN ${oldDn} NEW MARP ${res.movedTo.tn}`);
        }
      }
      continue;
    }

    const oldDef = term.keys[parsed.key];
    const oldDn = oldDef && oldDef.dn && DN_KEY_FEATS.has(oldDef.feat) ? oldDef.dn : null;
    const oldMarp = Boolean(oldDef && oldDef.marp);
    const newDef = { ...parsed.keyDef };

    if (newDef.dn && DN_KEY_FEATS.has(newDef.feat)) {
      const takeMarp = yield* resolveMarpPrompt(ctx, draft, newDef.dn, tnCanonical, parsed.key);
      newDef.marp = false;
      term.keys[parsed.key] = newDef;
      if (takeMarp) {
        reconcileMarpOnDn(draft, newDef.dn, tnCanonical, parsed.key);
      }
      if (oldDn && oldDn !== newDef.dn && oldMarp) {
        const res = reconcileMarpOnDn(draft, oldDn, null, null);
        if (res.movedTo) {
          ctx.print(`SCH5524 DN ${oldDn} NEW MARP ${res.movedTo.tn}`);
        }
      }
      yield* runInlineCpnd(ctx, draft, term.cust, newDef.dn);
      if (isIp) {
        yield* runInlineVmb(ctx);
      }
    } else {
      term.keys[parsed.key] = newDef;
      if (oldDn && oldMarp) {
        const res = reconcileMarpOnDn(draft, oldDn, null, null);
        if (res.movedTo) {
          ctx.print(`SCH5524 DN ${oldDn} NEW MARP ${res.movedTo.tn}`);
        }
      }
    }
  }
}

/**
 * Create a new digital or IP station in LD 11 (`REQ: NEW` or `NEW x`).
 * @param {any} ctx
 * @param {number} count
 */
function* handleNew(ctx, count) {
  const type = yield ctx.ask(P.TYPE);
  const isIp = isIpSetType(type);
  const family = getSetFamily(type);

  let tn;
  for (;;) {
    const candidate = yield ctx.ask(P.TN);
    const placement = validateTnPlacement(ctx.state, candidate, type);
    if (!placement.ok) {
      ctx.print(placement.code);
      ctx.setError(placement.code, 'ntp');
      continue;
    }
    let occupied = false;
    let rangeErr = null;
    for (let i = 0; i < count; i += 1) {
      if (candidate.u + i > 31) {
        rangeErr = 'SCH0125';
        break;
      }
      const nextCanon = formatTn({ ...candidate, u: candidate.u + i });
      const check = validateTnPlacement(ctx.state, { ...candidate, u: candidate.u + i, canonical: nextCanon }, type);
      if (!check.ok) {
        rangeErr = check.code;
        break;
      }
      if (ctx.state.terminals[nextCanon] || ctx.state.trunks[nextCanon]) {
        occupied = true;
        break;
      }
    }
    if (rangeErr) {
      ctx.print(rangeErr);
      ctx.setError(rangeErr, 'ntp');
      continue;
    }
    if (occupied) {
      ctx.print('SCH0127');
      ctx.setError('SCH0127', 'ntp');
      continue;
    }
    tn = candidate;
    break;
  }

  let des = '';
  for (;;) {
    des = yield ctx.ask(P.DES_NEW);
    if (!des) {
      ctx.print('SCH0617');
      ctx.setError('SCH0617', 'ntp');
      continue;
    }
    break;
  }

  const custStr = yield* askOpt(ctx, 'CUST', 'ld11.cust', parseCust);
  const cust = custStr === '' ? 0 : Number(custStr);

  const cls = createDefaultCls(family);
  /** @type {TerminalEntry} */
  const term = {
    kind: 'set',
    type,
    des,
    cust,
    cden: '8D',
    ctyp: isIp ? undefined : 'XDLC',
    zone: isIp ? 1 : undefined,
    fdn: '',
    tgar: 1,
    ldn: 'NO',
    ncos: 0,
    sgrp: 0,
    rnpg: 0,
    sci: 0,
    ssu: '',
    lnrs: isIp ? undefined : 16,
    xlst: '',
    scpw: '',
    sflt: isIp ? 'NO' : undefined,
    cacMfc: isIp ? 0 : undefined,
    aom: type === '2616' ? 0 : undefined,
    cls,
    rco: 0,
    efd: '',
    hunt: '',
    eht: '',
    lhk: 0,
    lpk: isIp ? undefined : 10,
    plev: 2,
    csdn: isIp ? '' : undefined,
    ast: '',
    iapg: 0,
    aacs: 'NO',
    itna: 'NO',
    dgrp: '',
    mlwuLang: 0,
    mlng: type.startsWith('39') ? 'ENG' : undefined,
    dndr: 0,
    keys: {},
    status: 'IDLE',
    registered: isIp ? false : undefined,
    date: formatTnbDate(ctx.now()),
  };

  const draft = ctx.draft();
  draft.terminals[tn.canonical] = term;

  if (isIp) {
    // IP set prompt order from reference §6.1 capture
    const nuid = yield* askOpt(ctx, 'NUID', 'ld11.nuid', undefined, 'capture');
    if (nuid !== '') /** @type {any} */ (term).nuid = nuid;
    const nhtn = yield* askOpt(ctx, 'NHTN', 'ld11.nhtn', undefined, 'capture');
    if (nhtn !== '') /** @type {any} */ (term).nhtn = nhtn;
    const kem = yield* askOpt(ctx, 'KEM', 'ld11.kem', (r) => parseIntRange(r, 0, 4), 'capture');
    if (kem !== '') /** @type {any} */ (term).kem = Number(kem);

    const zone = yield* askOpt(ctx, 'ZONE', 'ld11.zone', parseZone, 'capture');
    term.zone = zone === '' ? 1 : Number(zone);
    if (!draft.zones[term.zone]) {
      // Guard if default zone 1 was removed
      ctx.print('SCH1550');
      ctx.setError('SCH1550', 'ntp');
      const z2 = yield ctx.ask({ name: 'ZONE', fidelity: 'capture', explain: 'ld11.zone', parse: parseZone });
      term.zone = Number(z2);
    }

    const erl = yield* askOpt(ctx, 'ERL', 'ld11.erl', undefined, 'capture');
    if (erl !== '') /** @type {any} */ (term).erl = erl;
    const ecl = yield* askOpt(ctx, 'ECL', 'ld11.ecl', undefined, 'capture');
    if (ecl !== '') /** @type {any} */ (term).ecl = ecl;

    const fdn = yield* askOpt(ctx, 'FDN', 'ld11.fdn', parseDigitsOrClear, 'capture');
    if (fdn !== '') term.fdn = fdn;
    const tgar = yield* askOpt(ctx, 'TGAR', 'ld11.tgar', (r) => parseIntRange(r, 0, 31), 'capture');
    if (tgar !== '') term.tgar = Number(tgar);
    const ldn = yield* askOpt(ctx, 'LDN', 'ld11.ldn', parseYesNoOpt, 'capture');
    if (ldn !== '') term.ldn = ldn;
    const ncos = yield* askOpt(ctx, 'NCOS', 'ld11.ncos', (r) => parseIntRange(r, 0, 99), 'capture');
    if (ncos !== '') term.ncos = Number(ncos);
    const rnpg = yield* askOpt(ctx, 'RNPG', 'ld11.rnpg', (r) => parseIntRange(r, 0, 999), 'capture');
    if (rnpg !== '') term.rnpg = Number(rnpg);
    const ssu = yield* askOpt(ctx, 'SSU', 'ld11.ssu', undefined, 'capture');
    if (ssu !== '') term.ssu = ssu;
    const sgrp = yield* askOpt(ctx, 'SGRP', 'ld11.sgrp', (r) => parseIntRange(r, 0, 255), 'capture');
    if (sgrp !== '') term.sgrp = Number(sgrp);

    yield* askOpt(ctx, 'CLS', 'ld11.cls', (r) => parseClsTokens(r, term.cls, 'ip'), 'capture');

    const hunt = yield* askOpt(ctx, 'HUNT', 'ld11.hunt', parseDigitsOrClear, 'capture');
    if (hunt !== '') term.hunt = hunt;
    const sci = yield* askOpt(ctx, 'SCI', 'ld11.sci', (r) => parseIntRange(r, 0, 99), 'capture');
    if (sci !== '') term.sci = Number(sci);
    const plev = yield* askOpt(ctx, 'PLEV', 'ld11.plev', (r) => parseIntRange(r, 0, 9), 'capture');
    if (plev !== '') term.plev = Number(plev);
    const dani = yield* askOpt(ctx, 'DANI', 'ld11.dani', undefined, 'capture');
    if (dani !== '') /** @type {any} */ (term).dani = dani;
    const ast = yield* askOpt(ctx, 'AST', 'ld11.ast', undefined, 'capture');
    if (ast !== '') term.ast = ast;
    const iapg = yield* askOpt(ctx, 'IAPG', 'ld11.iapg', (r) => parseIntRange(r, 0, 99), 'capture');
    if (iapg !== '') term.iapg = Number(iapg);
    const mlwu = yield* askOpt(ctx, 'MLWU_LANG', 'ld11.mlwu_lang', (r) => parseIntRange(r, 0, 9), 'capture');
    if (mlwu !== '') term.mlwuLang = Number(mlwu);
    const mlng = yield* askOpt(ctx, 'MLNG', 'ld11.mlng', undefined, 'capture');
    if (mlng !== '') term.mlng = mlng.toUpperCase();
    const dndr = yield* askOpt(ctx, 'DNDR', 'ld11.dndr', (r) => parseIntRange(r, 0, 9), 'capture');
    if (dndr !== '') term.dndr = Number(dndr);

    yield* runKeyLoop(ctx, draft, tn.canonical, term, true);
  } else {
    // Digital set prompt order (reference §6.1 NTP; exact optional prompts approx)
    if (type === '2616') {
      const aom = yield* askOpt(ctx, 'AOM', 'ld11.aom', (r) => parseIntRange(r, 0, 4), 'approx');
      if (aom !== '') term.aom = Number(aom);
    } else if (type === '3904') {
      yield* askOpt(ctx, 'KBA', 'ld11.kba', (r) => parseIntRange(r, 0, 4), 'approx');
      yield* askOpt(ctx, 'DBA', 'ld11.dba', (r) => parseIntRange(r, 0, 4), 'approx');
    }

    const fdn = yield* askOpt(ctx, 'FDN', 'ld11.fdn', parseDigitsOrClear, 'approx');
    if (fdn !== '') term.fdn = fdn;
    const tgar = yield* askOpt(ctx, 'TGAR', 'ld11.tgar', (r) => parseIntRange(r, 0, 31), 'approx');
    if (tgar !== '') term.tgar = Number(tgar);
    const ldn = yield* askOpt(ctx, 'LDN', 'ld11.ldn', parseYesNoOpt, 'approx');
    if (ldn !== '') term.ldn = ldn;
    const ncos = yield* askOpt(ctx, 'NCOS', 'ld11.ncos', (r) => parseIntRange(r, 0, 99), 'approx');
    if (ncos !== '') term.ncos = Number(ncos);
    const rnpg = yield* askOpt(ctx, 'RNPG', 'ld11.rnpg', (r) => parseIntRange(r, 0, 999), 'approx');
    if (rnpg !== '') term.rnpg = Number(rnpg);
    const ssu = yield* askOpt(ctx, 'SSU', 'ld11.ssu', undefined, 'approx');
    if (ssu !== '') term.ssu = ssu;
    const xlst = yield* askOpt(ctx, 'XLST', 'ld11.xlst', undefined, 'approx');
    if (xlst !== '') term.xlst = xlst;
    const scpw = yield* askOpt(ctx, 'SCPW', 'ld11.scpw', undefined, 'approx');
    if (scpw !== '') term.scpw = scpw;
    const sgrp = yield* askOpt(ctx, 'SGRP', 'ld11.sgrp', (r) => parseIntRange(r, 0, 255), 'approx');
    if (sgrp !== '') term.sgrp = Number(sgrp);

    yield* askOpt(ctx, 'CLS', 'ld11.cls', (r) => parseClsTokens(r, term.cls, 'digital'), 'approx');

    const rco = yield* askOpt(ctx, 'RCO', 'ld11.rco', (r) => parseIntRange(r, 0, 99), 'approx');
    if (rco !== '') term.rco = Number(rco);
    const hunt = yield* askOpt(ctx, 'HUNT', 'ld11.hunt', parseDigitsOrClear, 'approx');
    if (hunt !== '') term.hunt = hunt;
    const lhk = yield* askOpt(ctx, 'LHK', 'ld11.lhk', (r) => parseIntRange(r, 0, 31), 'approx');
    if (lhk !== '') term.lhk = Number(lhk);
    const lpk = yield* askOpt(ctx, 'LPK', 'ld11.lpk', (r) => parseIntRange(r, 0, 31), 'approx');
    if (lpk !== '') term.lpk = Number(lpk);
    const plev = yield* askOpt(ctx, 'PLEV', 'ld11.plev', (r) => parseIntRange(r, 0, 9), 'approx');
    if (plev !== '') term.plev = Number(plev);
    const ast = yield* askOpt(ctx, 'AST', 'ld11.ast', undefined, 'approx');
    if (ast !== '') term.ast = ast;
    const iapg = yield* askOpt(ctx, 'IAPG', 'ld11.iapg', (r) => parseIntRange(r, 0, 99), 'approx');
    if (iapg !== '') term.iapg = Number(iapg);
    const mlwu = yield* askOpt(ctx, 'MLWU_LANG', 'ld11.mlwu_lang', (r) => parseIntRange(r, 0, 9), 'approx');
    if (mlwu !== '') term.mlwuLang = Number(mlwu);
    if (type.startsWith('39')) {
      const mlng = yield* askOpt(ctx, 'MLNG', 'ld11.mlng', undefined, 'approx');
      if (mlng !== '') term.mlng = mlng.toUpperCase();
    }
    const dndr = yield* askOpt(ctx, 'DNDR', 'ld11.dndr', (r) => parseIntRange(r, 0, 9), 'approx');
    if (dndr !== '') term.dndr = Number(dndr);

    yield* runKeyLoop(ctx, draft, tn.canonical, term, false);
  }

  // If count > 1 (NEW x), duplicate to consecutive units incrementing numeric primary DN
  if (count > 1) {
    const firstDnKey = Object.keys(term.keys)
      .map(Number)
      .sort((a, b) => a - b)
      .find((k) => term.keys[k]?.dn && DN_KEY_FEATS.has(term.keys[k].feat));

    for (let i = 1; i < count; i += 1) {
      const copyTn = formatTn({ ...tn, u: tn.u + i });
      const clone = structuredClone(term);
      if (firstDnKey !== undefined && clone.keys[firstDnKey]?.dn) {
        const nextDn = String(Number(clone.keys[firstDnKey].dn) + i).padStart(
          clone.keys[firstDnKey].dn.length,
          '0',
        );
        const prefixChk = checkDnPrefixConflict(draft, nextDn);
        if (!prefixChk.ok) {
          ctx.print(prefixChk.code);
          ctx.setError(prefixChk.code, 'ntp');
          ctx.discard();
          return;
        }
        const arrChk = checkDnArrangement(draft, nextDn, clone.keys[firstDnKey].feat);
        if (!arrChk.ok) {
          ctx.print(arrChk.code);
          ctx.setError(arrChk.code, 'ntp');
          ctx.discard();
          return;
        }
        clone.keys[firstDnKey].dn = nextDn;
        clone.keys[firstDnKey].marp = true;
      }
      draft.terminals[copyTn] = clone;
    }
  }

  ctx.commit();
}

/**
 * Apply one `ITEM <field> <value...>` edit in `CHG` `ECHG YES` mode.
 * @param {any} ctx
 * @param {PbxState} draft
 * @param {string} tnCanonical
 * @param {TerminalEntry} term
 * @param {string} rawItem
 */
function* applyItemEdit(ctx, draft, tnCanonical, term, rawItem) {
  const tokens = rawItem.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return;

  let field = tokens[0].toUpperCase();
  let rest = tokens.slice(1).join(' ');
  const family = getSetFamily(term.type);
  const isIp = family === 'ip';

  // Support X<FIELD> shorthand for clearing optional string fields
  if (field.startsWith('X') && field.length > 1 && field !== 'XLST' && tokens.length === 1) {
    const targetField = field.slice(1);
    if (['FDN', 'HUNT', 'EFD', 'EHT', 'SSU', 'XLST', 'SCPW', 'AST', 'DGRP', 'CSDN'].includes(targetField)) {
      field = targetField;
      rest = 'X';
    }
  }

  switch (field) {
    case 'DES': {
      if (!rest) {
        ctx.print('SCH0617');
        ctx.setError('SCH0617', 'ntp');
        return;
      }
      if (rest.length > 6) {
        ctx.print('SCH0600');
        ctx.setError('SCH0600', 'ntp');
        return;
      }
      term.des = rest;
      return;
    }
    case 'CUST': {
      const res = parseCust(rest, ctx);
      if (!res.ok) {
        ctx.print(res.code);
        ctx.setError(res.code, 'ntp');
        return;
      }
      term.cust = res.value;
      return;
    }
    case 'ZONE': {
      if (!isIp) {
        ctx.print('SCH0345');
        ctx.setError('SCH0345', 'ntp');
        return;
      }
      const res = parseZone(rest, ctx);
      if (!res.ok) {
        ctx.print(res.code);
        ctx.setError(res.code, 'ntp');
        return;
      }
      term.zone = res.value;
      return;
    }
    case 'FDN':
    case 'HUNT':
    case 'EFD':
    case 'EHT': {
      const parsed = parseDigitsOrClear(rest);
      if (!parsed.ok) {
        ctx.print(parsed.code);
        ctx.setError(parsed.code, 'ntp');
        return;
      }
      if (field === 'FDN') term.fdn = parsed.value;
      else if (field === 'HUNT') term.hunt = parsed.value;
      else if (field === 'EFD') term.efd = parsed.value;
      else term.eht = parsed.value;
      return;
    }
    case 'TGAR':
    case 'NCOS':
    case 'RNPG':
    case 'SGRP':
    case 'SCI':
    case 'RCO':
    case 'LHK':
    case 'LPK':
    case 'PLEV':
    case 'IAPG':
    case 'MLWU_LANG':
    case 'DNDR':
    case 'AOM':
    case 'KEM':
    case 'CAC_MFC': {
      const maxMap = {
        TGAR: 31, NCOS: 99, RNPG: 999, SGRP: 255, SCI: 99, RCO: 99,
        LHK: 31, LPK: 31, PLEV: 9, IAPG: 99, MLWU_LANG: 9, DNDR: 9,
        AOM: 4, KEM: 4, CAC_MFC: 99,
      };
      const res = parseIntRange(rest, 0, maxMap[field]);
      if (!res.ok) {
        ctx.print(res.code);
        ctx.setError(res.code, 'ntp');
        return;
      }
      if (field === 'TGAR') term.tgar = res.value;
      else if (field === 'NCOS') term.ncos = res.value;
      else if (field === 'RNPG') term.rnpg = res.value;
      else if (field === 'SGRP') term.sgrp = res.value;
      else if (field === 'SCI') term.sci = res.value;
      else if (field === 'RCO') term.rco = res.value;
      else if (field === 'LHK') term.lhk = res.value;
      else if (field === 'LPK') term.lpk = res.value;
      else if (field === 'PLEV') term.plev = res.value;
      else if (field === 'IAPG') term.iapg = res.value;
      else if (field === 'MLWU_LANG') term.mlwuLang = res.value;
      else if (field === 'DNDR') term.dndr = res.value;
      else if (field === 'AOM') term.aom = res.value;
      else if (field === 'KEM') /** @type {any} */ (term).kem = res.value;
      else term.cacMfc = res.value;
      return;
    }
    case 'LDN':
    case 'AACS':
    case 'ITNA':
    case 'SFLT': {
      const yn = parseYesNo(rest);
      if (!yn.ok) {
        ctx.print(yn.code);
        ctx.setError(yn.code, 'ntp');
        return;
      }
      if (field === 'LDN') term.ldn = yn.value;
      else if (field === 'AACS') term.aacs = yn.value;
      else if (field === 'ITNA') term.itna = yn.value;
      else term.sflt = yn.value;
      return;
    }
    case 'SSU':
      term.ssu = parseClearOrString(rest);
      return;
    case 'XLST':
      term.xlst = parseClearOrString(rest);
      return;
    case 'SCPW':
      term.scpw = parseClearOrString(rest);
      return;
    case 'AST':
      term.ast = parseClearOrString(rest);
      return;
    case 'DGRP':
      term.dgrp = parseClearOrString(rest);
      return;
    case 'CSDN':
      term.csdn = parseClearOrString(rest);
      return;
    case 'MLNG':
      term.mlng = parseClearOrString(rest).toUpperCase();
      return;
    case 'CLS': {
      const clsRes = parseClsTokens(rest, term.cls, family);
      if (!clsRes.ok) {
        ctx.print(clsRes.code);
        ctx.setError(clsRes.code, 'ntp');
      }
      return;
    }
    case 'KEY': {
      const parsed = parseKeyInput(rest, term.type, term.keys, draft);
      if (!parsed.ok) {
        ctx.print(parsed.code);
        ctx.setError(parsed.code, 'ntp');
        return;
      }
      if (parsed.action === 'clear') {
        const oldDef = term.keys[parsed.key];
        const oldDn = oldDef && oldDef.dn && DN_KEY_FEATS.has(oldDef.feat) ? oldDef.dn : null;
        const hadMarp = Boolean(oldDef && oldDef.marp);
        delete term.keys[parsed.key];
        if (oldDn && hadMarp) {
          const res = reconcileMarpOnDn(draft, oldDn, null, null);
          if (res.movedTo) {
            ctx.print(`SCH5524 DN ${oldDn} NEW MARP ${res.movedTo.tn}`);
          }
        }
        return;
      }

      const oldDef = term.keys[parsed.key];
      const oldDn = oldDef && oldDef.dn && DN_KEY_FEATS.has(oldDef.feat) ? oldDef.dn : null;
      const oldMarp = Boolean(oldDef && oldDef.marp);
      const newDef = { ...parsed.keyDef };

      if (newDef.dn && DN_KEY_FEATS.has(newDef.feat)) {
        const takeMarp = yield* resolveMarpPrompt(ctx, draft, newDef.dn, tnCanonical, parsed.key);
        newDef.marp = false;
        term.keys[parsed.key] = newDef;
        if (takeMarp) {
          reconcileMarpOnDn(draft, newDef.dn, tnCanonical, parsed.key);
        }
        if (oldDn && oldDn !== newDef.dn && oldMarp) {
          const res = reconcileMarpOnDn(draft, oldDn, null, null);
          if (res.movedTo) {
            ctx.print(`SCH5524 DN ${oldDn} NEW MARP ${res.movedTo.tn}`);
          }
        }
      } else {
        term.keys[parsed.key] = newDef;
        if (oldDn && oldMarp) {
          const res = reconcileMarpOnDn(draft, oldDn, null, null);
          if (res.movedTo) {
            ctx.print(`SCH5524 DN ${oldDn} NEW MARP ${res.movedTo.tn}`);
          }
        }
      }
      return;
    }
    default: {
      ctx.print('SCH0101');
      ctx.setError('SCH0101', 'ntp');
    }
  }
}

/**
 * Modify an existing digital or IP set (`REQ: CHG`).
 * @param {any} ctx
 */
function* handleChg(ctx) {
  const type = yield ctx.ask(P.TYPE);
  const tn = yield* askExistingSetTn(ctx, P.TN, type);
  const echg = yield ctx.ask(P.ECHG);

  const draft = ctx.draft();
  const term = draft.terminals[tn.canonical];
  const family = getSetFamily(type);
  const isIp = family === 'ip';

  if (echg === 'YES') {
    for (;;) {
      const rawItem = yield ctx.ask(P.ITEM);
      if (!rawItem) break;
      yield* applyItemEdit(ctx, draft, tn.canonical, term, rawItem);
    }
  } else {
    // Full walk (ECHG NO): Enter keeps existing values
    const des = yield ctx.ask(P.DES_OPT);
    if (des !== '') term.des = des;

    const cust = yield* askOpt(ctx, 'CUST', 'ld11.cust', parseCust);
    if (cust !== '') term.cust = Number(cust);

    if (isIp) {
      const zone = yield* askOpt(ctx, 'ZONE', 'ld11.zone', parseZone);
      if (zone !== '') term.zone = Number(zone);
    }

    const fdn = yield* askOpt(ctx, 'FDN', 'ld11.fdn', parseDigitsOrClear);
    if (fdn !== '') term.fdn = fdn;
    const tgar = yield* askOpt(ctx, 'TGAR', 'ld11.tgar', (r) => parseIntRange(r, 0, 31));
    if (tgar !== '') term.tgar = Number(tgar);
    const ldn = yield* askOpt(ctx, 'LDN', 'ld11.ldn', parseYesNoOpt);
    if (ldn !== '') term.ldn = ldn;
    const ncos = yield* askOpt(ctx, 'NCOS', 'ld11.ncos', (r) => parseIntRange(r, 0, 99));
    if (ncos !== '') term.ncos = Number(ncos);
    const rnpg = yield* askOpt(ctx, 'RNPG', 'ld11.rnpg', (r) => parseIntRange(r, 0, 999));
    if (rnpg !== '') term.rnpg = Number(rnpg);
    const ssu = yield* askOpt(ctx, 'SSU', 'ld11.ssu');
    if (ssu !== '') term.ssu = parseClearOrString(ssu);
    const xlst = yield* askOpt(ctx, 'XLST', 'ld11.xlst');
    if (xlst !== '') term.xlst = parseClearOrString(xlst);
    const scpw = yield* askOpt(ctx, 'SCPW', 'ld11.scpw');
    if (scpw !== '') term.scpw = parseClearOrString(scpw);
    const sgrp = yield* askOpt(ctx, 'SGRP', 'ld11.sgrp', (r) => parseIntRange(r, 0, 255));
    if (sgrp !== '') term.sgrp = Number(sgrp);

    yield* askOpt(ctx, 'CLS', 'ld11.cls', (r) => parseClsTokens(r, term.cls, family));

    const rco = yield* askOpt(ctx, 'RCO', 'ld11.rco', (r) => parseIntRange(r, 0, 99));
    if (rco !== '') term.rco = Number(rco);
    const hunt = yield* askOpt(ctx, 'HUNT', 'ld11.hunt', parseDigitsOrClear);
    if (hunt !== '') term.hunt = hunt;
    const lhk = yield* askOpt(ctx, 'LHK', 'ld11.lhk', (r) => parseIntRange(r, 0, 31));
    if (lhk !== '') term.lhk = Number(lhk);
    if (!isIp) {
      const lpk = yield* askOpt(ctx, 'LPK', 'ld11.lpk', (r) => parseIntRange(r, 0, 31));
      if (lpk !== '') term.lpk = Number(lpk);
    }
    const plev = yield* askOpt(ctx, 'PLEV', 'ld11.plev', (r) => parseIntRange(r, 0, 9));
    if (plev !== '') term.plev = Number(plev);
    const ast = yield* askOpt(ctx, 'AST', 'ld11.ast');
    if (ast !== '') term.ast = parseClearOrString(ast);
    const iapg = yield* askOpt(ctx, 'IAPG', 'ld11.iapg', (r) => parseIntRange(r, 0, 99));
    if (iapg !== '') term.iapg = Number(iapg);
    const mlwu = yield* askOpt(ctx, 'MLWU_LANG', 'ld11.mlwu_lang', (r) => parseIntRange(r, 0, 9));
    if (mlwu !== '') term.mlwuLang = Number(mlwu);
    if (isIp || type.startsWith('39')) {
      const mlng = yield* askOpt(ctx, 'MLNG', 'ld11.mlng');
      if (mlng !== '') term.mlng = parseClearOrString(mlng).toUpperCase();
    }
    const dndr = yield* askOpt(ctx, 'DNDR', 'ld11.dndr', (r) => parseIntRange(r, 0, 9));
    if (dndr !== '') term.dndr = Number(dndr);

    yield* runKeyLoop(ctx, draft, tn.canonical, term, isIp);
  }

  term.date = formatTnbDate(ctx.now());
  ctx.commit();
}

/**
 * Remove one or more sets (`REQ: OUT` or `OUT n`).
 * @param {any} ctx
 * @param {number} count
 */
function* handleOut(ctx, count) {
  const type = yield ctx.ask(P.TYPE);
  let tn;
  /** @type {string[]} */
  let targets = [];

  for (;;) {
    tn = yield ctx.ask(P.TN);
    targets = [];
    let err = null;
    for (let i = 0; i < count; i += 1) {
      if (tn.u + i > 31) {
        err = 'SCH0125';
        break;
      }
      const canon = formatTn({ ...tn, u: tn.u + i });
      const term = ctx.state.terminals[canon];
      if (!term) {
        err = 'SCH0128';
        break;
      }
      if (term.type !== type) {
        err = 'SCH0130';
        break;
      }
      targets.push(canon);
    }
    if (err) {
      ctx.print(err);
      ctx.setError(err, 'ntp');
      continue;
    }
    break;
  }

  const draft = ctx.draft();
  /** @type {Set<string>} */
  const marpDnsToReconcile = new Set();

  for (const canon of targets) {
    const term = draft.terminals[canon];
    if (term) {
      for (const kDef of Object.values(term.keys || {})) {
        if (kDef && kDef.dn && kDef.marp && DN_KEY_FEATS.has(kDef.feat)) {
          marpDnsToReconcile.add(kDef.dn);
        }
      }
      delete draft.terminals[canon];
    }
  }

  for (const dn of marpDnsToReconcile) {
    const res = reconcileMarpOnDn(draft, dn, null, null);
    if (res.movedTo) {
      ctx.print(`SCH5524 DN ${dn} NEW MARP ${res.movedTo.tn}`);
    }
  }

  ctx.commit();
}

/**
 * Move a digital set (`REQ: MOV` or `MOV PAIR`). Rejects virtual IP TNs.
 * @param {any} ctx
 * @param {boolean} isPair
 */
function* handleMov(ctx, isPair) {
  const type = yield ctx.ask(P.TYPE);

  let tn;
  for (;;) {
    tn = yield* askExistingSetTn(ctx, P.TN, type);
    const loop = ctx.state.hardware.superloops?.[tn.l];
    if (isIpSetType(type) || (loop && loop.kind === 'VIRTUAL')) {
      ctx.print('SCH1967');
      ctx.setError('SCH1967', 'ntp');
      continue;
    }
    if (isPair && tn.u + 1 > 31) {
      ctx.print('SCH0125');
      ctx.setError('SCH0125', 'ntp');
      continue;
    }
    break;
  }

  let totn;
  for (;;) {
    const cand = yield ctx.ask(P.TOTN);
    const place = validateTnPlacement(ctx.state, cand, type);
    if (!place.ok) {
      ctx.print(place.code);
      ctx.setError(place.code, 'ntp');
      continue;
    }
    if (ctx.state.terminals[cand.canonical] || ctx.state.trunks[cand.canonical]) {
      ctx.print('SCH0127');
      ctx.setError('SCH0127', 'ntp');
      continue;
    }
    if (isPair) {
      if (cand.u + 1 > 31) {
        ctx.print('SCH0125');
        ctx.setError('SCH0125', 'ntp');
        continue;
      }
      const pairDest = formatTn({ ...cand, u: cand.u + 1 });
      if (ctx.state.terminals[pairDest] || ctx.state.trunks[pairDest]) {
        ctx.print('SCH0127');
        ctx.setError('SCH0127', 'ntp');
        continue;
      }
    }
    totn = cand;
    break;
  }

  const draft = ctx.draft();
  const moveOne = (srcCanon, dstCanon) => {
    const term = draft.terminals[srcCanon];
    if (!term) return;
    delete draft.terminals[srcCanon];
    term.date = formatTnbDate(ctx.now());
    draft.terminals[dstCanon] = term;

    const keys = Object.keys(term.keys || {}).map(Number).sort((a, b) => a - b);
    for (const k of keys) {
      const kDef = term.keys[k];
      if (kDef && kDef.marp && kDef.dn && DN_KEY_FEATS.has(kDef.feat)) {
        ctx.print(`SCH5524 DN  ${kDef.dn} NEW MARP   ${dstCanon}`);
      }
    }
  };

  moveOne(tn.canonical, totn.canonical);
  if (isPair) {
    const pairSrc = formatTn({ ...tn, u: tn.u + 1 });
    const pairDst = formatTn({ ...totn, u: totn.u + 1 });
    if (draft.terminals[pairSrc]) {
      moveOne(pairSrc, pairDst);
    }
  }

  ctx.commit();
}

/**
 * Copy a template set 1..32 times (`REQ: CPY n`, reference §6.1).
 * @param {any} ctx
 * @param {number} count
 */
function* handleCpy(ctx, count) {
  const type = yield ctx.ask(P.TYPE);
  const cftn = yield* askExistingSetTn(ctx, P.CFTN, type);
  const template = ctx.state.terminals[cftn.canonical];
  const desEntered = yield ctx.ask(P.DES_OPT);
  const copyDes = desEntered || template.des;

  const sortedKeys = Object.keys(template.keys || {}).map(Number).sort((a, b) => a - b);
  const primaryKeyNum = sortedKeys.find((k) => template.keys[k]?.dn && DN_KEY_FEATS.has(template.keys[k].feat));
  const primaryFeat = primaryKeyNum !== undefined ? template.keys[primaryKeyNum].feat : 'SCR';
  const oldPrimaryDn = primaryKeyNum !== undefined ? template.keys[primaryKeyNum].dn : null;

  ctx.print('*** MAKE PRINTER READY ***');

  const draft = ctx.draft();

  for (let i = 0; i < count; i += 1) {
    let destTn;
    for (;;) {
      const cand = yield ctx.ask(P.TN);
      const place = validateTnPlacement(draft, cand, type);
      if (!place.ok) {
        ctx.print(place.code);
        ctx.setError(place.code, 'ntp');
        continue;
      }
      if (draft.terminals[cand.canonical] || draft.terminals[cand.canonical] !== undefined || draft.trunks[cand.canonical]) {
        ctx.print('SCH0127');
        ctx.setError('SCH0127', 'ntp');
        continue;
      }
      destTn = cand;
      break;
    }

    let newDn = '';
    if (oldPrimaryDn) {
      for (;;) {
        const entered = yield ctx.ask(P.DN);
        if (!entered) {
          ctx.print('SCH0274');
          ctx.setError('SCH0274', 'ntp');
          continue;
        }
        const prefixChk = checkDnPrefixConflict(draft, entered);
        if (!prefixChk.ok) {
          ctx.print(prefixChk.code);
          ctx.setError(prefixChk.code, 'ntp');
          continue;
        }
        const arrChk = checkDnArrangement(draft, entered, primaryFeat);
        if (!arrChk.ok) {
          ctx.print(arrChk.code);
          ctx.setError(arrChk.code, 'ntp');
          continue;
        }
        newDn = entered;
        break;
      }
    }

    const clone = structuredClone(template);
    clone.des = copyDes;
    clone.date = formatTnbDate(ctx.now());

    if (oldPrimaryDn && newDn && primaryKeyNum !== undefined) {
      for (const k of Object.keys(clone.keys).map(Number)) {
        const kDef = clone.keys[k];
        if (kDef && kDef.dn && DN_KEY_FEATS.has(kDef.feat)) {
          if (kDef.dn === oldPrimaryDn) {
            kDef.dn = newDn;
            kDef.marp = false;
          } else {
            kDef.marp = false;
          }
        }
      }
      draft.terminals[destTn.canonical] = clone;
      reconcileMarpOnDn(draft, newDn, destTn.canonical, primaryKeyNum);
    } else {
      draft.terminals[destTn.canonical] = clone;
    }

    ctx.print(`NEW ${type.padEnd(8)}TN ${destTn.canonical}     DN  ${newDn}`);
  }

  ctx.print('SCH5525');
  ctx.print('*** FINISHED ***');
  ctx.commit();
}

/**
 * Change IP set type (`REQ: CHGTYP`, reference §6.1).
 * @param {any} ctx
 */
function* handleChgtyp(ctx) {
  let type;
  for (;;) {
    const t = yield ctx.ask(P.TYPE);
    if (!isIpSetType(t)) {
      ctx.print('SCH0345');
      ctx.setError('SCH0345', 'ntp');
      continue;
    }
    type = t;
    break;
  }

  const tn = yield* askExistingSetTn(ctx, P.TN, type);

  let newType;
  for (;;) {
    const nt = yield ctx.ask(P.NEWTYP);
    if (!isIpSetType(nt)) {
      ctx.print('SCH0345');
      ctx.setError('SCH0345', 'ntp');
      continue;
    }
    newType = nt;
    break;
  }

  const proceed = yield ctx.ask(P.PROCEED);
  if (proceed !== 'YES') {
    ctx.discard();
    return;
  }

  const draft = ctx.draft();
  const term = draft.terminals[tn.canonical];
  if (term) {
    term.type = newType;
    term.date = formatTnbDate(ctx.now());
  }
  ctx.commit();
}

/**
 * Execute one LD 11 transaction starting from a resolved `REQ` string (e.g. `'NEW'`, `'MOV'`, `'CPY 2'`).
 * Exported for linked-overlay dispatch from LD 20 / LD 10.
 *
 * @param {any} ctx
 * @param {string} initialReq
 * @param {{ printHeader?: boolean }} [opts]
 */
export function* runLd11FromReq(ctx, initialReq, opts = {}) {
  const printHeader = opts.printHeader ?? true;
  const upper = initialReq.trim().toUpperCase();

  if (upper === 'MOV PAIR') {
    yield* handleMov(ctx, true);
    if (printHeader) ctx.memHeader();
    return;
  }

  const parts = upper.split(/\s+/);
  const verb = parts[0];
  const count = parts[1] ? Number(parts[1]) : 1;

  if (verb === 'NEW') {
    yield* handleNew(ctx, count);
    if (printHeader) ctx.memHeader();
  } else if (verb === 'CHG') {
    yield* handleChg(ctx);
    if (printHeader) ctx.memHeader();
  } else if (verb === 'OUT') {
    yield* handleOut(ctx, count);
    if (printHeader) ctx.memHeader();
  } else if (verb === 'MOV') {
    yield* handleMov(ctx, false);
    if (printHeader) ctx.memHeader();
  } else if (verb === 'CPY') {
    yield* handleCpy(ctx, count);
    if (printHeader) ctx.memHeader();
  } else if (verb === 'CHGTYP') {
    yield* handleChgtyp(ctx);
    if (printHeader) ctx.memHeader();
  }
}

/** @type {OverlayDefinition} */
export const ld11 = {
  id: 11,
  name: 'Digital and IP Station Administration',
  banner: 'SL1000',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'ntp',
  prompts: P,
  *run(ctx) {
    ctx.banner('SL1000');
    ctx.memHeader();
    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;
      yield* runLd11FromReq(ctx, req);
    }
  },
};
