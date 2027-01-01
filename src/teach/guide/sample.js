// @ts-check
import { createSession } from '../../engine/session.js';
import { OVERLAYS, delegateLinked } from '../../engine/overlays/index.js';
import { createSeedState } from '../../store/seed.js';
import { createStore } from '../../store/store.js';

/**
 * Example sessions for lessons and load pages. Only the typed input is stored; the terminal text
 * comes from replaying that input through the engine on a private copy of the starting database,
 * so an example always shows what the lab prints (minus repeats of the memory header). Nothing here touches the user's data.
 *
 * @typedef {string | [input: string, note: string, maxLines?: number] | { act: (env: SampleEnv) => void, note: string }} SampleStep
 *   Plain input, or input with a note. `maxLines` shortens a long answer. `act` is something that
 *   happens outside the terminal, such as a call; what the switch prints about it is shown.
 * @typedef {{ store: any, session: any, now: Date }} SampleEnv
 * @typedef {Object} Sample
 * @property {string} [title]
 * @property {SampleStep[]} steps Input typed at the `>` prompt, one entry per line.
 * @property {'CS1000E' | 'OPT11C'} [profile]
 * @property {(env: SampleEnv) => void} [setup] Runs after login, before the first step.
 * @property {string[]} [errors] Error codes the example shows on purpose.
 *
 * @typedef {{ text: string, input?: string, note?: string, skipped?: number }} SampleLine
 */

const SAMPLE_TIME = new Date(2026, 11, 27, 11, 0, 0).getTime();

/** @param {number} n @returns {string[]} n bare Enters */
export const enters = (n) => Array(n).fill('');

/**
 * Replay a sample and return its screen lines.
 * @param {Sample} sample
 * @returns {{ lines: SampleLine[], errors: string[], approx: boolean }} `approx`: something on screen is not confirmed
 */
export function runSample({ steps, profile, setup }) {
  const store = createStore(createSeedState(profile));
  let out = '';
  /** @type {string[]} */
  const errors = [];
  const session = createSession({
    store,
    clock: { now: () => SAMPLE_TIME },
    write: (t) => { out += t; },
    overlays: OVERLAYS,
    delegateLinked,
    onCommand: (ev) => { if (ev.error) errors.push(ev.error); },
  });
  session.input('logi admin1\r0000\r');
  const env = { store, session, now: new Date(SAMPLE_TIME) };
  setup?.(env);

  /** @type {SampleLine[]} */
  const lines = [];
  let prompt = '>';
  let headerShown = false;
  let approx = false;
  for (const step of steps) {
    if (typeof step === 'object' && !Array.isArray(step)) {
      out = '';
      step.act(env);
      lines.push({ text: '', note: step.note });
      for (const text of out.replace(/\r/g, '').split('\n').slice(0, -1)) {
        if (text && text !== prompt) lines.push({ text });
      }
      continue;
    }
    const [input, note, maxLines] = typeof step === 'string' ? [step] : step;
    out = '';
    session.input(`${input}\r`);
    approx ||= session.getState().fidelity === 'approx';
    const chunk = out.replace(/\r/g, '').split('\n');
    lines.push({ text: prompt, input, note });
    let answer = chunk.slice(1, -1);
    // The three memory lines come back after every transaction; once per example is enough.
    const at = answer.findIndex((t) => t.startsWith('MEM AVAIL'));
    if (at >= 0) {
      if (headerShown) answer = answer.filter((_, i) => i < at || i > at + 2);
      headerShown = true;
    }
    const shown = maxLines === undefined ? answer : answer.slice(0, maxLines);
    for (const text of shown) lines.push({ text });
    if (shown.length < answer.length) lines.push({ text: '', skipped: answer.length - shown.length });
    prompt = chunk[chunk.length - 1];
  }
  if (prompt.trim()) lines.push({ text: prompt });
  return { lines, errors, approx };
}
