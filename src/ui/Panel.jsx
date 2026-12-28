// @ts-check
import { useState } from 'preact/hooks';
import { Explain } from './Explain.jsx';
import { Guide } from './Guide.jsx';
import { Inspect } from './Inspect.jsx';
import { Labs } from './Labs.jsx';

/**
 * Side panel shell hosting Explain, Guide, Inspect, and Labs tabs.
 * @param {{
 *   sessionState: any,
 *   pbxState: import('../store/schema.js').PbxState,
 *   unsavedChanges?: boolean,
 *   hasUnsaved?: boolean,
 *   studyState?: import('../teach/study-log.js').StudyState,
 *   onTriggerFault?: (faultId: string) => void,
 *   onPlaceCall?: (origTn: string, termTn: string) => void,
 *   onHangupCall?: (callId: string) => void,
 *   onToggleIpReg?: (tn: string) => void,
 *   onClearEvents?: () => void,
 *   onSendToTerminal?: (text: string) => void,
 *   onStartTicket?: (ticket: import('../teach/labs/tickets.js').HelpdeskTicket) => void,
 *   onClearStudyLog?: () => void,
 *   onExportStudyLog?: () => void,
 * }} props
 */
export function Panel({
  sessionState,
  pbxState,
  unsavedChanges,
  hasUnsaved,
  studyState,
  onTriggerFault,
  onPlaceCall,
  onHangupCall,
  onToggleIpReg,
  onClearEvents,
  onSendToTerminal,
  onStartTicket,
  onClearStudyLog,
  onExportStudyLog,
}) {
  const [tab, setTab] = useState(/** @type {'explain' | 'guide' | 'inspect' | 'labs'} */ ('explain'));
  const [requestedLabId, setRequestedLabId] = useState(/** @type {string | null} */ (null));
  const isDirty = Boolean(unsavedChanges ?? hasUnsaved);

  return (
    <aside className="side-panel">
      <div className="panel-tabs">
        <button
          type="button"
          className={`panel-tab ${tab === 'explain' ? 'active' : ''}`}
          onClick={() => setTab('explain')}
        >
          Explain
        </button>
        <button
          type="button"
          className={`panel-tab ${tab === 'guide' ? 'active' : ''}`}
          onClick={() => setTab('guide')}
        >
          Guide
        </button>
        <button
          type="button"
          className={`panel-tab ${tab === 'inspect' ? 'active' : ''}`}
          onClick={() => setTab('inspect')}
        >
          Inspect
        </button>
        <button
          type="button"
          className={`panel-tab ${tab === 'labs' ? 'active' : ''}`}
          onClick={() => setTab('labs')}
        >
          Labs
        </button>
      </div>

      <div className="panel-body">
        {tab === 'explain' && (
          <Explain
            sessionState={sessionState}
            pbxState={pbxState}
            studyState={studyState}
            onClearEvents={onClearEvents}
            onClearStudyLog={onClearStudyLog}
            onExportStudyLog={onExportStudyLog}
          />
        )}

        {tab === 'guide' && (
          <Guide
            onSendToTerminal={onSendToTerminal}
            onOpenLab={(labId) => {
              setRequestedLabId(labId);
              setTab('labs');
            }}
          />
        )}

        {tab === 'inspect' && (
          <Inspect
            pbxState={pbxState}
            unsavedChanges={isDirty}
            onTriggerFault={onTriggerFault}
            onPlaceCall={onPlaceCall}
            onHangupCall={onHangupCall}
            onToggleIpReg={onToggleIpReg}
          />
        )}

        {tab === 'labs' && (
          <Labs
            pbxState={pbxState}
            unsavedChanges={isDirty}
            studyState={studyState}
            requestedLabId={requestedLabId}
            onClearRequestedLab={() => setRequestedLabId(null)}
            onStartTicket={onStartTicket}
          />
        )}
      </div>
    </aside>
  );
}
