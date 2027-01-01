// @ts-check
import { LABS } from './labs/labs.js';
import { makeDrill } from './labs/drills.js';
import { makeMixed } from './labs/mixed-tickets.js';
import { HELPDESK_TICKETS } from './labs/tickets.js';
import { makeOrder } from './labs/work-orders.js';

/**
 * Isolated exercises: every lab or ticket runs on its own fresh database, so finishing one can
 * never block another. The learner's own database is set aside and restored afterwards.
 * Free of DOM and UI code so it can be tested without a browser.
 *
 * @typedef {'lab' | 'ticket' | 'drill' | 'order' | 'mixed'} TaskKind
 * @typedef {{ kind: TaskKind, id: string }} TaskRef
 * @typedef {import('./labs/labs.js').LabDefinition | import('./labs/tickets.js').HelpdeskTicket} Task
 * @typedef {{ store: any, persistence: any, session: any }} ExerciseEnv
 */

/**
 * @param {TaskRef} ref
 * @returns {Task | null}
 */
export function findTask({ kind, id }) {
  if (kind === 'drill') return makeDrill(id);
  if (kind === 'order') return makeOrder(id);
  if (kind === 'mixed') return makeMixed(id);
  const list = /** @type {Task[]} */ (kind === 'lab' ? LABS : HELPDESK_TICKETS);
  return list.find((t) => t.id === id) ?? null;
}

/**
 * Set the current database aside (once) and load the task's own starting database.
 * @param {ExerciseEnv} env
 * @param {TaskRef} ref
 * @returns {boolean} false when the task does not exist
 */
export function startExercise({ store, persistence, session }, ref) {
  const task = findTask(ref);
  if (!task) return false;
  persistence.stash(store.getState());
  const { work } = persistence.resetToSeed(task.profile ?? 'CS1000E', task.setup);
  session.dropToIdle();
  store.replaceState(work);
  task.prepare?.({ store, session });
  return true;
}

/**
 * Leave the exercise and bring the learner's own database back.
 * @param {ExerciseEnv} env
 */
export function finishExercise({ store, persistence, session }) {
  const work = persistence.restoreStash();
  session.dropToIdle();
  if (work) store.replaceState(work);
}

/**
 * Grade a task from the database and from what was typed since it was started.
 * @param {TaskRef} ref
 * @param {any} state
 * @param {any} persistence
 * @param {import('./study-log.js').StudyState} study
 * @returns {{ ok: boolean, detail: string }}
 */
export function gradeTask(ref, state, persistence, study) {
  const task = findTask(ref);
  return task ? task.check(state, persistence, study) : { ok: false, detail: 'Unknown task.' };
}
