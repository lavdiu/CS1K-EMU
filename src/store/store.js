// @ts-check

/**
 * @typedef {import('./schema.js').PbxState} PbxState
 */

/**
 * Create an observable store wrapping a PbxState object.
 * Supports transactional drafts so ** or **** discards uncommitted changes.
 * @param {PbxState} initialState
 */
export function createStore(initialState) {
  /** @type {PbxState} */
  let state = structuredClone(initialState);
  /** @type {Set<(state: PbxState) => void>} */
  const listeners = new Set();

  function notify() {
    for (const fn of listeners) fn(state);
  }

  return {
    /** @returns {PbxState} */
    getState() {
      return state;
    },

    /** @param {PbxState} nextState */
    replaceState(nextState) {
      state = structuredClone(nextState);
      notify();
    },

    /** @returns {PbxState} */
    createDraft() {
      return structuredClone(state);
    },

    /** @param {PbxState} draft */
    commitDraft(draft) {
      state = structuredClone(draft);
      notify();
    },

    /**
     * Run a mutator on a cloned draft; commits only if it returns true or void without throwing.
     * @param {(draft: PbxState) => boolean | void} fn
     */
    transact(fn) {
      const draft = structuredClone(state);
      const res = fn(draft);
      if (res === false) return false;
      state = draft;
      notify();
      return true;
    },

    /**
     * @param {(state: PbxState) => void} fn
     * @returns {() => void}
     */
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
