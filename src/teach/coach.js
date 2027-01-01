// @ts-check
import { lookupError } from '../engine/errors.js';
import { resolvePromptDoc } from './explain/overlays.js';

/**
 * Live coaching for the side panel: notices that the learner is stuck on one message, or is about
 * to leave work unsaved, and says what to do in plain English. Free of DOM code, and never part
 * of the terminal stream.
 *
 * @typedef {import('./study-log.js').StudyState} StudyState
 *
 * @typedef {Object} CoachTip
 * @property {'repeat' | 'logout' | 'unsaved'} kind
 * @property {string} title
 * @property {string} text
 * @property {string} [action] what to type next
 * @property {boolean} [approx] rests on behaviour that is not confirmed
 *
 * @typedef {Object} Streak one message, repeated at one prompt
 * @property {string} code
 * @property {string} context
 * @property {string} line what was typed last
 * @property {number} count
 */

const LOGIN_PHASES = ['IDLE', 'USERID', 'PASSWORD', 'LOCKED'];

/** Lines that ask for help or go back. They neither solve the problem nor repeat it. */
const NEUTRAL_LINE = /^(<Enter>|\?|\*{1,2}|!|WHO|ERR\b.*)$/i;

/** Requests and commands that beginners type at `>`, and the load where phones are handled with them. */
const HOME_LOAD = {
  PRT: 20, LUVU: 20, LUC: 20, TNB: 20, DNB: 20,
  NEW: 11, CHG: 11, OUT: 11, MOV: 11, CPY: 11, ECHG: 11,
  ENLU: 32, DISU: 32, ENLC: 32, DISC: 32, DISI: 32, IDU: 32, IDC: 32,
  EDD: 43,
};

/** @param {string} context e.g. "LD 11 (TN)" */
function parseContext(context) {
  const m = context.match(/^LD (\d+)(?: \((.*)\))?$/);
  return { overlayId: m ? Number(m[1]) : null, promptName: m?.[2] ?? null };
}

/**
 * The message the learner is still stuck on. A real answer accepted at the same prompt, or work
 * in another load, ends it. So do leaving the load and a new login, because the log outlives a page
 * reload and an old mistake must not come back as a tip.
 * @param {StudyState} study
 * @returns {Streak | null}
 */
function currentStreak(study) {
  /** @type {Streak | null} */
  let streak = null;
  for (const e of study.entries) {
    // Some prompts answer "?" with a message. Asking for help is still not another mistake.
    if (e.context === 'DESK' || e.command === '?') continue;
    if (e.error) {
      const again = streak?.code === e.error && streak.context === e.context;
      streak = { code: e.error, context: e.context, line: e.command, count: again && streak ? streak.count + 1 : 1 };
    } else if (e.command === '****' || e.context === 'PASSWORD') {
      streak = null;
    } else if (streak && !NEUTRAL_LINE.test(e.command)) {
      const { overlayId } = parseContext(e.context);
      const other = overlayId !== null && overlayId !== parseContext(streak.context).overlayId;
      if (e.context === streak.context || other) streak = null;
    }
  }
  return streak;
}

/**
 * Whether the terminal is still where the message came up.
 * @param {string} context
 * @param {any} sessionState
 */
function isStillThere(context, sessionState) {
  const { overlayId } = parseContext(context);
  if (overlayId !== null) return sessionState?.overlay?.id === overlayId;
  if (context === '>') return sessionState?.phase === 'LOADER';
  return LOGIN_PHASES.includes(sessionState?.phase);
}

/**
 * The likely mistake behind a message, in plain English.
 * @param {Streak} streak
 * @param {string[]} choices valid answers, when the prompt has a fixed list
 * @param {boolean} compact Option 11C, where a TN has two parts
 * @returns {{ text: string, action?: string, wants?: boolean } | null} `wants`: also say what the prompt takes
 */
function likelyMistake({ code, context, line }, choices, compact) {
  const { overlayId, promptName } = parseContext(context);
  const word = line.toUpperCase().split(/\s+/)[0];
  const isTn = /\bTN\b/i.test(promptName ?? '');

  switch (code) {
    case 'OVL013': {
      if (overlayId !== null) {
        return { text: 'After "!" you can run only WHO or ERR with a code. Then you are back in the load.', action: '!, Enter, then ERR SCH0099' };
      }
      if (LOGIN_PHASES.includes(context)) {
        return { text: 'You are not logged in yet, so the switch accepts only the login command.', action: 'LOGI ADMIN1' };
      }
      const glued = line.match(/^LD(\d+)$/i);
      if (glued) return { text: 'Put a space between LD and the number.', action: `LD ${glued[1]}` };
      if (/^\d+$/.test(line)) return { text: 'A number alone is not a command. Put LD (load) in front of it.', action: `LD ${line}` };
      const home = HOME_LOAD[/** @type {keyof typeof HOME_LOAD} */ (word)];
      if (home) {
        return {
          text: `${word} is a real command, but not at the > prompt. You first open a load, which is like opening a program. For phones, ${word} is in LD ${home}.`,
          action: `LD ${home}`,
        };
      }
      return { text: 'The > prompt is the home screen. It knows only a few commands: LD with a number, WHO, ERR with a code, and LOGO.', action: 'LD 20' };
    }
    case 'OVL428':
      return {
        text: 'The name and the password do not belong together. You cannot see the password while you type it, so type it slowly. Too many wrong tries lock the port. The lab password is 0000.',
        action: 'LOGI ADMIN1, then 0000',
      };
    case 'OVL309':
      return overlayId === null
        ? { text: 'The command is right, but your account may not open this load. In this lab USER1 may only print. Log out and come back as an administrator.', action: 'LOGO, then LOGI ADMIN1' }
        : { text: 'You may look here, but your account may not make changes. Leave this load, log out, and come back as an administrator.', action: '****, then LOGO' };
    case 'OVL429':
      return { text: 'Another person has this load open. Trying again does not help until they leave it. Look who it is, and use another load while you wait.', action: 'WHO' };
    case 'SCH0099':
      if (word === 'PRT' && (overlayId === 10 || overlayId === 11)) {
        return { text: `LD ${overlayId} changes phones, but it cannot print them. Printing is done in LD 20.`, action: '****, then LD 20' };
      }
      return {
        text: `"${line}" is not one of the answers this prompt knows, or it is too short to tell two answers apart.${choices.length ? ` It accepts: ${choices.join(', ')}.` : ''}`,
        action: choices.length || overlayId === 117 ? '?' : undefined,
        wants: !choices.length && overlayId !== 117,
      };
    case 'SCH0100': {
      const n = line === '<Enter>' ? 0 : line.split(/\s+/).length;
      const typed = `You typed ${n} ${n === 1 ? 'value' : 'values'}, and this prompt needs a different number of them.`;
      if (!isTn) return { text: `${typed} Put one space between the values, and do not leave one out.`, wants: true };
      return compact
        ? { text: `${typed} A TN is the address of a port. On an Option 11C it has two parts with a space between them: card and unit.`, action: '1 2' }
        : { text: `${typed} A TN is the address of a port. On a CS 1000E it has four parts with spaces between them: loop, shelf, card, unit.`, action: '4 0 1 2' };
    }
    case 'SCH0101':
      if (/TYPE/i.test(promptName ?? '') && /^(M\d{4}|\d{4}E)$/.test(word)) {
        return { text: 'Type only the digits of the phone model, without a letter.', action: word.replace(/\D/g, '') };
      }
      return { text: `The switch does not understand "${line}" here. Check the spelling, and check that no number is missing or out of range. A word that is right at one prompt can be wrong at another.`, wants: true };
    case 'SCH0127':
      if (/TO ?TN/i.test(promptName ?? '')) {
        return { text: 'The new place is already in use. A phone can move only to an empty port. Find a free one with LUVU in LD 20.', action: '****, then LD 20' };
      }
      if (isTn && (overlayId === 10 || overlayId === 11)) {
        return { text: 'This address is already in use. NEW works only on an empty port. To edit what is there, use CHG. To build something new, find a free port first with LUVU in LD 20.', action: '**, then CHG or NEW' };
      }
      return { text: `There is already something at "${line}". Choose a place that is still empty, or change what is there instead of adding it.` };
    case 'SCH0128':
      return {
        text: `This address is empty, so there is nothing to change, print or remove. Check the numbers.${overlayId === 14 ? '' : ' If you know the extension, print its DNB in LD 20: it shows the right TN.'}`,
        action: overlayId === 14 || overlayId === 20 ? undefined : '****, then LD 20',
      };
    case 'SCH0274':
      return { text: 'Enter alone means "no change" or "use the default". This prompt has no default, so it needs an answer. To give up on this change, go back to REQ.', action: '**' };
    case 'SCH0600':
      return { text: `Something in "${line}" is not allowed here. Most often it is a letter, a dot or a dash where the switch wants only digits, or a text that is too long.`, wants: true };
    case 'SCH1966':
      return compact
        ? { text: 'An IP phone has no wire to a card, so it cannot sit on a real card slot. It needs a virtual port.' }
        : { text: 'An IP phone has no wire to a card, so it cannot sit on a real card slot. It needs a port on a virtual loop. In this lab that is loop 96.', action: '96 0 0 4' };
    case 'SCH1967':
      return { text: `This address is virtual, which means there is no real card behind it. Only IP phones can live there, and MOV does not work for them. Everything with a wire needs a port on a real card.${compact ? '' : ' In this lab loop 4 has the real cards.'}` };
    case 'SCH1968':
      return { text: 'Key 0 is the main line of an IP phone, so it must hold an extension number. Put features such as transfer or voicemail on another key.', action: 'KEY 0 SCR, then the extension' };
    default:
      return null;
  }
}

/**
 * @param {Streak} streak
 * @param {any} sessionState
 * @param {boolean} compact
 * @returns {CoachTip}
 */
function repeatTip(streak, sessionState, compact) {
  const { overlayId, promptName } = parseContext(streak.context);
  const info = lookupError(streak.code);
  const atPrompt = sessionState?.prompt && (sessionState.prompt.name ?? '').trim() === (promptName ?? '') ? sessionState.prompt : null;
  const mistake = likelyMistake(streak, atPrompt?.choices ?? [], compact);
  const doc = overlayId === null ? null : resolvePromptDoc(atPrompt?.explain, overlayId, promptName ?? undefined);

  const text = mistake?.text ?? [info?.explanation, info?.tip].filter(Boolean).join(' ');
  const showWants = !mistake || mistake.wants;
  const wants = doc && showWants ? ` This prompt wants: ${doc.validInputs.replace(/\.$/, '')}.` : '';
  const action = mistake?.action ?? (showWants ? doc?.example : undefined);
  return {
    kind: 'repeat',
    title: `${streak.code}, ${streak.count} times${promptName && /[A-Z]/i.test(promptName) ? ` at ${promptName}` : ''}`,
    text: `${text || 'The switch gives the same answer each time. Try something else.'}${wants}`,
    action: action || undefined,
    approx: info?.fidelity === 'approx' || sessionState?.fidelity === 'approx',
  };
}

/**
 * Whether the last thing done on the switch was logging out.
 * @param {StudyState} study
 */
function loggedOutLast(study) {
  const last = study.entries.filter((e) => e.context === '>' || e.context.startsWith('LD ')).at(-1);
  return last?.context === '>' && last.command.toUpperCase() === 'LOGO';
}

/**
 * The one tip worth showing now, or null.
 * @param {{ study: StudyState, sessionState: any, unsavedChanges: boolean, compact?: boolean }} input `compact`: Option 11C
 * @returns {CoachTip | null}
 */
export function coachTip({ study, sessionState, unsavedChanges, compact = false }) {
  const streak = currentStreak(study);
  if (streak && streak.count >= 2 && isStillThere(streak.context, sessionState)) {
    return repeatTip(streak, sessionState, compact);
  }
  // Some labs start with a live fault that is not in the saved copy. That is not the learner's work.
  if (!unsavedChanges || !study.entries.some((e) => e.note === 'DB updated')) return null;
  if (LOGIN_PHASES.includes(sessionState?.phase) && loggedOutLast(study)) {
    return {
      kind: 'logout',
      title: 'You logged out without saving',
      text: 'Your changes work now, but only in memory. They are lost when the switch restarts. Log in again and save them.',
      action: 'LD 43, then EDD',
    };
  }
  if (sessionState?.phase === 'LOADER') {
    return {
      kind: 'unsaved',
      title: 'Not saved yet',
      text: 'There are changes that exist only in memory. Save them before you log out with LOGO.',
      action: 'LD 43, then EDD',
    };
  }
  return null;
}
