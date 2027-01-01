// @ts-check
import { canonicalDbFingerprint } from '../../store/persist.js';

/** @typedef {import('../../store/schema.js').PbxState} PbxState */

/** The same data always gives the same text, whatever order it was entered in. @param {any} value @returns {any} */
function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortKeys(value[k])]));
}

/** @param {PbxState} state @param {(draft: PbxState) => void} [forget] */
function content(state, forget) {
  const copy = structuredClone(state);
  copy.meta = { ...copy.meta, dbSeq: 0, dumps: [] };
  for (const term of Object.values(copy.terminals)) term.date = '';
  forget?.(copy);
  return JSON.stringify(sortKeys(JSON.parse(canonicalDbFingerprint(copy))));
}

/**
 * Whether two databases hold the same configuration. The dump history and the date of the last
 * change on a phone do not count, because every save and every edit moves them.
 * @param {PbxState} a
 * @param {PbxState} b
 * @param {(draft: PbxState) => void} [forget] removes from both copies what is allowed to differ
 */
export function sameDatabase(a, b, forget) {
  return content(a, forget) === content(b, forget);
}
