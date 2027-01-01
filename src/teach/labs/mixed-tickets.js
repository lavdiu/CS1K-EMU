// @ts-check
import { createSeedState } from '../../store/seed.js';
import { pickOne, randomFrom } from '../random.js';
import { sameDatabase } from './compare.js';
import { hasCls, nameOf, sameRights, shufflePorts, spoken, tnOf, typedTn, voicemailProblem } from './work-orders.js';

/**
 * Random tickets about phone features, trunks and the dial plan. The ticket says only what people
 * notice, plus what a technician could not know from the switch, such as company rules.
 * The seed number decides everything, as with the random faults in drills.js.
 *
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {typeof MIXED_KINDS[number]} MixedKind
 *
 * @typedef {Object} MixedFacts what is broken; the tests solve tickets from this
 * @property {string} [part] which of several causes
 * @property {string} [dn] the phone that is broken
 * @property {string} [code] the area code that is broken
 * @property {{ dn: string, dialed: string, outpulsed: string }} [call] a call that fails now and must work afterwards
 *
 * @typedef {import('./tickets.js').HelpdeskTicket & { mixed: MixedKind, facts: MixedFacts }} MixedTicket
 *
 * @typedef {Object} MixedParts
 * @property {string} symptom
 * @property {MixedFacts} facts
 * @property {string[]} lessons
 * @property {string[]} hints
 * @property {(draft: PbxState) => void} breakIt
 * @property {(state: PbxState) => string | null} problem what people still notice, or null
 *
 * @typedef {<T>(list: readonly T[]) => T} Pick
 */

export const MIXED_KINDS = /** @type {const} */ ([
  'voicemail', 'rights', 'pickup', 'dchannel', 'pri', 'analogLines', 'areaCode', 'routeList', 'callingRule', 'digits',
]);

const VOICEMAIL = '5555';
const PHONES = ['4201', '4202', '4203', '4204', '4205', '4300', '4301', '4302'];
/** Long-distance area codes added to the dial plan, so that it differs from ticket to ticket. */
const AREA_CODES = ['305', '312', '415', '503', '617', '702'];

/** @param {string} id */
export const isMixedId = (id) => /^mix-\d+$/.test(id);

/** @param {() => number} [random] @param {string | null} [lastId] avoid the same kind twice in a row */
export function newMixedId(random = Math.random, lastId = null) {
  const last = lastId ? makeMixed(lastId)?.mixed : null;
  for (;;) {
    const id = `mix-${1 + Math.floor(random() * 99999)}`;
    if (makeMixed(id)?.mixed !== last) return id;
  }
}

/** @type {MixedTicket | null} */
let cached = null;

/** @param {string} id such as `mix-1234` @returns {MixedTicket | null} */
export function makeMixed(id) {
  if (!isMixedId(id)) return null;
  if (cached?.id !== id) cached = build(id);
  return cached;
}

/** Tracing the D-channel is a way to look, not a change. @param {PbxState} draft */
function forgetTracing(draft) {
  for (const dch of Object.values(draft.hardware.dchannels)) {
    delete dch.msgi;
    delete dch.msgo;
    delete dch.monFilter;
  }
}

/** @param {string} id @returns {MixedTicket} */
function build(id) {
  const seed = Number(id.slice(4));
  const random = randomFrom(seed);
  /** @type {Pick} */
  const pick = (list) => pickOne(list, random);
  const kind = pick(MIXED_KINDS);
  const healthy = healthyDatabase(random, pick);
  const parts = MAKERS[kind](healthy, pick);
  return {
    id,
    mixed: kind,
    facts: parts.facts,
    ticketNumber: `Random ticket ${seed}`,
    title: `Random ticket ${seed}`,
    symptom: parts.symptom,
    lessons: parts.lessons,
    hints: parts.hints,
    setup(draft) {
      const broken = structuredClone(healthy);
      parts.breakIt(broken);
      Object.assign(draft, broken);
    },
    check(state, persist) {
      const problem = parts.problem(state);
      if (problem) return { ok: false, detail: problem };
      if (!sameDatabase(state, healthy, forgetTracing)) {
        return { ok: false, detail: 'The complaint is solved, but something is different from before the fault. Look for a change nobody asked for, or start over.' };
      }
      if (persist?.hasUnsavedChanges(state)) return { ok: false, detail: 'Everything works. Now save it: LD 43, EDD.' };
      return { ok: true, detail: `Solved. ${parts.hints[parts.hints.length - 1]}` };
    },
  };
}

/**
 * A working database: phones on other ports, voicemail for everyone in PHONES, and a few more area codes.
 * @param {() => number} random @param {Pick} pick
 */
function healthyDatabase(random, pick) {
  const db = createSeedState();
  shufflePorts(db, random);
  for (const dn of PHONES) {
    const term = db.terminals[tnOf(db, dn)];
    term.fdn = VOICEMAIL;
    term.hunt = VOICEMAIL;
    term.keys[messageKey(term.type)] = { feat: 'MWK', dn: VOICEMAIL };
  }
  const first = pick(AREA_CODES);
  for (const code of [first, pick(AREA_CODES.filter((c) => c !== first))]) db.esn[0].net.npa[code] = { rli: 2 };
  return db;
}

/** @param {string} type */
const messageKey = (type) => (type === '2616' ? 5 : 16);

/** @param {PbxState} state @param {string} dn `Alice Smith (4201)` */
const person = (state, dn) => `${spoken(nameOf(state, dn) ?? dn)} (${dn})`;

/** @param {PbxState} state @param {string} dn */
const phoneOf = (state, dn) => state.terminals[tnOf(state, dn)];

/** Replace one CLS code by another. @param {PbxState} state @param {string} dn @param {string} from @param {string} to */
function swapCls(state, dn, from, to) {
  const { cls } = phoneOf(state, dn);
  for (const [slot, code] of Object.entries(cls)) if (code === from) cls[slot] = to;
}

/** A change to a phone in LD 11, in words. @param {PbxState} healthy @param {string} dn @param {string} items */
function phoneFix(healthy, dn, items) {
  return `LD 11: CHG, ${phoneOf(healthy, dn).type}, ${typedTn(tnOf(healthy, dn))}, ECHG YES, ${items}, Enter.`;
}

/** @type {Record<MixedKind, (healthy: PbxState, pick: Pick) => MixedParts>} */
const MAKERS = {
  voicemail, rights, pickup, dchannel, pri, analogLines, areaCode, routeList, callingRule, digits,
};

/** @param {PbxState} healthy @param {Pick} pick @returns {MixedParts} */
function voicemail(healthy, pick) {
  const dn = pick(PHONES);
  const who = person(healthy, dn);
  const key = messageKey(phoneOf(healthy, dn).type);
  const noAnswer = 'When I do not answer, callers never get my voicemail. It just keeps ringing.';
  const busy = 'When I am on the phone, a second caller never gets my voicemail.';
  const part = pick([
    { id: 'fdn', says: noAnswer, fix: 'FDN 5555', breakIt: (/** @type {PbxState} */ d) => { phoneOf(d, dn).fdn = ''; } },
    { id: 'fna', says: noAnswer, fix: 'CLS FNA', breakIt: (/** @type {PbxState} */ d) => swapCls(d, dn, 'FNA', 'FND') },
    { id: 'hunt', says: busy, fix: 'HUNT 5555', breakIt: (/** @type {PbxState} */ d) => { phoneOf(d, dn).hunt = ''; } },
    { id: 'hta', says: busy, fix: 'CLS HTA', breakIt: (/** @type {PbxState} */ d) => swapCls(d, dn, 'HTA', 'HTD') },
    { id: 'mwa', says: 'I have new messages, but my phone never shows it.', fix: 'CLS MWA', breakIt: (/** @type {PbxState} */ d) => swapCls(d, dn, 'MWA', 'MWD') },
    { id: 'mwk', says: 'The button for my messages is gone.', fix: `KEY ${key} MWK 5555`, breakIt: (/** @type {PbxState} */ d) => { delete phoneOf(d, dn).keys[key]; } },
  ]);
  const colleague = person(healthy, pick(PHONES.filter((p) => p !== dn && messageKey(phoneOf(healthy, p).type) === key)));
  return {
    symptom: `${who} says: "${part.says}" The voicemail of ${colleague} works. The voicemail number is ${VOICEMAIL}.`,
    facts: { part: part.id, dn },
    lessons: ['forwarding-voicemail-hunt', 'keys-cls-marp'],
    hints: [
      `Print the phone of ${who} and the one of ${colleague} in LD 20 (PRT, DNB for the port, then TNB) and compare them.`,
      'Voicemail needs six things: FDN and CLS FNA for missed calls, HUNT and CLS HTA for a busy line, CLS MWA for the lamp, and an MWK key.',
      phoneFix(healthy, dn, part.fix),
    ],
    breakIt: part.breakIt,
    problem: (state) => (phoneOf(state, dn) && !voicemailProblem(phoneOf(state, dn)) ? null : `${who} says: "My voicemail still does not work as it should."`),
  };
}

/** @param {PbxState} healthy @param {Pick} pick @returns {MixedParts} */
function rights(healthy, pick) {
  const dn = pick(PHONES);
  const who = person(healthy, dn);
  const like = pick(PHONES.filter((p) => p !== dn && sameRights(phoneOf(healthy, p), phoneOf(healthy, dn))));
  const { ncos } = phoneOf(healthy, dn);
  const part = pick([
    { id: 'FRE', says: 'I can call colleagues, but no outside number at all.', dialed: '95550100', fix: 'CLS UNR' },
    { id: 'CTD', says: 'I can call outside numbers in town, but no long-distance number.', dialed: '92125550100', fix: 'CLS UNR' },
    { id: 'ncos', says: 'I can call colleagues, but no outside number at all.', dialed: '95550100', fix: `NCOS ${ncos}` },
  ]);
  return {
    symptom: `${who} says: "${part.says}" The phone should be allowed to call the same numbers as the one of ${person(healthy, like)}, which works.`,
    facts: { part: part.id, dn, call: { dn, dialed: part.dialed, outpulsed: part.dialed.slice(1) } },
    lessons: ['keys-cls-marp', 'dial-plan-esn'],
    hints: [
      'Only one person has the problem, so the trunks are fine. Compare the two phones in LD 20 (PRT, TNB).',
      'Two settings decide what a phone may call: NCOS, and the first CLS code (UNR, CTD, FRE and so on).',
      phoneFix(healthy, dn, part.fix),
    ],
    breakIt(d) {
      if (part.id === 'ncos') phoneOf(d, dn).ncos = 0;
      else swapCls(d, dn, 'UNR', part.id);
    },
    problem: (state) => (phoneOf(state, dn) && sameRights(phoneOf(state, dn), phoneOf(healthy, dn)) ? null : `${who} still may not call the same numbers as ${person(healthy, like)}.`),
  };
}

/** @param {PbxState} healthy @param {Pick} pick @returns {MixedParts} */
function pickup(healthy, pick) {
  const team = pick([['4202', '4203', '4204'], ['4201', '4204', '4205'], ['4203', '4205', '4210']]);
  const group = pick([2, 3, 4, 5, 6]);
  for (const dn of team) phoneOf(healthy, dn).rnpg = group;
  const dn = pick(team);
  const others = team.filter((p) => p !== dn);
  const who = person(healthy, dn);
  const part = pick(['rnpg', 'pua']);
  const wrong = pick([0, group + 1]);
  return {
    symptom: `${who} says: "When the phone of a colleague rings, I can no longer pick up the call from my desk." ${others.map((p) => person(healthy, p)).join(' and ')} are in the same team, and can still do it for each other.`,
    facts: { part, dn },
    lessons: ['night-pickup-acod', 'keys-cls-marp'],
    hints: [
      'Print all three phones in LD 20 (PRT, TNB). What do the two that work have in common?',
      'Picking up calls needs the same group number at RNPG, and CLS PUA.',
      phoneFix(healthy, dn, part === 'rnpg' ? `RNPG ${group}` : 'CLS PUA'),
    ],
    breakIt(d) {
      if (part === 'rnpg') phoneOf(d, dn).rnpg = wrong;
      else swapCls(d, dn, 'PUA', 'PUD');
    },
    problem(state) {
      const term = phoneOf(state, dn);
      return term?.rnpg === group && hasCls(term, 'PUA') ? null : `${who} still cannot pick up calls for the team.`;
    },
  };
}

const TRUNKS_DOWN = 'Nobody can call long distance or abroad, and people outside say our numbers cannot be reached. Calls in town still work, but only a few at the same time.';

/** @param {PbxState} state */
function digitalLineProblem(state) {
  const dch = state.hardware.dchannels[5];
  return state.hardware.dloops[12]?.enabled && dch?.app === 'OPER' && dch.link === 'EST ACTV' ? null : 'Long-distance calls still fail.';
}

/** @param {PbxState} healthy @param {Pick} pick @returns {MixedParts} */
function dchannel(healthy, pick) {
  const part = pick(['released', 'disabled']);
  const dn = pick(PHONES);
  return {
    symptom: `${person(healthy, dn)} reports for the whole floor: "${TRUNKS_DOWN}"`,
    facts: { part, call: { dn, dialed: '92125550100', outpulsed: '2125550100' } },
    lessons: ['pri-dch-troubleshooting', 'trunks-and-routes'],
    hints: [
      'Everybody has the problem, so it is not a phone. Look at the digital line: LD 60, STAT 12, and LD 96, STAT DCH.',
      'The loop is on, but the D-channel, which sets up every call on it, is not working.',
      `LD 96: ${part === 'disabled' ? 'ENL DCH 5, then ' : ''}EST DCH 5.`,
    ],
    breakIt(d) {
      d.hardware.dchannels[5].link = 'RLS';
      if (part === 'disabled') d.hardware.dchannels[5].app = 'DSBL';
    },
    problem: digitalLineProblem,
  };
}

/** @param {PbxState} healthy @param {Pick} pick @returns {MixedParts} */
function pri(healthy, pick) {
  const dn = pick(PHONES);
  return {
    symptom: `${person(healthy, dn)} reports for the whole floor: "${TRUNKS_DOWN}" The phone company tested its side of the digital line last night.`,
    facts: { call: { dn, dialed: '92125550100', outpulsed: '2125550100' } },
    lessons: ['pri-dch-troubleshooting', 'trunks-and-routes'],
    hints: [
      'Everybody has the problem, so it is not a phone. Look at the digital line: LD 60, STAT 12, and LD 96, STAT DCH.',
      'Both the loop and its D-channel are switched off. The D-channel needs the loop, so start with the loop.',
      'LD 60: ENLL 12. LD 96: ENL DCH 5, then EST DCH 5.',
    ],
    breakIt(d) {
      d.hardware.dloops[12].enabled = false;
      d.hardware.dchannels[5].app = 'DSBL';
      d.hardware.dchannels[5].link = 'RLS';
    },
    problem: digitalLineProblem,
  };
}

/** @param {PbxState} healthy @param {Pick} pick @returns {MixedParts} */
function analogLines(healthy, pick) {
  const slot = pick([4, 5, 6, 7]);
  const { cards } = healthy.hardware.superloops[4].shelves[0];
  if (slot !== 4) {
    cards[slot] = cards[4];
    delete cards[4];
    for (const tn of Object.keys(healthy.trunks).filter((t) => t.startsWith('004 0 04 '))) {
      healthy.trunks[tn.replace('004 0 04 ', `004 0 ${String(slot).padStart(2, '0')} `)] = healthy.trunks[tn];
      delete healthy.trunks[tn];
    }
  }
  return {
    symptom: 'The phone company calls: "We tested your four old analog lines, LOCAL_COT, and none of them answers." Nobody in the office noticed, because all calls go over the digital line first.',
    facts: { part: String(slot) },
    lessons: ['trunks-and-routes', 'card-troubleshooting'],
    hints: [
      'Find out where these lines are connected. LD 21 prints routes (PRT, RDB) and lists their trunks (LTM). LOCAL_COT is route 1.',
      'All four are on one card. Check that card in LD 32 with STAT.',
      `LD 32: ENLC 4 0 ${slot}.`,
    ],
    breakIt(d) { d.hardware.superloops[4].shelves[0].cards[slot].enabled = false; },
    problem: (state) => (state.hardware.superloops[4]?.shelves[0]?.cards[slot]?.enabled ? null : 'The phone company says: "The four lines still do not answer."'),
  };
}

/** @param {PbxState} healthy @param {Pick} pick @returns {MixedParts} */
function areaCode(healthy, pick) {
  const code = pick(Object.keys(healthy.esn[0].net.npa).filter((c) => AREA_CODES.includes(c)));
  const part = pick(['missing', 'wrong list']);
  const dn = pick(PHONES);
  const wrong = pick([4, 7, 12]);
  return {
    symptom: `${person(healthy, dn)} says: "Since yesterday nobody can call numbers that start with ${code}. I dial 9, ${code} and the number." Other long-distance numbers, such as 212, work. Every long-distance area code is handled the same way.`,
    facts: { part, code, call: { dn, dialed: `9${code}5550100`, outpulsed: `${code}5550100` } },
    lessons: ['dial-plan-esn'],
    hints: [
      'One area code fails for everybody, so phones and trunks are fine. Look at the table that translates dialed numbers.',
      `LD 90: PRT, CUST 0, FEAT NET, TRAN AC1, TYPE NPA. Compare ${code} with 212. RLI is the route list that is used.`,
      `LD 90: ${part === 'missing' ? 'NEW' : 'CHG'}, CUST 0, NET, AC1, NPA, ${code}, RLI 2.`,
    ],
    breakIt(d) {
      if (part === 'missing') delete d.esn[0].net.npa[code];
      else d.esn[0].net.npa[code].rli = wrong;
    },
    problem: (state) => (state.esn[0]?.net.npa[code]?.rli === 2 ? null : `Calls to ${code} still do not go the way of other long-distance calls.`),
  };
}

const RULE = 'Company rule: in the switch, every NCOS has the FRL with the same number, and FRL 3 is enough to call long distance and abroad.';

/** @param {PbxState} healthy @param {Pick} pick @returns {MixedParts} */
function routeList(healthy, pick) {
  const part = pick(['frl', 'route']);
  const dn = pick(part === 'frl' ? PHONES.filter((p) => phoneOf(healthy, p).ncos === 5) : PHONES);
  const frl = pick([6, 7]);
  const wrong = pick([2, 3, 5]);
  const says = part === 'frl'
    ? `"I can no longer call long distance or abroad. My boss ${person(healthy, pick(['4201', '4300']))} still can." ${RULE}`
    : '"Nobody can call long distance or abroad any more. Calls in town and to 800 numbers work." Long-distance calls should go over the digital line to the phone company, route 0.';
  return {
    symptom: `${person(healthy, dn)} says: ${says}`,
    facts: { part, call: { dn, dialed: '92125550100', outpulsed: '2125550100' } },
    lessons: ['dial-plan-esn', 'trunks-and-routes'],
    hints: [
      'Follow the number. LD 90 (PRT, NET, AC1, NPA, 212) gives the route list. LD 86 (PRT, RLB) shows what that list does.',
      part === 'frl'
        ? 'The list asks for an FRL. The NCOS of a phone gives its FRL (LD 87, PRT, NCTL). Is the FRL of the list what the company rule says?'
        : 'The list names a route at ROUT. Does that route exist? Check with LD 21, PRT, RDB.',
      `LD 86: CHG, CUST 0, RLB, RLI 2, ENTR 0, ${part === 'frl' ? 'Enter at ROUT, FRL 3' : 'ROUT 0'}, then Enter to the end.`,
    ],
    breakIt(d) {
      const entry = d.esn[0].rli[2][0];
      if (part === 'frl') entry.frl = frl;
      else entry.rout = wrong;
    },
    problem(state) {
      const entry = state.esn[0]?.rli[2]?.[0];
      if (entry?.rout !== 0) return 'Long-distance calls still do not go over route 0.';
      return entry.frl === 3 ? null : 'The list for long-distance calls does not follow the company rule yet.';
    },
  };
}

/** @param {PbxState} healthy @param {Pick} pick @returns {MixedParts} */
function callingRule(healthy, pick) {
  const dn = pick(PHONES.filter((p) => phoneOf(healthy, p).ncos === 5));
  const wrong = pick([1, 2]);
  return {
    symptom: `${person(healthy, dn)} says: "I can no longer call long distance or abroad, and neither can my colleagues. My boss ${person(healthy, pick(['4201', '4300']))} still can." ${RULE}`,
    facts: { call: { dn, dialed: '92125550100', outpulsed: '2125550100' } },
    lessons: ['dial-plan-esn'],
    hints: [
      'A group of people has the problem. Print two of their phones and the one of the boss in LD 20, and compare the NCOS.',
      'NCOS 5 is the group. LD 87 (PRT, CUST 0, NCTL) shows which FRL each NCOS gets, and LD 86 (PRT, RLB) which FRL the route list wants.',
      'LD 87: CHG, CUST 0, NCTL, NCOS 5, FRL 5.',
    ],
    breakIt(d) { d.esn[0].nctl[5] = wrong; },
    problem: (state) => (state.esn[0]?.nctl[5] === 5 ? null : 'NCOS 5 does not follow the company rule yet.'),
  };
}

/** @param {PbxState} healthy @param {Pick} pick @returns {MixedParts} */
function digits(healthy, pick) {
  const dn = pick(PHONES);
  return {
    symptom: `${person(healthy, dn)} says: "Every long-distance call ends at a wrong number or at a recording. Calls in town are fine." The phone company sees that the first digit is missing. It needs the whole number after the 9.`,
    facts: { call: { dn, dialed: '92125550100', outpulsed: '2125550100' } },
    lessons: ['dial-plan-esn'],
    hints: [
      'The calls do go out, so rights and trunks are fine. Something changes the digits on the way.',
      'LD 86: PRT, RLB shows a DMI for every list. PRT, DGT shows what each DMI does: DEL is the number of digits it removes.',
      'Do not change the table itself, because others may use it. LD 86: CHG, CUST 0, RLB, RLI 2, ENTR 0, Enter at ROUT and FRL, DMI 0, Enter.',
    ],
    breakIt(d) { d.esn[0].rli[2][0].dmi = 1; },
    problem: (state) => {
      const esn = state.esn[0];
      const dmi = esn?.rli[2]?.[0]?.dmi;
      return dmi !== undefined && (esn.dmi[dmi]?.del ?? 0) === 0 ? null : 'The phone company still sees numbers without their first digit.';
    },
  };
}
