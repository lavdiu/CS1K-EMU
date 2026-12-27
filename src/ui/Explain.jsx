// @ts-check
import { useState } from 'preact/hooks';
import {
  CLS_GLOSSARY,
  KEY_GLOSSARY,
  OVERLAY_DOCS,
  resolvePromptDoc,
} from '../teach/explain/overlays.js';

const SESSION_PHASE_HINTS = {
  IDLE: {
    title: 'Idle TTY Port',
    description: 'Press Enter to print the TTY header and OVL111 status, then type LOGI ADMIN1 (default password 0000).',
    validInputs: 'Enter | LOGI <name>',
    example: 'logi admin1',
  },
  USERID: {
    title: 'User ID Prompt',
    description: 'Enter your account name (ADMIN1 or ADMIN2).',
    validInputs: 'ADMIN1, ADMIN2',
    example: 'ADMIN1',
  },
  PASSWORD: {
    title: 'Password Prompt (PASS?)',
    description: 'Blind password entry (characters are not echoed). Default password is 0000. Three failures trigger OVL400 lockout.',
    validInputs: 'Account password',
    example: '0000',
  },
  LOCKED: {
    title: 'Port Locked (OVL400)',
    description: 'Port temporarily locked after failed login attempts. Wait for the timer or click Clear Lock in the toolbar.',
    validInputs: 'Wait 60s or click Clear Lock',
    example: '',
  },
  LOADER: {
    title: 'Loader Prompt (>)',
    description: 'Type LD <num> to enter an overlay, WHO for active ports, ERR <code> to look up a code, or LOGO to log out.',
    validInputs: 'LD <num>, WHO, ERR <code>, LOGO',
    example: 'ld 20',
  },
  OVERLAY: {
    title: 'Inside Overlay',
    description: 'Use **** to abort to >, ** to restart at REQ, * to repeat the prompt, ? at colon prompts, and ! for a loader shell-out.',
    validInputs: 'Overlay input, ?, *, **, ****, !',
    example: '?',
  },
};

/**
 * Explain tab: active overlay, prompt guide, fidelity badge, last error,
 * recent unsolicited events, searchable CLS/KEY glossaries, and Session Study Log.
 * @param {{
 *   sessionState: any,
 *   pbxState: any,
 *   studyState?: import('../teach/study-log.js').StudyState,
 *   onClearEvents?: () => void,
 *   onClearStudyLog?: () => void,
 *   onExportStudyLog?: () => void,
 * }} props
 */
export function Explain({
  sessionState,
  pbxState,
  studyState,
  onClearEvents,
  onClearStudyLog,
  onExportStudyLog,
}) {
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [glossaryFilter, setGlossaryFilter] = useState('');
  const [glossaryTab, setGlossaryTab] = useState(/** @type {'all' | 'cls' | 'key'} */ ('all'));
  const [studyOpen, setStudyOpen] = useState(false);

  const overlay = sessionState?.overlay;
  const overlayDoc = overlay ? OVERLAY_DOCS[overlay.id] : null;
  const prompt = sessionState?.prompt;
  const promptDoc = resolvePromptDoc(prompt?.explain, overlay?.id, prompt?.name);
  const phaseFallback = SESSION_PHASE_HINTS[sessionState?.phase] || SESSION_PHASE_HINTS.IDLE;
  const err = sessionState?.lastError;
  const isApprox = sessionState?.fidelity === 'approx';
  const events = Array.isArray(pbxState?.events) ? pbxState.events : [];
  const studyEntries = studyState?.entries || [];

  const q = glossaryFilter.trim().toLowerCase();
  const isSearching = q.length > 0;
  const showGlossaryBody = glossaryOpen || isSearching;

  const filteredCls = CLS_GLOSSARY.filter(
    (item) =>
      !q ||
      item.code.toLowerCase().includes(q) ||
      item.opposite.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.desc.toLowerCase().includes(q),
  );

  const filteredKeys = KEY_GLOSSARY.filter(
    (item) =>
      !q ||
      item.code.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.desc.toLowerCase().includes(q) ||
      item.syntax.toLowerCase().includes(q),
  );

  return (
    <>
      {overlay && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              LD {overlay.id} — {overlayDoc ? overlayDoc.title : overlay.name}
            </span>
            {isApprox && <span className="pill approx">Approximated</span>}
          </div>
          <div className="explain-text">
            {overlayDoc ? overlayDoc.summary : `Active overlay ${overlay.name} (${overlay.mode} mode).`}
          </div>
          {overlayDoc && overlayDoc.commonCommands.length > 0 && (
            <div className="cmd-list">
              {overlayDoc.commonCommands.map((c) => (
                <div key={c.cmd} className="cmd-row">
                  <span className="code-inline">{c.cmd}</span>
                  <span className="cmd-desc">{c.desc}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <span className="card-title">
            {promptDoc ? promptDoc.title : phaseFallback.title}
          </span>
          {!overlay && isApprox && <span className="pill approx">Approximated</span>}
        </div>
        <div className="explain-text">
          {promptDoc ? promptDoc.description : phaseFallback.description}
        </div>
        <div className="meta-rows">
          <div className="meta-row">
            <span className="meta-label">Valid:</span>
            <span>
              {prompt?.choices && prompt.choices.length > 0
                ? prompt.choices.join(' ')
                : promptDoc?.validInputs || phaseFallback.validInputs}
            </span>
          </div>
          {(promptDoc?.example || phaseFallback.example) && (
            <div className="meta-row">
              <span className="meta-label">Example:</span>
              <span className="code-inline">{promptDoc?.example || phaseFallback.example}</span>
            </div>
          )}
        </div>
      </div>

      {err && (
        <div className="card error">
          <div className="card-header">
            <span className="card-title">Last Message: {err.code}</span>
            {err.fidelity === 'approx' && <span className="pill approx">Approximated</span>}
          </div>
          <div>{err.shortText}</div>
          {err.explanation && <div className="muted-block">{err.explanation}</div>}
          {err.tip && (
            <div className="tip-block">
              <strong>Tip:</strong> {err.tip}
            </div>
          )}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <span className="card-title">Unsolicited Events ({events.length})</span>
          {events.length > 0 && onClearEvents && (
            <button type="button" className="btn btn-xs" onClick={onClearEvents}>
              Clear
            </button>
          )}
        </div>
        {events.length === 0 ? (
          <div className="muted-text">
            No unsolicited messages yet. Use Inspect to inject alarms (DTA021, XMI001, TIM001).
          </div>
        ) : (
          <div className="event-list">
            {events.slice(0, 12).map((ev, idx) => (
              <div key={`${ev.timestamp}-${idx}`} className="event-row">
                <span className="event-time">{ev.timestamp}</span>
                <span className="code-inline event-msg">{ev.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">Session Study Log ({studyEntries.length})</span>
          <div className="toolbar-group" style={{ gap: 4 }}>
            {studyEntries.length > 0 && onExportStudyLog && (
              <button type="button" className="btn btn-xs" onClick={onExportStudyLog}>
                Export .txt
              </button>
            )}
            {studyEntries.length > 0 && onClearStudyLog && (
              <button type="button" className="btn btn-xs" onClick={onClearStudyLog}>
                Clear
              </button>
            )}
            <button
              type="button"
              className="btn btn-xs"
              onClick={() => setStudyOpen((prev) => !prev)}
            >
              {studyOpen ? 'Collapse' : 'Expand'}
            </button>
          </div>
        </div>
        {!studyOpen ? (
          <div className="muted-text">
            Records your terminal commands and database changes for study review or export.
          </div>
        ) : studyEntries.length === 0 ? (
          <div className="muted-text">No commands entered yet in this session.</div>
        ) : (
          <div className="event-list">
            {studyEntries.slice(-20).reverse().map((e, i) => (
              <div key={`${e.time}-${i}`} className="event-row">
                <span className="event-time">{e.time}</span>
                <span className="code-inline">{e.context}</span>
                <span className="code-inline event-msg">{e.command}</span>
                {e.note && <span className="study-note">{e.note}</span>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">CLS &amp; KEY Glossary</span>
          <button
            type="button"
            className="btn btn-xs"
            onClick={() => setGlossaryOpen((prev) => !prev)}
          >
            {showGlossaryBody ? 'Collapse' : 'Expand'}
          </button>
        </div>

        <input
          type="search"
          className="input-search"
          placeholder="Search CLS or KEY (e.g. MWA, DNDA, MWK, NUL)..."
          value={glossaryFilter}
          onInput={(e) => setGlossaryFilter(e.currentTarget.value)}
        />

        {showGlossaryBody && (
          <>
            <div className="subtabs">
              <button
                type="button"
                className={`subtab ${glossaryTab === 'all' ? 'active' : ''}`}
                onClick={() => setGlossaryTab('all')}
              >
                All ({filteredCls.length + filteredKeys.length})
              </button>
              <button
                type="button"
                className={`subtab ${glossaryTab === 'cls' ? 'active' : ''}`}
                onClick={() => setGlossaryTab('cls')}
              >
                CLS ({filteredCls.length})
              </button>
              <button
                type="button"
                className={`subtab ${glossaryTab === 'key' ? 'active' : ''}`}
                onClick={() => setGlossaryTab('key')}
              >
                KEY ({filteredKeys.length})
              </button>
            </div>

            <div className="glossary-list">
              {(glossaryTab === 'all' || glossaryTab === 'cls') &&
                filteredCls.map((item) => (
                  <div key={`cls-${item.code}`} className="glossary-item">
                    <div className="glossary-head">
                      <span className="code-inline">{item.code}</span>
                      <span className="glossary-opp">vs {item.opposite}</span>
                      <span className="glossary-title">{item.title}</span>
                    </div>
                    <div className="glossary-desc">{item.desc}</div>
                  </div>
                ))}

              {(glossaryTab === 'all' || glossaryTab === 'key') &&
                filteredKeys.map((item) => (
                  <div key={`key-${item.code}`} className="glossary-item">
                    <div className="glossary-head">
                      <span className="code-inline">{item.code}</span>
                      <span className="glossary-title">{item.title}</span>
                    </div>
                    <div className="glossary-syntax">{item.syntax}</div>
                    <div className="glossary-desc">{item.desc}</div>
                  </div>
                ))}

              {filteredCls.length === 0 && filteredKeys.length === 0 && (
                <div className="muted-text">No mnemonics match &ldquo;{glossaryFilter}&rdquo;.</div>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
