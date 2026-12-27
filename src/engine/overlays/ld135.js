// @ts-check
import { getMemoryStats } from '../../store/rules.js';

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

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

    if (normalized === 'STAT CPU') {
      ctx.print('CPU 0: CP PM - ACTIVE');
      ctx.print(`SYSTEM: ${state.meta.release}`);
      return { fidelity: 'approx' };
    }
    if (normalized === 'STAT HEALTH') {
      ctx.print('CP PM HEALTH: OK');
      ctx.print('FAN/TEMP: NORMAL');
      return { fidelity: 'approx' };
    }
    if (normalized === 'STAT MEM') {
      const mem = getMemoryStats(state);
      ctx.print(`MEM AVAIL: ${mem.availU}  USED U/P: ${mem.usedU} / ${mem.usedP}  TOT: ${mem.total}`);
      return { fidelity: 'approx' };
    }
    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
