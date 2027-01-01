// @ts-check
import { getCallerRestrictionCls } from '../../engine/route-tracer.js';
import { getDnIndex, primaryDn } from '../../store/rules.js';
import { createSeedState } from '../../store/seed.js';
import { pickOne, randomFrom, shuffle } from '../random.js';
import { sameDatabase } from './compare.js';

/**
 * Work orders: requests in the words of an office manager. They name no load and no port, and any
 * correct result passes: the learner picks the port, the number and the way to get there.
 * The seed number decides everything, as with the random faults in drills.js.
 *
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').TerminalEntry} TerminalEntry
 * @typedef {typeof ORDER_KINDS[number]} OrderKind
 *
 * @typedef {Object} OrderFacts what the order is about; the tests solve orders from this
 * @property {string} [dn] the phone the order is about
 * @property {string} [otherDn] the second phone involved
 * @property {string} [type] model of the new phone
 * @property {[number, number]} [range] numbers to choose from
 * @property {string} [name] as typed in LD 95
 * @property {string} [likeDn] the colleague whose calling rights to copy
 * @property {string} [pickupDn] the colleague whose pickup group to join
 * @property {string} [toCard] start of the new TN
 * @property {boolean} [rings] whether the shared line rings
 *
 * @typedef {import('./tickets.js').HelpdeskTicket & { order: OrderKind, wishes: string[], facts: OrderFacts }} WorkOrder
 */

export const ORDER_KINDS = /** @type {const} */ (['join', 'analog', 'leave', 'move', 'takeover', 'share']);

const VOICEMAIL = '5555';
const PEOPLE = [
  'Maria,Lopez', 'Tom,Baker', 'Nina,Weber', 'Omar,Haddad', 'Julia,Novak', 'Peter,Olsen', 'Sofia,Rossi',
  'Liam,Murphy', 'Anna,Berg', 'Victor,Dahl', 'Rita,Costa', 'Samir,Khan',
];
const ROOMS = ['Break,Room', 'Loading,Ramp', 'Guard,House', 'Copy,Room', 'Workshop,Hall'];

/** @param {string} id */
export const isOrderId = (id) => /^wo-\d+$/.test(id);

/** @param {() => number} [random] @param {string | null} [lastId] avoid the same kind twice in a row */
export function newOrderId(random = Math.random, lastId = null) {
  const last = lastId ? makeOrder(lastId)?.order : null;
  for (;;) {
    const id = `wo-${1 + Math.floor(random() * 99999)}`;
    if (makeOrder(id)?.order !== last) return id;
  }
}

/** @type {WorkOrder | null} */
let cached = null;

/** @param {string} id such as `wo-1234` @returns {WorkOrder | null} */
export function makeOrder(id) {
  if (!isOrderId(id)) return null;
  if (cached?.id !== id) cached = build(id);
  return cached;
}

/** A TN the way it is typed: `4 0 1 2`. @param {string} tn */
export const typedTn = (tn) => tn.split(' ').map(Number).join(' ');

/** @param {string} name `First,Last` */
export const spoken = (name) => name.replace(',', ' ');

/** First and last name may be entered in either order. @param {string | undefined} name */
const nameParts = (name) => (name ?? '').toLowerCase().split(/[\s,]+/).filter(Boolean).sort().join(' ');

/** @param {PbxState} state @param {string} dn */
export const nameOf = (state, dn) => state.customers[0].cpnd?.names?.[dn]?.name;

/** @param {PbxState} state @param {string} dn */
export const tnOf = (state, dn) => Object.keys(state.terminals).find((tn) => primaryDn(state.terminals[tn]) === dn) ?? '';

/** @param {TerminalEntry} term @param {string} code */
export const hasCls = (term, code) => Object.values(term.cls).includes(code);

/** @param {TerminalEntry} a @param {TerminalEntry} b */
export const sameRights = (a, b) => a.ncos === b.ncos && getCallerRestrictionCls(a) === getCallerRestrictionCls(b);

/** @param {TerminalEntry} term @returns {string | null} what voicemail still lacks, in the user's words */
export function voicemailProblem(term) {
  if (term.fdn !== VOICEMAIL || !hasCls(term, 'FNA')) return 'calls that nobody answers do not go to voicemail';
  if (term.hunt !== VOICEMAIL || !hasCls(term, 'HTA')) return 'calls do not go to voicemail when the line is busy';
  if (!hasCls(term, 'MWA')) return 'the phone does not show that there is a message';
  if (!Object.values(term.keys).some((k) => k?.feat === 'MWK' && k.dn === VOICEMAIL)) return 'there is no message key';
  return null;
}

/** Put the wired digital phones on other ports of their card, so a TN has to be looked up. @param {PbxState} state @param {() => number} random */
export function shufflePorts(state, random) {
  for (const card of ['004 0 01', '004 0 02']) {
    const phones = Object.entries(state.terminals).filter(([tn]) => tn.startsWith(card));
    // Units 4 and 5 of card 2 belong to the attendant console.
    const units = shuffle([0, 1, 2, 3, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], random);
    for (const [tn] of phones) delete state.terminals[tn];
    phones.forEach(([, term], i) => { state.terminals[`${card} ${String(units[i]).padStart(2, '0')}`] = term; });
  }
}

/** @param {string} id @returns {WorkOrder} */
function build(id) {
  const seed = Number(id.slice(3));
  const random = randomFrom(seed);
  /** @template T @param {readonly T[]} list */
  const pick = (list) => pickOne(list, random);
  const kind = pick(ORDER_KINDS);
  const before = createSeedState();
  shufflePorts(before, random);

  const makers = { join, analog, leave, move, takeover, share };
  const order = makers[kind](before, pick, random);
  return {
    id,
    order: kind,
    ticketNumber: `Work order ${seed}`,
    title: `Work order ${seed}`,
    symptom: order.request,
    wishes: order.wishes,
    facts: order.facts,
    lessons: order.lessons,
    hints: order.hints,
    setup(draft) { Object.assign(draft, structuredClone(before)); },
    check(state, persist) {
      const problem = order.problem(state);
      if (problem) return { ok: false, detail: problem };
      if (persist?.hasUnsavedChanges(state)) return { ok: false, detail: 'Everything in the order is done. Now save it: LD 43, EDD.' };
      return { ok: true, detail: 'Order complete: everything asked for is there, nothing else changed, and it is saved.' };
    },
  };
}

/**
 * @typedef {{ request: string, wishes: string[], facts: OrderFacts, lessons: string[], hints: string[], problem: (state: PbxState) => string | null }} OrderParts
 * @typedef {<T>(list: readonly T[]) => T} Pick
 */

const ELSE_CHANGED = 'The order is done, but something that was not in the order changed too. Put it back, or start over.';

/**
 * The one phone that was added, or what is wrong with it.
 * @param {PbxState} state @param {PbxState} before @param {string} type @param {[number, number]} range
 * @returns {{ problem: string } | { problem: null, tn: string, term: TerminalEntry, dn: string }}
 */
function addedPhone(state, before, type, range) {
  const added = Object.keys(state.terminals).filter((tn) => !before.terminals[tn]);
  if (added.length === 0) return { problem: 'There is no new phone yet.' };
  if (added.length > 1) return { problem: 'More than one phone was added. The order is for one.' };
  const tn = added[0];
  const term = state.terminals[tn];
  const dn = primaryDn(term);
  if (term.type !== type) return { problem: `The new phone is a ${term.type}. The order asks for a ${type}.` };
  if (!dn) return { problem: 'The new phone has no number yet.' };
  if (getDnIndex(before)[dn]) return { problem: `${dn} already belongs to someone else.` };
  if (dn.length !== 4 || Number(dn) < range[0] || Number(dn) > range[1]) {
    return { problem: `${dn} is not between ${range[0]} and ${range[1]}.` };
  }
  const other = Object.values(term.keys).find((k) => k?.dn && k.dn !== dn && k.feat !== 'MWK');
  if (other) return { problem: `The new phone also has ${other.dn} on a key. Nobody asked for that.` };
  return { problem: null, tn, term, dn };
}

/** @param {PbxState} before @param {Pick} pick @param {() => number} random @returns {OrderParts} */
function join(before, pick, random) {
  const model = pick([
    { type: '3904', range: /** @type {[number, number]} */ ([4200, 4219]), where: 'a wired desk' },
    { type: '2616', range: /** @type {[number, number]} */ ([4200, 4219]), where: 'a wired desk' },
    { type: '1140', range: /** @type {[number, number]} */ ([4300, 4319]), where: 'the network socket at the desk' },
  ]);
  const ip = model.type === '1140';
  const name = pick(PEOPLE);
  const first = name.split(',')[0];
  const likeDn = pick(['4201', '4202', '4203', '4211']);
  const pickupDn = !ip && random() < 0.6 ? pick(['4204', '4205', '4210']) : undefined;
  if (pickupDn) before.terminals[tnOf(before, pickupDn)].rnpg = pick([2, 3, 4, 5]);
  const like = before.terminals[tnOf(before, likeDn)];
  const group = pickupDn ? before.terminals[tnOf(before, pickupDn)].rnpg : 0;
  const colleague = spoken(nameOf(before, likeDn) ?? '');
  const wishes = [
    `Phone: ${model.type}, for ${model.where}. Any free port is fine.`,
    `Number: any free one from ${model.range[0]} to ${model.range[1]}.`,
    `The display of others shows ${spoken(name)}.`,
    `Voicemail (${VOICEMAIL}): for missed calls and when the line is busy, with a lamp and a message key.`,
    `May call the same outside numbers as ${colleague} (${likeDn}).`,
  ];
  if (pickupDn) wishes.push(`Can pick up calls for the group of ${spoken(nameOf(before, pickupDn) ?? '')} (${pickupDn}).`);
  const card = ip ? '96 0 0' : '4 0 1 or 4 0 2';
  return {
    request: `${spoken(name)} starts on Monday and needs a phone.`,
    wishes,
    facts: { type: model.type, range: model.range, name, likeDn, pickupDn },
    lessons: ['new-hire-offboard-playbook', 'adding-digital-ip-lines', 'forwarding-voicemail-hunt'],
    hints: [
      `Look before you build, in LD 20: LUVU for a free port, PRT LUDN for a free number, and PRT TNB of ${colleague}.`,
      'Build the phone with NEW in LD 11. NEW starts with low calling rights, so set NCOS and CLS like the colleague’s. Voicemail is FDN, HUNT, three CLS codes and a key. The name is in LD 95, or at CPND while you build.',
      `One way: NEW, ${model.type}, a free unit on ${card}, KEY 0 SCR with the number. Then CHG with ECHG YES: NCOS ${like.ncos}, CLS ${getCallerRestrictionCls(like)}${ip ? '' : ' PUA'} MWA FNA HTA, FDN 5555, HUNT 5555, KEY ${model.type === '2616' ? '5' : '16'} MWK 5555${pickupDn ? `, RNPG ${group}` : ''}. Name ${name} in LD 95. Save with EDD in LD 43.`,
    ],
    problem(state) {
      const phone = addedPhone(state, before, model.type, model.range);
      if (phone.problem !== null) return phone.problem;
      if (nameParts(nameOf(state, phone.dn)) !== nameParts(name)) return `When ${phone.dn} calls, the display does not show ${spoken(name)}.`;
      const vm = voicemailProblem(phone.term);
      if (vm) return `Voicemail is not complete: ${vm}.`;
      if (!sameRights(phone.term, like)) return `${first} may not call the same outside numbers as ${colleague}. Compare NCOS and the first CLS code.`;
      if (pickupDn && (phone.term.rnpg !== group || !hasCls(phone.term, 'PUA'))) return `${first} cannot pick up calls for the group yet.`;
      return sameDatabase(state, before, (d) => {
        delete d.terminals[phone.tn];
        delete d.customers[0].cpnd.names[phone.dn];
      }) ? null : ELSE_CHANGED;
    },
  };
}

/** @param {PbxState} before @param {Pick} pick @returns {OrderParts} */
function analog(before, pick) {
  const name = pick(ROOMS);
  const likeDn = pick(['4100', '4101']);
  const range = /** @type {[number, number]} */ ([4100, 4119]);
  const like = before.terminals[tnOf(before, likeDn)];
  const colleague = `${spoken(nameOf(before, likeDn) ?? '')} (${likeDn})`;
  return {
    request: `We need a simple wall phone: ${spoken(name)}.`,
    wishes: [
      'Phone: a plain analog phone. Any free port is fine.',
      `Number: any free one from ${range[0]} to ${range[1]}.`,
      `The display of others shows ${spoken(name)}.`,
      `May call the same outside numbers as ${colleague}.`,
      'No voicemail.',
    ],
    facts: { type: '500', range, name, likeDn },
    lessons: ['adding-analog-lines', 'pre-provision-audit'],
    hints: [
      `An analog phone needs a port on an analog card. Find a free one and a free number in LD 20, and print the TNB of ${likeDn}.`,
      'Analog phones are built in LD 10, type 500. NCOS and CLS set what it may call. The name is in LD 95.',
      `One way: LD 10, NEW, 500, a free unit on 4 0 3, your number at DN, NCOS ${like.ncos}, CLS ${getCallerRestrictionCls(like)} DTN. Name ${name} in LD 95. Save with EDD in LD 43.`,
    ],
    problem(state) {
      const phone = addedPhone(state, before, '500', range);
      if (phone.problem !== null) return phone.problem;
      if (nameParts(nameOf(state, phone.dn)) !== nameParts(name)) return `When ${phone.dn} calls, the display does not show ${spoken(name)}.`;
      if (!sameRights(phone.term, like)) return `This phone may not call the same outside numbers as ${colleague}. Compare NCOS and the first CLS code.`;
      if (phone.term.hunt || phone.term.ftr?.some((f) => f.feat === 'FDN')) return 'The order says: no voicemail. Calls are forwarded.';
      return sameDatabase(state, before, (d) => {
        delete d.terminals[phone.tn];
        delete d.customers[0].cpnd.names[phone.dn];
      }) ? null : ELSE_CHANGED;
    },
  };
}

/** @param {PbxState} before @param {Pick} pick @returns {OrderParts} */
function leave(before, pick) {
  // Nobody here is in a hunt group or an incoming-number table, which the order would have to mention.
  const dn = pick(['4204', '4205', '4301', '4302']);
  const otherDn = pick(['4201', '4202', '4300']);
  const tn = tnOf(before, dn);
  const otherTn = tnOf(before, otherDn);
  const after = structuredClone(before);
  delete after.terminals[tn];
  delete after.customers[0].cpnd.names[dn];
  before.terminals[otherTn].fdn = dn;
  before.terminals[otherTn].hunt = dn;
  const who = spoken(nameOf(before, dn) ?? '');
  const { type } = before.terminals[tn];
  return {
    request: `${who} (${dn}) has left the company.`,
    wishes: [
      'Remove the phone. The number must be free again.',
      'The name must not show up anywhere.',
      `Someone’s missed calls still go to ${dn}. Find out whose, and send them to voicemail (${VOICEMAIL}).`,
    ],
    facts: { dn, otherDn, type },
    lessons: ['new-hire-offboard-playbook', 'phone-upgrade-decommission'],
    hints: [
      'Find the phone with PRT DNB in LD 20. PRT HNT in the same load lists where other phones send their calls.',
      'Three changes: the other phone’s FDN and HUNT in LD 11, the phone itself with OUT in LD 11, and the name in LD 95. They can be done in any order.',
      `LD 11: CHG the phone on ${typedTn(otherTn)}, ECHG YES, FDN 5555, HUNT 5555. OUT ${type} ${typedTn(tn)}. LD 95: OUT NAME, DN ${dn}. Save with EDD in LD 43.`,
    ],
    problem(state) {
      if (getDnIndex(state)[dn]) return `${dn} is still on a phone.`;
      if (nameOf(state, dn)) return `The name ${who} is still in the system.`;
      if (Object.values(state.terminals).some((t) => [t.fdn, t.hunt, t.efd, t.eht].includes(dn))) return `Someone’s calls still go to ${dn}, and nobody answers there now.`;
      return sameDatabase(state, after) ? null : 'The phone is gone, but something else is not as it should be. Missed and busy calls must go to voicemail, and nothing else may change.';
    },
  };
}

/** @param {PbxState} before @param {Pick} pick @returns {OrderParts} */
function move(before, pick) {
  const dn = pick(['4201', '4202', '4203', '4204', '4205', '4210', '4211']);
  const tn = tnOf(before, dn);
  const toCard = tn.startsWith('004 0 01') ? '004 0 02' : '004 0 01';
  const who = spoken(nameOf(before, dn) ?? '');
  const { type } = before.terminals[tn];
  return {
    request: `${who} (${dn}) moves to another office this afternoon and takes the phone along.`,
    wishes: [
      `The new office is wired to card ${typedTn(toCard)}. Any free port on it is fine.`,
      'Number, name, keys and voicemail stay exactly as they are.',
    ],
    facts: { dn, toCard, type },
    lessons: ['editing-moving-copying', 'phone-reset-desk-swap'],
    hints: [
      `Find the present port with PRT DNB in LD 20, and a free port on card ${typedTn(toCard)} with LUVU.`,
      'You do not have to build anything. MOV in LD 11 takes the number and every setting along.',
      `LD 11: MOV, ${type}, TN ${typedTn(tn)}, TOTN a free unit on ${typedTn(toCard)}. Save with EDD in LD 43.`,
    ],
    problem(state) {
      const now = tnOf(state, dn);
      if (!now) return `Number ${dn} is gone. Start over, and do not remove the phone first.`;
      if (!now.startsWith(toCard)) return `${who} is still on the old card.`;
      const moved = (/** @type {PbxState} */ d) => {
        const at = tnOf(d, dn);
        d.terminals.moved = d.terminals[at];
        delete d.terminals[at];
      };
      return sameDatabase(state, before, moved) ? null : 'The phone is on the right card, but a setting got lost or something else changed. Compare it with a printout from before, or start over.';
    },
  };
}

/** @param {PbxState} before @param {Pick} pick @returns {OrderParts} */
function takeover(before, pick) {
  const dn = pick(['4202', '4203', '4204', '4205']);
  const likeDn = pick(['4200', '4201', '4211', '4212']);
  const name = pick(PEOPLE);
  const tn = tnOf(before, dn);
  const old = before.terminals[tn];
  const like = before.terminals[tnOf(before, likeDn)];
  const colleague = `${spoken(nameOf(before, likeDn) ?? '')} (${likeDn})`;
  const oldName = spoken(nameOf(before, dn) ?? '');
  return {
    request: `${spoken(name)} takes over the desk, the phone and the number (${dn}) of ${oldName}.`,
    wishes: [
      `The display of others shows ${spoken(name)}.`,
      `The technicians’ label on the phone must no longer say ${old.des}.`,
      `May call the same outside numbers as ${colleague}.`,
      'Everything else on the phone stays.',
    ],
    facts: { dn, likeDn, name, type: old.type },
    lessons: ['new-hire-offboard-playbook', 'renaming-lines-cpnd'],
    hints: [
      'Do not remove the phone. Print it, and print the colleague with the right calling rights, in LD 20.',
      'The name on the display and the label live in different loads: LD 95 and LD 11. Calling rights are NCOS and the first CLS code.',
      `LD 95: CHG NAME, DN ${dn}, ${name}. LD 11: CHG ${old.type} ${typedTn(tn)}, ECHG YES, DES with a label of up to 6 characters, NCOS ${like.ncos}. Save with EDD in LD 43.`,
    ],
    problem(state) {
      const term = state.terminals[tn];
      if (primaryDn(term) !== dn) return `The phone with number ${dn} is no longer on its port. Start over: nothing has to move.`;
      if (nameParts(nameOf(state, dn)) !== nameParts(name)) return `When ${dn} calls, the display does not show ${spoken(name)}.`;
      if (term.des.toUpperCase() === old.des) return `The label on the phone still says ${old.des}.`;
      if (!sameRights(term, like)) return `${spoken(name)} may not call the same outside numbers as ${colleague}. Compare NCOS and the first CLS code.`;
      return sameDatabase(state, before, (d) => {
        d.terminals[tn].des = '';
        d.terminals[tn].ncos = 0;
        delete d.customers[0].cpnd.names[dn];
      }) ? null : ELSE_CHANGED;
    },
  };
}

/** @param {PbxState} before @param {Pick} pick @returns {OrderParts} */
function share(before, pick) {
  const dn = pick(['4201', '4211', '4300']);
  const otherDn = pick(['4202', '4203', '4204', '4205']);
  const rings = pick([true, false]);
  const tn = tnOf(before, otherDn);
  const boss = spoken(nameOf(before, dn) ?? '');
  const helper = spoken(nameOf(before, otherDn) ?? '');
  const { type } = before.terminals[tn];
  const feat = rings ? 'SCR' : 'SCN';
  const key = type === '2616' ? 2 : 1;
  return {
    request: `${helper} (${otherDn}) will help ${boss} (${dn}) with phone calls.`,
    wishes: [
      `${helper} sees calls for ${dn} on a free key and can answer them.`,
      rings ? `${helper}’s phone rings too.` : `${helper}’s phone must not ring for these calls. The key only flashes.`,
      `Calls that nobody answers are still handled by ${boss}’s phone, as before.`,
    ],
    facts: { dn, otherDn, rings, type },
    lessons: ['exec-assistant-shared-lines', 'keys-cls-marp'],
    hints: [
      `Print ${otherDn} in LD 20 to find the port and a free key. Print ${dn} too: only one kind of line key fits an existing number.`,
      'Add the number as a second line key in LD 11. The letters of the key function decide whether it rings. Read the MARP question carefully.',
      `LD 11: CHG ${type} ${typedTn(tn)}, ECHG YES, KEY ${key} ${feat} ${dn}. At MARP answer NO, so ${boss} stays in charge. Save with EDD in LD 43.`,
    ],
    problem(state) {
      const keys = Object.entries(state.terminals[tn]?.keys ?? {}).filter(([, k]) => k?.dn === dn);
      if (keys.length === 0) return `${helper} does not see calls for ${dn} yet.`;
      if (keys.length > 1) return `${dn} is on more than one key of ${helper}’s phone.`;
      const [at, added] = keys[0];
      if (added.feat !== feat) return rings ? `${helper}’s phone does not ring for these calls.` : `${helper}’s phone rings for these calls. It must only flash.`;
      if (added.marp) return `${helper}’s phone is now in charge of ${dn}, so missed calls no longer follow ${boss}’s settings.`;
      if (before.terminals[tn].keys[Number(at)]) return `Key ${at} was in use. ${helper} lost what was on it.`;
      return sameDatabase(state, before, (d) => { delete d.terminals[tn].keys[Number(at)]; }) ? null : ELSE_CHANGED;
    },
  };
}
