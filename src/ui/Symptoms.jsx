// @ts-check
import { useState } from 'preact/hooks';
import { TUTORIAL_LESSONS } from '../teach/guide/tutorials.js';
import { SYMPTOMS } from '../teach/guide/symptoms.js';
import { stepTitle } from '../teach/learning-path.js';
import { SampleScreen } from './SampleScreen.jsx';

/** @typedef {import('../teach/exercise.js').TaskRef} TaskRef */

/** @param {TaskRef} ref */
function taskLabel(ref) {
  if (ref.kind === 'drill') return 'Random fault';
  if (ref.kind === 'order') return 'Work order';
  if (ref.kind === 'mixed') return 'Random ticket';
  return `${ref.kind === 'lab' ? 'Lab' : 'Ticket'}: ${stepTitle({ kind: ref.kind, id: ref.id })}`;
}

/**
 * Guide → Symptoms: pick what the user says, then go through the checks one at a time.
 * @param {{
 *   onOpenLesson: (id: string) => void,
 *   onOpenTask?: (ref: TaskRef) => void,
 * }} props
 */
export function Symptoms({ onOpenLesson, onOpenTask }) {
  const [id, setId] = useState(SYMPTOMS[0].id);
  const [step, setStep] = useState(0);
  const [found, setFound] = useState(/** @type {number | null} */ (null));
  const guide = SYMPTOMS.find((s) => s.id === id) ?? SYMPTOMS[0];
  const check = guide.checks[step];
  const fault = found === null ? null : check?.faults[found];

  /** @param {number} next */
  function go(next) {
    setStep(next);
    setFound(null);
  }

  return (
    <>
      <div className="card">
        <div className="card-header"><span className="card-title">What does the user say?</span></div>
        <div className="muted-text">Pick the closest one. You get one check at a time, with an example of what the fault looks like.</div>
        <div className="lab-list" style={{ marginTop: 8 }}>
          {SYMPTOMS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`lab-item ${s.id === guide.id ? 'selected' : ''}`}
              onClick={() => { setId(s.id); go(0); }}
            >
              <span className="lab-item-title">{s.title}</span>
              <span className="status-pill muted">{s.checks.length} checks</span>
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">{guide.title}</span>
          <span className="pill">{check ? `Check ${step + 1} of ${guide.checks.length}` : 'All checked'}</span>
        </div>
        {step === 0 && (
          <>
            <div className="explain-text">“{guide.says}”</div>
            <div className="muted-block"><strong>Before you log in:</strong> {guide.first}</div>
          </>
        )}

        {check ? (
          <div className="lesson-section">
            <div className="lesson-heading">
              {check.ask} {check.approx && <span className="pill approx">Approximated</span>}
            </div>
            <div className="explain-text">{check.how}</div>
            {check.sample && <SampleScreen key={`${guide.id}:${step}`} sample={check.sample} />}
            {check.approx && <div className="muted-text" style={{ marginTop: 4 }}>{check.approx}</div>}

            <div className="lab-steps-title">What do you see on your switch?</div>
            <div className="lab-list" style={{ marginTop: 6 }}>
              {check.faults.map((f, i) => (
                <button
                  key={f.see}
                  type="button"
                  className={`lab-item ${found === i ? 'selected' : ''}`}
                  aria-pressed={found === i}
                  onClick={() => setFound(i)}
                >
                  <span className="lab-item-title">{f.see}</span>
                </button>
              ))}
            </div>
            {fault && (
              <div className="lab-status-box ok">
                <strong>{fault.means}</strong> {fault.fix}
              </div>
            )}
          </div>
        ) : (
          <div className="lab-status-box pending">{guide.last}</div>
        )}

        <div className="wt-actions">
          {step > 0 && <button type="button" className="btn" onClick={() => go(step - 1)}>Back</button>}
          {check ? (
            <button type="button" className={`btn ${fault ? '' : 'active'}`} onClick={() => go(step + 1)}>
              {fault ? 'Repaired, but still a problem: next' : 'None of these: next'}
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => go(0)}>Start again</button>
          )}
        </div>

        <div className="lab-steps-title">Read more and practise</div>
        <div className="wt-actions" style={{ flexWrap: 'wrap' }}>
          {guide.lessons.map((lessonId) => (
            <button key={lessonId} type="button" className="btn btn-xs" onClick={() => onOpenLesson(lessonId)}>
              Lesson: {TUTORIAL_LESSONS.find((l) => l.id === lessonId)?.title}
            </button>
          ))}
          {guide.practice.map((ref) => (
            <button key={`${ref.kind}:${ref.id}`} type="button" className="btn btn-xs active" onClick={() => onOpenTask?.(ref)}>
              {taskLabel(ref)}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
