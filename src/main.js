// @ts-check
import { h, render } from 'preact';
import { createPersistence } from './store/persist.js';
import { createStore } from './store/store.js';
import { createSession } from './engine/session.js';
import { OVERLAYS, delegateLinked } from './engine/overlays/index.js';
import { App } from './ui/App.jsx';
import './ui/styles.css';

const persistence = createPersistence();
const loaded = persistence.load();
const store = createStore(loaded.work);

/** @type {((text: string) => void) | null} */
let activeWriter = null;
let pendingOutput = '';
/** @type {Set<(ev: { phase: string, overlayId: number | null, promptName: string | null, line: string }) => void>} */
const commandListeners = new Set();

const session = Object.assign(
  createSession({
    store,
    write(text) {
      if (activeWriter) {
        activeWriter(text);
      } else {
        pendingOutput += text;
      }
    },
    overlays: OVERLAYS,
    delegateLinked,
    onEdd(state) {
      return persistence.commitEdd(state);
    },
    onCommand(ev) {
      for (const fn of commandListeners) fn(ev);
    },
  }),
  {
    /** @param {(text: string) => void} fn */
    attachWriter(fn) {
      activeWriter = fn;
      if (pendingOutput) {
        fn(pendingOutput);
        pendingOutput = '';
      }
    },
    /** @param {(ev: { phase: string, overlayId: number | null, promptName: string | null, line: string }) => void} fn */
    onCommand(fn) {
      commandListeners.add(fn);
      return () => commandListeners.delete(fn);
    },
  },
);

render(
  h(App, {
    store,
    persistence,
    session,
    initialRecovered: loaded.recovered,
  }),
  /** @type {HTMLElement} */ (document.getElementById('app')),
);
