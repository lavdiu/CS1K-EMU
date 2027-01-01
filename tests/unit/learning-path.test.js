// @ts-check
import { describe, expect, it } from 'vitest';
import { QUIZ_QUESTIONS } from '../../src/teach/guide/quizzes.js';
import { WALKTHROUGH_SCRIPTS } from '../../src/teach/guide/walkthroughs.js';
import {
  PATH_TRACKS, QUIZ_LESSONS, findTrack, isStepDone, lessonsToRepeat, nextStep, stepTitle,
} from '../../src/teach/learning-path.js';
import { createProgress } from '../../src/teach/progress.js';

describe('learning path', () => {
  it.each(PATH_TRACKS)('$id has only existing steps, each once', ({ steps }) => {
    for (const step of steps) expect(stepTitle(step), step.id).not.toBe('');
    expect(new Set(steps.map((s) => `${s.kind}:${s.id}`)).size).toBe(steps.length);
  });

  it('names an existing lesson for every quiz question', () => {
    for (const q of QUIZ_QUESTIONS) expect(stepTitle({ kind: 'lesson', id: QUIZ_LESSONS[q.id] }), q.id).not.toBe('');
    expect(Object.keys(QUIZ_LESSONS).length).toBe(QUIZ_QUESTIONS.length);
  });

  it('offers the first open step, also after skipping ahead', () => {
    const track = findTrack('beginner');
    const [first, second, third] = track.steps;
    expect(nextStep(track, createProgress(), {})).toBe(first);
    expect(nextStep(track, createProgress(), { [second.id]: true })).toBe(first);
    expect(nextStep(track, createProgress(), { [first.id]: true, [second.id]: true })).toBe(third);
    expect(findTrack('gone')).toBe(PATH_TRACKS[0]);
  });

  it('knows when each kind of step is done', () => {
    const p = createProgress();
    const wt = WALKTHROUGH_SCRIPTS[0];
    const done = (step, patch) => isStepDone(step, { ...p, ...patch }, {});
    expect(done({ kind: 'lab', id: 'p2-add-set' }, { passed: { 'p2-add-set': 'x' } })).toBe(true);
    expect(done({ kind: 'walkthrough', id: wt.id }, { walkthroughSteps: { [wt.id]: wt.steps.length - 1 } })).toBe(false);
    expect(done({ kind: 'walkthrough', id: wt.id }, { walkthroughSteps: { [wt.id]: wt.steps.length } })).toBe(true);
    expect(done({ kind: 'walkthrough', id: wt.id }, { walkthroughsDone: { [wt.id]: true } })).toBe(true);
    const drill = { kind: 'drill', id: 'random', count: 2 };
    expect(done(drill, { passed: { 'rnd-1': 'x' } })).toBe(false);
    expect(done(drill, { passed: { 'rnd-1': 'x', 'rnd-2': 'x' } })).toBe(true);
    const order = { kind: 'order', id: 'random', count: 1 };
    expect(done(order, { passed: { 'rnd-1': 'x' } })).toBe(false);
    expect(done(order, { passed: { 'wo-1': 'x' } })).toBe(true);
    const mixed = { kind: 'mixed', id: 'random', count: 1 };
    expect(done(mixed, { passed: { 'wo-1': 'x' } })).toBe(false);
    expect(done(mixed, { passed: { 'mix-1': 'x' } })).toBe(true);
    const practice = { kind: 'practice', id: 'reading', count: 5 };
    expect(done(practice, {})).toBe(false);
    expect(done(practice, { practice: { ...p.practice, reading: { asked: 9, right: 5 } } })).toBe(true);
    const lingo = QUIZ_QUESTIONS.filter((q) => q.category === 'lingo').map((q) => [q.id, 0]);
    expect(done({ kind: 'quiz', id: 'lingo' }, { quizAnswers: Object.fromEntries(lingo.slice(1)) })).toBe(false);
    expect(done({ kind: 'quiz', id: 'lingo' }, { quizAnswers: Object.fromEntries(lingo) })).toBe(true);
  });

  it('lists the lessons behind missed questions, most missed first', () => {
    const wrong = (id) => [id, (QUIZ_QUESTIONS.find((q) => q.id === id)?.answerIndex ?? 0) + 1];
    const right = (id) => [id, QUIZ_QUESTIONS.find((q) => q.id === id)?.answerIndex];
    const answers = Object.fromEntries([wrong('lng-1'), wrong('lng-9'), wrong('lng-11'), right('ovl-8')]);
    expect(lessonsToRepeat(answers).map((l) => [l.id, l.missed])).toEqual([
      ['phone-reset-desk-swap', 2], ['pbx-101-non-tech', 1],
    ]);
    expect(lessonsToRepeat({})).toEqual([]);
  });
});
