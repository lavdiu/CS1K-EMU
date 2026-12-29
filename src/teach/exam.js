// @ts-check
import { LABS } from './labs/labs.js';
import { HELPDESK_TICKETS } from './labs/tickets.js';
import { LESSON_LINKS } from './guide/lessons.js';
import { findTask } from './exercise.js';

/**
 * Timed exam: a random set of labs and tickets, graded without hints, then a debrief.
 *
 * @typedef {import('./exercise.js').TaskRef} TaskRef
 * @typedef {Object} ExamResult
 * @property {TaskRef} task
 * @property {boolean} ok
 * @property {string} detail
 * @property {number} commands
 * @property {string[]} errors
 *
 * @typedef {Object} ExamState
 * @property {TaskRef[]} tasks
 * @property {number} startedAt
 * @property {number} endsAt
 * @property {number | null} finishedAt
 * @property {ExamResult[]} results
 */

export const EXAM_LAB_COUNT = 3;
export const EXAM_TICKET_COUNT = 2;
export const EXAM_MINUTES = 30;

/**
 * @template T
 * @param {T[]} list
 * @param {number} count
 * @param {() => number} random
 * @returns {T[]}
 */
function pick(list, count, random) {
  const pool = [...list];
  const out = [];
  while (out.length < count && pool.length > 0) {
    out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  }
  return out;
}

/**
 * Tasks that need the Inspect tab are left out, because the exam hides it.
 * @param {{ now: number, random?: () => number }} opts
 * @returns {ExamState}
 */
export function createExam({ now, random = Math.random }) {
  const labs = pick(LABS.filter((l) => !l.needsInspect), EXAM_LAB_COUNT, random);
  const tickets = pick(HELPDESK_TICKETS.filter((t) => !t.needsInspect), EXAM_TICKET_COUNT, random);
  return {
    tasks: [
      ...labs.map((l) => ({ kind: /** @type {const} */ ('lab'), id: l.id })),
      ...tickets.map((t) => ({ kind: /** @type {const} */ ('ticket'), id: t.id })),
    ],
    startedAt: now,
    endsAt: now + EXAM_MINUTES * 60_000,
    finishedAt: null,
    results: [],
  };
}

/**
 * The task being worked on, or null when the exam is over.
 * @param {ExamState} exam
 * @returns {TaskRef | null}
 */
export function currentExamTask(exam) {
  return exam.finishedAt === null ? exam.tasks[exam.results.length] ?? null : null;
}

/**
 * Store the result of the current task; the exam ends after the last one.
 * @param {ExamState} exam
 * @param {{ ok: boolean, detail: string }} grade
 * @param {import('./study-log.js').StudyState} study
 * @param {number} now
 * @returns {ExamState}
 */
export function submitExamTask(exam, grade, study, now) {
  const task = currentExamTask(exam);
  if (!task) return exam;
  const results = [...exam.results, {
    task, ok: grade.ok, detail: grade.detail, commands: study.commands.length, errors: study.errors,
  }];
  return { ...exam, results, finishedAt: results.length === exam.tasks.length ? now : null };
}

/**
 * End the exam early or on time-out; tasks not reached count as failed.
 * @param {ExamState} exam
 * @param {number} now
 * @returns {ExamState}
 */
export function endExam(exam, now) {
  if (exam.finishedAt !== null) return exam;
  const missed = exam.tasks.slice(exam.results.length).map((task) => ({
    task, ok: false, detail: 'Not reached.', commands: 0, errors: [],
  }));
  return { ...exam, results: [...exam.results, ...missed], finishedAt: now };
}

/**
 * @param {ExamState} exam
 * @returns {{ passed: number, total: number, minutes: number, errors: Array<{ code: string, count: number }>, lessonIds: string[] }}
 */
export function summarizeExam(exam) {
  /** @type {Record<string, number>} */
  const counts = {};
  /** @type {Set<string>} */
  const lessonIds = new Set();
  for (const r of exam.results) {
    for (const code of r.errors) counts[code] = (counts[code] ?? 0) + 1;
    if (r.ok) continue;
    const task = findTask(r.task);
    if (task && 'lessons' in task) task.lessons.forEach((id) => lessonIds.add(id));
    for (const [lessonId, links] of Object.entries(LESSON_LINKS)) {
      if (links.labs?.includes(r.task.id)) lessonIds.add(lessonId);
    }
  }
  return {
    passed: exam.results.filter((r) => r.ok).length,
    total: exam.tasks.length,
    minutes: Math.max(1, Math.round(((exam.finishedAt ?? exam.startedAt) - exam.startedAt) / 60_000)),
    errors: Object.entries(counts).map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count),
    lessonIds: [...lessonIds],
  };
}
