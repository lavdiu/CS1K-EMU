// @ts-check
import { describe, expect, it } from 'vitest';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import {
  acdAgentLogin,
  acdAgentLogout,
  acdAgentSetStatus,
  acdOverflowQueuedCall,
  answerSimCall,
  checkVoicemail,
  createCustomer1,
  dialFromPhone,
  hangupSimCall,
  leaveVoicemail,
  noAnswerToVoicemail,
  parkSimCall,
  pickupRingingCall,
  placeSipCall,
  provisionE1Pri2Loop,
  retrieveParkedCall,
  toggleCallForward,
  toggleHoldCall,
  transferSimCall,
} from '../../src/engine/call-sim.js';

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

describe('Section 3: Interactive Phone Sim, Live Q.931, CDR, Dual-CPU HA, DST, E1 PRI2 & Multi-Customer', () => {
  it('simulates shared lines (SCR ringing vs SCN silent), answer, hold, transfer (TRN), park (PRK), and pickup (PUA vs PUD)', () => {
    const { store, session } = makeLoggedInSession();

    // Put 4201 on Bob's key 1 as SCN (silent) via LD 11
    session.input('ld 11\rchg\r3904\r4 0 1 2\ryes\rkey 1 scn 4201\rno\r\r****\r');

    // Carol (4203) calls Alice (4201): Alice key 0 is SCR (RING), Bob key 1 is SCN (SILENT)
    const dialRes = dialFromPhone({ store, session, fromTn: '004 0 01 03', dialed: '4201' });
    expect(dialRes.ok).toBe(true);
    expect(dialRes.outcome).toBe('RINGING');
    expect(dialRes.ringingTns).toEqual(
      expect.arrayContaining([
        { tn: '004 0 01 01', key: 0, mode: 'RING' },
        { tn: '004 0 01 02', key: 1, mode: 'SILENT' },
      ]),
    );

    // Pickup by Dave (CLS PUA) works; analog Lobby 4100 (CLS PUD) is blocked
    const blockedPickup = pickupRingingCall({ store, byTn: '004 0 03 00' });
    expect(blockedPickup.ok).toBe(false);
    expect(blockedPickup.message).toContain('PUA');

    // Bob answers silently flashing shared line on 004 0 01 02
    const ans = answerSimCall({ store, tn: '004 0 01 02', callId: dialRes.callId });
    expect(ans.ok).toBe(true);
    expect(store.getState().terminals['004 0 01 02'].status).toBe('BUSY');

    // Hold and resume
    const h1 = toggleHoldCall({ store, tn: '004 0 01 02', callId: /** @type {string} */ (dialRes.callId) });
    expect(h1.ok).toBe(true);
    expect(h1.state).toBe('HELD');
    const h2 = toggleHoldCall({ store, tn: '004 0 01 02', callId: /** @type {string} */ (dialRes.callId) });
    expect(h2.state).toBe('ACTIVE');

    // Bob transfers (TRN key 17) to Alice (4201)
    const xfer = transferSimCall({ store, fromTn: '004 0 01 02', callId: /** @type {string} */ (dialRes.callId), targetDn: '4201' });
    expect(xfer.ok).toBe(true);
    expect(store.getState().terminals['004 0 01 02'].status).toBe('IDLE');
    expect(store.getState().terminals['004 0 01 01'].status).toBe('BUSY');

    // Alice parks the call (PRK key 21) -> Orbit 100
    const parked = parkSimCall({ store, byTn: '004 0 01 01', callId: /** @type {string} */ (dialRes.callId) });
    expect(parked.ok).toBe(true);
    expect(parked.orbit).toBe('100');
    expect(store.getState().terminals['004 0 01 01'].status).toBe('IDLE');

    // Dave retrieves Orbit 100 and hangs up -> generates CDR
    const ret = retrieveParkedCall({ store, byTn: '004 0 01 04', orbit: '100' });
    expect(ret.ok).toBe(true);
    const hu = hangupSimCall({ store, session, callId: /** @type {string} */ (dialRes.callId) });
    expect(hu.ok).toBe(true);
    expect(store.getState().cdr?.records.length).toBeGreaterThanOrEqual(2); // transfer + normal end
  });

  it('simulates Call Forward (CFW), Ring-No-Answer -> Voicemail, and MWI lamp (MWA vs MWD)', () => {
    const { store, session } = makeLoggedInSession();

    // Reception (4200) enables CFW to 5555 -> Bob dialing 4200 goes straight to voicemail + lights MWI
    const cfwOn = toggleCallForward({ store, tn: '004 0 01 00', targetDn: '5555' });
    expect(cfwOn.ok).toBe(true);
    expect(cfwOn.active).toBe(true);

    const callToCfw = dialFromPhone({ store, session, fromTn: '004 0 01 02', dialed: '4200' });
    expect(callToCfw.ok).toBe(true);
    expect(callToCfw.outcome).toBe('VOICEMAIL');
    expect(store.getState().phoneSim?.mwiCount['4200']).toBe(1);

    // Reception checks voicemail -> lamp clears
    const chk = checkVoicemail({ store, session, tn: '004 0 01 00' });
    expect(chk.ok).toBe(true);
    expect(store.getState().phoneSim?.mwiCount['4200']).toBe(0);

    // Ring-No-Answer on Alice (4201, has FNA + FDN 5555) -> deposits voicemail
    const ring = dialFromPhone({ store, session, fromTn: '004 0 01 03', dialed: '4201' });
    expect(ring.ok).toBe(true);
    const rna = noAnswerToVoicemail({ store, callId: /** @type {string} */ (ring.callId) });
    expect(rna.ok).toBe(true);
    expect(store.getState().phoneSim?.mwiCount['4201']).toBe(1);

    // Analog Lobby (4100) has MWD -> voicemail stored but lamp stays OFF
    const lobbyVm = leaveVoicemail({ store, tn: '004 0 03 00' });
    expect(lobbyVm.ok).toBe(true);
    expect(lobbyVm.lampLit).toBe(false);
  });

  it('streams live ISDN Q.931 D-channel trace (LD 96 ENL MSGI/MSGO) with carrier Q.850 cause codes and CDR', () => {
    const { store, session, getOut, clearOut } = makeLoggedInSession();

    session.input('ld 96\renl msgi 5\renl msgo 5\rstat mon\r****\r');
    expect(getOut()).toContain('DCH 005 : MSGI - ENBL  MSGO - ENBL');
    clearOut();

    // Outbound PRI call rejected by carrier with Q.850 Cause #21 (Call Rejected)
    const rej = dialFromPhone({ store, session, fromTn: '004 0 01 01', dialed: '98005551234', carrierCause: 21 });
    expect(rej.ok).toBe(false);
    expect(rej.outcome).toBe('REJECTED');
    expect(rej.causeCode).toBe(21);
    expect(getOut()).toContain('UIPE_OMSG CC_SETUP_REQ');
    expect(getOut()).toContain('UIPE_IMSG CC_DISC_IND');
    expect(getOut()).toContain('CAUSE: #21 - CALL REJECTED');
    expect(store.getState().cdr?.records.some((r) => r.type === 'A' && r.cause === '#21')).toBe(true);

    // Normal outbound PRI call connect & hangup
    clearOut();
    const okCall = dialFromPhone({ store, session, fromTn: '004 0 01 01', dialed: '98005551234', carrierCause: 0 });
    expect(okCall.ok).toBe(true);
    expect(okCall.outcome).toBe('CONNECTED');
    expect(getOut()).toContain('CC_SETUP_CONF');

    const endCall = hangupSimCall({ store, session, callId: /** @type {string} */ (okCall.callId), causeCode: 16 });
    expect(endCall.ok).toBe(true);
    expect(getOut()).toContain('CAUSE: #16 - NORMAL CALL CLEARING');
    expect(store.getState().cdr?.records.some((r) => r.type === 'N' && r.route === 0)).toBe(true);

    // PLOG DCH 5 prints buffered frames
    clearOut();
    session.input('ld 96\rplog dch 5\r****\r');
    expect(getOut()).toContain('CC_SETUP_REQ');

    // Disabling CDR in LD 15 suppresses new CDR records
    const beforeCount = store.getState().cdr?.records.length || 0;
    session.input('ld 15\rchg\rcdr\r0\rno\r\r\r\r\r****\r');
    const c2 = dialFromPhone({ store, session, fromTn: '004 0 01 01', dialed: '98005551234', carrierCause: 21 });
    expect(c2.outcome).toBe('REJECTED');
    expect(store.getState().cdr?.records.length).toBe(beforeCount);
  });

  it('supports LD 135 Dual-CPU HA failover (SCPU/SWACT, SPLIT/JOIN) and LD 2 DST rules (TDST/SDST/FWTM/BWTM)', () => {
    const { store, session, getOut, clearOut } = makeLoggedInSession();

    // LD 135 Dual-CPU failover
    session.input('ld 135\rstat cpu\r');
    expect(getOut()).toContain('CPU 0: CP PM - ACTIVE');
    expect(getOut()).toContain('SYSTEM STATE : REDUNDANT');

    clearOut();
    session.input('scpu\r');
    expect(store.getState().cpu?.activeCpu).toBe(1);
    expect(getOut()).toContain('CPU 1 IS NOW ACTIVE');

    // SPLIT blocks SWACT with CCED014 until JOIN
    clearOut();
    session.input('split\rswact\r');
    expect(store.getState().cpu?.systemState).toBe('SPLIT');
    expect(getOut()).toContain('CCED014');
    expect(store.getState().cpu?.activeCpu).toBe(1);

    clearOut();
    session.input('join\rswact\r****\r');
    expect(store.getState().cpu?.systemState).toBe('REDUNDANT');
    expect(store.getState().cpu?.activeCpu).toBe(0);
    expect(getOut()).toContain('CPU 0 IS NOW ACTIVE');

    // LD 2 Daylight Saving rules
    clearOut();
    session.input('ld 2\rtdst\rsdst off\rfwtm apr 1 sun 3\rbwtm oct l sun 2\rtdst\r****\r');
    expect(getOut()).toContain('SDST OFF');
    expect(getOut()).toContain('FWTM APR 1 SUN 3 (AT 03:00)');
    expect(getOut()).toContain('BWTM OCT LAST SUN 2 (AT 02:00)');
    expect(store.getState().dst?.enabled).toBe(false);
  });

  it('supports E1 PRI2 (30 B-ch + ch 31 DCH) and Multi-Customer (CUST 1+)', () => {
    const { store, session, getOut, clearOut } = makeLoggedInSession();

    // Provision E1 PRI2 loop 16 via LD 17 CEQU DLOP
    session.input('ld 17\rchg\rcequ\r16 pri2 crc4\r\r****\r');
    const loop16 = store.getState().hardware.dloops[16];
    expect(loop16?.kind).toBe('PRI2');
    expect(loop16?.frame).toBe('CRC4');
    expect(loop16?.channels[30]?.kind).toBe('BEARER');
    expect(loop16?.channels[31]?.kind).toBe('DCH');

    // LD 14 allows ch 30 on E1 PRI2 and rejects ch 31 (DCH)
    session.input('ld 14\rnew\rdid\r16 30\rE1_LAST\r0\r0\r0 30\r1\r\r****\r');
    expect(store.getState().trunks['016 30']).toBeDefined();

    clearOut();
    session.input('ld 60\rstat 16\r****\r');
    expect(getOut()).toContain('PRI2 LOOP 16 - ENBL');
    expect(getOut()).toContain('CH 30');
    expect(getOut()).toContain('CH 31 - DCH');

    // Multi-Customer: create CUST 1 in LD 15 and build a station in CUST 1
    session.input('ld 15\rnew\rcdb\r1\r****\r');
    expect(store.getState().customers[1]).toBeDefined();
    expect(store.getState().esn[1]).toBeDefined();

    // LD 16 CHG can toggle CDR NO on Route 0
    session.input('ld 16\rchg\rrdb\r0\r0\r\r\r\r\r\r\r\r\r\r\r\r\r\r\r\rNO\r****\r');
    expect(store.getState().routes[0].cdr).toBe('NO');

    // Helper functions also work cleanly on fresh stores
    const s2 = createStore(createSeedState());
    expect(provisionE1Pri2Loop({ store: s2 }).ok).toBe(true);
    expect(s2.getState().hardware.dloops[16]?.kind).toBe('PRI2');
    expect(createCustomer1({ store: s2 }).ok).toBe(true);
    expect(s2.getState().customers[1]).toBeDefined();
  });

  it('simulates ACD agent login/logout, longest-idle routing, queuing, auto-dispatch, and NCFW overflow', () => {
    const { store, session } = makeLoggedInSession();
    const callerTn = '004 0 01 00'; // Reception 4200
    const agent1Tn = '004 0 01 01'; // Alice 4201
    const agent2Tn = '004 0 01 02'; // Bob 4202

    // No agents logged in -> ACD 5000 overflows immediately to NCFW 5555 (voicemail)
    const ovf = dialFromPhone({ store, session, fromTn: callerTn, dialed: '5000' });
    expect(ovf.ok).toBe(true);
    expect(ovf.outcome).toBe('VOICEMAIL');
    expect(store.getState().acdRuntime?.stats.overflowed).toBe(1);

    // Log in two agents (agent1 earlier, agent2 later) -> longest-idle (agent1) gets the call
    expect(acdAgentLogin({ store, tn: agent1Tn, acdn: '5000', agentId: 'A1', now: new Date(2026, 11, 28, 12, 0, 0) }).ok).toBe(true);
    expect(acdAgentLogin({ store, tn: agent2Tn, acdn: '5000', agentId: 'A2', now: new Date(2026, 11, 28, 12, 1, 0) }).ok).toBe(true);
    const c1 = dialFromPhone({ store, session, fromTn: callerTn, dialed: '5000' });
    expect(c1.ok).toBe(true);
    expect(c1.outcome).toBe('RINGING');
    expect(store.getState().acdRuntime?.agents[agent1Tn]?.status).toBe('BUSY');

    // Put agent2 in Make Busy (NOT_READY), then dial 5000 from another phone -> queued!
    expect(acdAgentSetStatus({ store, tn: agent2Tn, status: 'NOT_READY' }).ok).toBe(true);
    const caller2Tn = '004 0 01 03';
    const c2 = dialFromPhone({ store, session, fromTn: caller2Tn, dialed: '5000' });
    expect(c2.ok).toBe(true);
    expect(c2.outcome).toBe('QUEUED');
    expect(store.getState().acdRuntime?.queue.length).toBe(1);

    // Setting agent2 back to READY auto-dispatches the queued caller
    const readyRes = acdAgentSetStatus({ store, tn: agent2Tn, status: 'READY' });
    expect(readyRes.ok).toBe(true);
    expect(readyRes.dispatched).toBe(true);
    expect(store.getState().acdRuntime?.queue.length).toBe(0);

    // Hang up agent1's call -> returns agent1 to READY, then logout succeeds
    expect(hangupSimCall({ store, session, callId: c1.callId || '' }).ok).toBe(true);
    expect(store.getState().acdRuntime?.agents[agent1Tn]?.status).toBe('READY');
    expect(acdAgentLogout({ store, tn: agent1Tn }).ok).toBe(true);
    expect(store.getState().acdRuntime?.agents[agent1Tn]?.status).toBe('LOGGED_OUT');

    // Queue another call while agent2 is BUSY, then force overflow to NCFW
    const c3 = dialFromPhone({ store, session, fromTn: callerTn, dialed: '5000' });
    expect(c3.outcome).toBe('QUEUED');
    const qId = store.getState().acdRuntime?.queue[0]?.id || '';
    const forceOvf = acdOverflowQueuedCall({ store, session, queuedId: qId });
    expect(forceOvf.ok).toBe(true);
    expect(store.getState().acdRuntime?.queue.length).toBe(0);
  });

  it('provisions SIP trunks in LD 117 and streams live SIP INVITE/200 OK/BYE traces', () => {
    const { store, session, getOut, clearOut } = makeLoggedInSession();
    clearOut();
    session.input('ld 117\rprt sip\rnew sip SIP02 198.51.100.20 5061 TLS 11\rstat sip\renl sipt\r****\r');
    const out1 = getOut();
    expect(out1).toContain('SIP01');
    expect(out1).toContain('SIP02');
    expect(out1).toContain('SIP SIGNALING TRACE (SIPT) ENABLED');
    expect(store.getState().sipTrunks?.SIP02?.transport).toBe('TLS');
    expect(store.getState().sipTrace?.enabled).toBe(true);

    // Place a SIP call -> emits INVITE, 100 Trying, 180 Ringing, 200 OK, ACK
    clearOut();
    const res = placeSipCall({ store, session, fromTn: '004 0 01 00', dialed: '18005550199', trunkId: 'SIP02' });
    expect(res.ok).toBe(true);
    expect(res.outcome).toBe('CONNECTED');
    const traceOut = getOut();
    expect(traceOut).toContain('INVITE sip:18005550199@198.51.100.20:5061 SIP/2.0');
    expect(traceOut).toContain('200 OK');

    // Hang up -> emits BYE + 200 OK
    clearOut();
    expect(hangupSimCall({ store, session, callId: res.callId || '' }).ok).toBe(true);
    expect(getOut()).toContain('BYE');

    // PLOG SIP replays the trace in LD 117; DIS SIP blocks new calls
    clearOut();
    session.input('ld 117\rplog sip\rdis sip SIP02\r****\r');
    expect(getOut()).toContain('INVITE');
    expect(getOut()).toContain('SIP SIP02 DISABLED');
    const blocked = placeSipCall({ store, session, fromTn: '004 0 01 00', dialed: '18005550199', trunkId: 'SIP02' });
    expect(blocked.ok).toBe(false);
  });
});
