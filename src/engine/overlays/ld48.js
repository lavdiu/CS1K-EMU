// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 */

/** @type {OverlayDefinition} */
export const ld48 = {
  id: 48,
  name: 'Link Diagnostic',
  banner: 'LNK000',
  mode: 'dot',
  fidelity: 'capture',
  execLine(line, ctx) {
    const normalized = line.trim().toUpperCase().replace(/\s+/g, ' ');
    if (normalized === 'STAT ELAN') {
      ctx.print('');
      ctx.print('SERVER TASK: ENABLED');
      ctx.print('ELAN #: 016');
      ctx.print('APPL_IP_ID: 10 .0 .74 .5 LYR7: ACTIVE EMPTY APPL ACTIVE');
      return;
    }
    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
