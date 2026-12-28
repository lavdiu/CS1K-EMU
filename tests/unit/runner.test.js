// @ts-check
import { describe, expect, it } from 'vitest';
import { createSeedState } from '../../src/store/seed.js';
import { createStore } from '../../src/store/store.js';
import { createSession } from '../../src/engine/session.js';

const testOverlay = {
  id: 90,
  name: 'Test Overlay',
  banner: 'TST000',
  mode: /** @type {'prompt'} */ ('prompt'),
  *run(ctx) {
    ctx.banner('TST000');
    const prompts = {
      REQ: { name: 'REQ', colon: true, isReq: true, choices: ['NEW', 'CHG', 'CHGTYP', 'END'], fidelity: 'ntp' },
      DES: { name: 'DES', optional: false, fidelity: 'ntp' },
      OPT: { name: 'OPT', optional: true, defaultValue: 'DEF', fidelity: 'ntp' },
    };
    for (;;) {
      const req = yield ctx.ask(prompts.REQ);
      if (req === 'END') return;
      const des = yield ctx.ask(prompts.DES);
      const opt = yield ctx.ask(prompts.OPT);
      const draft = ctx.draft();
      draft.meta.systemName = `${des}-${opt}`;
      ctx.commit();
      ctx.print(`SAVED ${des} ${opt}`);
    }
  },
};

function createLoggedInSession() {
  const store = createStore(createSeedState());
  let out = '';
  const session = createSession({
    store,
    clock: { now: () => new Date(2026, 11, 27, 10, 0, 0).getTime() },
    write: (t) => { out += t; },
    overlays: { 90: testOverlay },
  });
  session.input('logi admin1\r0000\r');
  out = '';
  return {
    store,
    session,
    takeOut: () => {
      const res = out;
      out = '';
      return res;
    },
  };
}

describe('overlay runner conventions', () => {
  it('supports ?, abbreviations, ambiguous SCH0099, and Enter-for-default', () => {
    const { store, session, takeOut } = createLoggedInSession();
    session.input('ld 90\r');
    expect(takeOut()).toContain('REQ: ');

    session.input('?\r');
    expect(takeOut()).toContain('NEW CHG CHGTYP END');

    // Ambiguous abbreviation CH matches CHG and CHGTYP
    session.input('ch\r');
    expect(takeOut()).toContain('SCH0099 ch : CHG CHGTYP');

    // Unique abbreviation N resolves to NEW
    session.input('n\r');
    expect(takeOut()).toContain('DES  ');

    // Mandatory DES rejects blank Enter with SCH0274
    session.input('\r');
    expect(takeOut()).toContain('SCH0274');

    session.input('ALICE\r');
    expect(takeOut()).toContain('OPT  ');

    // Blank Enter takes defaultValue DEF
    session.input('\r');
    expect(takeOut()).toContain('SAVED ALICE DEF');
    expect(store.getState().meta.systemName).toBe('ALICE-DEF');
  });

  it('supports * re-ask, ** restart at REQ discarding draft, ! shell-out, and **** abort from any prompt', () => {
    const { store, session, takeOut } = createLoggedInSession();
    session.input('ld 90\r');
    takeOut();

    session.input('NEW\r');
    expect(takeOut()).toContain('DES  ');

    // * re-issues DES
    session.input('*\r');
    expect(takeOut()).toContain('DES  ');

    // ! shells out for one loader command and returns to DES
    session.input('!\r');
    expect(takeOut()).toBe('!\r\n>');
    session.input('who\r');
    const shellOut = takeOut();
    expect(shellOut).toContain('TTY 00     90    ADMIN1');
    expect(shellOut).toContain('DES  ');

    // ** drops transaction and returns to REQ
    session.input('**\r');
    expect(takeOut()).toContain('REQ: ');
    expect(store.getState().meta.systemName).toBe('ACME');

    // **** aborts from mid-transaction back to > with OVL000
    session.input('NEW\r');
    takeOut();
    session.input('****\r');
    const abortOut = takeOut();
    expect(abortOut).toContain('OVL000');
    expect(abortOut.endsWith('>')).toBe(true);
    expect(session.getState().phase).toBe('LOADER');
  });
});
