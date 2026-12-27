// @ts-check
import { isIpSetType } from '../../store/rules.js';

/**
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/**
 * Map internal set TYPE mnemonic to the DNB bracketed type string (reference §6.5).
 * @param {string} type
 * @returns {string}
 */
function bracketedType(type) {
  let printed = type;
  if (type === '2001P2') printed = 'I2001';
  else if (type === '2002P1' || type === '2002P2') printed = 'I2002';
  else if (type === '2004P1' || type === '2004P2') printed = 'I2004';
  return `(${printed.padEnd(6, ' ')})`;
}

/**
 * Format a Directory Number Block (`PRT DNB`) printout matching reference §6.5 capture.
 * @param {string} dn
 * @param {Array<{ tn: string, key: number, feat: string, marp: boolean, type: string }>} appearances
 * @param {PbxState} state
 * @param {number} [cust=0]
 * @returns {string[]}
 */
export function formatDnb(dn, appearances, state, cust = 0) {
  /** @type {string[]} */
  const lines = [`DN   ${dn}`];

  const cpndEntry = state.customers[cust]?.cpnd?.names?.[dn];
  if (cpndEntry) {
    lines.push(
      '     CPND',
      `       NAME ${cpndEntry.name}`,
      `       XPLN ${cpndEntry.xpln}`,
      `       DISPLAY_FMT ${cpndEntry.fmt}`,
    );
  }

  /** @type {string | null} */
  let lastGroupType = null;

  for (const app of appearances) {
    const term = state.terminals[app.tn];
    if (!term) continue;
    const isAnalog = term.type === '500';
    const groupType = isAnalog ? 'L500' : 'SL1';

    if (groupType !== lastGroupType) {
      lines.push(`TYPE ${groupType}`);
      lastGroupType = groupType;
    }

    const desPad = (term.des || '').padEnd(10, ' ');
    if (isAnalog) {
      const marpCol = app.marp ? 'MARP          ' : '              ';
      lines.push(`TN   ${app.tn}  ${marpCol}DES ${desPad}${term.date}`);
    } else {
      const isVirtual = isIpSetType(term.type);
      const virtCol = isVirtual ? ' V  ' : '    ';
      const kk = String(app.key).padStart(2, '0');
      const marpCol = app.marp ? 'MARP  ' : '      ';
      // H after key number is [UNV] in meaning; printed on DN keys per reference §6.5.
      lines.push(`TN   ${app.tn}${virtCol}KEY ${kk} H ${marpCol}DES ${desPad}${term.date}`);
      lines.push(`     ${bracketedType(term.type)}`);
    }
  }

  return lines;
}
