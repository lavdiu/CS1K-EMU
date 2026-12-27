// @ts-check
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { runTranscriptFile } from '../harness.js';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createPersistence } from '../../src/store/persist.js';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

function makeLoggedIn(clockStart = new Date(2026, 11, 27, 10, 0, 0).getTime()) {
  let now = clockStart;
  const storage = createMemoryStorage();
  const persist = createPersistence({ storage });
  const { work } = persist.load();
  const store = createStore(work);
  let out = '';

  const session = createSession({
    store,
    clock: { now: () => now },
    write: (t) => { out += t; },
    overlays: OVERLAYS,
    delegateLinked,
    onEdd: (s) => persist.commitEdd(s),
    lockDurationMs: 60_000,
  });

  session.input('logi admin1\r0000\r');
  out = '';
  return {
    store,
    persist,
    session,
    advanceMs: (ms) => { now += ms; },
    takeOut: () => {
      const res = out;
      out = '';
      return res;
    },
  };
}

describe('Phase 1 golden transcripts', () => {
  it('matches LD 20 PRT DNB capture', () => {
    const { actual, expected } = runTranscriptFile(resolve('tests/transcripts/ld20-dnb-luvu.txt'));
    expect(actual).toBe(expected);
  });

  it('matches LD 43 DAT and EDD capture', () => {
    const { actual, expected } = runTranscriptFile(resolve('tests/transcripts/ld43-edd.txt'));
    expect(actual).toBe(expected);
  });

  it('matches LD 32 STAT, LDIS, and IDC capture', () => {
    const { actual, expected } = runTranscriptFile(resolve('tests/transcripts/ld32-stat.txt'));
    expect(actual).toBe(expected);
  });
});

describe('Phase 1 read-only & maintenance overlays', () => {
  it('prints TNB for digital (3904) and IP (2004P2 -> I2004 VIRTUAL) and LUDN/LUVU in LD 20', () => {
    const { session, takeOut } = makeLoggedIn();
    session.input('ld 20\rprt\rtnb\r4 0 1 1\r\r\r\r');
    const tnb3904 = takeOut();
    expect(tnb3904).toContain('DES  ALICE');
    expect(tnb3904).toContain('TN   004 0 01 01');
    expect(tnb3904).toContain('TYPE 3904');
    expect(tnb3904).toContain('CTYP XDLC');
    expect(tnb3904).toContain('KEY  00 SCR 4201 0     MARP');

    session.input('prt\rtnb\r96 0 0 2\r\r\r\r');
    const tnbIp = takeOut();
    expect(tnbIp).toContain('TN   096 0 00 02  VIRTUAL');
    expect(tnbIp).toContain('TYPE I2004');

    session.input('prt\rludn\r0\r\r');
    const ludn = takeOut();
    expect(ludn).toContain('CUSTOMER 00  - UNUSED DNS:');
    expect(ludn).toContain('4103');

    session.input('luvu\r2616\r\r');
    const luvu = takeOut();
    expect(luvu).toContain('TYPE 2616 TN   004 0 01 06  8D VCE');
  });

  it('runs LD 22 ISS, ISSP, SLT, and PRT ADAN TTY', () => {
    const { session, takeOut } = makeLoggedIn();
    session.input('ld 22\riss\r');
    expect(takeOut()).toContain('VERSION 4121');
    session.input('issp\r');
    expect(takeOut()).toContain('Communication Server 1000E/CP PM');
    session.input('slt\r');
    const slt = takeOut();
    expect(slt).toContain('ANALOGUE TELEPHONES');
    expect(slt).toContain('DIGITAL TELEPHONES');
    expect(slt).toContain('INTERNET TELEPHONES');
    session.input('prt\radan tty\r');
    expect(takeOut()).toContain('ADAN     TTY 0');
  });

  it('handles LD 32 DISU/ENLU/DISC/ENLC and word/NPR errors (no SCH codes)', () => {
    const { store, session, takeOut } = makeLoggedIn();
    session.input('ld 32\r');
    takeOut();

    // Bad hardware addresses emit words or NPR codes
    session.input('stat 8 0 1\r');
    expect(takeOut()).toContain('LOOP UNEQ');
    session.input('stat 4 0 9\r');
    expect(takeOut()).toContain('CARD UNEQ');
    session.input('stat 12\r');
    expect(takeOut()).toContain('NPR301');
    session.input('disc 96 0 0\r');
    expect(takeOut()).toContain('NPR047');

    // Disable card 2 -> cannot ENLU unit 4 0 2 2 until card is enabled
    session.input('disc 4 0 2\r');
    expect(store.getState().hardware.superloops[4].shelves[0].cards[2].enabled).toBe(false);
    session.input('enlu 4 0 2 2\r');
    expect(takeOut()).toContain('CARD DSBL');
    session.input('enlc 4 0 2\r');
    session.input('enlu 4 0 2 2\r');
    expect(store.getState().terminals['004 0 02 02'].status).toBe('IDLE');
  });

  it('persists changes across reload only after LD 43 EDD and sets time in LD 2', () => {
    const { store, persist, session, takeOut } = makeLoggedIn();
    session.input('ld 32\renlu 4 0 3 2\r****\r');
    expect(store.getState().terminals['004 0 03 02'].status).toBe('IDLE');
    expect(persist.hasUnsavedChanges(store.getState())).toBe(true);

    // Simulated reload before EDD drops the change
    const beforeEddReload = persist.reloadFromSaved();
    expect(beforeEddReload.terminals['004 0 03 02'].status).toBe('DSBL');

    // Re-apply and save with LD 43 EDD
    store.replaceState(beforeEddReload);
    session.input('ld 32\renlu 4 0 3 2\r****\rld 43\redd\r****\r');
    expect(persist.hasUnsavedChanges(store.getState())).toBe(false);
    const afterEddReload = persist.reloadFromSaved();
    expect(afterEddReload.terminals['004 0 03 02'].status).toBe('IDLE');

    // LD 2 TTAD / STAD
    session.input('ld 2\rstad 28 12 2026 15 30 00\rttad\r');
    expect(takeOut()).toContain('28 12 2026 15 30');
  });
});

describe('Phase 0 review carry-forward edge cases', () => {
  it('expires lockout automatically after 60 seconds, handles ! + invalid cmd, >1h duration, and bad schemaVersion', () => {
    let now = new Date(2026, 11, 27, 8, 0, 0).getTime();
    const storage = createMemoryStorage();
    const persist = createPersistence({ storage });
    const store = createStore(persist.load().work);
    let out = '';
    const session = createSession({
      store,
      clock: { now: () => now },
      write: (t) => { out += t; },
      overlays: OVERLAYS,
      lockDurationMs: 60_000,
    });

    for (let i = 0; i < 3; i += 1) {
      session.input('logi admin1\rbad\r');
    }
    expect(session.getState().phase).toBe('LOCKED');

    // Advance 61 seconds -> lock clears on next input
    now += 61_000;
    out = '';
    session.input('logi admin1\r0000\r');
    expect(out).toContain('TTY #00 LOGGED IN ADMIN1');

    // ! followed by invalid loader command prints OVL013 and returns to prompt
    out = '';
    session.input('ld 20\r!\rbadcmd\r****\r');
    expect(out).toContain('OVL013');
    expect(out).toContain('REQ: ');

    // Session duration over 1 hour
    now += 65 * 60_000;
    out = '';
    session.input('logo\r');
    expect(out).toContain('SESSION DURATION: 01:05');

    // Reject import with wrong schemaVersion
    expect(persist.importJson(JSON.stringify({ work: { meta: { schemaVersion: 99 } } }))).toBeNull();
  });
});
