// @ts-check
import { useState } from 'preact/hooks';
import { addAnswer, nextQuestion } from '../teach/practice.js';
import { SampleScreen } from './SampleScreen.jsx';

/** @typedef {import('../teach/practice.js').PracticeMode} PracticeMode */

/** @type {Array<{ id: PracticeMode, label: string, intro: string }>} */
const MODES = [
  { id: 'reading', label: 'Read printouts', intro: 'Find the answer in a printout. The phones and settings are new each time.' },
  { id: 'prompts', label: 'Know the prompts', intro: 'What does a prompt control, and what does the switch ask next?' },
];

/**
 * Guide → Practice: endless generated questions. Only the first answer to a question counts.
 * @param {{
 *   mode: PracticeMode,
 *   onMode: (mode: PracticeMode) => void,
 *   scores: import('../teach/progress.js').Progress['practice'],
 *   onScores: (scores: import('../teach/progress.js').Progress['practice']) => void,
 *   onOpenLesson: (id: string) => void,
 *   onOpenLoad: (id: number) => void,
 * }} props
 */
export function Practice({ mode, onMode, scores, onScores, onOpenLesson, onOpenLoad }) {
  const [questions, setQuestions] = useState(() => ({ reading: nextQuestion('reading'), prompts: nextQuestion('prompts') }));
  const [chosen, setChosen] = useState(/** @type {Partial<Record<PracticeMode, number>>} */ ({}));
  const q = questions[mode];
  const pick = chosen[mode];
  const answered = pick !== undefined;
  const ok = pick === q.answerIndex;
  const score = scores[mode];

  /** @param {number} idx */
  function answer(idx) {
    if (answered) return;
    setChosen({ ...chosen, [mode]: idx });
    onScores({ ...scores, [mode]: addAnswer(score, idx === q.answerIndex) });
  }

  function next() {
    setQuestions({ ...questions, [mode]: nextQuestion(mode, q) });
    setChosen({ ...chosen, [mode]: undefined });
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Practice</span>
        <span className="pill">{score.right} of {score.asked} right</span>
      </div>
      <div className="subtabs">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`subtab ${m.id === mode ? 'active' : ''}`}
            onClick={() => onMode(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div className="muted-text">{MODES.find((m) => m.id === mode)?.intro}</div>

      <div className="quiz-box">
        <div className="quiz-question">{q.question}</div>
        {q.sample && <div className="practice-screen" key={q.seed}><SampleScreen sample={q.sample} /></div>}
        <div className="quiz-options">
          {q.options.map((text, idx) => {
            const mark = !answered ? '' : idx === q.answerIndex ? ' correct' : idx === pick ? ' wrong' : '';
            return (
              <button key={text} type="button" className={`quiz-opt${mark}`} onClick={() => answer(idx)}>{text}</button>
            );
          })}
        </div>
        {answered && (
          <>
            <div className={`lab-status-box ${ok ? 'ok' : 'pending'}`} role="status">
              <strong>{ok ? 'Correct! ' : 'Not quite. '}</strong>{q.explanation}
            </div>
            <div className="wt-actions">
              <button type="button" className="btn active" onClick={next}>Next question</button>
              {q.lesson && <button type="button" className="btn" onClick={() => onOpenLesson(q.lesson ?? '')}>Read the lesson</button>}
              {q.load !== undefined && <button type="button" className="btn" onClick={() => onOpenLoad(q.load ?? 0)}>About LD {q.load}</button>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
