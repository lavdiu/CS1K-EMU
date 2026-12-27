// @ts-check
import {
  checkDnArrangement,
  checkDnPrefixConflict,
  createDefaultCls,
  formatTn,
  formatTnbDate,
  parseClearOrString,
  parseClsTokens,
  parseIntRange,
  parseTnWithCtx,
  parseYesNo,
  reconcileMarpOnDn,
  resolveMarpPrompt,
  runInlineCpnd,
  validateLd10Type,
  validateTnPlacement,
} from './station-helpers.js';

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').TerminalEntry} TerminalEntry
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

const VALID_CDEN = new Set(['SD', 'DD', '4D', '8D']);
const VALID_FTR_FEATS = new Set([
  'CFW', 'FDN', 'ADL', 'SCU', 'SCC', 'MWK', 'HNT', 'CWT', 'DPU', 'GPU', 'AUT', 'LNR', 'SPD', 'HOT',
]);

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: true,
    isReq: true,
    allowCount: true,
    choices: ['NEW', 'CHG', 'OUT', 'MOV', 'CPY', 'END'],
    fidelity: 'ntp',
    explain: 'ld10.req',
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
        if (!Number.isInteger(count) || count < 1 || count > 16) {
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
    explain: 'ld10.type',
    parse: validateLd10Type,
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
    explain: 'ld10.totn',
    parse: parseTnWithCtx,
  },
  CFTN: {
    name: 'CFTN',
    fidelity: 'capture',
    explain: 'ld10.cftn',
    parse: parseTnWithCtx,
  },
  CDEN: {
    name: 'CDEN',
    optional: true,
    defaultValue: '4D',
    fidelity: 'ntp',
    explain: 'ld10.cden',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!VALID_CDEN.has(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  DES_NEW: {
    name: 'DES',
    optional: true,
    fidelity: 'ntp',
    explain: 'ld10.des',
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
    explain: 'ld10.des',
    parse(raw) {
      const t = raw.trim();
      if (t.length > 6) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: t };
    },
  },
  DN: {
    name: 'DN',
    fidelity: 'ntp',
    explain: 'common.dn',
    parse(raw) {
      const t = raw.trim();
      if (!/^\d+$/.test(t)) return { ok: false, code: 'SCH0600' };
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
  FTR: {
    name: 'FTR',
    optional: true,
    fidelity: 'ntp',
    explain: 'ld10.ftr',
  },
};

/**
 * Ask a single optional field on `ctx`.
 * @param {any} ctx
 * @param {string} name
 * @param {string} explain
 * @param {(raw: string, ctx: any) => { ok: true, value: any } | { ok: false, code: string }} [parse]
 */
function* askOpt(ctx, name, explain, parse) {
  return yield ctx.ask({
    name,
    optional: true,
    fidelity: 'ntp',
    explain,
    parse,
  });
}

/**
 * @param {string} raw
 * @param {any} ctx
 * @returns {{ ok: true, value: number } | { ok: false, code: string }}
 */
function parseCust(raw, ctx) {
  const res = parseIntRange(raw, 0, 99);
  if (res.ok === false) return res;
  if (!ctx.state.customers[res.value]) return { ok: false, code: 'SCH0152' };
  return res;
}

/**
 * @param {string} raw
 * @returns {{ ok: true, value: string } | { ok: false, code: string }}
 */
function parseDigitsOrClear(raw) {
  const val = parseClearOrString(raw);
  if (val === '') return { ok: true, value: '' };
  if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
  return { ok: true, value: val };
}

function hasClsValue(term, code) {
  return Object.values(term.cls || {}).includes(code);
}

/**
 * Apply a single `FTR` command (e.g. `CFW 4`, `FDN 4200`, `XCFW`) onto an analog 500 terminal.
 * @param {TerminalEntry} term
 * @param {string} raw
 * @returns {{ ok: true } | { ok: false, code: string }}
 */
function applyFtr(term, raw) {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { ok: true };

  const head = parts[0].toUpperCase();
  const rest = parts.slice(1).join(' ');

  if (!term.ftr) term.ftr = [];

  // X<feat> removes a feature (reference §6.4: e.g. FTR XCFW)
  if (head.startsWith('X') && head.length > 1) {
    const targetFeat = head.slice(1);
    if (!VALID_FTR_FEATS.has(targetFeat)) {
      return { ok: false, code: 'SCH0362' };
    }
    term.ftr = term.ftr.filter((f) => f.feat !== targetFeat);
    if (targetFeat === 'FDN') {
      term.fdn = '';
    }
    return { ok: true };
  }

  if (!VALID_FTR_FEATS.has(head)) {
    return { ok: false, code: 'SCH0362' };
  }

  if (head === 'FDN') {
    if (!hasClsValue(term, 'MWA') && !hasClsValue(term, 'FNA')) {
      return { ok: false, code: 'SCH0345' };
    }
    if (!rest || !/^\d+$/.test(rest)) {
      return { ok: false, code: rest ? 'SCH0600' : 'SCH0100' };
    }
    term.fdn = rest;
  }

  const idx = term.ftr.findIndex((f) => f.feat === head);
  const entry = { feat: head, arg: rest };
  if (idx >= 0) {
    term.ftr[idx] = entry;
  } else {
    term.ftr.push(entry);
  }
  return { ok: true };
}

function* askExistingAnalogTn(ctx, spec) {
  for (;;) {
    const tn = yield ctx.ask(spec);
    const term = ctx.state.terminals[tn.canonical];
    if (!term) {
      ctx.print('SCH0128');
      ctx.setError('SCH0128', 'ntp');
      continue;
    }
    if (term.type !== '500') {
      ctx.print('SCH0130');
      ctx.setError('SCH0130', 'ntp');
      continue;
    }
    return tn;
  }
}

function* runFtrLoop(ctx, term) {
  for (;;) {
    const rawFtr = yield ctx.ask(P.FTR);
    if (!rawFtr) break;
    const res = applyFtr(term, rawFtr);
    if (!res.ok) {
      ctx.print(res.code);
      ctx.setError(res.code, 'ntp');
    }
  }
}

/**
 * Ask and validate a DN for an analog 500 set (checks SCH0183, SCH0185, SCH0187).
 * @param {any} ctx
 * @param {PbxState} draft
 * @param {boolean} optional
 */
function* askAnalogDn(ctx, draft, optional) {
  for (;;) {
    const raw = yield ctx.ask({
      name: 'DN',
      optional,
      fidelity: 'ntp',
      explain: 'common.dn',
      parse(val) {
        const t = val.trim();
        if (!/^\d+$/.test(t)) return { ok: false, code: 'SCH0600' };
        return { ok: true, value: t };
      },
    });
    if (raw === '' && optional) return '';

    const prefixChk = checkDnPrefixConflict(draft, raw);
    if (!prefixChk.ok) {
      ctx.print(prefixChk.code);
      ctx.setError(prefixChk.code, 'ntp');
      continue;
    }
    const arrChk = checkDnArrangement(draft, raw, 'DN');
    if (!arrChk.ok) {
      ctx.print(arrChk.code);
      ctx.setError(arrChk.code, 'ntp');
      continue;
    }
    return raw;
  }
}

/**
 * Create one or more analog 500 sets (`REQ: NEW` or `NEW x`, reference §6.4).
 * @param {any} ctx
 * @param {number} count
 */
function* handleNew(ctx, count) {
  yield ctx.ask(P.TYPE); // must be 500

  let tn;
  for (;;) {
    const cand = yield ctx.ask(P.TN);
    const place = validateTnPlacement(ctx.state, cand, '500');
    if (!place.ok) {
      ctx.print(place.code);
      ctx.setError(place.code, 'ntp');
      continue;
    }
    let err = null;
    for (let i = 0; i < count; i += 1) {
      if (cand.u + i > 15) {
        err = 'SCH0125';
        break;
      }
      const nextCanon = formatTn({ ...cand, u: cand.u + i });
      if (ctx.state.terminals[nextCanon] || ctx.state.trunks[nextCanon]) {
        err = 'SCH0127';
        break;
      }
    }
    if (err) {
      ctx.print(err);
      ctx.setError(err, 'ntp');
      continue;
    }
    tn = cand;
    break;
  }

  const cden = yield ctx.ask(P.CDEN);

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

  const custStr = yield* askOpt(ctx, 'CUST', 'ld10.cust', parseCust);
  const cust = custStr === '' ? 0 : Number(custStr);

  yield* askOpt(ctx, 'DIG', 'ld10.dig');

  const draft = ctx.draft();
  const dn = yield* askAnalogDn(ctx, draft, false);

  /** @type {TerminalEntry} */
  const term = {
    kind: 'set',
    type: '500',
    des,
    cust,
    cden,
    fdn: '',
    tgar: 1,
    ldn: 'NO',
    ncos: 0,
    sgrp: 0,
    rnpg: 0,
    sci: 0,
    ssu: '',
    lnrs: 16,
    xlst: '',
    scpw: '',
    sflt: 'NO',
    cls: createDefaultCls('analog'),
    rco: 0,
    hunt: '',
    lhk: 0,
    plev: 2,
    ast: '',
    iapg: 0,
    aacs: 'NO',
    itna: 'NO',
    dgrp: '',
    mlwuLang: 0,
    dndr: 0,
    dn,
    ftr: [],
    keys: {},
    status: 'IDLE',
    date: formatTnbDate(ctx.now()),
  };
  /** @type {any} */ (term).marp = false;

  // Put terminal in draft, resolve MARP, then inline CPND (reference §6.4: DN [- MARP] [- CPND])
  draft.terminals[tn.canonical] = term;
  const takeMarp = yield* resolveMarpPrompt(ctx, draft, dn, tn.canonical, 0);
  if (takeMarp) {
    reconcileMarpOnDn(draft, dn, tn.canonical, 0);
  }
  yield* runInlineCpnd(ctx, draft, cust, dn);

  const ast = yield* askOpt(ctx, 'AST', 'ld10.ast');
  if (ast !== '') term.ast = ast;
  const iapg = yield* askOpt(ctx, 'IAPG', 'ld10.iapg', (r) => parseIntRange(r, 0, 99));
  if (iapg !== '') term.iapg = Number(iapg);
  const hunt = yield* askOpt(ctx, 'HUNT', 'ld10.hunt', parseDigitsOrClear);
  if (hunt !== '') term.hunt = hunt;
  const tgar = yield* askOpt(ctx, 'TGAR', 'ld10.tgar', (r) => parseIntRange(r, 0, 31));
  if (tgar !== '') term.tgar = Number(tgar);
  const ldn = yield* askOpt(ctx, 'LDN', 'ld10.ldn', parseYesNo);
  if (ldn !== '') term.ldn = ldn;
  const ncos = yield* askOpt(ctx, 'NCOS', 'ld10.ncos', (r) => parseIntRange(r, 0, 99));
  if (ncos !== '') term.ncos = Number(ncos);
  const rnpg = yield* askOpt(ctx, 'RNPG', 'ld10.rnpg', (r) => parseIntRange(r, 0, 999));
  if (rnpg !== '') term.rnpg = Number(rnpg);
  const xlst = yield* askOpt(ctx, 'XLST', 'ld10.xlst');
  if (xlst !== '') term.xlst = xlst;
  const scpw = yield* askOpt(ctx, 'SCPW', 'ld10.scpw');
  if (scpw !== '') term.scpw = scpw;
  const sgrp = yield* askOpt(ctx, 'SGRP', 'ld10.sgrp', (r) => parseIntRange(r, 0, 255));
  if (sgrp !== '') term.sgrp = Number(sgrp);
  const sflt = yield* askOpt(ctx, 'SFLT', 'ld10.sflt', parseYesNo);
  if (sflt !== '') term.sflt = sflt;

  yield* askOpt(ctx, 'CLS', 'ld10.cls', (r) => parseClsTokens(r, term.cls, 'analog'));

  const rco = yield* askOpt(ctx, 'RCO', 'ld10.rco', (r) => parseIntRange(r, 0, 99));
  if (rco !== '') term.rco = Number(rco);
  const lnrs = yield* askOpt(ctx, 'LNRS', 'ld10.lnrs', (r) => parseIntRange(r, 0, 31));
  if (lnrs !== '') term.lnrs = Number(lnrs);
  const sci = yield* askOpt(ctx, 'SCI', 'ld10.sci', (r) => parseIntRange(r, 0, 99));
  if (sci !== '') term.sci = Number(sci);
  const plev = yield* askOpt(ctx, 'PLEV', 'ld10.plev', (r) => parseIntRange(r, 0, 9));
  if (plev !== '') term.plev = Number(plev);

  yield* runFtrLoop(ctx, term);

  // Create remaining units if count > 1 (NEW x)
  for (let i = 1; i < count; i += 1) {
    const nextCanon = formatTn({ ...tn, u: tn.u + i });
    const nextDn = String(Number(dn) + i).padStart(dn.length, '0');
    const prefixChk = checkDnPrefixConflict(draft, nextDn);
    if (!prefixChk.ok) {
      ctx.print(prefixChk.code);
      ctx.setError(prefixChk.code, 'ntp');
      ctx.discard();
      return;
    }
    const arrChk = checkDnArrangement(draft, nextDn, 'DN');
    if (!arrChk.ok) {
      ctx.print(arrChk.code);
      ctx.setError(arrChk.code, 'ntp');
      ctx.discard();
      return;
    }
    const clone = structuredClone(term);
    clone.dn = nextDn;
    /** @type {any} */ (clone).marp = true;
    draft.terminals[nextCanon] = clone;
  }

  ctx.commit();
}

/**
 * Update an analog 500 terminal's DN and reconcile MARP on both old and new DNs.
 * @param {any} ctx
 * @param {PbxState} draft
 * @param {string} tnCanon
 * @param {TerminalEntry} term
 * @param {string} newDn
 */
function* changeAnalogDn(ctx, draft, tnCanon, term, newDn) {
  const oldDn = term.dn;
  const hadMarp = Boolean(/** @type {any} */ (term).marp);

  term.dn = newDn;
  /** @type {any} */ (term).marp = false;
  const takeMarp = yield* resolveMarpPrompt(ctx, draft, newDn, tnCanon, 0);
  if (takeMarp) {
    reconcileMarpOnDn(draft, newDn, tnCanon, 0);
  }

  if (oldDn && oldDn !== newDn && hadMarp) {
    const res = reconcileMarpOnDn(draft, oldDn, null, null);
    if (res.movedTo) {
      ctx.print(`SCH5524 DN ${oldDn} NEW MARP ${res.movedTo.tn}`);
    }
  }
}

/**
 * Apply one `ITEM` edit in LD 10 `CHG` `ECHG YES`.
 * @param {any} ctx
 * @param {PbxState} draft
 * @param {string} tnCanon
 * @param {TerminalEntry} term
 * @param {string} rawItem
 */
function* applyAnalogItem(ctx, draft, tnCanon, term, rawItem) {
  const tokens = rawItem.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return;

  let field = tokens[0].toUpperCase();
  let rest = tokens.slice(1).join(' ');

  if (field.startsWith('X') && field.length > 1 && field !== 'XLST' && tokens.length === 1) {
    const targetField = field.slice(1);
    if (['HUNT', 'XLST', 'SCPW', 'AST', 'SSU'].includes(targetField)) {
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
    case 'CDEN': {
      const u = rest.trim().toUpperCase();
      if (!VALID_CDEN.has(u)) {
        ctx.print('SCH0101');
        ctx.setError('SCH0101', 'ntp');
        return;
      }
      term.cden = u;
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
    case 'DN': {
      if (!/^\d+$/.test(rest)) {
        ctx.print(rest ? 'SCH0600' : 'SCH0100');
        ctx.setError(rest ? 'SCH0600' : 'SCH0100', 'ntp');
        return;
      }
      const prefixChk = checkDnPrefixConflict(draft, rest);
      if (!prefixChk.ok) {
        ctx.print(prefixChk.code);
        ctx.setError(prefixChk.code, 'ntp');
        return;
      }
      const arrChk = checkDnArrangement(draft, rest, 'DN');
      if (!arrChk.ok) {
        ctx.print(arrChk.code);
        ctx.setError(arrChk.code, 'ntp');
        return;
      }
      yield* changeAnalogDn(ctx, draft, tnCanon, term, rest);
      return;
    }
    case 'HUNT': {
      const parsed = parseDigitsOrClear(rest);
      if (!parsed.ok) {
        ctx.print(parsed.code);
        ctx.setError(parsed.code, 'ntp');
        return;
      }
      term.hunt = parsed.value;
      return;
    }
    case 'TGAR':
    case 'NCOS':
    case 'RNPG':
    case 'SGRP':
    case 'IAPG':
    case 'RCO':
    case 'LNRS':
    case 'SCI':
    case 'PLEV': {
      const maxMap = {
        TGAR: 31, NCOS: 99, RNPG: 999, SGRP: 255, IAPG: 99, RCO: 99, LNRS: 31, SCI: 99, PLEV: 9,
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
      else if (field === 'IAPG') term.iapg = res.value;
      else if (field === 'RCO') term.rco = res.value;
      else if (field === 'LNRS') term.lnrs = res.value;
      else if (field === 'SCI') term.sci = res.value;
      else term.plev = res.value;
      return;
    }
    case 'LDN':
    case 'SFLT': {
      const yn = parseYesNo(rest);
      if (!yn.ok) {
        ctx.print(yn.code);
        ctx.setError(yn.code, 'ntp');
        return;
      }
      if (field === 'LDN') term.ldn = yn.value;
      else term.sflt = yn.value;
      return;
    }
    case 'AST':
      term.ast = parseClearOrString(rest);
      return;
    case 'XLST':
      term.xlst = parseClearOrString(rest);
      return;
    case 'SCPW':
      term.scpw = parseClearOrString(rest);
      return;
    case 'CLS': {
      const clsRes = parseClsTokens(rest, term.cls, 'analog');
      if (!clsRes.ok) {
        ctx.print(clsRes.code);
        ctx.setError(clsRes.code, 'ntp');
      }
      return;
    }
    case 'FTR': {
      const ftrRes = applyFtr(term, rest);
      if (!ftrRes.ok) {
        ctx.print(ftrRes.code);
        ctx.setError(ftrRes.code, 'ntp');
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
 * Modify an existing analog 500 set (`REQ: CHG`).
 * @param {any} ctx
 */
function* handleChg(ctx) {
  yield ctx.ask(P.TYPE);
  const tn = yield* askExistingAnalogTn(ctx, P.TN);
  const echg = yield ctx.ask(P.ECHG);

  const draft = ctx.draft();
  const term = draft.terminals[tn.canonical];

  if (echg === 'YES') {
    for (;;) {
      const rawItem = yield ctx.ask(P.ITEM);
      if (!rawItem) break;
      yield* applyAnalogItem(ctx, draft, tn.canonical, term, rawItem);
    }
  } else {
    const cden = yield* askOpt(ctx, 'CDEN', 'ld10.cden', P.CDEN.parse);
    if (cden !== '') term.cden = cden;
    const des = yield ctx.ask(P.DES_OPT);
    if (des !== '') term.des = des;
    const cust = yield* askOpt(ctx, 'CUST', 'ld10.cust', parseCust);
    if (cust !== '') term.cust = Number(cust);
    yield* askOpt(ctx, 'DIG', 'ld10.dig');

    const newDn = yield* askAnalogDn(ctx, draft, true);
    if (newDn !== '') {
      yield* changeAnalogDn(ctx, draft, tn.canonical, term, newDn);
      yield* runInlineCpnd(ctx, draft, term.cust, newDn);
    }

    const ast = yield* askOpt(ctx, 'AST', 'ld10.ast');
    if (ast !== '') term.ast = parseClearOrString(ast);
    const iapg = yield* askOpt(ctx, 'IAPG', 'ld10.iapg', (r) => parseIntRange(r, 0, 99));
    if (iapg !== '') term.iapg = Number(iapg);
    const hunt = yield* askOpt(ctx, 'HUNT', 'ld10.hunt', parseDigitsOrClear);
    if (hunt !== '') term.hunt = hunt;
    const tgar = yield* askOpt(ctx, 'TGAR', 'ld10.tgar', (r) => parseIntRange(r, 0, 31));
    if (tgar !== '') term.tgar = Number(tgar);
    const ldn = yield* askOpt(ctx, 'LDN', 'ld10.ldn', parseYesNo);
    if (ldn !== '') term.ldn = ldn;
    const ncos = yield* askOpt(ctx, 'NCOS', 'ld10.ncos', (r) => parseIntRange(r, 0, 99));
    if (ncos !== '') term.ncos = Number(ncos);
    const rnpg = yield* askOpt(ctx, 'RNPG', 'ld10.rnpg', (r) => parseIntRange(r, 0, 999));
    if (rnpg !== '') term.rnpg = Number(rnpg);
    const xlst = yield* askOpt(ctx, 'XLST', 'ld10.xlst');
    if (xlst !== '') term.xlst = parseClearOrString(xlst);
    const scpw = yield* askOpt(ctx, 'SCPW', 'ld10.scpw');
    if (scpw !== '') term.scpw = parseClearOrString(scpw);
    const sgrp = yield* askOpt(ctx, 'SGRP', 'ld10.sgrp', (r) => parseIntRange(r, 0, 255));
    if (sgrp !== '') term.sgrp = Number(sgrp);
    const sflt = yield* askOpt(ctx, 'SFLT', 'ld10.sflt', parseYesNo);
    if (sflt !== '') term.sflt = sflt;

    yield* askOpt(ctx, 'CLS', 'ld10.cls', (r) => parseClsTokens(r, term.cls, 'analog'));

    const rco = yield* askOpt(ctx, 'RCO', 'ld10.rco', (r) => parseIntRange(r, 0, 99));
    if (rco !== '') term.rco = Number(rco);
    const lnrs = yield* askOpt(ctx, 'LNRS', 'ld10.lnrs', (r) => parseIntRange(r, 0, 31));
    if (lnrs !== '') term.lnrs = Number(lnrs);
    const sci = yield* askOpt(ctx, 'SCI', 'ld10.sci', (r) => parseIntRange(r, 0, 99));
    if (sci !== '') term.sci = Number(sci);
    const plev = yield* askOpt(ctx, 'PLEV', 'ld10.plev', (r) => parseIntRange(r, 0, 9));
    if (plev !== '') term.plev = Number(plev);

    yield* runFtrLoop(ctx, term);
  }

  term.date = formatTnbDate(ctx.now());
  ctx.commit();
}

/**
 * Remove one or more analog 500 sets (`REQ: OUT` or `OUT x`).
 * @param {any} ctx
 * @param {number} count
 */
function* handleOut(ctx, count) {
  yield ctx.ask(P.TYPE);

  /** @type {string[]} */
  let targets = [];
  for (;;) {
    const tn = yield ctx.ask(P.TN);
    targets = [];
    let err = null;
    for (let i = 0; i < count; i += 1) {
      if (tn.u + i > 15) {
        err = 'SCH0125';
        break;
      }
      const canon = formatTn({ ...tn, u: tn.u + i });
      const term = ctx.state.terminals[canon];
      if (!term) {
        err = 'SCH0128';
        break;
      }
      if (term.type !== '500') {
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
  const marpDns = new Set();

  for (const canon of targets) {
    const term = draft.terminals[canon];
    if (term) {
      if (term.dn && /** @type {any} */ (term).marp) {
        marpDns.add(term.dn);
      }
      delete draft.terminals[canon];
    }
  }

  for (const dn of marpDns) {
    const res = reconcileMarpOnDn(draft, dn, null, null);
    if (res.movedTo) {
      ctx.print(`SCH5524 DN ${dn} NEW MARP ${res.movedTo.tn}`);
    }
  }

  ctx.commit();
}

/**
 * Move an analog 500 set (`REQ: MOV`).
 * @param {any} ctx
 */
function* handleMov(ctx) {
  yield ctx.ask(P.TYPE);
  const tn = yield* askExistingAnalogTn(ctx, P.TN);

  let totn;
  for (;;) {
    const cand = yield ctx.ask(P.TOTN);
    const place = validateTnPlacement(ctx.state, cand, '500');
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
    totn = cand;
    break;
  }

  const draft = ctx.draft();
  const term = draft.terminals[tn.canonical];
  delete draft.terminals[tn.canonical];
  term.date = formatTnbDate(ctx.now());
  draft.terminals[totn.canonical] = term;

  if (term.dn && /** @type {any} */ (term).marp) {
    ctx.print(`SCH5524 DN  ${term.dn} NEW MARP   ${totn.canonical}`);
  }

  ctx.commit();
}

/**
 * Copy an analog 500 set `n` times (`REQ: CPY n`).
 * @param {any} ctx
 * @param {number} count
 */
function* handleCpy(ctx, count) {
  yield ctx.ask(P.TYPE);
  const cftn = yield* askExistingAnalogTn(ctx, P.CFTN);
  const template = ctx.state.terminals[cftn.canonical];
  const desEntered = yield ctx.ask(P.DES_OPT);
  const copyDes = desEntered || template.des;

  ctx.print('*** MAKE PRINTER READY ***');

  const draft = ctx.draft();
  for (let i = 0; i < count; i += 1) {
    let destTn;
    for (;;) {
      const cand = yield ctx.ask(P.TN);
      const place = validateTnPlacement(draft, cand, '500');
      if (!place.ok) {
        ctx.print(place.code);
        ctx.setError(place.code, 'ntp');
        continue;
      }
      if (draft.terminals[cand.canonical] || draft.trunks[cand.canonical]) {
        ctx.print('SCH0127');
        ctx.setError('SCH0127', 'ntp');
        continue;
      }
      destTn = cand;
      break;
    }

    const newDn = yield* askAnalogDn(ctx, draft, false);
    const clone = structuredClone(template);
    clone.des = copyDes;
    clone.dn = newDn;
    /** @type {any} */ (clone).marp = false;
    clone.date = formatTnbDate(ctx.now());
    draft.terminals[destTn.canonical] = clone;
    reconcileMarpOnDn(draft, newDn, destTn.canonical, 0);

    ctx.print(`NEW 500     TN ${destTn.canonical}     DN  ${newDn}`);
  }

  ctx.print('SCH5525');
  ctx.print('*** FINISHED ***');
  ctx.commit();
}

/**
 * Execute one LD 10 transaction starting from a resolved `REQ` string.
 * Exported for linked-overlay dispatch.
 *
 * @param {any} ctx
 * @param {string} initialReq
 * @param {{ printHeader?: boolean }} [opts]
 */
export function* runLd10FromReq(ctx, initialReq, opts = {}) {
  const printHeader = opts.printHeader ?? true;
  const upper = initialReq.trim().toUpperCase();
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
    yield* handleMov(ctx);
    if (printHeader) ctx.memHeader();
  } else if (verb === 'CPY') {
    yield* handleCpy(ctx, count);
    if (printHeader) ctx.memHeader();
  }
}

/** @type {OverlayDefinition} */
export const ld10 = {
  id: 10,
  name: 'Analog Station Administration',
  banner: 'PBX000',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'ntp',
  prompts: P,
  *run(ctx) {
    ctx.banner('PBX000');
    ctx.memHeader();
    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;
      yield* runLd10FromReq(ctx, req);
    }
  },
};
