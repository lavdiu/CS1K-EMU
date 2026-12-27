// @ts-check
import { readFileSync } from 'node:fs';
import { createSeedState } from '../src/store/seed.js';
import { createStore } from '../src/store/store.js';
import { createSession } from '../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../src/engine/overlays/index.js';

/**
 * Parse a local-time ISO-like string `YYYY-MM-DDTHH:MM:SS` into epoch ms
 * without timezone drift.
 * @param {string} isoLocal
 * @returns {number}
 */
function parseLocalTime(isoLocal) {
  const m = isoLocal.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/);
  if (!m) throw new Error(`Invalid @clock directive: ${isoLocal}`);
  const [, y, mo, d, h, mi, s] = m.map(Number);
  return new Date(y, mo - 1, d, h, mi, s).getTime();
}

/**
 * Replay a golden transcript `.txt` file through `createSession` and return
 * `{ actual, expected, store }` normalized to `\n` line endings for character-exact comparison.
 *
 * Directive lines:
 * - `# @clock YYYY-MM-DDTHH:MM:SS` sets emulated local clock
 * - `# @advance-ms N` advances clock by N ms
 * - `# @banner off|on` toggles login BANR setting on TTY 00
 * - `# ...` comments are ignored
 * - `< <text>` feeds `<text>\r` to `session.input` (use `< ` for bare Enter)
 * - All other non-directive lines form the exact expected terminal stream.
 *
 * @param {string} filePath
 * @param {{ overlays?: Record<number, any>, delegateLinked?: any, onEdd?: (s: any) => void }} [opts]
 * @returns {{ actual: string, expected: string, store: any }}
 */
export function runTranscriptFile(filePath, opts = {}) {
  const raw = readFileSync(filePath, 'utf8');
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  if (lines.length && lines[lines.length - 1] === '') lines.pop();

  let clockMs = parseLocalTime('2026-12-27T09:21:00');
  const seed = createSeedState();
  const store = createStore(seed);
  let output = '';

  const session = createSession({
    store,
    clock: { now: () => clockMs },
    write: (text) => {
      output += text;
    },
    overlays: opts.overlays ?? OVERLAYS,
    delegateLinked: opts.delegateLinked ?? delegateLinked,
    onEdd: opts.onEdd,
  });

  /** @type {string[]} */
  const expectedParts = [];

  for (const line of lines) {
    if (line.startsWith('# @clock ')) {
      clockMs = parseLocalTime(line.slice('# @clock '.length));
      continue;
    }
    if (line.startsWith('# @advance-ms ')) {
      clockMs += Number(line.slice('# @advance-ms '.length).trim());
      continue;
    }
    if (line.startsWith('# @banner ')) {
      const val = line.slice('# @banner '.length).trim().toLowerCase();
      store.transact((draft) => {
        draft.ttyPort.bannerEnabled = val === 'on';
      });
      continue;
    }
    if (line.startsWith('#')) {
      continue;
    }
    if (line.startsWith('<')) {
      const payload = line.startsWith('< ') ? line.slice(2) : line.slice(1);
      session.input(`${payload}\r`);
      continue;
    }
    expectedParts.push(line);
  }

  return {
    actual: output.replace(/\r\n/g, '\n'),
    expected: expectedParts.join('\n'),
    store,
  };
}
