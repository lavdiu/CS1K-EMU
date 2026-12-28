// @ts-check
import { useEffect, useState } from 'preact/hooks';
import { LABS } from '../teach/labs/labs.js';
import { HELPDESK_TICKETS } from '../teach/labs/tickets.js';

/**
 * Labs tab: guided Phase 1-5 & Option 11C tasks plus Break-Fix Helpdesk Tickets.
 * @param {{
 *   pbxState: import('../store/schema.js').PbxState,
 *   unsavedChanges?: boolean,
 *   studyState?: import('../teach/study-log.js').StudyState,
 *   requestedLabId?: string | null,
 *   onClearRequestedLab?: () => void,
 *   onStartTicket?: (ticket: import('../teach/labs/tickets.js').HelpdeskTicket) => void,
 * }} props
 */
export function Labs({
  pbxState,
  unsavedChanges = false,
  studyState,
  requestedLabId = null,
  onClearRequestedLab,
  onStartTicket,
}) {
  const [mode, setMode] = useState(/** @type {'labs' | 'tickets'} */ ('labs'));
  const [selectedId, setSelectedId] = useState(LABS[0].id);
  const [phaseFilter, setPhaseFilter] = useState(/** @type {'all' | 1 | 2 | 3 | 4 | 5 | '11c'} */ ('all'));

  useEffect(() => {
    if (!requestedLabId) return;
    const found = LABS.find((l) => l.id === requestedLabId);
    if (found) {
      setMode('labs');
      setPhaseFilter('all');
      setSelectedId(found.id);
    }
    onClearRequestedLab?.();
  }, [requestedLabId, onClearRequestedLab]);

  const [selectedTicketId, setSelectedTicketId] = useState(HELPDESK_TICKETS[0].id);
  const [startedTickets, setStartedTickets] = useState(/** @type {Record<string, boolean>} */ ({}));
  const [showTicketHints, setShowTicketHints] = useState(false);

  const persistProxy = {
    hasUnsavedChanges: () => Boolean(unsavedChanges),
  };

  const results = LABS.map((lab) => ({
    lab,
    result: lab.check(pbxState, persistProxy, studyState),
  }));

  const passedCount = results.filter((r) => r.result.ok).length;
  const filtered = results.filter((r) => phaseFilter === 'all' || r.lab.phase === phaseFilter);
  const active = results.find((r) => r.lab.id === selectedId) || filtered[0] || results[0];

  const ticketResults = HELPDESK_TICKETS.map((ticket) => ({
    ticket,
    started: Boolean(startedTickets[ticket.id]),
    result: ticket.check(pbxState, persistProxy),
  }));
  const activeTicketEntry = ticketResults.find((t) => t.ticket.id === selectedTicketId) || ticketResults[0];

  return (
    <>
      <div className="subtabs" style={{ marginTop: 0 }}>
        <button
          type="button"
          className={`subtab ${mode === 'labs' ? 'active' : ''}`}
          onClick={() => setMode('labs')}
        >
          Guided Labs ({passedCount}/{LABS.length})
        </button>
        <button
          type="button"
          className={`subtab ${mode === 'tickets' ? 'active' : ''}`}
          onClick={() => setMode('tickets')}
        >
          Break-Fix Tickets ({HELPDESK_TICKETS.length})
        </button>
      </div>

      {mode === 'labs' && (
        <>
          <div className="card">
            <div className="card-header">
              <span className="card-title">Guided Labs</span>
              <span className={`pill ${passedCount === LABS.length ? 'ok' : ''}`}>
                {passedCount} / {LABS.length} Passed
              </span>
            </div>

            <div className="subtabs">
              <button
                type="button"
                className={`subtab ${phaseFilter === 'all' ? 'active' : ''}`}
                onClick={() => setPhaseFilter('all')}
              >
                All ({LABS.length})
              </button>
              <button
                type="button"
                className={`subtab ${phaseFilter === 1 ? 'active' : ''}`}
                onClick={() => setPhaseFilter(1)}
              >
                Warm-Up
              </button>
              <button
                type="button"
                className={`subtab ${phaseFilter === 2 ? 'active' : ''}`}
                onClick={() => setPhaseFilter(2)}
              >
                MACs
              </button>
              <button
                type="button"
                className={`subtab ${phaseFilter === 3 ? 'active' : ''}`}
                onClick={() => setPhaseFilter(3)}
              >
                Faults
              </button>
              <button
                type="button"
                className={`subtab ${phaseFilter === 4 ? 'active' : ''}`}
                onClick={() => setPhaseFilter(4)}
              >
                Dial Plan
              </button>
              <button
                type="button"
                className={`subtab ${phaseFilter === 5 ? 'active' : ''}`}
                onClick={() => setPhaseFilter(5)}
              >
                Features
              </button>
              <button
                type="button"
                className={`subtab ${phaseFilter === '11c' ? 'active' : ''}`}
                onClick={() => setPhaseFilter('11c')}
              >
                11C
              </button>
            </div>

            <div className="lab-list">
              {filtered.map(({ lab, result }) => (
                <button
                  key={lab.id}
                  type="button"
                  className={`lab-item ${active.lab.id === lab.id ? 'selected' : ''}`}
                  onClick={() => setSelectedId(lab.id)}
                >
                  <span className="lab-item-title">{lab.title}</span>
                  <span className={`status-pill ${result.ok ? 'ok' : 'muted'}`}>
                    {result.ok ? 'PASS' : 'TODO'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {active && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">
                  {active.lab.phase === '11c' ? 'Option 11C Task' : `Phase ${active.lab.phase} Task`}
                </span>
                <span className={`pill ${active.result.ok ? 'ok' : 'warn'}`}>
                  {active.result.ok ? 'PASS' : 'INCOMPLETE'}
                </span>
              </div>

              <div className="lab-active-title">{active.lab.title}</div>
              <div className="explain-text">{active.lab.goal}</div>

              <div className={`lab-status-box ${active.result.ok ? 'ok' : 'pending'}`}>
                <strong>Check:</strong> {active.result.detail}
              </div>

              {(active.lab.phase === 2 || active.lab.phase === '11c') && unsavedChanges && !active.result.ok && (
                <div className="muted-text" style={{ marginTop: 6 }}>
                  Reminder: Run <span className="code-inline">LD 43</span> →{' '}
                  <span className="code-inline">EDD</span> to save changes.
                </div>
              )}

              <div className="lab-steps-title">Step-by-step hints</div>
              <ol className="lab-steps">
                {active.lab.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          )}
        </>
      )}

      {mode === 'tickets' && (
        <>
          <div className="card">
            <div className="card-header">
              <span className="card-title">Helpdesk Break-Fix Tickets</span>
            </div>
            <div className="muted-text" style={{ marginBottom: 8 }}>
              Click <strong>Start Ticket</strong> to inject a realistic fault into your working database, then diagnose and repair it using the terminal.
            </div>
            <div className="lab-list">
              {ticketResults.map(({ ticket, started, result }) => (
                <button
                  key={ticket.id}
                  type="button"
                  className={`lab-item ${activeTicketEntry.ticket.id === ticket.id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedTicketId(ticket.id);
                    setShowTicketHints(false);
                  }}
                >
                  <span className="lab-item-title">
                    {ticket.ticketNumber}: {ticket.title}
                  </span>
                  <span className={`status-pill ${started ? (result.ok ? 'ok' : 'danger') : 'muted'}`}>
                    {started ? (result.ok ? 'FIXED' : 'OPEN') : 'READY'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {activeTicketEntry && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">{activeTicketEntry.ticket.ticketNumber}</span>
                <span
                  className={`pill ${
                    activeTicketEntry.started
                      ? activeTicketEntry.result.ok
                        ? 'ok'
                        : 'warn'
                      : ''
                  }`}
                >
                  {activeTicketEntry.started
                    ? activeTicketEntry.result.ok
                      ? 'RESOLVED'
                      : 'OPEN FAULT'
                    : 'NOT STARTED'}
                </span>
              </div>

              <div className="lab-active-title">{activeTicketEntry.ticket.title}</div>
              <div className="explain-text">{activeTicketEntry.ticket.symptom}</div>

              <div className="wt-actions">
                <button
                  type="button"
                  className="btn active"
                  onClick={() => {
                    onStartTicket?.(activeTicketEntry.ticket);
                    setStartedTickets((prev) => ({ ...prev, [activeTicketEntry.ticket.id]: true }));
                  }}
                >
                  {activeTicketEntry.started ? 'Re-Inject Ticket Fault' : 'Start Ticket'}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowTicketHints((prev) => !prev)}
                >
                  {showTicketHints ? 'Hide Hints' : 'Show Hints'}
                </button>
              </div>

              {activeTicketEntry.started && (
                <div className={`lab-status-box ${activeTicketEntry.result.ok ? 'ok' : 'pending'}`}>
                  <strong>Status:</strong> {activeTicketEntry.result.detail}
                </div>
              )}

              {showTicketHints && (
                <>
                  <div className="lab-steps-title">Troubleshooting Hints</div>
                  <ol className="lab-steps">
                    {activeTicketEntry.ticket.hints.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
