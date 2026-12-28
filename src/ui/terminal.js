// @ts-check
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';

/**
 * Create the xterm.js terminal pane.
 * Plain monospace on a dark ground (no CRT glow or scanlines).
 *
 * @param {{
 *   container: HTMLElement,
 *   onInput: (chars: string) => void,
 * }} opts
 */
export function createTerminalView({ container, onInput }) {
  const term = new Terminal({
    cursorBlink: true,
    cursorStyle: 'block',
    fontFamily: "'Cascadia Mono', 'Consolas', 'Courier New', monospace",
    fontSize: 14,
    lineHeight: 1.25,
    scrollback: 2000,
    convertEol: false,
    theme: {
      background: '#0d1117',
      foreground: '#e2e8f0',
      cursor: '#e2e8f0',
      selectionBackground: 'rgba(78, 161, 255, 0.3)',
    },
  });

  const fitAddon = new FitAddon();
  term.loadAddon(fitAddon);
  term.open(container);
  fitAddon.fit();

  /** @type {'instant' | '9600'} */
  let pacing = 'instant';
  let tabCompleteEnabled = true;
  let writeQueue = '';
  let timerId = null;

  function flushQueueChunk() {
    if (!writeQueue.length) {
      timerId = null;
      return;
    }
    // ~9600 bps ~= 960 chars/sec -> ~16 chars per 16ms tick
    const chunk = writeQueue.slice(0, 16);
    writeQueue = writeQueue.slice(16);
    term.write(chunk);
    timerId = window.setTimeout(flushQueueChunk, 16);
  }

  /** @param {string} text */
  function write(text) {
    if (pacing === 'instant') {
      term.write(text);
      return;
    }
    writeQueue += text;
    if (timerId === null) {
      flushQueueChunk();
    }
  }

  term.attachCustomKeyEventHandler((ev) => {
    if (
      tabCompleteEnabled &&
      ev.type === 'keydown' &&
      ev.key === 'Tab' &&
      !ev.shiftKey &&
      !ev.ctrlKey &&
      !ev.altKey &&
      !ev.metaKey
    ) {
      ev.preventDefault();
      onInput('\t');
      return false;
    }
    return true;
  });

  const dataDisposable = term.onData((data) => {
    onInput(data);
  });

  const resizeObserver = new ResizeObserver(() => {
    fitAddon.fit();
  });
  resizeObserver.observe(container);

  return {
    write,
    focus: () => term.focus(),
    clear: () => {
      writeQueue = '';
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      // reset(), not clear(): clear() keeps the current line, leaving a stale prompt on screen.
      term.reset();
    },
    /** @param {'instant' | '9600'} mode */
    setPacing(mode) {
      pacing = mode;
      if (mode === 'instant' && writeQueue.length > 0) {
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
        term.write(writeQueue);
        writeQueue = '';
      }
    },
    /** @param {boolean} enabled */
    setTabComplete(enabled) {
      tabCompleteEnabled = Boolean(enabled);
    },
    dispose() {
      dataDisposable.dispose();
      resizeObserver.disconnect();
      if (timerId !== null) clearTimeout(timerId);
      term.dispose();
    },
  };
}
