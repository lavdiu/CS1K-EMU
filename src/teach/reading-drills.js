// @ts-check
import { createSeedState } from '../store/seed.js';
import { primaryDn } from '../store/rules.js';
import { enters } from './guide/sample.js';
import { pickOne, shuffle } from './random.js';

/**
 * Questions about a printout. Each one changes the starting database at random, and the printout
 * is then made by the engine, so nothing on screen is invented here. Only layouts that come from
 * real captures are used: no analog, 1120 or 1140 sets, which are approximated.
 *
 * @typedef {import('../store/schema.js').PbxState} PbxState
 * @typedef {import('../store/schema.js').TerminalEntry} TerminalEntry
 * @typedef {import('./practice.js').RawQuestion} RawQuestion
 * @typedef {() => number} Random
 */

/** @param {number} c @param {number} u */
const tnOf = (c, u) => `004 0 ${String(c).padStart(2, '0')} ${String(u).padStart(2, '0')}`;
/** A TN the way it is typed: `4 0 1 2`. @param {string} tn */
const typedTn = (tn) => tn.split(' ').map(Number).join(' ');
/** @param {number} n */
const two = (n) => String(n).padStart(2, '0');

/**
 * The starting database with the wired digital phones on random ports of cards 1 and 2.
 * @param {Random} random
 */
function mixedSite(random) {
  const state = createSeedState();
  const old = Object.entries(state.terminals).filter(([, t]) => t.type === '3904' || t.type === '2616');
  for (const [tn] of old) delete state.terminals[tn];
  const ports = shuffle(Array.from({ length: 32 }, (_, i) => tnOf(1 + (i >> 4), i % 16)), random);
  const phones = old.map(([, term], i) => {
    state.terminals[ports[i]] = { ...term, status: 'IDLE' };
    return { tn: ports[i], term: state.terminals[ports[i]] };
  });
  return { state, phones };
}

/** @param {TerminalEntry} term @param {string} from @param {string} to */
function setCls(term, from, to) {
  for (const [slot, code] of Object.entries(term.cls)) if (code === from) term.cls[/** @type {any} */ (slot)] = to;
}

/** @param {PbxState} state @param {string[]} steps */
const printout = (state, steps) => ({
  steps,
  setup: (/** @type {import('./guide/sample.js').SampleEnv} */ { store }) => store.replaceState(state),
});
/** @param {PbxState} state @param {string} tn */
const printTnb = (state, tn) => printout(state, ['ld 20', 'prt', 'tnb', typedTn(tn), ...enters(3)]);
/** @param {PbxState} state @param {string} dn */
const printDnb = (state, dn) => printout(state, ['ld 20', 'prt', 'dnb', '0', dn, ...enters(3)]);

/** @param {TerminalEntry} term */
const who = (term) => term.des;

/**
 * A phone whose unanswered and busy calls go to different places.
 * @param {Random} random
 */
function divertedPhone(random) {
  const { state, phones } = mixedSite(random);
  const { tn, term } = pickOne(phones.filter((p) => primaryDn(p.term) !== '4200'), random);
  const own = primaryDn(term);
  const [fdn, hunt] = shuffle(['5555', '4200', '4201', '4203', '4205'].filter((d) => d !== own), random);
  Object.assign(term, { fdn, hunt });
  return { state, tn, term, own, fdn, hunt };
}

/** Number 4200 on two to four phones, sometimes twice on one of them. @param {Random} random */
function sharedNumber(random) {
  const { state, phones } = mixedSite(random);
  for (const { term } of phones) {
    for (const key of Object.values(term.keys)) if (key.dn === '4200') key.marp = false;
  }
  const reception = phones.filter((p) => primaryDn(p.term) === '4200');
  for (const { term } of phones) {
    if (primaryDn(term) !== '4200' && term.keys[1]?.dn === '4200') delete term.keys[1];
  }
  if (random() < 0.5) for (const { term } of reception) delete term.keys[1];
  const helpers = shuffle(phones.filter((p) => !reception.includes(p) && !hasKey1(p.term)), random)
    .slice(0, 1 + Math.floor(random() * 3));
  for (const { term } of helpers) term.keys[1] = { feat: 'SCR', dn: '4200', clid: 0, marp: false };
  const holders = [...reception, ...helpers];
  const owner = pickOne(holders, random);
  const line = Object.values(owner.term.keys).find((k) => k.dn === '4200');
  if (line) line.marp = true;
  const others = phones.filter((p) => !holders.includes(p));
  return { state, holders, owner, others };
}

/** @param {TerminalEntry} term */
const hasKey1 = (term) => term.keys[1] !== undefined;

/** @type {Record<string, (random: Random) => RawQuestion>} */
const BUILDERS = {
  ownNumber(random) {
    const { state, phones } = mixedSite(random);
    const { tn, term } = pickOne(phones.filter((p) => !hasKey1(p.term)), random);
    const own = primaryDn(term);
    term.keys[1] = { feat: 'SCR', dn: '4200', clid: 0, marp: false };
    Object.assign(term, { fdn: '5555', hunt: '5555' });
    return {
      question: 'Which number is the main line of this phone?',
      right: own,
      wrong: ['4200', '5555', String(Number(own) + 10)],
      explanation: `The main line is key 00: "KEY  00 SCR ${own}". Key 01 is an extra line, and FDN is where unanswered calls go.`,
      sample: printTnb(state, tn),
      lesson: 'reading-tnb-dnb',
    };
  },

  noAnswer(random) {
    const { state, tn, term, own, fdn, hunt } = divertedPhone(random);
    const allowed = random() < 0.65;
    if (!allowed) setCls(term, 'FNA', 'FND');
    return {
      question: `Someone calls ${own} and nobody picks up. Where does the call go?`,
      right: allowed ? `To ${fdn}` : 'Nowhere, it keeps ringing',
      wrong: [`To ${fdn}`, `To ${hunt}`, 'Nowhere, it keeps ringing', 'To the attendant'],
      explanation: allowed
        ? `FDN is the number for calls that nobody answers: ${fdn}. The CLS block has FNA, which allows it. HUNT (${hunt}) is for when the phone is busy.`
        : `FDN is ${fdn}, but the CLS block has FND: forwarding on no answer is denied. It needs FNA.`,
      sample: printTnb(state, tn),
      lesson: 'forwarding-voicemail-hunt',
    };
  },

  busy(random) {
    const { state, tn, term, own, fdn, hunt } = divertedPhone(random);
    const allowed = random() < 0.65;
    if (!allowed) setCls(term, 'HTA', 'HTD');
    return {
      question: `The user is on a call, and someone else calls ${own}. Where does the second call go?`,
      right: allowed ? `To ${hunt}` : 'Nowhere, the caller hears busy',
      wrong: [`To ${hunt}`, `To ${fdn}`, 'Nowhere, the caller hears busy', 'To the attendant'],
      explanation: allowed
        ? `HUNT is the number for calls that find the phone busy: ${hunt}. The CLS block has HTA, which allows it. FDN (${fdn}) is for calls that nobody answers.`
        : `HUNT is ${hunt}, but the CLS block has HTD: hunting is denied. It needs HTA.`,
      sample: printTnb(state, tn),
      lesson: 'forwarding-voicemail-hunt',
    };
  },

  handsfree(random) {
    const { state, phones } = mixedSite(random);
    const { tn, term } = pickOne(phones, random);
    const allowed = random() < 0.5;
    if (!allowed) setCls(term, 'HFA', 'HFD');
    return {
      question: 'May the user talk handsfree, over the speaker?',
      right: allowed ? 'Yes' : 'No',
      wrong: ['Yes', 'No', 'This printout does not say'],
      explanation: allowed
        ? 'The CLS block has HFA: handsfree allowed. HFD would mean denied.'
        : 'The CLS block has HFD: handsfree denied. HFA would allow it.',
      sample: printTnb(state, tn),
      lesson: 'keys-cls-marp',
    };
  },

  featureKey(random) {
    const { state, phones } = mixedSite(random);
    const { tn, term } = pickOne(phones.filter((p) => p.term.type === '2616'), random);
    const [trn, prk, cfw, mwk] = shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], random);
    term.keys = {
      0: term.keys[0],
      [trn]: { feat: 'TRN' },
      [prk]: { feat: 'PRK' },
      [cfw]: { feat: 'CFW', maxLen: 16, target: '' },
      [mwk]: { feat: 'MWK', dn: '5555' },
    };
    const [name, code, key] = pickOne(/** @type {const} */ ([
      ['transfer a call', 'TRN', trn], ['park a call', 'PRK', prk],
      ['forward all calls', 'CFW', cfw], ['call voicemail', 'MWK', mwk],
    ]), random);
    return {
      question: `Which key does the user press to ${name}?`,
      right: `Key ${two(key)}`,
      wrong: [trn, prk, cfw, mwk].map((k) => `Key ${two(k)}`),
      explanation: `${code} is the code for it, and it is on key ${two(key)}. The number in front of each code is the key.`,
      sample: printTnb(state, tn),
      lesson: 'keys-cls-marp',
    };
  },

  card(random) {
    const { state, phones } = mixedSite(random);
    const { tn } = pickOne(phones.filter((p) => !/ 0[0-4]$/.test(p.tn)), random);
    const [, , card, unit] = tn.split(' ').map(Number);
    return {
      question: 'This phone is dead and you suspect the card. Which card do you check?',
      right: `Loop 4, shelf 0, card ${card}`,
      wrong: [`Loop 4, shelf 0, card ${unit}`, `Loop 4, shelf ${card}, card 0`, `Loop 4, shelf 0, card ${3 - card}`],
      explanation: `The TN line is the address: loop, shelf, card, unit. In ${tn} the card is ${card} and the unit (the port on that card) is ${unit}.`,
      sample: printTnb(state, tn),
      lesson: 'hardware-tn',
    };
  },

  marp(random) {
    const { state, holders, owner, others } = sharedNumber(random);
    return {
      question: 'Several phones share number 4200. Whose forwarding and voicemail settings count for it?',
      right: who(owner.term),
      wrong: [...holders.filter((p) => p !== owner), ...shuffle(others, random)].map((p) => who(p.term)),
      explanation: `The line with MARP belongs to ${who(owner.term)} (TN ${owner.tn}). Only one phone can hold MARP for a number, and its settings decide where unanswered calls go.`,
      sample: printDnb(state, '4200'),
      lesson: 'keys-cls-marp',
    };
  },

  sharedCount(random) {
    const { state, holders } = sharedNumber(random);
    const lines = holders.reduce((n, p) => n + Object.values(p.term.keys).filter((k) => k.dn === '4200').length, 0);
    const n = holders.length;
    return {
      question: 'How many different phones have number 4200?',
      right: String(n),
      wrong: [...new Set([lines, n + 1, n - 1, n + 2])].filter((x) => x > 0).map(String),
      explanation: lines > n
        ? `There are ${lines} TN lines, but one phone has the number on two keys: its TN is listed twice. Count the different TNs: ${n}.`
        : `There is one TN line for each key with this number. All ${n} TNs are different, so it is ${n} phones.`,
      sample: printDnb(state, '4200'),
      lesson: 'reading-tnb-dnb',
    };
  },

  accessCode(random) {
    const state = createSeedState();
    const route = state.routes[1];
    const acod = `7${two(Math.floor(random() * 90) + 5)}${Math.floor(random() * 10)}`;
    const targ = 2 + Math.floor(random() * 9);
    Object.assign(route, { acod, targ: [targ] });
    return {
      question: 'Which digits reach this route directly, for example to test it?',
      right: acod,
      wrong: [String(route.rout), two(targ), String(Number(acod) + 1)],
      explanation: `ACOD is the access code of the route: ${acod}. ROUT is only its number, and TARG lists who may not dial it.`,
      sample: printout(state, ['ld 21', 'prt', 'rdb', '0', '1']),
      lesson: 'trunks-and-routes',
    };
  },

  routeAccess(random) {
    const state = createSeedState();
    const targ = shuffle([1, 2, 3, 4, 5, 6, 7, 8], random).slice(0, 3).sort((a, b) => a - b);
    const denied = random() < 0.5;
    const tgar = denied ? pickOne(targ, random) : pickOne([1, 2, 3, 4, 5, 6, 7, 8].filter((n) => !targ.includes(n)), random);
    Object.assign(state.routes[1], { targ });
    return {
      question: `A phone has TGAR ${tgar}. May it dial ${state.routes[1].acod} to use this route?`,
      right: denied ? 'No' : 'Yes',
      wrong: ['Yes', 'No', 'This printout does not say'],
      explanation: `TARG lists the TGAR values that are blocked: ${targ.map(two).join(' ')}. ${tgar} is ${denied ? 'in the list, so the call is denied' : 'not in the list, so the call is allowed'}.`,
      sample: printout(state, ['ld 21', 'prt', 'rdb', '0', '1']),
      lesson: 'trunks-and-routes',
    };
  },

  deadUnit(random) {
    const { state, phones } = mixedSite(random);
    const off = pickOne(phones, random);
    off.term.status = 'DSBL';
    const card = Number(off.tn.split(' ')[2]);
    const here = phones.filter((p) => p !== off && Number(p.tn.split(' ')[2]) === card);
    const unit = (/** @type {string} */ tn) => `Unit ${tn.slice(-2)}`;
    return {
      question: 'One phone on this card is switched off. Which one?',
      right: unit(off.tn),
      wrong: [...shuffle(here, random).slice(0, 2).map((p) => unit(p.tn)), ...freeUnits(state, card, random).map(unit)],
      explanation: `${unit(off.tn)} shows DSBL: a phone is programmed there, but the port is disabled. IDLE is working and not in use. UNEQ means nothing is programmed on the port.`,
      sample: printout(state, ['ld 32', `stat 4 0 ${card}`]),
      lesson: 'card-troubleshooting',
    };
  },

  freeUnit(random) {
    const { state, phones } = mixedSite(random);
    const onCard = (/** @type {number} */ c) => phones.filter((p) => Number(p.tn.split(' ')[2]) === c);
    // The fuller card, so that there are enough taken ports to choose from.
    const card = onCard(1).length > onCard(2).length ? 1 : 2;
    const here = shuffle(onCard(card), random);
    if (here[0]) here[0].term.status = 'DSBL';
    const free = freeUnits(state, card, random)[0];
    return {
      question: 'You need a port for a new digital phone. Which of these is free?',
      right: `Unit ${free.slice(-2)}`,
      wrong: here.slice(0, 3).map((p) => `Unit ${p.tn.slice(-2)}`),
      explanation: `Unit ${free.slice(-2)} shows UNEQ: nothing is programmed there. IDLE and DSBL ports both belong to a phone already.`,
      sample: printout(state, ['ld 32', `stat 4 0 ${card}`]),
      lesson: 'pre-provision-audit',
    };
  },
};

/** Free voice ports on a card. @param {PbxState} state @param {number} card @param {Random} random */
function freeUnits(state, card, random) {
  const all = Array.from({ length: 16 }, (_, u) => tnOf(card, u));
  return shuffle(all.filter((tn) => !state.terminals[tn]), random);
}

export const READING_KINDS = Object.keys(BUILDERS);

/** @param {string} kind @param {Random} random @returns {RawQuestion} */
export const buildReadingQuestion = (kind, random) => BUILDERS[kind](random);
