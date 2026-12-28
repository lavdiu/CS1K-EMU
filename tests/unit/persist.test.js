// @ts-check
import { describe, expect, it } from 'vitest';
import { createPersistence, WORK_KEY, SAVED_KEY } from '../../src/store/persist.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

describe('working vs saved EDD persistence', () => {
  it('discards unsaved changes on reloadFromSaved and keeps changes after commitEdd', () => {
    const storage = createMemoryStorage();
    const persist = createPersistence({ storage });
    const { work } = persist.load();

    expect(persist.hasUnsavedChanges(work)).toBe(false);

    work.meta.systemName = 'CHANGED_IN_RAM';
    persist.saveWork(work);
    expect(persist.hasUnsavedChanges(work)).toBe(true);

    const reloaded = persist.reloadFromSaved();
    expect(reloaded.meta.systemName).toBe('ACME');
    expect(persist.hasUnsavedChanges(reloaded)).toBe(false);

    reloaded.meta.systemName = 'COMMITTED_EDD';
    persist.commitEdd(reloaded);
    expect(persist.hasUnsavedChanges(reloaded)).toBe(false);

    const afterReload = persist.reloadFromSaved();
    expect(afterReload.meta.systemName).toBe('COMMITTED_EDD');
  });

  it('exports and imports JSON backups and recovers from corrupt storage', () => {
    const storage = createMemoryStorage();
    storage.setItem(WORK_KEY, '{corrupt json');
    storage.setItem(SAVED_KEY, '{also bad');
    const persist = createPersistence({ storage });

    const loaded = persist.load();
    expect(loaded.recovered).toBe(true);
    expect(loaded.work.meta.systemName).toBe('ACME');

    loaded.work.meta.systemName = 'EXPORTED';
    const json = persist.exportJson(loaded.work);
    persist.resetToSeed();

    const imported = persist.importJson(json);
    expect(imported).not.toBeNull();
    expect(imported?.work.meta.systemName).toBe('EXPORTED');
  });

  it('notifies listeners on commitEdd and ignores volatile runtime state for unsaved checks and writes', () => {
    let setItemCount = 0;
    const map = new Map();
    const storage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => {
        setItemCount += 1;
        map.set(k, String(v));
      },
      removeItem: (k) => { map.delete(k); },
    };
    const persist = createPersistence({ storage });
    const { work } = persist.load();
    let changeEvents = 0;
    const unsub = persist.onChange(() => { changeEvents += 1; });

    work.meta.systemName = 'PENDING_EDD';
    persist.saveWork(work);
    expect(persist.hasUnsavedChanges(work)).toBe(true);

    persist.commitEdd(work);
    expect(changeEvents).toBe(1);
    expect(persist.hasUnsavedChanges(work)).toBe(false);

    const writesAfterEdd = setItemCount;
    work.dchMonitor = { ttyOut: true, logOut: true, seq: 5, log: [{ id: 1, dch: 12, loop: 12, ch: 1, ref: '0001', dir: 'OUT', msg: 'SETUP', timeStr: '12:00:00', lines: ['SETUP'] }] };
    work.cdr = { seq: 1, records: [{ id: 1, type: 'N', seq: 1, cust: 0, origId: '4200', termId: '4201', dateStr: '01/01', timeStr: '12:00:00', durationStr: '00:00:10', durationSec: 10, dialed: '4201', route: null, raw: 'N 001' }] };
    work.phoneSim = { cfwActive: { '004 0 00 00': '4201' }, mwiCount: { '4200': 2 }, parkedCalls: [] };
    persist.saveWork(work);
    expect(persist.hasUnsavedChanges(work)).toBe(false);
    expect(setItemCount).toBe(writesAfterEdd);
    unsub();
  });
});
