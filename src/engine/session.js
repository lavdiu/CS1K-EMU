// @ts-check
import { lookupError } from './errors.js';
import { createOverlayRunner } from './runner.js';
import { formatCompletionList, resolveTabCompletion } from './complete.js';
import { formatDateDMY, formatDurationHHMM, formatTimeHHMM, formatTimeHMM } from './format/header.js';

/**
 * @typedef {import('../store/schema.js').AccountEntry} AccountEntry
 * @typedef {import('../store/schema.js').FidelityLevel} FidelityLevel
 * @typedef {import('./runner.js').OverlayDefinition} OverlayDefinition
 */

/**
 * @typedef {'IDLE' | 'USERID' | 'PASSWORD' | 'LOCKED' | 'LOADER' | 'OVERLAY'} SessionPhase
 */

/**
 * One submitted terminal line, reported after the switch has processed it.
 * @typedef {Object} CommandEvent
 * @property {string} phase phase the line was typed in
 * @property {number | null} overlayId
 * @property {string | null} promptName
 * @property {string} line
 * @property {boolean} [dbChanged] the line changed the working database
 * @property {string | null} [error] message code the line produced, if any
 *
 * @typedef {{ port: number, name: string, overlay: number }} RemoteUser
 */

/** Inactivity logout in minutes when LD 17 LOUT was never set (reference §1.5). */
const DEFAULT_LOUT_MINUTES = 20;

/**
 * Real loader commands whose output is unverified (reference §1.5). They are accepted without
 * printing anything, and the side panel says they are not simulated.
 */
const UNSIMULATED_LOADER_COMMANDS = ['STAT', 'SEND', 'FORC', 'MON', 'HALT', 'LON', 'LOF'];

/**
 * Create a DOM-free CS 1000 TTY session.
 * Characters come in via `input(chars)` and terminal output goes out via `write(text)`.
 *
 * @param {{
 *   store: any,
 *   clock?: { now: () => number },
 *   write: (text: string) => void,
 *   overlays?: Record<number, OverlayDefinition>,
 *   onEdd?: (state: any) => any,
 *   delegateLinked?: (req: string, ctx: any) => Generator<any, void, any> | void,
 *   onCommand?: (ev: CommandEvent) => void,
 *   lockDurationMs?: number,
 *   tabComplete?: boolean,
 * }} opts
 */
export function createSession(opts) {
  const {
    store,
    write,
    overlays = {},
    onEdd,
    delegateLinked,
    onCommand,
    clock = { now: () => Date.now() },
    lockDurationMs = 60_000,
    tabComplete = false,
  } = opts;

  let tabCompleteEnabled = Boolean(tabComplete);

  /** @type {SessionPhase} */
  let phase = 'IDLE';
  let lineBuffer = '';
  let lastWasCr = false;

  /** @type {AccountEntry | null} */
  let account = null;
  let typedLoginName = '';
  let pendingLoginName = '';
  let failedAttempts = 0;
  let lockedUntilMs = 0;
  let sessionStartMs = 0;
  let idleBannerShown = false;
  let lastActivityMs = 0;
  /** Message code raised while handling the current line. @type {string | null} */
  let lineError = null;
  /** Simulated second technician on another port. @type {RemoteUser | null} */
  let remoteUser = null;

  /** @type {ReturnType<typeof createOverlayRunner> | null} */
  let activeRunner = null;
  /** @type {number | null} */
  let activeOverlayId = null;

  /** @type {any} */
  let uiState = {
    phase: 'IDLE',
    port: store.getState().ttyPort.number,
    account: null,
    overlay: null,
    prompt: null,
    tx: null,
    lastError: null,
    fidelity: 'capture',
    lockRemainingMs: 0,
    remoteUser: null,
  };

  /** @type {Set<(s: any) => void>} */
  const stateListeners = new Set();

  function emitState(patch = {}) {
    uiState = {
      ...uiState,
      ...patch,
      phase,
      port: store.getState().ttyPort.number,
      account: account ? { name: account.name, level: account.level } : null,
      lockRemainingMs: phase === 'LOCKED' ? Math.max(0, lockedUntilMs - clock.now()) : 0,
      remoteUser,
    };
    for (const fn of stateListeners) fn(uiState);
  }

  function currentDate() {
    const offset = store.getState().meta.clockOffsetMs || 0;
    return new Date(clock.now() + offset);
  }

  function writeLine(line = '') {
    write(`${line}\r\n`);
  }

  function setError(code, fidelity = 'ntp', extra = {}) {
    lineError = code;
    const info = lookupError(code);
    emitState({
      lastError: info
        ? { ...info, ...extra }
        : { code, shortText: code, explanation: '', tip: '', fidelity, ...extra },
      fidelity,
    });
  }

  function formatPort2() {
    return String(store.getState().ttyPort.number).padStart(2, '0');
  }

  function writeIdleStatus() {
    const state = store.getState();
    const classes = state.ttyPort.userClasses.join(' ');
    const timeStr = formatTimeHMM(currentDate());
    writeLine(`TTY ${formatPort2()} ${classes} ${timeStr}`);
    writeLine('OVL111 IDLE 0');
    if (remoteUser) {
      writeLine(`OVL111 TTY ${String(remoteUser.port).padStart(2, '0')} ${remoteUser.overlay} ${remoteUser.name}`);
    }
    write('>');
    idleBannerShown = true;
  }

  function isMaskingInput() {
    return phase === 'PASSWORD';
  }

  /** @param {number} port @param {number} overlay @param {string} name */
  function formatWhoLine(port, overlay, name) {
    return ` TTY ${String(port).padStart(2, '0')}  ${String(overlay).padStart(5, ' ')}    ${name}`;
  }

  /**
   * Whether the logged-in account may load an overlay. Accounts without a list may load all.
   * @param {number} num
   */
  function mayLoad(num) {
    return !account?.overlays || account.overlays.includes(num);
  }

  /** Print the logout lines and return the port to idle. */
  function logOut() {
    const now = currentDate();
    const duration = formatDurationHHMM(clock.now() - sessionStartMs);
    writeLine(`TTY #${formatPort2()} LOGGED OUT ${account ? account.name : typedLoginName} ${formatTimeHHMM(now)} ${formatDateDMY(now)}`);
    writeLine(`SESSION DURATION: ${duration}`);
    account = null;
    typedLoginName = '';
    activeRunner = null;
    activeOverlayId = null;
    phase = 'IDLE';
    idleBannerShown = false;
  }

  /**
   * Log the port out after LOUT minutes without input; an unfinished transaction is dropped.
   * LOUT 0 disables it (lab choice). What a real port prints here is unverified, so the normal
   * logout lines are used and flagged as approximated.
   * @returns {boolean} true when the port was logged out
   */
  function checkIdle() {
    if (phase !== 'LOADER' && phase !== 'OVERLAY') return false;
    const minutes = store.getState().ttyPort.loutMinutes ?? DEFAULT_LOUT_MINUTES;
    if (minutes <= 0 || clock.now() - lastActivityMs < minutes * 60_000) return false;
    lineBuffer = '';
    write('\r\n');
    logOut();
    emitState({
      overlay: null,
      prompt: null,
      tx: null,
      fidelity: 'approx',
      lastError: {
        code: 'LOUT',
        shortText: `Logged out after ${minutes} minutes without input.`,
        explanation: 'An idle port logs out by itself, and an unfinished transaction is lost. Changes already in working memory stay there.',
        tip: 'Log in again with LOGI. The limit is LOUT in LD 17, TYPE PWD.',
        fidelity: 'approx',
      },
    });
    return true;
  }

  /**
   * Execute a loader command at the `>` prompt (also used for `!` shell-out).
   * Returns `true` if `>` should be printed after the command.
   * @param {string} rawLine
   * @param {boolean} isShellOut
   * @returns {boolean}
   */
  function runLoaderCommand(rawLine, isShellOut) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      writeLine('OVL000');
      emitState({ lastError: null, fidelity: 'capture' });
      return true;
    }

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toUpperCase();

    if (cmd === 'WHO') {
      writeLine('PORT ID  OVERLAY  NAME       SPRT  MONITOR');
      if (account) {
        writeLine(formatWhoLine(store.getState().ttyPort.number, activeOverlayId ?? 0, account.name));
      }
      if (remoteUser) writeLine(formatWhoLine(remoteUser.port, remoteUser.overlay, remoteUser.name));
      emitState({ lastError: null, fidelity: 'capture' });
      return true;
    }

    if (cmd === 'ERR') {
      const target = parts[1];
      if (!target) {
        writeLine('OVL013');
        setError('OVL013', 'ntp');
        return true;
      }
      const info = lookupError(target);
      if (info) {
        writeLine(`${info.code} ${info.shortText}`);
        emitState({ lastError: info, fidelity: 'approx' });
      } else {
        writeLine(`${target.toUpperCase()}`);
        emitState({ lastError: null, fidelity: 'approx' });
      }
      return true;
    }

    if (UNSIMULATED_LOADER_COMMANDS.includes(cmd)) {
      emitState({
        lastError: {
          code: cmd,
          shortText: 'Real loader command, not simulated here.',
          explanation: `${cmd} exists on a real switch, but no verified example of its output was found, so the lab prints nothing instead of guessing.`,
          tip: 'Simulated loader commands: LD <num>, WHO, ERR <code> and LOGO.',
          fidelity: 'approx',
        },
        fidelity: 'approx',
      });
      return true;
    }

    if (isShellOut) {
      // Only loader inspection commands (WHO / ERR) make sense inside a single-command shell-out.
      writeLine('OVL013');
      setError('OVL013', 'ntp');
      return true;
    }

    if (cmd === 'LOGO') {
      logOut();
      emitState({ overlay: null, prompt: null, tx: null, lastError: null, fidelity: 'capture' });
      return false;
    }

    if (cmd === 'LD') {
      if (parts.length !== 2 || !/^\d+$/.test(parts[1])) {
        writeLine('OVL013');
        setError('OVL013', 'ntp');
        return true;
      }
      const num = Number(parts[1]);
      if (num < 0 || num > 255) {
        writeLine('OVL013');
        setError('OVL013', 'ntp');
        return true;
      }
      const ovlDef = overlays[num];
      if (!ovlDef) {
        const codeStr = String(num).padStart(2, '0');
        writeLine(`OVL003 ${codeStr}`);
        setError('OVL003', 'ntp', {
          unimplementedOverlay: num,
          explanation: `LD ${codeStr} exists on a production CS 1000 switch, but it is not included in this practice lab yet.`,
        });
        return true;
      }

      if (!mayLoad(num)) {
        writeLine('OVL309');
        setError('OVL309', 'ntp');
        return true;
      }
      if (remoteUser && remoteUser.overlay === num) {
        writeLine('OVL429-OVERLAY CONFLICT');
        setError('OVL429', 'ntp');
        return true;
      }

      phase = 'OVERLAY';
      activeOverlayId = num;
      activeRunner = createOverlayRunner({
        overlay: ovlDef,
        store,
        clock,
        onEdd,
        // LD 20 links to LD 11: an account that may not load LD 11 must not reach it that way.
        delegateLinked: mayLoad(11)
          ? delegateLinked
          : (_req, ctx) => {
            ctx.print('OVL309');
            ctx.setError('OVL309', 'approx');
          },
        writeLine,
        writeRaw: write,
        onShellCommand: (shellCmd) => {
          runLoaderCommand(shellCmd, true);
        },
        onError: (code, fidelity) => {
          setError(code, fidelity);
        },
        onStateChange: (patch) => {
          emitState(patch);
        },
        onExit: (reason) => {
          activeRunner = null;
          activeOverlayId = null;
          phase = 'LOADER';
          if (reason === 'abort') {
            writeLine('OVL000');
          }
          write('>');
          emitState({ overlay: null, prompt: null, tx: null, fidelity: 'capture' });
        },
      });
      activeRunner.start();
      return false;
    }

    writeLine('OVL013');
    setError('OVL013', 'ntp');
    return true;
  }

  function startPasswordPrompt(userName) {
    pendingLoginName = userName;
    phase = 'PASSWORD';
    writeLine('PASS?');
    emitState({
      prompt: { name: 'PASS?', explain: 'session.pass' },
      lastError: null,
      fidelity: 'capture',
    });
  }

  /** @param {string} line */
  function handleLine(line) {
    const context = { phase, overlayId: activeOverlayId, promptName: uiState.prompt?.name ?? null, line };
    const before = store.getState();
    lineError = null;
    processLine(line);
    if (onCommand) {
      const after = store.getState();
      const dbChanged = after !== before && JSON.stringify(after) !== JSON.stringify(before);
      onCommand({ ...context, dbChanged, error: lineError });
    }
  }

  /** @param {string} line */
  function processLine(line) {
    const nowMs = clock.now();

    // Check if lockout expired
    if (phase === 'LOCKED' && nowMs >= lockedUntilMs) {
      failedAttempts = 0;
      phase = 'IDLE';
    }

    if (phase === 'LOCKED') {
      writeLine('OVL400');
      write('>');
      setError('OVL400', 'approx');
      return;
    }

    if (phase === 'IDLE') {
      const trimmed = line.trim();
      if (!trimmed) {
        writeIdleStatus();
        emitState({ prompt: { name: 'IDLE', explain: 'session.idle' }, lastError: null, fidelity: 'capture' });
        return;
      }
      const parts = trimmed.split(/\s+/);
      if (parts[0].toUpperCase() === 'LOGI') {
        if (parts.length === 1) {
          phase = 'USERID';
          writeLine('USERID?');
          emitState({ prompt: { name: 'USERID?', explain: 'session.userid' }, fidelity: 'approx' });
          return;
        }
        startPasswordPrompt(parts[1]);
        return;
      }
      if (!idleBannerShown) {
        writeIdleStatus();
      } else {
        writeLine('OVL013');
        write('>');
        setError('OVL013', 'ntp');
      }
      return;
    }

    if (phase === 'USERID') {
      const name = line.trim();
      if (!name) {
        phase = 'IDLE';
        writeIdleStatus();
        return;
      }
      startPasswordPrompt(name);
      return;
    }

    if (phase === 'PASSWORD') {
      const enteredPass = line;
      const state = store.getState();
      const matched = state.accounts.find(
        (acc) => acc.name.toUpperCase() === pendingLoginName.toUpperCase() && acc.password === enteredPass,
      );

      if (!matched) {
        failedAttempts += 1;
        if (failedAttempts >= state.ttyPort.flth) {
          phase = 'LOCKED';
          lockedUntilMs = clock.now() + lockDurationMs;
          writeLine('OVL428');
          writeLine('OVL400');
          write('>');
          setError('OVL400', 'approx');
          return;
        }
        phase = 'IDLE';
        writeLine('OVL428');
        writeIdleStatus();
        setError('OVL428', 'capture');
        return;
      }

      failedAttempts = 0;
      account = matched;
      typedLoginName = pendingLoginName;
      pendingLoginName = '';
      sessionStartMs = clock.now();
      phase = 'LOADER';

      if (state.ttyPort.bannerEnabled) {
        writeLine('PRACTICE LAB TERMINAL - LOCAL TRAINING SESSION ONLY');
      }
      writeLine('OVL111 IDLE 0');
      writeLine('.');
      const now = currentDate();
      writeLine(`TTY #${formatPort2()} LOGGED IN ${matched.name} ${formatTimeHHMM(now)} ${formatDateDMY(now)}`);
      write('>');
      emitState({
        prompt: { name: '>', explain: 'session.loader' },
        lastError: null,
        fidelity: 'capture',
      });
      return;
    }

    if (phase === 'LOADER') {
      const showPrompt = runLoaderCommand(line, false);
      if (showPrompt && phase === 'LOADER') {
        write('>');
      }
      return;
    }

    if (phase === 'OVERLAY' && activeRunner) {
      activeRunner.handleLine(line);
    }
  }

  /**
   * Feed raw terminal input characters (keystrokes or pasted multi-line text).
   * @param {string} chars
   */
  function input(chars) {
    checkIdle();
    lastActivityMs = clock.now();
    for (let i = 0; i < chars.length; i += 1) {
      const ch = chars[i];

      if (ch === '\r') {
        lastWasCr = true;
        write('\r\n');
        const submitted = lineBuffer;
        lineBuffer = '';
        handleLine(submitted);
        continue;
      }

      if (ch === '\n') {
        if (lastWasCr) {
          lastWasCr = false;
          continue;
        }
        write('\r\n');
        const submitted = lineBuffer;
        lineBuffer = '';
        handleLine(submitted);
        continue;
      }

      lastWasCr = false;

      // Backspace or DEL
      if (ch === '\b' || ch === '\x7f') {
        if (lineBuffer.length > 0) {
          lineBuffer = lineBuffer.slice(0, -1);
          if (!isMaskingInput()) {
            write('\b \b');
          }
        }
        continue;
      }

      // Tab-to-complete when enabled (never completes blind password input)
      if (ch === '\t') {
        if (tabCompleteEnabled && !isMaskingInput()) {
          const res = resolveTabCompletion(lineBuffer, {
            phase,
            overlayId: activeOverlayId,
            overlayMode: activeRunner ? activeRunner.getOverlayMode() : null,
            isShellOut: activeRunner ? activeRunner.isShellOut() : false,
            promptSpec: activeRunner ? activeRunner.getPromptSpec() : null,
            overlays,
            accounts: store.getState().accounts || [],
          });
          if (res.action === 'append') {
            lineBuffer = res.nextLine;
            write(res.appended);
          } else if (res.action === 'list') {
            write('\r\n');
            for (const row of formatCompletionList(res.matches)) {
              writeLine(row);
            }
            let promptText = '';
            if (phase === 'LOADER') promptText = '>';
            else if (phase === 'IDLE' && idleBannerShown) promptText = '>';
            else if (phase === 'OVERLAY' && activeRunner) promptText = activeRunner.getPromptText();
            write(promptText + lineBuffer);
          }
        }
        continue;
      }

      // Ignore control characters (arrows/escape sequences) in TTY line mode
      if (ch === '\x1b') {
        // Consume CSI escape sequence if present (e.g. \x1b[A)
        if (chars[i + 1] === '[') {
          i += 2;
          while (i < chars.length && !/[A-Za-z~]/.test(chars[i])) i += 1;
        }
        continue;
      }

      if (ch.charCodeAt(0) < 32) {
        continue;
      }

      lineBuffer += ch;
      if (!isMaskingInput()) {
        write(ch);
      }
    }
  }

  return {
    input,
    checkIdle,
    /** @param {RemoteUser | null} user */
    setRemoteUser(user) {
      remoteUser = user;
      emitState();
    },
    getState: () => uiState,
    /** @param {boolean} enabled */
    setTabComplete(enabled) {
      tabCompleteEnabled = Boolean(enabled);
    },
    isTabCompleteEnabled: () => tabCompleteEnabled,
    clearLock() {
      failedAttempts = 0;
      lockedUntilMs = 0;
      if (phase === 'LOCKED') {
        phase = 'IDLE';
        write('\r\n');
        writeIdleStatus();
        emitState({ lastError: null, fidelity: 'capture' });
      }
    },
    dropToIdle() {
      activeRunner = null;
      activeOverlayId = null;
      account = null;
      typedLoginName = '';
      pendingLoginName = '';
      lineBuffer = '';
      phase = 'IDLE';
      idleBannerShown = false;
      emitState({ overlay: null, prompt: null, tx: null, lastError: null, fidelity: 'capture' });
    },
    /**
     * Inject unsolicited console messages (TIM001, DTA021, XMI001, etc.) into the TTY stream.
     * @param {string[]} lines
     */
    emitUnsolicited(lines) {
      const state = store.getState();
      const canReceive = state.ttyPort.userClasses.some((c) => c === 'MTC' || c === 'BUG');
      const now = currentDate();
      const stamp = `${formatTimeHHMM(now)} ${formatDateDMY(now)}`;
      store.transact((draft) => {
        for (const l of lines) {
          draft.events.unshift({ timestamp: stamp, text: l });
        }
        if (draft.events.length > 50) draft.events.length = 50;
      });
      if (canReceive) {
        write('\r\n');
        for (const l of lines) writeLine(l);
        if (phase === 'LOADER' || (phase === 'IDLE' && idleBannerShown)) {
          write('>');
        }
      }
    },
    /**
     * @param {(s: any) => void} fn
     * @returns {() => void}
     */
    onState(fn) {
      stateListeners.add(fn);
      fn(uiState);
      return () => stateListeners.delete(fn);
    },
  };
}
