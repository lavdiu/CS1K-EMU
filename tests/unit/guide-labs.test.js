// @ts-check
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../../src/version.js';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createPersistence } from '../../src/store/persist.js';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import { LABS } from '../../src/teach/labs/labs.js';
import { HELPDESK_TICKETS } from '../../src/teach/labs/tickets.js';
import { OVERLAY_DOCS, resolvePromptDoc } from '../../src/teach/explain/overlays.js';
import {
  HARDWARE_MATRIX,
  LESSON_LINKS,
  SET_KEY_MATRIX,
  TUTORIAL_LESSONS,
  WALKTHROUGH_SCRIPTS,
} from '../../src/teach/guide/tutorials.js';
import { QUIZ_QUESTIONS } from '../../src/teach/guide/quizzes.js';
import { COMMAND_DECODER, PBX_LINGO } from '../../src/teach/guide/lingo.js';
import { createStudyState, formatStudyLogText, recordStudyCommand } from '../../src/teach/study-log.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

describe('Guide tutorials, lingo, quizzes, matrices, walkthroughs, and prompt docs', () => {
  it('provides overlay docs for all 37 registered overlays, plain-English lingo, and prompt docs', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(APP_VERSION).toBe(pkg.version);
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(Object.keys(OVERLAYS).length).toBe(37);
    for (const id of Object.keys(OVERLAYS)) {
      const doc = OVERLAY_DOCS[Number(id)];
      expect(doc).toBeDefined();
      expect(doc.plainEnglish.length).toBeGreaterThan(10);
    }
    expect(PBX_LINGO.length).toBeGreaterThanOrEqual(35);
    expect(COMMAND_DECODER.length).toBeGreaterThanOrEqual(24);
    expect(resolvePromptDoc('ld12.req', 12, 'REQ')).not.toBeNull();
    expect(resolvePromptDoc('ld18.req', 18, 'REQ')).not.toBeNull();
    expect(resolvePromptDoc('ld18.stor', 18, 'STOR')).not.toBeNull();
    expect(resolvePromptDoc('ld23.acdn', 23, 'ACDN')).not.toBeNull();
    expect(resolvePromptDoc('ld37.dot', 37, '.')).not.toBeNull();
    expect(resolvePromptDoc('ld45.dot', 45, '.')).not.toBeNull();
    expect(resolvePromptDoc('ld49.crno', 49, 'CRNO')).not.toBeNull();
    expect(resolvePromptDoc('ld56.tabl', 56, 'TABL')).not.toBeNull();
    expect(resolvePromptDoc('ld57.code', 57, 'CODE')).not.toBeNull();
    expect(resolvePromptDoc('ld73.pref', 73, 'PREF')).not.toBeNull();
    expect(resolvePromptDoc('ld81.feat', 81, 'FEAT')).not.toBeNull();
    expect(resolvePromptDoc('ld83.type', 83, 'TYPE')).not.toBeNull();
    expect(resolvePromptDoc('ld93.accs', 93, 'ACCS')).not.toBeNull();
    expect(TUTORIAL_LESSONS.length).toBe(45);
    expect(HARDWARE_MATRIX.length).toBeGreaterThanOrEqual(6);
    expect(SET_KEY_MATRIX.length).toBeGreaterThanOrEqual(7);
    expect(QUIZ_QUESTIONS.length).toBe(80);
    for (const q of QUIZ_QUESTIONS) {
      expect(q.options[q.answerIndex]).toBeDefined();
    }
    for (const links of Object.values(LESSON_LINKS)) {
      if (links.walkthrough) {
        expect(WALKTHROUGH_SCRIPTS.some((w) => w.id === links.walkthrough)).toBe(true);
      }
      for (const labId of links.labs || []) {
        expect(LABS.some((l) => l.id === labId)).toBe(true);
      }
    }
  });

  it('replays every walkthrough script cleanly through session without throwing', () => {
    expect(WALKTHROUGH_SCRIPTS.length).toBe(24);
    for (const wt of WALKTHROUGH_SCRIPTS) {
      const store = createStore(createSeedState());
      let out = '';
      /** @type {string[]} */
      const errors = [];
      const session = createSession({
        store,
        onCommand: (ev) => { if (ev.error) errors.push(ev.error); },
        clock: { now: () => new Date(2026, 11, 27, 11, 0, 0).getTime() },
        write: (t) => { out += t; },
        overlays: OVERLAYS,
        delegateLinked,
      });
      if (!wt.pasteText.startsWith('logi')) {
        session.input('logi admin1\r0000\r');
      }
      session.input(wt.pasteText.replace(/\n/g, '\r'));
      expect(session.getState().phase).toBe('LOADER');
      expect(out.length).toBeGreaterThan(20);
      expect(errors, wt.id).toEqual([]);
      if (wt.id === 'wt-new-ip-cpnd') {
        expect(Object.values(store.getState().terminals['096 0 00 04'].cls)).toEqual(expect.arrayContaining(['HFA', 'MWA']));
      }
    }
  });

  it('records commands into study log with password masking and exports plain text', () => {
    let study = createStudyState();
    study = recordStudyCommand(study, {
      phase: 'PASSWORD',
      overlayId: null,
      promptName: 'PASS?',
      line: '0000',
      timeStr: '09:00',
    });
    study = recordStudyCommand(study, {
      phase: 'OVERLAY',
      overlayId: 20,
      promptName: 'REQ:',
      line: 'prt',
      timeStr: '09:01',
    });
    expect(study.entries[0].command).toBe('••••');
    expect(study.overlaysVisited).toEqual([20]);
    const txt = formatStudyLogText(study);
    expect(txt).toContain('LD 20');
    expect(txt).not.toContain('0000');
  });
});

describe('Expanded 52 Guided Labs & 12 Break-Fix Tickets', () => {
  it('validates Phase 1 warm-up, Phase 2 card/line, Phase 4/5, and Option 11C labs', () => {
    expect(LABS.length).toBe(52);
    const seed = createSeedState();
    let study = createStudyState();
    for (const lab of LABS) {
      const res = lab.check(seed, { hasUnsavedChanges: () => false }, study);
      expect(res.ok, lab.id).toBe(false);
    }

    const persist = createPersistence({ storage: createMemoryStorage() });
    const store = createStore(seed);
    let out = '';
    const session = createSession({
      store,
      clock: { now: () => new Date(2026, 11, 27, 12, 0, 0).getTime() },
      write: (t) => { out += t; },
      overlays: OVERLAYS,
      delegateLinked,
      onEdd: (s) => persist.commitEdd(s),
      onCommand(ev) {
        study = recordStudyCommand(study, { ...ev, timeStr: '12:00' });
      },
    });
    session.input('logi admin1\r0000\r');

    // Phase 1 warm-up labs
    session.input('ld 20\rprt\rdnb\r0\r4201\r\r\r\rluvu\r3904\r\r****\r');
    expect(LABS.find((l) => l.id === 'p1-lookup-dn')?.check(store.getState(), persist, study).ok).toBe(true);

    session.input('ld 22\rissp\rslt\r****\r');
    expect(LABS.find((l) => l.id === 'p1-check-licences')?.check(store.getState(), persist, study).ok).toBe(true);

    session.input('ld 32\rstat\rldis 4 0\r****\r');
    expect(LABS.find((l) => l.id === 'p1-audit-ldis')?.check(store.getState(), persist, study).ok).toBe(true);

    // Phase 2 new card + disable/restore + rename + analog + clone labs
    session.input('ld 17\rchg\rcequ\r\r4 0 5 NT8D02\r****\r');
    session.input('ld 32\ridc 4 0 5\rdisi 4 0 2\renlc 4 0 2\r****\r');
    expect(out).toContain('NT8D02GA');
    expect(LABS.find((l) => l.id === 'p2-card-disable-enable')?.check(store.getState(), persist, study).ok).toBe(true);

    session.input('ld 95\rchg\rname\r0\r\r4201\rAlice,Johnson\r\r\r\r****\r');
    session.input('ld 11\rchg\r3904\r4 0 1 1\ryes\rdes ALICJ\r\r****\r');
    session.input('ld 10\rnew\r500\r4 0 3 3\r4D\rBREAK\r0\r\r4105\r\r\r\r\r1\r\r3\r\r\r\r\r\rUNR DTN\r\r\r\r\r\r****\r');
    session.input('ld 11\rcpy 1\r3904\r4 0 2 0\rCONFB\r4 0 2 3\r4213\r****\r');
    expect(LABS.find((l) => l.id === 'p2-clone-set')?.check(store.getState(), persist, study).ok).toBe(true);

    // Phase 4 & 5 labs
    session.input('ld 117\rnew zone 3 4096 BQ 1024 BQ BMG\r****\r');
    expect(LABS.find((l) => l.id === 'p4-new-zone')?.check(store.getState(), persist).ok).toBe(true);

    session.input('ld 97\rchg\rsupl\rV100\r****\r');
    expect(LABS.find((l) => l.id === 'p4-virtual-supl')?.check(store.getState(), persist).ok).toBe(true);

    session.input('ld 90\rnew\r0\rnet\rac1\rspn\r411\r3\ryes\r1\r\r\r****\r');
    expect(LABS.find((l) => l.id === 'p4-esn-spn')?.check(store.getState(), persist).ok).toBe(true);

    session.input('ld 87\rchg\r0\rnctl\r1\r3\r****\r');
    expect(LABS.find((l) => l.id === 'p4-nctl-frl')?.check(store.getState(), persist).ok).toBe(true);

    session.input('ld 18\rchg\rssc\r0000\r\r\r0003 98005550199\r\r****\r');
    expect(LABS.find((l) => l.id === 'p5-speed-call')?.check(store.getState(), persist).ok).toBe(true);

    session.input('ld 23\rnew\racd\r0\r5001\r12\r\r****\rld 57\rnew\rffc\r0\rPRK\r*75\r****\rld 43\redd\r****\r');
    expect(LABS.find((l) => l.id === 'p2-equip-card')?.check(store.getState(), persist).ok).toBe(true);
    expect(LABS.find((l) => l.id === 'p2-rename-cpnd-des')?.check(store.getState(), persist).ok).toBe(true);
    expect(LABS.find((l) => l.id === 'p2-analog-add')?.check(store.getState(), persist).ok).toBe(true);
    expect(LABS.find((l) => l.id === 'p5-acd-ffc')?.check(store.getState(), persist).ok).toBe(true);

    // Day-1 recon, CHGTYP upgrade, core health, security/clock, trunk build, ESN RLB/DGT, customer gate & audits
    session.input('ld 43\rdat\r****\rld 21\rprt\rrdb\r0\r0\r****\r');
    expect(LABS.find((l) => l.id === 'p1-day1-recon')?.check(store.getState(), persist, study).ok).toBe(true);

    session.input('ld 11\rchgtyp\r1120\r96 0 0 1\r1140\ryes\r****\r');
    session.input('ld 2\rttad\r****\rld 30\rloop 4\r****\rld 48\rstat elan\r****\rld 135\rstat health\r****\rld 137\rstat\r****\r');
    expect(LABS.find((l) => l.id === 'p3-health-loop-clock')?.check(store.getState(), persist, study).ok).toBe(true);

    session.input('ld 17\rchg\rpwd\r5\r\r\r****\r');
    session.input('ld 16\rnew\rrdb\r0\r2\rTIE_BAK\rTIE\rYES\rNO\rNO\rIAO\rLIN\rYES\r7002\r1\r1\r****\r');
    session.input('ld 14\rnew\rtie\r4 0 4 4\rTIE_01\r0\r0\r2 1\r1\runr dtn\r****\r');
    session.input('ld 21\rltm\r0\r2\r****\r');
    expect(LABS.find((l) => l.id === 'p4-create-route-trunk')?.check(store.getState(), persist, study).ok).toBe(true);

    session.input('ld 86\rnew\r0\rdgt\r2\r1\r1800\r\rnew\r0\rrlb\r3\r0\r2\r2\r2\r7\r****\r');
    expect(LABS.find((l) => l.id === 'p4-esn-rlb-route')?.check(store.getState(), persist).ok).toBe(true);

    session.input('ld 15\rchg\rftr\r0\r\r\r\rYES\r****\r');
    expect(LABS.find((l) => l.id === 'p5-customer-gate')?.check(store.getState(), persist).ok).toBe(true);

    session.input('ld 81\rcnt\r0\rHFA\r****\rld 83\rlst\r0\rALL\r****\r');
    expect(LABS.find((l) => l.id === 'p5-audit-directory')?.check(store.getState(), persist, study).ok).toBe(true);

    session.input('ld 43\redd\r****\r');
    expect(LABS.find((l) => l.id === 'p2-upgrade-ip-set')?.check(store.getState(), persist).ok).toBe(true);
    expect(LABS.find((l) => l.id === 'p3-tty-lockout-tune')?.check(store.getState(), persist, study).ok).toBe(true);

    // Everyday Helpdesk Playbook labs (33-36)
    session.input('ld 32\rdisu 4 0 1 2\renlu 4 0 1 2\r****\r');
    expect(LABS.find((l) => l.id === 'p2-bounce-phone')?.check(store.getState(), persist, study).ok).toBe(true);

    session.input('ld 11\rchg\r3904\r4 0 1 2\ryes\rkey 1 scn 4201\rno\rkey 2 adl 4 4200\r\r****\rld 43\redd\r****\r');
    expect(LABS.find((l) => l.id === 'p2-exec-assistant')?.check(store.getState(), persist).ok).toBe(true);

    session.input('ld 11\rout\r2616\r4 0 1 5\r****\rld 95\rout\rname\r0\r\r4205\r\r****\rld 43\redd\r****\r');
    expect(LABS.find((l) => l.id === 'p2-offboard-user')?.check(store.getState(), persist).ok).toBe(true);

    session.input('ld 11\rmov\r3904\r4 0 1 3\r4 0 1 7\rmov\r3904\r4 0 1 2\r4 0 1 3\rmov\r3904\r4 0 1 7\r4 0 1 2\r****\rld 43\redd\r****\r');
    expect(LABS.find((l) => l.id === 'p2-desk-swap')?.check(store.getState(), persist).ok).toBe(true);
  });

  it('validates Option 11C labs and Break-Fix Helpdesk Tickets', () => {
    const storage = createMemoryStorage();
    const persist = createPersistence({ storage });
    const { work } = persist.resetToSeed('OPT11C');
    const store = createStore(work);
    const session = createSession({
      store,
      clock: { now: () => new Date(2026, 11, 27, 13, 0, 0).getTime() },
      write: () => {},
      overlays: OVERLAYS,
      delegateLinked,
      onEdd: (s) => persist.commitEdd(s),
    });
    session.input('logi admin1\r0000\r');
    session.input('ld 32\renlu 2 2\r****\rld 43\redd\r****\r');
    expect(LABS.find((l) => l.id === '11c-enable-unit')?.check(store.getState(), persist).ok).toBe(true);

    session.input('ld 11\rnew\r3904\r1 6\rOPT11C\r0\r\r\r\r\r1\r\r5\r\r\r\r\r\rUNR HFA\r\r\r\r\r\r\r\r\r\r\r0 SCR 4260\r\r\r\r****\rld 43\redd\r****\r');
    expect(LABS.find((l) => l.id === '11c-add-set')?.check(store.getState(), persist).ok).toBe(true);

    // Break-Fix Tickets: setup creates failing state, which fails check()
    expect(HELPDESK_TICKETS.length).toBe(12);
    for (const tkt of HELPDESK_TICKETS) {
      const broken = createSeedState();
      tkt.setup(broken);
      expect(tkt.check(broken, { hasUnsavedChanges: () => true }).ok, tkt.id).toBe(false);
    }
    const opt11cBroken = createSeedState('OPT11C');
    const tkt107 = HELPDESK_TICKETS.find((t) => t.id === 'tkt-107');
    expect(tkt107).toBeDefined();
    tkt107?.setup(opt11cBroken);
    expect(tkt107?.check(opt11cBroken, { hasUnsavedChanges: () => true }).ok).toBe(false);
  });
});
