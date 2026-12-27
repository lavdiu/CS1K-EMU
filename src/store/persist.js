// @ts-check
import { migrateState } from './schema.js';
import { createSeedState } from './seed.js';

/**
 * @typedef {import('./schema.js').PbxState} PbxState
 */

export const WORK_KEY = 'cs1000.work.v1';
export const SAVED_KEY = 'cs1000.saved.v1';

/**
 * Copy of the state without in-progress calls: a call in the simulator is not a database change,
 * and a set saved as BUSY would stay busy forever after a reload (the call list is not saved).
 * @param {PbxState} state
 * @returns {PbxState}
 */
export function stripTransient(state) {
  const copy = structuredClone(state);
  copy.activeCalls = [];
  for (const group of [copy.terminals, copy.trunks]) {
    for (const unit of Object.values(group ?? {})) {
      if (unit && unit.status === 'BUSY') unit.status = 'IDLE';
    }
  }
  return copy;
}

/**
 * Produce a canonical JSON string for comparing working vs saved databases.
 * Excludes volatile UI/session-clock offsets and event log entries.
 * @param {PbxState} state
 * @returns {string}
 */
export function canonicalDbFingerprint(state) {
  const { events: _events, activeCalls: _calls, meta, ...rest } = stripTransient(state);
  const { clockOffsetMs: _offset, ...stableMeta } = meta;
  return JSON.stringify({ meta: stableMeta, ...rest });
}

/**
 * Create a persistence manager for working copy (RAM) vs saved copy (EDD).
 * @param {{
 *   storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
 *   seedFn?: () => PbxState
 * }} [options]
 */
export function createPersistence(options = {}) {
  const storage = options.storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  const seedFn = options.seedFn ?? createSeedState;

  /**
   * @param {string} key
   * @returns {PbxState | null}
   */
  function readKey(key) {
    if (!storage) return null;
    try {
      const raw = storage.getItem(key);
      if (!raw) return null;
      return migrateState(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  /**
   * @param {string} key
   * @param {PbxState} state
   */
  function writeKey(key, state) {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(state));
    } catch {
      // Storage full or blocked (private mode): keep running from memory rather than
      // throwing out of a store notification and aborting the commit that triggered it.
    }
  }

  return {
    /**
     * Load working and saved states, falling back cleanly to seed if missing/corrupt.
     * @returns {{ work: PbxState, saved: PbxState, recovered: boolean }}
     */
    load() {
      const hadWorkRaw = Boolean(storage?.getItem(WORK_KEY));
      const hadSavedRaw = Boolean(storage?.getItem(SAVED_KEY));
      let work = readKey(WORK_KEY);
      let saved = readKey(SAVED_KEY);
      let recovered = false;

      if ((hadWorkRaw && !work) || (hadSavedRaw && !saved)) {
        recovered = true;
      }

      if (!saved) {
        saved = seedFn();
        writeKey(SAVED_KEY, saved);
      }
      if (!work) {
        work = structuredClone(saved);
        writeKey(WORK_KEY, work);
      }

      return { work, saved, recovered };
    },

    /** @param {PbxState} state */
    saveWork(state) {
      writeKey(WORK_KEY, state);
    },

    /**
     * Persist working copy as the saved EDD backup.
     * @param {PbxState} state
     * @returns {PbxState}
     */
    commitEdd(state) {
      const copy = structuredClone(state);
      writeKey(SAVED_KEY, stripTransient(copy));
      writeKey(WORK_KEY, copy);
      return copy;
    },

    /**
     * Simulated system reload: replace working copy with saved EDD copy.
     * @returns {PbxState}
     */
    reloadFromSaved() {
      const saved = readKey(SAVED_KEY) ?? seedFn();
      const work = structuredClone(saved);
      writeKey(SAVED_KEY, saved);
      writeKey(WORK_KEY, work);
      return work;
    },

    /**
     * Reset both working and saved copies back to seed (optionally specifying system profile).
     * @param {'CS1000E' | 'OPT11C'} [profile]
     * @returns {{ work: PbxState, saved: PbxState }}
     */
    resetToSeed(profile) {
      const seed = /** @type {any} */ (seedFn)(profile);
      const saved = structuredClone(seed);
      const work = structuredClone(seed);
      writeKey(SAVED_KEY, saved);
      writeKey(WORK_KEY, work);
      return { work, saved };
    },

    /**
     * @param {PbxState} workState
     * @returns {boolean}
     */
    hasUnsavedChanges(workState) {
      const saved = readKey(SAVED_KEY);
      if (!saved) return false;
      return canonicalDbFingerprint(workState) !== canonicalDbFingerprint(saved);
    },

    /**
     * Export working and saved state as JSON.
     * @param {PbxState} workState
     * @returns {string}
     */
    exportJson(workState) {
      const saved = readKey(SAVED_KEY) ?? structuredClone(workState);
      return JSON.stringify(
        {
          format: 'pbx-practice-lab-backup',
          schemaVersion: workState.meta.schemaVersion,
          exportedAt: new Date().toISOString(),
          work: workState,
          saved,
        },
        null,
        2,
      );
    },

    /**
     * Import a JSON export string into storage.
     * @param {string} jsonText
     * @returns {{ work: PbxState, saved: PbxState } | null}
     */
    importJson(jsonText) {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || typeof parsed !== 'object') return null;
        const work = migrateState(parsed.work);
        const saved = migrateState(parsed.saved ?? parsed.work);
        if (!work || !saved) return null;
        writeKey(WORK_KEY, work);
        writeKey(SAVED_KEY, saved);
        return { work, saved };
      } catch {
        return null;
      }
    },
  };
}
