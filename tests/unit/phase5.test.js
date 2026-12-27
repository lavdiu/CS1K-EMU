// @ts-check
import { describe, expect, it } from 'vitest';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import { formatTn, parseTn } from '../../src/engine/tn.js';

function makeEnv(profile = 'CS1000E') {
  const store = createStore(createSeedState(/** @type {'CS1000E' | 'OPT11C'} */ (profile)));
  let out = '';
  const session = createSession({
    store,
    clock: { now: () => new Date(2026, 11, 27, 16, 0, 0).getTime() },
    write: (t) => { out += t; },
    overlays: OVERLAYS,
    delegateLinked,
  });
  session.input('logi admin1\r0000\r');
  out = '';
  return {
    store,
    session,
    takeOut: () => {
      const res = out;
      out = '';
      return res;
    },
  };
}

describe('Phase 5 extra overlays (LD 18, 23, 57, 81, 83)', () => {
  it('manages speed call lists in LD 18, ACD queues in LD 23, and FFCs in LD 57', () => {
    const { store, session, takeOut } = makeEnv();

    // LD 18 SSC
    session.input('ld 18\rprt\rssc\r0000\rnew\rssc\r0001\r4\r16\r0001 92125551234\r\r****\r');
    const ld18Out = takeOut();
    expect(ld18Out).toContain('ENTR 0001 95551234');
    expect(store.getState().speedCalls['0001'].entries['0001']).toBe('92125551234');
    expect(session.getState().fidelity).toBe('capture'); // exited via ****

    // LD 23 ACD
    session.input('ld 23\rnew\racd\r0\r5001\r24\r5555\rprt\racd\r0\r5001\r****\r');
    const ld23Out = takeOut();
    expect(ld23Out).toContain('ACD000');
    expect(ld23Out).toContain('ACDN 5001');
    expect(store.getState().acdQueues['5001'].maxp).toBe(24);

    // LD 57 FFC
    session.input('ld 57\rnew\rffc\r0\rPRK\r*75\rprt\rffc\r0\r\r****\r');
    const ld57Out = takeOut();
    expect(ld57Out).toContain('FFC000');
    expect(ld57Out).toContain('FEAT PRK  CODE *75');
    expect(store.getState().ffcs.some((f) => f.feat === 'PRK' && f.code === '*75')).toBe(true);
  });

  it('lists matching stations and DNs in LD 81 and LD 83', () => {
    const { session, takeOut } = makeEnv();

    session.input('ld 81\rcnt\r0\r3904\rlst\r0\r3904\r****\r');
    const ld81Out = takeOut();
    expect(ld81Out).toContain('COUNT =');
    expect(ld81Out).toContain('TYPE 3904');

    session.input('ld 83\rlst\r0\rall\r****\r');
    const ld83Out = takeOut();
    expect(ld83Out).toContain('DN 4200');
    expect(ld83Out).toContain('MARP');
  });

  it('replaces invented *001 codes with SCH0101 on unknown dot commands', () => {
    const { session, takeOut } = makeEnv();
    for (const ld of [30, 48, 60, 80, 96, 135, 137]) {
      session.input(`ld ${ld}\rboguscmd\r****\r`);
      const out = takeOut();
      expect(out).toContain('SCH0101');
    }
  });
});

describe('Phase 5 Option 11C (c u) profile', () => {
  it('parses and formats short c u physical TNs alongside 096 virtual TNs', () => {
    const virtualLoops = new Set([96]);
    const parsed = parseTn('1 6', { virtualLoops, profile: 'OPT11C' });
    expect(parsed).toEqual({ ok: true, l: 0, s: 0, c: 1, u: 6, isShort: true, canonical: '01 06' });
    expect(formatTn({ l: 0, s: 0, c: 1, u: 6, isShort: true })).toBe('01 06');

    const virt = parseTn('96 0 0 0', { virtualLoops, profile: 'OPT11C' });
    expect(virt).toEqual({ ok: true, l: 96, s: 0, c: 0, u: 0, canonical: '096 0 00 00' });
  });

  it('supports Option 11C across LD 22 ISSP, LD 20, LD 32, LD 11, and LD 80', () => {
    const { store, session, takeOut } = makeEnv('OPT11C');

    session.input('ld 22\rissp\r****\r');
    expect(takeOut()).toContain('Meridian 1 Option 11C');

    session.input('ld 20\rprt\rtnb\r1 0\r\r\r\r****\r');
    expect(takeOut()).toContain('TN   01 00');

    session.input('ld 32\rstat 2\rstat 2 2\renlu 2 2\r****\r');
    const ld32Out = takeOut();
    expect(ld32Out).toContain('02 = UNIT 02 = DSBL');
    expect(store.getState().terminals['02 02'].status).toBe('IDLE');

    session.input('ld 11\rnew\r3904\r1 6\rLAB11C\r0\r\r\r\r\r1\r\r5\r\r\r\r\r\rUNR HFA\r\r\r\r\r\r\r\r\r\r\r0 SCR 4260\r\r\r\r****\r');
    expect(store.getState().terminals['01 06'].des).toBe('LAB11C');

    session.input('ld 80\rtrac 1 6\r****\r');
    expect(takeOut()).toContain('IDLE TN 01 06');
  });
});
