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
 * @property {Record<string, number>} quizAnswers question id -> chosen option index
 * @property {number} quizRound changes the option order after a score reset
 * @property {Record<string, number>} walkthroughSteps walkthrough id -> next step
 * @property {StudyState} study
 * @property {(TaskRef & { study: StudyState }) | null} active exercise in progress
 * @property {import('./exam.js').ExamState | null} exam
 */

export const PROGRESS_KEY = 'cs1000.progress.v1';

/** @returns {Progress} */
export function createProgress() {
  return {
    passed: {},
    quizAnswers: {},
    quizRound: 0,
    walkthroughSteps: {},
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
 * Record a pass. A pass is never taken away by later work.
 * @param {Progress} progress
 * @param {string} id
 * @param {Date} [now]
 * @returns {Progress}
 */
export function recordPass(progress, id, now = new Date()) {
  if (progress.passed[id]) return progress;
  return { ...progress, passed: { ...progress.passed, [id]: now.toISOString() } };
}
