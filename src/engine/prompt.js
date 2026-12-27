// @ts-check

/**
 * @typedef {Object} PromptSpec
 * @property {string} name
 * @property {boolean} [colon]
 * @property {boolean} [isReq]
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
  return spec.name.padEnd(5, ' ');
}

/**
 * Resolve a user response against a list of valid choices on a colon prompt.
 * Supports case-insensitive exact match and unambiguous prefix abbreviations.
 * Ambiguous prefixes return up to 3 matches in `SCH0099`.
 * @param {string} rawInput
 * @param {string[]} choices
 * @returns {{ ok: true, value: string } | { ok: false, code: 'SCH0099', line: string }}
 */
export function resolveColonChoice(rawInput, choices) {
  const upper = rawInput.trim().toUpperCase();
  if (!upper) {
    return { ok: false, code: 'SCH0099', line: `SCH0099 ${rawInput}?` };
  }

  const exact = choices.find((c) => c.toUpperCase() === upper);
  if (exact) {
    return { ok: true, value: exact.toUpperCase() };
  }

  // Handle multi-word choices like "CPY 1-32" or "MOV PAIR" cleanly when matching first token/prefix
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
