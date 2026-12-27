// @ts-check
import { describe, expect, it } from 'vitest';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import { LABS } from '../../src/teach/labs/labs.js';
import { OVERLAY_DOCS, resolvePromptDoc } from '../../src/teach/explain/overlays.js';
import { TUTORIAL_LESSONS, WALKTHROUGH_SCRIPTS } from '../../src/teach/guide/tutorials.js';

describe('Guide tutorials, walkthroughs, and prompt docs', () => {
  it('provides overlay docs for all 30 registered overlays and Phase 5 prompt docs', () => {
    for (const id of Object.keys(OVERLAYS)) {
      expect(OVERLAY_DOCS[Number(id)]).toBeDefined();
    }
    expect(resolvePromptDoc('ld18.req', 18, 'REQ')).not.toBeNull();
    expect(resolvePromptDoc('ld23.acdn', 23, 'ACDN')).not.toBeNull();
    expect(resolvePromptDoc('ld57.code', 57, 'CODE')).not.toBeNull();
    expect(resolvePromptDoc('ld81.feat', 81, 'FEAT')).not.toBeNull();
    expect(resolvePromptDoc('ld83.type', 83, 'TYPE')).not.toBeNull();
  });

  it('replays every walkthrough script cleanly through session without throwing', () => {
    expect(TUTORIAL_LESSONS.length).toBe(6);
    for (const wt of WALKTHROUGH_SCRIPTS) {
      const store = createStore(createSeedState());
      let out = '';
      const session = createSession({
        store,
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
    }
  });
});

describe('Expanded 18 Guided Labs (Phases 2-5)', () => {
  it('includes 18 labs and validates Phase 4 & 5 completion checks', () => {
    expect(LABS.length).toBe(18);
    const seed = createSeedState();
    for (const lab of LABS) {
      const res = lab.check(seed, { hasUnsavedChanges: () => false });
      expect(res.ok).toBe(false);
    }

    const store = createStore(seed);
    const session = createSession({
      store,
      clock: { now: () => new Date(2026, 11, 27, 12, 0, 0).getTime() },
      write: () => {},
      overlays: OVERLAYS,
      delegateLinked,
    });
    session.input('logi admin1\r0000\r');

    // Lab 13: New Zone 3 in LD 117
    session.input('ld 117\rnew zone 3 4096 BQ 1024 BQ BMG\r****\r');
    expect(LABS.find((l) => l.id === 'p4-new-zone')?.check(store.getState()).ok).toBe(true);

    // Lab 14: Virtual Superloop 100 in LD 97
    session.input('ld 97\rchg\rsupl\rV100\r****\r');
    expect(LABS.find((l) => l.id === 'p4-virtual-supl')?.check(store.getState()).ok).toBe(true);

    // Lab 15: SPN 411 -> RLI 1 in LD 90
    session.input('ld 90\rnew\r0\rnet\rac1\rspn\r411\r3\ryes\r1\r\r\r****\r');
    expect(LABS.find((l) => l.id === 'p4-esn-spn')?.check(store.getState()).ok).toBe(true);

    // Lab 16: NCOS 1 -> FRL 3 in LD 87
    session.input('ld 87\rchg\r0\rnctl\r1\r3\r****\r');
    expect(LABS.find((l) => l.id === 'p4-nctl-frl')?.check(store.getState()).ok).toBe(true);

    // Lab 17: Speed call 0003 in LD 18
    session.input('ld 18\rchg\rssc\r0000\r\r\r0003 98005550199\r\r****\r');
    expect(LABS.find((l) => l.id === 'p5-speed-call')?.check(store.getState()).ok).toBe(true);

    // Lab 18: ACD 5001 in LD 23 + FFC PRK *75 in LD 57
    session.input('ld 23\rnew\racd\r0\r5001\r12\r\r****\rld 57\rnew\rffc\r0\rPRK\r*75\r****\r');
    expect(LABS.find((l) => l.id === 'p5-acd-ffc')?.check(store.getState()).ok).toBe(true);
  });
});
