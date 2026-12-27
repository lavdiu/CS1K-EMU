// @ts-check
import { getKeyRange, isIpSetType } from '../../store/rules.js';

/**
 * @typedef {import('../../store/schema.js').TerminalEntry} TerminalEntry
 * @typedef {import('../../store/schema.js').CpndNameEntry} CpndNameEntry
 * @typedef {import('../../store/schema.js').FidelityLevel} FidelityLevel
 * @typedef {import('../../store/schema.js').KeyEntry} KeyEntry
 */

const DIGITAL_CLS_ROWS = [13, 12, 9, 10, 6, 8, 10, 2, 2, 13];
const IP_CLS_ROWS = [10, 12, 9, 10, 6, 7, 9, 12, 2, 12, 5];

/**
 * Format a label+value line per reference §6.5:
 * Labels up to 4 chars are padded to 5 columns; longer labels take 1 space.
 * Empty values print the label alone with no trailing spaces.
 * @param {string} label
 * @param {string | number | undefined} value
 * @returns {string}
 */
function fmtField(label, value) {
  const str = value === undefined || value === null ? '' : String(value);
  if (str === '') return label;
  const prefix = label.length <= 4 ? label.padEnd(5, ' ') : `${label} `;
  return `${prefix}${str}`;
}

/**
 * Map internal set TYPE mnemonic to the TNB printed TYPE string (reference §6.1 / §6.5).
 * @param {string} type
 * @returns {string}
 */
function printedType(type) {
  if (type === '2001P2') return 'I2001';
  if (type === '2002P1' || type === '2002P2') return 'I2002';
  if (type === '2004P1' || type === '2004P2') return 'I2004';
  return type;
}

/**
 * Determine fidelity of a TNB printout for a given terminal type.
 * 3904, 2004P2, 2616 layouts come from real captures; 500 and 1120/1140 are approx.
 * @param {TerminalEntry} term
 * @returns {FidelityLevel}
 */
export function getTnbFidelity(term) {
  if (term.type === '3904' || term.type === '2004P1' || term.type === '2004P2' || term.type === '2616') {
    return 'capture';
  }
  return 'approx';
}

/**
 * Render the fixed-slot CLS block (reference §6.5).
 * @param {Record<string, string>} cls
 * @param {boolean} isIp
 * @returns {string[]}
 */
function formatClsBlock(cls, isIp) {
  const indices = Object.keys(cls || {})
    .map(Number)
    .filter((n) => !Number.isNaN(n))
    .sort((a, b) => a - b);
  const values = indices.map((i) => cls[String(i)]);
  if (values.length === 0) return ['CLS'];

  /** @type {string[][]} */
  const rows = [];
  let rowPattern = null;
  if (!isIp && values.length === 85) rowPattern = DIGITAL_CLS_ROWS;
  else if (isIp && values.length === 94) rowPattern = IP_CLS_ROWS;

  if (rowPattern) {
    let offset = 0;
    for (const count of rowPattern) {
      rows.push(values.slice(offset, offset + count));
      offset += count;
    }
  } else {
    for (let i = 0; i < values.length; i += 12) {
      rows.push(values.slice(i, i + 12));
    }
  }

  return rows.map((row, idx) => (idx === 0 ? `CLS  ${row.join(' ')}` : `     ${row.join(' ')}`));
}

/**
 * Format CPND lines for a DN under a KEY or analog DN line.
 * @param {CpndNameEntry} entry
 * @param {boolean} isIp
 * @returns {string[]}
 */
function formatCpndSubBlock(entry, isIp) {
  if (isIp) {
    return [
      '        CPND',
      '          CPND_LANG ROMAN',
      `            NAME ${entry.name}`,
      `            XPLN ${entry.xpln}`,
      `            DISPLAY_FMT ${entry.fmt}`,
    ];
  }
  return [
    '        CPND',
    `          NAME ${entry.name}`,
    `          XPLN ${entry.xpln}`,
    `          DISPLAY_FMT ${entry.fmt}`,
  ];
}

/**
 * Format one KEY entry suffix after the two-digit key number (reference §6.3 / §6.5).
 * @param {KeyEntry | undefined} key
 * @returns {string}
 */
function formatKeyBody(key) {
  if (!key || !key.feat || key.feat === 'NUL') return '';

  if (['SCR', 'SCN', 'MCR', 'MCN'].includes(key.feat)) {
    const clid = key.clid ?? 0;
    const base = `${key.feat} ${key.dn || ''} ${clid}`;
    return key.marp ? `${base}     MARP` : base;
  }
  if (key.feat === 'ACD') {
    const clid = key.clid ?? 0;
    const extra = key.target || key.arg || '';
    return extra ? `ACD ${key.dn || ''} ${clid} ${extra}` : `ACD ${key.dn || ''} ${clid}`;
  }
  if (key.feat === 'ADL' || key.feat === 'CFW') {
    const maxLen = key.maxLen ?? 16;
    const target = key.target || key.arg || '';
    return target ? `${key.feat} ${maxLen}  ${target}` : `${key.feat} ${maxLen}`;
  }
  if (key.feat === 'MWK') {
    const target = key.dn || key.arg || key.target || '';
    return target ? `MWK ${target}` : 'MWK';
  }
  if (key.feat === 'SCU' || key.feat === 'SCC') {
    const listNum = key.arg || key.target || '';
    return listNum ? `${key.feat} ${listNum}` : key.feat;
  }
  if (key.feat === 'HOT') {
    const arg = key.arg || '';
    return arg ? `HOT ${arg}` : 'HOT';
  }
  return key.arg ? `${key.feat} ${key.arg}` : key.feat;
}

/**
 * Format an analog 500 TNB printout (fidelity: approx, built from reference §6.4 / §6.5).
 * @param {string} tn
 * @param {TerminalEntry} term
 * @param {Record<string, CpndNameEntry>} [cpndNames]
 * @returns {string[]}
 */
function formatAnalogTnb(tn, term, cpndNames) {
  /** @type {string[]} */
  const lines = [
    fmtField('DES', term.des),
    fmtField('TN', tn),
    fmtField('TYPE', '500'),
    fmtField('CDEN', term.cden || '4D'),
    fmtField('CUST', term.cust),
  ];

  if (term.dn) {
    const marpSuffix = /** @type {any} */ (term).marp !== false ? '  MARP' : '';
    lines.push(`DN   ${term.dn} 0${marpSuffix}`);
    const cpnd = cpndNames?.[term.dn];
    if (cpnd) {
      lines.push(...formatCpndSubBlock(cpnd, false));
    }
  } else {
    lines.push('DN');
  }

  lines.push(
    fmtField('TGAR', term.tgar),
    fmtField('LDN', term.ldn || 'NO'),
    fmtField('NCOS', term.ncos),
    fmtField('SGRP', term.sgrp),
    fmtField('RNPG', term.rnpg),
    fmtField('SCI', term.sci),
    fmtField('SSU', term.ssu),
    fmtField('XLST', term.xlst),
    fmtField('SCPW', term.scpw),
    ...formatClsBlock(term.cls, false),
    fmtField('CPND_LANG', 'ENG'),
    fmtField('RCO', term.rco),
    fmtField('HUNT', term.hunt),
    fmtField('LHK', term.lhk),
    fmtField('PLEV', String(term.plev ?? 2).padStart(2, '0')),
    fmtField('AST', term.ast),
    fmtField('IAPG', term.iapg),
    fmtField('AACS', term.aacs || 'NO'),
    fmtField('ITNA', term.itna || 'NO'),
    fmtField('DGRP', term.dgrp),
    fmtField('MLWU_LANG', term.mlwuLang ?? 0),
    fmtField('DNDR', term.dndr ?? 0),
  );

  for (const f of term.ftr || []) {
    lines.push(fmtField('FTR', f.arg ? `${f.feat} ${f.arg}` : f.feat));
  }

  lines.push(fmtField('DATE', term.date));
  return lines;
}

/**
 * Format a Terminal Number Block (`PRT TNB`) printout matching reference §6.5.
 * @param {string} tn
 * @param {TerminalEntry} term
 * @param {Record<string, CpndNameEntry>} [cpndNames]
 * @returns {string[]}
 */
export function formatTnb(tn, term, cpndNames = {}) {
  if (term.type === '500') {
    return formatAnalogTnb(tn, term, cpndNames);
  }

  const isIp = isIpSetType(term.type);
  const is2616 = term.type === '2616';

  /** @type {string[]} */
  const lines = [
    fmtField('DES', term.des),
    isIp ? `TN   ${tn}  VIRTUAL` : fmtField('TN', tn),
    fmtField('TYPE', printedType(term.type)),
    fmtField('CDEN', term.cden || '8D'),
  ];

  if (!isIp && !is2616 && term.ctyp) {
    lines.push(fmtField('CTYP', term.ctyp));
  }

  lines.push(fmtField('CUST', term.cust));

  if (isIp) {
    lines.push(fmtField('ZONE', String(term.zone ?? 0).padStart(3, '0')));
  } else if (is2616) {
    lines.push(fmtField('AOM', term.aom ?? 0));
  }

  lines.push(
    fmtField('FDN', term.fdn),
    fmtField('TGAR', term.tgar),
    fmtField('LDN', term.ldn || 'NO'),
    fmtField('NCOS', term.ncos),
    fmtField('SGRP', term.sgrp),
    fmtField('RNPG', term.rnpg),
    fmtField('SCI', term.sci),
    fmtField('SSU', term.ssu),
  );

  if (!isIp && term.lnrs !== undefined) {
    lines.push(fmtField('LNRS', term.lnrs));
  }

  lines.push(fmtField('XLST', term.xlst));

  if (!isIp) {
    lines.push(fmtField('SCPW', term.scpw));
  } else {
    lines.push(fmtField('SFLT', term.sflt || 'NO'));
    lines.push(fmtField('CAC_MFC', term.cacMfc ?? 0));
  }

  lines.push(...formatClsBlock(term.cls, isIp));
  lines.push(fmtField('CPND_LANG', 'ENG'));
  lines.push(fmtField('RCO', term.rco));

  if (isIp) {
    lines.push(fmtField('EFD', term.efd));
  }

  lines.push(fmtField('HUNT', term.hunt));

  if (isIp) {
    lines.push(fmtField('EHT', term.eht));
  }

  lines.push(fmtField('LHK', term.lhk));

  if (!isIp && term.lpk !== undefined) {
    lines.push(fmtField('LPK', term.lpk));
  }

  lines.push(fmtField('PLEV', String(term.plev ?? 2).padStart(2, '0')));

  if (isIp) {
    lines.push(fmtField('CSDN', term.csdn ?? ''));
  }

  lines.push(
    fmtField('AST', term.ast),
    fmtField('IAPG', term.iapg),
    fmtField('AACS', term.aacs || 'NO'),
    fmtField('ITNA', term.itna || 'NO'),
    fmtField('DGRP', term.dgrp),
    fmtField('MLWU_LANG', term.mlwuLang ?? 0),
  );

  if (!isIp && term.mlng !== undefined) {
    lines.push(fmtField('MLNG', term.mlng));
  }

  lines.push(fmtField('DNDR', term.dndr ?? 0));

  const range = getKeyRange(term.type);
  const configuredKeys = Object.keys(term.keys || {}).map(Number);
  const maxKey = Math.max(range.max, configuredKeys.length ? Math.max(...configuredKeys) : 0);

  for (let k = 0; k <= maxKey; k += 1) {
    const kk = String(k).padStart(2, '0');
    const keyDef = term.keys?.[k];
    const body = formatKeyBody(keyDef);
    const prefix = k === 0 ? `KEY  ${kk}` : `     ${kk}`;
    lines.push(body ? `${prefix} ${body}` : prefix);

    if (keyDef && keyDef.dn && ['SCR', 'SCN', 'MCR', 'MCN'].includes(keyDef.feat)) {
      const cpnd = cpndNames?.[keyDef.dn];
      if (cpnd) {
        lines.push(...formatCpndSubBlock(cpnd, isIp));
      }
    }
  }

  lines.push(fmtField('DATE', term.date));
  return lines;
}
