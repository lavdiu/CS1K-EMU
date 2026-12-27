// @ts-check
import { describe, expect, it } from 'vitest';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createPersistence } from '../../src/store/persist.js';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import { LABS } from '../../src/teach/labs/labs.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

function makeEnv() {
  const storage = createMemoryStorage();
  const persist = createPersistence({ storage });
  const store = createStore(persist.load().work);
  let out = '';
  const session = createSession({
    store,
    clock: { now: () => new Date(2026, 11, 27, 13, 0, 0).getTime() },
    write: (t) => { out += t; },
    overlays: OVERLAYS,
    delegateLinked,
    onEdd: (s) => persist.commitEdd(s),
  });
  session.input('logi admin1\r0000\r');
  out = '';
  return {
    store,
    persist,
    session,
    takeOut: () => {
      const res = out;
      out = '';
      return res;
    },
  };
}

describe('Phase 2 station MACs and CPND (LD 11, LD 10, LD 95)', () => {
  it('creates, edits with ECHG, moves, copies, and removes a digital set in LD 11 with rule checks', () => {
    const { store, session, takeOut } = makeEnv();
    session.input('ld 11\r');
    expect(takeOut()).toContain('SL1000');

    // Reject invalid set type 1140E (SCH0101)
    session.input('new\r1140E\r');
    expect(takeOut()).toContain('SCH0101');

    // Valid digital NEW on 004 0 01 06
    session.input('3904\r4 0 1 6\r');
    takeOut();
    // Blank DES on NEW -> SCH0617
    session.input('\r');
    expect(takeOut()).toContain('SCH0617');
    // DES CUST AOM KBA DBA FDN TGAR LDN NCOS RNPG SSU XLST SCPW SGRP CLS RCO HUNT LHK LPK PLEV AST IAPG MLWU MLNG DNDR
    session.input('JTEST\r0\r\r\r\r\r1\r\r5\r\r\r\r\r\rUNR HFA MWA\r\r\r\r\r\r\r\r\r\r\r');
    // Invalid KEY 12 on 3904 -> SCH0361
    session.input('12 SCR 4250\r');
    expect(takeOut()).toContain('SCH0361');
    // Invalid NULL mnemonic -> SCH0362
    session.input('0 NULL\r');
    expect(takeOut()).toContain('SCH0362');
    // Program key 0 SCR 4250, finish CPND/VMB/KEY
    session.input('0 SCR 4250\r\r\r\r');
    expect(store.getState().terminals['004 0 01 06'].des).toBe('JTEST');
    expect(store.getState().terminals['004 0 01 06'].keys[0]).toMatchObject({ feat: 'SCR', dn: '4250', marp: true });

    // ECHG YES rejects FWD as CLS (SCH1510) and updates key 21 PRK
    session.input('chg\r3904\r4 0 1 6\ryes\rcls fwd\r');
    expect(takeOut()).toContain('SCH1510');
    session.input('key 21 prk\r\r');
    expect(store.getState().terminals['004 0 01 06'].keys[21]).toEqual({ feat: 'PRK' });

    // MOV to 4 0 1 7 moves MARP and prints SCH5524
    session.input('mov\r3904\r4 0 1 6\r4 0 1 7\r');
    const movOut = takeOut();
    expect(movOut).toContain('SCH5524');
    expect(store.getState().terminals['004 0 01 06']).toBeUndefined();
    expect(store.getState().terminals['004 0 01 07'].des).toBe('JTEST');

    // OUT removes 4 0 1 7
    session.input('out\r3904\r4 0 1 7\r');
    expect(store.getState().terminals['004 0 01 07']).toBeUndefined();
  });

  it('enforces IP virtual superloop rules (SCH1966/1967/1968/1550) and CHGTYP', () => {
    const { store, session, takeOut } = makeEnv();
    session.input('ld 11\rnew\r1140\r4 0 1 7\r');
    expect(takeOut()).toContain('SCH1966');

    session.input('96 0 0 4\rIPTEST\r0\r\r\r\r99\r');
    expect(takeOut()).toContain('SCH1550');

    // Walk remaining IP prompts with ZONE 1 (NHTN/KEM skipped when blank) -> KEY 00 TRN rejected (SCH1968)
    session.input('1\r\r\r\r1\r\r5\r\r\r\rUNR\r\r\r\r\r\r\r\r\r0 TRN\r');
    expect(takeOut()).toContain('SCH1968');

    session.input('0 SCR 4310\r\r\r\r');
    expect(store.getState().terminals['096 0 00 04'].type).toBe('1140');

    // CHGTYP 1140 -> 1120
    session.input('chgtyp\r1140\r96 0 0 4\r1120\ryes\r');
    expect(store.getState().terminals['096 0 00 04'].type).toBe('1120');
  });

  it('supports LD 10 analog 500 sets and LD 95 CPND names and linked LD 20 MOV', () => {
    const { store, session, takeOut } = makeEnv();
    session.input('ld 10\rnew\r500\r4 0 3 3\r\rANATST\r0\r\r4110\r\r\r\r\r\r1\r\r3\r\r\r\r\r\rUNR DTN MWA\r\r\r\r\r\rftr fdn 5555\r\r');
    expect(store.getState().terminals['004 0 03 03']).toMatchObject({ type: '500', dn: '4110', marp: true });

    session.input('****\rld 95\rnew\rname\r0\r\r4110\rTest,Analog\r\r\r\r');
    const ld95Out = takeOut();
    expect(ld95Out).toContain('MEM AVAIL:');
    expect(store.getState().customers[0].cpnd.names['4110'].name).toBe('Test,Analog');

    // Linked LD 20 -> MOV
    session.input('****\rld 20\rmov\r3904\r4 0 1 3\r4 0 1 8\r****\r');
    expect(store.getState().terminals['004 0 01 03']).toBeUndefined();
    expect(store.getState().terminals['004 0 01 08'].des).toBe('CAROL');
  });

  it('verifies all 12 guided labs have valid check functions', () => {
    const seed = createSeedState();
    for (const lab of LABS) {
      const res = lab.check(seed, true);
      expect(typeof res.passed).toBe('boolean');
      expect(typeof res.progress).toBe('string');
    }

    // Complete Lab 8 (enable 004 0 02 02 and save via EDD)
    const { store, persist, session } = makeEnv();
    session.input('ld 32\renlu 4 0 2 2\r****\rld 43\redd\r****\r');
    const lab8 = LABS.find((l) => l.id === 'p2-enable-disabled');
    expect(lab8?.check(store.getState(), persist.hasUnsavedChanges(store.getState())).passed).toBe(true);
  });
});
