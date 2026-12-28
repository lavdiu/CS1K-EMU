// @ts-check
import { formatPromptLabel, resolveColonChoice } from './prompt.js';
import { formatMemHeader } from './format/header.js';

/**
 * @typedef {import('./prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../store/schema.js').FidelityLevel} FidelityLevel
 */

export const RESTART_TX = Symbol('RESTART_TX');

/**
 * @typedef {Object} OverlayDefinition
 * @property {number} id
 * @property {string} name
 * @property {string} banner
 * @property {'capture' | 'ntp' | 'approx'} [bannerFidelity]
 * @property {'prompt' | 'dot' | 'oam'} mode
 * @property {boolean} [showMemHeader]
 * @property {FidelityLevel} [fidelity]
 * @property {Record<string, PromptSpec>} [prompts]
 * @property {(ctx: any) => Generator<any, void, any>} [run]
 * @property {(line: string, ctx: any) => { exit?: boolean, error?: string, fidelity?: FidelityLevel } | void} [execLine]
 */

/**
 * Create an overlay runner controller that drives one active overlay
 * (either generator-based prompt script or dot/oam command loop).
 *
 * Owns shared CS 1000 conventions once:
 * - `****` aborts from any prompt to `>`
 * - `**` drops current transaction and restarts at `REQ`
 * - `*` re-issues the last prompt
 * - `?` lists valid choices on colon prompts (or OAM help)
 * - `!` shells out to run one loader command at `>` then returns to the same prompt
 * - abbreviations on colon prompts
 * - Enter for default / optional / SCH0274 on mandatory
 *
 * @param {{
 *   overlay: OverlayDefinition,
 *   store: any,
 *   clock: { now: () => number },
 *   onEdd?: (state: any) => any,
 *   delegateLinked?: (req: string, ctx: any) => Generator<any, void, any> | void,
 *   writeLine: (line: string) => void,
 *   writeRaw: (text: string) => void,
 *   onShellCommand: (cmd: string) => void,
 *   onError: (code: string, fidelity?: FidelityLevel) => void,
 *   onStateChange: (patch: any) => void,
 *   onExit: (reason: 'abort' | 'end') => void,
 * }} opts
 */
export function createOverlayRunner(opts) {
  const { overlay, store, clock, onEdd, delegateLinked, writeLine, writeRaw, onShellCommand, onError, onStateChange, onExit } = opts;

  let activeDraft = null;
  let shellOutActive = false;
  let ended = false;

  /** @type {PromptSpec | null} */
  let currentPrompt = null;
  /** @type {Generator<any, void, any> | null} */
  let gen = null;
  let isTxRestart = false;

  function ensureDraft() {
    if (!activeDraft) activeDraft = store.createDraft();
    return activeDraft;
  }

  function discardDraft() {
    activeDraft = null;
  }

  function commitDraft() {
    if (activeDraft) {
      store.commitDraft(activeDraft);
      activeDraft = null;
    }
  }

  /**
   * Set by ctx.approx() or an execLine result when the text just printed is not backed by the
   * reference. Consumed by the next prompt so the side panel can badge it.
   * @type {FidelityLevel | null}
   */
  let pendingOutputFidelity = null;

  /** @param {FidelityLevel | null} [fidelityOverride=null] */
  function emitPromptLabel(fidelityOverride = null) {
    fidelityOverride = fidelityOverride ?? pendingOutputFidelity;
    pendingOutputFidelity = null;
    if (overlay.mode === 'dot') {
      writeRaw('.');
      onStateChange({
        overlay: { id: overlay.id, name: overlay.name, mode: overlay.mode },
        prompt: { name: '.', explain: `ld${String(overlay.id).padStart(2, '0')}.dot` },
        fidelity: fidelityOverride ?? overlay.fidelity ?? 'ntp',
      });
      return;
    }
    if (overlay.mode === 'oam') {
      writeRaw('=> ');
      onStateChange({
        overlay: { id: overlay.id, name: overlay.name, mode: overlay.mode },
        prompt: { name: '=>', explain: 'ld117.prompt' },
        fidelity: fidelityOverride ?? overlay.fidelity ?? 'ntp',
      });
      return;
    }
    if (currentPrompt) {
      writeRaw(formatPromptLabel(currentPrompt));
      onStateChange({
        overlay: { id: overlay.id, name: overlay.name, mode: overlay.mode },
        prompt: {
          name: currentPrompt.name,
          colon: Boolean(currentPrompt.colon),
          choices: currentPrompt.choices,
          explain: currentPrompt.explain,
        },
        tx: activeDraft ? { active: true } : null,
        fidelity: fidelityOverride ?? currentPrompt.fidelity ?? overlay.fidelity ?? 'ntp',
      });
    }
  }

  /** @returns {any} */
  function createCtx() {
    return {
      get state() {
        return activeDraft ?? store.getState();
      },
      now: () => new Date(clock.now() + (store.getState().meta.clockOffsetMs || 0)),
      setClockOffset(offsetMs) {
        const d = ensureDraft();
        d.meta.clockOffsetMs = offsetMs;
        commitDraft();
      },
      commitEdd() {
        const current = activeDraft ?? store.getState();
        if (onEdd) onEdd(current);
      },
      delegateLinked,
      draft: ensureDraft,
      commit: commitDraft,
      discard: discardDraft,
      setError(code, fidelity) {
        onError(code, fidelity);
      },
      /** Mark the output printed since the last prompt as approximated (no reference backing). */
      approx() {
        pendingOutputFidelity = 'approx';
      },
      banner(code) {
        if (!isTxRestart) {
          writeLine(code);
          // Banner names the reference could not verify (LD 87, 95, 97) are badged once.
          if (overlay.bannerFidelity === 'approx') pendingOutputFidelity = 'approx';
        }
      },
      memHeader() {
        if (!isTxRestart) {
          for (const line of formatMemHeader(store.getState())) {
            writeLine(line);
          }
        }
      },
      print(line) {
        writeLine(line);
      },
      printLines(lines) {
        for (const l of lines) writeLine(l);
      },
      ask(spec) {
        return spec;
      },
    };
  }

  function stepGenerator(inputForYield) {
    if (!gen) return;
    let res;
    try {
      res = inputForYield === undefined ? gen.next() : gen.next(inputForYield);
    } catch (err) {
      if (err === RESTART_TX) {
        restartAtReq();
        return;
      }
      throw err;
    }

    if (res.done) {
      // Scripts commit explicitly with ctx.commit(); anything still in the draft is abandoned.
      discardDraft();
      ended = true;
      onExit('end');
      return;
    }

    currentPrompt = /** @type {PromptSpec} */ (res.value);
    isTxRestart = false;
    emitPromptLabel();
  }

  function restartAtReq() {
    discardDraft();
    isTxRestart = true;
    currentPrompt = null;
    if (overlay.run) {
      gen = overlay.run(createCtx());
      stepGenerator(undefined);
    }
  }

  function start() {
    if (overlay.mode === 'dot' || overlay.mode === 'oam') {
      writeLine(overlay.banner);
      emitPromptLabel();
      return;
    }
    if (overlay.run) {
      isTxRestart = false;
      gen = overlay.run(createCtx());
      stepGenerator(undefined);
    }
  }

  /**
   * Handle one complete input line (without trailing CR/LF).
   * @param {string} line
   */
  function handleLine(line) {
    if (ended) return;
    const trimmed = line.trim();

    if (shellOutActive) {
      shellOutActive = false;
      if (trimmed) {
        onShellCommand(trimmed);
      }
      // Single-command shell-out without waiting for a second Enter is approx (reference §2).
      emitPromptLabel('approx');
      return;
    }

    // Universal **** abort from ANY prompt -> exit overlay back to >
    // Exception: LD 17 ADAN prompt saves changes on **** (reference §2).
    if (trimmed === '****') {
      if (currentPrompt && currentPrompt.onAbortSave) {
        commitDraft();
      } else {
        discardDraft();
      }
      ended = true;
      onExit('abort');
      return;
    }

    // Universal ! shell-out -> > for one loader command, then back to same prompt
    if (trimmed === '!') {
      shellOutActive = true;
      writeRaw('>');
      return;
    }

    // Dot or OAM command overlays (30, 32, 43, 117, etc.)
    if (overlay.mode === 'dot' || overlay.mode === 'oam') {
      if (trimmed === '') {
        emitPromptLabel();
        return;
      }
      const res = overlay.execLine ? overlay.execLine(trimmed, createCtx()) : undefined;
      if (res && res.error) {
        onError(res.error, res.fidelity ?? overlay.fidelity ?? 'ntp');
      }
      if (res && res.exit) {
        ended = true;
        onExit('end');
        return;
      }
      emitPromptLabel(res && res.fidelity === 'approx' ? 'approx' : null);
      return;
    }

    // Prompt-driven generator overlay
    if (!currentPrompt) return;

    // ** restarts transaction at REQ
    if (trimmed === '**') {
      if (currentPrompt.isReq) {
        discardDraft();
        emitPromptLabel();
      } else {
        restartAtReq();
      }
      return;
    }

    // * re-issues the last prompt
    if (trimmed === '*') {
      emitPromptLabel();
      return;
    }

    // ? on colon prompts prints valid choices and re-asks
    if (trimmed === '?' && currentPrompt.colon && currentPrompt.choices) {
      writeLine(currentPrompt.choices.join(' '));
      emitPromptLabel();
      return;
    }

    // Bare Enter
    if (trimmed === '') {
      if (currentPrompt.defaultValue !== undefined) {
        stepGenerator(currentPrompt.defaultValue);
        return;
      }
      if (currentPrompt.optional) {
        stepGenerator('');
        return;
      }
      writeLine('SCH0274');
      onError('SCH0274', 'ntp');
      emitPromptLabel();
      return;
    }

    // Colon prompt choice resolution & abbreviations
    if (currentPrompt.colon && currentPrompt.choices) {
      const resolved = resolveColonChoice(trimmed, currentPrompt.choices, {
        allowCount: Boolean(currentPrompt.allowCount),
      });
      if (resolved.ok === false) {
        writeLine(resolved.line);
        onError(resolved.code, currentPrompt.fidelity ?? 'ntp');
        emitPromptLabel();
        return;
      }
      if (currentPrompt.parse) {
        const parsed = currentPrompt.parse(resolved.value, createCtx());
        if (parsed.ok === false) {
          writeLine(parsed.line ?? parsed.code);
          onError(parsed.code, currentPrompt.fidelity ?? 'ntp');
          emitPromptLabel();
          return;
        }
        stepGenerator(parsed.value);
        return;
      }
      stepGenerator(resolved.value);
      return;
    }

    // Non-colon prompt with custom parser/validator
    if (currentPrompt.parse) {
      const parsed = currentPrompt.parse(trimmed, createCtx());
      if (parsed.ok === false) {
        writeLine(parsed.line ?? parsed.code);
        onError(parsed.code, currentPrompt.fidelity ?? 'ntp');
        emitPromptLabel();
        return;
      }
      stepGenerator(parsed.value);
      return;
    }

    stepGenerator(trimmed);
  }

  function getPromptText() {
    if (shellOutActive) return '>';
    if (overlay.mode === 'dot') return '.';
    if (overlay.mode === 'oam') return '=> ';
    return currentPrompt ? formatPromptLabel(currentPrompt) : '';
  }

  return {
    start,
    handleLine,
    isShellOut: () => shellOutActive,
    getPromptSpec: () => currentPrompt,
    getPromptText,
    getOverlayMode: () => overlay.mode,
  };
}
