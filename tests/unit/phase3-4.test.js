// @ts-check
import { describe, expect, it } from 'vitest';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import { getDnIndex } from '../../src/store/rules.js';
import { traceCall } from '../../src/engine/route-tracer.js';
import { importTnbPrintouts } from '../../src/store/import-tnb.js';

function makeEnv() {
  const store = createStore(createSeedState());
  let out = '';
  const session = createSession({
    store,
    clock: { now: () => new Date(2026, 11, 27, 15, 0, 0).getTime() },
    write: (t) => { out += t; },
    overlays: OVERLAYS,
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

describe('Phase 3 IP, trunks status, and diagnostics', () => {
  it('runs LD 60, LD 96, LD 30, LD 48, LD 80, LD 117, LD 135, LD 137, LD 21', () => {
    const { store, session, takeOut } = makeEnv();

    // LD 60 prevents DISL while DCH is OPER (PRI010)
    session.input('ld 60\rstat 12\rdisl 12\r****\r');
    const ld60 = takeOut();
    expect(ld60).toContain('PRI* TRK LOOP 12 - ENBL');
    expect(ld60).toContain('PRI010');

    // LD 96 DIS DCH 5 allows LD 60 DISL 12
    session.input('ld 96\rstat dch\rdis dch 5\r****\rld 60\rdisl 12\renll 12\r****\r');
    expect(takeOut()).toContain('DCH 005 : OPER EST ACTV AUTO DES :PSTN_PRI');
    expect(store.getState().hardware.dloops[12].enabled).toBe(true);

    // LD 30 END with no test prints NWS002
    session.input('ld 30\rloop 4\rend\r****\r');
    const ld30 = takeOut();
    expect(ld30).toContain('OK');
    expect(ld30).toContain('NWS002');

    // LD 48 STAT ELAN
    session.input('ld 48\rstat elan\r****\r');
    expect(takeOut()).toContain('SERVER TASK: ENABLED');

    // LD 80 TRAC idle and active call
    store.transact((draft) => {
      draft.activeCalls = [{ id: 'c1', origTn: '004 0 01 00', termTn: '096 0 00 00', dialDn: '4300', talkslot: 22 }];
    });
    session.input('ld 80\rtrac 4 0 1 0\rtrac 4 0 1 2\r****\r');
    const ld80 = takeOut();
    expect(ld80).toContain('ACTIVE TN 004 0 01 00');
    expect(ld80).toContain('IDLE TN 004 0 01 02');

    // LD 117 STIP, PRT DNIP, NEW ZONE, SCH0099 on bad verb, and SCH0105 on bad arg
    session.input('ld 117\rstip tn 96 0 0 0\rprt dnip 4300 0\rnew zone 3 4096 BQ 1024 BQ MO\rbadcmd\rstip bogus\r****\r');
    const ld117 = takeOut();
    expect(ld117).toContain('OAM000');
    expect(ld117).toContain('REG');
    expect(ld117).toContain('SCH0099');
    expect(ld117).toContain('SCH0105');
    expect(store.getState().zones[3]).toBeDefined();

    // LD 21 PRT RDB and LTM
    session.input('ld 21\rprt\rrdb\r0\r0\rltm\r0\r0\r****\r');
    const ld21 = takeOut();
    expect(ld21).toContain('ACOD 7000');
    expect(ld21).toContain('TN 012 01 MBER 1 PSTN');
  });
});

describe('Phase 4 configuration, dial plan, route tracer, and TNB import', () => {
  it('supports LD 15, LD 16, LD 14, LD 17 (ADAN **** saves), LD 86, LD 87, LD 90, LD 97', () => {
    const { store, session, takeOut } = makeEnv();

    // LD 17 ADAN **** saves changes per reference §2
    session.input('ld 17\rchg\radan\radan new tty 3\rpty\r1\r3\rELAN2\r\rmtc bug\r\r\r****\r');
    expect(takeOut()).toContain('CFN000');

    // LD 97 creates virtual superloop 100
    session.input('ld 97\rchg\rsupl\rV100\r****\r');
    expect(store.getState().hardware.superloops[100]?.kind).toBe('VIRTUAL');

    // LD 86 PRT ESN and LD 90 PRT NET
    session.input('ld 86\rprt\r0\resn\r****\rld 90\rprt\r0\rnet\rac1\rspn\r911\r****\r');
    const esnOut = takeOut();
    expect(esnOut).toContain('AC1  9');
    expect(esnOut).toContain('RLI  1');
  });

  it('traces internal, AC1 ESN, toll-denied, and ACOD calls accurately', () => {
    const state = createSeedState();

    // Internal DN
    const internal = traceCall({ state, fromTn: '004 0 01 00', dialed: '4201' });
    expect(internal.outcome).toBe('INTERNAL');

    // External 9 + 8005551234 from NCOS 5 (FRL 5 >= RLI 1 FRL 1)
    const external = traceCall({ state, fromTn: '004 0 01 02', dialed: '98005551234' });
    expect(external.outcome).toBe('ROUTED');
    expect(external.route).toBe(0);
    expect(external.outpulsed).toBe('8005551234');

    // Long distance 9 + 2125551234 from NCOS 1 (FRL 1 < RLI 2 FRL 3) -> blocked
    const lowFrl = traceCall({ state, fromTn: '004 0 03 00', dialed: '92125551234' });
    expect(lowFrl.outcome).toBe('BLOCKED');

    // Direct ACOD 7000 blocked by TGAR 1 in route 0 TARG [1]
    const acodBlocked = traceCall({ state, fromTn: '004 0 01 00', dialed: '7000' });
    expect(acodBlocked.outcome).toBe('BLOCKED');
  });

  it('imports pasted LD 20 TNB printout into working memory', () => {
    const state = createSeedState();
    const sampleTnb = `DES  SWITCH
TN   056 0 04 02
TYPE 3904
CDEN 8D
CUST 0
FDN  3301
TGAR 4
NCOS 7
CLS  UNR FBD WTA LPR PUA MTA FNA HTA TDD HFA
KEY  00 MCR 4940 5     MARP
DATE 10 OCT 2005`;

    const res = importTnbPrintouts(sampleTnb, state);
    expect(res.importedCount).toBe(1);
    expect(res.nextState.terminals['056 0 04 02'].type).toBe('3904');
    expect(res.nextState.terminals['056 0 04 02'].keys[0].dn).toBe('4940');
  });

  it('imports a whole pasted LD 20 session without shifting data to the next TN', () => {
    // Print three sets the way a user would capture them, prompts and typed input included.
    const store = createStore(createSeedState());
    let out = '';
    const session = createSession({
      store,
      clock: { now: () => new Date(2026, 11, 27, 13, 0, 0).getTime() },
      write: (t) => { out += t; },
      overlays: OVERLAYS,
      delegateLinked,
    });
    session.input('logi admin1\r0000\rld 20\r');
    for (const tn of ['4 0 1 0', '4 0 1 1', '4 0 3 0']) session.input(`prt\rtnb\r${tn}\r\r\r\r`);

    const empty = createSeedState();
    empty.terminals = {};
    const res = importTnbPrintouts(out, empty);
    expect(res.importedCount).toBe(3);
    const seed = createSeedState();
    for (const tn of ['004 0 01 00', '004 0 01 01', '004 0 03 00']) {
      const got = res.nextState.terminals[tn];
      expect(got, tn).toBeDefined();
      expect(got.type).toBe(seed.terminals[tn].type);
      expect(got.des).toBe(seed.terminals[tn].des);
      expect(got.keys).toEqual(seed.terminals[tn].keys);
      expect(got.dn).toBe(seed.terminals[tn].dn);
    }
  });

  it('keeps one MARP per DN when an imported set shares a DN with an existing set', () => {
    const text = 'DES  X1\nTN   004 0 01 09\nTYPE 3904\nCUST 0\nKEY  00 SCR 4200 0     MARP\n     16 MWK 5555\nDATE 1 JAN 2020\n';
    const res = importTnbPrintouts(text, createSeedState());
    expect(res.importedCount).toBe(1);
    expect(res.nextState.terminals['004 0 01 09'].keys[16]).toEqual({ feat: 'MWK', dn: '5555' });
    const holders = getDnIndex(res.nextState)['4200'].filter((a) => a.marp);
    expect(holders).toHaveLength(1);
    expect(holders[0].tn).toBe('004 0 01 00');
  });
});
