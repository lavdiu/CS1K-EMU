// @ts-check
import { useEffect, useState } from 'preact/hooks';
import { findTask } from '../teach/exercise.js';
import { TUTORIAL_LESSONS } from '../teach/guide/tutorials.js';
import {
  EXAM_LAB_COUNT,
  EXAM_MINUTES,
  EXAM_TICKET_COUNT,
  currentExamTask,
  summarizeExam,
} from '../teach/exam.js';

/**
 * Task text without the parts that give the overlay away: "22. Disable a Card (LD 32 DISI)".
 * @param {string} title
 */
function plainTitle(title) {
  return title.replace(/^\d+[a-z]?\.\s*/, '').replace(/\s*\([^)]*LD[^)]*\)/g, '');
}

/**
 * Exam mode side panel: start screen, one task at a time with a countdown, then the debrief.
 * @param {{
 *   exam: import('../teach/exam.js').ExamState | null,
 *   onStart: () => void,
 *   onHidePanel: () => void,
 *   onSubmit: () => void,
 *   onEnd: () => void,
 *   onClose: () => void,
 *   onOpenLesson: (lessonId: string) => void,
 * }} props
 */
export function ExamPanel({ exam, onStart, onHidePanel, onSubmit, onEnd, onClose, onOpenLesson }) {
  const [now, setNow] = useState(Date.now());
  const running = Boolean(exam && exam.finishedAt === null);

  useEffect(() => {
    if (!running) return undefined;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  if (!exam) {
    return (
      <aside className="side-panel">
        <div className="panel-body">
          <div className="card">
            <div className="card-header"><span className="card-title">Exam mode</span></div>
            <div className="explain-text">
              {EXAM_LAB_COUNT} random tasks and {EXAM_TICKET_COUNT} trouble tickets in {EXAM_MINUTES} minutes, without
              hints, lessons or Inspect. Each one starts on a fresh database at the login prompt. Your own database is
              set aside and comes back when you close the exam.
            </div>
            <div className="wt-actions">
              <button type="button" className="btn active" onClick={onStart}>Start timed exam</button>
              <button type="button" className="btn" onClick={onHidePanel}>Just hide the panel</button>
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  const ref = currentExamTask(exam);
  const task = ref && findTask(ref);
  if (task) {
    const left = Math.max(0, Math.ceil((exam.endsAt - now) / 1000));
    const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    return (
      <aside className="side-panel">
        <div className="panel-body">
          <div className="card">
            <div className="card-header">
              <span className="card-title">Task {exam.results.length + 1} of {exam.tasks.length}</span>
              <span className={`pill ${left < 300 ? 'warn' : ''}`}>{clock} left</span>
            </div>
            <div className="lab-active-title">{plainTitle(task.title)}</div>
            <div className="explain-text">{'goal' in task ? task.goal : task.symptom}</div>
            <div className="wt-actions">
              <button type="button" className="btn active" onClick={onSubmit}>
                {exam.results.length + 1 === exam.tasks.length ? 'Submit and finish' : 'Submit and go on'}
              </button>
              <button type="button" className="btn" onClick={onEnd}>End exam</button>
            </div>
            <div className="muted-text" style={{ marginTop: 8 }}>
              You can submit once, and the result is shown at the end.
            </div>
          </div>
        </div>
      </aside>
    );
  }

  const sum = summarizeExam(exam);
  return (
    <aside className="side-panel">
      <div className="panel-body">
        <div className="card">
          <div className="card-header">
            <span className="card-title">Exam result</span>
            <span className={`pill ${sum.passed === sum.total ? 'ok' : 'warn'}`}>{sum.passed} / {sum.total} passed</span>
          </div>
          <div className="muted-text">Time used: {sum.minutes} min</div>
          {exam.results.map((r) => (
            <div key={r.task.id} className={`lab-status-box ${r.ok ? 'ok' : 'pending'}`}>
              <strong>{r.ok ? 'Passed' : 'Failed'}: {findTask(r.task)?.title}</strong>
              <div>{r.detail}</div>
              <div>{r.commands} lines entered, {r.errors.length} error messages</div>
            </div>
          ))}
          {sum.errors.length > 0 && (
            <>
              <div className="lab-steps-title">Error messages you hit</div>
              <div className="preset-row">
                {sum.errors.map((e) => <span key={e.code} className="code-inline">{e.code} ×{e.count}</span>)}
              </div>
            </>
          )}
          {sum.lessonIds.length > 0 && (
            <>
              <div className="lab-steps-title">Lessons to revisit</div>
              <div className="wt-actions" style={{ flexWrap: 'wrap' }}>
                {sum.lessonIds.map((id) => (
                  <button key={id} type="button" className="btn btn-xs" onClick={() => onOpenLesson(id)}>
                    {TUTORIAL_LESSONS.find((l) => l.id === id)?.title ?? id}
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="wt-actions">
            <button type="button" className="btn active" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </aside>
  );
}
