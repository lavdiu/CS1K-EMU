// @ts-check
import { useEffect, useState } from 'preact/hooks';
import { gradeTask } from '../teach/exercise.js';
import { DESK_LABELS } from '../teach/desk.js';
import { makeDrill, newDrillId } from '../teach/labs/drills.js';
import { LABS } from '../teach/labs/labs.js';
import { HELPDESK_TICKETS } from '../teach/labs/tickets.js';

/** @typedef {import('../teach/exercise.js').TaskRef} TaskRef */

/** @type {Array<{ id: 'all' | 1 | 2 | 3 | 4 | 5 | 6 | '11c', label: string }>} */
const PHASES = [
  { id: 'all', label: `All (${LABS.length})` },
  { id: 1, label: 'Warm-Up' },
  { id: 2, label: 'MACs' },
  { id: 3, label: 'Faults' },
  { id: 4, label: 'Dial Plan' },
  { id: 5, label: 'Features' },
  { id: 6, label: 'Lines & Cards' },
  { id: '11c', label: '11C' },
];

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
 *   requestedLabId?: string | null,
 *   onClearRequestedLab?: () => void,
 *   onStartTask: (ref: TaskRef) => void,
 *   onFinishTask: () => void,
 *   onDeskAction: (action: import('../teach/desk.js').DeskActionId) => void,
 * }} props
 */
export function Labs({
  pbxState,
  unsavedChanges = false,
  progress,
  requestedLabId = null,
  onClearRequestedLab,
  onStartTask,
  onFinishTask,
  onDeskAction,
}) {
  const active = progress.active;
  const [hintsShown, setHintsShown] = useState(/** @type {Record<string, number>} */ ({}));
  const [mode, setMode] = useState(/** @type {'lab' | 'ticket' | 'drill'} */ (active?.kind ?? 'lab'));
  const [phaseFilter, setPhaseFilter] = useState(/** @type {'all' | 1 | 2 | 3 | 4 | 5 | 6 | '11c'} */ ('all'));
  const [selectedLabId, setSelectedLabId] = useState(active?.kind === 'lab' ? active.id : LABS[0].id);
  const [selectedTicketId, setSelectedTicketId] = useState(
    active?.kind === 'ticket' ? active.id : HELPDESK_TICKETS[0].id,
  );

  // A new number only when the last drill is over, so switching tabs keeps the one in view.
  const [drillId, setDrillId] = useState(() => (active?.kind === 'drill' ? active.id : newDrillId()));

  useEffect(() => {
    if (!requestedLabId) return;
    if (LABS.some((l) => l.id === requestedLabId)) {
      setMode('lab');
      setPhaseFilter('all');
      setSelectedLabId(requestedLabId);
    }
    onClearRequestedLab?.();
  }, [requestedLabId, onClearRequestedLab]);

  const isLab = mode === 'lab';
  const lab = LABS.find((l) => l.id === selectedLabId) || LABS[0];
  const ticket = HELPDESK_TICKETS.find((t) => t.id === selectedTicketId) || HELPDESK_TICKETS[0];
  const isDrill = mode === 'drill';
  const drill = /** @type {import('../teach/labs/drills.js').Drill} */ (makeDrill(drillId));
  const task = isLab ? lab : isDrill ? drill : ticket;
  const taskRef = { kind: mode, id: task.id };
  const running = active?.kind === mode && active.id === task.id;
  const grade = running
    ? gradeTask(taskRef, pbxState, { hasUnsavedChanges: () => unsavedChanges }, active.study)
    : null;
  const passed = Boolean(progress.passed[task.id]);

  const items = isLab
    ? LABS.filter((l) => phaseFilter === 'all' || l.phase === phaseFilter).map((l) => ({ id: l.id, label: l.title }))
    : HELPDESK_TICKETS.map((t) => ({ id: t.id, label: `${t.ticketNumber}: ${t.title}` }));
  const labsPassed = LABS.filter((l) => progress.passed[l.id]).length;
  const ticketsPassed = HELPDESK_TICKETS.filter((t) => progress.passed[t.id]).length;

  const drillsSolved = Object.keys(progress.passed).filter((id) => id.startsWith('rnd-')).length;
  const deskLog = running ? active.study.entries.filter((e) => e.context === 'DESK') : [];

  function nextDrill() {
    const id = newDrillId(Math.random, drillId);
    setDrillId(id);
    onStartTask({ kind: 'drill', id });
  }

  /** @param {string} id */
  function itemStatus(id) {
    if (active?.kind === mode && active.id === id) return { text: 'ACTIVE', cls: 'warn' };
    if (progress.passed[id]) return { text: 'PASS', cls: 'ok' };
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
        <button type="button" className={`subtab ${isDrill ? 'active' : ''}`} onClick={() => setMode('drill')}>
          Random Faults ({drillsSolved} solved)
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">{isLab ? 'Guided Labs' : isDrill ? 'Random Line & Card Faults' : 'Helpdesk Break-Fix Tickets'}</span>
        </div>
        <div className="muted-text" style={{ marginBottom: 8 }}>
          Starting one loads a fresh practice database and logs the terminal out. Your own database is set aside and
          comes back when you finish.
          {isDrill && ' Every fault is new: the phones are on other ports each time, and anything from one phone to a whole loop can be broken. You are also graded on side effects.'}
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
        {!isDrill && <div className="lab-list">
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
            {isLab ? (lab.phase === '11c' ? 'Option 11C Task' : lab.phase === 6 ? 'Lines & Cards Task' : `Phase ${lab.phase} Task`) : isDrill ? drill.ticketNumber : ticket.ticketNumber}
          </span>
          {passed && <span className="pill ok">Passed</span>}
        </div>

        {!isDrill && <div className="lab-active-title">{task.title}</div>}
        <div className="explain-text">{'goal' in task ? task.goal : task.symptom}</div>

        <div className="wt-actions">
          <button type="button" className={`btn ${running ? '' : 'active'}`} onClick={() => onStartTask(taskRef)}>
            {running ? 'Start over' : isLab ? 'Start lab' : isDrill ? 'Start this fault' : 'Start ticket'}
          </button>
          {isDrill && (running || passed) && (
            <button type="button" className={`btn ${grade?.ok ? 'active' : ''}`} onClick={nextDrill}>Next fault</button>
          )}
          {running && (
            <button type="button" className={`btn ${grade?.ok ? 'active' : ''}`} onClick={onFinishTask}>
              Finish and restore my database
            </button>
          )}
        </div>

        {grade && (
          <div className={`lab-status-box ${grade.ok ? 'ok' : 'pending'}`}>
            {grade.ok || isDrill || (isLab && hintsShown[task.id]) ? (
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
          title={isLab ? 'Steps' : 'Troubleshooting hints'}
          items={'steps' in task ? task.steps : task.hints}
          shown={hintsShown[task.id] ?? 0}
          onShow={(count) => setHintsShown({ ...hintsShown, [task.id]: count })}
        />
      </div>
    </>
  );
}
