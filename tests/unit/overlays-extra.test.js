// @ts-check
import { describe, expect, it } from 'vitest';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import { resolveTabCompletion } from '../../src/engine/complete.js';

function makeLoggedInSession() {
  const store = createStore(createSeedState());
  let out = '';
  const session = createSession({
    store,
    clock: { now: () => new Date(2026, 11, 28, 12, 0, 0).getTime() },
    write: (t) => { out += t; },
    overlays: OVERLAYS,
    delegateLinked,
  });
  session.input('logi admin1\r0000\r');
  out = '';
  return { store, session, getOut: () => out, clearOut: () => { out = ''; } };
}

describe('Extended CS 1000 Overlays (LD 12, 18 GHT, 37, 45, 49, 56, 73, 93)', () => {
  it('supports LD 12 Attendant Console NEW/CHG/PRT/OUT and LD 20 console printing', () => {
    const { store, session, getOut, clearOut } = makeLoggedInSession();

    // Seeded console prints in LD 12 and LD 20
    session.input('ld 12\rprt\r2250\r\r');
    expect(getOut()).toContain('ATT1');
    expect(getOut()).toContain('ANUM 1');

    // Provision a second M2250 console on 4 0 2 8 / 4 0 2 9
    session.input('new\r2250\r4 0 2 8\r4 0 2 9\r0\rATT2\r2\r4001\rCNDA NITE\r02 DCW\r03 MTM\r\r');
    const created = store.getState().consoles?.['004 0 02 08'];
    expect(created).toBeDefined();
    expect(created?.des).toBe('ATT2');
    expect(created?.anum).toBe(2);
    expect(created?.nightMode).toBe(true);
    expect(created?.keys[2]?.feat).toBe('DCW');

    // Delete it cleanly
    session.input('out\r2250\r4 0 2 8\r****\r');
    expect(store.getState().consoles?.['004 0 02 08']).toBeUndefined();

    // Verify LD 20 PRT TYPE 2250 prints remaining console
    clearOut();
    session.input('ld 20\rprt\r2250\r\r\r\r\r****\r');
    expect(getOut()).toContain('004 0 02 04');
    expect(session.getState().phase).toBe('LOADER');
  });

  it('supports LD 18 TYPE GHT Group Hunt lists and LD 20 PRT GHT', () => {
    const { store, session, getOut, clearOut } = makeLoggedInSession();

    session.input('ld 18\rnew\rght\r0002\r0\r4\r6\r4910\rLIN\r0 4204\r1 4205\r\r****\r');
    const gh = store.getState().groupHunts?.['0002'];
    expect(gh).toBeDefined();
    expect(gh?.pldn).toBe('4910');
    expect(gh?.htyp).toBe('LIN');
    expect(gh?.members['0']).toBe('4204');
    expect(gh?.members['1']).toBe('4205');

    clearOut();
    session.input('ld 20\rprt\rght\r0002\r****\r');
    expect(getOut()).toContain('GHLN 0002');
    expect(getOut()).toContain('STOR 0 4204');
  });

  it('supports LD 37 (IOD000) TTY diagnostics and protects active TTY 0', () => {
    const { store, session, getOut, clearOut } = makeLoggedInSession();

    session.input('ld 37\rstat\r');
    expect(getOut()).toContain('IOD000');
    expect(getOut()).toContain('TTY  0 : ENBL');

    // Cannot disable active TTY 0
    clearOut();
    session.input('dis tty 0\r');
    expect(getOut()).toContain('IOD004');
    expect(store.getState().ttyPorts?.[0]?.enabled).toBe(true);

    // Enable disabled TTY 1 and run serial test on TTY 0
    session.input('enl tty 1\r');
    expect(store.getState().ttyPorts?.[1]?.enabled).toBe(true);

    clearOut();
    session.input('tty 0\r****\r');
    expect(getOut()).toContain('ABCDEFGHIJKLM');
    expect(session.getState().phase).toBe('LOADER');
  });

  it('supports LD 45 (BSD000) background signaling tests and scheduling toggle', () => {
    const { store, session, getOut } = makeLoggedInSession();

    session.input('ld 45\rstat\rtest\raud\rdis\r****\r');
    expect(getOut()).toContain('BSD000');
    expect(getOut()).toContain('INTERLOOP TEST START');
    expect(getOut()).toContain('AUD000');
    expect(store.getState().diagnostics?.bsdEnabled).toBe(false);
  });

  it('supports LD 49 (DGT000) FCR toll-block trees and IDC incoming digit conversion', () => {
    const { store, session, getOut } = makeLoggedInSession();

    session.input('ld 49\rnew\rfcr\r0\r5\rALOW\rDENY 1900\rDENY 011\r\r');
    const fcr = store.getState().fcrTrees?.[5];
    expect(fcr?.init).toBe('ALOW');
    expect(fcr?.deny).toEqual(['1900', '011']);

    session.input('chg\ridc\r0\r1\r5550105 4205\r\rprt\ridc\r0\r1\r****\r');
    expect(getOut()).toContain('DGT000');
    expect(store.getState().idcTrees?.[1]?.entries['5550105']).toBe('4205');
  });

  it('supports LD 56 (FTC/DTAD), LD 73 (DDB/PRI2 SYTI) + LD 60 Clock Controller, and LD 93 (MTS)', () => {
    const { store, session, getOut } = makeLoggedInSession();

    // LD 56 FTC & DTAD
    session.input('ld 56\rnew\rftc\r2\rUK_TONES\r68\r1\rchg\rdtad\r8\rSRC2\r\r****\r');
    expect(store.getState().ftcTables?.[2]?.xton).toBe(68);
    expect(store.getState().dtadRules?.['8']).toBe('SRC2');

    // LD 73 DDB + PRI2 SYTI
    session.input('ld 73\rchg\rddb\r12\r\r15\r12\r100\rprt\rpri2\rsyti\r****\r');
    expect(store.getState().clockConfig?.ralm).toBe(15);
    expect(store.getState().clockConfig?.slip).toBe(100);

    // LD 60 Clock Controller commands
    session.input('ld 60\rssck\rtrck frun\rtrck pck\r****\r');
    expect(getOut()).toContain('CLOCK CONTROLLER');
    expect(store.getState().clockConfig?.tracking).toBe('PCK');
    expect(store.getState().clockConfig?.mode).toBe('LOCKED');

    // LD 93 Multi-Tenant Service
    session.input('ld 93\rnew\rten\r0\r3\rBRANCH_C\r4301\r1 3\r****\r');
    const ten3 = store.getState().tenants?.[3];
    expect(ten3?.des).toBe('BRANCH_C');
    expect(ten3?.accs).toEqual([1, 3]);
    expect(session.getState().phase).toBe('LOADER');
  });

  it('resolves Tab-completions for newly added overlays and LD 60 clock commands', () => {
    const res37 = resolveTabCompletion('en', {
      phase: 'OVERLAY',
      overlayId: 37,
      overlayMode: 'dot',
      isShellOut: false,
      promptSpec: null,
      overlays: OVERLAYS,
      accounts: [],
    });
    expect(res37).toEqual({ action: 'append', nextLine: 'enl ', appended: 'l ' });

    const res60 = resolveTabCompletion('trck p', {
      phase: 'OVERLAY',
      overlayId: 60,
      overlayMode: 'dot',
      isShellOut: false,
      promptSpec: null,
      overlays: OVERLAYS,
      accounts: [],
    });
    expect(res60).toEqual({ action: 'append', nextLine: 'trck pck', appended: 'ck' });
  });
});
