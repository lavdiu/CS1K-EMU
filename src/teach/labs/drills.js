// @ts-check
import { canonicalDbFingerprint } from '../../store/persist.js';
import { primaryDn } from '../../store/rules.js';
import { createSeedState } from '../../store/seed.js';
import { LINE_CHECKS, deskProblem } from '../desk.js';

/**
 * Random line and card faults. The seed number decides everything (where the phones are, what
 * breaks, who reports it), so a drill survives a page reload and can be repeated.
 *
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {typeof DRILL_KINDS[number]} DrillKind
 * @typedef {import('./tickets.js').HelpdeskTicket & { drill: DrillKind, deskDn: string }} Drill
 */

export const DRILL_KINDS = /** @type {const} */ (['unit', 'card', 'cardUnit', 'shelf', 'loop', 'phone', 'cable', 'port']);
const LOOP = 4;

/** Small repeatable random source (mulberry32). @param {number} seed */
function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @template T @param {readonly T[]} list @param {() => number} random @returns {T[]} */
function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** @param {number} s @param {number} c @param {number} u */
const tnOf = (s, c, u) => `${String(LOOP).padStart(3, '0')} ${s} ${String(c).padStart(2, '0')} ${String(u).padStart(2, '0')}`;

/** A TN the way it is typed: `4 0 1 2`. @param {string} tn */
const typedTn = (tn) => tn.split(' ').map(Number).join(' ');

/** @param {string} id */
export const isDrillId = (id) => /^rnd-\d+$/.test(id);

/** @param {() => number} [random] @param {string | null} [lastId] avoid the same kind of fault twice in a row */
export function newDrillId(random = Math.random, lastId = null) {
  const last = lastId ? makeDrill(lastId)?.drill : null;
  for (;;) {
    const id = `rnd-${1 + Math.floor(random() * 99999)}`;
    if (makeDrill(id)?.drill !== last) return id;
  }
}

/** @type {Drill | null} */
let cached = null;

/**
 * Build the drill for an id such as `rnd-1234`.
 * @param {string} id
 * @returns {Drill | null}
 */
export function makeDrill(id) {
  if (!isDrillId(id)) return null;
  if (cached?.id !== id) cached = build(id);
  return cached;
}

/** @param {string} id @returns {Drill} */
function build(id) {
  const seed = Number(id.slice(4));
  const random = randomFrom(seed);
  /** @template T @param {readonly T[]} list */
  const pick = (list) => list[Math.floor(random() * list.length)];
  const kind = pick(DRILL_KINDS);

  // Healthy database: every wired phone on a random port, on two shelves.
  const healthy = createSeedState();
  const shelves = healthy.hardware.superloops[LOOP].shelves;
  const slots = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], random).slice(0, 2);
  shelves[1] = {
    cards: Object.fromEntries(slots.map((c) => [c, { code: 'NT8D02', kind: 'DLC', enabled: true, serial: `NNTM60G3AD${String(c).padStart(2, '0')}` }])),
  };
  /** @type {Array<[number, number]>} */
  const digitalCards = [[0, 1], [0, 2], [1, slots[0]], [1, slots[1]]];
  const wired = Object.entries(healthy.terminals).filter(([tn]) => tn.startsWith(tnOf(0, 0, 0).slice(0, 4)));
  for (const [tn] of wired) delete healthy.terminals[tn];
  const digital = shuffle(wired.filter(([, t]) => t.type !== '500'), random);
  const analog = wired.filter(([, t]) => t.type === '500');
  const units = shuffle(Array.from({ length: 16 }, (_, i) => i), random);
  /** @type {Array<{ tn: string, s: number, c: number, dn: string, who: string, digital: boolean }>} */
  const phones = [];
  /** @param {import('../../store/schema.js').TerminalEntry} term @param {number} s @param {number} c @param {number} u */
  const place = (term, s, c, u) => {
    const tn = tnOf(s, c, u);
    const dn = primaryDn(term);
    healthy.terminals[tn] = { ...term, status: 'IDLE' };
    const name = healthy.customers[0].cpnd?.names?.[dn]?.name.replace(',', ' ');
    phones.push({ tn, s, c, dn, who: `${name ?? term.des} (${dn})`, digital: term.type !== '500' });
  };
  digital.forEach(([, term], i) => place(term, ...digitalCards[i % 4], units[i]));
  analog.forEach(([, term], i) => place(term, 0, 3, units[15 - i]));

  // What breaks, and who notices.
  const lineKind = kind === 'phone' || kind === 'cable' || kind === 'port';
  const target = pick(phones.filter((p) => p.digital || !lineKind));
  const onCard = phones.filter((p) => p.s === target.s && p.c === target.c);
  const down = kind === 'loop' ? phones : kind === 'shelf' ? phones.filter((p) => p.s === target.s) : kind.startsWith('card') ? onCard : [target];
  // One phone per card proves that the fault is bigger than a card.
  const perCard = down.filter((p, i) => down.findIndex((q) => q.s === p.s && q.c === p.c) === i);
  const callers = shuffle(kind === 'loop' || kind === 'shelf' ? perCard : down, random);
  // A phone that is off on purpose: the learner must leave it alone.
  const parked = pick(phones.filter((p) => !callers.includes(p)));
  healthy.terminals[parked.tn].status = 'DSBL';

  /** @param {PbxState} d */
  const breakIt = (d) => {
    const loop = d.hardware.superloops[LOOP];
    if (kind === 'loop') loop.enabled = false;
    if (kind === 'shelf') for (const card of Object.values(loop.shelves[target.s].cards)) card.enabled = false;
    if (kind.startsWith('card')) loop.shelves[target.s].cards[target.c].enabled = false;
    if (kind === 'unit' || kind === 'cardUnit') d.terminals[target.tn].status = 'DSBL';
    if (lineKind) d.lineFault = { part: /** @type {'phone' | 'cable' | 'port'} */ (kind), tn: target.tn, dn: target.dn };
  };

  const list = callers.map((p) => p.who).join(', ');
  const symptom = callers.length === 1
    ? `${callers[0].who} says: "${pick(['My phone is dead.', 'My phone stopped working this morning.', 'Nothing happens when I pick up the phone.'])}"`
    : `${kind === 'loop' ? 'Phones are dead all over the building' : 'Several phones went dead at the same moment'}. Reported so far: ${list}. There may be more.`;

  const card = `4 ${target.s} ${target.c}`;
  const unit = typedTn(target.tn);
  /** @type {Record<DrillKind, string>} */
  const fixes = {
    unit: `One port is switched off. LD 32: ENLU ${unit}.`,
    card: `A card is switched off. LD 32: ENLC ${card}.`,
    cardUnit: `A card is switched off, and one port on it as well. LD 32: ENLC ${card}, then ENLU ${unit}.`,
    shelf: `Every card on shelf ${target.s} is switched off. LD 32: ENLS 4 ${target.s}.`,
    loop: 'The whole loop is switched off. LD 32: ENLL 4.',
    phone: 'The phone is broken. A working phone works on the same jack. Replace the phone.',
    cable: 'The cable is broken. A working phone is dead at the jack, but works at the port. Replace the cable.',
    port: `The port is broken: a working phone is dead there too. Find a free port with LUVU in LD 20 and move ${target.dn} with MOV in LD 11.`,
  };

  return {
    id,
    drill: kind,
    deskDn: callers[0].dn,
    desk: LINE_CHECKS,
    needsInspect: true,
    ticketNumber: `Fault ${seed}`,
    title: `Random fault ${seed}`,
    symptom: `${symptom} Note from your team lead: ${parked.who} is switched off on purpose. Leave it off.`,
    lessons: ['card-troubleshooting', 'card-disable-enable'],
    hints: [
      'Find the TN of every reported number: LD 20, PRT, DNB, customer 0. Do they share a card, a shelf or a loop?',
      'Check from big to small in LD 32: STAT 4, STAT 4 0, STAT 4 1, then the card, then the port. If everything looks fine, ask the phone with IDU. NPR503 means it does not answer: use the desk checks.',
      `${fixes[kind]} Save with LD 43, EDD, if you changed anything in the switch.`,
    ],
    setup(draft) {
      const broken = structuredClone(healthy);
      breakIt(broken);
      Object.assign(draft, broken);
    },
    check(state, persist, study) {
      const typed = (/** @type {RegExp} */ re) => (study?.commands ?? []).some((c) => re.test(c));
      const tooBig = { loop: /^$/, shelf: /^32:DISL/, card: /^32:DIS[LS]/, cardUnit: /^32:DIS[LS]/ }[/** @type {string} */ (kind)]
        ?? /^32:DIS[LSCI] /;
      if (typed(tooBig)) return { ok: false, detail: 'You switched off more than the broken part, and cut off working phones. Start over.' };
      const problem = deskProblem(study, lineKind ? /** @type {any} */ (kind) : null);
      if (problem && (study?.commands ?? []).some((c) => /^DESK:NEW/.test(c))) return { ok: false, detail: problem };
      if (state.terminals[parked.tn]?.status !== 'DSBL') {
        return { ok: false, detail: `${parked.who} had to stay off. Switch it off again with DISU ${typedTn(parked.tn)}.` };
      }

      if (kind === 'port') {
        const now = Object.keys(state.terminals).find((tn) => primaryDn(state.terminals[tn]) === target.dn);
        if (!now) return { ok: false, detail: `Number ${target.dn} is gone. Start over.` };
        if (now === target.tn) return { ok: false, detail: 'The phone is still dead.' };
        if (withoutPhone(state, now) !== withoutPhone(healthy, target.tn)) {
          return { ok: false, detail: 'Something else in the database changed too. Put it back, or start over.' };
        }
        if (state.terminals[now].type !== healthy.terminals[target.tn].type || state.terminals[now].status === 'DSBL') {
          return { ok: false, detail: 'The phone is on a new port, but it does not work there yet.' };
        }
        if (problem) return { ok: false, detail: problem };
      } else {
        if (state.lineFault) return { ok: false, detail: 'The phone is still dead.' };
        const loop = state.hardware.superloops[LOOP];
        const stillDown = down.some((p) => p !== parked && (
          !loop?.enabled || !loop.shelves[p.s]?.cards[p.c]?.enabled || state.terminals[p.tn]?.status === 'DSBL'));
        if (stillDown) return { ok: false, detail: 'At least one phone is still dead.' };
        if (content(state) !== content(healthy)) {
          return { ok: false, detail: 'The phones work, but something else is off or was changed. Check the rest of the loop, or start over.' };
        }
      }
      if (persist?.hasUnsavedChanges(state)) {
        return { ok: false, detail: 'Everything works. Now save it: LD 43, EDD.' };
      }
      return { ok: true, detail: `Solved. ${fixes[kind]}` };
    },
  };
}

/** The database for comparing, without the dump history that every EDD adds to. @param {PbxState} state */
function content(state) {
  return canonicalDbFingerprint({ ...state, meta: { ...state.meta, dbSeq: 0, dumps: [] } });
}

/** The database without one phone, for comparing. @param {PbxState} state @param {string} tn */
function withoutPhone(state, tn) {
  const { [tn]: _phone, ...terminals } = state.terminals;
  const sorted = Object.fromEntries(Object.entries(terminals).sort(([a], [b]) => (a < b ? -1 : 1)));
  return content({ ...state, terminals: sorted });
}
