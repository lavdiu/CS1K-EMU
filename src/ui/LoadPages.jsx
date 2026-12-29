// @ts-check
import { useRef, useState } from 'preact/hooks';
import { OVERLAY_DOCS, resolvePromptDoc } from '../teach/explain/overlays.js';
import { LOAD_KINDS, LOAD_PAGES } from '../teach/guide/loads/index.js';
import { TUTORIAL_LESSONS } from '../teach/guide/tutorials.js';
import { SampleScreen } from './SampleScreen.jsx';

/**
 * Guide → Loads: one full page per overlay.
 * @param {{ selectedId: number, onSelect: (id: number) => void, onOpenLesson: (id: string) => void }} props
 */
export function LoadPages({ selectedId, onSelect, onOpenLesson }) {
  const [kind, setKind] = useState('all');
  const [query, setQuery] = useState('');
  const pageRef = useRef(/** @type {HTMLDivElement | null} */ (null));

  const q = query.trim().toLowerCase();
  const visible = LOAD_PAGES.filter((p) => {
    if (kind !== 'all' && p.kind !== kind) return false;
    if (!q) return true;
    const doc = OVERLAY_DOCS[p.id];
    return [
      `ld ${p.id}`,
      doc.title,
      ...p.purpose,
      ...p.when,
      ...p.commands.flat(),
      ...p.prompts.flatMap((g) => g.names.map((n) => (typeof n === 'string' ? n : n.join(' ')))),
      ...p.mistakes.flat(),
    ].some((t) => t.toLowerCase().includes(q));
  });
  const page = LOAD_PAGES.find((p) => p.id === selectedId) || LOAD_PAGES[0];
  const doc = OVERLAY_DOCS[page.id];

  /** @param {number} id */
  function open(id) {
    onSelect(id);
    pageRef.current?.scrollIntoView({ block: 'start' });
  }

  return (
    <>
      <div className="card">
        <div className="card-header">
          <span className="card-title">All loads</span>
          <span className="pill">{visible.length} / {LOAD_PAGES.length}</span>
        </div>
        <input
          type="search"
          className="input-search"
          placeholder="Find a load by number, job, prompt or error (e.g. 11, voicemail, RTMB, SCH0127)"
          value={query}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <div className="subtabs">
          {LOAD_KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              className={`subtab ${kind === k.id ? 'active' : ''}`}
              onClick={() => setKind(k.id)}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="lab-list">
          {visible.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`lab-item ${p.id === page.id ? 'selected' : ''}`}
              onClick={() => open(p.id)}
            >
              <span className="lab-item-title">
                <span className="lesson-level">LD {p.id}</span> {OVERLAY_DOCS[p.id].title}
              </span>
            </button>
          ))}
          {visible.length === 0 && <div className="muted-block">No load matches &ldquo;{query}&rdquo;.</div>}
        </div>
      </div>

      <div className="card" ref={pageRef}>
        <div className="card-header">
          <span className="card-title">LD {page.id}</span>
          <span className="pill">{LOAD_KINDS.find((k) => k.id === page.kind)?.label}</span>
        </div>
        <div className="lab-active-title">{doc.title}</div>

        <div className="lesson-sections">
          <Section title="What it does">
            {page.purpose.map((p) => <p key={p} className="explain-text guide-para">{p}</p>)}
          </Section>

          <Section title="When you use it">
            <ul className="guide-points">{page.when.map((w) => <li key={w}>{w}</li>)}</ul>
          </Section>

          <Section title={page.kind === 'maintenance' ? 'Commands' : 'Requests'}>
            <Rows rows={page.commands} />
          </Section>

          {page.prompts.map((group) => (
            <Section key={group.title} title={group.title}>
              <Rows
                rows={group.names.map((n) => (
                  typeof n === 'string'
                    ? [n, resolvePromptDoc(undefined, page.id, n)?.description || '']
                    : n
                ))}
              />
            </Section>
          ))}

          {page.samples.map((s) => (
            <Section key={s.title} title={`Example: ${s.title}`}>
              <SampleScreen sample={{ ...s, title: undefined }} />
            </Section>
          ))}

          <Section title="Common mistakes">
            <Rows rows={page.mistakes} />
          </Section>

          <Section title="Check your work">
            <div className="explain-text">{page.check}</div>
          </Section>

          <Section title="Undo">
            <div className="explain-text">{page.undo}</div>
          </Section>
        </div>

        {page.approx && (
          <div className="muted-block">
            <span className="pill approx">Approximated</span> {page.approx}
          </div>
        )}

        <div className="wt-actions" style={{ marginTop: 10, flexWrap: 'wrap' }}>
          {page.lessons.map((id) => (
            <button key={id} type="button" className="btn btn-xs active" onClick={() => onOpenLesson(id)}>
              Lesson: {TUTORIAL_LESSONS.find((l) => l.id === id)?.title}
            </button>
          ))}
          {page.related.map((id) => (
            <button key={id} type="button" className="btn btn-xs" onClick={() => open(id)}>
              LD {id}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/** @param {{ title: string, children: any }} props */
function Section({ title, children }) {
  return (
    <div className="lesson-section">
      <div className="lesson-heading">{title}</div>
      {children}
    </div>
  );
}

/** @param {{ rows: Array<[string, string]> }} props */
function Rows({ rows }) {
  return (
    <div className="guide-rows">
      {rows.map(([name, desc]) => (
        <div key={name} className="cmd-row">
          <span><span className="code-inline">{name}</span></span>
          <span className="cmd-desc">{desc}</span>
        </div>
      ))}
    </div>
  );
}
