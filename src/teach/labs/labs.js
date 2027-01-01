// @ts-check
import { getDnIndex, primaryDn } from '../../store/rules.js';
import { LINE_CHECKS, deskProblem } from '../desk.js';
import { createSeedState } from '../../store/seed.js';
import { placeCall, triggerFault } from '../simulate.js';
import { sameDatabase } from './compare.js';
import { ERROR_CLINIC_LABS } from './error-clinic.js';

/**
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 *
 * @typedef {Object} LabCheckResult
 * @property {boolean} ok
 * @property {string} detail
 *
 * @typedef {Object} LabDefinition
 * @property {string} id
 * @property {1 | 2 | 3 | 4 | 5 | 6 | 7 | '11c'} phase
 * @property {string} title
 * @property {string} goal
 * @property {string[]} steps
 * @property {'CS1000E' | 'OPT11C'} [profile] starting database, CS1000E when absent
 * @property {(draft: PbxState) => void} [setup] change to the starting database (working and saved)
 * @property {(env: { store: any, session: any }) => void} [prepare] live event right after the start
 * @property {boolean} [needsInspect] cannot be done with the side panel hidden
 * @property {import('../desk.js').DeskActionId[]} [desk] checks offered outside the terminal
 * @property {string} [deskDn] the phone those checks are about
 * @property {(state: PbxState, persist?: { hasUnsavedChanges: (s: PbxState) => boolean }, study?: import('../study-log.js').StudyState) => LabCheckResult} check
 */

/**
 * Helper to check whether working memory has been saved via LD 43 EDD.
 * @param {PbxState} state
 * @param {{ hasUnsavedChanges: (s: PbxState) => boolean } | undefined} persist
 * @returns {boolean}
 */
function isSaved(state, persist) {
  if (!persist || typeof persist.hasUnsavedChanges !== 'function') return true;
  return !persist.hasUnsavedChanges(state);
}

/**
 * Helper to check whether a terminal has a specific CLS mnemonic active.
 * @param {import('../../store/schema.js').TerminalEntry | undefined} term
 * @param {string} code
 * @returns {boolean}
 */
function hasCls(term, code) {
  if (!term || !term.cls) return false;
  const target = code.toUpperCase();
  return Object.values(term.cls).some((v) => String(v).toUpperCase() === target);
}

/**
 * Whether a command matching the pattern was typed since the lab was started.
 * Entries look like `32:ENLC 4 0 2`; extra spaces are ignored.
 * @param {import('../study-log.js').StudyState | undefined} study
 * @param {RegExp} pattern
 * @returns {boolean}
 */
function typed(study, pattern) {
  return (study?.commands ?? []).some((c) => pattern.test(c.replace(/\s+/g, ' ')));
}

/**
 * How many of the patterns were typed, in this order. Other commands in between do not matter.
 * @param {import('../study-log.js').StudyState | undefined} study
 * @param {RegExp[]} patterns
 * @returns {number}
 */
function stepsDone(study, patterns) {
  let done = 0;
  for (const c of study?.commands ?? []) {
    if (done < patterns.length && patterns[done].test(c.replace(/\s+/g, ' '))) done += 1;
  }
  return done;
}

/** Bring every wired phone up, so that a lab starts without unrelated faults. @param {PbxState} draft */
function allPhonesUp(draft) {
  for (const term of Object.values(draft.terminals)) term.status = 'IDLE';
}

/** Give loop 4 a second shelf with two cards and four phones. @param {PbxState} draft */
function addSecondShelf(draft) {
  draft.hardware.superloops[4].shelves[1] = {
    cards: {
      1: { code: 'NT8D02', kind: 'DLC', enabled: true, serial: 'NNTM60G3AD01' },
      2: { code: 'NT8D02', kind: 'DLC', enabled: true, serial: 'NNTM60G3AD02' },
    },
  };
  /** @type {Array<[string, string, string]>} */
  const phones = [
    ['004 1 01 00', 'STORE1', '4230'], ['004 1 01 01', 'STORE2', '4231'],
    ['004 1 02 00', 'STORE3', '4232'], ['004 1 02 01', 'STORE4', '4233'],
  ];
  for (const [tn, des, dn] of phones) {
    const term = structuredClone(draft.terminals['004 0 02 00']);
    draft.terminals[tn] = { ...term, des, status: 'IDLE', keys: { 0: { feat: 'SCR', dn, clid: 0, marp: true } } };
  }
}

/** @type {LabDefinition[]} */
export const LABS = [
  // ── Phase 1: Read-Only Warm-Up Scavenger Hunts (3 tasks) ──
  {
    id: 'p1-lookup-dn',
    phase: 1,
    title: '0a. Look Up DN 4201 & Free Ports (LD 20)',
    goal: 'Use LD 20 to print the Directory Number Block (DNB) for DN 4201 and list unused 3904 ports with LUVU.',
    steps: [
      'Log in (logi admin1 / 0000) and load LD 20.',
      'Run REQ: PRT -> TYPE: DNB -> CUST 0 -> DN 4201 (Enter through DATE/PAGE/DES).',
      'Run REQ: LUVU -> TYPE: 3904 -> Enter at TN to list free ports, then exit with ****.',
    ],
    check(_state, _persist, study) {
      if (!study) return { ok: false, detail: 'Open LD 20 and run PRT DNB 4201 + LUVU.' };
      const visited20 = study.overlaysVisited.includes(20);
      const ranDnb = study.commands.some((c) => c === '20:DNB' || c === '20:4201');
      const ranLuvu = study.commands.some((c) => c === '20:LUVU');
      if (!visited20 || !ranDnb) {
        return { ok: false, detail: 'Load LD 20 and run PRT -> DNB for DN 4201.' };
      }
      if (!ranLuvu) {
        return { ok: false, detail: 'DNB checked; now run REQ: LUVU in LD 20.' };
      }
      return { ok: true, detail: 'Completed LD 20 DNB lookup and LUVU port scan.' };
    },
  },
  {
    id: 'p1-check-licences',
    phase: 1,
    title: '0b. Check Release & Licence Headroom (LD 22)',
    goal: 'Inspect the switch software release (ISSP) and remaining telephone/TN licences (SLT) in LD 22.',
    steps: [
      'Load LD 22.',
      'Run ISSP to inspect system type, release, and IPMG count.',
      'Run SLT to check analogue, digital, IP, and TN capacities, then exit with ****.',
    ],
    check(_state, _persist, study) {
      if (!study) return { ok: false, detail: 'Load LD 22 and run ISSP + SLT.' };
      const ranIssp = study.commands.some((c) => c === '22:ISSP' || c === '22:ISS');
      const ranSlt = study.commands.some((c) => c === '22:SLT');
      if (!ranIssp) return { ok: false, detail: 'Run ISSP (or ISS) inside LD 22.' };
      if (!ranSlt) return { ok: false, detail: 'ISSP checked; now run SLT in LD 22.' };
      return { ok: true, detail: 'System release (ISSP) and licence table (SLT) inspected.' };
    },
  },
  {
    id: 'p1-audit-ldis',
    phase: 1,
    title: '0c. Audit Disabled Hardware (LD 32)',
    goal: 'Load LD 32 and run STAT and LDIS 4 0 to identify which ports are currently disabled.',
    steps: [
      'Load LD 32.',
      'Run STAT to see DSBL/BUSY counts per loop.',
      'Run LDIS 4 0 to pinpoint disabled units on Loop 4 Shelf 0, then exit with ****.',
    ],
    check(_state, _persist, study) {
      if (!study) return { ok: false, detail: 'Load LD 32 and run STAT + LDIS 4 0.' };
      const ranStat = study.commands.some((c) => c.startsWith('32:STAT'));
      const ranLdis = study.commands.some((c) => c.startsWith('32:LDIS'));
      if (!ranStat) return { ok: false, detail: 'Run STAT inside LD 32.' };
      if (!ranLdis) return { ok: false, detail: 'STAT checked; now run LDIS 4 0 in LD 32.' };
      return { ok: true, detail: 'Hardware summary (STAT) and disabled list (LDIS) checked.' };
    },
  },

  // ── Phase 2: Station Moves, Adds, Changes (8 tasks, each ending with LD 43 EDD) ──
  {
    id: 'p2-add-set',
    phase: 2,
    title: '1. Add a Digital Set (LD 11 NEW)',
    goal: 'Provision a new M3904 digital phone on free port 004 0 01 06 with DN 4220, then save with LD 43 EDD.',
    steps: [
      'Optional: run LD 20 -> LUVU (TYPE: 3904) and PRT TYPE: LUDN to verify 004 0 01 06 and DN 4220 are free.',
      'Load LD 11 -> REQ: NEW, TYPE: 3904, TN 4 0 1 6.',
      'Enter DES NEWUSR, CUST 0, accept defaults until KEY, then enter KEY 0 SCR 4220 and press Enter twice to finish.',
      'Abort back to > with ****, load LD 43, and run EDD to commit to saved storage.',
    ],
    check(state, persist) {
      const term = state.terminals['004 0 01 06'];
      if (!term) return { ok: false, detail: 'Port 004 0 01 06 has no station configured yet.' };
      if (term.type === '500') return { ok: false, detail: 'Port 004 0 01 06 must be a digital set (e.g. 3904).' };
      const hasDn4220 = Object.values(term.keys || {}).some((k) => k?.dn === '4220');
      if (!hasDn4220) return { ok: false, detail: 'Set on 004 0 01 06 needs DN 4220 on a key.' };
      if (!isSaved(state, persist)) return { ok: false, detail: 'Station created, but you still need to save with LD 43 -> EDD.' };
      return { ok: true, detail: `M${term.type} (${term.des}) on 004 0 01 06 with DN 4220 saved.` };
    },
  },
  {
    id: 'p2-change-dn',
    phase: 2,
    title: '2. Change a Directory Number (LD 11 ECHG)',
    goal: "Change Eve's phone (004 0 01 05, M2616) from DN 4205 to unused DN 4225, then save with LD 43 EDD.",
    steps: [
      'Load LD 11 -> REQ: CHG, TYPE: 2616, TN 4 0 1 5.',
      'At ECHG, type YES.',
      'At ITEM, enter KEY 0 SCR 4225, then press Enter at the next ITEM prompt.',
      'Exit with ****, load LD 43, and run EDD.',
    ],
    check(state, persist) {
      const term = state.terminals['004 0 01 05'];
      if (!term) return { ok: false, detail: 'Terminal 004 0 01 05 is missing.' };
      const k0 = term.keys?.[0];
      if (!k0 || k0.dn !== '4225') {
        return { ok: false, detail: `Key 00 on 004 0 01 05 is currently DN ${k0?.dn || '(none)'}; expected 4225.` };
      }
      if (!isSaved(state, persist)) return { ok: false, detail: 'DN changed to 4225; run LD 43 -> EDD to save.' };
      return { ok: true, detail: '004 0 01 05 updated to DN 4225 and saved.' };
    },
  },
  {
    id: 'p2-add-key',
    phase: 2,
    title: '3. Add a Feature Key (LD 11 ECHG)',
    goal: "Add a Call Park (PRK) feature key on Dave's M2616 (004 0 01 04), then save with LD 43 EDD.",
    steps: [
      'Load LD 11 -> REQ: CHG, TYPE: 2616, TN 4 0 1 4.',
      'Enter ECHG YES.',
      'Enter ITEM KEY 2 PRK, then press Enter to commit the edit.',
      'Exit with **** and run LD 43 -> EDD.',
    ],
    check(state, persist) {
      const term = state.terminals['004 0 01 04'];
      if (!term) return { ok: false, detail: 'Terminal 004 0 01 04 is missing.' };
      const hasPrk = Object.values(term.keys || {}).some((k) => k?.feat === 'PRK');
      if (!hasPrk) return { ok: false, detail: '004 0 01 04 does not have a PRK key yet.' };
      if (!isSaved(state, persist)) return { ok: false, detail: 'PRK key added; run LD 43 -> EDD to save.' };
      return { ok: true, detail: 'PRK feature key configured on 004 0 01 04 and saved.' };
    },
  },
  {
    id: 'p2-voicemail',
    phase: 2,
    title: '4. Configure Voicemail Forwarding (FDN/HUNT/MWA/MWK)',
    goal: "Configure Carol's M3904 (004 0 01 03) for voicemail pilot 5555: FDN 5555, HUNT 5555, CLS MWA FNA HTA, and KEY 16 MWK 5555, then save with LD 43 EDD.",
    steps: [
      'Load LD 11 -> REQ: CHG, TYPE: 3904, TN 4 0 1 3, ECHG YES.',
      'Enter ITEM FDN 5555, ITEM HUNT 5555, ITEM CLS MWA FNA HTA, and ITEM KEY 16 MWK 5555.',
      'Press Enter at ITEM to commit, **** to exit, then LD 43 -> EDD.',
    ],
    check(state, persist) {
      const term = state.terminals['004 0 01 03'];
      if (!term) return { ok: false, detail: 'Terminal 004 0 01 03 is missing.' };
      const missing = [];
      if (term.fdn !== '5555') missing.push('FDN 5555');
      if (term.hunt !== '5555') missing.push('HUNT 5555');
      if (!hasCls(term, 'MWA')) missing.push('CLS MWA');
      if (!hasCls(term, 'FNA')) missing.push('CLS FNA');
      if (!hasCls(term, 'HTA')) missing.push('CLS HTA');
      const hasMwk = Object.values(term.keys || {}).some((k) => k?.feat === 'MWK' && k?.dn === '5555');
      if (!hasMwk) missing.push('KEY 16 MWK 5555');
      if (missing.length > 0) return { ok: false, detail: `Missing: ${missing.join(', ')}.` };
      if (!isSaved(state, persist)) return { ok: false, detail: 'Voicemail settings applied; run LD 43 -> EDD to save.' };
      return { ok: true, detail: 'Voicemail forwarding and MWK 5555 saved on 004 0 01 03.' };
    },
  },
  {
    id: 'p2-rename-cpnd',
    phase: 2,
    title: '5. Rename a Caller ID (LD 95)',
    goal: 'Update the CPND name for DN 4203 (currently Carol,Lee) to Carol,White in LD 95, then save with LD 43 EDD.',
    steps: [
      'Load LD 95 -> REQ CHG, TYPE NAME, CUST 0.',
      'Press Enter at DIG, enter DN 4203.',
      'At NAME, enter Carol,White, press Enter at XPLN, DISPLAY_FMT, and DN.',
      'Exit with **** and save with LD 43 -> EDD.',
    ],
    check(state, persist) {
      const entry = state.customers?.[0]?.cpnd?.names?.['4203'];
      if (!entry) return { ok: false, detail: 'CPND entry for DN 4203 is missing.' };
      if (entry.name.toLowerCase() !== 'carol,white') {
        return { ok: false, detail: `DN 4203 CPND name is "${entry.name}"; expected "Carol,White".` };
      }
      if (!isSaved(state, persist)) return { ok: false, detail: 'CPND name updated; run LD 43 -> EDD to save.' };
      return { ok: true, detail: `DN 4203 CPND updated to "${entry.name}" and saved.` };
    },
  },
  {
    id: 'p2-move-set',
    phase: 2,
    title: '6. Move a Digital Phone (LD 11 MOV)',
    goal: 'Move Conference Room A (004 0 02 00, M3904, DN 4210) to port 004 0 02 05, then save with LD 43 EDD.',
    steps: [
      'Load LD 11 -> REQ: MOV, TYPE: 3904.',
      'Enter TN 4 0 2 0 and TOTN 4 0 2 5.',
      'Notice the informational SCH5524 MARP message.',
      'Exit with **** and save with LD 43 -> EDD.',
    ],
    check(state, persist) {
      if (state.terminals['004 0 02 00']) {
        return { ok: false, detail: '004 0 02 00 is still present; move it to 004 0 02 05.' };
      }
      const moved = state.terminals['004 0 02 05'];
      if (!moved) return { ok: false, detail: 'Nothing configured on destination TN 004 0 02 05 yet.' };
      const has4210 = Object.values(moved.keys || {}).some((k) => k?.dn === '4210');
      if (!has4210) return { ok: false, detail: '004 0 02 05 does not carry DN 4210.' };
      if (!isSaved(state, persist)) return { ok: false, detail: 'Phone moved; run LD 43 -> EDD to save.' };
      return { ok: true, detail: 'DN 4210 moved to 004 0 02 05 and saved.' };
    },
  },
  {
    id: 'p2-remove-set',
    phase: 2,
    title: '7. Remove an Analog Set (LD 10 OUT)',
    goal: 'Decommission the unused warehouse analog phone at 004 0 03 02 (TYPE 500), then save with LD 43 EDD.',
    steps: [
      'Load LD 10 -> REQ: OUT, TYPE: 500.',
      'Enter TN 4 0 3 2.',
      'Exit with **** and save with LD 43 -> EDD.',
    ],
    check(state, persist) {
      if (state.terminals['004 0 03 02']) {
        return { ok: false, detail: 'Analog set 004 0 03 02 is still configured.' };
      }
      if (!isSaved(state, persist)) return { ok: false, detail: 'Set removed; run LD 43 -> EDD to save.' };
      return { ok: true, detail: '004 0 03 02 removed and database saved.' };
    },
  },
  {
    id: 'p2-enable-set',
    phase: 2,
    title: '8. Find & Enable the Disabled Digital Set (LD 32)',
    goal: 'Locate the disabled digital phone on superloop 4 shelf 0, enable it with ENLU, and save with LD 43 EDD.',
    steps: [
      'Load LD 32 and run LDIS 4 0 (or STAT 4 0 2) to spot disabled unit 004 0 02 02 (LAB1).',
      'Run ENLU 4 0 2 2 to restore it to IDLE.',
      'Verify with STAT 4 0 2 2, exit with ****, and run LD 43 -> EDD.',
    ],
    check(state, persist) {
      const term = state.terminals['004 0 02 02'];
      if (!term) return { ok: false, detail: 'Terminal 004 0 02 02 is missing.' };
      if (term.status === 'DSBL') return { ok: false, detail: '004 0 02 02 is still DSBL. Run LD 32 -> ENLU 4 0 2 2.' };
      if (!isSaved(state, persist)) return { ok: false, detail: 'Set enabled; run LD 43 -> EDD to save.' };
      return { ok: true, detail: '004 0 02 02 is IDLE and saved.' };
    },
  },

  // ── Phase 3: Troubleshooting & Maintenance (4 tasks) ──
  {
    id: 'p3-pri-restore',
    phase: 3,
    title: '9. Diagnose & Restore a PRI Loop / D-Channel (LD 60 & LD 96)',
    goal: 'The PRI span on Loop 12 has just alarmed (DTA021). Bring the loop and its D-channel 5 back into service.',
    prepare: (env) => { triggerFault(env, 'DTA021'); },
    steps: [
      'Read the DTA021 and DCH alarm lines in the terminal, then log in.',
      'Load LD 60 -> STAT 12, then ENLL 12 to re-enable the PRI digital loop; exit with ****.',
      'Load LD 96 -> STAT DCH, then EST DCH 5 to restore signaling (ENL DCH 5 first if it shows DSBL).',
    ],
    check(state, _persist, study) {
      const dloop = state.hardware.dloops?.[12];
      const dch = state.hardware.dchannels?.[5];
      if (!dloop?.enabled) {
        return { ok: false, detail: 'PRI Loop 12 is still disabled. Run LD 60 -> ENLL 12.' };
      }
      if (!dch || dch.app !== 'OPER' || dch.link !== 'EST ACTV') {
        return { ok: false, detail: `DCH 5 is ${dch?.app || '?'} / ${dch?.link || '?'}; run LD 96 -> ENL DCH 5 and EST DCH 5.` };
      }
      if (!typed(study, /^60:ENLL 12$/) || !typed(study, /^96:EST DCH 5$/)) {
        return { ok: false, detail: 'Restore it from the terminal: ENLL 12 in LD 60 and EST DCH 5 in LD 96.' };
      }
      return { ok: true, detail: 'PRI Loop 12 enabled and D-channel 5 is OPER / EST ACTV.' };
    },
  },
  {
    id: 'p3-card-recover',
    phase: 3,
    title: '10. Recover a Failed Line Card (LD 32)',
    goal: 'A line card has just failed polling (XMI001). Find it from the alarm line, inspect it, and bring it back into service.',
    prepare: (env) => { triggerFault(env, 'XMI001'); },
    steps: [
      'Read the card address from the XMI001 line in the terminal, then log in and load LD 32 and run STAT 4 0 2 to inspect the disabled card.',
      'Run ENLC 4 0 2 to bring the NT8D02 card and its units back into service.',
    ],
    check(state, _persist, study) {
      const card = state.hardware.superloops?.[4]?.shelves?.[0]?.cards?.[2];
      if (!card?.enabled) {
        return { ok: false, detail: 'Card 004 0 02 is still disabled. Run LD 32 -> ENLC 4 0 2.' };
      }
      if (!typed(study, /^32:ENLC 4 0 2$/)) {
        return { ok: false, detail: 'Restore the card from the terminal with ENLC in LD 32.' };
      }
      return { ok: true, detail: 'Card 004 0 02 recovered and enabled.' };
    },
  },
  {
    id: 'p3-call-trace',
    phase: 3,
    title: '11. Trace an Active Call (LD 80)',
    goal: 'Reception (004 0 01 00) is on a call with Alice (004 0 01 01). Trace the live call in LD 80.',
    prepare: ({ store }) => { placeCall(store, '004 0 01 00', '004 0 01 01'); },
    steps: [
      'Log in and load LD 32; STAT 4 0 1 shows both sets as BUSY.',
      'Load LD 80 and run TRAC 4 0 1 0 (or TRAC 0 4200) to inspect ORIG, TERM, and TALKSLOT.',
    ],
    check(state, _persist, study) {
      const calls = state.activeCalls || [];
      if (calls.length === 0) {
        return { ok: false, detail: 'The call has ended. Restart the lab, or place one in Inspect -> Simulated Call.' };
      }
      if (!typed(study, /^80:TRAC (4 0 1 [01]|0 420[01])$/)) {
        return { ok: false, detail: 'The call is up; trace one of its two sets with TRAC in LD 80.' };
      }
      const c = calls[0];
      return {
        ok: true,
        detail: `Traced call ${c.origTn} -> ${c.termTn} (DN ${c.dialDn}, talkslot ${c.talkslot}).`,
      };
    },
  },
  {
    id: 'p3-ip-verify',
    phase: 3,
    title: '12. Bring Up & Verify an IP Phone (LD 117)',
    goal: 'Register spare IP phone 096 0 00 03 (DN 4303) in Inspect, then verify it with STIP TN and PRT ZONE ALL in LD 117.',
    needsInspect: true,
    steps: [
      'In Inspect -> IP Phone Registration, select 096 0 00 03 (SPAREIP) and click Toggle Registration.',
      'Load LD 117 (=> prompt) and run STIP TN 96 0 0 3 and PRT DNIP 4303 0.',
      'Run PRT ZONE ALL to confirm Zone 1 bandwidth settings, then exit with ****.',
    ],
    check(state, _persist, study) {
      const ipSet = state.terminals['096 0 00 03'];
      if (!ipSet) return { ok: false, detail: 'IP set 096 0 00 03 is missing.' };
      if (!ipSet.registered) {
        return { ok: false, detail: '096 0 00 03 is still UNREG. Toggle its registration in Inspect.' };
      }
      const idx = getDnIndex(state);
      const has4303 = Boolean(idx['4303']?.some((a) => a.tn === '096 0 00 03'));
      if (!has4303) {
        return { ok: false, detail: '096 0 00 03 is registered, but DN 4303 is missing.' };
      }
      if (!typed(study, /^117:STIP TN 96 0 0 3$/)) {
        return { ok: false, detail: 'The phone is registered; now verify it with STIP TN 96 0 0 3 in LD 117.' };
      }
      if (!typed(study, /^117:PRT ZONE /)) {
        return { ok: false, detail: 'STIP checked; now run PRT ZONE ALL in LD 117.' };
      }
      return { ok: true, detail: `096 0 00 03 is REG (${ipSet.ip || 'IP assigned'}) in Zone ${ipSet.zone ?? 1}.` };
    },
  },

  // ── Phase 4: Dial Plan, ESN & IP Infrastructure (4 tasks) ──
  {
    id: 'p4-new-zone',
    phase: 4,
    title: '13. Add an IP Bandwidth Zone (LD 117)',
    goal: 'Create Zone 3 in LD 117 for a new remote branch office, then save with LD 43 EDD.',
    steps: [
      'Load LD 117 (=> prompt).',
      'Run PRT ZONE ALL to inspect existing Zones 1 and 2.',
      'Run NEW ZONE 3 4096 BQ 1024 BQ BMG, then exit with **** and save with LD 43 -> EDD.',
    ],
    check(state, persist) {
      const z = state.zones?.[3];
      if (!z) return { ok: false, detail: 'Zone 3 does not exist yet. Run LD 117 -> NEW ZONE 3 ...' };
      if (!isSaved(state, persist)) return { ok: false, detail: 'Zone 3 created; run LD 43 -> EDD to save.' };
      return { ok: true, detail: `Zone 3 configured (${z.intraBw}/${z.interBw} kbps, ${z.intent}) and saved.` };
    },
  },
  {
    id: 'p4-virtual-supl',
    phase: 4,
    title: '14. Build a Virtual Superloop (LD 97)',
    goal: 'Add virtual superloop 100 in LD 97 (`SUPL V100`) for future IP sets, then save with LD 43 EDD.',
    steps: [
      'Load LD 97 -> REQ CHG, TYPE SUPL.',
      'At SUPL, enter V100 to create virtual superloop 100.',
      'Exit with **** and save with LD 43 -> EDD.',
    ],
    check(state, persist) {
      const loop = state.hardware.superloops?.[100];
      if (!loop || loop.kind !== 'VIRTUAL') {
        return { ok: false, detail: 'Virtual superloop 100 not created yet (LD 97 -> CHG -> SUPL -> V100).' };
      }
      if (!isSaved(state, persist)) return { ok: false, detail: 'Virtual superloop 100 created; run LD 43 -> EDD to save.' };
      return { ok: true, detail: 'Virtual superloop 100 (VIRTUAL) created and saved.' };
    },
  },
  {
    id: 'p4-esn-spn',
    phase: 4,
    title: '15. Add an ESN Special Number Route (LD 90)',
    goal: 'Map special number 411 (`SPN 411`, `FLEN 3`) to Route List Index 1 (`RLI 1`) in LD 90, then test 9411 in Inspect -> Route Tracer.',
    steps: [
      'Load LD 90 -> REQ NEW, CUST 0, FEAT NET, TRAN AC1, TYPE SPN.',
      'Enter SPN 411, FLEN 3, INPL YES, RLI 1.',
      'Exit with **** and verify 9411 routes via Route 0 in Inspect -> Route Tracer.',
    ],
    check(state) {
      const spn = state.esn?.[0]?.net?.spn?.['411'];
      if (!spn) return { ok: false, detail: 'SPN 411 is not configured in LD 90 yet.' };
      if (spn.rli !== 1) return { ok: false, detail: `SPN 411 points to RLI ${spn.rli}; expected RLI 1.` };
      return { ok: true, detail: `SPN 411 (FLEN ${spn.flen}) mapped to RLI 1.` };
    },
  },
  {
    id: 'p4-nctl-frl',
    phase: 4,
    title: '16. Raise NCOS 1 FRL for Long-Distance Access (LD 87)',
    goal: 'Lobby (004 0 03 00, NCOS 1) is currently blocked from 9-212-555-1234 (RLI 2 needs FRL 3). Raise NCOS 1 to FRL 3 in LD 87.',
    steps: [
      'Optional: test 92125551234 from 004 0 03 00 in Inspect -> Route Tracer to see the FRL block.',
      'Load LD 87 -> REQ CHG, CUST 0, FEAT NCTL.',
      'Enter NCOS 1 and FRL 3, then exit with **** and re-test 92125551234 in Route Tracer.',
    ],
    check(state) {
      const frl = state.esn?.[0]?.nctl?.[1];
      if (frl === undefined || frl < 3) {
        return { ok: false, detail: `NCOS 1 currently maps to FRL ${frl ?? '?'}; raise it to at least 3 in LD 87.` };
      }
      return { ok: true, detail: `NCOS 1 now maps to FRL ${frl}; Lobby can reach RLI 2.` };
    },
  },

  // ── Phase 5: Speed Call & Feature Overlays (2 tasks) ──
  {
    id: 'p5-speed-call',
    phase: 5,
    title: '17. Add a System Speed Call Entry (LD 18)',
    goal: 'Add entry 0003 -> 98005550199 to System Speed Call list 0000 in LD 18.',
    steps: [
      'Load LD 18 -> REQ CHG, TYPE SSC, LSNO 0000.',
      'Accept NCOS and DNSZ defaults with Enter.',
      'At ENTR, type 0003 98005550199, press Enter to finish, and exit with ****.',
    ],
    check(state) {
      const val = state.speedCalls?.['0000']?.entries?.['0003'];
      if (!val) return { ok: false, detail: 'Entry 0003 is not in speed call list 0000 yet.' };
      return { ok: true, detail: `Speed call 0000 entry 0003 set to ${val}.` };
    },
  },
  {
    id: 'p5-acd-ffc',
    phase: 5,
    title: '18. Configure an ACD Queue & Feature Code (LD 23 & LD 57)',
    goal: 'Create ACD pilot queue 5001 (MAXP 12) in LD 23 and map PRK to *75 in LD 57.',
    steps: [
      'Load LD 23 -> REQ: NEW, TYPE: ACD, CUST 0, ACDN 5001, MAXP 12, Enter at NCFW, then ****.',
      'Load LD 57 -> REQ NEW, TYPE FFC, CUST 0, FEAT PRK, CODE *75, then ****.',
    ],
    check(state) {
      const q = state.acdQueues?.['5001'];
      if (!q) return { ok: false, detail: 'ACD queue 5001 is not configured in LD 23 yet.' };
      const ffc = (state.ffcs || []).find((f) => f.feat === 'PRK' && f.code === '*75');
      if (!ffc) return { ok: false, detail: 'ACD 5001 created; still need FFC PRK -> *75 in LD 57.' };
      return { ok: true, detail: `ACD 5001 (MAXP ${q.maxp}) and FFC PRK (*75) configured.` };
    },
  },

  // ── Option 11C Profile Labs (2 tasks) ──
  {
    id: '11c-enable-unit',
    phase: '11c',
    title: '19. Option 11C: Inspect Card 2 & Enable 02 02 (LD 32)',
    goal: 'On an Option 11C (c u addressing), inspect Card 2 and restore disabled unit 02 02.',
    profile: 'OPT11C',
    steps: [
      'Log in and load LD 32.',
      'Run STAT 2 (note 1-arg card syntax) and ENLU 2 2 (note 2-arg c u syntax), then save with LD 43 -> EDD.',
    ],
    check(state, persist) {
      if (state.meta.profile !== 'OPT11C') {
        return { ok: false, detail: 'This lab runs on the Option 11C database; press Start lab.' };
      }
      const term = state.terminals['02 02'];
      if (!term) return { ok: false, detail: 'Terminal 02 02 is missing.' };
      if (term.status === 'DSBL') return { ok: false, detail: '02 02 is still DSBL. Run LD 32 -> ENLU 2 2.' };
      if (!isSaved(state, persist)) return { ok: false, detail: 'Enabled 02 02; run LD 43 -> EDD to save.' };
      return { ok: true, detail: 'Option 11C unit 02 02 is IDLE and saved.' };
    },
  },
  {
    id: '11c-add-set',
    phase: '11c',
    title: '20. Option 11C: Add a Digital Set on 01 06 (LD 11)',
    goal: 'In Option 11C mode, provision a 3904 digital phone on short TN 1 6 with DN 4260 and save via EDD.',
    profile: 'OPT11C',
    steps: [
      'Load LD 11 -> REQ: NEW, TYPE: 3904, TN 1 6.',
      'Enter DES OPT11C, CUST 0, defaults until KEY, then KEY 0 SCR 4260 and Enter twice.',
      'Exit with **** and save with LD 43 -> EDD.',
    ],
    check(state, persist) {
      if (state.meta.profile !== 'OPT11C') {
        return { ok: false, detail: 'This lab runs on the Option 11C database; press Start lab.' };
      }
      const term = state.terminals['01 06'];
      if (!term) return { ok: false, detail: 'Port 01 06 has no station configured yet.' };
      const hasDn = Object.values(term.keys || {}).some((k) => k?.dn === '4260');
      if (!hasDn) return { ok: false, detail: 'Port 01 06 needs DN 4260 on a key.' };
      if (!isSaved(state, persist)) return { ok: false, detail: '01 06 created; run LD 43 -> EDD to save.' };
      return { ok: true, detail: 'Option 11C 3904 on 01 06 (DN 4260) created and saved.' };
    },
  },

  // ── Expanded Card & Line Practice Labs (5 tasks) ──
  {
    id: 'p2-equip-card',
    phase: 2,
    title: '21. Equip a New Line Card & Verify ID (LD 17 & LD 32)',
    goal: 'Check empty shelf slots in LD 20 (LUC), equip an NT8D02 digital line card in slot 004 0 05 via LD 17 CEQU MG_CARD, verify with LD 32 IDC, and save.',
    steps: [
      'Run LD 20 -> REQ: LUC -> TN 4 0 to confirm slot 004 0 05 is UNEQ, then ****.',
      'Load LD 17 -> REQ: CHG -> TYPE: CEQU -> Enter to skip DLOP -> at MG_CARD enter 4 0 5 NT8D02 -> ****.',
      'Verify in LD 32 with STAT 4 0 and IDC 4 0 5, then save with LD 43 -> EDD.',
    ],
    check(state, persist) {
      const card = state.hardware.superloops?.[4]?.shelves?.[0]?.cards?.[5];
      if (!card) {
        return { ok: false, detail: 'Card 004 0 05 is not equipped yet (use LD 17 -> CHG -> CEQU -> MG_CARD 4 0 5 NT8D02).' };
      }
      if (card.code !== 'NT8D02') {
        return { ok: false, detail: `Card 004 0 05 is ${card.code}; expected NT8D02.` };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'Card 004 0 05 equipped; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'Card 004 0 05 (NT8D02) equipped, enabled, and saved.' };
    },
  },
  {
    id: 'p2-card-disable-enable',
    phase: 2,
    title: '22. Disable & Bring Back a Card (LD 32 DISI / ENLC)',
    goal: 'Audit Card 2 in LD 32, safely take it offline with DISI 4 0 2, bring it back with ENLC 4 0 2, and keep all its units IDLE.',
    steps: [
      'Load LD 32 and run IDC 4 0 2 to inspect Card 2.',
      'Run DISI 4 0 2 -> STAT 4 0 (confirms DSBL), then ENLC 4 0 2 -> STAT 4 0 2 -> ****.',
    ],
    check(state, _persist, study) {
      const card = state.hardware.superloops?.[4]?.shelves?.[0]?.cards?.[2];
      if (!card?.enabled) {
        return { ok: false, detail: 'Card 004 0 02 is still disabled. Bring it back with ENLC 4 0 2.' };
      }
      const cmds = study?.commands || [];
      const ranDisable = cmds.some((c) => c === '32:DISI 4 0 2' || c === '32:DISC 4 0 2');
      const ranEnable = cmds.some((c) => c === '32:ENLC 4 0 2');
      if (!ranDisable) {
        return { ok: false, detail: 'Disable Card 2 first in LD 32 using DISI 4 0 2 (or DISC 4 0 2).' };
      }
      if (!ranEnable) {
        return { ok: false, detail: 'Re-enable Card 2 in LD 32 using ENLC 4 0 2.' };
      }
      return { ok: true, detail: 'Card 004 0 02 cleanly cycled offline and restored via ENLC 4 0 2.' };
    },
  },
  {
    id: 'p2-rename-cpnd-des',
    phase: 2,
    title: '23. Rename a Phone Line & Caller ID (LD 95 & LD 11)',
    goal: 'Rename DN 4201 Caller ID to "Alice,Johnson" in LD 95 and update her short DES tag on 004 0 01 01 to ALICJ in LD 11.',
    steps: [
      'Load LD 95 -> REQ: CHG -> TYPE: NAME -> CUST 0 -> Enter at DIG -> DN 4201 -> NAME Alice,Johnson -> Enter through XPLN/DISPLAY_FMT -> Enter at DN -> ****.',
      'Load LD 11 -> REQ: CHG -> TYPE: 3904 -> TN 4 0 1 1 -> ECHG yes -> ITEM des ALICJ -> Enter -> ****.',
      'Save with LD 43 -> EDD.',
    ],
    check(state, persist) {
      const cpnd = state.customers?.[0]?.cpnd?.names?.['4201'];
      const alice = state.terminals['004 0 01 01'];
      if (!cpnd || cpnd.name !== 'Alice,Johnson') {
        return { ok: false, detail: `DN 4201 CPND name is "${cpnd?.name || 'missing'}"; set to "Alice,Johnson" in LD 95.` };
      }
      if (!alice || alice.des !== 'ALICJ') {
        return { ok: false, detail: `004 0 01 01 DES is "${alice?.des || '?'}"; update to ALICJ in LD 11 ECHG.` };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'Renamed in RAM; run LD 43 -> EDD to persist.' };
      }
      return { ok: true, detail: 'DN 4201 renamed to Alice,Johnson (DES ALICJ) and saved.' };
    },
  },
  {
    id: 'p2-analog-add',
    phase: 2,
    title: '24. Add a New Analog Line (LD 10 TYPE 500)',
    goal: 'Provision a new analog 500 line on free NT8D09 port 004 0 03 03 with DES BREAK, DN 4105, and touch-tone CLS DTN.',
    steps: [
      'Verify port 004 0 03 03 and DN 4105 are free using LD 20 LUVU (500) and PRT LUDN.',
      'Load LD 10 -> REQ: NEW -> TYPE: 500 -> TN 4 0 3 3 -> CDEN 4D -> DES BREAK -> DN 4105.',
      'Set CLS UNR DTN, finish with blank Enters through FTR, exit with ****, and save via LD 43 -> EDD.',
    ],
    check(state, persist) {
      const term = state.terminals['004 0 03 03'];
      if (!term) return { ok: false, detail: 'Port 004 0 03 03 has no analog set yet (LD 10 -> NEW 500).' };
      if (term.type !== '500' || term.dn !== '4105') {
        return { ok: false, detail: `Port 004 0 03 03 has type ${term.type} DN ${term.dn || '?'}; expected 500 DN 4105.` };
      }
      if (!hasCls(term, 'DTN')) {
        return { ok: false, detail: 'Ensure 004 0 03 03 has CLS DTN.' };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'Analog line 4105 created; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'Analog 500 line 004 0 03 03 (DN 4105, DTN) created and saved.' };
    },
  },
  {
    id: 'p2-clone-set',
    phase: 2,
    title: '25. Clone a Digital Station With CPY (LD 11)',
    goal: 'Clone existing 3904 set 004 0 02 00 onto free port 004 0 02 03 with new DN 4213 using REQ: CPY 1.',
    steps: [
      'Load LD 11 -> REQ: CPY 1 -> TYPE: 3904 -> CFTN 4 0 2 0.',
      'Enter optional DES CONFB (or Enter), destination TN 4 0 2 3, and new DN 4213.',
      'Exit with **** and verify the new station in LD 20 PRT TNB 4 0 2 3.',
    ],
    check(state) {
      const term = state.terminals['004 0 02 03'];
      if (!term) return { ok: false, detail: 'Destination port 004 0 02 03 has no cloned station yet.' };
      const hasDn = Object.values(term.keys || {}).some((k) => k?.dn === '4213');
      if (!hasDn) return { ok: false, detail: 'Port 004 0 02 03 does not carry DN 4213 yet.' };
      return { ok: true, detail: 'Station 004 0 02 03 (DN 4213) cloned from 004 0 02 00.' };
    },
  },
  {
    id: 'p1-day1-recon',
    phase: 1,
    title: '0d. Day-1 Read-Only Recon Sweep (LD 22 / 43 / 32 / 21)',
    goal: 'Perform a safe read-only first-15-minutes audit across LD 22, LD 43 DAT, LD 32 STAT, and LD 21 PRT RDB/LTM.',
    steps: [
      'Load LD 22 -> run ISSP (or SLT) -> ****.',
      'Load LD 43 -> run DAT -> ****.',
      'Load LD 32 -> run STAT (or LDIS 4 0) -> ****.',
      'Load LD 21 -> REQ: PRT -> TYPE: RDB -> CUST 0 -> ROUT 0 (or REQ: LTM) -> ****.',
    ],
    check(_state, _persist, study) {
      if (!study) return { ok: false, detail: 'Sweep LD 22 ISSP, LD 43 DAT, LD 32 STAT, and LD 21 PRT/LTM.' };
      if (!study.overlaysVisited.includes(22)) return { ok: false, detail: 'Inspect release/licences in LD 22 (ISSP / SLT).' };
      if (!study.commands.some((c) => c === '43:DAT')) return { ok: false, detail: 'Check backup history with LD 43 -> DAT.' };
      if (!study.overlaysVisited.includes(32)) return { ok: false, detail: 'Audit loop/card state in LD 32 (STAT / LDIS).' };
      if (!study.overlaysVisited.includes(21)) return { ok: false, detail: 'Inspect routes/trunks in LD 21 (PRT RDB / LTM).' };
      return { ok: true, detail: 'Read-only Day-1 recon completed across LD 22, LD 43, LD 32, and LD 21.' };
    },
  },
  {
    id: 'p2-upgrade-ip-set',
    phase: 2,
    title: '26. Upgrade an IP Phone Model In-Place (LD 11 CHGTYP)',
    goal: 'Convert Grace (096 0 00 01, DN 4301) from 1120 to 1140 in place using LD 11 CHGTYP and save via EDD.',
    steps: [
      'Load LD 11 -> REQ: CHGTYP -> TYPE: 1120 -> TN 96 0 0 1.',
      'At NEWTYP enter 1140, confirm yes at proceed, then exit with ****.',
      'Run LD 43 -> EDD to persist the upgrade.',
    ],
    check(state, persist) {
      const grace = state.terminals['096 0 00 01'];
      if (!grace) return { ok: false, detail: 'Terminal 096 0 00 01 is missing.' };
      if (grace.type !== '1140') {
        return { ok: false, detail: `096 0 00 01 is currently ${grace.type}; upgrade to 1140 with LD 11 CHGTYP.` };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'Grace upgraded to 1140; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'Grace (096 0 00 01) upgraded to 1140 and saved via EDD.' };
    },
  },
  {
    id: 'p3-health-loop-clock',
    phase: 3,
    title: '27. Core Health, ELAN, Loop Test & Clock Audit (LD 2/30/48/135/137)',
    goal: 'Sweep switch clock (LD 2), network loop continuity (LD 30), ELAN (LD 48), CPU health (LD 135), and Core I/O (LD 137).',
    steps: [
      'Load LD 2 -> run TTAD -> ****.',
      'Load LD 30 -> run LOOP 4 (or LOOP ALL) -> ****.',
      'Load LD 48 -> run STAT ELAN -> ****.',
      'Load LD 135 -> run STAT HEALTH (or STAT CPU / STAT MEM) -> ****.',
      'Load LD 137 -> run STAT (or STAT ELNK / STAT HOST) -> ****.',
    ],
    check(_state, _persist, study) {
      if (!study) return { ok: false, detail: 'Sweep LD 2, LD 30, LD 48, LD 135, and LD 137.' };
      const cmds = study.commands;
      if (!cmds.some((c) => c === '2:TTAD' || c.startsWith('2:STAD '))) {
        return { ok: false, detail: 'Check switch clock in LD 2 (TTAD).' };
      }
      if (!cmds.some((c) => c.startsWith('30:LOOP '))) {
        return { ok: false, detail: 'Run a loop continuity test in LD 30 (LOOP 4 or LOOP ALL).' };
      }
      if (!cmds.some((c) => c === '48:STAT ELAN')) {
        return { ok: false, detail: 'Verify ELAN status in LD 48 (STAT ELAN).' };
      }
      if (!cmds.some((c) => c.startsWith('135:STAT '))) {
        return { ok: false, detail: 'Inspect Core CP PM status in LD 135 (STAT HEALTH / CPU / MEM).' };
      }
      if (!cmds.some((c) => c.startsWith('137:STAT'))) {
        return { ok: false, detail: 'Inspect Core I/O and ELNK in LD 137 (STAT / STAT ELNK).' };
      }
      return { ok: true, detail: 'Full health sweep completed across LD 2, LD 30, LD 48, LD 135, and LD 137.' };
    },
  },
  {
    id: 'p3-tty-lockout-tune',
    phase: 3,
    title: '28. Tune TTY Security Thresholds & Verify Time (LD 17 PWD & LD 2)',
    goal: 'Raise TTY failed-login lockout threshold (FLTH) to 5 in LD 17 (PWD), check clock time in LD 2, and save via EDD.',
    steps: [
      'Load LD 17 -> REQ: CHG -> TYPE: PWD -> enter 5 at FLTH -> Enter through LOCK/LOUT -> ****.',
      'Load LD 2 -> run TTAD -> ****.',
      'Run LD 43 -> EDD.',
    ],
    check(state, persist, study) {
      if ((state.ttyPort?.flth ?? 0) < 5) {
        return { ok: false, detail: `TTY FLTH is ${state.ttyPort?.flth ?? 3}; raise to 5 in LD 17 -> CHG -> PWD.` };
      }
      if (study && !study.overlaysVisited.includes(2)) {
        return { ok: false, detail: 'FLTH updated; also verify switch time in LD 2 (TTAD).' };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'FLTH updated; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: `TTY FLTH set to ${state.ttyPort.flth}, LD 2 clock verified, and EDD saved.` };
    },
  },
  {
    id: 'p4-create-route-trunk',
    phase: 4,
    title: '29. Build Route 2, Add Trunk Member & Audit (LD 16, LD 14 & LD 21)',
    goal: 'Create TIE Route 2 in LD 16, bind free XTRK unit 004 0 04 04 in LD 14, and verify trunk membership with LD 21 LTM.',
    steps: [
      'Load LD 16 -> NEW -> RDB -> CUST 0 -> ROUT 2 -> DES TIE_BAK -> TKTP TIE -> ESN YES -> DTRK NO -> ISDN NO -> ICOG IAO -> SRCH LIN -> TRMB YES -> ACOD 7002 -> TARG 1 -> CLEN 1 -> ****.',
      'Load LD 14 -> NEW -> TYPE: TIE -> TN 4 0 4 4 -> DES TIE_01 -> CUST 0 -> NCOS 0 -> RTMB 2 1 -> TGAR 1 -> CLS UNR DTN -> ****.',
      'Load LD 21 -> REQ: LTM -> CUST 0 -> ROUT 2 -> ****.',
    ],
    check(state, _persist, study) {
      const r2 = state.routes?.[2];
      if (!r2) {
        return { ok: false, detail: 'Route 2 is not defined yet (LD 16 -> NEW -> RDB -> CUST 0 -> ROUT 2).' };
      }
      const trk = state.trunks?.['004 0 04 04'];
      if (!trk || trk.rtmb?.[0] !== 2) {
        return { ok: false, detail: 'Add trunk TN 004 0 04 04 assigned to RTMB 2 1 in LD 14.' };
      }
      if (study && !study.overlaysVisited.includes(21)) {
        return { ok: false, detail: 'Route 2 & trunk built; verify with LD 21 -> LTM -> CUST 0 -> ROUT 2.' };
      }
      return { ok: true, detail: `Route 2 (${r2.des || 'RDB'}) and trunk 004 0 04 04 (RTMB 2 1) configured and audited.` };
    },
  },
  {
    id: 'p4-esn-rlb-route',
    phase: 4,
    title: '30. Wire Route Into ESN RLI 3 & Digit Table (LD 86)',
    goal: 'Create Digit Manipulation Index DMI 2 (DEL 1, INST 1800) and Route List Index RLI 3 (ROUT 2, DMI 2) in LD 86. Route 2 already exists.',
    setup(draft) {
      draft.routes[2] = { ...draft.routes[1], rout: 2, des: 'TIE_BAK', tktp: 'TIE', acod: '7002' };
    },
    steps: [
      'Load LD 86 -> NEW -> CUST 0 -> FEAT DGT -> DMI 2 -> DEL 1 -> INST 1800 -> Enter at CTYP.',
      'Stay in LD 86 -> NEW -> CUST 0 -> FEAT RLB -> RLI 3 -> ENTR 0 -> ROUT 2 -> FRL 2 -> DMI 2 -> MFRL 7 -> ****.',
    ],
    check(state) {
      const dmi2 = state.esn?.[0]?.dmi?.[2];
      if (!dmi2 || dmi2.del !== 1 || dmi2.inst !== '1800') {
        return { ok: false, detail: 'Define DMI 2 (DEL 1, INST 1800) in LD 86 -> FEAT DGT.' };
      }
      const rli3 = state.esn?.[0]?.rli?.[3];
      const hasEntry = (rli3 || []).some((e) => e.rout === 2 && e.dmi === 2);
      if (!hasEntry) {
        return { ok: false, detail: 'Add RLI 3 entry in LD 86 -> FEAT RLB pointing ROUT 2 with DMI 2.' };
      }
      return { ok: true, detail: 'ESN DMI 2 (DEL 1 / INST 1800) and RLI 3 -> ROUT 2 configured in LD 86.' };
    },
  },
  {
    id: 'p5-customer-gate',
    phase: 5,
    title: '31. Configure Customer Feature Gate (LD 15 FTR_DATA)',
    goal: 'Enable Customer 0 Music option (MUS YES) in LD 15 FTR_DATA and confirm via LD 21 PRT FTR.',
    steps: [
      'Load LD 15 -> REQ: CHG -> TYPE: FTR_DATA -> CUST 0.',
      'Press Enter through OPT, DGRP, and SPRE, then enter YES at MUS -> ****.',
      'Optional: verify in LD 21 -> PRT -> TYPE: FTR -> CUST 0.',
    ],
    check(state) {
      const mus = state.customers?.[0]?.gates?.FTR?.MUS;
      if (mus !== 'YES') {
        return { ok: false, detail: `Customer 0 FTR_DATA MUS is "${mus || 'empty'}"; set to YES in LD 15.` };
      }
      return { ok: true, detail: 'Customer 0 FTR_DATA MUS enabled (YES) in LD 15.' };
    },
  },
  {
    id: 'p5-audit-directory',
    phase: 5,
    title: '32. Audit Feature Counts & Station Directory (LD 81 & LD 83)',
    goal: 'Count stations sharing a feature or CLS code in LD 81 and generate a directory listing in LD 83.',
    steps: [
      'Load LD 81 -> REQ: CNT -> CUST 0 -> FEAT HFA (or MWA) -> ****.',
      'Load LD 83 -> REQ: LST -> CUST 0 -> TYPE: ALL (or SL1 / IP) -> ****.',
    ],
    check(_state, _persist, study) {
      if (!study) return { ok: false, detail: 'Run feature count in LD 81 and directory listing in LD 83.' };
      const cmds = study.commands;
      const ran81 = study.overlaysVisited.includes(81) && cmds.some((c) => c === '81:CNT' || c === '81:LST');
      const ran83 = study.overlaysVisited.includes(83) && cmds.some((c) => c === '83:LST' || c === '83:PRT');
      if (!ran81) return { ok: false, detail: 'Run CNT or LST inside LD 81.' };
      if (!ran83) return { ok: false, detail: 'LD 81 complete; now run LST or PRT inside LD 83.' };
      return { ok: true, detail: 'Feature audit (LD 81) and DN directory listing (LD 83) completed.' };
    },
  },

  // ── Everyday Helpdesk Playbook Labs (4 tasks) ──
  {
    id: 'p2-bounce-phone',
    phase: 2,
    title: '33. Helpdesk Reset: Bounce Bob’s Frozen Phone (LD 20 & LD 32)',
    goal: 'Look up Bob’s extension (4202) in LD 20 to find his wall port (004 0 01 02), then disable (DISU) and re-enable (ENLU) his port in LD 32 to reboot his phone.',
    steps: [
      'Load LD 20 -> REQ: PRT -> TYPE: DNB -> CUST 0 -> DN 4202 to confirm Bob’s TN is 004 0 01 02, then ****.',
      'Load LD 32 -> run DISU 4 0 1 2 (turns port off), then ENLU 4 0 1 2 (powers port back on).',
      'Optional: run STAT 4 0 1 2 to confirm IDLE, then exit with ****.',
    ],
    check(state, _persist, study) {
      const bob = state.terminals['004 0 01 02'];
      if (!bob) return { ok: false, detail: 'Bob’s port 004 0 01 02 is missing.' };
      if (bob.status === 'DSBL') {
        return { ok: false, detail: '004 0 01 02 is still disabled — run LD 32 -> ENLU 4 0 1 2 to bring it back!' };
      }
      const cmds = study?.commands || [];
      const ranDisu = cmds.some((c) => c === '32:DISU 4 0 1 2' || c === '32:DISU 004 0 01 02');
      const ranEnlu = cmds.some((c) => c === '32:ENLU 4 0 1 2' || c === '32:ENLU 004 0 01 02');
      if (!ranDisu) {
        return { ok: false, detail: 'Disable Bob’s port first in LD 32 using DISU 4 0 1 2.' };
      }
      if (!ranEnlu) {
        return { ok: false, detail: 'Now bring Bob’s port back online in LD 32 using ENLU 4 0 1 2.' };
      }
      return { ok: true, detail: 'Bob’s phone (004 0 01 02) was bounced cleanly with DISU -> ENLU and is IDLE.' };
    },
  },
  {
    id: 'p2-desk-swap',
    phase: 2,
    title: '34. 3-Step Desk Swap: Trade Bob & Carol’s Ports (LD 11 MOV)',
    goal: 'Swap Bob (DN 4202, originally on 004 0 01 02) and Carol (DN 4203, originally on 004 0 01 03) using a temporary empty port (e.g. 004 0 01 07), then save with LD 43 EDD.',
    steps: [
      'Load LD 11 -> REQ: MOV -> TYPE: 3904 -> TN 4 0 1 3 -> TOTN 4 0 1 7 (moves Carol to a free temp port).',
      'REQ: MOV -> TYPE: 3904 -> TN 4 0 1 2 -> TOTN 4 0 1 3 (moves Bob into Carol’s old port).',
      'REQ: MOV -> TYPE: 3904 -> TN 4 0 1 7 -> TOTN 4 0 1 2 (moves Carol into Bob’s old port).',
      'Exit with **** and run LD 43 -> EDD to save permanently.',
    ],
    check(state, persist) {
      const p2 = state.terminals['004 0 01 02'];
      const p3 = state.terminals['004 0 01 03'];
      const p2Has4203 = Boolean(p2 && Object.values(p2.keys || {}).some((k) => k?.dn === '4203'));
      const p3Has4202 = Boolean(p3 && Object.values(p3.keys || {}).some((k) => k?.dn === '4202'));
      if (!p2Has4203 || !p3Has4202) {
        return {
          ok: false,
          detail: 'Use 3 MOV steps via a free temp port (e.g. 4 0 1 7) so DN 4203 lands on 004 0 01 02 and DN 4202 lands on 004 0 01 03.',
        };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'Bob and Carol swapped cleanly — run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'Bob (4202 -> 004 0 01 03) and Carol (4203 -> 004 0 01 02) swapped and saved.' };
    },
  },
  {
    id: 'p2-exec-assistant',
    phase: 2,
    title: '35. Executive-Assistant Coverage: Shared Silent Line & Autodial (LD 11)',
    goal: 'Add Alice’s DN 4201 onto Bob’s phone (004 0 01 02) Key 01 as SCN (keeping MARP on Alice 004 0 01 01!), add an ADL speed dial to 4200 on Key 02, and save with LD 43 EDD.',
    steps: [
      'Load LD 11 -> REQ: CHG -> TYPE: 3904 -> TN 4 0 1 2 -> ECHG YES.',
      'At ITEM, enter KEY 1 SCN 4201 -> answer NO at MARP so Alice keeps primary ownership!',
      'At ITEM, enter KEY 2 ADL 4 4200, then press Enter at ITEM to commit.',
      'Exit with **** and save via LD 43 -> EDD.',
    ],
    check(state, persist) {
      const bob = state.terminals['004 0 01 02'];
      const alice = state.terminals['004 0 01 01'];
      if (!bob || !alice) return { ok: false, detail: 'Alice (004 0 01 01) or Bob (004 0 01 02) is missing.' };
      const k1 = bob.keys?.[1];
      if (!k1 || k1.feat !== 'SCN' || k1.dn !== '4201') {
        return { ok: false, detail: 'Add KEY 1 SCN 4201 on Bob (004 0 01 02) using LD 11 ECHG.' };
      }
      if (!alice.keys?.[0]?.marp || k1.marp) {
        return { ok: false, detail: 'MARP for DN 4201 must stay on Alice (004 0 01 01), not Bob! Answer MARP NO on Bob.' };
      }
      const hasAdl = Object.values(bob.keys || {}).some((k) => k?.feat === 'ADL' && k?.target === '4200');
      if (!hasAdl) {
        return { ok: false, detail: 'Add a one-button Autodial key to 4200 on Bob (e.g. ITEM KEY 2 ADL 4 4200).' };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'Shared SCN line and ADL key configured; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'Bob has silent shared line 4201 (MARP kept on Alice) plus ADL 4200, saved via EDD.' };
    },
  },
  {
    id: 'p2-offboard-user',
    phase: 2,
    title: '36. Employee Offboarding: Remove Station & Caller ID (LD 11 & LD 95)',
    goal: 'Cleanly offboard Eve (004 0 01 05, M2616, DN 4205): delete her station in LD 11 (OUT), remove her Caller ID name in LD 95 (OUT NAME), and save via LD 43 EDD.',
    steps: [
      'Optional: run LD 20 -> PRT -> TNB 4 0 1 5 to document Eve’s phone before deleting it.',
      'Load LD 11 -> REQ: OUT -> TYPE: 2616 -> TN 4 0 1 5 -> ****.',
      'Load LD 95 -> REQ: OUT -> TYPE: NAME -> CUST 0 -> Enter at DIG -> DN 4205 -> Enter at DN -> ****.',
      'Save permanently with LD 43 -> EDD.',
    ],
    check(state, persist) {
      if (state.terminals['004 0 01 05']) {
        return { ok: false, detail: 'Eve’s station 004 0 01 05 is still configured (remove in LD 11 -> OUT).' };
      }
      if (state.customers?.[0]?.cpnd?.names?.['4205']) {
        return { ok: false, detail: 'Station removed, but Caller ID name for DN 4205 still exists in LD 95 (run OUT -> NAME -> 4205).' };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'Station and Caller ID removed; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'Eve (004 0 01 05 and CPND 4205) cleanly offboarded and saved via EDD.' };
    },
  },
  {
    id: 'p5-fcr-toll-block',
    phase: 5,
    title: '41. Block International Toll Fraud (LD 49 FCR)',
    goal: 'Add a DENY entry for prefix 01153 to Flexible Code Restriction (FCR) tree 1 in LD 49, then save with LD 43 EDD.',
    steps: [
      'Load LD 49 -> REQ: CHG -> TYPE: FCR -> CUST 0 -> CRNO 1.',
      'Press Enter at INIT, then at CODE enter DENY 01153 (Enter at the next CODE to finish).',
      'Exit LD 49 with **** and save permanently with LD 43 -> EDD.',
    ],
    check(state, persist) {
      const tree = state.fcrTrees?.[1];
      if (!tree || !tree.deny.includes('01153')) {
        return { ok: false, detail: 'FCR tree 1 does not deny 01153 yet (LD 49 -> CHG -> FCR -> CRNO 1 -> CODE DENY 01153).' };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'FCR tree 1 updated in RAM; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'FCR tree 1 blocks 01153 and is saved via EDD.' };
    },
  },
  {
    id: 'p5-did-idc-mapping',
    phase: 5,
    title: '42. Map an Incoming DID Number (LD 49 IDC)',
    goal: 'Add an Incoming Digit Conversion (IDC) rule in LD 49 tree 1 mapping external DID 5550199 to internal extension 4202, then save with LD 43 EDD.',
    steps: [
      'Load LD 49 -> REQ: CHG -> TYPE: IDC -> CUST 0 -> DCNO 1.',
      'At IDGT enter 5550199 4202 (Enter at the next IDGT to finish).',
      'Exit with **** and save with LD 43 -> EDD.',
    ],
    check(state, persist) {
      const idc = state.idcTrees?.[1];
      if (!idc || idc.entries?.['5550199'] !== '4202') {
        return { ok: false, detail: 'IDC tree 1 does not map 5550199 -> 4202 yet (LD 49 -> CHG -> IDC -> DCNO 1).' };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'IDC mapping added in RAM; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'DID 5550199 translates to 4202 in IDC tree 1 and is saved via EDD.' };
    },
  },
  {
    id: 'p5-ha-swact',
    phase: 5,
    title: '43. Dual-CPU Failover Switchover (LD 135)',
    goal: 'Perform a controlled Call Processor switchover (SWACT) from CPU 0 to CPU 1 in LD 135 and verify redundancy stays REDUNDANT.',
    steps: [
      'Load LD 135 (CPH000) and run SCPU to inspect Active/Standby CPUs.',
      'Run SWACT to fail over to the standby Call Processor.',
      'Run SCPU again to confirm CPU 1 is ACTIVE and system state is REDUNDANT.',
    ],
    check(state) {
      if (!state.cpu || state.cpu.switchoverCount < 1) {
        return { ok: false, detail: 'Run LD 135 -> SWACT to test a Dual-CPU failover switchover.' };
      }
      if (state.cpu.systemState !== 'REDUNDANT') {
        return { ok: false, detail: 'CPUs are SPLIT — run LD 135 -> JOIN to restore redundancy.' };
      }
      return { ok: true, detail: `Call Processor switched over cleanly (Active CPU ${state.cpu.activeCpu}, ${state.cpu.switchoverCount} switchover(s)).` };
    },
  },
  {
    id: 'p5-q931-trace',
    phase: 5,
    title: '44. Enable Live ISDN Q.931 Trace (LD 96)',
    goal: 'Turn on incoming and outgoing Q.931 message tracing (ENL MSGI 5 and ENL MSGO 5) on D-channel 5 in LD 96.',
    steps: [
      'Load LD 96 (DCH000) and run STAT MON to see current trace settings.',
      'Run ENL MSGI 5 and ENL MSGO 5.',
      'Optional: place an external call in Inspect and watch SETUP / CONNECT / DISCONNECT frames stream live.',
    ],
    check(state) {
      const dch = state.hardware.dchannels?.[5];
      if (!dch || !dch.msgi || !dch.msgo) {
        return { ok: false, detail: 'Enable both incoming and outgoing Q.931 trace on DCH 5: LD 96 -> ENL MSGI 5 and ENL MSGO 5.' };
      }
      return { ok: true, detail: 'DCH 5 live Q.931 MSGI and MSGO tracing is enabled.' };
    },
  },
  {
    id: 'p5-acd-queue-build',
    phase: 5,
    title: '45. Build an ACD Queue & Overflow (LD 23)',
    goal: 'Create a new ACD queue 5100 in LD 23 (CUST 0, MAXP 12, NCFW 5555) and save with LD 43 EDD.',
    steps: [
      'Load LD 23 -> REQ: NEW -> TYPE: ACD -> CUST 0 -> ACDN 5100.',
      'Set MAXP 12 and NCFW 5555, then exit with ****.',
      'Save permanently with LD 43 -> EDD.',
    ],
    check(state, persist) {
      const q = state.acdQueues?.['5100'];
      if (!q) {
        return { ok: false, detail: 'ACD queue 5100 does not exist yet (build in LD 23 -> NEW -> ACD).' };
      }
      if (q.maxp !== 12 || q.ncfw !== '5555') {
        return { ok: false, detail: `ACD 5100 has MAXP ${q.maxp} / NCFW ${q.ncfw || 'none'}; expected MAXP 12 and NCFW 5555.` };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'ACD queue 5100 built in RAM; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'ACD Queue 5100 (MAXP 12, NCFW 5555) provisioned and saved via EDD.' };
    },
  },
  {
    id: 'p5-sip-trunk-trace',
    phase: 5,
    title: '46. Provision a SIP Trunk & Enable SIP Trace (LD 117)',
    goal: 'Add backup SIP trunk SIP02 (198.51.100.20:5060 TLS Route 11) in LD 117, turn on live SIP tracing (ENL SIPT), and save with LD 43 EDD.',
    steps: [
      'Load LD 117 (=> prompt) and run PRT SIP to inspect existing SIP trunks.',
      'Run NEW SIP SIP02 198.51.100.20 5060 TLS 11.',
      'Run ENL SIPT to enable live SIP INVITE/200 OK/BYE tracing, then ****.',
      'Save permanently with LD 43 -> EDD.',
    ],
    check(state, persist) {
      const sip = state.sipTrunks?.SIP02;
      if (!sip) {
        return { ok: false, detail: 'SIP trunk SIP02 not found. Run LD 117 -> NEW SIP SIP02 198.51.100.20 5060 TLS 11.' };
      }
      if (sip.host !== '198.51.100.20' || sip.transport !== 'TLS') {
        return { ok: false, detail: `SIP02 is ${sip.host} (${sip.transport}); expected 198.51.100.20 with TLS.` };
      }
      if (!state.sipTrace?.enabled) {
        return { ok: false, detail: 'SIP02 exists, but SIP trace is OFF. Run LD 117 -> ENL SIPT.' };
      }
      if (!isSaved(state, persist)) {
        return { ok: false, detail: 'SIP02 configured and SIPT enabled; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'SIP trunk SIP02 (TLS) provisioned, SIPT trace enabled, and saved via EDD.' };
    },
  },

  // ── Lines & Cards: shelves, loops, and faults outside the switch ──
  {
    id: 'p6-shelf-cycle',
    phase: 6,
    title: '47. Take a Shelf Down and Bring It Back (LD 32 DISS / ENLS)',
    goal: 'The power supply of shelf 1 on loop 4 is being replaced. Make sure nobody on that shelf is in a call, switch only that shelf off, confirm it, then bring it back and prove that every phone is up.',
    setup: addSecondShelf,
    steps: [
      'Load LD 32. LBSY 4 1 lists the busy ports on shelf 1. An empty list means nobody is in a call.',
      'DISS 4 1 switches the shelf off. Check the numbers twice: 4 0 is the other shelf.',
      'STAT 4 1 must show every card as DSBL. Now the work can be done.',
      'ENLS 4 1 brings the shelf back.',
      'LDIS 4 1 lists what is still off. It must be empty.',
    ],
    check(state, _persist, study) {
      if (typed(study, /^32:(DISS 4 0|DISL 4)$/)) {
        return { ok: false, detail: 'You switched off more than shelf 1, and cut off people on shelf 0. Start over.' };
      }
      const done = stepsDone(study, [/^32:LBSY 4 1$/, /^32:DISS 4 1$/, /^32:STAT 4 1$/, /^32:ENLS 4 1$/, /^32:LDIS 4 1$/]);
      const next = ['Check for calls first: LBSY 4 1.', 'Nobody is busy. Switch the shelf off: DISS 4 1.', 'Confirm it: STAT 4 1.', 'Bring it back: ENLS 4 1.', 'Prove that nothing is left off: LDIS 4 1.'];
      if (done < 5) return { ok: false, detail: next[done] };
      const cards = Object.values(state.hardware.superloops[4]?.shelves?.[1]?.cards ?? {});
      if (!cards.length || cards.some((c) => !c.enabled)) return { ok: false, detail: 'A card on shelf 1 is still off. Use ENLS 4 1.' };
      return { ok: true, detail: 'Shelf 1 went down without cutting a call, and every card is back.' };
    },
  },
  {
    id: 'p6-loop-cycle',
    phase: 6,
    title: '48. Restart a Whole Loop (LD 32 DISL / ENLL)',
    goal: 'Loop 4 has to be restarted in a maintenance window. Every wired phone goes dead while it is off. Check for calls, switch it off, confirm, bring it back, and check the cards.',
    setup: allPhonesUp,
    steps: [
      'Load LD 32 and run LBSY 4 0 to see who is in a call.',
      'DISL 4 switches the whole loop off.',
      'STAT 4 shows the loop as DSBL and counts the dead ports.',
      'ENLL 4 brings the loop back.',
      'STAT 4 0 must show every card as ENBL.',
    ],
    check(state, _persist, study) {
      const done = stepsDone(study, [/^32:LBSY 4 0$/, /^32:DISL 4$/, /^32:STAT 4$/, /^32:ENLL 4$/, /^32:STAT 4 0$/]);
      const next = ['Check for calls first: LBSY 4 0.', 'Switch the loop off: DISL 4.', 'Confirm it: STAT 4.', 'Bring it back: ENLL 4.', 'Check the cards: STAT 4 0.'];
      if (done < 5) return { ok: false, detail: next[done] };
      const loop = state.hardware.superloops[4];
      if (!loop?.enabled || Object.values(loop.shelves[0].cards).some((c) => !c.enabled)) {
        return { ok: false, detail: 'The loop or one of its cards is still off.' };
      }
      return { ok: true, detail: 'Loop 4 was restarted and all cards are up.' };
    },
  },
  {
    id: 'p6-top-down',
    phase: 6,
    title: '49. Everything Is Dead: Restore From the Top Down (LD 32)',
    goal: 'After electrical work every wired phone is dead. More than one thing is off: work from the loop down to the last port, then save.',
    setup(draft) {
      allPhonesUp(draft);
      const loop = draft.hardware.superloops[4];
      loop.enabled = false;
      loop.shelves[0].cards[1].enabled = false;
      draft.terminals['004 0 01 03'].status = 'DSBL';
    },
    steps: [
      'Load LD 32. STAT 4 shows that the loop itself is DSBL.',
      'ENLL 4. A card cannot come up while its loop is off.',
      'STAT 4 0 shows that card 1 is still DSBL. ENLC 4 0 1.',
      'LDIS 4 0 shows one port that is still off: unit 3 on card 1. ENLU 4 0 1 3.',
      'LDIS 4 0 is empty now. Save with LD 43, EDD.',
    ],
    check(state, persist) {
      const loop = state.hardware.superloops[4];
      if (!loop?.enabled) return { ok: false, detail: 'The loop is still off. STAT 4, then ENLL 4.' };
      if (Object.values(loop.shelves[0].cards).some((c) => !c.enabled)) return { ok: false, detail: 'The loop is up, but a card is still off. STAT 4 0.' };
      const off = Object.entries(state.terminals).some(([tn, t]) => tn.startsWith('004 ') && t.status === 'DSBL');
      if (off) return { ok: false, detail: 'Loop and cards are up, but one port is still off. LDIS 4 0.' };
      if (!isSaved(state, persist)) return { ok: false, detail: 'Every phone works. Now save: LD 43, EDD.' };
      return { ok: true, detail: 'Loop, card and port are back, and it is saved.' };
    },
  },
  {
    id: 'p6-safe-disable',
    phase: 6,
    title: '50. Swap a Card Without Cutting a Call (LD 32 DISI)',
    goal: 'Card 4 0 1 has to be replaced, but Alice and Bob are in a call on it. Take the card down without cutting them off, then bring it back.',
    prepare: ({ store }) => { placeCall(store, '004 0 01 01', '004 0 01 02'); },
    needsInspect: true,
    desk: ['END CALLS'],
    deskDn: '4201',
    steps: [
      'Load LD 32. STAT 4 0 1 shows two units as BUSY.',
      'DISI 4 0 1 refuses with UNIT BUSY (a lab message). DISC would have cut the call.',
      'Use "Ask the callers to finish" under Desk checks, then check again with STAT 4 0 1.',
      'DISI 4 0 1 works now. STAT 4 0 shows card 1 as DSBL.',
      'After the swap, bring it back with ENLC 4 0 1.',
    ],
    check(state, _persist, study) {
      const commands = study?.commands ?? [];
      const asked = commands.indexOf('DESK:END CALLS');
      const cut = commands.findIndex((c) => /^32:(DISC 4 0 1|DISS 4 0|DISL 4|DISU 4 0 1 [12])$/.test(c.replace(/\s+/g, ' ')));
      if (cut >= 0 && (asked < 0 || cut < asked)) return { ok: false, detail: 'That cut off Alice and Bob in the middle of their call. Start over and use DISI.' };
      const done = stepsDone(study, [/^32:(STAT 4 0 1|LBSY 4 0)$/, /^DESK:END CALLS$/, /^32:DISI 4 0 1$/, /^32:ENLC 4 0 1$/]);
      const next = ['See who is in a call first: STAT 4 0 1.', 'Two ports are busy. Ask the callers to finish (Desk checks).', 'The card is free. Take it down with DISI 4 0 1.', 'Swap done. Bring the card back: ENLC 4 0 1.'];
      if (done < 4) return { ok: false, detail: next[done] };
      if (!state.hardware.superloops[4]?.shelves?.[0]?.cards?.[1]?.enabled) return { ok: false, detail: 'Card 1 is still off: ENLC 4 0 1.' };
      return { ok: true, detail: 'The card was swapped and nobody lost a call.' };
    },
  },
  {
    id: 'p6-bad-port',
    phase: 6,
    title: '51. Phone, Cable or Port? (1)',
    goal: 'Bob (4202) has a dead phone, but the switch shows his port as IDLE. Find out which part is broken, get him working, and save. (In this lab STAT stays IDLE. A real switch may show it differently.)',
    needsInspect: true,
    desk: LINE_CHECKS,
    deskDn: '4202',
    setup(draft) { draft.lineFault = { part: 'port', tn: '004 0 01 02', dn: '4202' }; },
    steps: [
      'LD 32: STAT 4 0 1 2 says IDLE, so the port is not switched off. IDU 4 0 1 2 says NPR503: the phone does not answer.',
      'Desk check: a working phone is dead on this jack too, so the phone is fine. It is the cable or the port.',
      'Desk check in the wiring closet: a working phone is dead at the port itself, so the port is broken.',
      'LD 11: MOV, 3904, from 4 0 1 2 to a free port such as 4 0 1 6. The number and all settings go along. A technician moves the wire.',
      'Check with IDU on the new port, then save with LD 43, EDD.',
    ],
    check(state, persist, study) {
      const tn = Object.keys(state.terminals).find((t) => primaryDn(state.terminals[t]) === '4202');
      const problem = deskProblem(study, 'port');
      if (!tn) return { ok: false, detail: 'Number 4202 is gone. Start over, and use MOV instead of OUT.' };
      if (problem) return { ok: false, detail: problem };
      if (tn === '004 0 01 02') return { ok: false, detail: 'Bob is still on the broken port. Move him with MOV in LD 11.' };
      if (state.terminals[tn].status === 'DSBL') return { ok: false, detail: `The new port ${tn} is switched off. Use ENLU.` };
      if (!isSaved(state, persist)) return { ok: false, detail: 'Bob works on his new port. Now save: LD 43, EDD.' };
      return { ok: true, detail: `The port was broken. Bob is now on ${tn}, and it is saved.` };
    },
  },
  {
    id: 'p6-bad-cable',
    phase: 6,
    title: '52. Phone, Cable or Port? (2)',
    goal: 'IT Support (4211) has a dead phone. It looks the same as the last one, but another part is broken. Test before you replace anything.',
    needsInspect: true,
    desk: LINE_CHECKS,
    deskDn: '4211',
    setup(draft) { draft.lineFault = { part: 'cable', tn: '004 0 02 01', dn: '4211' }; },
    steps: [
      'LD 32: STAT 4 0 2 1 says IDLE and IDU 4 0 2 1 says NPR503.',
      'Desk check: a working phone is dead on this jack too. So it is not the phone.',
      'Wiring closet: a working phone works at the port. So the port is fine, and only the cable is left.',
      'Replace the cable, then run IDU 4 0 2 1 again. The phone answers. Nothing changed in the switch, so there is nothing to save.',
    ],
    check(state, _persist, study) {
      const problem = deskProblem(study, 'cable');
      if (problem) return { ok: false, detail: problem };
      if (state.lineFault) return { ok: false, detail: 'The port is fine, so replace the cable.' };
      if (stepsDone(study, [/^DESK:NEW CABLE$/, /^32:IDU 4 0 2 1$/]) < 2) {
        return { ok: false, detail: 'Cable replaced. Prove it from the terminal: IDU 4 0 2 1 in LD 32.' };
      }
      return { ok: true, detail: 'The cable was broken. The phone answers again.' };
    },
  },
  {
    id: 'p2-change-window',
    phase: 2,
    title: '53. A Planned Change, Done Safely (LD 20, 43, 11 & 95)',
    goal: 'Tonight Dave’s number changes from 4204 to 4254, and his name moves along. Work as on a live switch: print first, save a good starting point, change, print again to prove it, and save.',
    steps: [
      'Before: LD 20, PRT, DNB, CUST 0, DN 4204. Note the port (4 0 1 4), the key and the name.',
      'Save the good starting point: LD 43, EDD.',
      'Change: LD 11, CHG, 2616, 4 0 1 4, ECHG YES, KEY 0 SCR 4254, Enter.',
      'The name belongs to the number. LD 95: OUT NAME for 4204, then NEW NAME for 4254 with Dave,Miller.',
      'Prove it: LD 20, PRT, DNB, 4254 shows the phone and the name.',
      'Everything is right, so save: LD 43, EDD.',
    ],
    check(state, persist, study) {
      const printed = /^20:(DNB|TNB)$/;
      const saved = /^43:EDD$/;
      const done = stepsDone(study, [printed, saved, /^11:CHG$/, printed, saved]);
      const names = state.customers[0]?.cpnd?.names ?? {};
      const dns = getDnIndex(state);
      const changed = stepsDone(study, [/^11:CHG$/]) > 0;
      if (changed && done < 3) return { ok: false, detail: 'You changed the phone without a printout and a save first, so there was no way back. Start over.' };
      if (done === 0) return { ok: false, detail: 'Make the way back first: print 4204 in LD 20.' };
      if (done === 1) return { ok: false, detail: 'You have the printout. Now save a good starting point: LD 43, EDD.' };
      if (dns['4204'] || primaryDn(state.terminals['004 0 01 04']) !== '4254') return { ok: false, detail: 'The way back is ready. Now give Dave’s phone number 4254 in LD 11.' };
      if (names['4204'] || names['4254']?.name.toLowerCase() !== 'dave,miller') return { ok: false, detail: 'The number is right. The name has to move from 4204 to 4254 as well (LD 95).' };
      if (done === 3) return { ok: false, detail: 'Prove it before you save: print 4254 in LD 20.' };
      if (done < 5 || !isSaved(state, persist)) return { ok: false, detail: 'The printout is right. Save it: LD 43, EDD.' };
      return { ok: true, detail: 'Printed, saved, changed, proved and saved again. That is a safe change.' };
    },
  },
  {
    id: 'p2-back-out',
    phase: 2,
    title: '54. Back Out a Change That Went Wrong (LD 11)',
    goal: 'A colleague changed Eve’s phone (4 0 1 5) ten minutes ago, and now she is unreachable and cannot call out. The time is up: put everything back. The printout from before says KEY 00 SCR 4205, NCOS 5, CLS UNR. Nothing was saved yet, so the saved copy is still good. Keep it that way.',
    prepare: ({ store }) => {
      store.transact((/** @type {PbxState} */ d) => {
        const eve = d.terminals['004 0 01 05'];
        eve.keys[0].dn = '4215';
        eve.ncos = 0;
        eve.cls['0'] = 'FRE';
      });
    },
    steps: [
      'See how it is now: LD 20, PRT, TNB, 4 0 1 5. Compare KEY 00, NCOS and the first CLS code with the old printout.',
      'LD 11, CHG, 2616, 4 0 1 5, ECHG YES.',
      'Type the old values: KEY 0 SCR 4205, NCOS 5, CLS UNR. Enter stores them.',
      'Prove it: print the phone again in LD 20. Do not save before this. Afterwards an EDD does no harm, but it is not needed.',
    ],
    check(state, _persist, study) {
      const commands = study?.commands ?? [];
      const saved = commands.indexOf('43:EDD');
      const lastChange = commands.lastIndexOf('11:CHG');
      if (saved >= 0 && (lastChange < 0 || saved < lastChange)) {
        return { ok: false, detail: 'You saved while the fault was still in memory. Now the saved copy is bad too. Start over.' };
      }
      if (!sameDatabase(state, createSeedState())) {
        const eve = state.terminals['004 0 01 05'];
        if (primaryDn(eve) !== '4205') return { ok: false, detail: 'Eve still has the wrong number.' };
        if (eve.ncos !== 5 || !hasCls(eve, 'UNR')) return { ok: false, detail: 'The number is back. Eve still cannot call out as before: check NCOS and CLS.' };
        return { ok: false, detail: 'Eve’s phone is back, but something else is different from before. Start over.' };
      }
      if (stepsDone(study, [/^11:CHG$/, /^20:(DNB|TNB)$/]) < 2) return { ok: false, detail: 'It looks right. Prove it with a printout in LD 20.' };
      return { ok: true, detail: 'Everything is as it was before the change, and the saved copy was never touched.' };
    },
  },
  ...ERROR_CLINIC_LABS,
];
