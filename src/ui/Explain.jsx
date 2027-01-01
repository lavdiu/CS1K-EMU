// @ts-check
import { useState } from 'preact/hooks';
import {
  CLS_GLOSSARY,
  KEY_GLOSSARY,
  OVERLAY_DOCS,
  resolvePromptDoc,
} from '../teach/explain/overlays.js';
import { LEGAL_SECTIONS, LEGAL_SHORT } from '../teach/legal.js';
import { SITE_URL } from '../teach/guide/static-pages.js';
import { COMMAND_DECODER, PBX_LINGO } from '../teach/guide/lingo.js';

const SESSION_PHASE_HINTS = {
  IDLE: {
    title: 'Idle TTY Port',
    description: 'Press Enter to wake the terminal (prints TTY header and OVL111 status), then type LOGI ADMIN1 and password 0000.',
    validInputs: 'Enter | LOGI <name>',
    example: 'logi admin1',
  },
  USERID: {
    title: 'User ID Prompt',
    description: 'Enter your account name (ADMIN1, ADMIN2, or USER1, which may only print).',
    validInputs: 'ADMIN1, ADMIN2, USER1',
    example: 'ADMIN1',
  },
  PASSWORD: {
    title: 'Password Prompt (PASS?)',
    description: 'Blind password entry (characters stay hidden as you type). Default lab password is 0000. Three failures lock the port (OVL400).',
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
    title: 'Loader Prompt (>) — Home Screen',
    description: 'Type LD <num> to open a numbered tool (e.g. LD 20 to look up phones, LD 11 to edit phones), WHO for active ports, ERR <code> to decode an error, or LOGO to log out.',
    validInputs: 'LD <num>, WHO, ERR <code>, LOGO',
    example: 'ld 20',
  },
  OVERLAY: {
    title: 'Inside Overlay',
    description: 'Safety keys: **** exits back to >, ** restarts at REQ, * repeats the prompt, ? lists choices at colon prompts, and ! shells out for ERR <code>.',
    validInputs: 'Overlay input, ?, *, **, ****, !',
    example: '?',
  },
};

/**
 * Explain tab: active overlay with plain-English summary, prompt guide, fidelity badge,
 * last error, unsolicited events, searchable Lingo/CLS/KEY glossary, and Session Study Log.
 * @param {{
 *   sessionState: any,
 *   pbxState: any,
 *   studyState?: import('../teach/study-log.js').StudyState,
 *   coach?: import('../teach/coach.js').CoachTip | null,
 *   onClearEvents?: () => void,
 *   onClearStudyLog?: () => void,
 *   onExportStudyLog?: () => void,
 *   onOpenLoad?: (id: number) => void,
 * }} props
 */
export function Explain({
  sessionState,
  pbxState,
  studyState,
  coach = null,
  onClearEvents,
  onClearStudyLog,
  onExportStudyLog,
  onOpenLoad,
}) {
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [glossaryFilter, setGlossaryFilter] = useState('');
  const [glossaryTab, setGlossaryTab] = useState(/** @type {'all' | 'lingo' | 'cls' | 'key'} */ ('all'));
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

  const filteredLingo = PBX_LINGO.filter(
    (item) =>
      !q ||
      item.term.toLowerCase().includes(q) ||
      item.standsFor.toLowerCase().includes(q) ||
      item.plainEnglish.toLowerCase().includes(q) ||
      item.analogy.toLowerCase().includes(q),
  );

  const filteredCommands = COMMAND_DECODER.filter(
    (item) =>
      !q ||
      item.cmd.toLowerCase().includes(q) ||
      item.breaksDownAs.toLowerCase().includes(q) ||
      item.plainEnglish.toLowerCase().includes(q),
  );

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
      {coach && (
        <div className="card coach" role="status">
          <div className="card-header">
            <span className="card-title">Coach: {coach.title}</span>
            {coach.approx && <span className="pill approx">Approximated</span>}
          </div>
          <div className="explain-text">{coach.text}</div>
          {coach.action && (
            <div className="meta-row">
              <span className="meta-label">Try:</span>
              <span className="code-inline">{coach.action}</span>
            </div>
          )}
        </div>
      )}

      {overlay && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              LD {overlay.id} — {overlayDoc ? overlayDoc.title : overlay.name}
            </span>
            {isApprox && <span className="pill approx">Approximated</span>}
          </div>
          {overlayDoc?.plainEnglish && (
            <div className="plain-english-box">
              <strong>In plain English:</strong> {overlayDoc.plainEnglish}
            </div>
          )}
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
          {overlayDoc && onOpenLoad && (
            <button type="button" className="btn btn-xs" style={{ marginTop: 8 }} onClick={() => onOpenLoad(overlay.id)}>
              Full page for LD {overlay.id}
            </button>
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
          <span className="card-title">Lingo, CLS &amp; KEY Glossary</span>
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
          placeholder="Search any lingo, command, CLS, or KEY (e.g. TN, MARP, LUVU, MWA, NUL)..."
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
                All ({filteredLingo.length + filteredCommands.length + filteredCls.length + filteredKeys.length})
              </button>
              <button
                type="button"
                className={`subtab ${glossaryTab === 'lingo' ? 'active' : ''}`}
                onClick={() => setGlossaryTab('lingo')}
              >
                Lingo ({filteredLingo.length + filteredCommands.length})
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
              {(glossaryTab === 'all' || glossaryTab === 'lingo') &&
                filteredLingo.map((item) => (
                  <div key={`lng-${item.id}`} className="glossary-item">
                    <div className="glossary-head">
                      <span className="code-inline">{item.term}</span>
                      <span className="glossary-title">{item.standsFor}</span>
                    </div>
                    <div className="glossary-desc">{item.plainEnglish}</div>
                    <div className="glossary-syntax">Analogy: {item.analogy}</div>
                  </div>
                ))}

              {(glossaryTab === 'all' || glossaryTab === 'lingo') &&
                filteredCommands.map((item) => (
                  <div key={`cmd-${item.id}`} className="glossary-item">
                    <div className="glossary-head">
                      <span className="code-inline">{item.cmd}</span>
                      <span className="glossary-opp">{item.overlay}</span>
                    </div>
                    <div className="glossary-syntax">{item.breaksDownAs}</div>
                    <div className="glossary-desc">{item.plainEnglish}</div>
                  </div>
                ))}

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

              {filteredLingo.length === 0 &&
                filteredCommands.length === 0 &&
                filteredCls.length === 0 &&
                filteredKeys.length === 0 && (
                <div className="muted-text">No terms or mnemonics match &ldquo;{glossaryFilter}&rdquo;.</div>
              )}
            </div>
          </>
        )}
      </div>

      <div className="card">
        <h1 className="card-title about-title">About this CS 1000 emulator</h1>
        <div className="muted-text">
          A free CS1000 (CS1K) emulator that runs in your browser. Practice the LD commands of the
          Nortel/Avaya CS 1000, Meridian 1 and Option 11C phone systems without touching a real PBX.{' '}
          <a href={`${SITE_URL}guide/`} target="_blank" rel="noopener">Read the guide</a>
        </div>
        <details className="muted-text">
          <summary>{LEGAL_SHORT} Full legal notice</summary>
          {LEGAL_SECTIONS.map(([title, text]) => (
            <p key={title}><strong>{title}.</strong> {text}</p>
          ))}
        </details>
      </div>
    </>
  );
}
