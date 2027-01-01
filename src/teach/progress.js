// @ts-check
import { createStudyState } from './study-log.js';

/**
 * Learner progress kept across page reloads, separate from the simulated switch database.
 *
 * @typedef {import('./study-log.js').StudyState} StudyState
 * @typedef {import('./exercise.js').TaskRef} TaskRef
 *
 * @typedef {Object} Progress
 * @property {Record<string, string>} passed lab or ticket id -> ISO time it was first passed
 * @property {Record<string, number>} hintsOpened lab or ticket id -> hints opened in this attempt; set once it is started
 * @property {Record<string, number>} bestHints lab or ticket id -> fewest hints used on a pass
 * @property {Record<string, number>} quizAnswers question id -> chosen option index
 * @property {number} quizRound changes the option order after a score reset
 * @property {Record<string, number>} walkthroughSteps walkthrough id -> next step
 * @property {Record<string, boolean>} walkthroughsDone walkthroughs that reached the end once
 * @property {string} track chosen learning path
 * @property {Record<import('./practice.js').PracticeMode, import('./practice.js').PracticeScore>} practice
 * @property {StudyState} study
 * @property {(TaskRef & { study: StudyState }) | null} active exercise in progress
 * @property {import('./exam.js').ExamState | null} exam
 */

export const PROGRESS_KEY = 'cs1000.progress.v1';

/** @returns {Progress} */
export function createProgress() {
  return {
    passed: {},
    hintsOpened: {},
    bestHints: {},
    quizAnswers: {},
    quizRound: 0,
    walkthroughSteps: {},
    walkthroughsDone: {},
    track: 'beginner',
    practice: { reading: { asked: 0, right: 0 }, prompts: { asked: 0, right: 0 } },
    study: createStudyState(),
    active: null,
    exam: null,
  };
}

/** @returns {Storage | undefined} */
function defaultStorage() {
  return typeof window !== 'undefined' ? window.localStorage : undefined;
}

/**
 * @param {Pick<Storage, 'getItem'>} [storage]
 * @returns {Progress}
 */
export function loadProgress(storage = defaultStorage()) {
  const fresh = createProgress();
  try {
    const raw = JSON.parse(storage?.getItem(PROGRESS_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return fresh;
    const merged = { ...fresh, ...raw };
    merged.study = { ...fresh.study, ...raw.study };
    if (merged.active) merged.active.study = { ...createStudyState(), ...merged.active.study };
    return merged;
  } catch {
    return fresh;
  }
}

/**
 * @param {Progress} progress
 * @param {Pick<Storage, 'setItem'>} [storage]
 */
export function saveProgress(progress, storage = defaultStorage()) {
  try {
    storage?.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Storage full or blocked: progress simply lasts for this page only.
  }
}

/**
 * Note that hints were opened. Closing is not possible, so the count never goes down.
 * @param {Progress} progress
 * @param {string} id
 * @param {number} count
 * @returns {Progress}
 */
export function openHints(progress, id, count) {
  if (count <= (progress.hintsOpened[id] ?? 0)) return progress;
  return { ...progress, hintsOpened: { ...progress.hintsOpened, [id]: count } };
}

/**
 * Start counting hints for an attempt. Hints go back to hidden only for a task that was already
 * passed: starting over must not wipe the hints that were read on the way to a first pass.
 * @param {Progress} progress
 * @param {string} id
 * @returns {Progress}
 */
export function beginAttempt(progress, id) {
  const count = progress.passed[id] ? 0 : progress.hintsOpened[id] ?? 0;
  return { ...progress, hintsOpened: { ...progress.hintsOpened, [id]: count } };
}

/**
 * Whether solving the task now would change anything: a first pass, or fewer hints than before.
 * Passes from before hints were counted have no count, and get a score only after a new attempt.
 * @param {Progress} progress
 * @param {string} id
 * @returns {boolean}
 */
export function canImprove(progress, id) {
  if (!progress.passed[id]) return true;
  const used = progress.hintsOpened[id];
  return used !== undefined && used < (progress.bestHints[id] ?? Infinity);
}

/**
 * Record a pass. A pass is never taken away by later work, and the hint score only gets better.
 * @param {Progress} progress
 * @param {string} id
 * @param {Date} [now]
 * @returns {Progress} the same object when nothing changed
 */
export function recordPass(progress, id, now = new Date()) {
  if (!canImprove(progress, id)) return progress;
  const used = progress.hintsOpened[id];
  return {
    ...progress,
    passed: progress.passed[id] ? progress.passed : { ...progress.passed, [id]: now.toISOString() },
    bestHints: used === undefined ? progress.bestHints : { ...progress.bestHints, [id]: used },
  };
}

/**
 * @param {number} count
 * @returns {string}
 */
export function hintLabel(count) {
  return count === 0 ? 'no hints' : `${count} hint${count === 1 ? '' : 's'}`;
}
