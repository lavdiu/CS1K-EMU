// @ts-check
import { parseTn, formatTn } from '../tn.js';
import { getDnIndex, getKeyRange, getVirtualLoops, isIpSetType } from '../../store/rules.js';
import { defaultAnalogCls, defaultDigitalCls, defaultIpCls } from '../../store/seed.js';

/**
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').TerminalEntry} TerminalEntry
 * @typedef {import('../../store/schema.js').KeyEntry} KeyEntry
 * @typedef {'digital' | 'ip' | 'analog'} SetFamily
 */

/**
 * Valid LD 11 TYPE input mnemonics (reference §6.1).
 * Note: `1140E`, `1120E`, `I2004`, and `500` are NOT valid LD 11 input.
 */
export const VALID_LD11_TYPES = [
  '1110', '1120', '1140', '1150', '1165',
  '1210', '1220', '1230',
  '2001P2', '2002P1', '2002P2', '2004P1', '2004P2',
  '2007', '2033', '2050PC', '2050MC',
  '2006', '2008', '2016', '2216', '2616',
  '3901', '3902', '3903', '3904', '3905',
];

const VALID_LD11_TYPE_SET = new Set(VALID_LD11_TYPES);

/**
 * Soft-key fixed positions on 3903/3904/3905 and IP sets (reference §6.3).
 * @type {Record<number, string[]>}
 */
const FIXED_SOFT_KEYS = {
  16: ['MWK'],
  17: ['TRN'],
  18: ['AO6'],
  19: ['CFW'],
  20: ['RGA'],
  21: ['PRK'],
  22: ['RNP'],
  23: ['SCU', 'SCC'],
  24: ['PRS'],
  25: ['CHG'],
  26: ['CPN'],
  27: ['CLT'],
  28: ['RLT'],
};

const SINGLE_TOKEN_KEY_FEATURES = new Set([
  'TRN', 'AO3', 'AO6', 'RGA', 'PRK', 'PRS', 'CHG', 'CPN', 'RNP',
  'CWT', 'MSB', 'NRD', 'DPU', 'GPU', 'CLT', 'RLT', 'TRC', 'AUT',
]);

const DN_KEY_FEATURES = new Set(['SCR', 'SCN', 'MCR', 'MCN', 'ACD']);
const SC_ARRANGEMENTS = new Set(['SCR', 'SCN', 'DN']);
const MC_ARRANGEMENTS = new Set(['MCR', 'MCN']);

/**
 * CLS opposite groups matching the fixed slot layouts in seed.js (reference §6.5, §6.6).
 * Each group lists mutually exclusive tokens for one slot.
 * @type {Array<{ tokens: string[], families?: SetFamily[] }>}
 */
const CLS_GROUPS = [
  { tokens: ['UNR', 'CTD', 'CUN', 'TLD', 'SRE', 'FRE', 'FR1', 'FR2'] },
  { tokens: ['FBA', 'FBD'] },
  { tokens: ['WTA', 'WTD'] },
  { tokens: ['LPR', 'HPR'] },
  { tokens: ['PUA', 'PUD'], families: ['digital', 'analog'] },
  { tokens: ['MTA', 'MTD'], families: ['digital', 'ip'] },
  { tokens: ['FNA', 'FND'] },
  { tokens: ['HTA', 'HTD'] },
  { tokens: ['ADD', 'DDS', 'NDD', 'TDD'], families: ['digital', 'ip'] },
  { tokens: ['HFA', 'HFD'], families: ['digital', 'ip'] },
  { tokens: ['GRLA', 'GRLD'], families: ['digital'] },
  { tokens: ['CRPA', 'CRPD'], families: ['digital', 'ip'] },
  { tokens: ['STSA', 'STSD'], families: ['digital'] },
  { tokens: ['MWA', 'MWD'] },
  { tokens: ['LMPN', 'LMPD', 'LMPY'], families: ['digital', 'ip'] },
  { tokens: ['RMMA', 'RMMD'], families: ['digital', 'ip'] },
  { tokens: ['SMWA', 'SMWD'], families: ['digital', 'ip'] },
  { tokens: ['AAA', 'AAD'], families: ['digital', 'ip'] },
  { tokens: ['IMA', 'IMD'], families: ['digital', 'ip'] },
  { tokens: ['XHA', 'XHD'], families: ['digital', 'ip'] },
  { tokens: ['IRA', 'IRD'], families: ['digital', 'ip'] },
  { tokens: ['NIA', 'NID'], families: ['digital', 'ip'] },
  { tokens: ['OLA', 'OLD'], families: ['digital', 'ip'] },
  { tokens: ['VCE', 'DTA'], families: ['digital', 'ip'] },
  { tokens: ['DRG1', 'DRG2', 'DRG3', 'DRG4'], families: ['digital', 'ip'] },
  { tokens: ['POA', 'POD'], families: ['digital', 'ip'] },
  { tokens: ['DSX', 'DSD'], families: ['digital', 'ip'] },
  { tokens: ['VMA', 'VMD'], families: ['digital', 'ip'] },
  { tokens: ['CMSA', 'CMSD'], families: ['digital', 'ip'] },
  { tokens: ['SLKA', 'SLKD'], families: ['digital', 'ip'] },
  { tokens: ['CCSA', 'CCSD'], families: ['digital', 'ip'] },
  { tokens: ['SWA', 'SWD'], families: ['digital', 'ip'] },
  { tokens: ['LNA', 'LND'], families: ['digital', 'ip'] },
  { tokens: ['CNDA', 'CNDD'], families: ['digital', 'ip'] },
  { tokens: ['CFTA', 'CFTD'], families: ['digital', 'ip'] },
  { tokens: ['SFA', 'SFD'], families: ['digital', 'ip'] },
  { tokens: ['MRA', 'MRD'], families: ['digital', 'ip'] },
  { tokens: ['DDV', 'DDD'], families: ['digital', 'ip'] },
  { tokens: ['CNIA', 'CNID'], families: ['digital', 'ip'] },
  { tokens: ['CDCA', 'CDCD'], families: ['digital', 'ip'] },
  { tokens: ['MSIA', 'MSID'], families: ['digital', 'ip'] },
  { tokens: ['DAPA', 'DAPD'], families: ['digital', 'ip'] },
  { tokens: ['BFEA', 'BFED'], families: ['digital', 'ip'] },
  { tokens: ['RCBA', 'RCBD'], families: ['digital', 'ip'] },
  { tokens: ['ICDA', 'ICDD'], families: ['digital', 'ip'] },
  { tokens: ['CDMA', 'CDMD'], families: ['digital', 'ip'] },
  { tokens: ['LLCN', 'LLCY'], families: ['digital', 'ip'] },
  { tokens: ['MCTA', 'MCTD'], families: ['digital', 'ip'] },
  { tokens: ['CLBA', 'CLBD'], families: ['digital', 'ip'] },
  { tokens: ['AUTU', 'AUTR'], families: ['digital', 'ip'] },
  { tokens: ['GPUA', 'GPUD'], families: ['digital', 'ip'] },
  { tokens: ['DPUA', 'DPUD'], families: ['digital', 'ip'] },
  { tokens: ['DNDA', 'DNDD'], families: ['digital', 'ip'] },
  { tokens: ['CFXA', 'CFXD'], families: ['digital', 'ip'] },
  { tokens: ['ARHA', 'ARHD'], families: ['digital', 'ip'] },
  { tokens: ['FITA', 'FITD'], families: ['digital'] },
  { tokens: ['CLTA', 'CLTD'], families: ['digital', 'ip'] },
  { tokens: ['ASCA', 'ASCD'], families: ['digital', 'ip'] },
  { tokens: ['CPFA', 'CPFD'], families: ['digital', 'ip'] },
  { tokens: ['CPTA', 'CPTD'], families: ['digital', 'ip'] },
  { tokens: ['ABDA', 'ABDD'], families: ['digital', 'ip'] },
  { tokens: ['CFHA', 'CFHD'], families: ['digital', 'ip'] },
  { tokens: ['FICA', 'FICD'], families: ['digital', 'ip'] },
  { tokens: ['NAIA', 'NAID'], families: ['digital', 'ip'] },
  { tokens: ['RNGI', 'BUZZ'], families: ['digital', 'ip'] },
  { tokens: ['AGRA', 'AGRD'], families: ['digital', 'ip'] },
  { tokens: ['MOAA', 'MOAD'], families: ['digital', 'ip'] },
  { tokens: ['AHA', 'AHD'], families: ['digital', 'ip'] },
  { tokens: ['UDI'], families: ['ip'] },
  { tokens: ['RCC'], families: ['ip'] },
  { tokens: ['HBTA', 'HBTD'], families: ['ip'] },
  { tokens: ['IPNA', 'IPND'], families: ['ip'] },
  { tokens: ['DDGA', 'DDGD'], families: ['digital', 'ip'] },
  { tokens: ['NAMA', 'NAMD'], families: ['digital', 'ip'] },
  { tokens: ['MINA', 'MIND'], families: ['ip'] },
  { tokens: ['PRSA', 'PRSD'], families: ['ip'] },
  { tokens: ['NRWA', 'NRWD'], families: ['ip'] },
  { tokens: ['NRCA', 'NRCD'], families: ['ip'] },
  { tokens: ['NROA', 'NROD'], families: ['ip'] },
  { tokens: ['DRDA', 'DRDD'], families: ['digital', 'ip'] },
  { tokens: ['EXR0', 'EXR1', 'EXR2', 'EXR3'], families: ['digital', 'ip'] },
  { tokens: ['USMA', 'USMD'], families: ['digital'] },
  { tokens: ['USRA', 'USRD'], families: ['digital', 'ip'] },
  { tokens: ['ULAA', 'ULAD'], families: ['digital', 'ip'] },
  { tokens: ['CCBA', 'CCBD'], families: ['ip'] },
  { tokens: ['RTDA', 'RTDD'], families: ['digital', 'ip'] },
  { tokens: ['RBDA', 'RBDD'], families: ['digital', 'ip'] },
  { tokens: ['RBHA', 'RBHD'], families: ['digital', 'ip'] },
  { tokens: ['PGNA', 'PGND'], families: ['digital', 'ip'] },
  { tokens: ['OCBA', 'OCBD'], families: ['digital'] },
  { tokens: ['FLXA', 'FLXD'], families: ['digital', 'ip'] },
  { tokens: ['FTTC', 'FTTD'], families: ['digital', 'ip'] },
  { tokens: ['DNDY', 'DNDN'], families: ['digital', 'ip'] },
  { tokens: ['DNO3', 'DNON'], families: ['digital', 'ip'] },
  { tokens: ['MCBN', 'MCBA'], families: ['digital', 'ip'] },
  { tokens: ['FDSA', 'FDSD'], families: ['ip'] },
  { tokens: ['NOVA', 'NOVD'], families: ['ip'] },
  { tokens: ['VOLA', 'VOLD'], families: ['ip'] },
  { tokens: ['VOUA', 'VOUD'], families: ['ip'] },
  { tokens: ['CDMR', 'CDMS'], families: ['ip'] },
  // Analog-only CLS pairs
  { tokens: ['DTN', 'DIP'], families: ['analog'] },
  { tokens: ['LPA', 'LPD'], families: ['analog'] },
  { tokens: ['XFA', 'XFD'], families: ['analog'] },
];

/** @type {Map<string, { tokens: string[], families?: SetFamily[] }>} */
const CLS_TOKEN_TO_GROUP = new Map();
for (const grp of CLS_GROUPS) {
  for (const tok of grp.tokens) {
    CLS_TOKEN_TO_GROUP.set(tok, grp);
  }
}

/**
 * Determine set family from a station type mnemonic.
 * @param {string} setType
 * @returns {SetFamily}
 */
export function getSetFamily(setType) {
  if (setType === '500') return 'analog';
  if (isIpSetType(setType)) return 'ip';
  return 'digital';
}

/**
 * Validate an LD 11 station TYPE mnemonic.
 * @param {string} raw
 * @returns {{ ok: true, value: string } | { ok: false, code: string }}
 */
export function validateLd11Type(raw) {
  const upper = raw.trim().toUpperCase();
  if (!VALID_LD11_TYPE_SET.has(upper)) {
    return { ok: false, code: 'SCH0101' };
  }
  return { ok: true, value: upper };
}

/**
 * Validate an LD 10 station TYPE mnemonic (`500` only).
 * @param {string} raw
 * @returns {{ ok: true, value: string } | { ok: false, code: string }}
 */
export function validateLd10Type(raw) {
  const upper = raw.trim().toUpperCase();
  if (upper !== '500') {
    return { ok: false, code: 'SCH0101' };
  }
  return { ok: true, value: '500' };
}

/**
 * Build the default CLS slot map for a newly created station (reference §6.6 defaults).
 * @param {SetFamily} family
 * @returns {Record<string, string>}
 */
export function createDefaultCls(family) {
  if (family === 'analog') {
    return defaultAnalogCls();
  }
  const cls = family === 'ip' ? defaultIpCls() : defaultDigitalCls();
  const defaults = family === 'ip'
    ? 'CTD FBD FND HTD HFD WTA LPR MTD MWD CNDD DNDD CFXD CFTD LND GPUD DPUD'
    : 'CTD FBD FND HTD HFD WTA LPR MTD MWD PUD CNDD DNDD CFXD CFTD LND';
  parseClsTokens(defaults, cls, family);
  return cls;
}

/**
 * Update a fixed CLS slot map in place from space-separated CLS tokens.
 * Validates all tokens before mutating `currentCls`.
 * Rejects unknown tokens or `FWD` with `SCH1510`, and invalid family tokens with `SCH0345`.
 *
 * @param {string} input
 * @param {Record<string, string>} currentCls
 * @param {SetFamily} setFamily
 * @returns {{ ok: true, value: Record<string, string> } | { ok: false, code: string }}
 */
export function parseClsTokens(input, currentCls, setFamily) {
  const tokens = input.trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return { ok: true, value: currentCls };
  }

  /** @type {Array<{ slotKey: string, token: string }>} */
  const updates = [];

  for (const tok of tokens) {
    if (tok === 'FWD') {
      return { ok: false, code: 'SCH1510' };
    }
    const grp = CLS_TOKEN_TO_GROUP.get(tok);
    if (!grp) {
      return { ok: false, code: 'SCH1510' };
    }
    if (grp.families && !grp.families.includes(setFamily)) {
      return { ok: false, code: 'SCH0345' };
    }

    const groupSet = new Set(grp.tokens);
    let foundSlot = null;
    for (const [slotKey, currentVal] of Object.entries(currentCls)) {
      if (groupSet.has(currentVal)) {
        foundSlot = slotKey;
        break;
      }
    }
    if (foundSlot === null) {
      return { ok: false, code: 'SCH0345' };
    }
    updates.push({ slotKey: foundSlot, token: tok });
  }

  for (const u of updates) {
    currentCls[u.slotKey] = u.token;
  }
  return { ok: true, value: currentCls };
}

/**
 * Check whether a DN conflicts in prefix/length with any existing DN in `state` (SCH0183 / SCH0185).
 * @param {PbxState} state
 * @param {string} dn
 * @returns {{ ok: true } | { ok: false, code: 'SCH0183' | 'SCH0185' }}
 */
export function checkDnPrefixConflict(state, dn) {
  const index = getDnIndex(state);
  for (const existingDn of Object.keys(index)) {
    if (existingDn === dn) continue;
    if (dn.startsWith(existingDn)) {
      return { ok: false, code: 'SCH0183' };
    }
    if (existingDn.startsWith(dn)) {
      return { ok: false, code: 'SCH0185' };
    }
  }
  return { ok: true };
}

/**
 * Check DN arrangement compatibility (`SCR`/`SCN` vs `MCR`/`MCN`) against existing appearances.
 * @param {PbxState} state
 * @param {string} dn
 * @param {string} feat
 * @param {Record<number, KeyEntry>} [existingKeys]
 * @param {number} [ignoreKey]
 * @returns {{ ok: true } | { ok: false, code: 'SCH0187' }}
 */
export function checkDnArrangement(state, dn, feat, existingKeys, ignoreKey) {
  const wantMc = MC_ARRANGEMENTS.has(feat);
  const wantSc = SC_ARRANGEMENTS.has(feat);
  if (!wantMc && !wantSc) return { ok: true };

  const apps = getDnIndex(state)[dn] || [];
  for (const app of apps) {
    if (wantMc && SC_ARRANGEMENTS.has(app.feat)) return { ok: false, code: 'SCH0187' };
    if (wantSc && MC_ARRANGEMENTS.has(app.feat)) return { ok: false, code: 'SCH0187' };
  }

  if (existingKeys) {
    for (const [kStr, kDef] of Object.entries(existingKeys)) {
      if (ignoreKey !== undefined && Number(kStr) === ignoreKey) continue;
      if (!kDef || kDef.dn !== dn) continue;
      if (wantMc && SC_ARRANGEMENTS.has(kDef.feat)) return { ok: false, code: 'SCH0187' };
      if (wantSc && MC_ARRANGEMENTS.has(kDef.feat)) return { ok: false, code: 'SCH0187' };
    }
  }

  return { ok: true };
}

/**
 * Parse and validate an LD 11 `KEY` input line.
 * Validates key number (`SCH0361`/`SCH0461`), feature (`NULL` -> `SCH0362`),
 * `MWK` on key 0 (`SCH0655`), duplicate `MWK` (`SCH0659`), IP key 0 DN rule (`SCH1968`),
 * DN arrangement (`SCH0187`), prefix/length (`SCH0183`/`SCH0185`), and `NUL` clear.
 *
 * @param {string} raw
 * @param {string} setType
 * @param {Record<number, KeyEntry>} existingKeys
 * @param {PbxState} state
 * @returns {{ ok: true, action: 'clear', key: number, feat: 'NUL' } | { ok: true, action: 'set', key: number, keyDef: KeyEntry } | { ok: false, code: string }}
 */
export function parseKeyInput(raw, setType, existingKeys, state) {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) {
    return { ok: false, code: 'SCH0100' };
  }
  if (!/^\d+$/.test(parts[0])) {
    return { ok: false, code: 'SCH0600' };
  }

  const keyNum = Number(parts[0]);
  const range = getKeyRange(setType);
  if (keyNum < range.min || keyNum > range.max) {
    return { ok: false, code: 'SCH0461' };
  }
  if (range.invalidRange && keyNum >= range.invalidRange[0] && keyNum <= range.invalidRange[1]) {
    return { ok: false, code: 'SCH0361' };
  }

  const feat = parts[1].toUpperCase();
  const isIp = isIpSetType(setType);
  const isFixedSoftSet = isIp || ['3903', '3904', '3905'].includes(setType);

  if (feat === 'NULL') {
    return { ok: false, code: 'SCH0362' };
  }

  if (feat === 'NUL') {
    if (isIp && keyNum === 0) {
      return { ok: false, code: 'SCH1968' };
    }
    return { ok: true, action: 'clear', key: keyNum, feat: 'NUL' };
  }

  // On 3903/3904/3905, keys 29-31 are NUL only (reference §6.3)
  if (['3903', '3904', '3905'].includes(setType) && keyNum >= 29) {
    return { ok: false, code: 'SCH0361' };
  }

  // Soft-key position enforcement on 3903/3904/3905 and IP sets (16..28)
  if (isFixedSoftSet && keyNum >= 16 && keyNum <= 28) {
    const allowed = FIXED_SOFT_KEYS[keyNum];
    if (!allowed || !allowed.includes(feat)) {
      return { ok: false, code: 'SCH0361' };
    }
  }

  if (feat === 'MWK') {
    if (keyNum === 0) {
      return { ok: false, code: 'SCH0655' };
    }
    for (const [kStr, kDef] of Object.entries(existingKeys || {})) {
      if (Number(kStr) !== keyNum && kDef && kDef.feat === 'MWK') {
        return { ok: false, code: 'SCH0659' };
      }
    }
    const vmDn = parts[2] || '';
    if (vmDn && !/^\d+$/.test(vmDn)) {
      return { ok: false, code: 'SCH0600' };
    }
    return { ok: true, action: 'set', key: keyNum, keyDef: { feat: 'MWK', dn: vmDn } };
  }

  if (DN_KEY_FEATURES.has(feat)) {
    const dn = parts[2];
    if (!dn) {
      return { ok: false, code: 'SCH0100' };
    }
    if (!/^\d+$/.test(dn)) {
      return { ok: false, code: 'SCH0600' };
    }
    let clid = 0;
    if (parts[3] !== undefined) {
      if (!/^\d+$/.test(parts[3])) {
        return { ok: false, code: 'SCH0600' };
      }
      clid = Number(parts[3]);
    }
    const prefixCheck = checkDnPrefixConflict(state, dn);
    if (!prefixCheck.ok) return prefixCheck;

    const arrCheck = checkDnArrangement(state, dn, feat, existingKeys, keyNum);
    if (!arrCheck.ok) return arrCheck;

    return { ok: true, action: 'set', key: keyNum, keyDef: { feat, dn, clid } };
  }

  // Known non-DN feature mnemonics: reject on IP key 0 (SCH1968)
  const isKnownFeature =
    SINGLE_TOKEN_KEY_FEATURES.has(feat) ||
    ['ADL', 'CFW', 'SCU', 'SCC', 'HOT'].includes(feat);

  if (!isKnownFeature) {
    return { ok: false, code: 'SCH0362' };
  }

  if (isIp && keyNum === 0) {
    return { ok: false, code: 'SCH1968' };
  }

  if (feat === 'ADL' || feat === 'CFW') {
    let maxLen = 16;
    let target = '';
    if (parts[2] !== undefined) {
      if (!/^\d+$/.test(parts[2])) {
        return { ok: false, code: 'SCH0600' };
      }
      maxLen = Number(parts[2]);
    }
    if (parts[3] !== undefined) {
      target = parts[3];
    }
    return { ok: true, action: 'set', key: keyNum, keyDef: { feat, maxLen, target } };
  }

  if (feat === 'SCU' || feat === 'SCC') {
    const arg = parts[2] || '';
    if (arg && !/^\d+$/.test(arg)) {
      return { ok: false, code: 'SCH0600' };
    }
    return { ok: true, action: 'set', key: keyNum, keyDef: { feat, arg } };
  }

  if (feat === 'HOT') {
    const arg = parts.slice(2).join(' ');
    return { ok: true, action: 'set', key: keyNum, keyDef: { feat: 'HOT', arg } };
  }

  return { ok: true, action: 'set', key: keyNum, keyDef: { feat } };
}

/**
 * Find all appearances of `dn` in `state.terminals`, sorted deterministically.
 * @param {PbxState} state
 * @param {string} dn
 * @returns {Array<{ tn: string, key: number, marp: boolean, isAnalog: boolean }>}
 */
export function findDnAppearances(state, dn) {
  /** @type {Array<{ tn: string, key: number, marp: boolean, isAnalog: boolean }>} */
  const apps = [];
  for (const tn of Object.keys(state.terminals).sort()) {
    const term = state.terminals[tn];
    if (term.type === '500') {
      if (term.dn === dn) {
        const anyTerm = /** @type {any} */ (term);
        apps.push({
          tn,
          key: 0,
          marp: anyTerm.marp ?? true,
          isAnalog: true,
        });
      }
      continue;
    }
    const keys = Object.keys(term.keys || {}).map(Number).sort((a, b) => a - b);
    for (const k of keys) {
      const kDef = term.keys[k];
      if (kDef && kDef.dn === dn && DN_KEY_FEATURES.has(kDef.feat)) {
        apps.push({
          tn,
          key: k,
          marp: Boolean(kDef.marp),
          isAnalog: false,
        });
      }
    }
  }
  return apps;
}

/**
 * Write the `marp` boolean onto a specific appearance inside `draft`.
 * Handles both key sets (`term.keys[key].marp`) and analog 500 sets (`term.marp`).
 * @param {PbxState} draft
 * @param {string} tn
 * @param {number} key
 * @param {boolean} value
 */
function setAppearanceMarp(draft, tn, key, value) {
  const term = draft.terminals[tn];
  if (!term) return;
  if (term.type === '500') {
    /** @type {any} */ (term).marp = value;
  } else if (term.keys && term.keys[key]) {
    term.keys[key].marp = value;
  }
}

/**
 * Ensure at most one MARP exists per DN across `draft.terminals`.
 * Handles both digital/IP key sets and analog `500` `term.marp` flag properly.
 *
 * @param {PbxState} draft
 * @param {string} dn
 * @param {string | null} [preferredTn=null]
 * @param {number | null} [preferredKey=null]
 * @returns {{
 *   marpHolder: { tn: string, key: number } | null,
 *   movedTo: { tn: string, key: number } | null,
 *   code: 'SCH5524' | 'SCH5526' | null
 * }}
 */
export function reconcileMarpOnDn(draft, dn, preferredTn = null, preferredKey = null) {
  const apps = findDnAppearances(draft, dn);
  if (apps.length === 0) {
    return { marpHolder: null, movedTo: null, code: null };
  }

  const prevHolders = apps.filter((a) => a.marp);

  if (preferredTn) {
    const target = apps.find(
      (a) => a.tn === preferredTn && (preferredKey === null || a.key === preferredKey),
    );
    if (target) {
      for (const a of apps) {
        setAppearanceMarp(draft, a.tn, a.key, a.tn === target.tn && a.key === target.key);
      }
      const moved = prevHolders.some((h) => h.tn !== target.tn || h.key !== target.key);
      return {
        marpHolder: { tn: target.tn, key: target.key },
        movedTo: moved ? { tn: target.tn, key: target.key } : null,
        code: moved ? 'SCH5524' : null,
      };
    }
  }

  if (prevHolders.length === 1) {
    const holder = prevHolders[0];
    for (const a of apps) {
      setAppearanceMarp(draft, a.tn, a.key, a.tn === holder.tn && a.key === holder.key);
    }
    return { marpHolder: { tn: holder.tn, key: holder.key }, movedTo: null, code: null };
  }

  if (prevHolders.length === 0) {
    const first = apps[0];
    for (const a of apps) {
      setAppearanceMarp(draft, a.tn, a.key, a.tn === first.tn && a.key === first.key);
    }
    return {
      marpHolder: { tn: first.tn, key: first.key },
      movedTo: { tn: first.tn, key: first.key },
      code: 'SCH5524',
    };
  }

  // Multiple MARP holders existed -> keep first, clear duplicates, flag SCH5526
  const winner = prevHolders[0];
  for (const a of apps) {
    setAppearanceMarp(draft, a.tn, a.key, a.tn === winner.tn && a.key === winner.key);
  }
  return {
    marpHolder: { tn: winner.tn, key: winner.key },
    movedTo: null,
    code: 'SCH5526',
  };
}

/**
 * Validate whether a parsed TN can host a station of the given family/type.
 * Checks `SCH1966`, `SCH1967`, card existence (`SCH0124`), and card type (`SCH0126`).
 *
 * @param {PbxState} state
 * @param {{ l: number, s: number, c: number, u: number, canonical: string }} tnParsed
 * @param {boolean | string} isIpOrType
 * @param {SetFamily} [explicitFamily]
 * @returns {{ ok: true } | { ok: false, code: string }}
 */
export function validateTnPlacement(state, tnParsed, isIpOrType, explicitFamily) {
  /** @type {SetFamily} */
  let family;
  /** @type {boolean} */
  let isIp;

  if (typeof isIpOrType === 'string') {
    if (isIpOrType === '500' || isIpOrType === 'analog') {
      family = 'analog';
      isIp = false;
    } else if (isIpOrType === 'ip' || isIpSetType(isIpOrType)) {
      family = 'ip';
      isIp = true;
    } else {
      family = 'digital';
      isIp = false;
    }
  } else {
    isIp = Boolean(isIpOrType);
    family = explicitFamily ?? (isIp ? 'ip' : 'digital');
  }

  const superloop = state.hardware.superloops?.[tnParsed.l];
  if (!superloop) {
    return { ok: false, code: 'SCH0122' };
  }

  const loopIsVirtual = superloop.kind === 'VIRTUAL';
  if (isIp && !loopIsVirtual) {
    return { ok: false, code: 'SCH1966' };
  }
  if (!isIp && loopIsVirtual) {
    return { ok: false, code: 'SCH1967' };
  }

  if (loopIsVirtual) {
    if (tnParsed.c < 0 || tnParsed.c > 15) {
      return { ok: false, code: 'SCH0124' };
    }
    return { ok: true };
  }

  if (tnParsed.c < 1 || tnParsed.c > 10) {
    return { ok: false, code: 'SCH0124' };
  }
  const shelf = superloop.shelves?.[tnParsed.s];
  if (!shelf) {
    return { ok: false, code: 'SCH0123' };
  }
  const card = shelf.cards?.[tnParsed.c];
  if (!card) {
    return { ok: false, code: 'SCH0124' };
  }

  if (family === 'digital') {
    if (card.code !== 'NT8D02' && card.kind !== 'DLC') {
      return { ok: false, code: 'SCH0126' };
    }
  } else if (family === 'analog') {
    if (card.code !== 'NT8D09' && card.kind !== 'ALC') {
      return { ok: false, code: 'SCH0126' };
    }
    if (tnParsed.u > 15) {
      return { ok: false, code: 'SCH0125' };
    }
  }

  return { ok: true };
}

/**
 * Format a Date as `d MMM yyyy` (e.g. `29 MAY 2007`, day not zero-padded, reference §6.5).
 * @param {Date} date
 * @returns {string}
 */
export function formatTnbDate(date) {
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Prompt helper for `TN` field using current virtual loops.
 * @param {string} raw
 * @param {any} ctx
 * @returns {{ ok: true, value: { l: number, s: number, c: number, u: number, canonical: string } } | { ok: false, code: string }}
 */
export function parseTnWithCtx(raw, ctx) {
  const res = parseTn(raw, {
    virtualLoops: getVirtualLoops(ctx.state),
    profile: ctx.state.meta.profile,
  });
  if (res.ok === false) return res;
  return { ok: true, value: res };
}

/**
 * Prompt `YES`/`NO` parser returning `'YES'` or `'NO'` or `SCH0387`.
 * @param {string} raw
 * @returns {{ ok: true, value: 'YES' | 'NO' } | { ok: false, code: string }}
 */
export function parseYesNo(raw) {
  const u = raw.trim().toUpperCase();
  if (u === 'YES' || u === 'Y') return { ok: true, value: 'YES' };
  if (u === 'NO' || u === 'N') return { ok: true, value: 'NO' };
  return { ok: false, code: 'SCH0387' };
}

/**
 * Parse a non-negative integer within optional [min, max].
 * @param {string} raw
 * @param {number} [min=0]
 * @param {number} [max=Infinity]
 * @returns {{ ok: true, value: number } | { ok: false, code: string }}
 */
export function parseIntRange(raw, min = 0, max = Infinity) {
  const t = raw.trim();
  if (!/^\d+$/.test(t)) return { ok: false, code: 'SCH0600' };
  const n = Number(t);
  if (n < min || n > max) return { ok: false, code: 'SCH0099' };
  return { ok: true, value: n };
}

/**
 * Parse optional clear-with-X or string value.
 * @param {string} raw
 * @returns {string}
 */
export function parseClearOrString(raw) {
  const t = raw.trim();
  if (t.toUpperCase() === 'X') return '';
  return t;
}

/**
 * Inline CPND generator sub-flow (`CPND`, `NAME`, `XPLN`, `DISPLAY_FMT`) used after a DN prompt/key
 * in LD 10 and LD 11 (reference §6.1, §6.7).
 *
 * @param {any} ctx
 * @param {PbxState} draft
 * @param {number} custNum
 * @param {string} dn
 */
export function* runInlineCpnd(ctx, draft, custNum, dn) {
  const cpndPrompt = {
    name: '  CPND ',
    optional: true,
    fidelity: /** @type {'capture'} */ ('capture'),
    explain: 'common.cpnd',
    parse(val) {
      const u = val.trim().toUpperCase();
      if (u === 'NEW' || u === 'CHG' || u === 'OUT') {
        const names = draft.customers[custNum]?.cpnd?.names;
        if (!names) return { ok: false, code: 'SCH2102' };
        if (u === 'NEW' && names[dn]) return { ok: false, code: 'SCH2116' };
        if ((u === 'CHG' || u === 'OUT') && !names[dn]) return { ok: false, code: 'SCH2115' };
        return { ok: true, value: u };
      }
      return { ok: false, code: 'SCH0101' };
    },
  };

  const action = yield ctx.ask(cpndPrompt);
  if (!action) return;

  const names = draft.customers[custNum]?.cpnd?.names;
  if (!names) return;

  if (action === 'OUT') {
    delete names[dn];
    return;
  }

  const existing = names[dn];
  const mxln = draft.customers[custNum]?.cpnd?.mxln ?? 23;

  const namePrompt = {
    name: '    NAME ',
    optional: action === 'CHG',
    fidelity: /** @type {'ntp'} */ ('ntp'),
    explain: 'ld95.name',
    parse(val) {
      const t = val.trim();
      if (t.length > mxln) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: t };
    },
  };
  const enteredName = yield ctx.ask(namePrompt);
  const finalName = enteredName || (existing ? existing.name : '');
  if (!finalName) return;

  const xplnPrompt = {
    name: '    XPLN ',
    optional: true,
    fidelity: /** @type {'ntp'} */ ('ntp'),
    explain: 'ld95.xpln',
    parse(val) {
      return parseIntRange(val, 1, mxln);
    },
  };
  const enteredXpln = yield ctx.ask(xplnPrompt);
  const finalXpln = enteredXpln !== ''
    ? Number(enteredXpln)
    : (existing && !enteredName ? existing.xpln : finalName.length);

  const fmtPrompt = {
    name: '    DISPLAY_FMT ',
    optional: true,
    fidelity: /** @type {'ntp'} */ ('ntp'),
    explain: 'ld95.display_fmt',
    parse(val) {
      const u = val.trim().toUpperCase();
      if (u === 'FIRST,LAST' || u === 'LAST,FIRST') {
        return { ok: true, value: u };
      }
      return { ok: false, code: 'SCH0101' };
    },
  };
  const enteredFmt = yield ctx.ask(fmtPrompt);
  const finalFmt = enteredFmt || (existing ? existing.fmt : 'FIRST,LAST');

  names[dn] = {
    name: finalName,
    xpln: finalXpln,
    fmt: finalFmt,
  };
}

/**
 * Shared prompt for `VMB` after inline CPND on LD 11 DN keys (reference §6.1).
 * @param {any} ctx
 */
export function* runInlineVmb(ctx) {
  yield ctx.ask({
    name: 'VMB',
    optional: true,
    fidelity: /** @type {'capture'} */ ('capture'),
    explain: 'ld11.vmb',
  });
}

/**
 * Prompt `MARP` if `dn` already has appearances elsewhere in `draft` (outside `selfTn`/`selfKey`).
 * Returns `true` if this appearance should hold MARP.
 *
 * @param {any} ctx
 * @param {PbxState} draft
 * @param {string} dn
 * @param {string} selfTn
 * @param {number} selfKey
 */
export function* resolveMarpPrompt(ctx, draft, dn, selfTn, selfKey) {
  const others = findDnAppearances(draft, dn).filter(
    (a) => !(a.tn === selfTn && a.key === selfKey),
  );
  if (others.length === 0) {
    return true;
  }
  const holder = others.find((a) => a.marp) || others[0];
  ctx.print(`MARP on TN ${holder.tn}`);
  const ans = yield ctx.ask({
    name: 'MARP',
    optional: true,
    defaultValue: 'NO',
    fidelity: /** @type {'capture'} */ ('capture'),
    explain: 'common.marp',
    parse: parseYesNo,
  });
  return ans === 'YES';
}

/**
 * Build canonical `formatTn` helper export for overlays.
 */
export { formatTn, parseTn };
