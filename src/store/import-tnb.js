// @ts-check
import { defaultAnalogCls, defaultDigitalCls, defaultIpCls } from './seed.js';
import { getDnIndex, isIpSetType } from './rules.js';
import { formatTn } from '../engine/tn.js';
import { parseClsTokens } from '../engine/overlays/station-helpers.js';

/**
 * @typedef {import('./schema.js').PbxState} PbxState
 * @typedef {import('./schema.js').TerminalEntry} TerminalEntry
 */

/**
 * Map printout TYPE values back to valid LD 11 input mnemonics where they differ.
 * @param {string} rawType
 * @returns {string}
 */
function normalizePrintedType(rawType) {
  const u = rawType.trim().toUpperCase();
  if (u === 'I2004') return '2004P2';
  if (u === 'I2002') return '2002P2';
  if (u === 'I2001') return '2001P2';
  if (u === 'L500') return '500';
  return u;
}

/**
 * Turn one printed key line (`00 SCR 4201 0     MARP`, `19 CFW 16  3301`, `17 TRN`) into a key entry.
 * @param {string[]} parts
 * @returns {any | null}
 */
function parseKeyParts(parts) {
  if (parts.length < 2) return null;
  const feat = parts[1].toUpperCase();
  if (['SCR', 'SCN', 'MCR', 'MCN', 'ACD'].includes(feat) && parts[2]) {
    return {
      feat,
      dn: parts[2],
      clid: parts[3] && /^\d+$/.test(parts[3]) ? Number(parts[3]) : 0,
      marp: parts.includes('MARP'),
    };
  }
  if (feat === 'MWK' && parts[2]) return { feat: 'MWK', dn: parts[2] };
  if (feat === 'CFW' || feat === 'ADL') {
    return { feat, maxLen: parts[2] && /^\d+$/.test(parts[2]) ? Number(parts[2]) : 16, target: parts[3] || '' };
  }
  if (feat === 'SCU' || feat === 'SCC') return { feat, arg: parts[2] || '0000' };
  return { feat };
}

/**
 * Parse pasted `LD 20 -> PRT TNB` output and merge/load stations into a cloned state.
 * @param {string} text
 * @param {PbxState} baseState
 * @param {{ replaceTerminals?: boolean }} [opts]
 * @returns {{ importedCount: number, errors: string[], nextState: PbxState }}
 */
export function importTnbPrintouts(text, baseState, opts = {}) {
  const nextState = structuredClone(baseState);
  if (opts.replaceTerminals) {
    nextState.terminals = {};
  }

  const lines = text.replace(/\r\n/g, '\n').split('\n');

  // A pasted session also contains the request that produced each block (`REQ: prt`, `TYPE: tnb`,
  // `TN   4 0 1 1`, the `DATE`/`PAGE`/`DES` prompts). Only the printed TN line is followed by a
  // `TYPE` line without a colon, so that pair marks the start of a block; the block ends at its
  // closing `DATE dd MMM yyyy` line, the next request or the next block.
  const isPrintedTn = (/** @type {number} */ i) => {
    if (!/^TN\s+\d{1,3}\s+\d\s+\d{1,2}\s+\d{1,2}(\s+VIRTUAL)?\s*$/i.test(lines[i].trim())) return false;
    let j = i + 1;
    while (j < lines.length && lines[j].trim() === '') j += 1;
    return j < lines.length && /^TYPE\s+\S/i.test(lines[j]) && !/^TYPE:/i.test(lines[j]);
  };

  /** @type {string[][]} */
  const blocks = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (!isPrintedTn(i)) continue;
    /** @type {string[]} */
    const block = [];
    if (i > 0 && /^DES\b/i.test(lines[i - 1].trim())) block.push(lines[i - 1]);
    let j = i;
    for (; j < lines.length; j += 1) {
      const t = lines[j].trim();
      if (j > i && (/^REQ\b/i.test(t) || isPrintedTn(j))) break;
      if (j > i && /^DES\b/i.test(t) && j + 1 < lines.length && isPrintedTn(j + 1)) break;
      block.push(lines[j]);
      if (/^DATE\s+\d/i.test(t)) break;
    }
    blocks.push(block);
    i = Math.max(i, j - 1);
  }

  let importedCount = 0;
  /** @type {string[]} */
  const errors = [];

  for (const block of blocks) {
    let des = '';
    let tnRaw = '';
    let isVirtual = false;
    let type = '';
    let cden = '8D';
    let cust = 0;
    let zone = 1;
    let fdn = '';
    let tgar = 1;
    let ncos = 5;
    let hunt = '';
    let date = '27 DEC 2026';
    /** @type {string[]} */
    const clsTokens = [];
    /** @type {Record<number, any>} */
    const keys = {};
    let analogDn = '';
    let inCls = false;
    let inKeys = false;
    let lastKeyNum = -1;

    for (const rawLine of block) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;

      if (inCls) {
        if (/^[A-Z0-9_]+\s+/.test(rawLine) && !rawLine.startsWith('     ')) {
          inCls = false;
        } else {
          clsTokens.push(...trimmed.split(/\s+/));
          continue;
        }
      }

      if (inKeys) {
        if (/^(DATE)\b/i.test(trimmed)) {
          inKeys = false;
        } else if (/^\d{2}\b/.test(trimmed)) {
          const parts = trimmed.split(/\s+/);
          const kNum = Number(parts[0]);
          lastKeyNum = kNum;
          const parsed = parseKeyParts(parts);
          if (parsed) keys[kNum] = parsed;
          continue;
        } else if (trimmed.startsWith('NAME ') && lastKeyNum >= 0 && keys[lastKeyNum]?.dn) {
          const nameVal = trimmed.slice(5).trim();
          const dnKey = keys[lastKeyNum].dn;
          nextState.customers[0].cpnd.names[dnKey] = {
            name: nameVal,
            xpln: nameVal.length,
            fmt: 'FIRST,LAST',
          };
          continue;
        } else if (/^(CPND|XPLN|DISPLAY_FMT|CPND_LANG)\b/i.test(trimmed)) {
          continue;
        }
      }

      const m = trimmed.match(/^([A-Z0-9_]+)(?:\s+(.*))?$/i);
      if (!m) continue;
      const label = m[1].toUpperCase();
      const val = (m[2] ?? '').trim();

      if (label === 'DES') des = val.slice(0, 6);
      else if (label === 'TN') {
        isVirtual = /\bVIRTUAL\b/i.test(val);
        tnRaw = val.replace(/\bVIRTUAL\b/i, '').trim();
      } else if (label === 'TYPE') type = normalizePrintedType(val);
      else if (label === 'CDEN') cden = val || cden;
      else if (label === 'CUST' && /^\d+$/.test(val)) cust = Number(val);
      else if (label === 'ZONE' && /^\d+$/.test(val)) zone = Number(val);
      else if (label === 'FDN') fdn = val;
      else if (label === 'TGAR' && /^\d+$/.test(val)) tgar = Number(val);
      else if (label === 'NCOS' && /^\d+$/.test(val)) ncos = Number(val);
      else if (label === 'HUNT') hunt = val;
      else if (label === 'DATE') date = val || date;
      else if (label === 'DN') analogDn = val.split(/\s+/)[0] || '';
      else if (label === 'CLS') {
        inCls = true;
        if (val) clsTokens.push(...val.split(/\s+/));
      } else if (label === 'KEY') {
        inKeys = true;
        if (val && /^\d{2}\b/.test(val)) {
          const parts = val.split(/\s+/);
          const kNum = Number(parts[0]);
          lastKeyNum = kNum;
          const parsed = parseKeyParts(parts);
          if (parsed) keys[kNum] = parsed;
        }
      }
    }

    const tnParts = tnRaw.split(/\s+/).filter(Boolean);
    if (tnParts.length !== 4 || tnParts.some((p) => !/^\d+$/.test(p)) || !type) {
      if (tnRaw || type) errors.push(`Skipped unrecognized TNB block (TN="${tnRaw}", TYPE="${type}")`);
      continue;
    }

    const [l, s, c, u] = tnParts.map(Number);
    const canonical = formatTn({ l, s, c, u });
    const isIp = isVirtual || isIpSetType(type);
    const family = type === '500' ? 'analog' : isIp ? 'ip' : 'digital';

    // Ensure hardware loop / shelf / card exists so Inspect and LD 32 show imported topology
    if (!nextState.hardware.superloops[l]) {
      nextState.hardware.superloops[l] = {
        kind: isIp ? 'VIRTUAL' : 'IPMG',
        enabled: true,
        shelves: { [s]: { cards: {} } },
      };
    }
    if (!nextState.hardware.superloops[l].shelves[s]) {
      nextState.hardware.superloops[l].shelves[s] = { cards: {} };
    }
    if (!isIp && !nextState.hardware.superloops[l].shelves[s].cards[c]) {
      nextState.hardware.superloops[l].shelves[s].cards[c] = {
        code: family === 'analog' ? 'NT8D09' : 'NT8D02',
        kind: family === 'analog' ? 'ALC' : 'DLC',
        enabled: true,
      };
    }

    const cls = family === 'analog' ? defaultAnalogCls() : family === 'ip' ? defaultIpCls() : defaultDigitalCls();
    if (clsTokens.length) {
      parseClsTokens(clsTokens.join(' '), cls, family);
    }

    /** @type {TerminalEntry} */
    const entry = {
      kind: 'set',
      type,
      des: des || 'SET',
      cust,
      cden: family === 'analog' ? '4D' : cden,
      ctyp: family === 'digital' ? 'XDLC' : undefined,
      zone: family === 'ip' ? zone : undefined,
      fdn,
      tgar,
      ldn: 'NO',
      ncos,
      sgrp: 0,
      rnpg: 0,
      sci: 0,
      ssu: '',
      lnrs: family === 'digital' ? 16 : undefined,
      xlst: '',
      scpw: '',
      sflt: family === 'ip' ? 'NO' : undefined,
      cacMfc: family === 'ip' ? 0 : undefined,
      aom: type === '2616' ? 0 : undefined,
      cls,
      rco: 0,
      hunt,
      lhk: 0,
      lpk: family === 'digital' ? 10 : undefined,
      plev: 2,
      ast: '',
      iapg: 0,
      aacs: 'NO',
      itna: 'NO',
      dgrp: '',
      mlwuLang: 0,
      mlng: type.startsWith('39') ? 'ENG' : undefined,
      dndr: 0,
      keys: family === 'analog' ? {} : keys,
      dn: family === 'analog' ? analogDn : undefined,
      marp: family === 'analog' ? true : undefined,
      ftr: family === 'analog' ? [] : undefined,
      status: 'IDLE',
      registered: family === 'ip' ? true : undefined,
      ip: family === 'ip' ? `10.10.20.${10 + u}` : undefined,
      mac: family === 'ip' ? `0011223344${String(u).padStart(2, '0')}` : undefined,
      date,
    };

    nextState.terminals[canonical] = entry;
    importedCount += 1;
  }

  // Imported sets may share DNs with sets already in the database (or with each other, when the
  // printout was cut short). Keep the one-MARP-per-DN rule: the first appearance that claims it
  // wins, and a DN nobody claims gets it on its first appearance.
  for (const apps of Object.values(getDnIndex(nextState))) {
    const holder = apps.find((a) => a.marp) ?? apps[0];
    for (const app of apps) {
      const term = nextState.terminals[app.tn];
      const want = app === holder;
      if (term.type === '500') term.marp = want;
      else if (term.keys?.[app.key]) term.keys[app.key].marp = want;
    }
  }

  return { importedCount, errors, nextState };
}
