// @ts-check
import { useEffect, useState } from 'preact/hooks';
import { ERRORS } from '../engine/errors.js';
import { OVERLAY_DOCS } from '../teach/explain/overlays.js';
import {
  CHEAT_SHEET_LOADER,
  CHEAT_SHEET_OVERLAY,
  HARDWARE_MATRIX,
  LESSON_LINKS,
  LESSON_TRACKS,
  SET_KEY_MATRIX,
  TUTORIAL_LESSONS,
  WALKTHROUGH_SCRIPTS,
} from '../teach/guide/tutorials.js';
import { LABS } from '../teach/labs/labs.js';
import { QUIZ_QUESTIONS, optionOrder } from '../teach/guide/quizzes.js';
import { SITE_URL } from '../teach/guide/static-pages.js';
import { LearningPath } from './LearningPath.jsx';
import { Practice } from './Practice.jsx';
import { LoadPages } from './LoadPages.jsx';
import { SampleScreen } from './SampleScreen.jsx';
import { Symptoms } from './Symptoms.jsx';
import { COMMAND_DECODER, LINGO_CATEGORIES, PBX_LINGO } from '../teach/guide/lingo.js';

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
 * Guide tab: lessons, plain-English lingo & command decoder, interactive quiz drills,
 * searchable overlay/error/hardware reference, and annotated walkthrough scripts.
 *
 * @param {{
 *   progress: import('../teach/progress.js').Progress,
 *   onProgress: (patch: Partial<import('../teach/progress.js').Progress>) => void,
 *   requestedLessonId?: string | null,
 *   onClearRequestedLesson?: () => void,
 *   requestedLoadId?: number | null,
 *   onClearRequestedLoad?: () => void,
 *   onSendToTerminal?: (text: string) => void,
 *   onOpenTask?: (ref: import('../teach/exercise.js').TaskRef) => void,
 * }} props
 */
export function Guide({
  progress,
  onProgress,
  requestedLessonId = null,
  onClearRequestedLesson,
  requestedLoadId = null,
  onClearRequestedLoad,
  onSendToTerminal,
  onOpenTask,
}) {
  const [subtab, setSubtab] = useState(/** @type {'path' | 'lessons' | 'symptoms' | 'loads' | 'lingo' | 'quiz' | 'practice' | 'reference' | 'walkthroughs'} */ ('path'));
  const [selectedLessonId, setSelectedLessonId] = useState(TUTORIAL_LESSONS[0].id);
  const [selectedLoadId, setSelectedLoadId] = useState(20);
  const [lessonTrack, setLessonTrack] = useState('all');
  const [lessonQuery, setLessonQuery] = useState('');
  const [readMap, setReadMap] = useState(loadReadState);
  const [lingoQuery, setLingoQuery] = useState('');
  const [lingoCat, setLingoCat] = useState('all');
  const [refFilter, setRefFilter] = useState('');
  const [refSection, setRefSection] = useState(/** @type {'all' | 'overlays' | 'errors' | 'hardware'} */ ('all'));
  const [selectedWtId, setSelectedWtId] = useState(WALKTHROUGH_SCRIPTS[0].id);
  const wtStepIdx = progress.walkthroughSteps[selectedWtId] ?? 0;
  const [copiedId, setCopiedId] = useState('');

  // Quiz state
  const [quizCat, setQuizCat] = useState(/** @type {'all' | 'lingo' | 'overlays' | 'errors' | 'cls-keys' | 'scenarios' | 'missed'} */ ('all'));
  const [quizIdx, setQuizIdx] = useState(0);
  const answers = progress.quizAnswers;
  const [practiceMode, setPracticeMode] = useState(/** @type {import('../teach/practice.js').PracticeMode} */ ('reading'));

  /** @param {number} next */
  function setWtStepIdx(next) {
    onProgress({
      walkthroughSteps: { ...progress.walkthroughSteps, [selectedWtId]: next },
      ...(next >= activeWt.steps.length && {
        walkthroughsDone: { ...progress.walkthroughsDone, [selectedWtId]: true },
      }),
    });
  }

  useEffect(() => {
    if (!requestedLessonId) return;
    openLesson(requestedLessonId);
    onClearRequestedLesson?.();
  }, [requestedLessonId, onClearRequestedLesson]);

  useEffect(() => {
    if (requestedLoadId === null) return;
    openLoad(requestedLoadId);
    onClearRequestedLoad?.();
  }, [requestedLoadId, onClearRequestedLoad]);

  /** @param {number} id */
  function openLoad(id) {
    setSelectedLoadId(id);
    setSubtab('loads');
  }

  /** @param {string} id */
  function openLesson(id) {
    setLessonTrack('all');
    setLessonQuery('');
    setSelectedLessonId(id);
    setSubtab('lessons');
  }

  /** @param {import('../teach/learning-path.js').PathStep} step */
  function openStep(step) {
    if (step.kind === 'lesson') {
      openLesson(step.id);
    } else if (step.kind === 'walkthrough') {
      setSelectedWtId(step.id);
      setSubtab('walkthroughs');
    } else if (step.kind === 'quiz') {
      const open = QUIZ_QUESTIONS.filter((item) => item.category === step.id)
        .findIndex((item) => answers[item.id] === undefined);
      setQuizCat(step.id);
      setQuizIdx(Math.max(0, open));
      setSubtab('quiz');
    } else if (step.kind === 'practice') {
      setPracticeMode(step.id);
      setSubtab('practice');
    } else {
      onOpenTask?.({ kind: step.kind, id: step.id });
    }
  }

  const activeLesson = TUTORIAL_LESSONS.find((l) => l.id === selectedLessonId) || TUTORIAL_LESSONS[0];
  const lq = lessonQuery.trim().toLowerCase();
  const visibleLessons = TUTORIAL_LESSONS.filter((lesson) => {
    if (lessonTrack !== 'all' && lesson.category !== lessonTrack) return false;
    if (!lq) return true;
    return (
      lesson.title.toLowerCase().includes(lq) ||
      lesson.summary.toLowerCase().includes(lq) ||
      lesson.level.toLowerCase().includes(lq) ||
      lesson.sections.some(
        (s) => [s.heading, s.body, ...(s.points || [])].some((t) => t.toLowerCase().includes(lq)),
      )
    );
  });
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
        (doc.plainEnglish || '').toLowerCase().includes(q) ||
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

  // Quiz filtering & scoring
  const missedQuestions = QUIZ_QUESTIONS.filter(
    (item) => answers[item.id] !== undefined && answers[item.id] !== item.answerIndex,
  );
  const quizPool = quizCat === 'missed'
    ? missedQuestions
    : QUIZ_QUESTIONS.filter((item) => quizCat === 'all' || item.category === quizCat);
  const safeQuizIdx = quizPool.length > 0 ? Math.min(quizIdx, quizPool.length - 1) : 0;
  const currentQ = quizPool[safeQuizIdx] || null;
  const answeredCount = Object.keys(answers).length;
  const correctCount = QUIZ_QUESTIONS.filter((item) => answers[item.id] === item.answerIndex).length;

  const lingoQ = lingoQuery.trim().toLowerCase();
  const filteredLingo = PBX_LINGO.filter((item) => {
    if (lingoCat === 'commands') return false;
    if (lingoCat !== 'all' && item.category !== lingoCat) return false;
    if (!lingoQ) return true;
    return (
      item.term.toLowerCase().includes(lingoQ) ||
      item.standsFor.toLowerCase().includes(lingoQ) ||
      item.plainEnglish.toLowerCase().includes(lingoQ) ||
      item.analogy.toLowerCase().includes(lingoQ) ||
      item.whereUsed.toLowerCase().includes(lingoQ)
    );
  });
  const filteredCommands = COMMAND_DECODER.filter((item) => {
    if (lingoCat !== 'all' && lingoCat !== 'commands') return false;
    if (!lingoQ) return true;
    return (
      item.cmd.toLowerCase().includes(lingoQ) ||
      item.breaksDownAs.toLowerCase().includes(lingoQ) ||
      item.plainEnglish.toLowerCase().includes(lingoQ) ||
      item.whenToUse.toLowerCase().includes(lingoQ) ||
      item.overlay.toLowerCase().includes(lingoQ)
    );
  });

  return (
    <>
      <div className="subtabs" style={{ marginTop: 0 }}>
        <button
          type="button"
          className={`subtab ${subtab === 'path' ? 'active' : ''}`}
          onClick={() => setSubtab('path')}
        >
          Path
        </button>
        <button
          type="button"
          className={`subtab ${subtab === 'lessons' ? 'active' : ''}`}
          onClick={() => setSubtab('lessons')}
        >
          Lessons ({readCount}/{TUTORIAL_LESSONS.length})
        </button>
        <button
          type="button"
          className={`subtab ${subtab === 'symptoms' ? 'active' : ''}`}
          onClick={() => setSubtab('symptoms')}
        >
          Symptoms
        </button>
        <button
          type="button"
          className={`subtab ${subtab === 'loads' ? 'active' : ''}`}
          onClick={() => setSubtab('loads')}
        >
          Loads (LD)
        </button>
        <button
          type="button"
          className={`subtab ${subtab === 'lingo' ? 'active' : ''}`}
          onClick={() => setSubtab('lingo')}
        >
          Lingo 101
        </button>
        <button
          type="button"
          className={`subtab ${subtab === 'quiz' ? 'active' : ''}`}
          onClick={() => setSubtab('quiz')}
        >
          Quiz ({correctCount}/{QUIZ_QUESTIONS.length})
        </button>
        <button
          type="button"
          className={`subtab ${subtab === 'practice' ? 'active' : ''}`}
          onClick={() => setSubtab('practice')}
        >
          Practice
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

      {subtab === 'path' && (
        <LearningPath
          progress={progress}
          readMap={readMap}
          onSelectTrack={(track) => onProgress({ track })}
          onOpenStep={openStep}
        />
      )}

      {subtab === 'symptoms' && <Symptoms onOpenLesson={openLesson} onOpenTask={onOpenTask} />}

      {subtab === 'lessons' && (
        <>
          <div className="card">
            <div className="card-header">
              <span className="card-title">PBX CLI Reading Course</span>
              <span className={`pill ${readCount === TUTORIAL_LESSONS.length ? 'ok' : ''}`}>
                {readCount} / {TUTORIAL_LESSONS.length} Read
              </span>
            </div>
            <input
              type="search"
              className="input-search"
              placeholder="Filter lessons (e.g. 101, swap, frozen, card, CPND, LD 32, PRI...)"
              value={lessonQuery}
              onInput={(e) => setLessonQuery(e.currentTarget.value)}
            />
            <div className="subtabs">
              {LESSON_TRACKS.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  className={`subtab ${lessonTrack === track.id ? 'active' : ''}`}
                  onClick={() => setLessonTrack(track.id)}
                >
                  {track.label}
                </button>
              ))}
            </div>
            <div className="lab-list" style={{ marginTop: 8 }}>
              {visibleLessons.map((lesson) => (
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
                    {readMap[lesson.id] ? 'READ' : 'UNREAD'}
                  </span>
                </button>
              ))}
              {visibleLessons.length === 0 && (
                <div className="muted-block">No lessons match "{lessonQuery}".</div>
              )}
            </div>
            <div className="muted-block">
              <a href={`${SITE_URL}guide/`} target="_blank" rel="noopener">All lessons and LD commands as web pages</a>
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
                  <div className="lesson-heading">
                    {sec.heading} {sec.approx && <span className="pill approx">Approximated</span>}
                  </div>
                  <div className="explain-text">{sec.body}</div>
                  {sec.points && (
                    <ul className="guide-points">
                      {sec.points.map((p) => <li key={p}>{p}</li>)}
                    </ul>
                  )}
                  {sec.sample && <SampleScreen sample={sec.sample} />}
                  {sec.code && <pre className="lesson-code">{sec.code}</pre>}
                  {sec.approx && <div className="muted-text" style={{ marginTop: 4 }}>{sec.approx}</div>}
                </div>
              ))}
            </div>

            <div className="lab-status-box ok" style={{ marginTop: 10 }}>
              <strong>Try it in the terminal:</strong> {activeLesson.tryIt}
            </div>

            {(() => {
              const links = LESSON_LINKS[activeLesson.id];
              if (!links) return null;
              const matchedLabs = (links.labs || [])
                .map((id) => LABS.find((l) => l.id === id))
                .filter(Boolean);
              const matchedWt = links.walkthrough
                ? WALKTHROUGH_SCRIPTS.find((w) => w.id === links.walkthrough)
                : null;
              if (matchedLabs.length === 0 && !matchedWt) return null;
              return (
                <div className="wt-actions" style={{ marginTop: 10, flexWrap: 'wrap' }}>
                  {matchedWt && (
                    <button
                      type="button"
                      className="btn btn-xs active"
                      onClick={() => {
                        setSelectedWtId(matchedWt.id);
                        setSubtab('walkthroughs');
                      }}
                    >
                      Open Walkthrough
                    </button>
                  )}
                  {onOpenTask &&
                    matchedLabs.map((lab) =>
                      lab ? (
                        <button
                          key={lab.id}
                          type="button"
                          className="btn btn-xs"
                          onClick={() => onOpenTask({ kind: 'lab', id: lab.id })}
                        >
                          Lab: {lab.title.split('(')[0].trim()}
                        </button>
                      ) : null,
                    )}
                </div>
              );
            })()}
          </div>
        </>
      )}

      {subtab === 'loads' && (
        <LoadPages selectedId={selectedLoadId} onSelect={setSelectedLoadId} onOpenLesson={openLesson} />
      )}

      {subtab === 'lingo' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Plain-English Lingo &amp; Command Decoder</span>
            <span className="pill">
              {filteredLingo.length + filteredCommands.length} items
            </span>
          </div>
          <div className="muted-text" style={{ marginBottom: 8 }}>
            New to PBX / telecom? Search any acronym or cryptic command to see what it stands for, what it does in normal English, and an everyday analogy.
          </div>
          <input
            type="search"
            className="input-search"
            placeholder="Decode any term or command (e.g. TN, MARP, EDD, LUVU, PRI, DISU, ECHG...)"
            value={lingoQuery}
            onInput={(e) => setLingoQuery(e.currentTarget.value)}
          />
          <div className="subtabs">
            {LINGO_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`subtab ${lingoCat === cat.id ? 'active' : ''}`}
                onClick={() => setLingoCat(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="ref-list lingo-list">
            {filteredLingo.map((item) => (
              <div key={item.id} className="ref-item">
                <div className="glossary-head">
                  <span className="code-inline">{item.term}</span>
                  <span className="glossary-title">{item.standsFor}</span>
                </div>
                <div className="explain-text" style={{ marginTop: 4 }}>{item.plainEnglish}</div>
                <div className="analogy-box">
                  <strong>Everyday analogy:</strong> {item.analogy}
                </div>
                <div className="ref-cmd">Where you’ll see it: {item.whereUsed}</div>
              </div>
            ))}

            {filteredCommands.map((item) => (
              <div key={item.id} className="ref-item">
                <div className="glossary-head">
                  <span className="code-inline">{item.cmd}</span>
                  <span className="pill">{item.overlay}</span>
                </div>
                <div className="glossary-syntax">{item.breaksDownAs}</div>
                <div className="explain-text" style={{ marginTop: 3 }}>{item.plainEnglish}</div>
                <div className="ref-cmd">
                  <strong>When to use:</strong> {item.whenToUse}
                </div>
              </div>
            ))}

            {filteredLingo.length === 0 && filteredCommands.length === 0 && (
              <div className="muted-text">No terms or commands match &ldquo;{lingoQuery}&rdquo;.</div>
            )}
          </div>
        </div>
      )}

      {subtab === 'quiz' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Knowledge Drills</span>
            <span className={`pill ${answeredCount > 0 && correctCount === answeredCount ? 'ok' : ''}`}>
              Score: {correctCount} / {answeredCount} answered
            </span>
          </div>

          <div className="subtabs">
            {[
              { id: 'all', label: `All (${QUIZ_QUESTIONS.length})` },
              { id: 'lingo', label: 'Lingo 101' },
              { id: 'overlays', label: 'Overlays' },
              { id: 'errors', label: 'Errors' },
              { id: 'cls-keys', label: 'CLS & Keys' },
              { id: 'scenarios', label: 'Scenarios' },
              { id: 'missed', label: `Missed (${missedQuestions.length})` },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`subtab ${quizCat === cat.id ? 'active' : ''}`}
                onClick={() => {
                  setQuizCat(/** @type {any} */ (cat.id));
                  setQuizIdx(0);
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {!currentQ ? (
            <div className="muted-text">
              {quizCat === 'missed'
                ? 'No missed questions right now—great work!'
                : 'No questions in this category.'}
            </div>
          ) : (
            <div className="quiz-box">
              <div className="quiz-meta">
                <span>Question {safeQuizIdx + 1} of {quizPool.length}</span>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => {
                    onProgress({ quizAnswers: {}, quizRound: progress.quizRound + 1 });
                    setQuizIdx(0);
                  }}
                >
                  Reset Score
                </button>
              </div>
              <div className="quiz-question">{currentQ.question}</div>

              <div className="quiz-options">
                {optionOrder(currentQ, progress.quizRound).map((idx) => {
                  const chosen = answers[currentQ.id];
                  const isAnswered = chosen !== undefined;
                  let cls = 'quiz-opt';
                  if (isAnswered) {
                    if (idx === currentQ.answerIndex) cls += ' correct';
                    else if (idx === chosen) cls += ' wrong';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={cls}
                      onClick={() => onProgress({ quizAnswers: { ...answers, [currentQ.id]: idx } })}
                    >
                      {currentQ.options[idx]}
                    </button>
                  );
                })}
              </div>

              {answers[currentQ.id] !== undefined && (
                <div
                  className={`lab-status-box ${
                    answers[currentQ.id] === currentQ.answerIndex ? 'ok' : 'pending'
                  }`}
                >
                  <strong>
                    {answers[currentQ.id] === currentQ.answerIndex ? 'Correct! ' : 'Not quite. '}
                  </strong>
                  {currentQ.explanation}
                </div>
              )}

              <div className="quiz-nav">
                <button
                  type="button"
                  className="btn btn-xs"
                  disabled={safeQuizIdx <= 0}
                  onClick={() => setQuizIdx((i) => Math.max(0, i - 1))}
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  className="btn btn-xs"
                  disabled={safeQuizIdx >= quizPool.length - 1}
                  onClick={() => setQuizIdx((i) => Math.min(quizPool.length - 1, i + 1))}
                >
                  Next →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {subtab === 'practice' && (
        <Practice
          mode={practiceMode}
          onMode={setPracticeMode}
          scores={progress.practice}
          onScores={(practice) => onProgress({ practice })}
          onOpenLesson={openLesson}
          onOpenLoad={openLoad}
        />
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
              <span className="card-title">Overlays, Errors &amp; Hardware</span>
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
                All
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
              <button
                type="button"
                className={`subtab ${refSection === 'hardware' ? 'active' : ''}`}
                onClick={() => setRefSection('hardware')}
              >
                Hardware
              </button>
            </div>

            <div className="ref-list">
              {(refSection === 'all' || refSection === 'hardware') && !q && (
                <>
                  <div className="ref-item">
                    <div className="glossary-head">
                      <span className="glossary-title">Circuit Cards &amp; Trunk Loops</span>
                    </div>
                    {HARDWARE_MATRIX.map((hw) => (
                      <div key={hw.code} className="ref-cmd">
                        <span className="code-inline">{hw.code}</span> {hw.role} · {hw.units} ({hw.overlays})
                      </div>
                    ))}
                  </div>
                  <div className="ref-item">
                    <div className="glossary-head">
                      <span className="glossary-title">Set Models &amp; Key Ranges</span>
                    </div>
                    {SET_KEY_MATRIX.map((s) => (
                      <div key={s.model} className="ref-cmd">
                        <span className="code-inline">{s.model}</span> ({s.overlay}) · {s.keys} — {s.notes}
                      </div>
                    ))}
                  </div>
                </>
              )}

              {(refSection === 'all' || refSection === 'overlays') &&
                overlayEntries.map(({ id, doc }) => (
                  <div key={`ovl-${id}`} className="ref-item">
                    <div className="glossary-head">
                      <span className="code-inline">LD {id}</span>
                      <span className="glossary-title">{doc.title}</span>
                    </div>
                    {doc.plainEnglish && (
                      <div className="plain-english-box">
                        <strong>In plain English:</strong> {doc.plainEnglish}
                      </div>
                    )}
                    <div className="glossary-desc">{doc.summary}</div>
                    {doc.commonCommands.map((c) => (
                      <div key={c.cmd} className="ref-cmd">
                        <span className="code-inline">{c.cmd}</span> — {c.desc}
                      </div>
                    ))}
                    <button type="button" className="btn btn-xs" style={{ marginTop: 6 }} onClick={() => openLoad(id)}>
                      Full page for LD {id}
                    </button>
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
                  onClick={() => {
                    setSelectedWtId(wt.id);
                  }}
                >
                  <span className="lab-item-title">{wt.title}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <span className="card-title">{activeWt.title}</span>
              <span className="pill">
                Step {Math.min(wtStepIdx + 1, activeWt.steps.length)} / {activeWt.steps.length}
              </span>
            </div>
            <div className="explain-text">{activeWt.goal}</div>

            <div className="wt-actions" style={{ flexWrap: 'wrap' }}>
              {onSendToTerminal && (
                <>
                  <button
                    type="button"
                    className="btn active"
                    disabled={wtStepIdx >= activeWt.steps.length}
                    onClick={() => {
                      const step = activeWt.steps[wtStepIdx];
                      if (!step) return;
                      onSendToTerminal(`${step.input}\n`);
                      setWtStepIdx(Math.min(activeWt.steps.length, wtStepIdx + 1));
                    }}
                  >
                    {wtStepIdx >= activeWt.steps.length
                      ? 'Walkthrough Complete ✓'
                      : `Send Next Step (${wtStepIdx + 1}/${activeWt.steps.length}) →`}
                  </button>
                  {wtStepIdx > 0 && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setWtStepIdx(0)}
                    >
                      Reset Steps
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      onSendToTerminal(activeWt.pasteText);
                      setWtStepIdx(activeWt.steps.length);
                    }}
                  >
                    Paste &amp; Run All
                  </button>
                </>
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
              {activeWt.steps.map((s, idx) => {
                const isDone = idx < wtStepIdx;
                const isCurrent = idx === wtStepIdx;
                return (
                  <div
                    key={idx}
                    className={`wt-row${isCurrent ? ' active-step' : ''}${isDone ? ' done-step' : ''}`}
                  >
                    <span className="code-inline wt-input">{s.input === '' ? '<Enter>' : s.input}</span>
                    <span className="wt-note">{s.note}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </>
  );
}
