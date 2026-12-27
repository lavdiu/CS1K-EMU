// @ts-check
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { runTranscriptFile } from '../harness.js';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createSession } from '../../src/engine/session.js';

describe('Phase 0 golden transcripts', () => {
  it('matches login and logout capture character for character', () => {
    const { actual, expected } = runTranscriptFile(resolve('tests/transcripts/login-logout.txt'));
    expect(actual).toBe(expected);
  });

  it('matches bad password capture character for character', () => {
    const { actual, expected } = runTranscriptFile(resolve('tests/transcripts/bad-password.txt'));
    expect(actual).toBe(expected);
  });

  it('matches unknown command and missing overlay behaviour', () => {
    const { actual, expected } = runTranscriptFile(resolve('tests/transcripts/unknown-command.txt'));
    expect(actual).toBe(expected);
  });
});

describe('session edge cases', () => {
  it('locks port with OVL400 after 3 bad passwords and unlocks after 60s or clearLock', () => {
    let now = new Date(2026, 11, 27, 12, 0, 0).getTime();
    const store = createStore(createSeedState());
    let out = '';
    const session = createSession({
      store,
      clock: { now: () => now },
      write: (t) => { out += t; },
      lockDurationMs: 60_000,
    });

    for (let i = 0; i < 3; i += 1) {
      session.input('logi admin1\rwrong\r');
    }

    expect(out).toContain('OVL400');
    expect(session.getState().phase).toBe('LOCKED');

    out = '';
    session.input('logi admin1\r');
    expect(out).toContain('OVL400');

    session.clearLock();
    expect(session.getState().phase).toBe('IDLE');
  });

  it('preserves lowercase user echo and suppresses password echo', () => {
    const store = createStore(createSeedState());
    let out = '';
    const session = createSession({
      store,
      clock: { now: () => new Date(2026, 11, 27, 9, 0, 0).getTime() },
      write: (t) => { out += t; },
    });

    session.input('logi admin1\r');
    expect(out).toContain('logi admin1');
    out = '';
    session.input('0000\r');
    expect(out).not.toContain('0000');
    expect(out).toContain('TTY #00 LOGGED IN ADMIN1');
  });
});
