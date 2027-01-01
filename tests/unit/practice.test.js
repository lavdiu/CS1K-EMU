// @ts-check
import { describe, expect, it } from 'vitest';
import { LOAD_PAGES } from '../../src/teach/guide/loads/index.js';
import { runSample } from '../../src/teach/guide/sample.js';
import { addAnswer, makeQuestion, nextQuestion } from '../../src/teach/practice.js';
import { createProgress, loadProgress, PROGRESS_KEY } from '../../src/teach/progress.js';
import { PROMPT_FACTS, PROMPT_KINDS, promptFlows } from '../../src/teach/prompt-drills.js';
import { READING_KINDS } from '../../src/teach/reading-drills.js';
import { stepTitle } from '../../src/teach/learning-path.js';

const seeds = Array.from({ length: 400 }, (_, i) => i + 1);

describe.each(/** @type {const} */ (['reading', 'prompts']))('%s questions', (mode) => {
  const all = seeds.map((s) => makeQuestion(mode, s));

  it('have one right answer among 3 or 4 different options', () => {
    for (const q of all) {
      expect(new Set(q.options).size, `${q.kind} ${q.seed}`).toBe(q.options.length);
      expect(q.options.length, `${q.kind} ${q.seed}`).toBeGreaterThanOrEqual(3);
      expect(q.options[q.answerIndex], `${q.kind} ${q.seed}`).toBeTruthy();
    }
  });

  it('cover every kind, link to existing pages, and repeat for the same seed', () => {
    expect(new Set(all.map((q) => q.kind)).size).toBe((mode === 'reading' ? READING_KINDS : PROMPT_KINDS).length);
    for (const q of all) {
      if (q.lesson) expect(stepTitle({ kind: 'lesson', id: q.lesson }), q.lesson).not.toBe('');
      if (q.load) expect(LOAD_PAGES.some((p) => p.id === q.load), String(q.load)).toBe(true);
    }
    const { question, options, answerIndex } = makeQuestion(mode, 7);
    expect(makeQuestion(mode, 7)).toMatchObject({ question, options, answerIndex });
  });

  it('change kind from one question to the next', () => {
    expect(nextQuestion(mode, all[0]).kind).not.toBe(all[0].kind);
  });
});

describe('reading questions', () => {
  it('show a confirmed printout without errors, and the answer can be read from it', () => {
    for (const s of seeds.slice(0, 150)) {
      const q = makeQuestion('reading', s);
      if (!q.sample) throw new Error(`no printout: ${q.kind}`);
      const { lines, errors, approx } = runSample(q.sample);
      const text = lines.map((l) => l.text).join('\n');
      const right = q.options[q.answerIndex];
      expect(errors, `${q.kind} ${s}`).toEqual([]);
      expect(approx, `${q.kind} ${s}`).toBe(false);
      if (q.kind === 'ownNumber') expect(text).toContain(`KEY  00 SCR ${right} `);
      if (q.kind === 'accessCode') expect(text).toContain(`ACOD ${right}`);
      if (q.kind === 'marp') expect(text).toMatch(new RegExp(`MARP\\s+DES ${right}\\b`));
      if (q.kind === 'deadUnit') expect(text).toMatch(new RegExp(`UNIT ${right.slice(-2)} = DSBL`));
      if (q.kind === 'freeUnit') expect(text).toMatch(new RegExp(`UNIT ${right.slice(-2)} = UNEQ`));
      if (q.kind === 'handsfree') expect(text.includes(' HFA')).toBe(right === 'Yes');
      if (q.kind === 'noAnswer') expect(text.includes(' FNA')).toBe(right.startsWith('To '));
      if (q.kind === 'busy') expect(text.includes(' HTA')).toBe(right.startsWith('To '));
      if (q.kind === 'sharedCount') {
        expect(String(new Set(text.match(/^TN {3}\d{3} \d \d\d \d\d(?= )/gm)).size)).toBe(right);
      }
    }
  });
});

describe('prompt questions', () => {
  it('describe each prompt without naming it', () => {
    for (const f of PROMPT_FACTS) {
      expect(f.name, f.text).not.toBe('');
      expect(f.text.toUpperCase().split(/[^A-Z_]+/), f.name).not.toContain(f.name);
    }
    expect(new Set(PROMPT_FACTS.map((f) => `${f.load} ${f.name}`)).size).toBe(PROMPT_FACTS.length);
  });

  it('take the order from the engine', () => {
    const flow = (load) => promptFlows().find((f) => f.load === load)?.names ?? [];
    expect(flow(21)).toEqual(['TYPE', 'CUST', 'ROUT']);
    expect(flow(16).slice(0, 5)).toEqual(['TYPE', 'CUST', 'ROUT', 'DES', 'TKTP']);
    for (const f of promptFlows()) expect(new Set(f.names.filter(Boolean)).size, f.task).toBe(f.names.filter(Boolean).length);
  });
});

describe('practice score', () => {
  it('counts answers, and starts at zero for progress saved before it existed', () => {
    expect(addAnswer(addAnswer({ asked: 0, right: 0 }, true), false)).toEqual({ asked: 2, right: 1 });
    const old = loadProgress({ getItem: (k) => (k === PROGRESS_KEY ? '{"passed":{}}' : null) });
    expect(old.practice).toEqual(createProgress().practice);
  });
});
