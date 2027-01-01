// @ts-check
import { createSession } from '../engine/session.js';
import { OVERLAYS, delegateLinked } from '../engine/overlays/index.js';
import { createSeedState } from '../store/seed.js';
import { createStore } from '../store/store.js';
import { PROMPT_DOCS } from './explain/overlays.js';
import { pickOne, shuffle } from './random.js';

/**
 * Questions about prompts: what one controls, which one controls something, and what comes next.
 * Meanings come from PROMPT_DOCS. The order comes from walking through the load in the engine, and
 * steps tagged `approx` are left out.
 *
 * @typedef {() => number} Random
 * @typedef {{ load: number, name: string, text: string }} PromptFact
 * @typedef {{ load: number, task: string, names: string[] }} PromptFlow
 */

/**
 * Prompts worth knowing, by load. All are backed by the reference, never `approx`. A plain key takes
 * the first sentence from PROMPT_DOCS; a pair has its own text, where that one is hard to read or
 * names the prompt.
 * @type {Array<[load: number, keys: Array<string | [key: string, text: string]>]>}
 */
const TAUGHT = [
  [10, [
    ['common.cden', 'How many ports the card in this slot has.'],
    ['ld10.ftr', 'Adds or removes the features of an analog phone, one at a time.'],
  ]],
  [11, [
    ['common.cust', 'Which customer (company) on the switch the phone belongs to.'],
    'common.des',
    ['common.fdn', 'The number that gets the call when nobody answers.'],
    ['common.hunt', 'The number that gets the call when the phone is busy.'],
    ['common.ncos', 'The level of outside calling the phone gets, from local only to everywhere.'],
    ['common.tgar', 'The group number that decides which routes the phone may not dial directly.'],
    ['common.zone', 'The bandwidth group an IP phone belongs to.'],
    ['ld11.echg', 'YES lets you change single settings. NO walks through every prompt.'],
    ['ld11.item', 'The name of one setting, followed by its new value.'],
    ['ld11.cls', 'A list of codes for what the phone may and may not do.'],
    ['ld11.key', 'What a button does: a line or a feature.'],
    ['ld11.totn', 'The free port a phone moves to.'],
    ['ld11.newtyp', 'The new model when you change the type of an IP phone.'],
  ]],
  [14, ['ld14.rtmb']],
  [16, [
    'ld16.rout', 'ld16.tktp', 'ld16.dtrk', ['ld16.isdn', 'Whether a D-channel carries the signaling for the calls.'],
    ['ld16.dch', 'The number of the signaling channel for this route.'],
    'ld16.icog', 'ld16.srch', 'ld16.trmb', 'ld16.acod', 'ld16.targ', 'ld16.cdr',
  ]],
  [17, [
    'ld17.flth', ['ld17.lock', 'How many minutes a port stays blocked after too many wrong passwords.'],
    ['ld17.lout', 'How many minutes without typing before the port logs itself out.'],
  ]],
  [86, [
    'ld86.rli', ['ld86.entr', 'The position of a route in the list. 0 is tried first.'],
    ['ld86.frl', 'The lowest calling level that may use this route in the list.'],
    ['ld86.dmi', 'Which table deletes or inserts digits before they are sent.'],
    'ld86.del', 'ld86.inst',
  ]],
  [90, ['ld90.tran', 'ld90.spn', 'ld90.npa', 'ld90.flen']],
  [95, [['ld95.name', 'The text shown to the person you call, written as First,Last.'], 'ld95.xpln']],
  [97, [['ld97.supl', 'A loop number that is a multiple of 4. V in front makes it virtual.']]],
];

/** @type {PromptFact[]} */
export const PROMPT_FACTS = TAUGHT.flatMap(([load, keys]) => keys.map((entry) => {
  const [key, text] = typeof entry === 'string' ? [entry, ''] : entry;
  const doc = PROMPT_DOCS[key];
  return {
    load,
    name: doc.title.match(/\(([A-Z_]+)\)/)?.[1] ?? '',
    text: text || (doc.description.match(/^.*?\.(?=\s+[A-Z]|$)/)?.[0] ?? doc.description),
  };
}));

/** Prompts that "what comes next" may ask about: those taught above and the everyday ones. */
const EVERYDAY = new Set([...PROMPT_FACTS.map((f) => f.name), 'TYPE', 'TN', 'DN', 'DATE', 'PAGE', 'CPND', 'FEAT']);

/** Typed up to the point where the order gets interesting; Enter answers the rest. */
const WALKS = /** @type {const} */ ([
  [20, 'You print one phone: PRT, then TNB', ['prt', 'tnb']],
  [20, 'You print a number: PRT, then DNB', ['prt', 'dnb', '0', '4201']],
  [10, 'You add an analog phone with NEW', ['new', '500', '4 0 3 9', '', 'BREAK', '0', '', '4199']],
  [11, 'You change a 3904 with CHG, and answer NO at ECHG', ['chg', '3904', '4 0 1 1', 'no']],
  [14, 'You add an outside line with NEW', ['new', 'cot', '4 0 4 5']],
  [16, 'You build an analog route with NEW, then RDB', ['new', 'rdb', '0', '3']],
  [21, 'You print a route: PRT, then RDB', ['prt', 'rdb']],
  [86, 'You build a route list with NEW, then RLB', ['new', '0', 'rlb', '5', '0']],
  [90, 'You add a special number with NEW, then NET', ['new', '0', 'net', 'ac1', 'spn', '1888']],
]);

/** @type {PromptFlow[] | null} */
let flows = null;

/** The prompt order of each walk, as the lab asks it. @returns {PromptFlow[]} */
export function promptFlows() {
  flows ??= WALKS.map(([load, task, typed]) => {
    const session = createSession({ store: createStore(createSeedState()), write: () => {}, overlays: OVERLAYS, delegateLinked });
    session.input(`logi admin1\r0000\rld ${load}\r`);
    /** @type {string[]} */
    const names = [];
    for (let i = 0; i < 40; i += 1) {
      session.input(`${typed[i] ?? ''}\r`);
      const s = session.getState();
      const name = s.prompt?.name.trim();
      if (!name || name === 'REQ' || s.lastError) break;
      // A gap keeps the neighbours of a prompt that is not confirmed from being asked about.
      names.push(s.fidelity === 'approx' ? '' : name);
    }
    return { load, task, names };
  });
  return flows;
}

/** @type {Record<string, (random: Random) => import('./practice.js').RawQuestion>} */
const BUILDERS = {
  meaning(random) {
    const fact = pickOne(PROMPT_FACTS, random);
    return {
      question: `You are at ${fact.name} in LD ${fact.load}. What do you enter or decide here?`,
      right: fact.text,
      wrong: near(fact, random).map((f) => f.text),
      explanation: `${fact.name}: ${fact.text}`,
      load: fact.load,
    };
  },

  name(random) {
    const fact = pickOne(PROMPT_FACTS, random);
    return {
      question: `Which prompt is this? "${fact.text}"`,
      right: `${fact.name} (LD ${fact.load})`,
      wrong: near(fact, random).map((f) => `${f.name} (LD ${f.load})`),
      explanation: `That is ${fact.name} in LD ${fact.load}.`,
      load: fact.load,
    };
  },

  next(random) {
    const flow = pickOne(promptFlows(), random);
    const at = pickOne(flow.names.map((_, i) => i).filter((i) => i > 0 && EVERYDAY.has(flow.names[i]) && EVERYDAY.has(flow.names[i - 1])), random);
    const before = flow.names[at - 1];
    const right = flow.names[at];
    const rest = new Set([...flow.names.filter((n) => EVERYDAY.has(n)), 'CUST', 'DES', 'DN', 'ROUT', 'KEY']);
    return {
      question: `LD ${flow.load}. ${flow.task}. You have just answered ${before}. Which prompt comes next?`,
      right,
      wrong: shuffle([...rest].filter((n) => n !== before && n !== right), random),
      explanation: `After ${before} comes ${right}. In this task the lab asks: ${flow.names.slice(Math.max(0, at - 3), at + 3).filter(Boolean).join(', ')}. A real switch can ask extra prompts, depending on its software packages.`,
      load: flow.load,
    };
  },
};

/** Other prompts to choose from, those of the same load first. @param {PromptFact} fact @param {Random} random */
function near(fact, random) {
  const others = shuffle(PROMPT_FACTS.filter((f) => f !== fact), random);
  return [...others.filter((f) => f.load === fact.load), ...others.filter((f) => f.load !== fact.load)];
}

export const PROMPT_KINDS = Object.keys(BUILDERS);

/** @param {string} kind @param {Random} random */
export const buildPromptQuestion = (kind, random) => BUILDERS[kind](random);
