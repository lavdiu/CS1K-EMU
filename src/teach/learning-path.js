// @ts-check
import { TUTORIAL_LESSONS } from './guide/lessons.js';
import { QUIZ_QUESTIONS } from './guide/quizzes.js';
import { WALKTHROUGH_SCRIPTS } from './guide/walkthroughs.js';
import { isDrillId } from './labs/drills.js';
import { LABS } from './labs/labs.js';
import { isMixedId } from './labs/mixed-tickets.js';
import { HELPDESK_TICKETS } from './labs/tickets.js';
import { isOrderId } from './labs/work-orders.js';

/**
 * Learning path: ordered tracks through the existing lessons, labs, tickets and quizzes, and what
 * to do next. Free of DOM code.
 *
 * @typedef {import('./progress.js').Progress} Progress
 * @typedef {import('./guide/quizzes.js').QuizQuestion['category']} QuizCategory
 *
 * @typedef {{ kind: 'lesson' | 'walkthrough' | 'lab' | 'ticket', id: string }
 *   | { kind: 'quiz', id: QuizCategory }
 *   | { kind: 'drill' | 'order' | 'mixed', id: string, count: number }
 *   | { kind: 'practice', id: import('./practice.js').PracticeMode, count: number }} PathStep
 *
 * @typedef {{ id: string, label: string, intro: string, steps: PathStep[] }} PathTrack
 */

/** @param {string} id @returns {PathStep} */
const lesson = (id) => ({ kind: 'lesson', id });
/** @param {string} id @returns {PathStep} */
const walk = (id) => ({ kind: 'walkthrough', id });
/** @param {string} id @returns {PathStep} */
const lab = (id) => ({ kind: 'lab', id });
/** @param {string} id @returns {PathStep} */
const ticket = (id) => ({ kind: 'ticket', id });
/** @param {QuizCategory} id @returns {PathStep} */
const quiz = (id) => ({ kind: 'quiz', id });

/** @type {PathTrack[]} */
export const PATH_TRACKS = [
  {
    id: 'beginner',
    label: 'Beginner',
    intro: 'New to phone systems? Start here. You learn the words, log in, and look around without changing much.',
    steps: [
      lesson('pbx-101-non-tech'),
      lesson('tty-basics'),
      walk('wt-login-inspect'),
      lesson('reading-tnb-dnb'),
      walk('wt-non-tech-first-tour'),
      lab('p1-lookup-dn'),
      lesson('hardware-tn'),
      lab('p1-audit-ldis'),
      lesson('error-alarm-decoder'),
      lab('p7-wrong-load'),
      lesson('ram-vs-edd'),
      walk('wt-echg-cls'),
      lab('p1-check-licences'),
      lesson('day1-recon-checklist'),
      lab('p1-day1-recon'),
      { kind: 'practice', id: 'reading', count: 5 },
      quiz('lingo'),
    ],
  },
  {
    id: 'station',
    label: 'Station technician',
    intro: 'The daily work: add, change, move and remove phones, and repair dead ones. Do the Beginner path first.',
    steps: [
      lesson('pre-provision-audit'),
      lesson('adding-digital-ip-lines'),
      lab('p2-add-set'),
      { kind: 'practice', id: 'prompts', count: 10 },
      lesson('editing-moving-copying'),
      lab('p2-change-dn'),
      lab('p2-move-set'),
      lab('p7-empty-port'),
      lab('p7-port-in-use'),
      lab('p2-clone-set'),
      lesson('keys-cls-marp'),
      lab('p2-add-key'),
      lab('p7-wrong-type'),
      lab('p7-not-a-code'),
      lesson('renaming-lines-cpnd'),
      lab('p2-rename-cpnd'),
      lab('p7-name-exists'),
      lesson('forwarding-voicemail-hunt'),
      lab('p2-voicemail'),
      ticket('tkt-102'),
      lesson('adding-analog-lines'),
      lab('p2-analog-add'),
      lab('p2-remove-set'),
      lesson('exec-assistant-shared-lines'),
      lab('p2-exec-assistant'),
      lab('p7-key-clash'),
      ticket('tkt-110'),
      lesson('phone-upgrade-decommission'),
      lab('p2-upgrade-ip-set'),
      lesson('new-hire-offboard-playbook'),
      lab('p2-offboard-user'),
      ticket('tkt-109'),
      { kind: 'order', id: 'random', count: 2 },
      lesson('change-window'),
      lab('p2-change-window'),
      lab('p2-back-out'),
      quiz('cls-keys'),
      lesson('card-loading-adding'),
      lab('p2-equip-card'),
      lesson('card-disable-enable'),
      lab('p2-enable-set'),
      lab('p2-card-disable-enable'),
      lab('p6-safe-disable'),
      lab('p6-shelf-cycle'),
      lab('p6-loop-cycle'),
      lesson('phone-reset-desk-swap'),
      lab('p2-bounce-phone'),
      lab('p2-desk-swap'),
      ticket('tkt-101'),
      lesson('card-troubleshooting'),
      lab('p3-card-recover'),
      lab('p6-top-down'),
      lab('p6-bad-port'),
      lab('p6-bad-cable'),
      ticket('tkt-105'),
      ticket('tkt-106'),
      { kind: 'practice', id: 'reading', count: 15 },
      { kind: 'drill', id: 'random', count: 3 },
    ],
  },
  {
    id: 'trunks',
    label: 'Trunks & dial plan',
    intro: 'Outside lines, and how the switch chooses one. Do the Beginner path first.',
    steps: [
      lesson('trunks-and-routes'),
      walk('wt-route-ltm'),
      lesson('trunk-route-build'),
      lab('p4-create-route-trunk'),
      lesson('dial-plan-esn'),
      lab('p4-esn-rlb-route'),
      lab('p4-esn-spn'),
      lab('p4-nctl-frl'),
      ticket('tkt-108'),
      lesson('pri-dch-troubleshooting'),
      lab('p3-pri-restore'),
      lab('p7-blocked-loop'),
      ticket('tkt-103'),
      lesson('dch-message-trace'),
      lab('p5-q931-trace'),
      lesson('clock-sync'),
      lesson('code-restriction-did'),
      lab('p5-fcr-toll-block'),
      lab('p5-did-idc-mapping'),
      lesson('sip-trunks'),
      lab('p5-sip-trunk-trace'),
      ticket('tkt-11'),
      lesson('e1-multi-customer'),
      { kind: 'mixed', id: 'random', count: 4 },
      quiz('scenarios'),
    ],
  },
];

/** The lesson that explains each quiz question. @type {Record<string, string>} */
export const QUIZ_LESSONS = {
  'lng-1': 'pbx-101-non-tech',
  'lng-2': 'ram-vs-edd',
  'lng-3': 'keys-cls-marp',
  'lng-4': 'pri-dch-troubleshooting',
  'lng-5': 'reading-tnb-dnb',
  'lng-6': 'editing-moving-copying',
  'lng-7': 'dial-plan-esn',
  'lng-8': 'pre-provision-audit',
  'lng-9': 'phone-reset-desk-swap',
  'lng-10': 'exec-assistant-shared-lines',
  'lng-11': 'phone-reset-desk-swap',
  'lng-12': 'error-alarm-decoder',
  'ovl-1': 'reading-tnb-dnb',
  'ovl-2': 'ram-vs-edd',
  'ovl-3': 'renaming-lines-cpnd',
  'ovl-4': 'pri-dch-troubleshooting',
  'ovl-5': 'card-loading-adding',
  'ovl-6': 'dial-plan-esn',
  'ovl-7': 'day1-recon-checklist',
  'ovl-8': 'call-trace-health',
  'ovl-9': 'card-disable-enable',
  'ovl-10': 'renaming-lines-cpnd',
  'ovl-11': 'card-loading-adding',
  'ovl-12': 'editing-moving-copying',
  'ovl-19': 'code-restriction-did',
  'ovl-20': 'clock-sync',
  'ovl-21': 'dch-message-trace',
  'ovl-22': 'cpu-redundancy',
  'ovl-23': 'clock-dst',
  'ovl-24': 'call-records-cdr',
  'ovl-25': 'call-records-cdr',
  'ovl-26': 'consoles-night-tenants',
  'ovl-27': 'consoles-night-tenants',
  'ovl-28': 'system-config-gates',
  'err-1': 'pri-dch-troubleshooting',
  'err-2': 'card-disable-enable',
  'err-3': 'adding-digital-ip-lines',
  'err-4': 'tty-basics',
  'err-5': 'card-loading-adding',
  'err-6': 'editing-moving-copying',
  'err-7': 'card-troubleshooting',
  'err-8': 'adding-digital-ip-lines',
  'err-9': 'card-disable-enable',
  'err-10': 'renaming-lines-cpnd',
  'err-11': 'error-alarm-decoder',
  'err-12': 'pre-provision-audit',
  'cls-1': 'forwarding-voicemail-hunt',
  'cls-2': 'keys-cls-marp',
  'cls-3': 'keys-cls-marp',
  'cls-4': 'keys-cls-marp',
  'cls-5': 'keys-cls-marp',
  'cls-6': 'hardware-tn',
  'cls-7': 'adding-analog-lines',
  'cls-8': 'forwarding-voicemail-hunt',
  'cls-9': 'renaming-lines-cpnd',
  'cls-10': 'adding-analog-lines',
  'cls-11': 'phone-upgrade-decommission',
  'cls-12': 'keys-cls-marp',
  'cls-13': 'night-pickup-acod',
  'scn-1': 'day1-recon-checklist',
  'scn-2': 'dial-plan-esn',
  'scn-3': 'ram-vs-edd',
  'scn-4': 'pri-dch-troubleshooting',
  'scn-5': 'phone-upgrade-decommission',
  'scn-6': 'night-pickup-acod',
  'scn-7': 'tty-basics',
  'scn-8': 'io-background-tests',
  'scn-9': 'option-11c-compact',
  'scn-10': 'auditing-stations-reports',
  'scn-11': 'clock-dst',
  'scn-12': 'card-loading-adding',
  'scn-13': 'dch-message-trace',
  'scn-14': 'acd-queues',
  'scn-15': 'sip-trunks',
  'scn-16': 'clock-sync',
  'scn-17': 'acd-queues',
  'scn-18': 'code-restriction-did',
  'scn-19': 'sip-trunks',
  'scn-20': 'cpu-redundancy',
  'scn-21': 'dial-plan-esn',
};

/** @type {Record<QuizCategory, string>} */
const QUIZ_TITLES = {
  lingo: 'Plain-English words',
  overlays: 'Which load?',
  errors: 'Error messages',
  'cls-keys': 'Class of service and keys',
  scenarios: 'What would you do?',
};

/** @type {Record<PathStep['kind'], string>} */
export const STEP_KINDS = {
  lesson: 'Read', walkthrough: 'Follow along', lab: 'Lab', ticket: 'Ticket', quiz: 'Quiz', drill: 'Random faults', order: 'Work orders', mixed: 'Random tickets', practice: 'Practice',
};

/** @param {string} id */
export function findTrack(id) {
  return PATH_TRACKS.find((t) => t.id === id) ?? PATH_TRACKS[0];
}

/**
 * @param {PathStep} step
 * @returns {string} empty when the step points to something that does not exist
 */
export function stepTitle(step) {
  switch (step.kind) {
    case 'lesson': return TUTORIAL_LESSONS.find((l) => l.id === step.id)?.title ?? '';
    case 'walkthrough': return WALKTHROUGH_SCRIPTS.find((w) => w.id === step.id)?.title.replace(/^\d+\.\s*/, '') ?? '';
    case 'lab': return LABS.find((l) => l.id === step.id)?.title ?? '';
    case 'ticket': return HELPDESK_TICKETS.find((t) => t.id === step.id)?.title ?? '';
    case 'quiz': return `${QUIZ_TITLES[step.id]} (${QUIZ_QUESTIONS.filter((q) => q.category === step.id).length} questions)`;
    case 'practice':
      return `Answer ${step.count} ${step.id === 'reading' ? 'printout' : 'prompt'} questions right`;
    case 'order': return `Complete ${step.count} work orders`;
    case 'mixed': return `Solve ${step.count} random tickets`;
    default: return `Solve ${step.count} random faults`;
  }
}

/**
 * @param {PathStep} step
 * @param {Progress} progress
 * @param {Record<string, boolean>} readMap lessons marked as read
 * @returns {boolean}
 */
export function isStepDone(step, progress, readMap) {
  switch (step.kind) {
    case 'lesson': return Boolean(readMap[step.id]);
    case 'walkthrough': {
      const length = WALKTHROUGH_SCRIPTS.find((w) => w.id === step.id)?.steps.length ?? Infinity;
      return Boolean(progress.walkthroughsDone[step.id]) || (progress.walkthroughSteps[step.id] ?? 0) >= length;
    }
    case 'quiz':
      return QUIZ_QUESTIONS.every((q) => q.category !== step.id || progress.quizAnswers[q.id] !== undefined);
    case 'drill': return Object.keys(progress.passed).filter(isDrillId).length >= step.count;
    case 'order': return Object.keys(progress.passed).filter(isOrderId).length >= step.count;
    case 'mixed': return Object.keys(progress.passed).filter(isMixedId).length >= step.count;
    case 'practice': return progress.practice[step.id].right >= step.count;
    default: return Boolean(progress.passed[step.id]);
  }
}

/**
 * The first open step. Steps done out of order count, so the learner may skip ahead.
 * @param {PathTrack} track
 * @param {Progress} progress
 * @param {Record<string, boolean>} readMap
 * @returns {PathStep | null} null when the track is finished
 */
export function nextStep(track, progress, readMap) {
  return track.steps.find((s) => !isStepDone(s, progress, readMap)) ?? null;
}

/**
 * Lessons behind the quiz questions answered wrong, most missed first.
 * @param {Record<string, number>} answers
 * @param {number} [max]
 * @returns {Array<{ id: string, title: string, missed: number }>}
 */
export function lessonsToRepeat(answers, max = 3) {
  /** @type {Record<string, number>} */
  const missed = {};
  for (const q of QUIZ_QUESTIONS) {
    if (answers[q.id] === undefined || answers[q.id] === q.answerIndex) continue;
    const id = QUIZ_LESSONS[q.id];
    if (id) missed[id] = (missed[id] ?? 0) + 1;
  }
  return Object.entries(missed)
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([id, count]) => ({ id, title: stepTitle(lesson(id)), missed: count }));
}
