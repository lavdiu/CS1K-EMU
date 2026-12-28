// @ts-check
import { getMemoryStats } from '../../store/rules.js';

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').CpuHaState} CpuHaState
 */

/**
 * Ensure `cpu` HA state exists.
 * @param {PbxState} state
 * @returns {CpuHaState}
 */
function getCpu(state) {
  return state.cpu || {
    redundant: true,
    activeCpu: 0,
    systemState: 'REDUNDANT',
    diskState: 'REDUNDANT',
    health0: 14,
    health1: 14,
    switchoverCount: 0,
  };
}

/** @type {OverlayDefinition} */
export const ld135 = {
  id: 135,
  name: 'Core Common Equipment Diagnostic',
  banner: 'CCED000',
  mode: 'dot',
  fidelity: 'approx',
  execLine(line, ctx) {
    const normalized = line.trim().toUpperCase().replace(/\s+/g, ' ');
    /** @type {PbxState} */
    const state = ctx.state;
    const cpu = getCpu(state);

    if (normalized === 'STAT CPU') {
      const act = cpu.activeCpu;
      const stby = act === 0 ? 1 : 0;
      const stbyStatus = cpu.systemState === 'SPLIT' ? 'SPLIT' : 'STDBY';
      ctx.print(`CPU ${act}: CP PM - ACTIVE  (PASS -- ENBL)`);
      ctx.print(`CPU ${stby}: CP PM - ${stbyStatus}   (PASS -- ${stbyStatus})`);
      ctx.print(`SYSTEM STATE : ${cpu.systemState}`);
      ctx.print(`DISK STATE   : ${cpu.diskState}`);
      ctx.print(`HEALTH       : CPU 0 = ${cpu.health0}  CPU 1 = ${cpu.health1}`);
      ctx.print(`SYSTEM       : ${state.meta.release}`);
      return { fidelity: 'approx' };
    }

    if (normalized === 'STAT HEALTH') {
      ctx.print(`CPU 0 CP PM HEALTH: ${cpu.health0} (OK)`);
      ctx.print(`CPU 1 CP PM HEALTH: ${cpu.health1} (OK)`);
      ctx.print('FAN/TEMP: NORMAL');
      ctx.print(`SYSTEM STATE: ${cpu.systemState}`);
      return { fidelity: 'approx' };
    }

    if (normalized === 'STAT MEM') {
      const mem = getMemoryStats(state);
      ctx.print(`MEM AVAIL: ${mem.availU}  USED U/P: ${mem.usedU} / ${mem.usedP}  TOT: ${mem.total}`);
      return { fidelity: 'approx' };
    }

    if (normalized === 'SCPU' || normalized === 'SWACT') {
      if (cpu.systemState !== 'REDUNDANT') {
        ctx.print('CCED014');
        return { error: 'CCED014', fidelity: 'approx' };
      }
      const prev = cpu.activeCpu;
      const next = /** @type {0 | 1} */ (prev === 0 ? 1 : 0);
      ctx.update((draft) => {
        if (!draft.cpu) draft.cpu = getCpu(draft);
        draft.cpu.activeCpu = next;
        draft.cpu.switchoverCount = (draft.cpu.switchoverCount || 0) + 1;
        draft.events.push({
          timestamp: ctx.now().toISOString(),
          text: `CCED: CPU switchover complete (CPU ${prev} -> CPU ${next})`,
        });
      });
      ctx.print(`SWITCHING ACTIVE CALL PROCESSOR: CPU ${prev} -> CPU ${next}`);
      ctx.print('ACTIVE CALLS PRESERVED (HITLESS SWITCHOVER)');
      ctx.print(`CPU ${next} IS NOW ACTIVE  (CPU ${prev} STANDBY)`);
      ctx.print('OK');
      return { fidelity: 'approx' };
    }

    if (normalized === 'SPLIT') {
      if (cpu.systemState === 'SPLIT') {
        ctx.print('SYSTEM ALREADY IN SPLIT MODE');
        return { fidelity: 'approx' };
      }
      ctx.update((draft) => {
        if (!draft.cpu) draft.cpu = getCpu(draft);
        draft.cpu.systemState = 'SPLIT';
        draft.cpu.diskState = 'NOT REDUNDANT';
        draft.events.push({
          timestamp: ctx.now().toISOString(),
          text: `CCED: Dual-CPU SPLIT mode entered (Active CPU ${draft.cpu.activeCpu})`,
        });
      });
      ctx.print(`CPU ${cpu.activeCpu === 0 ? 1 : 0} ISOLATED — SYSTEM STATE: SPLIT`);
      ctx.print('DISK STATE: NOT REDUNDANT');
      return { fidelity: 'approx' };
    }

    if (normalized === 'JOIN') {
      if (cpu.systemState === 'REDUNDANT') {
        ctx.print('SYSTEM ALREADY REDUNDANT');
        return { fidelity: 'approx' };
      }
      ctx.update((draft) => {
        if (!draft.cpu) draft.cpu = getCpu(draft);
        draft.cpu.systemState = 'REDUNDANT';
        draft.cpu.diskState = 'REDUNDANT';
        draft.events.push({
          timestamp: ctx.now().toISOString(),
          text: 'CCED: Dual-CPU JOIN complete — SYSTEM REDUNDANT',
        });
      });
      ctx.print('MEMORY SYNCHRONIZATION COMPLETE');
      ctx.print('SYSTEM STATE: REDUNDANT');
      ctx.print('DISK STATE: REDUNDANT');
      return { fidelity: 'approx' };
    }

    if (normalized === 'TEST CPU' || normalized === 'TEST CPU 0' || normalized === 'TEST CPU 1') {
      const target = normalized.endsWith('0') ? '0' : normalized.endsWith('1') ? '1' : '0/1';
      ctx.print(`CPU ${target} SELF-TEST PASSED`);
      ctx.print('HSPIPE: OK  DISK MIRROR: ' + (cpu.diskState === 'REDUNDANT' ? 'OK' : 'SPLIT'));
      return { fidelity: 'approx' };
    }

    if (normalized === 'MIDN') {
      ctx.print('MIDNIGHT ROUTINE EXECUTED');
      ctx.print('CPU 0/1 DIAGNOSTICS: PASS');
      ctx.print('MEMORY AUDIT: OK');
      ctx.print('DATABASE INTEGRITY: OK');
      return { fidelity: 'approx' };
    }

    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
