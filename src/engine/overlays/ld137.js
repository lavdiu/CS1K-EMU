// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/** @type {OverlayDefinition} */
export const ld137 = {
  id: 137,
  name: 'Core I/O Diagnostic',
  banner: 'CIOD000',
  mode: 'dot',
  fidelity: 'approx',
  execLine(line, ctx) {
    const normalized = line.trim().toUpperCase().replace(/\s+/g, ' ');
    /** @type {PbxState} */
    const state = ctx.state;

    if (normalized === 'STAT') {
      ctx.print('CORE IO: OK');
      ctx.print(`TTY ${String(state.ttyPort.number).padStart(2, '0')}: ENBL`);
      return { fidelity: 'approx' };
    }
    if (normalized === 'STAT ELNK') {
      ctx.print('ELNK 016: ACTIVE  IP 10.0.74.5');
      return { fidelity: 'approx' };
    }
    if (normalized === 'STAT HOST') {
      ctx.print(`HOST ${state.meta.systemName}: CONNECTED  10.10.20.2`);
      return { fidelity: 'approx' };
    }
    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
