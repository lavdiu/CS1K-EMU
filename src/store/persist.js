// @ts-check
import { migrateState } from './schema.js';
import { createSeedState } from './seed.js';

/**
 * @typedef {import('./schema.js').PbxState} PbxState
 */

export const WORK_KEY = 'cs1000.work.v1';
export const SAVED_KEY = 'cs1000.saved.v1';
/** The learner's own database while an exercise runs. */
export const STASH_KEY = 'cs1000.stash.v1';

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
  if (copy.dchMonitor) {
    copy.dchMonitor = { ...copy.dchMonitor, log: [] };
  }
  if (copy.cdr) {
    copy.cdr = { seq: copy.cdr.seq || 0, records: [] };
  }
  if (copy.phoneSim) {
    copy.phoneSim = { cfwActive: {}, mwiCount: {}, parkedCalls: [] };
  }
  if (/** @type {any} */ (copy).acdRuntime) {
    /** @type {any} */ (copy).acdRuntime = {
      agents: {},
      queue: [],
      stats: { offered: 0, answered: 0, overflowed: 0, abandoned: 0 },
    };
  }
  if (/** @type {any} */ (copy).sipTrace) {
    /** @type {any} */ (copy).sipTrace = {
      enabled: Boolean(/** @type {any} */ (copy).sipTrace.enabled),
      seq: 0,
      log: [],
    };
  }
  return copy;
}

/**
 * Produce a canonical JSON string for comparing working vs saved databases.
 * Excludes volatile UI/session-clock offsets, event logs, and runtime simulation buffers.
 * @param {PbxState} state
 * @returns {string}
 */
export function canonicalDbFingerprint(state) {
  const cleaned = /** @type {any} */ (stripTransient(state));
  const {
    events: _events,
    activeCalls: _calls,
    dchMonitor: _dchMon,
    cdr: _cdr,
    phoneSim: _phoneSim,
    acdRuntime: _acdRuntime,
    sipTrace: _sipTrace,
    lineFault: _lineFault,
    meta,
    ...rest
  } = cleaned;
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
  /** @type {Set<() => void>} */
  const listeners = new Set();
  /** @type {string | null} */
  let cachedSavedFingerprint = null;
  /** @type {string | null} */
  let cachedWorkFingerprint = null;

  function notify() {
    for (const fn of listeners) fn();
  }

  /** In-memory copy of the stash, for browsers that block or fill up storage. @type {string | null} */
  let memoryStash = null;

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
     * Subscribe to saved-snapshot changes (EDD commit, reload, reset, import).
     * @param {() => void} fn
     * @returns {() => void}
     */
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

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

      cachedSavedFingerprint = canonicalDbFingerprint(saved);
      cachedWorkFingerprint = canonicalDbFingerprint(work);

      return { work, saved, recovered };
    },

    /** @param {PbxState} state */
    saveWork(state) {
      // The line fault is no database change, but it has to survive a page reload.
      const fp = canonicalDbFingerprint(state) + (state.lineFault ? JSON.stringify(state.lineFault) : '');
      if (fp === cachedWorkFingerprint) return;
      cachedWorkFingerprint = fp;
      writeKey(WORK_KEY, stripTransient(state));
    },

    /**
     * Persist working copy as the saved EDD backup.
     * @param {PbxState} state
     * @returns {PbxState}
     */
    commitEdd(state) {
      const copy = structuredClone(state);
      const stripped = stripTransient(copy);
      writeKey(SAVED_KEY, stripped);
      writeKey(WORK_KEY, stripped);
      const fp = canonicalDbFingerprint(stripped);
      cachedSavedFingerprint = fp;
      cachedWorkFingerprint = fp;
      notify();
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
      const fp = canonicalDbFingerprint(saved);
      cachedSavedFingerprint = fp;
      cachedWorkFingerprint = fp;
      notify();
      return work;
    },

    /**
     * Reset both working and saved copies back to seed (optionally specifying system profile).
     * @param {'CS1000E' | 'OPT11C'} [profile]
     * @param {(draft: PbxState) => void} [setup] applied to both copies, e.g. a ticket's fault
     * @returns {{ work: PbxState, saved: PbxState }}
     */
    resetToSeed(profile, setup) {
      const seed = /** @type {any} */ (seedFn)(profile);
      setup?.(seed);
      const saved = structuredClone(seed);
      const work = structuredClone(seed);
      writeKey(SAVED_KEY, saved);
      writeKey(WORK_KEY, work);
      const fp = canonicalDbFingerprint(saved);
      cachedSavedFingerprint = fp;
      cachedWorkFingerprint = fp;
      notify();
      return { work, saved };
    },

    /**
     * Set the working and saved copies aside. Does nothing when something is already set aside,
     * so moving from one exercise to the next keeps the learner's own database.
     * @param {PbxState} workState
     */
    stash(workState) {
      if (memoryStash ?? storage?.getItem(STASH_KEY)) return;
      memoryStash = JSON.stringify({ work: workState, saved: readKey(SAVED_KEY) ?? workState });
      try {
        storage?.setItem(STASH_KEY, memoryStash);
      } catch {
        // Kept in memory for this page.
      }
    },

    /**
     * Bring the set-aside database back.
     * @returns {PbxState | null} the working copy, or null when nothing was set aside
     */
    restoreStash() {
      const raw = memoryStash ?? storage?.getItem(STASH_KEY);
      memoryStash = null;
      if (!raw) return null;
      const restored = this.importJson(raw);
      storage?.removeItem(STASH_KEY);
      return restored?.work ?? null;
    },

    /**
     * @param {PbxState} workState
     * @returns {boolean}
     */
    hasUnsavedChanges(workState) {
      if (cachedSavedFingerprint === null) {
        const saved = readKey(SAVED_KEY);
        if (!saved) return false;
        cachedSavedFingerprint = canonicalDbFingerprint(saved);
      }
      return canonicalDbFingerprint(workState) !== cachedSavedFingerprint;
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
        cachedSavedFingerprint = canonicalDbFingerprint(saved);
        cachedWorkFingerprint = canonicalDbFingerprint(work);
        notify();
        return { work, saved };
      } catch {
        return null;
      }
    },
  };
}
