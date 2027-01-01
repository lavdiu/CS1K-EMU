// @ts-check
import { describe, expect, it } from 'vitest';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createPersistence } from '../../src/store/persist.js';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import { LABS } from '../../src/teach/labs/labs.js';
import { createStudyState } from '../../src/teach/study-log.js';
import { XMI_FAULT_CARD, hangupCall, placeCall, toggleIpRegistration, triggerFault } from '../../src/teach/simulate.js';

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
    // ZONE ERL ECL FDN TGAR LDN NCOS RNPG SSU SGRP CLS, then HUNT SCI PLEV DANI AST IAPG MLWU_LANG MLNG DNDR
    session.input('1\r\r\r\r1\r\r5\r\r\r\rUNR\r\r\r\r\r\r\r\r\r\r0 TRN\r');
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

  it('no guided lab is already complete on a fresh database', () => {
    const { store, persist } = makeEnv();
    expect(LABS.filter((l) => l.phase === 2 || l.phase === 3)).toHaveLength(26);
    for (const lab of LABS) {
      const res = lab.check(store.getState(), persist);
      expect(typeof res.detail).toBe('string');
      expect(res.ok, lab.id).toBe(false);
    }
  });

  it('every station lab (1-8) can be completed by following its steps', () => {
    const enters = (n) => '\r'.repeat(n);
    /** @type {Record<string, string>} */
    const scripts = {
      // DES, CUST, Enter through the 22 prompts KBA..DNDR, key 0, then Enter at CPND and at KEY
      'p2-add-set': `ld 11\rnew\r3904\r4 0 1 6\rNEWUSR\r0\r${enters(22)}0 scr 4220\r\r\r****\r`,
      'p2-change-dn': 'ld 11\rchg\r2616\r4 0 1 5\ryes\rkey 0 scr 4225\r\r****\r',
      'p2-add-key': 'ld 11\rchg\r2616\r4 0 1 4\ryes\rkey 2 prk\r\r****\r',
      'p2-voicemail': 'ld 11\rchg\r3904\r4 0 1 3\ryes\rfdn 5555\rhunt 5555\rcls mwa fna hta\rkey 16 mwk 5555\r\r****\r',
      'p2-rename-cpnd': 'ld 95\rchg\rname\r0\r\r4203\rCarol,White\r\r\r\r****\r',
      'p2-move-set': 'ld 11\rmov\r3904\r4 0 2 0\r4 0 2 5\r****\r',
      'p2-remove-set': 'ld 10\rout\r500\r4 0 3 2\r****\r',
      'p2-enable-set': 'ld 32\renlu 4 0 2 2\r****\r',
    };
    for (const [id, script] of Object.entries(scripts)) {
      const lab = LABS.find((l) => l.id === id);
      expect(lab, id).toBeDefined();
      const { store, persist, session } = makeEnv();
      session.input(script);
      // Done but not saved: the lab must still ask for the data dump.
      expect(lab?.check(store.getState(), persist).ok, `${id} before EDD`).toBe(false);
      session.input('ld 43\redd\r****\r');
      expect(lab?.check(store.getState(), persist), `${id} after EDD`).toMatchObject({ ok: true });
    }
  });

  it('the maintenance labs (9-12) follow the injected fault and can be completed', () => {
    const lab = (id) => /** @type {NonNullable<ReturnType<typeof LABS.find>>} */ (LABS.find((l) => l.id === id));

    /** @param {...string} commands */
    const typed = (...commands) => ({ ...createStudyState(), commands });

    // 9: PRI loop and D-channel
    let env = makeEnv();
    triggerFault(env, 'DTA021');
    expect(env.takeOut()).toContain('DTA021 12');
    expect(lab('p3-pri-restore').check(env.store.getState()).ok).toBe(false);
    env.session.input('ld 60\renll 12\r****\rld 96\renl dch 5\rest dch 5\r****\r');
    expect(lab('p3-pri-restore').check(env.store.getState()).ok, 'no commands typed').toBe(false);
    expect(lab('p3-pri-restore').check(env.store.getState(), env.persist, typed('60:ENLL 12', '96:EST DCH 5')).ok).toBe(true);

    // 10: the card named in the XMI001 line is the one the lab asks to recover
    env = makeEnv();
    triggerFault(env, 'XMI001');
    const [l, s, c] = XMI_FAULT_CARD;
    expect(env.takeOut()).toContain(`XMI001 ${l} ${s} ${c} XUT`);
    expect(lab('p3-card-recover').check(env.store.getState()).ok).toBe(false);
    env.session.input(`ld 32\renlc ${l} ${s} ${c}\r****\r`);
    expect(lab('p3-card-recover').check(env.store.getState(), env.persist, typed(`32:ENLC ${l} ${s} ${c}`)).ok).toBe(true);

    // 11: a simulated call shows in LD 80 and is not a database change
    env = makeEnv();
    expect(placeCall(env.store, '004 0 01 00', '004 0 01 01')).toEqual({ ok: true });
    expect(placeCall(env.store, '004 0 01 00', '004 0 01 03').ok).toBe(false);
    expect(env.persist.hasUnsavedChanges(env.store.getState())).toBe(false);
    env.takeOut();
    env.session.input('ld 80\rtrac 4 0 1 0\r');
    expect(env.takeOut()).toContain('ACTIVE TN 004 0 01 00');
    expect(lab('p3-call-trace').check(env.store.getState()).ok, 'call not traced').toBe(false);
    expect(lab('p3-call-trace').check(env.store.getState(), env.persist, typed('80:TRAC 4 0 1 0')).ok).toBe(true);
    // Saving during a call must not leave the sets busy after a reload.
    env.session.input('****\rld 43\redd\r****\r');
    expect(env.persist.reloadFromSaved().terminals['004 0 01 00'].status).toBe('IDLE');
    expect(hangupCall(env.store, env.store.getState().activeCalls[0].id)).toBe(true);
    expect(env.store.getState().terminals['004 0 01 01'].status).toBe('IDLE');

    // 12: IP phone registration
    env = makeEnv();
    expect(toggleIpRegistration(env.store, '096 0 00 03')).toBe(true);
    expect(toggleIpRegistration(env.store, '004 0 01 00')).toBe(false);
    expect(lab('p3-ip-verify').check(env.store.getState()).ok, 'not verified in LD 117').toBe(false);
    expect(lab('p3-ip-verify').check(env.store.getState(), env.persist, typed('117:STIP TN 96 0 0 3', '117:PRT ZONE ALL')).ok).toBe(true);
  });
});
