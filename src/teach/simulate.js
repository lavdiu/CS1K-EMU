// @ts-check
import { formatDateDMY, formatTimeHHMM } from '../engine/format/header.js';
import { getDnIndex } from '../store/rules.js';
import { recordCdr, unavailableReason } from '../engine/call-sim.js';

/**
 * Lab controls behind the Inspect tab: injected faults, simulated calls and IP registration.
 * Kept free of DOM and UI code so the labs that depend on them can be tested without a browser.
 *
 * @typedef {'XMI001' | 'DTA021' | 'DTA023' | 'TIM001' | 'AUD000'} FaultId
 * @typedef {{ transact: (fn: (draft: any) => any) => any, getState: () => any }} StoreLike
 * @typedef {{ emitUnsolicited: (lines: string[]) => void }} SessionLike
 */

/** Card hit by the simulated polling failure, as `[loop, shelf, card]`. */
export const XMI_FAULT_CARD = /** @type {const} */ ([4, 0, 2]);

/**
 * Inject a fault and print the matching unsolicited message (reference §8.7).
 * @param {{ store: StoreLike, session: SessionLike, now?: Date }} env
 * @param {FaultId | string} faultId
 * @returns {boolean} false when the fault id is unknown
 */
export function triggerFault({ store, session, now }, faultId) {
  const when = now ?? new Date(Date.now() + (store.getState().meta.clockOffsetMs || 0));
  const timeStr = `${formatTimeHHMM(when)}:${String(when.getSeconds()).padStart(2, '0')}`;
  const dateStr = formatDateDMY(when);

  switch (faultId) {
    case 'XMI001': {
      const [l, s, c] = XMI_FAULT_CARD;
      store.transact((draft) => {
        const card = draft.hardware.superloops[l]?.shelves?.[s]?.cards?.[c];
        if (card) card.enabled = false;
      });
      session.emitUnsolicited([`XMI001 ${l} ${s} ${c} XUT`]);
      return true;
    }
    case 'DTA021':
      store.transact((draft) => {
        const dloop = draft.hardware.dloops[12];
        if (dloop) dloop.enabled = false;
        const dch = draft.hardware.dchannels[5];
        if (dch) dch.link = 'RLS';
      });
      session.emitUnsolicited(['DTA021 12', `DCH: 5 RLS RED ALRM TIME: ${timeStr} ${dateStr}`]);
      return true;
    case 'DTA023':
      store.transact((draft) => {
        const dloop = draft.hardware.dloops[12];
        if (dloop) dloop.enabled = true;
        const dch = draft.hardware.dchannels[5];
        if (dch) {
          dch.app = 'OPER';
          dch.link = 'EST ACTV';
        }
      });
      session.emitUnsolicited(['DTA023 12', `DCH: 5 EST CONFIRM TIME: ${timeStr} ${dateStr}`]);
      return true;
    case 'TIM001':
      session.emitUnsolicited([`TIM001 ${formatTimeHHMM(when)} ${dateStr} CPU 0`]);
      return true;
    case 'AUD000':
      session.emitUnsolicited(['DROL000 DAILY ROUTINE BEGIN', 'AUD000']);
      return true;
    default:
      return false;
  }
}

/**
 * Put two sets in a call so LD 80 and LD 32 have something to show.
 * @param {StoreLike} store
 * @param {string} origTn
 * @param {string} termTn
 * @returns {{ ok: boolean, reason?: string }}
 */
export function placeCall(store, origTn, termTn) {
  const state = store.getState();
  const orig = state.terminals[origTn];
  const term = state.terminals[termTn];
  if (!orig || !term) return { ok: false, reason: 'Choose two configured sets.' };
  if (origTn === termTn) return { ok: false, reason: 'A set cannot call itself.' };
  if (orig.status !== 'IDLE' || term.status !== 'IDLE') {
    return { ok: false, reason: 'Cannot place call: both sets must be IDLE (not DSBL or already BUSY).' };
  }

  const reason = unavailableReason(state, origTn) ?? unavailableReason(state, termTn);
  if (reason) return { ok: false, reason };

  let dialDn = term.dn || '';
  if (!dialDn) {
    const hit = Object.entries(getDnIndex(state)).find(([, apps]) => apps.some((a) => a.tn === termTn));
    if (hit) dialDn = hit[0];
  }
  if (!dialDn) return { ok: false, reason: 'The called set has no directory number.' };

  store.transact((draft) => {
    draft.terminals[origTn].status = 'BUSY';
    draft.terminals[termTn].status = 'BUSY';
    if (!draft.activeCalls) draft.activeCalls = [];
    const used = new Set(draft.activeCalls.map((/** @type {any} */ c) => c.talkslot));
    let talkslot = 22;
    while (used.has(talkslot)) talkslot += 1;
    draft.activeCalls.push({
      id: `${origTn}->${termTn}@${Date.now()}`,
      origTn,
      termTn,
      dialDn,
      talkslot,
      state: 'ACTIVE',
      startedAt: Date.now(),
    });
  });
  return { ok: true };
}

/**
 * End a simulated call and return both sets to IDLE.
 * @param {StoreLike} store
 * @param {string} callId
 * @returns {boolean}
 */
export function hangupCall(store, callId) {
  const existing = (store.getState().activeCalls || []).find((/** @type {any} */ c) => c.id === callId);
  if (!existing) return false;
  const origCust = store.getState().terminals?.[existing.origTn]?.cust ?? 0;
  store.transact((draft) => {
    const calls = draft.activeCalls;
    const [removed] = calls.splice(calls.findIndex((/** @type {any} */ c) => c.id === callId), 1);
    for (const tn of [removed.origTn, removed.termTn]) {
      const stillBusy = calls.some((/** @type {any} */ c) => c.origTn === tn || c.termTn === tn);
      if (!stillBusy && draft.terminals[tn]?.status === 'BUSY') draft.terminals[tn].status = 'IDLE';
    }
    if (removed.trunk && draft.trunks[removed.trunk]) {
      draft.trunks[removed.trunk].status = 'IDLE';
      const parts = String(removed.trunk).split(/\s+/).map(Number);
      if (parts.length === 2 && draft.hardware.dloops[parts[0]]?.channels[parts[1]]) {
        draft.hardware.dloops[parts[0]].channels[parts[1]].status = 'IDLE';
      }
    }
  });
  recordCdr({
    store,
    type: 'N',
    cust: origCust,
    origId: existing.origTn,
    termId: existing.trunk || existing.termTn,
    startedAt: existing.startedAt || (Date.now() - 5000),
    endedAt: Date.now(),
    dialed: existing.outpulsed || existing.dialDn,
    route: existing.route ?? null,
  });
  return true;
}

/**
 * Register or unregister an IP set, as if it had been plugged in or unplugged.
 * @param {StoreLike} store
 * @param {string} tn
 * @returns {boolean}
 */
export function toggleIpRegistration(store, tn) {
  const term = store.getState().terminals[tn];
  if (!term || term.registered === undefined) return false;
  store.transact((draft) => {
    const t = draft.terminals[tn];
    t.registered = !t.registered;
    if (t.registered && (!t.ip || t.ip === '0.0.0.0')) t.ip = '10.10.20.99';
  });
  return true;
}
