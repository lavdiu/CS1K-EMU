// @ts-check
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OVERLAYS } from '../../src/engine/overlays/index.js';
import { resolvePromptDoc } from '../../src/teach/explain/overlays.js';
import { LOAD_KINDS, LOAD_PAGES } from '../../src/teach/guide/loads/index.js';
import { runSample } from '../../src/teach/guide/sample.js';
import { SYMPTOMS } from '../../src/teach/guide/symptoms.js';
import { LESSON_LINKS, LESSON_TRACKS, TUTORIAL_LESSONS } from '../../src/teach/guide/tutorials.js';
import { findTask } from '../../src/teach/exercise.js';

const lessonIds = new Set(TUTORIAL_LESSONS.map((l) => l.id));

describe('load pages', () => {
  it('has exactly one page per overlay', () => {
    expect(LOAD_PAGES.map((p) => String(p.id)).sort()).toEqual(Object.keys(OVERLAYS).sort());
  });

  it.each(LOAD_PAGES.map((p) => [p.id, p]))('LD %i is complete and links to things that exist', (id, page) => {
    expect(LOAD_KINDS.some((k) => k.id === page.kind)).toBe(true);
    for (const list of [page.purpose, page.when, page.commands, page.samples, page.mistakes, page.lessons]) {
      expect(list.length).toBeGreaterThan(0);
    }
    expect(page.check && page.undo).toBeTruthy();
    for (const other of page.related) expect(OVERLAYS[other], `LD ${other}`).toBeDefined();
    for (const lesson of page.lessons) expect(lessonIds.has(lesson), lesson).toBe(true);
    for (const n of page.prompts.flatMap((g) => g.names)) {
      if (typeof n === 'string') expect(resolvePromptDoc(undefined, id, n), n).not.toBeNull();
    }
  });

  it('mentions every prompt the overlay asks', () => {
    for (const page of LOAD_PAGES) {
      const src = readFileSync(`src/engine/overlays/ld${String(page.id).padStart(2, '0')}.js`, 'utf8');
      const text = JSON.stringify(page);
      for (const [, name] of src.matchAll(/^ {4}name: '([A-Z][A-Z_0-9]*) *'/gm)) {
        if (name !== 'REQ') expect(text.includes(name), `LD ${page.id} ${name}`).toBe(true);
      }
    }
  });

  it('replays every example with only the errors it announces', () => {
    for (const page of LOAD_PAGES) {
      for (const s of page.samples) {
        expect(runSample(s).errors, `LD ${page.id}: ${s.title}`).toEqual(s.errors || []);
      }
    }
  });
});

describe('symptom guides', () => {
  it.each(SYMPTOMS)('$id links to things that exist, and its examples replay as announced', (guide) => {
    for (const id of guide.lessons) expect(lessonIds.has(id), id).toBe(true);
    for (const ref of guide.practice) expect(ref.id === 'random' || findTask(ref), ref.id).toBeTruthy();
    for (const check of guide.checks) {
      expect(check.faults.length, check.ask).toBeGreaterThan(0);
      if (!check.sample) continue;
      const { errors, approx } = runSample(check.sample);
      expect(errors, check.ask).toEqual(check.sample.errors || []);
      if (approx) expect(check.approx, `${check.ask} is not labelled`).toBeTruthy();
    }
  });

  it('only sends the reader to guides that exist', () => {
    const titles = SYMPTOMS.map((s) => s.title);
    for (const [, title] of JSON.stringify(SYMPTOMS).matchAll(/[Uu]se \\"([^"\\]+)\\"/g)) expect(titles).toContain(title);
  });
});

describe('lessons', () => {
  it('has unique ids, and links for every lesson that names one', () => {
    expect(lessonIds.size).toBe(TUTORIAL_LESSONS.length);
    for (const id of Object.keys(LESSON_LINKS)) expect(lessonIds.has(id), id).toBe(true);
  });

  it('is numbered in the order of the tracks', () => {
    const tracks = LESSON_TRACKS.map((t) => t.id);
    const order = TUTORIAL_LESSONS.map((l) => tracks.indexOf(l.category));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    TUTORIAL_LESSONS.forEach((l, i) => expect(l.level.startsWith(`${i + 1} · `)).toBe(true));
  });

  it('replays every example with only the errors it announces', () => {
    for (const lesson of TUTORIAL_LESSONS) {
      for (const sec of lesson.sections) {
        if (sec.sample) {
          expect(runSample(sec.sample).errors, `${lesson.id}: ${sec.heading}`).toEqual(sec.sample.errors || []);
        }
      }
    }
  });

  it('leaves the starting database untouched between examples', () => {
    const sample = { steps: ['ld 32', 'stat 4 0 2 2', 'enlu 4 0 2 2', '****'] };
    expect(runSample(sample)).toEqual(runSample(sample));
  });
});
