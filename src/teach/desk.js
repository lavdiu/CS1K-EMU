// @ts-check
import { isLineDead, primaryDn } from '../store/rules.js';
import { unavailableReason } from '../engine/call-sim.js';
import { hangupCall } from './simulate.js';

/**
 * Checks a technician does away from the terminal: at the desk and in the wiring closet.
 * They live in the side panel only. Each one is noted in the study log as `DESK:<id>`.
 *
 * @typedef {'CALL USER' | 'GOOD PHONE' | 'OTHER JACK' | 'CLOSET' | 'NEW PHONE' | 'NEW CABLE' | 'END CALLS'} DeskActionId
 * @typedef {import('../store/schema.js').PbxState} PbxState
 */

/** @type {Record<DeskActionId, string>} */
export const DESK_LABELS = {
  'CALL USER': 'Ask the user to try again',
  'GOOD PHONE': 'Plug a working phone into this jack',
  'OTHER JACK': 'Take this phone to a jack that works',
  CLOSET: 'Plug a working phone straight into the port (wiring closet)',
  'NEW PHONE': 'Replace the phone',
  'NEW CABLE': 'Replace the cable',
  'END CALLS': 'Ask the callers to finish',
};

/** @type {DeskActionId[]} */
export const LINE_CHECKS = ['CALL USER', 'GOOD PHONE', 'OTHER JACK', 'CLOSET', 'NEW PHONE', 'NEW CABLE'];

/**
 * Do one desk action.
 * @param {{ store: any }} env
 * @param {DeskActionId} action
 * @param {string} dn the phone the ticket is about
 * @returns {string} what the technician sees
 */
export function runDeskAction({ store }, action, dn) {
  if (action === 'END CALLS') {
    const calls = [...(store.getState().activeCalls ?? [])];
    calls.forEach((c) => hangupCall(store, c.id));
    return calls.length > 0 ? 'They said goodbye and hung up.' : 'Nobody is in a call.';
  }

  const fault = store.getState().lineFault;
  if ((action === 'NEW PHONE' && fault?.part === 'phone') || (action === 'NEW CABLE' && fault?.part === 'cable')) {
    store.transact((/** @type {PbxState} */ d) => { delete d.lineFault; });
  }

  /** @type {PbxState} */
  const state = store.getState();
  const tn = Object.keys(state.terminals).find((t) => primaryDn(state.terminals[t]) === dn);
  if (!tn) return `No port has number ${dn} any more.`;
  const part = state.lineFault?.part;
  // The switch side: the port is broken, or something above it is switched off.
  const portDead = (part === 'port' && isLineDead(state, tn)) || switchedOff(state, tn);
  switch (action) {
    case 'CALL USER':
      return unavailableReason(state, tn) ? 'Still dead.' : 'It works again.';
    case 'GOOD PHONE':
      return portDead || part === 'cable' ? 'The working phone is dead here too.' : 'The working phone works here.';
    case 'OTHER JACK':
      return part === 'phone' ? 'The phone is dead there too.' : 'The phone works there.';
    case 'CLOSET':
      return portDead ? 'The working phone is dead at the port too.' : 'The working phone works at the port.';
    default:
      return `Replaced. ${unavailableReason(state, tn) ? 'Still dead.' : 'It works again.'}`;
  }
}

/** @param {PbxState} state @param {string} tn */
function switchedOff(state, tn) {
  return Boolean(unavailableReason({ ...state, lineFault: undefined }, tn));
}

/**
 * Judge the desk work: the right part was replaced, after a check that proves it.
 * @param {import('./study-log.js').StudyState | undefined} study
 * @param {'phone' | 'cable' | 'port' | null} part what is really broken
 * @returns {string | null} what is wrong, or null
 */
export function deskProblem(study, part) {
  const did = (/** @type {DeskActionId} */ id) => (study?.commands ?? []).includes(`DESK:${id}`);
  if ((did('NEW PHONE') && part !== 'phone') || (did('NEW CABLE') && part !== 'cable')) {
    return 'A part that was fine was replaced. Start over, and test before you replace anything.';
  }
  if (part === 'phone' && !did('GOOD PHONE') && !did('OTHER JACK')) {
    return 'Prove that it is the phone: try a working phone here, or this phone on another jack.';
  }
  if ((part === 'cable' || part === 'port') && !did('CLOSET')) {
    return 'Prove which side is broken: test the port itself in the wiring closet.';
  }
  return null;
}
