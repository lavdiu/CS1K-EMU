// @ts-check
import { useState } from 'preact/hooks';
import { LABS } from '../teach/labs/labs.js';

/**
 * Labs tab: guided Phase 2 & Phase 3 tasks with live verification against store state.
 * @param {{
 *   pbxState: import('../store/schema.js').PbxState,
 *   unsavedChanges?: boolean,
 * }} props
 */
export function Labs({ pbxState, unsavedChanges = false }) {
  const [selectedId, setSelectedId] = useState(LABS[0].id);
  const [phaseFilter, setPhaseFilter] = useState(/** @type {'all' | 2 | 3 | 4 | 5} */ ('all'));

  const persistProxy = {
    hasUnsavedChanges: () => Boolean(unsavedChanges),
  };

  const results = LABS.map((lab) => ({
    lab,
    result: lab.check(pbxState, persistProxy),
  }));

  const passedCount = results.filter((r) => r.result.ok).length;
  const filtered = results.filter((r) => phaseFilter === 'all' || r.lab.phase === phaseFilter);
  const active = results.find((r) => r.lab.id === selectedId) || filtered[0] || results[0];

  return (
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
            className={`subtab ${phaseFilter === 2 ? 'active' : ''}`}
            onClick={() => setPhaseFilter(2)}
          >
            Phase 2: MACs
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
            <span className="card-title">Phase {active.lab.phase} Task</span>
            <span className={`pill ${active.result.ok ? 'ok' : 'warn'}`}>
              {active.result.ok ? 'PASS' : 'INCOMPLETE'}
            </span>
          </div>

          <div className="lab-active-title">{active.lab.title}</div>
          <div className="explain-text">{active.lab.goal}</div>

          <div className={`lab-status-box ${active.result.ok ? 'ok' : 'pending'}`}>
            <strong>Check:</strong> {active.result.detail}
          </div>

          {active.lab.phase === 2 && unsavedChanges && !active.result.ok && (
            <div className="muted-text" style={{ marginTop: 6 }}>
              Reminder: Phase 2 labs require <span className="code-inline">LD 43</span> →{' '}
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
  );
}
