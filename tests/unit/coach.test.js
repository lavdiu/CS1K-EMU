// @ts-check
import { describe, expect, it } from 'vitest';
import { createSession } from '../../src/engine/session.js';
import { OVERLAYS, delegateLinked } from '../../src/engine/overlays/index.js';
import { createPersistence } from '../../src/store/persist.js';
import { createStore } from '../../src/store/store.js';
import { coachTip } from '../../src/teach/coach.js';
import { createStudyState, recordStudyCommand } from '../../src/teach/study-log.js';

/**
 * Log in, type a script (`|` is Enter), and return the tip shown afterwards.
 * @param {string} script
 * @param {string} [login]
 */
function tipAfter(script, login = 'logi admin1|0000|') {
  const map = new Map();
  const persistence = createPersistence({
    storage: /** @type {any} */ ({
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => { map.set(k, String(v)); },
      removeItem: (k) => { map.delete(k); },
    }),
  });
  const store = createStore(persistence.resetToSeed().work);
  let study = createStudyState();
  const session = createSession({
    store,
    write: () => {},
    overlays: OVERLAYS,
    delegateLinked,
    onEdd: (s) => persistence.commitEdd(s),
    onCommand: (ev) => { study = recordStudyCommand(study, { ...ev, timeStr: '12:00' }); },
  });
  session.input((login + script).replace(/\|/g, '\r'));
  return coachTip({
    study,
    sessionState: session.getState(),
    unsavedChanges: persistence.hasUnsavedChanges(store.getState()),
  });
}

describe('coach: same message twice', () => {
  it('stays quiet after one message, and speaks after the second', () => {
    expect(tipAfter('ld20|')).toBeNull();
    expect(tipAfter('ld20|ld20|')).toMatchObject({ kind: 'repeat', action: 'LD 20' });
  });

  it.each([
    ['prt|prt|', 'is in LD 20'],
    ['ld 11|prt|prt|', 'cannot print'],
    ['ld 11|new|1140e|1140e|', 'Type only the digits'],
    ['ld 11|new|3904|4 0 1|4 0 1|', 'You typed 3 values'],
    ['ld 11|new|3904|4 0 1 1|4 0 1 1|', 'already in use'],
    ['ld 11|chg|3904|4 0 1 9|4 0 1 9|', 'address is empty'],
    ['ld 11|new|1140|4 0 1 7|4 0 1 7|', 'virtual loop'],
    ['ld 11|new|3904|96 0 0 9|96 0 0 9|', 'Only IP phones'],
    ['ld 11|new|3904|||', 'needs an answer'],
  ])('explains the likely mistake in %s', (script, text) => {
    expect(tipAfter(script)?.text).toContain(text);
  });

  it('does not give phone advice for the same message elsewhere', () => {
    expect(tipAfter('ld 97|chg|supl|v96|chg|supl|v96|')?.text).toContain('There is already something at "v96"');
    expect(tipAfter('ld 11|mov|3904|4 0 1 1|4 0 1 2|4 0 1 2|')?.text).toContain('move only to an empty port');
    expect(tipAfter('ld 20|new|new|', 'logi user1|0000|')?.action).toBe('****, then LOGO');
  });

  it('falls back to the message and prompt help for other codes', () => {
    expect(tipAfter('ld 32|foo|foo|')).toMatchObject({ title: 'NPR003, 2 times' });
  });

  it('stays while the learner asks for help, and after a restart at REQ', () => {
    expect(tipAfter('ld 11|xx|xx|?|*|')?.kind).toBe('repeat');
    expect(tipAfter('ld 11|new|3904|||?|')?.kind).toBe('repeat');
    expect(tipAfter('ld 11|new|3904|4 0 1 1|**|new|3904|4 0 1 1|')?.title).toContain('SCH0127, 2 times');
  });

  it('goes away after a good answer, outside the load, and after work in another load', () => {
    expect(tipAfter('foo|foo|ld 20|')).toBeNull();
    expect(tipAfter('ld 11|xx|xx|new|')).toBeNull();
    expect(tipAfter('ld 32|foo|foo|****|')).toBeNull();
    expect(tipAfter('ld 32|foo|foo|****|ld 32|')).toBeNull();
    expect(tipAfter('foo|foo|logo|logi admin1|0000|')).toBeNull();
  });

  it('never shows a typed password', () => {
    const tip = tipAfter('', 'logi admin1|secret1|logi admin1|secret1|');
    expect(tip?.title).toContain('OVL428');
    expect(JSON.stringify(tip)).not.toContain('secret1');
  });
});

describe('coach: unsaved changes', () => {
  it('reminds at > and warns after LOGO, until the next login', () => {
    expect(tipAfter('ld 32|disu 4 0 1 1|')).toBeNull();
    expect(tipAfter('ld 32|disu 4 0 1 1|****|')?.kind).toBe('unsaved');
    expect(tipAfter('ld 32|disu 4 0 1 1|****|logo||')?.kind).toBe('logout');
    expect(tipAfter('ld 32|disu 4 0 1 1|****|logo|logi admin1|0000|')?.kind).toBe('unsaved');
  });

  it('says nothing once the work is saved', () => {
    expect(tipAfter('ld 32|disu 4 0 1 1|****|ld 43|edd|****|logo|')).toBeNull();
  });
});
