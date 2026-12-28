// @ts-check
import { describe, expect, it } from 'vitest';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import { resolveTabCompletion } from '../../src/engine/complete.js';

describe('Togglable Tab-to-complete commands', () => {
  it('ignores Tab when disabled and completes commands when enabled', () => {
    const store = createStore(createSeedState());
    let out = '';
    const session = createSession({
      store,
      clock: { now: () => new Date(2026, 11, 28, 10, 0, 0).getTime() },
      write: (t) => { out += t; },
      overlays: OVERLAYS,
      delegateLinked,
      tabComplete: false,
    });

    // Disabled by default: Tab does nothing
    expect(session.isTabCompleteEnabled()).toBe(false);
    session.input('lo\t');
    expect(out).toBe('lo');

    // Enable Tab completion
    session.setTabComplete(true);
    expect(session.isTabCompleteEnabled()).toBe(true);
    session.input('\t');
    expect(out).toBe('logi ');

    // Complete account prefix then finish login
    session.input('ad\t');
    expect(out).toBe('logi admin');
    session.input('1\r');
    expect(session.getState().phase).toBe('PASSWORD');

    // Password phase must never complete or echo Tab
    const beforePassTab = out;
    session.input('\t');
    expect(out).toBe(beforePassTab);

    session.input('0000\r');
    expect(session.getState().phase).toBe('LOADER');

    // Loader completion: unique command
    out = '';
    session.input('w\t\r');
    expect(out).toContain('who\r\n');
    expect(out).toContain('PORT ID');

    // Loader completion: multiple matches print candidates and reprint prompt + buffer
    out = '';
    session.input('l\t');
    expect(out).toContain('LD  LOGO');
    expect(out.endsWith('>l')).toBe(true);
  });

  it('completes prompt choices, LD 32 dot commands, LD 117 OAM commands, and LD 11 ITEM/KEY tokens', () => {
    const store = createStore(createSeedState());
    let out = '';
    const session = createSession({
      store,
      clock: { now: () => new Date(2026, 11, 28, 10, 0, 0).getTime() },
      write: (t) => { out += t; },
      overlays: OVERLAYS,
      delegateLinked,
      tabComplete: true,
    });

    session.input('logi admin1\r0000\r');

    // LD 32 dot commands
    session.input('ld 32\r');
    out = '';
    session.input('dis\t');
    expect(out).toContain('DISC');
    expect(out).toContain('DISI');
    expect(out).toContain('DISU');
    expect(out.endsWith('.dis')).toBe(true);

    out = '';
    session.input('u\t');
    expect(out).toBe('u ');
    session.input('\b\b\b\b\b****\r');

    // LD 117 OAM multi-word completion
    session.input('ld 117\r');
    out = '';
    session.input('sti\t');
    expect(out).toBe('stip ');
    out = '';
    session.input('z\t');
    expect(out).toBe('zone ');
    session.input('\b\b\b\b\b\b\b\b\b\b****\r');

    // LD 11 ECHG ITEM + KEY feature completion
    session.input('ld 11\rchg\r3904\r4 0 1 1\ry\t\r');
    out = '';
    session.input('k\t');
    expect(out).toBe('key ');
    out = '';
    session.input('2 tr\t');
    expect(out).toBe('2 trn');
    session.input('\r\r****\r');
    expect(session.getState().phase).toBe('LOADER');
  });

  it('resolves error code completions after ERR in loader or shell-out', () => {
    const res = resolveTabCompletion('err pri01', {
      phase: 'LOADER',
      overlayId: null,
      overlayMode: null,
      isShellOut: false,
      promptSpec: null,
      overlays: OVERLAYS,
      accounts: [],
    });
    expect(res).toEqual({
      action: 'append',
      nextLine: 'err pri010',
      appended: '0',
    });
  });
});
