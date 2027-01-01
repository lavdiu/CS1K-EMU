// @ts-check
import { lookupError } from '../../engine/errors.js';
import { primaryDn } from '../../store/rules.js';
import { createSeedState } from '../../store/seed.js';
import { sameDatabase } from './compare.js';

/**
 * Error clinic: short labs in which the instructions are wrong on purpose. The learner runs into
 * the message, looks it up on the switch itself, and then reaches the goal another way.
 *
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../study-log.js').StudyState} StudyState
 * @typedef {import('./labs.js').LabDefinition} LabDefinition
 */

/** @param {StudyState | undefined} study @param {RegExp} pattern */
const typed = (study, pattern) => (study?.commands ?? []).some((c) => pattern.test(c.replace(/\s+/g, ' ')));

/**
 * What is still missing from "cause it, look it up". Codes may be looked up with or without the
 * leading zeros, at `>` or after `!`.
 * @param {StudyState | undefined} study @param {string} code
 * @returns {string | null}
 */
function notMet(study, code) {
  if (!(study?.errors ?? []).includes(code)) return 'First do exactly what the note says, and see what the switch answers.';
  const lookedUp = (study?.commands ?? []).some((c) => {
    const asked = c.match(/^[^:]+:ERR\s+(\S+)/)?.[1];
    return asked !== undefined && lookupError(asked)?.code === code;
  });
  return lookedUp ? null : `The switch answered ${code}. Look it up: type !, press Enter, then ERR ${code}.`;
}

/**
 * Check for a clinic lab that changes the database.
 * @param {string} code the message the lab is about
 * @param {(state: PbxState) => string | null} problem what is not right yet
 * @param {(draft: PbxState) => void} forget removes what the lab is meant to change
 * @param {string} lesson said after a pass
 * @returns {LabDefinition['check']}
 */
function changeCheck(code, problem, forget, lesson) {
  return (state, persist, study) => {
    const detail = notMet(study, code) ?? problem(state);
    if (detail) return { ok: false, detail };
    if (!sameDatabase(state, createSeedState(), forget)) {
      return { ok: false, detail: 'The goal is reached, but something else changed too. Put it back, or start over.' };
    }
    if (persist?.hasUnsavedChanges(state)) return { ok: false, detail: 'The goal is reached. Now save it: LD 43, EDD.' };
    return { ok: true, detail: lesson };
  };
}

const LOOK_UP = (/** @type {string} */ code) => `Look it up without leaving the load: type !, press Enter, then ERR ${code}. Afterwards you are back at the same prompt.`;

/** @type {LabDefinition[]} */
export const ERROR_CLINIC_LABS = [
  {
    id: 'p7-wrong-load',
    phase: 7,
    title: '55. The Right Command in the Wrong Load (NPR301)',
    goal: 'A note says: "To check the digital trunks, type STAT 12 in LD 32." Do that, look up the message, and then get the status of loop 12 where it can be read. Change nothing.',
    steps: [
      'LD 32, then STAT 12. The switch answers NPR301.',
      LOOK_UP('NPR301'),
      'Loop 12 carries digital trunks, and those have a load of their own. Leave with ****.',
      'LD 60, then STAT 12.',
    ],
    check(state, _persist, study) {
      const detail = notMet(study, 'NPR301');
      if (detail) return { ok: false, detail };
      if (!typed(study, /^60:STAT 12$/)) return { ok: false, detail: 'Now read the status of loop 12 in the load for digital trunks.' };
      if (!sameDatabase(state, createSeedState())) return { ok: false, detail: 'This was a look only, but something changed. Start over.' };
      return { ok: true, detail: 'LD 32 looks after phones and their cards. Digital trunk loops belong to LD 60.' };
    },
  },
  {
    id: 'p7-empty-port',
    phase: 7,
    title: '56. Nothing at This Address (SCH0128)',
    goal: 'A note says: "Carol (4203) is on TN 4 0 1 13. Change the label (DES) of her phone to CAROL2." Try it as written, look up the message, find the real port, make the change and save.',
    steps: [
      'LD 11, CHG, 3904, TN 4 0 1 13. The switch answers SCH0128 and asks for the TN again.',
      LOOK_UP('SCH0128'),
      'The extension is right, so let the switch find the port. Leave with ****, then LD 20, PRT, DNB, CUST 0, DN 4203.',
      'LD 11, CHG, 3904, TN 4 0 1 3, ECHG YES, DES CAROL2, Enter.',
      'Save: LD 43, EDD.',
    ],
    check: changeCheck(
      'SCH0128',
      (state) => (state.terminals['004 0 01 03']?.des.toUpperCase() === 'CAROL2' ? null : 'Carol’s phone does not have the label CAROL2 yet.'),
      (d) => { if (d.terminals['004 0 01 03']) d.terminals['004 0 01 03'].des = ''; },
      'SCH0128 means the port is empty. Notes get old, so find the port by the extension first.',
    ),
  },
  {
    id: 'p7-port-in-use',
    phase: 7,
    title: '57. This Port Is Taken (SCH0127)',
    goal: 'A note says: "Move the phone in Conference Room A (4210) from 4 0 2 0 to 4 0 2 1, that port is free." Try it as written, look up the message, and move the phone to a port on card 4 0 2 that really is free. Save.',
    steps: [
      'LD 11, MOV, 3904, TN 4 0 2 0, TOTN 4 0 2 1. The switch answers SCH0127 and asks for the new TN again.',
      LOOK_UP('SCH0127'),
      'Find a free port. Leave with ****, then LD 20, LUVU, TYPE 3904.',
      'LD 11, MOV again, with a free port such as 4 0 2 6 at TOTN.',
      'Save: LD 43, EDD.',
    ],
    check: changeCheck(
      'SCH0127',
      (state) => {
        const now = Object.keys(state.terminals).find((tn) => primaryDn(state.terminals[tn]) === '4210');
        if (!now) return 'Number 4210 is gone. Start over, and use MOV instead of OUT.';
        if (now === '004 0 02 00') return 'The phone is still on its old port.';
        return now.startsWith('004 0 02 ') ? null : 'The phone has to stay on card 4 0 2.';
      },
      (d) => {
        // The phone itself must stay the same, wherever it is now.
        const now = Object.keys(d.terminals).find((tn) => primaryDn(d.terminals[tn]) === '4210');
        if (!now) return;
        d.terminals.moved = d.terminals[now];
        delete d.terminals[now];
      },
      'SCH0127 means somebody is already there. LUVU in LD 20 lists the ports that are free.',
    ),
  },
  {
    id: 'p7-wrong-type',
    phase: 7,
    title: '58. Another Model Than You Think (SCH0130)',
    goal: 'The inventory says Dave (4204, TN 4 0 1 4) has a 3904. Try to change his phone as a 3904, look up the message, find the real model, and give him a call park key (PRK) on key 2. Save.',
    steps: [
      'LD 11, CHG, TYPE 3904, TN 4 0 1 4. The switch answers SCH0130.',
      LOOK_UP('SCH0130'),
      'Print the phone: ****, LD 20, PRT, TNB, 4 0 1 4. TYPE shows the real model.',
      'LD 11, CHG, 2616, 4 0 1 4, ECHG YES, KEY 2 PRK, Enter. If you are still in LD 11, ** takes you back to REQ.',
      'Save: LD 43, EDD.',
    ],
    check: changeCheck(
      'SCH0130',
      (state) => (state.terminals['004 0 01 04']?.keys[2]?.feat === 'PRK' ? null : 'Dave does not have a PRK key on key 2 yet.'),
      (d) => { delete d.terminals['004 0 01 04']?.keys[2]; },
      'SCH0130 means the TYPE you entered is not the phone that is there. The printout knows better than the inventory.',
    ),
  },
  {
    id: 'p7-not-a-code',
    phase: 7,
    title: '59. A Code That Does Not Exist (SCH1510)',
    goal: 'Bob (4202, a 3904 on 4 0 1 2) wants to forward his calls himself. A note says: "Set CLS FWD." Try it, look up the message, and give him what he really needs: a call forward key on key 19, for numbers of up to 16 digits. Save.',
    steps: [
      'LD 11, CHG, 3904, 4 0 1 2, ECHG YES, then CLS FWD. The switch answers SCH1510.',
      LOOK_UP('SCH1510'),
      'Forwarding by the user is a key, not a class of service. At ITEM type KEY 19 CFW 16, then Enter.',
      'Save: LD 43, EDD.',
    ],
    check: changeCheck(
      'SCH1510',
      (state) => {
        const key = state.terminals['004 0 01 02']?.keys[19];
        if (key?.feat !== 'CFW') return 'Bob does not have a CFW key on key 19 yet.';
        return key.maxLen === 16 ? null : 'The key is there, but it must take numbers of up to 16 digits.';
      },
      (d) => { delete d.terminals['004 0 01 02']?.keys[19]; },
      'SCH1510 means a CLS code is wrong. CLS says what a phone may do; a button the user presses is a KEY.',
    ),
  },
  {
    id: 'p7-key-clash',
    phase: 7,
    title: '60. Two Kinds of Line Key (SCH0187)',
    goal: 'Bob (4202, a 3904 on 4 0 1 2) will help Alice and needs her number 4201 on key 1, ringing. A note says: "KEY 1 MCR 4201." Try it, look up the message, and do it in a way the switch accepts. Alice’s phone stays in charge of the number (MARP). Save.',
    steps: [
      'LD 11, CHG, 3904, 4 0 1 2, ECHG YES, then KEY 1 MCR 4201. The switch answers SCH0187.',
      LOOK_UP('SCH0187'),
      'Alice has 4201 as an SCR key, and every key with the same number must be of the same family. Type KEY 1 SCR 4201.',
      'At MARP answer NO, so that Alice stays in charge. Enter stores the change.',
      'Save: LD 43, EDD.',
    ],
    check: changeCheck(
      'SCH0187',
      (state) => {
        const key = state.terminals['004 0 01 02']?.keys[1];
        if (key?.dn !== '4201') return 'Bob does not have 4201 on key 1 yet.';
        if (key.feat !== 'SCR') return 'The key is there, but it does not ring.';
        return key.marp ? 'Bob’s phone is now in charge of 4201. Alice must keep the MARP.' : null;
      },
      (d) => { delete d.terminals['004 0 01 02']?.keys[1]; },
      'SCH0187 means the kinds of key do not match. Look at the keys that already have the number, and use the same family.',
    ),
  },
  {
    id: 'p7-name-exists',
    phase: 7,
    title: '61. Already There (SCH2116)',
    goal: 'Eve Taylor (4205) is now called Eve Brown. A note says: "LD 95, NEW, NAME." Try it, look up the message, and change the name on the display to Eve,Brown. Save.',
    steps: [
      'LD 95, NEW, NAME, CUST 0, Enter, DN 4205. The switch answers SCH2116.',
      LOOK_UP('SCH2116'),
      'NEW is only for a number without a name. Type ** to go back to REQ, then CHG, NAME, CUST 0, Enter, DN 4205, NAME Eve,Brown, and Enter until REQ comes back.',
      'Save: LD 43, EDD.',
    ],
    check: changeCheck(
      'SCH2116',
      (state) => (state.customers[0].cpnd?.names?.['4205']?.name.toLowerCase() === 'eve,brown' ? null : 'The display does not show Eve,Brown for 4205 yet.'),
      (d) => { delete d.customers[0].cpnd?.names?.['4205']; },
      'SCH2116 means the entry exists. NEW makes something, CHG changes what is there.',
    ),
  },
  {
    id: 'p7-blocked-loop',
    phase: 7,
    title: '62. Not in This Order (PRI010)',
    goal: 'The phone company wants to test the digital line, so loop 12 has to go down and come back up. A note says: "LD 60, DISL 12." Try it, look up the message, take the loop down in the right order, and bring everything back into service.',
    steps: [
      'LD 60, DISL 12. The switch answers PRI010.',
      LOOK_UP('PRI010'),
      'The D-channel uses the loop, so it goes first. ****, LD 96, DIS DCH 5, ****.',
      'LD 60, DISL 12. This time it works. The phone company tests. Then ENLL 12, ****.',
      'Back in the opposite order: LD 96, ENL DCH 5, EST DCH 5. STAT DCH shows OPER and EST ACTV.',
    ],
    check(state, _persist, study) {
      const detail = notMet(study, 'PRI010');
      if (detail) return { ok: false, detail };
      const commands = (study?.commands ?? []).map((c) => c.replace(/\s+/g, ' '));
      const dchOff = commands.indexOf('96:DIS DCH 5');
      const loopOff = commands.lastIndexOf('60:DISL 12');
      if (dchOff < 0 || loopOff < dchOff) {
        return { ok: false, detail: dchOff < 0 ? 'Something still uses the loop. Switch that off first.' : 'The D-channel is off. Now take loop 12 down.' };
      }
      if (!state.hardware.dloops[12]?.enabled) return { ok: false, detail: 'The loop is down. The test is over, so switch it on again.' };
      const dch = state.hardware.dchannels[5];
      if (dch?.app !== 'OPER' || dch.link !== 'EST ACTV') return { ok: false, detail: 'The loop is up, but the D-channel does not work yet. Check STAT DCH in LD 96.' };
      if (!sameDatabase(state, createSeedState())) return { ok: false, detail: 'The line is back, but something else changed too. Put it back, or start over.' };
      return { ok: true, detail: 'D-channel off, loop off, loop on, D-channel on. PRI010 protects a loop that is still in use.' };
    },
  },
];
