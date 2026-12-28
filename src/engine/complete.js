// @ts-check
import { ERRORS } from './errors.js';

/**
 * Context-aware, DOM-free Tab-completion engine for CS 1000 commands and prompts.
 * Only suggests commands, overlays, and mnemonics actually implemented in this emulator.
 */

const LD11_SET_TYPES = [
  '1110', '1120', '1140', '1150', '1165',
  '1210', '1220', '1230',
  '2001P2', '2002P1', '2002P2', '2004P1', '2004P2', '2006', '2007', '2008', '2016', '2033',
  '2050MC', '2050PC', '2216', '2616',
  '3901', '3902', '3903', '3904', '3905',
];

const LD11_IP_TYPES = [
  '1110', '1120', '1140', '1150', '1165',
  '1210', '1220', '1230',
  '2001P2', '2002P1', '2002P2', '2004P1', '2004P2', '2007', '2033', '2050MC', '2050PC',
];

const CLS_TOKENS = [
  'UNR', 'CTD', 'CUN', 'TLD', 'SRE', 'FRE', 'FR1', 'FR2',
  'HFA', 'HFD', 'MWA', 'MWD', 'FNA', 'FND', 'HTA', 'HTD', 'FBA', 'FBD',
  'PUA', 'PUD', 'LNA', 'LND', 'MTA', 'MTD', 'WTA', 'WTD', 'LPR', 'HPR',
  'DNDA', 'DNDD', 'CNDA', 'CNDD', 'CFXA', 'CFXD', 'CFTA', 'CFTD',
  'GPUA', 'GPUD', 'DPUA', 'DPUD', 'XFA', 'XFD', 'DTN', 'DIP', 'LPA', 'LPD',
  'ADD', 'DDS', 'NDD', 'TDD',
];

const KEY_FEATURES = [
  'SCR', 'SCN', 'MCR', 'MCN', 'MWK', 'CFW', 'TRN', 'PRK', 'ADL',
  'SCU', 'SCC', 'AO3', 'AO6', 'RGA', 'PRS', 'CHG', 'CPN', 'RNP',
  'DPU', 'GPU', 'CWT', 'MSB', 'NRD', 'ACD', 'HOT', 'NUL',
];

const ANALOG_FTR_TOKENS = [
  'CFW', 'FDN', 'ADL', 'SCU', 'MWK', 'CWT', 'HOT', 'XCFW', 'XFDN', 'XADL', 'XSCU',
];

const LD11_ITEM_FIELDS = [
  'KEY', 'CLS', 'DES', 'FDN', 'HUNT', 'NCOS', 'TGAR', 'ZONE', 'LDN', 'CUST', 'EFD', 'EHT', 'RNPG', 'SGRP', 'SCI',
];

const LD10_ITEM_FIELDS = [
  'FTR', 'CLS', 'DES', 'DN', 'HUNT', 'NCOS', 'TGAR', 'CDEN', 'LDN', 'CUST', 'RNPG', 'SGRP', 'SCI',
];

const CONSOLE_CLS_TOKENS = [
  'CNDA', 'CNDD', 'DNDA', 'DNDD', 'ICDA', 'ICDD', 'ABDA', 'ABDD', 'NITE',
];

const CONSOLE_KEY_FEATURES = [
  'BVR', 'BGN', 'DCW', 'MTM', 'MDT', 'EES', 'NITE', 'POSB', 'TRN', 'RGA', 'PRK', 'NUL',
];

const YES_NO_PROMPTS = new Set([
  'ECHG', 'MARP', 'PROCEED', 'SHRT', 'ISDN', 'DTRK', 'ESN', 'TRMB', 'INPL', 'MUS', 'BANR', 'LDN', 'AACS', 'ITNA', 'SFLT', 'FLOW', 'XSM', 'SDID', 'CDR', 'NEWF', 'ICDR', 'CLID', 'TRK',
]);

/** Commands that normally expect an argument after a trailing space. */
const TAKES_ARG = new Set([
  'LOGI', 'LD', 'ERR',
  'STAD', 'SDST', 'FWTM', 'BWTM', 'SDTA',
  'LOOP', 'SHLF', 'DISL', 'ENLL', 'UNTT',
  'DISU', 'ENLU', 'DISC', 'DISI', 'ENLC', 'DISS', 'ENLS', 'IDC', 'IDU', 'LBSY', 'LIDL', 'ECNT',
  'LCNT', 'RCNT', 'DSCH', 'ENCH', 'SLFT', 'RLBK', 'DLBK', 'TRCK',
  'TRAC', 'TRAD', 'TRIP',
  'ENL', 'DIS', 'EST', 'RLS', 'DCH', 'TTY', 'TEST', 'PLOG', 'MSGI', 'MSGO', 'MON',
  'STIP', 'PRT', 'NEW', 'CHG', 'OUT', 'INV',
  'TN', 'TYPE', 'ZONE', 'NODE', 'TERMIP', 'DNIP', 'IPDN', 'CARD',
  'KEY', 'CLS', 'DES', 'FDN', 'HUNT', 'NCOS', 'TGAR', 'CUST', 'EFD', 'EHT', 'FTR', 'CDEN', 'DN',
  'ALOW', 'DENY', 'BYPS',
]);

/**
 * @typedef {{
 *   phase: string,
 *   overlayId: number | null,
 *   overlayMode: 'prompt' | 'dot' | 'oam' | null,
 *   isShellOut: boolean,
 *   promptSpec: { name: string, colon?: boolean, choices?: string[], explain?: string } | null,
 *   overlays: Record<number, any>,
 *   accounts: Array<{ name: string }>,
 * }} CompletionContext
 */

/**
 * Compute longest common prefix (case-insensitive) among non-empty strings.
 * @param {string[]} items
 * @returns {string}
 */
export function longestCommonPrefix(items) {
  if (items.length === 0) return '';
  let prefix = items[0];
  for (let i = 1; i < items.length; i += 1) {
    const cur = items[i];
    let j = 0;
    while (j < prefix.length && j < cur.length && prefix[j].toUpperCase() === cur[j].toUpperCase()) {
      j += 1;
    }
    prefix = prefix.slice(0, j);
    if (!prefix) break;
  }
  return prefix;
}

/**
 * Match typed casing: lowercase if the user typed lowercase letters and no uppercase letters;
 * otherwise uppercase.
 * @param {string} candidate
 * @param {string} typed
 * @returns {string}
 */
function applyTypedCase(candidate, typed) {
  if (typed.length > 0 && /[a-z]/.test(typed) && !/[A-Z]/.test(typed)) {
    return candidate.toLowerCase();
  }
  return candidate;
}

/**
 * Split a line buffer into completed leading tokens + the current token being edited.
 * @param {string} line
 * @returns {{ prevTokens: string[], currentToken: string, prefixBeforeToken: string }}
 */
function splitLineForCompletion(line) {
  const trailingSpace = /\s$/.test(line);
  if (trailingSpace) {
    const prevTokens = line.trim() ? line.trim().split(/\s+/).map((t) => t.toUpperCase()) : [];
    return { prevTokens, currentToken: '', prefixBeforeToken: line };
  }
  const match = line.match(/^(.*?)(\S*)$/);
  const prefixBeforeToken = match ? match[1] : '';
  const currentToken = match ? match[2] : '';
  const prevTokens = prefixBeforeToken.trim()
    ? prefixBeforeToken.trim().split(/\s+/).map((t) => t.toUpperCase())
    : [];
  return { prevTokens, currentToken, prefixBeforeToken };
}

/**
 * Determine candidate tokens for the current cursor position in `lineBuffer`.
 * @param {string} lineBuffer
 * @param {CompletionContext} ctx
 * @returns {{ candidates: string[], trailingSpaceOnUnique?: boolean }}
 */
export function getCandidatesForLine(lineBuffer, ctx) {
  const { prevTokens, currentToken } = splitLineForCompletion(lineBuffer);
  const pos = prevTokens.length;
  const first = prevTokens[0] || '';
  const second = prevTokens[1] || '';

  // Never complete passwords or locked ports
  if (ctx.phase === 'PASSWORD' || ctx.phase === 'LOCKED') {
    return { candidates: [] };
  }

  // IDLE login prompt
  if (ctx.phase === 'IDLE') {
    if (pos === 0) return { candidates: ['LOGI'], trailingSpaceOnUnique: true };
    if (pos === 1 && first === 'LOGI') {
      return { candidates: ctx.accounts.map((a) => a.name.toUpperCase()), trailingSpaceOnUnique: false };
    }
    return { candidates: [] };
  }

  // Bare USERID? prompt
  if (ctx.phase === 'USERID') {
    if (pos === 0) {
      return { candidates: ctx.accounts.map((a) => a.name.toUpperCase()), trailingSpaceOnUnique: false };
    }
    return { candidates: [] };
  }

  // Loader prompt (>) or `!` shell-out
  if (ctx.phase === 'LOADER' || (ctx.phase === 'OVERLAY' && ctx.isShellOut)) {
    if (pos === 0) {
      const cmds = ctx.isShellOut ? ['WHO', 'ERR'] : ['LD', 'WHO', 'ERR', 'LOGO'];
      return { candidates: cmds };
    }
    if (pos === 1 && first === 'LD' && !ctx.isShellOut) {
      const ids = Object.keys(ctx.overlays)
        .map(Number)
        .sort((a, b) => a - b)
        .map(String);
      return { candidates: ids, trailingSpaceOnUnique: false };
    }
    if (pos === 1 && first === 'ERR') {
      return { candidates: Object.keys(ERRORS).sort(), trailingSpaceOnUnique: false };
    }
    return { candidates: [] };
  }

  if (ctx.phase !== 'OVERLAY' || ctx.overlayId === null) {
    return { candidates: [] };
  }

  // Dot & OAM command overlays
  if (ctx.overlayMode === 'dot' || ctx.overlayMode === 'oam') {
    switch (ctx.overlayId) {
      case 2:
        if (pos === 0) return { candidates: ['TTAD', 'STAD', 'TDST', 'SDST', 'FWTM', 'BWTM', 'TDTA', 'SDTA'] };
        if (pos === 1 && first === 'SDST') return { candidates: ['ON', 'OFF'], trailingSpaceOnUnique: false };
        return { candidates: [] };
      case 30:
        if (pos === 0) return { candidates: ['STAT', 'LOOP', 'SHLF', 'DISL', 'ENLL', 'LDIS', 'LENL', 'UNTT', 'END'] };
        if (pos === 1 && first === 'LOOP') return { candidates: ['ALL'], trailingSpaceOnUnique: false };
        return { candidates: [] };
      case 32:
        if (pos === 0) {
          return {
            candidates: [
              'STAT', 'DISU', 'ENLU', 'DISC', 'DISI', 'ENLC',
              'DISL', 'ENLL', 'DISS', 'ENLS', 'IDC', 'IDU',
              'LDIS', 'LBSY', 'LIDL', 'ECNT',
            ],
          };
        }
        if (pos === 1 && first === 'ECNT') return { candidates: ['CARD', 'ZONE', 'NODE'], trailingSpaceOnUnique: true };
        return { candidates: [] };
      case 37:
        if (pos === 0) return { candidates: ['STAT', 'ENL', 'DIS', 'TTY'] };
        if (pos === 1) {
          if (first === 'STAT') return { candidates: ['TTY', 'SDI', 'IOD'], trailingSpaceOnUnique: false };
          if (first === 'ENL' || first === 'DIS') return { candidates: ['TTY'], trailingSpaceOnUnique: true };
        }
        return { candidates: [] };
      case 43:
        if (pos === 0) return { candidates: ['EDD', 'DAT', 'BKO', 'RES', 'SWP'], trailingSpaceOnUnique: false };
        if (pos === 1 && first === 'EDD') return { candidates: ['CLR', 'NBK'], trailingSpaceOnUnique: false };
        return { candidates: [] };
      case 45:
        if (pos === 0) return { candidates: ['STAT', 'TEST', 'LOOP', 'ENL', 'DIS', 'AUD'] };
        if (pos === 1 && (first === 'TEST' || first === 'LOOP')) return { candidates: ['ALL'], trailingSpaceOnUnique: false };
        return { candidates: [] };
      case 48:
        if (pos === 0) return { candidates: ['STAT'], trailingSpaceOnUnique: true };
        if (pos === 1 && first === 'STAT') return { candidates: ['ELAN'], trailingSpaceOnUnique: false };
        return { candidates: [] };
      case 60:
        if (pos === 0) {
          return {
            candidates: ['STAT', 'LCNT', 'RCNT', 'DISL', 'ENLL', 'DSCH', 'ENCH', 'SSCK', 'ENL', 'DIS', 'TRCK', 'SLFT', 'RLBK', 'DLBK'],
          };
        }
        if (pos === 1) {
          if (first === 'ENL' || first === 'DIS') return { candidates: ['CC'], trailingSpaceOnUnique: false };
          if (first === 'TRCK') return { candidates: ['PCK', 'SCLK', 'FRUN'], trailingSpaceOnUnique: false };
        }
        return { candidates: [] };
      case 80:
        return pos === 0 ? { candidates: ['TRAC', 'TRAD', 'TRIP'], trailingSpaceOnUnique: true } : { candidates: [] };
      case 96:
        if (pos === 0) return { candidates: ['STAT', 'ENL', 'DIS', 'EST', 'RLS', 'PLOG'], trailingSpaceOnUnique: true };
        if (pos === 1) {
          if (first === 'STAT') return { candidates: ['DCH', 'MON'], trailingSpaceOnUnique: false };
          if (first === 'ENL' || first === 'DIS') return { candidates: ['DCH', 'MSGI', 'MSGO', 'MON'], trailingSpaceOnUnique: true };
          return { candidates: ['DCH'], trailingSpaceOnUnique: true };
        }
        if (pos === 2 && second === 'MON' && (first === 'ENL' || first === 'DIS')) {
          return { candidates: ['TTY', 'LOG', 'ALL'], trailingSpaceOnUnique: false };
        }
        return { candidates: [] };
      case 117:
        if (pos === 0) return { candidates: ['STIP', 'PRT', 'NEW', 'CHG', 'OUT', 'STAT', 'ENL', 'DIS', 'PLOG', 'INV'], trailingSpaceOnUnique: true };
        if (pos === 1) {
          if (first === 'STIP') return { candidates: ['TN', 'TYPE', 'ZONE', 'NODE', 'TERMIP'], trailingSpaceOnUnique: true };
          if (first === 'PRT') return { candidates: ['DNIP', 'IPDN', 'ZONE', 'HOST', 'ELNK', 'SIP'] };
          if (first === 'NEW' || first === 'CHG' || first === 'OUT') return { candidates: ['ZONE', 'SIP'], trailingSpaceOnUnique: true };
          if (first === 'STAT') return { candidates: ['SS', 'SERV', 'HOST', 'IPMG', 'ISET', 'SIP'] };
          if (first === 'ENL' || first === 'DIS') return { candidates: ['SIP', 'SIPT'], trailingSpaceOnUnique: false };
          if (first === 'PLOG') return { candidates: ['SIP'], trailingSpaceOnUnique: false };
          if (first === 'INV') return { candidates: ['GENERATE', 'PRT'], trailingSpaceOnUnique: true };
        }
        if (pos === 2) {
          if (first === 'PRT' && (second === 'ZONE' || second === 'SIP')) return { candidates: ['ALL'], trailingSpaceOnUnique: false };
          if (first === 'STAT' && second === 'ISET') return { candidates: ['ALL'], trailingSpaceOnUnique: false };
          if (first === 'INV' && (second === 'GENERATE' || second === 'PRT')) return { candidates: ['SETS'], trailingSpaceOnUnique: false };
        }
        return { candidates: [] };
      case 135:
        if (pos === 0) return { candidates: ['STAT', 'SCPU', 'SWACT', 'SPLIT', 'JOIN', 'TEST', 'MIDN'] };
        if (pos === 1 && first === 'STAT') return { candidates: ['CPU', 'HEALTH', 'MEM'], trailingSpaceOnUnique: false };
        if (pos === 1 && first === 'TEST') return { candidates: ['CPU'], trailingSpaceOnUnique: false };
        return { candidates: [] };
      case 137:
        if (pos === 0) return { candidates: ['STAT'] };
        if (pos === 1 && first === 'STAT') return { candidates: ['ELNK', 'HOST'], trailingSpaceOnUnique: false };
        return { candidates: [] };
      default:
        return { candidates: [] };
    }
  }

  // Prompt-driven overlays
  const spec = ctx.promptSpec;
  if (!spec) return { candidates: [] };
  const promptName = spec.name.toUpperCase();

  // Explicit prompt choices (REQ:, TYPE:, FEAT, TRAN, etc.)
  if (spec.choices && spec.choices.length > 0 && pos === 0) {
    return { candidates: spec.choices, trailingSpaceOnUnique: false };
  }

  if (promptName === 'TYPE' && pos === 0) {
    if (ctx.overlayId === 11) return { candidates: LD11_SET_TYPES, trailingSpaceOnUnique: false };
    if (ctx.overlayId === 10) return { candidates: ['500'], trailingSpaceOnUnique: false };
  }

  if (promptName === 'NEWTYP' && pos === 0) {
    return { candidates: LD11_IP_TYPES, trailingSpaceOnUnique: false };
  }

  if (YES_NO_PROMPTS.has(promptName) && pos === 0) {
    return { candidates: ['YES', 'NO'], trailingSpaceOnUnique: false };
  }

  if (promptName === 'CPND' && pos === 0) {
    return { candidates: ['NEW'], trailingSpaceOnUnique: false };
  }

  if (promptName === 'DISPLAY_FMT' && pos === 0) {
    return { candidates: ['FIRST,LAST', 'LAST,FIRST'], trailingSpaceOnUnique: false };
  }

  if (promptName === 'CLS') {
    if (ctx.overlayId === 12) return { candidates: CONSOLE_CLS_TOKENS, trailingSpaceOnUnique: true };
    return { candidates: CLS_TOKENS, trailingSpaceOnUnique: true };
  }

  if (promptName === 'KEY' && pos === 1) {
    if (ctx.overlayId === 12) return { candidates: CONSOLE_KEY_FEATURES };
    return { candidates: KEY_FEATURES };
  }

  if (promptName === 'CODE' && ctx.overlayId === 49 && pos === 0) {
    return { candidates: ['ALOW', 'DENY', 'BYPS'], trailingSpaceOnUnique: true };
  }

  if (promptName === 'FTR' && pos === 0) {
    return { candidates: ANALOG_FTR_TOKENS };
  }

  if (promptName === 'ITEM') {
    if (pos === 0) {
      return {
        candidates: ctx.overlayId === 10 ? LD10_ITEM_FIELDS : LD11_ITEM_FIELDS,
        trailingSpaceOnUnique: true,
      };
    }
    if (first === 'CLS') return { candidates: CLS_TOKENS, trailingSpaceOnUnique: true };
    if (first === 'KEY' && pos === 2) return { candidates: KEY_FEATURES };
    if (first === 'FTR' && pos === 1) return { candidates: ANALOG_FTR_TOKENS };
    if ((first === 'LDN' || first === 'AACS' || first === 'ITNA' || first === 'SFLT') && pos === 1) {
      return { candidates: ['YES', 'NO'], trailingSpaceOnUnique: false };
    }
    return { candidates: [] };
  }

  if (promptName === 'ADAN') {
    if (pos === 0) return { candidates: ['NEW', 'CHG', 'OUT'], trailingSpaceOnUnique: true };
    if (pos === 1) return { candidates: ['TTY', 'DCH'], trailingSpaceOnUnique: true };
    return { candidates: [] };
  }

  if (promptName === 'FEAT' && pos === 0) {
    if (ctx.overlayId === 57) return { candidates: ['CFW', 'GHD', 'PRK', 'DND', 'MWA', 'PUA', 'RLT', 'SCU'], trailingSpaceOnUnique: false };
    if (ctx.overlayId === 81) return { candidates: [...LD11_SET_TYPES, ...CLS_TOKENS, ...KEY_FEATURES], trailingSpaceOnUnique: false };
  }

  if (promptName === 'TKTP' && pos === 0) {
    return { candidates: ['DID', 'COT', 'TIE', 'WAT'], trailingSpaceOnUnique: false };
  }

  if (promptName === 'ICOG' && pos === 0) {
    return { candidates: ['IAO', 'OGT', 'ICT'], trailingSpaceOnUnique: false };
  }

  if (promptName === 'SRCH' && pos === 0) {
    return { candidates: ['LIN', 'RRB'], trailingSpaceOnUnique: false };
  }

  if (promptName === 'CDEN' && pos === 0) {
    return { candidates: ['4D', '8D', 'DD', 'SD'], trailingSpaceOnUnique: false };
  }

  // Silence unused variable warning when currentToken is inspected by caller
  void currentToken;
  return { candidates: [] };
}

/**
 * Resolve a Tab keypress against the current line buffer and session context.
 *
 * Returns one of:
 * - `{ action: 'none' }` — no matching completions
 * - `{ action: 'append', nextLine: string, appended: string }` — uniquely completed or extended common prefix
 * - `{ action: 'list', matches: string[] }` — multiple matches with no longer common prefix to auto-insert
 *
 * @param {string} lineBuffer
 * @param {CompletionContext} ctx
 * @returns {{ action: 'none' } | { action: 'append', nextLine: string, appended: string } | { action: 'list', matches: string[] }}
 */
export function resolveTabCompletion(lineBuffer, ctx) {
  const { currentToken, prefixBeforeToken } = splitLineForCompletion(lineBuffer);
  const { candidates, trailingSpaceOnUnique } = getCandidatesForLine(lineBuffer, ctx);
  if (!candidates || candidates.length === 0) {
    return { action: 'none' };
  }

  const upperToken = currentToken.toUpperCase();
  const matches = [...new Set(candidates)].filter((c) => c.toUpperCase().startsWith(upperToken));

  if (matches.length === 0) {
    return { action: 'none' };
  }

  if (matches.length === 1) {
    const match = matches[0];
    const shouldAddSpace = trailingSpaceOnUnique !== undefined
      ? trailingSpaceOnUnique
      : TAKES_ARG.has(match.toUpperCase());
    const formatted = applyTypedCase(match, currentToken) + (shouldAddSpace ? ' ' : '');
    const nextLine = prefixBeforeToken + formatted;
    if (nextLine === lineBuffer) {
      return { action: 'none' };
    }
    const appended = formatted.slice(currentToken.length);
    return { action: 'append', nextLine, appended };
  }

  const lcp = longestCommonPrefix(matches);
  if (lcp.length > currentToken.length) {
    const formatted = applyTypedCase(lcp, currentToken);
    const nextLine = prefixBeforeToken + formatted;
    const appended = formatted.slice(currentToken.length);
    return { action: 'append', nextLine, appended };
  }

  return { action: 'list', matches };
}

/**
 * Format multiple completion candidates into wrapped lines (~76 chars wide).
 * @param {string[]} matches
 * @param {number} [maxWidth=76]
 * @returns {string[]}
 */
export function formatCompletionList(matches, maxWidth = 76) {
  /** @type {string[]} */
  const lines = [];
  let current = '';
  for (const m of matches) {
    if (!current) {
      current = m;
    } else if (current.length + 2 + m.length <= maxWidth) {
      current += `  ${m}`;
    } else {
      lines.push(current);
      current = m;
    }
  }
  if (current) lines.push(current);
  return lines;
}
