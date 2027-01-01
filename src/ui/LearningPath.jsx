// @ts-check
import {
  PATH_TRACKS,
  STEP_KINDS,
  findTrack,
  isStepDone,
  lessonsToRepeat,
  nextStep,
  stepTitle,
} from '../teach/learning-path.js';

/** @typedef {import('../teach/learning-path.js').PathStep} PathStep */

/**
 * Guide → Path: pick a track, see the next step, and open any step of it.
 * @param {{
 *   progress: import('../teach/progress.js').Progress,
 *   readMap: Record<string, boolean>,
 *   onSelectTrack: (trackId: string) => void,
 *   onOpenStep: (step: PathStep) => void,
 * }} props
 */
export function LearningPath({ progress, readMap, onSelectTrack, onOpenStep }) {
  const track = findTrack(progress.track);
  const next = nextStep(track, progress, readMap);
  const done = track.steps.filter((s) => isStepDone(s, progress, readMap)).length;
  const repeat = lessonsToRepeat(progress.quizAnswers);

  return (
    <>
      <div className="card">
        <div className="card-header">
          <span className="card-title">Learning Path</span>
          <span className={`pill ${next ? '' : 'ok'}`}>{done} / {track.steps.length} done</span>
        </div>
        <div className="subtabs">
          {PATH_TRACKS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`subtab ${t.id === track.id ? 'active' : ''}`}
              onClick={() => onSelectTrack(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="muted-text">{track.intro}</div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">{next ? 'Next step' : 'Path finished'}</span>
          {next && <span className="pill">{STEP_KINDS[next.kind]}</span>}
        </div>
        {next ? (
          <>
            <div className="lab-active-title">{stepTitle(next)}</div>
            <div className="wt-actions">
              <button type="button" className="btn active" onClick={() => onOpenStep(next)}>Open</button>
            </div>
          </>
        ) : (
          <div className="explain-text">
            Every step is done. Pick another path, or test yourself with a timed exam from the toolbar.
          </div>
        )}
      </div>

      {repeat.length > 0 && (
        <div className="card">
          <div className="card-header"><span className="card-title">Worth repeating</span></div>
          <div className="muted-text">You missed quiz questions about these lessons.</div>
          <div className="lab-list" style={{ marginTop: 8 }}>
            {repeat.map((r) => (
              <button key={r.id} type="button" className="lab-item" onClick={() => onOpenStep({ kind: 'lesson', id: r.id })}>
                <span className="lab-item-title">{r.title}</span>
                <span className="status-pill warn">{r.missed} missed</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header"><span className="card-title">All steps</span></div>
        <div className="muted-text">You may skip ahead. Steps done in any order count.</div>
        <div className="path-steps">
          {track.steps.map((s, i) => {
            const isDone = isStepDone(s, progress, readMap);
            return (
              <button
                key={`${s.kind}:${s.id}`}
                type="button"
                className={`lab-item ${s === next ? 'selected' : ''}`}
                onClick={() => onOpenStep(s)}
              >
                <span className="lab-item-title">
                  <span className="lesson-level">{i + 1} · {STEP_KINDS[s.kind]}</span> — {stepTitle(s)}
                </span>
                <span className={`status-pill ${isDone ? 'ok' : s === next ? 'warn' : 'muted'}`}>
                  {isDone ? 'DONE' : s === next ? 'NEXT' : 'TODO'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
