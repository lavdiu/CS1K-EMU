// @ts-check
import { getDnIndex, isLineDead } from '../store/rules.js';
import { traceCall } from './route-tracer.js';
import { buildDefaultCustomer } from './overlays/ld15.js';

/**
 * DOM-free Interactive Desk Phone Simulator, Live ISDN Q.931/UIPE Trace Emitter,
 * and Call Detail Recording (CDR / SMDR) engine.
 *
 * @typedef {import('../store/schema.js').PbxState} PbxState
 * @typedef {import('../store/schema.js').TerminalEntry} TerminalEntry
 * @typedef {import('../store/schema.js').ActiveCallEntry} ActiveCallEntry
 * @typedef {import('../store/schema.js').CdrRecord} CdrRecord
 * @typedef {import('../store/schema.js').DchTraceEntry} DchTraceEntry
 * @typedef {{ transact: (fn: (draft: PbxState) => any) => any, getState: () => PbxState }} StoreLike
 * @typedef {{ emitUnsolicited: (lines: string[]) => void }} SessionLike
 */

/** ITU-T Q.850 / ISDN cause codes used in carrier troubleshooting. */
export const Q850_CAUSES = /** @type {Record<number, string>} */ ({
  1: 'UNALLOCATED (UNASSIGNED) NUMBER',
  16: 'NORMAL CALL CLEARING',
  17: 'USER BUSY',
  19: 'NO ANSWER FROM USER',
  21: 'CALL REJECTED',
  28: 'INVALID NUMBER FORMAT',
  34: 'NO CIRCUIT/CHANNEL AVAILABLE',
  41: 'TEMPORARY FAILURE',
});

/** @param {number} n */
function pad2(n) {
  return String(n).padStart(2, '0');
}

/** @param {number} n */
function pad3(n) {
  return String(n).padStart(3, '0');
}

/**
 * Format clock time `HH:MM:SS`.
 * @param {Date} d
 */
function formatTod(d) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/**
 * Format duration `HH:MM:SS`.
 * @param {number} sec
 */
function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
}

/**
 * Return the virtual PBX clock Date.
 * @param {PbxState} state
 * @param {Date} [now]
 */
function pbxNow(state, now) {
  return now ?? new Date(Date.now() + (state.meta.clockOffsetMs || 0));
}

/**
 * Ensure `phoneSim` exists on draft.
 * @param {PbxState} draft
 */
function ensurePhoneSim(draft) {
  if (!draft.phoneSim) {
    draft.phoneSim = { cfwActive: {}, mwiCount: {}, parkedCalls: [] };
  }
  return draft.phoneSim;
}

/**
 * Get the primary DN of a terminal (analog `dn` or key 0 / first DN key).
 * @param {TerminalEntry | undefined} term
 * @returns {string}
 */
export function getPrimaryDn(term) {
  if (!term) return '';
  if (term.dn) return term.dn;
  const k0 = term.keys?.[0];
  if (k0?.dn) return k0.dn;
  const first = Object.values(term.keys || {}).find((k) => Boolean(k?.dn));
  return first?.dn || '';
}

/**
 * Check if a terminal has a given Class of Service mnemonic.
 * @param {TerminalEntry | undefined} term
 * @param {string} code
 * @returns {boolean}
 */
export function hasCls(term, code) {
  if (!term?.cls) return false;
  const up = code.toUpperCase();
  return Object.values(term.cls).some((v) => String(v).toUpperCase() === up);
}

/**
 * Find a programmed key by feature mnemonic on a terminal.
 * @param {TerminalEntry | undefined} term
 * @param {string} feat
 * @returns {{ key: number, entry: import('../store/schema.js').KeyEntry } | null}
 */
export function findKeyByFeat(term, feat) {
  if (!term?.keys) return null;
  const up = feat.toUpperCase();
  for (const [kStr, entry] of Object.entries(term.keys)) {
    if (entry && entry.feat.toUpperCase() === up) {
      return { key: Number(kStr), entry };
    }
  }
  return null;
}

/**
 * Why a set cannot take part in a call, or null when it can. A set on a disabled card or loop is
 * dead even though its own status is still IDLE.
 * @param {any} state
 * @param {string} tn
 * @returns {string | null}
 */
export function unavailableReason(state, tn) {
  const term = state.terminals[tn];
  if (!term) return `Set ${tn} not found.`;
  if (term.status === 'DSBL') return `Set ${tn} is disabled (DSBL).`;
  if (term.registered === false) return `IP set ${tn} is not registered.`;
  if (isLineDead(state, tn)) return `Set ${tn} does not answer.`;
  const parts = tn.split(' ').map(Number);
  const [l, s, c] = parts.length === 2 ? [0, 0, parts[0]] : parts;
  const loop = state.hardware.superloops[l];
  if (!loop?.enabled) return `The loop of set ${tn} is disabled.`;
  if (loop.kind !== 'VIRTUAL' && !loop.shelves?.[s]?.cards?.[c]?.enabled) return `The card of set ${tn} is disabled.`;
  return null;
}

/**
 * Compute all terminals sharing `dn` in `cust` and whether each appearance rings (`SCR`/`MCR`)
 * or flashes silently (`SCN`/`MCN`).
 * @param {PbxState} state
 * @param {number} cust
 * @param {string} dn
 * @returns {Array<{ tn: string, key: number, mode: 'RING' | 'SILENT', marp: boolean }>}
 */
export function computeRingingTns(state, cust, dn) {
  const apps = (getDnIndex(state)[dn] || []).filter((a) => state.terminals[a.tn]?.cust === cust);
  /** @type {Array<{ tn: string, key: number, mode: 'RING' | 'SILENT', marp: boolean }>} */
  const out = [];
  for (const app of apps) {
    const term = state.terminals[app.tn];
    if (unavailableReason(state, app.tn)) continue;
    const feat = (app.feat || 'SCR').toUpperCase();
    const mode = (feat === 'SCN' || feat === 'MCN') ? 'SILENT' : 'RING';
    out.push({ tn: app.tn, key: app.key ?? 0, mode, marp: Boolean(app.marp) });
  }
  return out;
}

/**
 * Emit a live ISDN Q.931 / UIPE D-channel trace message (LD 96 ENL MSGI / MSGO).
 * @param {{
 *   store: StoreLike,
 *   session?: SessionLike | null,
 *   dchId: number,
 *   loop: number,
 *   ch: number,
 *   ref: string,
 *   dir: 'IN' | 'OUT',
 *   msg: string,
 *   calling?: string,
 *   called?: string,
 *   causeCode?: number,
 *   now?: Date,
 * }} params
 * @returns {DchTraceEntry | null}
 */
export function emitQ931({
  store,
  session,
  dchId,
  loop,
  ch,
  ref,
  dir,
  msg,
  calling,
  called,
  causeCode,
  now,
}) {
  const state = store.getState();
  const dch = state.hardware.dchannels?.[dchId];
  if (!dch) return null;
  const mon = state.dchMonitor || { ttyOut: true, logOut: false, seq: 0, log: [] };

  const enabled = dir === 'IN' ? Boolean(dch.msgi) : Boolean(dch.msgo);
  if (!enabled) return null;

  if (dch.monFilter && dch.monFilter.length > 0) {
    const upperMsg = msg.toUpperCase();
    const matched = dch.monFilter.some((f) => upperMsg.includes(f));
    if (!matched) return null;
  }

  const when = pbxNow(state, now);
  const tod = formatTod(when);
  const tag = dir === 'OUT' ? 'UIPE_OMSG' : 'UIPE_IMSG';
  const lines = [
    `DCH ${dchId} ${tag} ${msg.padEnd(15, ' ')} REF ${ref} CH ${pad2(loop)} ${pad2(ch)} TOD ${tod}`,
  ];
  if (calling) lines.push(`  CALLING #:${calling}  NUM PLAN: E164`);
  if (called) lines.push(`  CALLED  #:${called}  NUM PLAN: E164`);
  const causeText = causeCode !== undefined ? (Q850_CAUSES[causeCode] || 'UNSPECIFIED') : undefined;
  if (causeCode !== undefined) {
    lines.push(`  CAUSE: #${causeCode} - ${causeText}`);
  }

  /** @type {DchTraceEntry} */
  let entry = {
    id: 0,
    dch: dchId,
    loop,
    ch,
    ref,
    dir,
    msg,
    timeStr: tod,
    calling,
    called,
    causeCode,
    causeText,
    lines,
  };

  store.transact((draft) => {
    if (!draft.dchMonitor) {
      draft.dchMonitor = { ttyOut: true, logOut: false, seq: 0, log: [] };
    }
    draft.dchMonitor.seq += 1;
    entry.id = draft.dchMonitor.seq;
    draft.dchMonitor.log.push(entry);
    if (draft.dchMonitor.log.length > 120) {
      draft.dchMonitor.log.splice(0, draft.dchMonitor.log.length - 120);
    }
  });

  const tty0Classes = state.ttyPort?.userClasses || [];
  if (mon.ttyOut && tty0Classes.includes('MTC') && session) {
    session.emitUnsolicited(lines);
  }
  return entry;
}

/**
 * Format a station or trunk identifier for New Format CDR output (`A0040101` or `T000001`).
 * @param {PbxState} state
 * @param {string} idOrTn
 * @param {number | null} route
 */
function formatCdrEndpoint(state, idOrTn, route) {
  if (route !== null && state.trunks?.[idOrTn]) {
    const trk = state.trunks[idOrTn];
    return `T${pad3(trk.rtmb[0])}${pad3(trk.rtmb[1])}`;
  }
  if (state.terminals?.[idOrTn]) {
    const dn = getPrimaryDn(state.terminals[idOrTn]);
    return `DN${dn.padEnd(5, ' ')}`;
  }
  return idOrTn.slice(0, 7).padEnd(7, ' ');
}

/**
 * Record a Call Detail Recording (CDR / SMDR) entry when configured in LD 15, LD 16, and LD 17.
 * @param {{
 *   store: StoreLike,
 *   type: 'N' | 'S' | 'E' | 'X' | 'A',
 *   cust: number,
 *   origId: string,
 *   termId: string,
 *   startedAt: number,
 *   endedAt: number,
 *   dialed: string,
 *   route: number | null,
 *   cause?: string,
 *   now?: Date,
 * }} params
 * @returns {CdrRecord | null}
 */
export function recordCdr({
  store,
  type,
  cust,
  origId,
  termId,
  startedAt,
  endedAt,
  dialed,
  route,
  cause,
  now,
}) {
  const state = store.getState();
  const custObj = state.customers?.[cust];
  const cdrGate = custObj?.gates?.CDR || {};
  if (cdrGate.CDR === 'NO') return null;
  if (route === null && cdrGate.ICDR === 'NO') return null;
  if (route !== null && state.routes?.[route]?.cdr === 'NO') return null;

  // Require at least one enabled CTY (CDR) TTY port in LD 17 / LD 37
  const ports = Object.values(state.ttyPorts || {});
  if (ports.length > 0) {
    const hasActiveCty = ports.some((p) => p.enabled && p.userClasses.includes('CTY'));
    if (!hasActiveCty) return null;
  }

  const when = pbxNow(state, now);
  const dateStr = `${pad2(when.getMonth() + 1)}/${pad2(when.getDate())}`;
  const timeStr = formatTod(when);
  const durationSec = type === 'A' ? 0 : Math.max(1, Math.round((endedAt - startedAt) / 1000));
  const durationStr = formatDuration(durationSec);
  const origTag = formatCdrEndpoint(state, origId, null);
  const termTag = formatCdrEndpoint(state, termId, route);

  /** @type {CdrRecord | null} */
  let created = null;
  store.transact((draft) => {
    if (!draft.cdr) draft.cdr = { seq: 0, records: [] };
    draft.cdr.seq += 1;
    const seq = draft.cdr.seq;
    const raw = [
      type,
      pad3(seq % 1000),
      pad2(cust),
      origTag,
      termTag,
      dateStr,
      timeStr,
      durationStr,
      dialed || '',
      cause ? `(${cause})` : '',
    ].filter(Boolean).join(' ');

    created = {
      id: seq,
      type,
      seq,
      cust,
      origId: origTag.trim(),
      termId: termTag.trim(),
      dateStr,
      timeStr,
      durationStr,
      durationSec,
      dialed,
      route,
      cause,
      raw,
    };
    draft.cdr.records.push(created);
    if (draft.cdr.records.length > 200) {
      draft.cdr.records.splice(0, draft.cdr.records.length - 200);
    }
  });
  return created;
}

/**
 * Allocate the next free talkslot number.
 * @param {ActiveCallEntry[]} calls
 */
function nextTalkslot(calls) {
  const used = new Set(calls.map((c) => c.talkslot));
  let slot = 22;
  while (used.has(slot)) slot += 1;
  return slot;
}

/**
 * Dial an internal DN, Group Hunt pilot, Voicemail, or external PSTN number from a simulated phone.
 * @param {{
 *   store: StoreLike,
 *   session?: SessionLike | null,
 *   fromTn: string,
 *   dialed: string,
 *   carrierCause?: number,
 *   now?: Date,
 * }} params
 * @returns {{
 *   ok: boolean,
 *   callId?: string,
 *   outcome: 'RINGING' | 'CONNECTED' | 'VOICEMAIL' | 'QUEUED' | 'REJECTED' | 'BLOCKED',
 *   message: string,
 *   ringingTns?: Array<{ tn: string, key: number, mode: 'RING' | 'SILENT' }>,
 *   causeCode?: number,
 * }}
 */
export function dialFromPhone({ store, session, fromTn, dialed, carrierCause = 0, now }) {
  const state = store.getState();
  const orig = state.terminals?.[fromTn];
  const clean = String(dialed || '').trim();
  if (!orig) return { ok: false, outcome: 'BLOCKED', message: `Originating set ${fromTn} not found.` };
  const blocked = unavailableReason(state, fromTn);
  if (blocked) return { ok: false, outcome: 'BLOCKED', message: blocked };
  if (!clean || !/^\d+$/.test(clean)) return { ok: false, outcome: 'BLOCKED', message: 'Enter digits to dial.' };

  const activeForOrig = (state.activeCalls || []).find(
    (c) => (c.origTn === fromTn || c.termTn === fromTn) && c.state !== 'HELD',
  );
  if (activeForOrig) {
    return { ok: false, outcome: 'BLOCKED', message: `${orig.des} is already on an active call (place on Hold or Hang Up first).` };
  }

  const origDn = getPrimaryDn(orig) || fromTn;
  const cust = orig.cust;
  const nowMs = pbxNow(state, now).getTime();

  // 1. Voicemail pilot 5555
  if (clean === '5555') {
    const res = checkVoicemail({ store, session, tn: fromTn, now });
    return { ok: true, outcome: 'VOICEMAIL', message: res.message };
  }

  // 2. Group Hunt pilot DN (LD 18 TYPE GHT)
  let targetDn = clean;
  let redirectNote = '';
  const ght = Object.values(state.groupHunts || {}).find((g) => g.cust === cust && g.pldn === clean);
  if (ght) {
    const memberDns = Object.keys(ght.members).sort((a, b) => Number(a) - Number(b)).map((k) => ght.members[k]);
    const idleMember = memberDns.find((dn) => {
      const apps = computeRingingTns(state, cust, dn);
      return apps.some((a) => state.terminals[a.tn]?.status === 'IDLE');
    });
    if (!idleMember) {
      return { ok: false, outcome: 'BLOCKED', message: `Group Hunt ${ght.pldn} (List ${ght.lsno}): all members are busy or disabled.` };
    }
    targetDn = idleMember;
    redirectNote = `Group Hunt ${ght.pldn} → DN ${idleMember}. `;
  }

  // 2b. ACD Queue DN (LD 23 TYPE ACD)
  const acdQueue = state.acdQueues?.[clean];
  if (acdQueue && acdQueue.cust === cust) {
    const acdRt = state.acdRuntime || {
      agents: {},
      queue: [],
      stats: { offered: 0, answered: 0, overflowed: 0, abandoned: 0 },
    };
    const loggedInAgents = Object.values(acdRt.agents || {}).filter(
      (a) => a.acdn === clean && a.status !== 'LOGGED_OUT' && a.tn !== fromTn,
    );
    const readyAgents = loggedInAgents
      .filter((a) => {
        if (a.status !== 'READY') return false;
        const t = state.terminals[a.tn];
        return Boolean(t && t.status === 'IDLE' && t.registered !== false);
      })
      .sort((a, b) => a.readySince - b.readySince);

    if (readyAgents.length > 0) {
      const chosen = readyAgents[0];
      const agentTerm = state.terminals[chosen.tn];
      const agentDn = getPrimaryDn(agentTerm) || chosen.tn;
      const callId = `acd-${fromTn}-${clean}-${nowMs}`;
      store.transact((draft) => {
        const rt = ensureAcdRuntime(draft);
        rt.stats.offered += 1;
        rt.stats.answered += 1;
        if (rt.agents[chosen.tn]) {
          rt.agents[chosen.tn].status = 'BUSY';
          rt.agents[chosen.tn].callsHandled += 1;
        }
        draft.terminals[fromTn].status = 'BUSY';
        if (!draft.activeCalls) draft.activeCalls = [];
        draft.activeCalls.push({
          id: callId,
          origTn: fromTn,
          termTn: chosen.tn,
          dialDn: clean,
          talkslot: nextTalkslot(draft.activeCalls),
          state: 'RINGING',
          startedAt: nowMs,
          acdQueue: clean,
          ringingTns: [{ tn: chosen.tn, key: 0, mode: 'RING' }],
        });
      });
      return {
        ok: true,
        callId,
        outcome: 'RINGING',
        ringingTns: [{ tn: chosen.tn, key: 0, mode: 'RING' }],
        message: `ACD Queue ${clean} → routed to longest-idle Agent ${chosen.agentId} (${agentTerm.des}, DN ${agentDn}).`,
      };
    }

    const waitingInQueue = (acdRt.queue || []).filter((q) => q.acdn === clean);
    const shouldOverflow = (loggedInAgents.length === 0 || waitingInQueue.length >= acdQueue.maxp) && Boolean(acdQueue.ncfw);
    if (shouldOverflow) {
      store.transact((draft) => {
        const rt = ensureAcdRuntime(draft);
        rt.stats.offered += 1;
        rt.stats.overflowed += 1;
      });
      if (acdQueue.ncfw === '5555') {
        const vm = leaveVoicemail({ store, tn: fromTn });
        recordCdr({
          store,
          type: 'N',
          cust,
          origId: fromTn,
          termId: '5555',
          startedAt: nowMs,
          endedAt: nowMs + 4000,
          dialed: clean,
          route: null,
          now,
        });
        return {
          ok: true,
          outcome: 'VOICEMAIL',
          message: `ACD Queue ${clean} overflow (${loggedInAgents.length === 0 ? 'no agents logged in' : 'queue full'}) → NCFW ${acdQueue.ncfw}. ${vm.message}`,
        };
      }
      redirectNote += `ACD ${clean} overflow → NCFW ${acdQueue.ncfw}. `;
      targetDn = acdQueue.ncfw;
    } else if (waitingInQueue.length >= acdQueue.maxp) {
      return {
        ok: false,
        outcome: 'BLOCKED',
        message: `ACD Queue ${clean} is full (MAXP ${acdQueue.maxp}) and has no NCFW overflow DN.`,
      };
    } else {
      const qId = `acdq-${fromTn}-${clean}-${nowMs}`;
      const pos = waitingInQueue.length + 1;
      store.transact((draft) => {
        const rt = ensureAcdRuntime(draft);
        rt.stats.offered += 1;
        rt.queue.push({
          id: qId,
          acdn: clean,
          origTn: fromTn,
          origDn,
          enqueuedAt: nowMs,
        });
        draft.terminals[fromTn].status = 'BUSY';
      });
      return {
        ok: true,
        callId: qId,
        outcome: 'QUEUED',
        message: `ACD Queue ${clean}: queued at position #${pos} (waiting for a Ready agent; MAXP ${acdQueue.maxp}).`,
      };
    }
  }

  // 3. Internal DN check (within caller's customer)
  const dnApps = (getDnIndex(state)[targetDn] || []).filter((a) => state.terminals[a.tn]?.cust === cust);
  if (dnApps.length > 0) {
    const marpApp = dnApps.find((a) => a.marp) || dnApps[0];
    const marpTerm = state.terminals[marpApp.tn];

    // Check Call Forward All (CFW) on MARP DN
    const cfwTarget = state.phoneSim?.cfwActive?.[targetDn];
    if (cfwTarget && cfwTarget !== targetDn) {
      if (cfwTarget === '5555') {
        const vm = leaveVoicemail({ store, tn: marpApp.tn });
        recordCdr({
          store,
          type: 'N',
          cust,
          origId: fromTn,
          termId: '5555',
          startedAt: nowMs,
          endedAt: nowMs + 5000,
          dialed: clean,
          route: null,
          now,
        });
        return {
          ok: true,
          outcome: 'VOICEMAIL',
          message: `DN ${targetDn} has CFW active → forwarded to Voicemail 5555. ${vm.message}`,
        };
      }
      redirectNote += `CFW ${targetDn} → ${cfwTarget}. `;
      targetDn = cfwTarget;
    }

    const finalApps = computeRingingTns(state, cust, targetDn);
    const finalMarp = finalApps.find((a) => a.marp) || finalApps[0];
    if (!finalMarp) {
      return { ok: false, outcome: 'BLOCKED', message: `DN ${targetDn} has no enabled/registered appearances.` };
    }
    const finalMarpTerm = state.terminals[finalMarp.tn];

    // Check Busy Hunt (HTA + HUNT)
    if (finalMarpTerm?.status === 'BUSY') {
      if (hasCls(finalMarpTerm, 'HTA') && finalMarpTerm.hunt) {
        if (finalMarpTerm.hunt === '5555') {
          const vm = leaveVoicemail({ store, tn: finalMarp.tn });
          recordCdr({
            store,
            type: 'N',
            cust,
            origId: fromTn,
            termId: '5555',
            startedAt: nowMs,
            endedAt: nowMs + 4000,
            dialed: clean,
            route: null,
            now,
          });
          return {
            ok: true,
            outcome: 'VOICEMAIL',
            message: `DN ${targetDn} is BUSY → CLS HTA hunted to HUNT ${finalMarpTerm.hunt}. ${vm.message}`,
          };
        }
        redirectNote += `BUSY HUNT ${targetDn} → ${finalMarpTerm.hunt}. `;
        targetDn = finalMarpTerm.hunt;
      } else {
        return {
          ok: false,
          outcome: 'BLOCKED',
          message: `DN ${targetDn} (${finalMarpTerm.des}) is BUSY and does not have CLS HTA + HUNT configured.`,
        };
      }
    }

    const ringingTns = computeRingingTns(state, cust, targetDn)
      .filter((r) => r.tn !== fromTn)
      .map(({ tn, key, mode }) => ({ tn, key, mode }));

    if (ringingTns.length === 0) {
      return { ok: false, outcome: 'BLOCKED', message: `Cannot ring DN ${targetDn} (no other available set).` };
    }

    const callId = `sim-${fromTn}-${targetDn}-${Date.now()}`;
    const primaryTargetTn = ringingTns[0].tn;
    store.transact((draft) => {
      draft.terminals[fromTn].status = 'BUSY';
      if (!draft.activeCalls) draft.activeCalls = [];
      draft.activeCalls.push({
        id: callId,
        origTn: fromTn,
        termTn: primaryTargetTn,
        dialDn: targetDn,
        talkslot: nextTalkslot(draft.activeCalls),
        state: 'RINGING',
        startedAt: nowMs,
        ringingTns,
      });
    });

    const ringList = ringingTns.filter((r) => r.mode === 'RING').map((r) => `${state.terminals[r.tn]?.des}(k${r.key})`);
    const silentList = ringingTns.filter((r) => r.mode === 'SILENT').map((r) => `${state.terminals[r.tn]?.des}(k${r.key})`);
    const parts = [];
    if (ringList.length) parts.push(`Ringing (SCR/MCR): ${ringList.join(', ')}`);
    if (silentList.length) parts.push(`Silent flash (SCN/MCN): ${silentList.join(', ')}`);
    return {
      ok: true,
      callId,
      outcome: 'RINGING',
      ringingTns,
      message: `${redirectNote}Calling DN ${targetDn} — ${parts.join(' · ')}.`,
    };
  }

  // 4. External PSTN / Trunk routing via route-tracer
  const trace = traceCall({ state, fromTn, dialed: clean });
  if (trace.outcome !== 'ROUTED' || trace.route === null || !trace.trunk) {
    const lastFail = [...trace.steps].reverse().find((s) => !s.ok);
    return {
      ok: false,
      outcome: 'BLOCKED',
      message: lastFail ? `${lastFail.stage}: ${lastFail.detail}` : `Call to ${clean} was blocked.`,
    };
  }

  const routeObj = state.routes[trace.route];
  const trunkTn = trace.trunk;
  const outpulsed = trace.outpulsed || clean;
  const isIsdn = routeObj?.isdn === 'YES' && routeObj.dch !== undefined;
  const dchId = isIsdn ? /** @type {number} */ (routeObj.dch) : undefined;
  const trunkParts = trunkTn.split(/\s+/).map(Number);
  const priLoop = trunkParts.length === 2 ? trunkParts[0] : (dchId !== undefined ? state.hardware.dchannels?.[dchId]?.loop ?? 12 : 0);
  const priCh = trunkParts.length === 2 ? trunkParts[1] : 1;
  const dchRef = String(((state.dchMonitor?.seq || 0) + 1) % 99999999).padStart(8, '0');

  // Emit Q.931 SETUP + PROCEEDING
  if (isIsdn && dchId !== undefined) {
    emitQ931({ store, session, dchId, loop: priLoop, ch: priCh, ref: dchRef, dir: 'OUT', msg: 'CC_SETUP_REQ', calling: origDn, called: outpulsed, now });
    emitQ931({ store, session, dchId, loop: priLoop, ch: priCh, ref: dchRef, dir: 'IN', msg: 'CC_PROCEED_IND', now });
  }

  // Simulate Carrier Rejection if carrierCause > 0
  if (carrierCause > 0) {
    const causeText = Q850_CAUSES[carrierCause] || 'CALL REJECTED';
    if (isIsdn && dchId !== undefined) {
      emitQ931({ store, session, dchId, loop: priLoop, ch: priCh, ref: dchRef, dir: 'IN', msg: 'CC_DISC_IND', causeCode: carrierCause, now });
      emitQ931({ store, session, dchId, loop: priLoop, ch: priCh, ref: dchRef, dir: 'OUT', msg: 'CC_RELEASE_REQ', now });
      emitQ931({ store, session, dchId, loop: priLoop, ch: priCh, ref: dchRef, dir: 'IN', msg: 'CC_RELEASE_COMP', now });
    }
    recordCdr({
      store,
      type: 'A',
      cust,
      origId: fromTn,
      termId: trunkTn,
      startedAt: nowMs,
      endedAt: nowMs,
      dialed: outpulsed,
      route: trace.route,
      cause: `#${carrierCause}`,
      now,
    });
    return {
      ok: false,
      outcome: 'REJECTED',
      causeCode: carrierCause,
      message: `Carrier rejected call on Route ${trace.route} (${trunkTn}) — Q.850 Cause #${carrierCause}: ${causeText}.`,
    };
  }

  // Normal PSTN Connect
  if (isIsdn && dchId !== undefined) {
    emitQ931({ store, session, dchId, loop: priLoop, ch: priCh, ref: dchRef, dir: 'IN', msg: 'CC_ALERT_IND', now });
    emitQ931({ store, session, dchId, loop: priLoop, ch: priCh, ref: dchRef, dir: 'IN', msg: 'CC_SETUP_CONF', now });
  }

  const callId = `ext-${fromTn}-${trunkTn}-${Date.now()}`;
  store.transact((draft) => {
    draft.terminals[fromTn].status = 'BUSY';
    if (draft.trunks[trunkTn]) draft.trunks[trunkTn].status = 'BUSY';
    if (trunkParts.length === 2 && draft.hardware.dloops[priLoop]?.channels[priCh]) {
      draft.hardware.dloops[priLoop].channels[priCh].status = 'BUSY';
    }
    if (!draft.activeCalls) draft.activeCalls = [];
    draft.activeCalls.push({
      id: callId,
      origTn: fromTn,
      termTn: trunkTn,
      dialDn: outpulsed,
      talkslot: nextTalkslot(draft.activeCalls),
      state: 'EXTERNAL',
      startedAt: nowMs,
      route: trace.route ?? undefined,
      trunk: trunkTn,
      outpulsed,
      dchRef: isIsdn ? dchRef : undefined,
      dchId,
    });
  });

  return {
    ok: true,
    callId,
    outcome: 'CONNECTED',
    message: `Connected outbound via Route ${trace.route} (${routeObj?.des}) trunk ${trunkTn} — outpulsed "${outpulsed}".`,
  };
}

/**
 * Answer a ringing call on a specific terminal TN (works on primary or shared SCR/SCN appearances).
 * @param {{ store: StoreLike, tn: string, callId?: string }} params
 */
export function answerSimCall({ store, tn, callId }) {
  const state = store.getState();
  const term = state.terminals?.[tn];
  if (!term) return { ok: false, message: `Terminal ${tn} not found.` };
  if (term.status === 'DSBL') return { ok: false, message: `${term.des} is disabled.` };

  const call = (state.activeCalls || []).find((c) => {
    if (callId && c.id !== callId) return false;
    return c.state === 'RINGING' && (c.termTn === tn || (c.ringingTns || []).some((r) => r.tn === tn));
  });
  if (!call) return { ok: false, message: `No ringing call on ${term.des}.` };

  store.transact((draft) => {
    const c = (draft.activeCalls || []).find((x) => x.id === call.id);
    if (!c) return;
    c.state = 'ACTIVE';
    c.termTn = tn;
    c.ringingTns = [];
    if (draft.terminals[tn]) draft.terminals[tn].status = 'BUSY';
  });

  return { ok: true, message: `${term.des} (${tn}) answered call on DN ${call.dialDn}.` };
}

/**
 * Simulate Ring-No-Answer (CFNA) on a ringing internal call — honors MARP's CLS FNA + FDN.
 * @param {{ store: StoreLike, callId: string, now?: Date }} params
 */
export function noAnswerToVoicemail({ store, callId, now }) {
  const state = store.getState();
  const call = (state.activeCalls || []).find((c) => c.id === callId && c.state === 'RINGING');
  if (!call) return { ok: false, message: 'Call is not currently ringing.' };

  const apps = getDnIndex(state)[call.dialDn] || [];
  const marpApp = apps.find((a) => a.marp) || apps[0];
  const marpTerm = marpApp ? state.terminals[marpApp.tn] : state.terminals[call.termTn];
  const marpTn = marpApp ? marpApp.tn : call.termTn;

  if (!marpTerm || !hasCls(marpTerm, 'FNA') || !marpTerm.fdn) {
    return {
      ok: false,
      message: `No-answer forward blocked: MARP (${marpTerm?.des || marpTn}) needs CLS FNA and FDN configured (currently FDN="${marpTerm?.fdn || 'empty'}").`,
    };
  }

  const origTerm = state.terminals[call.origTn];
  const nowMs = pbxNow(state, now).getTime();

  // End the ringing call
  store.transact((draft) => {
    const calls = draft.activeCalls || [];
    const idx = calls.findIndex((c) => c.id === callId);
    if (idx >= 0) calls.splice(idx, 1);
    if (draft.terminals[call.origTn]) {
      const stillBusy = calls.some((c) => c.origTn === call.origTn || c.termTn === call.origTn);
      if (!stillBusy) draft.terminals[call.origTn].status = 'IDLE';
    }
  });

  const vm = leaveVoicemail({ store, tn: marpTn });
  recordCdr({
    store,
    type: 'N',
    cust: origTerm?.cust ?? 0,
    origId: call.origTn,
    termId: marpTerm.fdn,
    startedAt: call.startedAt || nowMs,
    endedAt: nowMs + 5000,
    dialed: call.dialDn,
    route: null,
    now,
  });

  return {
    ok: true,
    message: `No answer on DN ${call.dialDn} → CLS FNA redirected to FDN ${marpTerm.fdn}. ${vm.message}`,
  };
}

/**
 * Toggle Hold on an active call.
 * @param {{ store: StoreLike, tn: string, callId: string }} params
 */
export function toggleHoldCall({ store, tn, callId }) {
  const state = store.getState();
  const call = (state.activeCalls || []).find((c) => c.id === callId && (c.origTn === tn || c.termTn === tn));
  if (!call) return { ok: false, message: 'No matching call found.' };
  const nextState = call.state === 'HELD' ? (call.trunk ? 'EXTERNAL' : 'ACTIVE') : 'HELD';
  store.transact((draft) => {
    const c = (draft.activeCalls || []).find((x) => x.id === callId);
    if (c) c.state = nextState;
  });
  return {
    ok: true,
    state: nextState,
    message: nextState === 'HELD' ? `Call placed on HOLD by ${state.terminals[tn]?.des || tn}.` : `Call resumed from HOLD.`,
  };
}

/**
 * Transfer an active/held call to another internal DN (requires TRN key on digital/IP sets or CLS XFA on analog).
 * @param {{ store: StoreLike, fromTn: string, callId: string, targetDn: string, now?: Date }} params
 */
export function transferSimCall({ store, fromTn, callId, targetDn, now }) {
  const state = store.getState();
  const fromTerm = state.terminals?.[fromTn];
  const cleanTarget = String(targetDn || '').trim();
  if (!fromTerm) return { ok: false, message: `Set ${fromTn} not found.` };

  const hasTrn = fromTerm.type === '500' ? hasCls(fromTerm, 'XFA') : Boolean(findKeyByFeat(fromTerm, 'TRN'));
  if (!hasTrn) {
    return {
      ok: false,
      message: `${fromTerm.des} cannot transfer: no TRN key programmed (add a TRN key in LD 11, or CLS XFA for analog 500).`,
    };
  }

  const call = (state.activeCalls || []).find((c) => c.id === callId && (c.origTn === fromTn || c.termTn === fromTn));
  if (!call) return { ok: false, message: 'No active call to transfer.' };

  const apps = computeRingingTns(state, fromTerm.cust, cleanTarget);
  const target = apps.find((a) => state.terminals[a.tn]?.status === 'IDLE');
  if (!target) {
    return { ok: false, message: `Transfer target DN ${cleanTarget} has no IDLE set in Customer ${fromTerm.cust}.` };
  }

  const otherTn = call.origTn === fromTn ? call.termTn : call.origTn;
  const nowMs = pbxNow(state, now).getTime();

  store.transact((draft) => {
    const c = (draft.activeCalls || []).find((x) => x.id === callId);
    if (!c) return;
    if (c.origTn === fromTn) c.origTn = target.tn;
    else c.termTn = target.tn;
    c.dialDn = cleanTarget;
    c.state = 'ACTIVE';
    c.transferredFrom = fromTn;
    if (draft.terminals[target.tn]) draft.terminals[target.tn].status = 'BUSY';
    const stillBusy = (draft.activeCalls || []).some((x) => x.origTn === fromTn || x.termTn === fromTn);
    if (!stillBusy && draft.terminals[fromTn]) draft.terminals[fromTn].status = 'IDLE';
  });

  recordCdr({
    store,
    type: 'X',
    cust: fromTerm.cust,
    origId: fromTn,
    termId: target.tn,
    startedAt: call.startedAt || nowMs,
    endedAt: nowMs,
    dialed: cleanTarget,
    route: call.route ?? null,
    now,
  });

  return {
    ok: true,
    message: `${fromTerm.des} transferred call (${otherTn}) → DN ${cleanTarget} (${state.terminals[target.tn]?.des}).`,
  };
}

/**
 * Park an active call into an available orbit (100–109). Requires PRK key.
 * @param {{ store: StoreLike, byTn: string, callId: string, now?: Date }} params
 */
export function parkSimCall({ store, byTn, callId, now }) {
  const state = store.getState();
  const term = state.terminals?.[byTn];
  if (!term) return { ok: false, message: `Set ${byTn} not found.` };
  if (!findKeyByFeat(term, 'PRK')) {
    return { ok: false, message: `${term.des} has no PRK (Call Park) key programmed — add one in LD 11.` };
  }
  const call = (state.activeCalls || []).find((c) => c.id === callId && (c.origTn === byTn || c.termTn === byTn));
  if (!call) return { ok: false, message: 'No active call to park.' };

  const usedOrbits = new Set((state.phoneSim?.parkedCalls || []).map((p) => p.orbit));
  let orbit = '';
  for (let n = 100; n <= 109; n += 1) {
    if (!usedOrbits.has(String(n))) {
      orbit = String(n);
      break;
    }
  }
  if (!orbit) return { ok: false, message: 'All park orbits (100–109) are full.' };

  const heldPartyTn = call.origTn === byTn ? call.termTn : call.origTn;
  const heldPartyDn = getPrimaryDn(state.terminals[heldPartyTn]) || call.dialDn;
  const byDn = getPrimaryDn(term) || byTn;
  const nowMs = pbxNow(state, now).getTime();

  store.transact((draft) => {
    const sim = ensurePhoneSim(draft);
    const calls = draft.activeCalls || [];
    const idx = calls.findIndex((c) => c.id === callId);
    if (idx >= 0) calls.splice(idx, 1);

    sim.parkedCalls.push({
      orbit,
      callId: call.id,
      origTn: heldPartyTn,
      origDn: heldPartyDn,
      parkedByTn: byTn,
      parkedByDn: byDn,
      dialed: call.dialDn,
      startedAt: call.startedAt || nowMs,
      parkedAt: nowMs,
      route: call.route,
      trunk: call.trunk,
      dchRef: call.dchRef,
      dchId: call.dchId,
    });

    const stillBusy = calls.some((c) => c.origTn === byTn || c.termTn === byTn);
    if (!stillBusy && draft.terminals[byTn]) draft.terminals[byTn].status = 'IDLE';
  });

  return { ok: true, orbit, message: `Call parked on Orbit ${orbit} by ${term.des}. Any phone can retrieve Orbit ${orbit}.` };
}

/**
 * Retrieve a parked call from an orbit onto `byTn`.
 * @param {{ store: StoreLike, byTn: string, orbit: string }} params
 */
export function retrieveParkedCall({ store, byTn, orbit }) {
  const state = store.getState();
  const term = state.terminals?.[byTn];
  if (!term) return { ok: false, message: `Set ${byTn} not found.` };
  if (term.status !== 'IDLE') return { ok: false, message: `${term.des} must be IDLE to retrieve a parked call.` };

  const parked = (state.phoneSim?.parkedCalls || []).find((p) => p.orbit === String(orbit));
  if (!parked) return { ok: false, message: `No call parked on Orbit ${orbit}.` };

  store.transact((draft) => {
    const sim = ensurePhoneSim(draft);
    const idx = sim.parkedCalls.findIndex((p) => p.orbit === String(orbit));
    if (idx >= 0) sim.parkedCalls.splice(idx, 1);
    if (!draft.activeCalls) draft.activeCalls = [];
    draft.terminals[byTn].status = 'BUSY';
    draft.activeCalls.push({
      id: parked.callId,
      origTn: parked.origTn,
      termTn: byTn,
      dialDn: getPrimaryDn(draft.terminals[byTn]) || parked.dialed,
      talkslot: nextTalkslot(draft.activeCalls),
      state: parked.trunk ? 'EXTERNAL' : 'ACTIVE',
      startedAt: parked.startedAt,
      route: parked.route,
      trunk: parked.trunk,
      dchRef: parked.dchRef,
      dchId: parked.dchId,
    });
  });

  return { ok: true, message: `${term.des} retrieved parked call from Orbit ${orbit}.` };
}

/**
 * Pick up a ringing call on another phone (Group Pickup RNP / Directed Pickup DPU — checks CLS PUA vs PUD).
 * @param {{ store: StoreLike, byTn: string, targetDn?: string }} params
 */
export function pickupRingingCall({ store, byTn, targetDn }) {
  const state = store.getState();
  const term = state.terminals?.[byTn];
  if (!term) return { ok: false, message: `Set ${byTn} not found.` };
  if (term.status !== 'IDLE') return { ok: false, message: `${term.des} must be IDLE to pick up a call.` };

  const isDirected = Boolean(targetDn && targetDn.trim());
  if (!hasCls(term, 'PUA') && !(isDirected && hasCls(term, 'DPUA'))) {
    return {
      ok: false,
      message: `${term.des} blocked from Call Pickup: needs CLS PUA (Call Pickup Allowed) in LD 11 / LD 10.`,
    };
  }

  const ringingCalls = (state.activeCalls || []).filter((c) => c.state === 'RINGING');
  let match = null;
  if (isDirected) {
    match = ringingCalls.find((c) => c.dialDn === targetDn?.trim());
  } else {
    // Prefer same RNPG (Ringing Number Pickup Group), fall back to any ringing call in same customer
    match = ringingCalls.find((c) => {
      const targetTerm = state.terminals[c.termTn];
      return targetTerm && targetTerm.cust === term.cust && targetTerm.rnpg === term.rnpg;
    }) || ringingCalls.find((c) => state.terminals[c.origTn]?.cust === term.cust);
  }

  if (!match) {
    return {
      ok: false,
      message: isDirected
        ? `No ringing call found for DN ${targetDn}.`
        : `No ringing call available to pick up in Customer ${term.cust} (RNPG ${term.rnpg}).`,
    };
  }

  store.transact((draft) => {
    const c = (draft.activeCalls || []).find((x) => x.id === match.id);
    if (!c) return;
    c.state = 'ACTIVE';
    c.termTn = byTn;
    c.ringingTns = [];
    draft.terminals[byTn].status = 'BUSY';
  });

  return {
    ok: true,
    message: `${term.des} (CLS PUA, RNPG ${term.rnpg}) picked up ringing call for DN ${match.dialDn}.`,
  };
}

/**
 * Toggle Call Forward All (CFW) on a terminal's primary DN.
 * @param {{ store: StoreLike, tn: string, targetDn?: string }} params
 */
export function toggleCallForward({ store, tn, targetDn }) {
  const state = store.getState();
  const term = state.terminals?.[tn];
  if (!term) return { ok: false, message: `Set ${tn} not found.` };
  const dn = getPrimaryDn(term);
  if (!dn) return { ok: false, message: `${term.des} has no primary DN.` };

  const cfwKey = findKeyByFeat(term, 'CFW');
  const hasAnalogCfw = term.type === '500' && (term.ftr || []).some((f) => f.feat.toUpperCase() === 'CFW');
  if (!cfwKey && !hasAnalogCfw) {
    return {
      ok: false,
      message: `${term.des} cannot activate Call Forward: no CFW key programmed (add KEY <n> CFW in LD 11).`,
    };
  }

  const current = state.phoneSim?.cfwActive?.[dn];
  if (current && (!targetDn || targetDn === current)) {
    store.transact((draft) => {
      const sim = ensurePhoneSim(draft);
      delete sim.cfwActive[dn];
    });
    return { ok: true, active: false, message: `CFW cancelled on DN ${dn} (${term.des}).` };
  }

  const dest = (targetDn || cfwKey?.entry.target || term.fdn || '5555').trim();
  store.transact((draft) => {
    const sim = ensurePhoneSim(draft);
    sim.cfwActive[dn] = dest;
  });
  return { ok: true, active: true, target: dest, message: `CFW enabled on DN ${dn} (${term.des}) → ${dest}.` };
}

/**
 * Leave a voicemail message for a terminal's primary DN (demonstrates MWK + CLS MWA vs MWD).
 * @param {{ store: StoreLike, tn: string }} params
 */
export function leaveVoicemail({ store, tn }) {
  const state = store.getState();
  const term = state.terminals?.[tn];
  if (!term) return { ok: false, lampLit: false, message: `Set ${tn} not found.` };
  const dn = getPrimaryDn(term);
  if (!dn) return { ok: false, lampLit: false, message: `${term.des} has no DN.` };

  let count = 0;
  store.transact((draft) => {
    const sim = ensurePhoneSim(draft);
    sim.mwiCount[dn] = (sim.mwiCount[dn] || 0) + 1;
    count = sim.mwiCount[dn];
  });

  const mwa = hasCls(term, 'MWA');
  const mwk = findKeyByFeat(term, 'MWK');
  const lampLit = mwa && (term.type === '500' || Boolean(mwk));

  if (!mwa) {
    return {
      ok: true,
      lampLit: false,
      count,
      message: `Voicemail #${count} stored for DN ${dn}, but lamp stayed OFF because CLS MWA is not set (currently MWD).`,
    };
  }
  if (term.type !== '500' && !mwk) {
    return {
      ok: true,
      lampLit: false,
      count,
      message: `Voicemail #${count} stored for DN ${dn} (CLS MWA), but no MWK key is programmed on ${term.des}.`,
    };
  }
  return {
    ok: true,
    lampLit: true,
    count,
    message: `Voicemail #${count} stored for DN ${dn} — MWI lamp ON (CLS MWA${mwk ? ` + key ${mwk.key} MWK` : ''}).`,
  };
}

/**
 * Check voicemail from a terminal (clears MWI lamp and logs an internal CDR to 5555).
 * @param {{ store: StoreLike, session?: SessionLike | null, tn: string, now?: Date }} params
 */
export function checkVoicemail({ store, tn, now }) {
  const state = store.getState();
  const term = state.terminals?.[tn];
  if (!term) return { ok: false, message: `Set ${tn} not found.` };
  const dn = getPrimaryDn(term);
  const prev = state.phoneSim?.mwiCount?.[dn] || 0;
  store.transact((draft) => {
    const sim = ensurePhoneSim(draft);
    sim.mwiCount[dn] = 0;
  });
  const nowMs = pbxNow(state, now).getTime();
  recordCdr({
    store,
    type: 'N',
    cust: term.cust,
    origId: tn,
    termId: '5555',
    startedAt: nowMs,
    endedAt: nowMs + 8000,
    dialed: '5555',
    route: null,
    now,
  });
  return {
    ok: true,
    cleared: prev,
    message: prev > 0
      ? `${term.des} retrieved ${prev} voicemail message(s) via 5555 — MWI lamp turned OFF.`
      : `${term.des} dialed Voicemail 5555 (no new messages).`,
  };
}

/**
 * Hang up an active, ringing, held, or external call, emitting Q.931 disconnect & recording CDR.
 * @param {{ store: StoreLike, session?: SessionLike | null, callId: string, causeCode?: number, now?: Date }} params
 */
export function hangupSimCall({ store, session, callId, causeCode = 16, now }) {
  const state = store.getState();
  const call = (state.activeCalls || []).find((c) => c.id === callId);
  if (!call) return { ok: false, message: 'Call not found.' };

  const nowMs = pbxNow(state, now).getTime();
  const origTerm = state.terminals[call.origTn];
  const cust = origTerm?.cust ?? 0;

  // Emit Q.931 disconnect sequence if ISDN external call
  if (call.dchId !== undefined && call.dchRef) {
    const trkParts = (call.trunk || '').split(/\s+/).map(Number);
    const loop = trkParts.length === 2 ? trkParts[0] : (state.hardware.dchannels?.[call.dchId]?.loop ?? 12);
    const ch = trkParts.length === 2 ? trkParts[1] : 1;
    emitQ931({ store, session, dchId: call.dchId, loop, ch, ref: call.dchRef, dir: 'OUT', msg: 'CC_DISC_REQ', causeCode, now });
    emitQ931({ store, session, dchId: call.dchId, loop, ch, ref: call.dchRef, dir: 'IN', msg: 'CC_RELEASE_IND', now });
    emitQ931({ store, session, dchId: call.dchId, loop, ch, ref: call.dchRef, dir: 'OUT', msg: 'CC_RELEASE_RESP', now });
  }

  // Emit SIP BYE sequence if SIP external call
  if (call.sipTrunk && call.sipCallId) {
    const trunk = state.sipTrunks?.[call.sipTrunk];
    const fromDn = getPrimaryDn(origTerm) || call.origTn;
    const domain = trunk?.nrsDomain || 'pbx.acme.local';
    const host = trunk ? `${trunk.host}:${trunk.port}` : '203.0.113.10:5060';
    const fromUri = `sip:${fromDn}@${domain}`;
    const toUri = `sip:${call.outpulsed || call.dialDn}@${host}`;
    emitSipTrace({ store, session, trunkId: call.sipTrunk, callId: call.sipCallId, dir: 'OUT', method: 'BYE', fromUri, toUri, now });
    emitSipTrace({ store, session, trunkId: call.sipTrunk, callId: call.sipCallId, dir: 'IN', method: '200 OK', fromUri, toUri, statusText: 'BYE acknowledged', now });
  }

  /** @type {string | null} */
  let freedAcdAgentTn = null;
  store.transact((draft) => {
    const calls = draft.activeCalls || [];
    const idx = calls.findIndex((c) => c.id === callId);
    if (idx >= 0) calls.splice(idx, 1);

    for (const tn of [call.origTn, call.termTn]) {
      if (!tn) continue;
      const stillBusy = calls.some((c) => c.origTn === tn || c.termTn === tn);
      if (!stillBusy && draft.terminals[tn]?.status === 'BUSY') {
        draft.terminals[tn].status = 'IDLE';
      }
    }
    if (call.acdQueue && call.termTn && draft.acdRuntime?.agents?.[call.termTn]) {
      const ag = draft.acdRuntime.agents[call.termTn];
      if (ag.status === 'BUSY') {
        ag.status = 'READY';
        ag.readySince = nowMs;
        freedAcdAgentTn = call.termTn;
      }
    }
    if (call.trunk && draft.trunks[call.trunk]) {
      draft.trunks[call.trunk].status = 'IDLE';
      const parts = call.trunk.split(/\s+/).map(Number);
      if (parts.length === 2 && draft.hardware.dloops[parts[0]]?.channels[parts[1]]) {
        draft.hardware.dloops[parts[0]].channels[parts[1]].status = 'IDLE';
      }
    }
  });

  if (freedAcdAgentTn) {
    dispatchNextAcdCall({ store, agentTn: freedAcdAgentTn, now });
  }

  recordCdr({
    store,
    type: call.state === 'RINGING' ? 'A' : 'N',
    cust,
    origId: call.origTn,
    termId: call.sipTrunk || call.trunk || call.termTn,
    startedAt: call.startedAt || (nowMs - 5000),
    endedAt: nowMs,
    dialed: call.outpulsed || call.dialDn,
    route: call.route ?? null,
    now,
  });

  return { ok: true, message: `Call ${call.dialDn} disconnected and CDR logged.` };
}

/**
 * Ensure `acdRuntime` exists on a draft state.
 * @param {PbxState} draft
 */
function ensureAcdRuntime(draft) {
  if (!draft.acdRuntime) {
    draft.acdRuntime = {
      agents: {},
      queue: [],
      stats: { offered: 0, answered: 0, overflowed: 0, abandoned: 0 },
    };
  }
  return draft.acdRuntime;
}

/**
 * Dispatch the oldest queued call for `agentTn`'s queue if the agent is READY and IDLE.
 * @param {{ store: StoreLike, agentTn: string, now?: Date }} params
 * @returns {{ dispatched: boolean, callId?: string, message?: string }}
 */
function dispatchNextAcdCall({ store, agentTn, now }) {
  const state = store.getState();
  const ag = state.acdRuntime?.agents?.[agentTn];
  const term = state.terminals?.[agentTn];
  if (!ag || ag.status !== 'READY' || !term || term.status !== 'IDLE' || unavailableReason(state, agentTn)) {
    return { dispatched: false };
  }
  const queued = (state.acdRuntime?.queue || []).find((q) => q.acdn === ag.acdn);
  if (!queued) return { dispatched: false };

  const nowMs = pbxNow(state, now).getTime();
  const callId = `acd-${queued.origTn}-${ag.acdn}-${nowMs}`;
  store.transact((draft) => {
    const rt = ensureAcdRuntime(draft);
    const idx = rt.queue.findIndex((q) => q.id === queued.id);
    if (idx < 0) return;
    rt.queue.splice(idx, 1);
    rt.stats.answered += 1;
    if (rt.agents[agentTn]) {
      rt.agents[agentTn].status = 'BUSY';
      rt.agents[agentTn].callsHandled += 1;
    }
    if (!draft.activeCalls) draft.activeCalls = [];
    draft.activeCalls.push({
      id: callId,
      origTn: queued.origTn,
      termTn: agentTn,
      dialDn: ag.acdn,
      talkslot: nextTalkslot(draft.activeCalls),
      state: 'RINGING',
      startedAt: nowMs,
      acdQueue: ag.acdn,
      ringingTns: [{ tn: agentTn, key: 0, mode: 'RING' }],
    });
  });
  return {
    dispatched: true,
    callId,
    message: `Queued caller ${queued.origDn} dispatched from ACD ${ag.acdn} → Agent ${ag.agentId} (${term.des}).`,
  };
}

/**
 * Log an ACD agent into a configured LD 23 queue as READY, auto-dispatching any waiting call.
 * @param {{ store: StoreLike, tn: string, acdn: string, agentId?: string, now?: Date }} params
 */
export function acdAgentLogin({ store, tn, acdn, agentId, now }) {
  const state = store.getState();
  const term = state.terminals?.[tn];
  if (!term) return { ok: false, message: `Set ${tn} not found.` };
  if (unavailableReason(store.getState(), tn)) {
    return { ok: false, message: `${term.des} is disabled or unregistered and cannot log in to ACD.` };
  }
  const q = state.acdQueues?.[acdn];
  if (!q) return { ok: false, message: `ACD Queue ${acdn} does not exist (configure in LD 23).` };

  const nowMs = pbxNow(state, now).getTime();
  const resolvedId = (agentId && agentId.trim()) || getPrimaryDn(term) || '1001';
  store.transact((draft) => {
    const rt = ensureAcdRuntime(draft);
    rt.agents[tn] = {
      tn,
      agentId: resolvedId,
      acdn,
      status: 'READY',
      readySince: nowMs,
      callsHandled: rt.agents[tn]?.callsHandled || 0,
    };
  });

  const disp = dispatchNextAcdCall({ store, agentTn: tn, now });
  return {
    ok: true,
    dispatched: disp.dispatched,
    message: disp.dispatched
      ? `Agent ${resolvedId} (${term.des}) logged into ACD ${acdn} READY. ${disp.message}`
      : `Agent ${resolvedId} (${term.des}) logged into ACD ${acdn} (READY).`,
  };
}

/**
 * Toggle an ACD agent between READY and NOT_READY (Make Busy / Aux).
 * @param {{ store: StoreLike, tn: string, status: 'READY' | 'NOT_READY', now?: Date }} params
 */
export function acdAgentSetStatus({ store, tn, status, now }) {
  const state = store.getState();
  const ag = state.acdRuntime?.agents?.[tn];
  if (!ag || ag.status === 'LOGGED_OUT') {
    return { ok: false, message: `Set ${tn} is not logged into an ACD queue.` };
  }
  if (ag.status === 'BUSY') {
    return { ok: false, message: `Agent ${ag.agentId} is currently on an active ACD call.` };
  }
  const nowMs = pbxNow(state, now).getTime();
  store.transact((draft) => {
    const rt = ensureAcdRuntime(draft);
    if (rt.agents[tn]) {
      rt.agents[tn].status = status;
      if (status === 'READY') rt.agents[tn].readySince = nowMs;
    }
  });
  const disp = status === 'READY' ? dispatchNextAcdCall({ store, agentTn: tn, now }) : { dispatched: false, message: '' };
  return {
    ok: true,
    dispatched: disp.dispatched,
    message: disp.dispatched
      ? `Agent ${ag.agentId} set to READY. ${disp.message}`
      : `Agent ${ag.agentId} is now ${status === 'READY' ? 'READY (Available)' : 'NOT READY (Make Busy)'}.`,
  };
}

/**
 * Log an ACD agent out of their queue.
 * @param {{ store: StoreLike, tn: string }} params
 */
export function acdAgentLogout({ store, tn }) {
  const state = store.getState();
  const ag = state.acdRuntime?.agents?.[tn];
  if (!ag || ag.status === 'LOGGED_OUT') {
    return { ok: false, message: `Set ${tn} is already logged out.` };
  }
  if (ag.status === 'BUSY') {
    return { ok: false, message: `Finish the active ACD call before logging out Agent ${ag.agentId}.` };
  }
  store.transact((draft) => {
    const rt = ensureAcdRuntime(draft);
    if (rt.agents[tn]) rt.agents[tn].status = 'LOGGED_OUT';
  });
  return { ok: true, message: `Agent ${ag.agentId} logged out of ACD ${ag.acdn}.` };
}

/**
 * Force-overflow (or abandon) a waiting queued ACD call to the queue's NCFW destination.
 * @param {{ store: StoreLike, session?: SessionLike | null, queuedId: string, now?: Date }} params
 */
export function acdOverflowQueuedCall({ store, session, queuedId, now }) {
  const state = store.getState();
  const queued = (state.acdRuntime?.queue || []).find((q) => q.id === queuedId);
  if (!queued) return { ok: false, message: 'Queued call not found.' };
  const acdQueue = state.acdQueues?.[queued.acdn];
  const nowMs = pbxNow(state, now).getTime();

  store.transact((draft) => {
    const rt = ensureAcdRuntime(draft);
    const idx = rt.queue.findIndex((q) => q.id === queuedId);
    if (idx >= 0) rt.queue.splice(idx, 1);
    if (acdQueue?.ncfw) rt.stats.overflowed += 1;
    else rt.stats.abandoned += 1;
    if (draft.terminals[queued.origTn]?.status === 'BUSY') {
      draft.terminals[queued.origTn].status = 'IDLE';
    }
  });

  if (!acdQueue?.ncfw) {
    return { ok: true, message: `Queued call from ${queued.origDn} in ACD ${queued.acdn} abandoned (no NCFW set).` };
  }

  if (acdQueue.ncfw === '5555') {
    const vm = leaveVoicemail({ store, tn: queued.origTn });
    recordCdr({
      store,
      type: 'N',
      cust: acdQueue.cust,
      origId: queued.origTn,
      termId: '5555',
      startedAt: queued.enqueuedAt,
      endedAt: nowMs,
      dialed: queued.acdn,
      route: null,
      now,
    });
    return { ok: true, message: `Queued call from ${queued.origDn} overflowed from ACD ${queued.acdn} → NCFW 5555. ${vm.message}` };
  }

  const res = dialFromPhone({ store, session, fromTn: queued.origTn, dialed: acdQueue.ncfw, now });
  return { ok: res.ok, message: `ACD ${queued.acdn} overflow → NCFW ${acdQueue.ncfw}: ${res.message}` };
}

/**
 * Emit a live SIP signaling trace message (LD 117 ENL SIPT).
 * @param {{
 *   store: StoreLike,
 *   session?: SessionLike | null,
 *   trunkId: string,
 *   callId: string,
 *   dir: 'OUT' | 'IN',
 *   method: string,
 *   fromUri: string,
 *   toUri: string,
 *   statusText?: string,
 *   now?: Date,
 * }} params
 */
export function emitSipTrace({
  store,
  session,
  trunkId,
  callId,
  dir,
  method,
  fromUri,
  toUri,
  statusText,
  now,
}) {
  const state = store.getState();
  const when = pbxNow(state, now);
  const tod = formatTod(when);
  const arrow = dir === 'OUT' ? '>>>' : '<<<';
  const header = `SIP ${trunkId} ${arrow} ${method}${statusText ? ` (${statusText})` : ''}  Call-ID:${callId}  TOD ${tod}`;
  const lines = [
    header,
    `  From: <${fromUri}>  To: <${toUri}>`,
  ];

  /** @type {import('../store/schema.js').SipTraceEntry} */
  let entry = {
    id: 0,
    trunkId,
    callId,
    dir,
    method,
    fromUri,
    toUri,
    timeStr: tod,
    lines,
  };

  store.transact((draft) => {
    if (!draft.sipTrace) draft.sipTrace = { enabled: false, seq: 0, log: [] };
    draft.sipTrace.seq += 1;
    entry.id = draft.sipTrace.seq;
    draft.sipTrace.log.push(entry);
    if (draft.sipTrace.log.length > 120) {
      draft.sipTrace.log.splice(0, draft.sipTrace.log.length - 120);
    }
  });

  if (state.sipTrace?.enabled && session) {
    session.emitUnsolicited(lines);
  }
  return entry;
}

/**
 * Place a simulated outbound SIP trunk call with live SIP INVITE/100/180/200/ACK (or error) trace.
 * @param {{
 *   store: StoreLike,
 *   session?: SessionLike | null,
 *   fromTn: string,
 *   dialed: string,
 *   trunkId?: string,
 *   failCode?: number,
 *   now?: Date,
 * }} params
 */
export function placeSipCall({ store, session, fromTn, dialed, trunkId, failCode = 0, now }) {
  const state = store.getState();
  const orig = state.terminals?.[fromTn];
  const clean = String(dialed || '').trim();
  if (!orig) return { ok: false, outcome: 'BLOCKED', message: `Originating set ${fromTn} not found.` };
  const blocked = unavailableReason(state, fromTn);
  if (blocked) return { ok: false, outcome: 'BLOCKED', message: blocked };
  if (!clean || !/^\d+$/.test(clean)) {
    return { ok: false, outcome: 'BLOCKED', message: 'Enter digits to dial over SIP trunk.' };
  }
  const trunks = state.sipTrunks || {};
  const chosenId = trunkId || Object.keys(trunks)[0];
  const trunk = chosenId ? trunks[chosenId] : null;
  if (!trunk) return { ok: false, outcome: 'BLOCKED', message: 'No SIP trunk configured (add one in LD 117 NEW SIP).' };
  if (!trunk.enabled) return { ok: false, outcome: 'BLOCKED', message: `SIP trunk ${trunk.id} is disabled (run ENL SIP ${trunk.id} in LD 117).` };
  if (!trunk.registered) return { ok: false, outcome: 'BLOCKED', message: `SIP trunk ${trunk.id} is UNREG with ${trunk.host}:${trunk.port}.` };

  const nowMs = pbxNow(state, now).getTime();
  const origDn = getPrimaryDn(orig) || fromTn;
  const sipCallId = `sip-${Math.abs(nowMs % 100000).toString(16)}@${trunk.nrsDomain}`;
  const fromUri = `sip:${origDn}@${trunk.nrsDomain}`;
  const toUri = `sip:${clean}@${trunk.host}:${trunk.port}`;

  emitSipTrace({ store, session, trunkId: trunk.id, callId: sipCallId, dir: 'OUT', method: `INVITE ${toUri} SIP/2.0`, fromUri, toUri, now });
  emitSipTrace({ store, session, trunkId: trunk.id, callId: sipCallId, dir: 'IN', method: '100 Trying', fromUri, toUri, now });

  if (failCode > 0) {
    const reasonMap = /** @type {Record<number, string>} */ ({
      403: 'Forbidden',
      404: 'Not Found',
      486: 'Busy Here',
      503: 'Service Unavailable',
    });
    const reason = reasonMap[failCode] || 'Error';
    emitSipTrace({ store, session, trunkId: trunk.id, callId: sipCallId, dir: 'IN', method: `${failCode} ${reason}`, fromUri, toUri, now });
    emitSipTrace({ store, session, trunkId: trunk.id, callId: sipCallId, dir: 'OUT', method: 'ACK', fromUri, toUri, now });
    recordCdr({
      store,
      type: 'A',
      cust: orig.cust,
      origId: fromTn,
      termId: trunk.id,
      startedAt: nowMs,
      endedAt: nowMs,
      dialed: clean,
      route: trunk.route,
      cause: `SIP_${failCode}`,
      now,
    });
    return {
      ok: false,
      outcome: 'REJECTED',
      message: `SIP ${trunk.id} rejected ${clean}: ${failCode} ${reason}.`,
    };
  }

  emitSipTrace({ store, session, trunkId: trunk.id, callId: sipCallId, dir: 'IN', method: '180 Ringing', fromUri, toUri, now });
  emitSipTrace({ store, session, trunkId: trunk.id, callId: sipCallId, dir: 'IN', method: '200 OK', fromUri, toUri, statusText: 'SDP G.711u', now });
  emitSipTrace({ store, session, trunkId: trunk.id, callId: sipCallId, dir: 'OUT', method: 'ACK', fromUri, toUri, now });

  const callId = `sipcall-${fromTn}-${clean}-${nowMs}`;
  store.transact((draft) => {
    draft.terminals[fromTn].status = 'BUSY';
    if (!draft.activeCalls) draft.activeCalls = [];
    draft.activeCalls.push({
      id: callId,
      origTn: fromTn,
      termTn: trunk.id,
      dialDn: clean,
      talkslot: nextTalkslot(draft.activeCalls),
      state: 'EXTERNAL',
      startedAt: nowMs,
      route: trunk.route,
      outpulsed: clean,
      sipTrunk: trunk.id,
      sipCallId,
    });
  });

  return {
    ok: true,
    callId,
    outcome: 'CONNECTED',
    message: `SIP call connected via ${trunk.id} (${trunk.host}:${trunk.port} ${trunk.transport}) → ${clean}.`,
  };
}

/**
 * One-click helper to provision an E1 PRI2 loop (30 B-channels + ch 31 DCH), Route, and 30 DID trunks.
 * @param {{ store: StoreLike, loop?: number, dch?: number, route?: number }} params
 */
export function provisionE1Pri2Loop({ store, loop = 16, dch = 6, route = 3 }) {
  const state = store.getState();
  if (state.hardware.dloops[loop]) {
    return { ok: false, message: `Digital loop ${loop} already exists.` };
  }
  store.transact((draft) => {
    const channels = /** @type {Record<number, any>} */ ({});
    for (let ch = 1; ch <= 30; ch += 1) {
      channels[ch] = { kind: 'BEARER', status: 'IDLE', route };
      const tn = `${pad3(loop)} ${pad2(ch)}`;
      draft.trunks[tn] = {
        type: 'DID',
        des: 'EURO_E1',
        cust: 0,
        ncos: 0,
        rtmb: [route, ch],
        tgar: 1,
        cls: ['UNR', 'DTN'],
        status: 'IDLE',
      };
    }
    channels[31] = { kind: 'DCH', status: 'IDLE' };
    draft.hardware.dchannels[dch] = {
      loop,
      app: 'OPER',
      link: 'EST ACTV',
      auto: true,
      des: 'EURO_PRI2',
    };
    draft.hardware.dloops[loop] = {
      kind: 'PRI2',
      frame: 'CRC4',
      enabled: true,
      dch,
      channels,
    };
    if (!draft.routes[route]) {
      draft.routes[route] = {
        cust: 0,
        rout: route,
        des: 'EURO_PRI2',
        tktp: 'DID',
        esn: 'YES',
        dtrk: 'YES',
        dgtp: 'PRI2',
        isdn: 'YES',
        mode: 'PRA',
        dch,
        ifc: 'EURO',
        icog: 'IAO',
        srch: 'LIN',
        trmb: 'YES',
        acod: `700${route}`,
        targ: [1],
        clen: 1,
        cdr: 'YES',
      };
    }
  });
  return { ok: true, message: `Provisioned E1 PRI2 Loop ${loop} (30B+D, DCH ${dch}, Route ${route}, 30 DID trunks).` };
}

/**
 * One-click helper to create Customer 1 (Multi-Customer lab setup).
 * @param {{ store: StoreLike, cust?: number }} params
 */
export function createCustomer1({ store, cust = 1 }) {
  const state = store.getState();
  if (state.customers[cust]) {
    return { ok: false, message: `Customer ${cust} already exists.` };
  }
  store.transact((draft) => {
    const built = buildDefaultCustomer(cust);
    draft.customers[cust] = built.customer;
    draft.esn[cust] = built.esn;
  });
  return { ok: true, message: `Created Customer ${cust} (CDB + CPND + ESN). Build stations under CUST ${cust} in LD 11.` };
}
