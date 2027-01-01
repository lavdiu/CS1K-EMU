// @ts-check
import { pickOne, randomFrom, shuffle } from './random.js';
import { PROMPT_KINDS, buildPromptQuestion } from './prompt-drills.js';
import { READING_KINDS, buildReadingQuestion } from './reading-drills.js';

/**
 * Endless practice questions with generated answers: reading printouts, and knowing prompts.
 * The seed decides everything, so a question can be built again. Free of DOM code.
 *
 * @typedef {'reading' | 'prompts'} PracticeMode
 *
 * @typedef {Object} RawQuestion a question before the options are mixed
 * @property {string} question
 * @property {string} right
 * @property {string[]} wrong
 * @property {string} explanation
 * @property {import('./guide/sample.js').Sample} [sample] printout the question is about
 * @property {string} [lesson] lesson that explains it
 * @property {number} [load] load page that explains it
 *
 * @typedef {Omit<RawQuestion, 'right' | 'wrong'> & {
 *   mode: PracticeMode, kind: string, seed: number, options: string[], answerIndex: number,
 * }} PracticeQuestion
 *
 * @typedef {{ asked: number, right: number }} PracticeScore
 */

/** @type {Record<PracticeMode, readonly string[]>} */
const KINDS = { reading: READING_KINDS, prompts: PROMPT_KINDS };

/**
 * @param {PracticeMode} mode
 * @param {number} seed
 * @returns {PracticeQuestion}
 */
export function makeQuestion(mode, seed) {
  const random = randomFrom(seed);
  const kind = pickOne(KINDS[mode], random);
  const { right, wrong, ...rest } = mode === 'reading'
    ? buildReadingQuestion(kind, random)
    : buildPromptQuestion(kind, random);
  const others = [...new Set(wrong)].filter((o) => o !== right);
  const options = shuffle([right, ...others.slice(0, 3)], random);
  return { ...rest, mode, kind, seed, options, answerIndex: options.indexOf(right) };
}

/**
 * A new question, of another kind than the last one.
 * @param {PracticeMode} mode
 * @param {PracticeQuestion | null} [last]
 * @param {() => number} [random]
 * @returns {PracticeQuestion}
 */
export function nextQuestion(mode, last = null, random = Math.random) {
  for (;;) {
    const q = makeQuestion(mode, 1 + Math.floor(random() * 999_999));
    if (q.kind !== last?.kind) return q;
  }
}

/**
 * @param {PracticeScore} score
 * @param {boolean} ok
 * @returns {PracticeScore}
 */
export const addAnswer = (score, ok) => ({ asked: score.asked + 1, right: score.right + (ok ? 1 : 0) });
