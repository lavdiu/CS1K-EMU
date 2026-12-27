// @ts-check
import { useState } from 'preact/hooks';
import { ERRORS } from '../engine/errors.js';
import { OVERLAY_DOCS } from '../teach/explain/overlays.js';
import {
  CHEAT_SHEET_LOADER,
  CHEAT_SHEET_OVERLAY,
  TUTORIAL_LESSONS,
  WALKTHROUGH_SCRIPTS,
} from '../teach/guide/tutorials.js';

const READ_KEY = 'cs1000.lessonsRead.v1';

/** @returns {Record<string, boolean>} */
function loadReadState() {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage?.getItem(READ_KEY) : null;
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Guide tab: tutorials/reading materials, searchable overlay & error command reference,
 * and annotated walkthrough scripts.
 *
 * @param {{
 *   onSendToTerminal?: (text: string) => void,
 * }} props
 */
export function Guide({ onSendToTerminal }) {
  const [subtab, setSubtab] = useState(/** @type {'lessons' | 'reference' | 'walkthroughs'} */ ('lessons'));
  const [selectedLessonId, setSelectedLessonId] = useState(TUTORIAL_LESSONS[0].id);
  const [readMap, setReadMap] = useState(loadReadState);
  const [refFilter, setRefFilter] = useState('');
  const [refSection, setRefSection] = useState(/** @type {'all' | 'overlays' | 'errors'} */ ('all'));
  const [selectedWtId, setSelectedWtId] = useState(WALKTHROUGH_SCRIPTS[0].id);
  const [copiedId, setCopiedId] = useState('');

  const activeLesson = TUTORIAL_LESSONS.find((l) => l.id === selectedLessonId) || TUTORIAL_LESSONS[0];
  const activeWt = WALKTHROUGH_SCRIPTS.find((w) => w.id === selectedWtId) || WALKTHROUGH_SCRIPTS[0];
  const readCount = TUTORIAL_LESSONS.filter((l) => readMap[l.id]).length;

  function toggleLessonRead(id) {
    const next = { ...readMap, [id]: !readMap[id] };
    setReadMap(next);
    try {
      window.localStorage?.setItem(READ_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
  }

  function handleCopy(text, id) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(''), 1500);
  }

  const q = refFilter.trim().toLowerCase();
  const overlayEntries = Object.entries(OVERLAY_DOCS)
    .map(([id, doc]) => ({ id: Number(id), doc }))
    .sort((a, b) => a.id - b.id)
    .filter(({ id, doc }) => {
      if (!q) return true;
      return (
        `ld ${id}`.includes(q) ||
        String(id).includes(q) ||
        doc.title.toLowerCase().includes(q) ||
        doc.summary.toLowerCase().includes(q) ||
        doc.commonCommands.some((c) => c.cmd.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q))
      );
    });

  const errorEntries = Object.values(ERRORS).filter((e) => {
    if (!q) return true;
    return (
      e.code.toLowerCase().includes(q) ||
      e.shortText.toLowerCase().includes(q) ||
      e.explanation.toLowerCase().includes(q) ||
      e.tip.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <div className="subtabs" style={{ marginTop: 0 }}>
        <button
          type="button"
          className={`subtab ${subtab === 'lessons' ? 'active' : ''}`}
          onClick={() => setSubtab('lessons')}
        >
          Lessons ({readCount}/{TUTORIAL_LESSONS.length})
        </button>
        <button
          type="button"
          className={`subtab ${subtab === 'reference' ? 'active' : ''}`}
          onClick={() => setSubtab('reference')}
        >
          Reference
        </button>
        <button
          type="button"
          className={`subtab ${subtab === 'walkthroughs' ? 'active' : ''}`}
          onClick={() => setSubtab('walkthroughs')}
        >
          Walkthroughs
        </button>
      </div>

      {subtab === 'lessons' && (
        <>
          <div className="card">
            <div className="card-header">
              <span className="card-title">CS 1000 Reading Course</span>
              <span className={`pill ${readCount === TUTORIAL_LESSONS.length ? 'ok' : ''}`}>
                {readCount} / {TUTORIAL_LESSONS.length} Read
              </span>
            </div>
            <div className="lab-list">
              {TUTORIAL_LESSONS.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  className={`lab-item ${activeLesson.id === lesson.id ? 'selected' : ''}`}
                  onClick={() => setSelectedLessonId(lesson.id)}
                >
                  <span className="lab-item-title">
                    <span className="lesson-level">{lesson.level}</span> — {lesson.title}
                  </span>
                  <span className={`status-pill ${readMap[lesson.id] ? 'ok' : 'muted'}`}>
                    {readMap[lesson.id] ? 'READ' : 'NEW'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <span className="card-title">{activeLesson.level}</span>
              <button
                type="button"
                className={`btn btn-xs ${readMap[activeLesson.id] ? 'active' : ''}`}
                onClick={() => toggleLessonRead(activeLesson.id)}
              >
                {readMap[activeLesson.id] ? 'Marked Read ✓' : 'Mark as Read'}
              </button>
            </div>

            <div className="lab-active-title">{activeLesson.title}</div>
            <div className="muted-block" style={{ marginBottom: 10 }}>{activeLesson.summary}</div>

            <div className="lesson-sections">
              {activeLesson.sections.map((sec) => (
                <div key={sec.heading} className="lesson-section">
                  <div className="lesson-heading">{sec.heading}</div>
                  <div className="explain-text">{sec.body}</div>
                  {sec.code && <pre className="lesson-code">{sec.code}</pre>}
                </div>
              ))}
            </div>

            <div className="lab-status-box ok" style={{ marginTop: 10 }}>
              <strong>Try it in the terminal:</strong> {activeLesson.tryIt}
            </div>
          </div>
        </>
      )}

      {subtab === 'reference' && (
        <>
          <div className="card">
            <div className="card-header">
              <span className="card-title">Terminal Cheat Sheet</span>
            </div>
            <div className="control-label" style={{ marginTop: 0 }}>At the &gt; Loader</div>
            <div className="cmd-list" style={{ marginTop: 4, marginBottom: 8 }}>
              {CHEAT_SHEET_LOADER.map((item) => (
                <div key={item.cmd} className="cmd-row">
                  <span className="code-inline">{item.cmd}</span>
                  <span className="cmd-desc">{item.desc}</span>
                </div>
              ))}
            </div>
            <div className="control-label">Inside Any Overlay</div>
            <div className="cmd-list" style={{ marginTop: 4 }}>
              {CHEAT_SHEET_OVERLAY.map((item) => (
                <div key={item.key} className="cmd-row">
                  <span className="code-inline">{item.key}</span>
                  <span className="cmd-desc">{item.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <span className="card-title">Overlays &amp; Error Codes</span>
            </div>
            <input
              type="search"
              className="input-search"
              placeholder="Filter LD, command, or error (e.g. LD 11, EDD, SCH0127, PRI010)..."
              value={refFilter}
              onInput={(e) => setRefFilter(e.currentTarget.value)}
            />

            <div className="subtabs">
              <button
                type="button"
                className={`subtab ${refSection === 'all' ? 'active' : ''}`}
                onClick={() => setRefSection('all')}
              >
                All ({overlayEntries.length + errorEntries.length})
              </button>
              <button
                type="button"
                className={`subtab ${refSection === 'overlays' ? 'active' : ''}`}
                onClick={() => setRefSection('overlays')}
              >
                Overlays ({overlayEntries.length})
              </button>
              <button
                type="button"
                className={`subtab ${refSection === 'errors' ? 'active' : ''}`}
                onClick={() => setRefSection('errors')}
              >
                Errors ({errorEntries.length})
              </button>
            </div>

            <div className="ref-list">
              {(refSection === 'all' || refSection === 'overlays') &&
                overlayEntries.map(({ id, doc }) => (
                  <div key={`ovl-${id}`} className="ref-item">
                    <div className="glossary-head">
                      <span className="code-inline">LD {id}</span>
                      <span className="glossary-title">{doc.title}</span>
                    </div>
                    <div className="glossary-desc">{doc.summary}</div>
                    {doc.commonCommands.slice(0, 3).map((c) => (
                      <div key={c.cmd} className="ref-cmd">
                        <span className="code-inline">{c.cmd}</span> — {c.desc}
                      </div>
                    ))}
                  </div>
                ))}

              {(refSection === 'all' || refSection === 'errors') &&
                errorEntries.map((err) => (
                  <div key={`err-${err.code}`} className="ref-item">
                    <div className="glossary-head">
                      <span className="code-inline">{err.code}</span>
                      <span className="glossary-title">{err.shortText}</span>
                      {err.fidelity === 'approx' && <span className="pill approx">Approx</span>}
                    </div>
                    <div className="glossary-desc">{err.explanation}</div>
                    {err.tip && <div className="ref-cmd">Tip: {err.tip}</div>}
                  </div>
                ))}

              {overlayEntries.length === 0 && errorEntries.length === 0 && (
                <div className="muted-text">No overlays or error codes match &ldquo;{refFilter}&rdquo;.</div>
              )}
            </div>
          </div>
        </>
      )}

      {subtab === 'walkthroughs' && (
        <>
          <div className="card">
            <div className="card-header">
              <span className="card-title">Annotated Walkthroughs</span>
            </div>
            <div className="lab-list">
              {WALKTHROUGH_SCRIPTS.map((wt) => (
                <button
                  key={wt.id}
                  type="button"
                  className={`lab-item ${activeWt.id === wt.id ? 'selected' : ''}`}
                  onClick={() => setSelectedWtId(wt.id)}
                >
                  <span className="lab-item-title">{wt.title}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <span className="card-title">{activeWt.title}</span>
            </div>
            <div className="explain-text">{activeWt.goal}</div>

            <div className="wt-actions">
              {onSendToTerminal && (
                <button
                  type="button"
                  className="btn active"
                  onClick={() => onSendToTerminal(activeWt.pasteText)}
                >
                  Paste &amp; Run in Terminal
                </button>
              )}
              <button
                type="button"
                className="btn"
                onClick={() => handleCopy(activeWt.pasteText, activeWt.id)}
              >
                {copiedId === activeWt.id ? 'Copied ✓' : 'Copy Script'}
              </button>
            </div>

            <div className="wt-table">
              {activeWt.steps.map((s, idx) => (
                <div key={idx} className="wt-row">
                  <span className="code-inline wt-input">{s.input === '' ? '<Enter>' : s.input}</span>
                  <span className="wt-note">{s.note}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
