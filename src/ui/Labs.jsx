// @ts-check
import { useEffect, useState } from 'preact/hooks';
import { gradeTask } from '../teach/exercise.js';
import { DESK_LABELS } from '../teach/desk.js';
import { isDrillId, makeDrill, newDrillId } from '../teach/labs/drills.js';
import { hintLabel } from '../teach/progress.js';
import { LABS } from '../teach/labs/labs.js';
import { isMixedId, makeMixed, newMixedId } from '../teach/labs/mixed-tickets.js';
import { HELPDESK_TICKETS } from '../teach/labs/tickets.js';
import { isOrderId, makeOrder, newOrderId } from '../teach/labs/work-orders.js';

/** @typedef {import('../teach/exercise.js').TaskRef} TaskRef */

/** @typedef {'all' | import('../teach/labs/labs.js').LabDefinition['phase']} PhaseFilter */

/** @type {Array<{ id: PhaseFilter, label: string }>} */
const PHASES = [
  { id: 'all', label: `All (${LABS.length})` },
  { id: 1, label: 'Warm-Up' },
  { id: 2, label: 'MACs' },
  { id: 3, label: 'Faults' },
  { id: 4, label: 'Dial Plan' },
  { id: 5, label: 'Features' },
  { id: 6, label: 'Lines & Cards' },
  { id: 7, label: 'Error Clinic' },
  { id: '11c', label: '11C' },
];

/** @type {Partial<Record<PhaseFilter, string>>} */
const PHASE_TASKS = { 6: 'Lines & Cards Task', 7: 'Error Clinic Task', '11c': 'Option 11C Task' };

/** Exercises made from a number, so there is always another one. */
const GENERATED = {
  drill: {
    make: makeDrill,
    newId: newDrillId,
    isId: isDrillId,
    title: 'Random Line & Card Faults',
    about: ' Every fault is new: the phones are on other ports each time, and anything from one phone to a whole loop can be broken. You are also graded on side effects.',
    start: 'Start this fault',
    next: 'Next fault',
  },
  order: {
    make: makeOrder,
    newId: newOrderId,
    isId: isOrderId,
    title: 'Work Orders',
    about: ' A work order says what people want, not how to do it. You choose the load, the port and the number. Any correct result passes, as long as nothing else changes.',
    start: 'Start this order',
    next: 'Next order',
  },
  mixed: {
    make: makeMixed,
    newId: newMixedId,
    isId: isMixedId,
    title: 'Random Tickets: Features, Trunks & Dial Plan',
    about: ' Every ticket is new and says only what people notice. The cause can be in a phone, a trunk or the dial plan. You are also graded on side effects.',
    start: 'Start this ticket',
    next: 'Next ticket',
  },
};

/** @param {import('../teach/exercise.js').TaskKind} kind @returns {kind is keyof typeof GENERATED} */
const isGenerated = (kind) => kind in GENERATED;

/**
 * Hints shown one at a time, so the learner can try with as little help as possible.
 * @param {{ title: string, items: string[], shown: number, onShow: (count: number) => void }} props
 */
function HintList({ title, items, shown, onShow }) {
  return (
    <>
      {shown > 0 && (
        <>
          <div className="lab-steps-title">{title}</div>
          <ol className="lab-steps">
            {items.slice(0, shown).map((text) => <li key={text}>{text}</li>)}
          </ol>
        </>
      )}
      {shown < items.length && (
        <div className="wt-actions">
          <button type="button" className="btn btn-xs" onClick={() => onShow(shown + 1)}>
            Show hint {shown + 1} of {items.length}
          </button>
          <button type="button" className="btn btn-xs" onClick={() => onShow(items.length)}>Show all</button>
        </div>
      )}
    </>
  );
}

/**
 * Labs tab: guided labs and break-fix tickets. Each one runs on its own fresh database, and a
 * pass is remembered.
 * @param {{
 *   pbxState: import('../store/schema.js').PbxState,
 *   unsavedChanges?: boolean,
 *   progress: import('../teach/progress.js').Progress,
 *   requestedTask?: TaskRef | null,
 *   onClearRequestedTask?: () => void,
 *   onStartTask: (ref: TaskRef) => void,
 *   onOpenHints: (id: string, count: number) => void,
 *   onFinishTask: () => void,
 *   onDeskAction: (action: import('../teach/desk.js').DeskActionId) => void,
 * }} props
 */
export function Labs({
  pbxState,
  unsavedChanges = false,
  progress,
  requestedTask = null,
  onClearRequestedTask,
  onStartTask,
  onOpenHints,
  onFinishTask,
  onDeskAction,
}) {
  const active = progress.active;
  const [mode, setMode] = useState(/** @type {import('../teach/exercise.js').TaskKind} */ (active?.kind ?? 'lab'));
  const [phaseFilter, setPhaseFilter] = useState(/** @type {PhaseFilter} */ ('all'));
  const [selectedLabId, setSelectedLabId] = useState(active?.kind === 'lab' ? active.id : LABS[0].id);
  const [selectedTicketId, setSelectedTicketId] = useState(
    active?.kind === 'ticket' ? active.id : HELPDESK_TICKETS[0].id,
  );

  // Made once, so switching between the tabs keeps the exercise in view.
  const [generatedIds, setGeneratedIds] = useState(() => ({
    drill: active?.kind === 'drill' ? active.id : newDrillId(),
    order: active?.kind === 'order' ? active.id : newOrderId(),
    mixed: active?.kind === 'mixed' ? active.id : newMixedId(),
  }));

  useEffect(() => {
    if (!requestedTask) return;
    setMode(requestedTask.kind);
    if (requestedTask.kind === 'lab') {
      setPhaseFilter('all');
      setSelectedLabId(requestedTask.id);
    }
    if (requestedTask.kind === 'ticket') setSelectedTicketId(requestedTask.id);
    onClearRequestedTask?.();
  }, [requestedTask, onClearRequestedTask]);

  const isLab = mode === 'lab';
  const lab = LABS.find((l) => l.id === selectedLabId) || LABS[0];
  const ticket = HELPDESK_TICKETS.find((t) => t.id === selectedTicketId) || HELPDESK_TICKETS[0];
  const generated = isGenerated(mode) ? GENERATED[mode] : null;
  const made = isGenerated(mode)
    ? /** @type {import('../teach/labs/tickets.js').HelpdeskTicket & { wishes?: string[] }} */ (GENERATED[mode].make(generatedIds[mode]))
    : null;
  const task = isLab ? lab : made ?? ticket;
  const taskRef = { kind: mode, id: task.id };
  const running = active?.kind === mode && active.id === task.id;
  const grade = running
    ? gradeTask(taskRef, pbxState, { hasUnsavedChanges: () => unsavedChanges }, active.study)
    : null;
  const passed = Boolean(progress.passed[task.id]);
  const taskHints = 'steps' in task ? task.steps : task.hints;
  const hintsShown = progress.hintsOpened[task.id] ?? 0;
  const best = progress.bestHints[task.id];

  const items = isLab
    ? LABS.filter((l) => phaseFilter === 'all' || l.phase === phaseFilter).map((l) => ({ id: l.id, label: l.title }))
    : HELPDESK_TICKETS.map((t) => ({ id: t.id, label: `${t.ticketNumber}: ${t.title}` }));
  const labsPassed = LABS.filter((l) => progress.passed[l.id]).length;
  const ticketsPassed = HELPDESK_TICKETS.filter((t) => progress.passed[t.id]).length;

  const unaided = Object.entries(progress.bestHints).filter(([id, used]) => used === 0 && (
    generated ? generated.isId(id) : items.some((item) => item.id === id))).length;
  const drillsSolved = Object.keys(progress.passed).filter(isDrillId).length;
  const ordersDone = Object.keys(progress.passed).filter(isOrderId).length;
  const mixedSolved = Object.keys(progress.passed).filter(isMixedId).length;
  const deskLog = running ? active.study.entries.filter((e) => e.context === 'DESK') : [];

  function nextGenerated() {
    if (!isGenerated(mode)) return;
    const id = GENERATED[mode].newId(Math.random, generatedIds[mode]);
    setGeneratedIds({ ...generatedIds, [mode]: id });
    onStartTask({ kind: mode, id });
  }

  /** @param {string} id */
  function itemStatus(id) {
    if (active?.kind === mode && active.id === id) return { text: 'ACTIVE', cls: 'warn' };
    if (progress.passed[id]) {
      const used = progress.bestHints[id];
      return { text: used === undefined ? 'PASS' : `PASS · ${hintLabel(used)}`, cls: 'ok' };
    }
    return { text: 'TODO', cls: 'muted' };
  }

  return (
    <>
      <div className="subtabs" style={{ marginTop: 0 }}>
        <button type="button" className={`subtab ${isLab ? 'active' : ''}`} onClick={() => setMode('lab')}>
          Guided Labs ({labsPassed}/{LABS.length})
        </button>
        <button type="button" className={`subtab ${mode === 'ticket' ? 'active' : ''}`} onClick={() => setMode('ticket')}>
          Break-Fix Tickets ({ticketsPassed}/{HELPDESK_TICKETS.length})
        </button>
        <button type="button" className={`subtab ${mode === 'order' ? 'active' : ''}`} onClick={() => setMode('order')}>
          Work Orders ({ordersDone} done)
        </button>
        <button type="button" className={`subtab ${mode === 'drill' ? 'active' : ''}`} onClick={() => setMode('drill')}>
          Random Faults ({drillsSolved} solved)
        </button>
        <button type="button" className={`subtab ${mode === 'mixed' ? 'active' : ''}`} onClick={() => setMode('mixed')}>
          Random Tickets ({mixedSolved} solved)
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">{isLab ? 'Guided Labs' : generated?.title ?? 'Helpdesk Break-Fix Tickets'}</span>
          <span className="pill">{unaided} solved without hints</span>
        </div>
        <div className="muted-text" style={{ marginBottom: 8 }}>
          Starting one loads a fresh practice database and logs the terminal out. Your own database is set aside and
          comes back when you finish.
          {generated?.about}
        </div>
        {isLab && (
          <div className="subtabs">
            {PHASES.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`subtab ${phaseFilter === p.id ? 'active' : ''}`}
                onClick={() => setPhaseFilter(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
        {!generated && <div className="lab-list">
          {items.map(({ id, label }) => {
            const status = itemStatus(id);
            return (
              <button
                key={id}
                type="button"
                className={`lab-item ${task.id === id ? 'selected' : ''}`}
                onClick={() => (isLab ? setSelectedLabId(id) : setSelectedTicketId(id))}
              >
                <span className="lab-item-title">{label}</span>
                <span className={`status-pill ${status.cls}`}>{status.text}</span>
              </button>
            );
          })}
        </div>}
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">
            {isLab ? (PHASE_TASKS[lab.phase] ?? `Phase ${lab.phase} Task`) : (made ?? ticket).ticketNumber}
          </span>
          {passed && (
            <span className="pill ok">
              Passed{best !== undefined && ` · best: ${best === 0 ? 'no hints' : `${best} of ${taskHints.length} hints`}`}
            </span>
          )}
        </div>

        {!generated && <div className="lab-active-title">{task.title}</div>}
        <div className="explain-text">{'goal' in task ? task.goal : task.symptom}</div>
        {made?.wishes && <ul className="guide-points">{made.wishes.map((w) => <li key={w}>{w}</li>)}</ul>}

        <div className="wt-actions">
          <button type="button" className={`btn ${running ? '' : 'active'}`} onClick={() => onStartTask(taskRef)}>
            {running ? 'Start over' : isLab ? 'Start lab' : generated?.start ?? 'Start ticket'}
          </button>
          {generated && (running || passed) && (
            <button type="button" className={`btn ${grade?.ok ? 'active' : ''}`} onClick={nextGenerated}>{generated.next}</button>
          )}
          {running && (
            <button type="button" className={`btn ${grade?.ok ? 'active' : ''}`} onClick={onFinishTask}>
              Finish and restore my database
            </button>
          )}
        </div>

        {grade && (
          <div className={`lab-status-box ${grade.ok ? 'ok' : 'pending'}`}>
            {grade.ok || generated || (isLab && hintsShown > 0) ? (
              <><strong>Check:</strong> {grade.detail}</>
            ) : (
              <><strong>Not done yet.</strong> {isLab ? 'Show a hint to see what is missing.' : 'The fault is still there, or the fix is incomplete or not saved.'}</>
            )}
          </div>
        )}

        {running && task.desk && (
          <>
            <div className="lab-steps-title">Desk checks {task.deskDn && `(phone ${task.deskDn})`}</div>
            <div className="wt-actions desk-actions">
              {task.desk.map((id) => (
                <button key={id} type="button" className="btn btn-xs" onClick={() => onDeskAction(id)}>
                  {DESK_LABELS[id]}
                </button>
              ))}
            </div>
            {deskLog.length > 0 && (
              <ul className="lab-steps">
                {deskLog.map((e, i) => (
                  <li key={i}>
                    {DESK_LABELS[/** @type {import('../teach/desk.js').DeskActionId} */ (e.command)]}: <strong>{e.note}</strong>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        <HintList
          title={isLab ? 'Steps' : mode === 'order' ? 'Hints' : 'Troubleshooting hints'}
          items={taskHints}
          shown={hintsShown}
          onShow={(count) => onOpenHints(task.id, count)}
        />
      </div>
    </>
  );
}
