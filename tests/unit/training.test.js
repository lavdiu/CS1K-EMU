// @ts-check
import { describe, expect, it } from 'vitest';
import { traceCall } from '../../src/engine/route-tracer.js';
import { createSession } from '../../src/engine/session.js';
import { computeRingingTns, dialFromPhone } from '../../src/engine/call-sim.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import { createPersistence } from '../../src/store/persist.js';
import { createSeedState } from '../../src/store/seed.js';
import { migrateState } from '../../src/store/schema.js';
import { createStore } from '../../src/store/store.js';
import {
  createExam, currentExamTask, endExam, submitExamTask, summarizeExam, EXAM_LAB_COUNT, EXAM_TICKET_COUNT,
} from '../../src/teach/exam.js';
import { findTask, finishExercise, gradeTask, startExercise } from '../../src/teach/exercise.js';
import { resolvePromptDoc } from '../../src/teach/explain/overlays.js';
import { TUTORIAL_LESSONS, WALKTHROUGH_SCRIPTS } from '../../src/teach/guide/tutorials.js';
import { QUIZ_QUESTIONS, optionOrder } from '../../src/teach/guide/quizzes.js';
import { LABS } from '../../src/teach/labs/labs.js';
import { runDeskAction } from '../../src/teach/desk.js';
import { DRILL_KINDS, makeDrill, newDrillId } from '../../src/teach/labs/drills.js';
import { HELPDESK_TICKETS } from '../../src/teach/labs/tickets.js';
import { MIXED_KINDS, makeMixed, newMixedId } from '../../src/teach/labs/mixed-tickets.js';
import { ORDER_KINDS, makeOrder, newOrderId } from '../../src/teach/labs/work-orders.js';
import {
  PROGRESS_KEY, beginAttempt, createProgress, loadProgress, openHints, recordPass, saveProgress,
} from '../../src/teach/progress.js';
import { placeCall, toggleIpRegistration } from '../../src/teach/simulate.js';
import { createStudyState, recordStudyCommand } from '../../src/teach/study-log.js';
import {
  LAB_ERRORS, LAB_SOLUTIONS, REGISTER_FIRST, TICKET_SOLUTIONS, solveDrill, solveMixed, solveOrder,
} from '../helpers/solutions.js';

function memoryStorage() {
  const map = new Map();
  return /** @type {any} */ ({
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  });
}

/** @param {'CS1000E' | 'OPT11C'} [profile] */
function makeEnv(profile) {
  const storage = memoryStorage();
  const persistence = createPersistence({ storage });
  const store = createStore(persistence.resetToSeed(profile).work);
  const env = {
    storage,
    persistence,
    store,
    now: new Date(2026, 11, 27, 12).getTime(),
    out: '',
    study: createStudyState(),
    session: /** @type {any} */ (null),
    /** @param {string} script `|` is Enter */
    type(script) {
      const from = env.out.length;
      env.session.input(script.replace(/\|/g, '\r'));
      return env.out.slice(from);
    },
    /** Type a solution; `[NEW CABLE]` is a desk check. @param {string} script @param {string} [dn] */
    solve(script, dn = '') {
      for (const part of script.split(/(\[[^\]]+\])/).filter(Boolean)) {
        const desk = /** @type {any} */ (part.match(/^\[(.+)\]$/)?.[1]);
        if (!desk) { env.type(part); continue; }
        const note = runDeskAction(env, desk, dn);
        env.study = recordStudyCommand(env.study, { phase: 'DESK', overlayId: null, promptName: null, line: desk, timeStr: '12:00', note });
      }
    },
  };
  env.session = createSession({
    store,
    clock: { now: () => env.now },
    write: (t) => { env.out += t; },
    overlays: OVERLAYS,
    delegateLinked,
    onEdd: (s) => persistence.commitEdd(s),
    onCommand: (ev) => { env.study = recordStudyCommand(env.study, { ...ev, timeStr: '12:00' }); },
  });
  return env;
}

describe('isolated exercises', () => {
  const cases = [
    ...LABS.map((t) => ({ kind: /** @type {const} */ ('lab'), id: t.id, script: LAB_SOLUTIONS[t.id] })),
    ...HELPDESK_TICKETS.map((t) => ({ kind: /** @type {const} */ ('ticket'), id: t.id, script: TICKET_SOLUTIONS[t.id] })),
  ];

  it.each(cases)('$id starts unsolved, can be solved, and gives the own database back', ({ kind, id, script }) => {
    const env = makeEnv();
    env.store.transact((d) => { d.terminals['004 0 01 00'].des = 'MINE'; });
    const mine = structuredClone(env.store.getState());

    expect(startExercise(env, { kind, id })).toBe(true);
    expect(env.store.getState().terminals['004 0 01 00']?.des).not.toBe('MINE');
    env.study = createStudyState();
    expect(gradeTask({ kind, id }, env.store.getState(), env.persistence, env.study).ok).toBe(false);

    env.type('logi admin1|0000|');
    if (REGISTER_FIRST[id]) toggleIpRegistration(env.store, REGISTER_FIRST[id]);
    env.solve(script, findTask({ kind, id })?.deskDn);
    expect(env.study.errors).toEqual(LAB_ERRORS[id] ?? []);
    expect(gradeTask({ kind, id }, env.store.getState(), env.persistence, env.study)).toMatchObject({ ok: true });

    finishExercise(env);
    expect(env.store.getState()).toEqual(mine);
    expect(env.persistence.hasUnsavedChanges(env.store.getState())).toBe(true);
  });

  it('keeps the own database when going straight from one exercise to the next', () => {
    const env = makeEnv();
    env.store.transact((d) => { d.terminals['004 0 01 00'].des = 'MINE'; });
    startExercise(env, { kind: 'lab', id: 'p2-remove-set' });
    startExercise(env, { kind: 'ticket', id: 'tkt-106' });
    finishExercise(env);
    expect(env.store.getState().terminals['004 0 01 00'].des).toBe('MINE');
  });
});

describe('random line and card faults', () => {
  /** @param {string} id */
  function begin(id) {
    const env = makeEnv();
    expect(startExercise(env, { kind: 'drill', id })).toBe(true);
    env.study = createStudyState();
    env.type('logi admin1|0000|');
    const grade = () => gradeTask({ kind: 'drill', id }, env.store.getState(), env.persistence, env.study);
    return { env, grade, drill: /** @type {import('../../src/teach/labs/drills.js').Drill} */ (makeDrill(id)) };
  }
  const ids = Array.from({ length: 60 }, (_, i) => `rnd-${i + 1}`);
  /** @param {string} kind */
  const idOf = (kind) => ids.find((id) => makeDrill(id)?.drill === kind) ?? '';

  it('covers every kind, and each one starts unsolved and can be solved', () => {
    expect(new Set(ids.map((id) => makeDrill(id)?.drill)).size).toBe(DRILL_KINDS.length);
    for (const id of ids) {
      const { env, grade, drill } = begin(id);
      expect(grade().ok, id).toBe(false);
      env.solve(solveDrill(drill, env.store.getState()), drill.deskDn);
      expect(env.study.errors, id).toEqual([]);
      expect(grade(), `${id} ${drill.drill}`).toMatchObject({ ok: true });
      expect(runDeskAction(env, 'CALL USER', drill.deskDn), id).toBe('It works again.');
    }
  });

  it('refuses a fix with side effects', () => {
    for (const [kind, extra] of [['unit', 'ld 32|disc 4 0 4|enlc 4 0 4|****|'], ['unit', '[NEW PHONE]'], ['cable', '[NEW PHONE]']]) {
      const { env, grade, drill } = begin(idOf(kind));
      const fix = solveDrill(drill, env.store.getState());
      env.solve(extra + fix, drill.deskDn);
      expect(grade().ok, `${kind} ${extra}`).toBe(false);
    }
  });

  it('lets IDU show that a broken phone does not answer', () => {
    const { env } = begin(idOf('phone'));
    const tn = env.store.getState().lineFault?.tn ?? '';
    expect(env.type(`ld 32|stat ${tn}|`)).toContain('IDLE');
    expect(env.type(`idu ${tn}|`)).toContain('NPR503');
  });

  it('does not repeat the kind of the last fault', () => {
    for (const id of ids) expect(makeDrill(newDrillId(Math.random, id))?.drill).not.toBe(makeDrill(id)?.drill);
  });
});

describe('work orders', () => {
  /** @param {string} id */
  function begin(id) {
    const env = makeEnv();
    expect(startExercise(env, { kind: 'order', id })).toBe(true);
    env.study = createStudyState();
    env.type('logi admin1|0000|');
    const grade = () => gradeTask({ kind: 'order', id }, env.store.getState(), env.persistence, env.study);
    return { env, grade, order: /** @type {import('../../src/teach/labs/work-orders.js').WorkOrder} */ (makeOrder(id)) };
  }
  const ids = Array.from({ length: 80 }, (_, i) => `wo-${i + 1}`);
  /** @param {string} kind */
  const idOf = (kind) => ids.find((id) => makeOrder(id)?.order === kind) ?? '';

  it('covers every kind, and each one starts open and can be completed', () => {
    expect(new Set(ids.map((id) => makeOrder(id)?.order)).size).toBe(ORDER_KINDS.length);
    for (const id of ids) {
      const { env, grade, order } = begin(id);
      expect(grade().ok, id).toBe(false);
      env.solve(solveOrder(order, env.store.getState()));
      expect(env.study.errors, `${id} ${order.order}`).toEqual([]);
      expect(grade(), `${id} ${order.order}`).toMatchObject({ ok: true });
    }
  });

  it.each(ORDER_KINDS)('refuses %s with a side effect, or without a save', (kind) => {
    const spoiled = begin(idOf(kind));
    spoiled.env.type('ld 17|chg|cequ||4 0 5 NT8D02|****|');
    spoiled.env.solve(solveOrder(spoiled.order, spoiled.env.store.getState()));
    expect(spoiled.grade().ok).toBe(false);

    const unsaved = begin(idOf(kind));
    unsaved.env.solve(solveOrder(unsaved.order, unsaved.env.store.getState()).replace('ld 43|edd|****|', ''));
    expect(unsaved.grade()).toMatchObject({ ok: false, detail: expect.stringContaining('LD 43') });
  });

  it('accepts a copied phone as well as a new one', () => {
    const id = Array.from({ length: 300 }, (_, i) => `wo-${i + 1}`).find((i) => makeOrder(i)?.order === 'join' && makeOrder(i)?.facts.likeDn === '4202' && makeOrder(i)?.facts.type === '3904' && !makeOrder(i)?.facts.pickupDn) ?? '';
    expect(id).not.toBe('');
    const { env, grade, order } = begin(id);
    const bob = Object.keys(env.store.getState().terminals).find((tn) => env.store.getState().terminals[tn].des === 'BOB');
    const unit = Array.from({ length: 16 }, (_, u) => `004 0 02 ${String(u).padStart(2, '0')}`).find((tn) => !env.store.getState().terminals[tn]);
    env.type(`ld 11|cpy 1|3904|${bob}|COPY|${unit}|4207|****|ld 95|new|name|0||4207|${order.facts.name}||||****|ld 43|edd|****|`);
    expect(env.study.errors).toEqual([]);
    expect(grade()).toMatchObject({ ok: true });
  });

  it('does not repeat the kind of the last order', () => {
    for (const id of ids) expect(makeOrder(newOrderId(Math.random, id))?.order).not.toBe(makeOrder(id)?.order);
  });
});

describe('random tickets', () => {
  /** @param {string} id */
  function begin(id) {
    const env = makeEnv();
    expect(startExercise(env, { kind: 'mixed', id })).toBe(true);
    env.study = createStudyState();
    env.type('logi admin1|0000|');
    const grade = () => gradeTask({ kind: 'mixed', id }, env.store.getState(), env.persistence, env.study);
    return { env, grade, ticket: /** @type {import('../../src/teach/labs/mixed-tickets.js').MixedTicket} */ (makeMixed(id)) };
  }
  const ids = Array.from({ length: 150 }, (_, i) => `mix-${i + 1}`);
  /** @param {string} kind */
  const idOf = (kind) => ids.find((id) => makeMixed(id)?.mixed === kind) ?? '';

  /** Whether the call from the ticket goes out with the right digits. */
  function callWorks({ facts }, state) {
    if (!facts.call) return null;
    const { dn, dialed, outpulsed } = facts.call;
    const fromTn = Object.keys(state.terminals).find((tn) => state.terminals[tn].keys[0]?.dn === dn) ?? '';
    const result = traceCall({ state, fromTn, dialed });
    return result.outcome === 'ROUTED' && result.outpulsed === outpulsed;
  }

  it('covers every kind, and each one starts unsolved and can be solved', () => {
    expect(new Set(ids.map((id) => makeMixed(id)?.mixed)).size).toBe(MIXED_KINDS.length);
    for (const id of ids) {
      const { env, grade, ticket } = begin(id);
      const label = `${id} ${ticket.mixed} ${ticket.facts.part ?? ''}`;
      expect(grade().ok, label).toBe(false);
      expect(callWorks(ticket, env.store.getState()), label).not.toBe(true);
      env.solve(solveMixed(ticket, env.store.getState()));
      expect(env.study.errors, label).toEqual([]);
      expect(grade(), label).toMatchObject({ ok: true });
      expect(callWorks(ticket, env.store.getState()), label).not.toBe(false);
    }
  });

  it.each(MIXED_KINDS)('refuses %s with a side effect, or without a save', (kind) => {
    const spoiled = begin(idOf(kind));
    spoiled.env.type('ld 17|chg|cequ||4 0 9 NT8D02|****|');
    spoiled.env.solve(solveMixed(spoiled.ticket, spoiled.env.store.getState()));
    expect(spoiled.grade()).toMatchObject({ ok: false, detail: expect.stringContaining('different from before') });

    const unsaved = begin(idOf(kind));
    unsaved.env.solve(solveMixed(unsaved.ticket, unsaved.env.store.getState()).replace('ld 43|edd|****|', ''));
    expect(unsaved.grade()).toMatchObject({ ok: false, detail: expect.stringContaining('LD 43') });
  });

  it('allows a D-channel trace while looking for the fault', () => {
    const { env, grade, ticket } = begin(idOf('dchannel'));
    env.type('ld 96|enl msgi 5|dis msgi 5|****|');
    env.solve(solveMixed(ticket, env.store.getState()));
    expect(grade()).toMatchObject({ ok: true });
  });

  it('does not repeat the kind of the last ticket', () => {
    for (const id of ids) expect(makeMixed(newMixedId(Math.random, id))?.mixed).not.toBe(makeMixed(id)?.mixed);
  });
});

describe('error clinic', () => {
  it.each(Object.keys(LAB_ERRORS))('%s wants the message looked up, not only avoided', (id) => {
    const env = makeEnv();
    startExercise(env, { kind: 'lab', id });
    env.study = createStudyState();
    env.type(`logi admin1|0000|${LAB_SOLUTIONS[id].replace(/(!\|)?err \w+\|/, '')}`);
    expect(gradeTask({ kind: 'lab', id }, env.store.getState(), env.persistence, env.study))
      .toMatchObject({ ok: false, detail: expect.stringContaining(`ERR ${LAB_ERRORS[id][0]}`) });
  });
});

describe('change labs', () => {
  /** @param {string} id @param {string} script */
  function attempt(id, script) {
    const env = makeEnv();
    startExercise(env, { kind: 'lab', id });
    env.study = createStudyState();
    env.type(`logi admin1|0000|${script}`);
    return gradeTask({ kind: 'lab', id }, env.store.getState(), env.persistence, env.study);
  }

  it('refuses a planned change without a way back', () => {
    const [before, change] = LAB_SOLUTIONS['p2-change-window'].split(/(?=ld 11)/);
    expect(attempt('p2-change-window', change)).toMatchObject({ ok: false, detail: expect.stringContaining('Start over') });
    expect(attempt('p2-change-window', before + change).ok).toBe(true);
  });

  it('refuses a back-out after the fault was saved', () => {
    const fix = LAB_SOLUTIONS['p2-back-out'];
    expect(attempt('p2-back-out', `ld 43|edd|****|${fix}`).ok).toBe(false);
    expect(attempt('p2-back-out', `${fix}ld 43|edd|****|`).ok).toBe(true);
  });
});

describe('progress', () => {
  it('survives a page reload, keeps the first pass, and tolerates broken data', () => {
    const storage = memoryStorage();
    let p = recordPass(createProgress(), 'p2-add-set', new Date('2026-12-29T10:00:00Z'));
    p = recordPass(p, 'p2-add-set', new Date('2026-12-30T10:00:00Z'));
    saveProgress({ ...p, quizAnswers: { q1: 2 } }, storage);
    expect(loadProgress(storage)).toMatchObject({
      passed: { 'p2-add-set': '2026-12-29T10:00:00.000Z' }, quizAnswers: { q1: 2 }, active: null,
    });
    storage.setItem(PROGRESS_KEY, '{broken');
    expect(loadProgress(storage)).toEqual(createProgress());
  });

  it('scores hints: a better attempt counts, a worse one does not', () => {
    const id = 'p2-add-set';
    let p = openHints(beginAttempt(createProgress(), id), id, 3);
    p = beginAttempt(openHints(p, id, 1), id);
    expect(p.hintsOpened[id]).toBe(3);

    p = recordPass(p, id, new Date('2026-12-29T10:00:00Z'));
    expect(p.bestHints[id]).toBe(3);

    p = openHints(p, id, 7);
    expect(recordPass(p, id)).toBe(p);

    p = recordPass(beginAttempt(p, id), id, new Date('2026-12-30T10:00:00Z'));
    expect(p.bestHints[id]).toBe(0);
    expect(p.passed[id]).toBe('2026-12-29T10:00:00.000Z');
  });

  it('gives passes from before hint scoring no score until they are done again', () => {
    const storage = memoryStorage();
    storage.setItem(PROGRESS_KEY, JSON.stringify({ passed: { 'p2-add-set': '2026-12-29T10:00:00.000Z' } }));
    const old = loadProgress(storage);
    expect(recordPass(old, 'p2-add-set')).toBe(old);
    expect(recordPass(beginAttempt(old, 'p2-add-set'), 'p2-add-set').bestHints).toEqual({ 'p2-add-set': 0 });
  });

  it('notes database changes and error codes in the study log', () => {
    const env = makeEnv();
    env.type('logi admin1|0000|ld 32|enlu 4 0 2 2|');
    expect(env.study.entries.at(-1)?.note).toBe('DB updated');
    env.type('stat|');
    expect(env.study.entries.at(-1)?.note).toBeUndefined();
    env.type('****|foo|');
    expect(env.study.errors).toEqual(['OVL013']);
  });
});

describe('exam', () => {
  it('draws tasks that work without Inspect, grades them, and sums up', () => {
    const exam = createExam({ now: 0 });
    expect(exam.tasks).toHaveLength(EXAM_LAB_COUNT + EXAM_TICKET_COUNT);
    expect(new Set(exam.tasks.map((t) => t.id)).size).toBe(exam.tasks.length);
    expect(exam.tasks.some((t) => findTask(t)?.needsInspect)).toBe(false);

    const study = { ...createStudyState(), commands: ['32:STAT'], errors: ['NPR001', 'NPR001'] };
    let s = submitExamTask({ ...exam, tasks: [exam.tasks[0], { kind: 'ticket', id: 'tkt-105' }] }, { ok: true, detail: '' }, study, 1000);
    expect(currentExamTask(s)?.id).toBe('tkt-105');
    s = endExam(s, 120_000);
    expect(currentExamTask(s)).toBeNull();
    expect(summarizeExam(s)).toMatchObject({ passed: 1, total: 2, minutes: 2, errors: [{ code: 'NPR001', count: 2 }] });
    expect(summarizeExam(s).lessonIds).toContain('card-troubleshooting');
  });
});

describe('guide content', () => {
  it('spreads the right answer over all positions and keeps the order stable', () => {
    const used = [0, 0, 0, 0];
    for (const q of QUIZ_QUESTIONS) {
      const order = optionOrder(q);
      expect([...order].sort()).toEqual(q.options.map((_, i) => i));
      expect(optionOrder(q)).toEqual(order);
      used[order.indexOf(q.answerIndex)] += 1;
    }
    expect(Math.min(...used)).toBeGreaterThanOrEqual(5);
  });

  it('builds every pasted walkthrough from its steps', () => {
    for (const w of WALKTHROUGH_SCRIPTS) {
      expect(w.pasteText).toBe(w.steps.map((s) => `${s.input}\n`).join(''));
    }
  });

  it('never teaches the one-line form of the ! escape', () => {
    expect(JSON.stringify(TUTORIAL_LESSONS)).not.toMatch(/!err sch/i);
  });

  it('documents every prompt the overlays define', async () => {
    const { readFileSync } = await import('node:fs');
    for (const id of Object.keys(OVERLAYS)) {
      const src = readFileSync(`src/engine/overlays/ld${id.padStart(2, '0')}.js`, 'utf8');
      for (const [, name] of src.matchAll(/^ {4}name: '([A-Z][A-Z_0-9]*) *'/gm)) {
        const key = src.match(new RegExp(`name: '${name} *'[\\s\\S]{0,260}?explain: '([^']+)'`))?.[1];
        expect(resolvePromptDoc(key, Number(id), name), `LD ${id} ${name}`).not.toBeNull();
      }
    }
  });
});

describe('access levels, second user, idle logout, and loader commands', () => {
  it('stops USER1 from loading a change overlay, also through the LD 20 link', () => {
    const env = makeEnv();
    env.type('logi user1|0000|');
    expect(env.type('ld 11|')).toContain('OVL309');
    env.type('ld 20|');
    expect(env.session.getState().overlay).toMatchObject({ id: 20 });
    env.type('new|');
    expect(env.study.errors).toEqual(['OVL309', 'OVL309']);
  });

  it('adds USER1 to a database saved before it existed', () => {
    const old = createSeedState();
    old.accounts = old.accounts.filter((a) => a.name !== 'USER1');
    expect(migrateState(old)?.accounts.some((a) => a.name === 'USER1')).toBe(true);
  });

  it('reports a second user in WHO and blocks only the overlay they hold', () => {
    const env = makeEnv();
    env.session.setRemoteUser({ port: 1, name: 'USER5', overlay: 11 });
    env.type('logi admin1|0000|');
    expect(env.type('who|')).toContain('TTY 01     11    USER5');
    expect(env.type('ld 11|')).toContain('OVL429-OVERLAY CONFLICT');
    env.type('ld 20|');
    expect(env.session.getState().phase).toBe('OVERLAY');
  });

  it('logs an idle port out after LOUT minutes', () => {
    const env = makeEnv();
    env.type('logi admin1|0000|ld 11|');
    env.now += 19 * 60_000;
    expect(env.session.checkIdle()).toBe(false);
    env.now += 60_000;
    expect(env.session.checkIdle()).toBe(true);
    expect(env.session.getState()).toMatchObject({ phase: 'IDLE', fidelity: 'approx' });
  });

  it('accepts real loader commands silently and explains them in the panel', () => {
    const env = makeEnv();
    env.type('logi admin1|0000|');
    for (const cmd of ['STAT', 'SEND ALL', 'FORC 1', 'MON 1', 'HALT', 'LON', 'LOF']) {
      expect(env.type(`${cmd}|`)).not.toContain('OVL013');
      expect(env.session.getState().lastError).toMatchObject({ code: cmd.split(' ')[0], fidelity: 'approx' });
    }
  });
});

describe('call simulator', () => {
  it('refuses sets on a disabled card and unregistered IP sets', () => {
    const env = makeEnv();
    expect(placeCall(env.store, '004 0 01 00', '096 0 00 03').ok).toBe(false);
    env.store.transact((d) => { d.hardware.superloops[4].shelves[0].cards[2].enabled = false; });
    expect(placeCall(env.store, '004 0 01 00', '004 0 02 00').ok).toBe(false);
    expect(dialFromPhone({ store: env.store, fromTn: '004 0 02 00', dialed: '4200' }).outcome).toBe('BLOCKED');
    expect(computeRingingTns(env.store.getState(), 0, '4210')).toEqual([]);
    expect(placeCall(env.store, '004 0 01 00', '004 0 01 01')).toEqual({ ok: true });
  });
});
