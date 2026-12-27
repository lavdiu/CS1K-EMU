// @ts-check
import { useState } from 'preact/hooks';
import { Explain } from './Explain.jsx';
import { Inspect } from './Inspect.jsx';
import { Labs } from './Labs.jsx';

/**
 * Side panel shell hosting Explain, Inspect, and Labs tabs.
 * @param {{
 *   sessionState: any,
 *   pbxState: import('../store/schema.js').PbxState,
 *   unsavedChanges?: boolean,
 *   hasUnsaved?: boolean,
 *   onTriggerFault?: (faultId: string) => void,
 *   onPlaceCall?: (origTn: string, termTn: string) => void,
 *   onHangupCall?: (callId: string) => void,
 *   onToggleIpReg?: (tn: string) => void,
 *   onClearEvents?: () => void,
 * }} props
 */
export function Panel({
  sessionState,
  pbxState,
  unsavedChanges,
  hasUnsaved,
  onTriggerFault,
  onPlaceCall,
  onHangupCall,
  onToggleIpReg,
  onClearEvents,
}) {
  const [tab, setTab] = useState(/** @type {'explain' | 'inspect' | 'labs'} */ ('explain'));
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
            onClearEvents={onClearEvents}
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
          />
        )}
      </div>
    </aside>
  );
}
