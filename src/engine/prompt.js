// @ts-check

/**
 * @typedef {Object} PromptSpec
 * @property {string} name
 * @property {boolean} [colon]
 * @property {boolean} [isReq]
 * @property {boolean} [allowCount]
 * @property {boolean} [onAbortSave]
 * @property {boolean} [optional]
 * @property {string} [defaultValue]
 * @property {string[]} [choices]
 * @property {string} [error]
 * @property {(val: string, ctx: any) => { ok: true, value: any } | { ok: false, code: string, line?: string }} [parse]
 * @property {'capture' | 'ntp' | 'approx'} fidelity
 * @property {string} [explain]
 */

/**
 * Format a prompt label per CS 1000 rules (reference §2).
 * - Colon prompts (`REQ: `, `TYPE: `) end with `: `.
 * - Non-colon prompts pad the mnemonic to 5 columns (`TN   `, `DES  `, `REQ  `).
 * @param {Pick<PromptSpec, 'name' | 'colon'>} spec
 * @returns {string}
 */
export function formatPromptLabel(spec) {
  if (spec.colon) {
    return `${spec.name}: `;
  }
  // Short mnemonics pad to five columns; longer ones (MLWU_LANG, DISPLAY_FMT) still need a
  // separator so the typed value does not run into the label.
  if (spec.name.endsWith(' ')) return spec.name;
  return spec.name.length >= 5 ? `${spec.name} ` : spec.name.padEnd(5, ' ');
}

/**
 * Resolve a user response against a list of valid choices on a colon prompt.
 * Supports case-insensitive exact match, unambiguous prefix abbreviations,
 * and optional `<MNEMONIC> <count>` (e.g. `NEW 5`, `CPY 2`, `OUT 3`) when `allowCount` is true.
 * Ambiguous prefixes return up to 3 matches in `SCH0099`.
 * @param {string} rawInput
 * @param {string[]} choices
 * @param {{ allowCount?: boolean }} [opts]
 * @returns {{ ok: true, value: string } | { ok: false, code: 'SCH0099', line: string }}
 */
export function resolveColonChoice(rawInput, choices, opts = {}) {
  const upper = rawInput.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!upper) {
    return { ok: false, code: 'SCH0099', line: `SCH0099 ${rawInput}?` };
  }

  const exact = choices.find((c) => c.toUpperCase() === upper);
  if (exact) {
    return { ok: true, value: exact.toUpperCase() };
  }

  // Handle "<VERB> <COUNT>" when allowCount is enabled (e.g. NEW 5, CPY 1, OUT 3)
  if (opts.allowCount) {
    const parts = upper.split(' ');
    if (parts.length === 2 && /^\d+$/.test(parts[1])) {
      const baseChoices = choices.map((c) => c.split(' ')[0].toUpperCase());
      const exactBase = baseChoices.find((c) => c === parts[0]);
      if (exactBase && ['NEW', 'CPY', 'OUT'].includes(exactBase)) {
        return { ok: true, value: `${exactBase} ${Number(parts[1])}` };
      }
      const prefixMatches = [...new Set(baseChoices.filter((c) => c.startsWith(parts[0])))];
      if (prefixMatches.length === 1 && ['NEW', 'CPY', 'OUT'].includes(prefixMatches[0])) {
        return { ok: true, value: `${prefixMatches[0]} ${Number(parts[1])}` };
      }
    }
  }

  // Handle multi-word choices like "MOV PAIR" cleanly
  const matches = choices.filter((c) => c.toUpperCase().startsWith(upper));
  if (matches.length === 1) {
    return { ok: true, value: matches[0].toUpperCase() };
  }
  if (matches.length > 1) {
    return {
      ok: false,
      code: 'SCH0099',
      line: `SCH0099 ${rawInput} : ${matches.slice(0, 3).join(' ')}`,
    };
  }

  return {
    ok: false,
    code: 'SCH0099',
    line: `SCH0099 ${rawInput}?`,
  };
}
