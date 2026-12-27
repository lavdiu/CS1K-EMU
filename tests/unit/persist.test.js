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
});
