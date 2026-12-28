// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/** @type {OverlayDefinition} */
export const ld45 = {
  id: 45,
  name: 'Background Signaling & Switching Diagnostic',
  banner: 'BSD000',
  bannerFidelity: 'ntp',
  mode: 'dot',
  fidelity: 'approx',
  execLine(line, ctx) {
    const parts = line.trim().split(/\s+/).filter(Boolean);
    const cmd = (parts[0] || '').toUpperCase();
    const args = parts.slice(1);
    /** @type {PbxState} */
    const state = ctx.state;
    const diag = state.diagnostics || { bsdEnabled: true, lastAudit: 'AUD000' };

    if (cmd === 'STAT') {
      if (args.length === 0) {
        const loops = Object.entries(state.hardware.superloops).sort(([a], [b]) => Number(a) - Number(b));
        const enbl = loops.filter(([, l]) => l.enabled).length;
        const dsbl = loops.length - enbl;
        ctx.print(`BSD SCHEDULE: ${diag.bsdEnabled ? 'ENBL' : 'DSBL'}`);
        ctx.print(`SUPERLOOPS: ${enbl} ENBL, ${dsbl} DSBL`);
        ctx.print(`LAST AUDIT: ${diag.lastAudit || 'AUD000'}`);
        return { fidelity: 'approx' };
      }
      if (args.length === 1 && /^\d+$/.test(args[0])) {
        const l = Number(args[0]);
        const loop = state.hardware.superloops[l];
        if (!loop) {
          ctx.print('UNEQ');
          return { fidelity: 'approx' };
        }
        ctx.print(`LOOP ${String(l).padStart(3, '0')} (${loop.kind}) : ${loop.enabled ? 'ENBL - SIGNALING OK' : 'DSBL'}`);
        return { fidelity: 'approx' };
      }
      ctx.print('SCH0101');
      return { error: 'SCH0101', fidelity: 'approx' };
    }

    if (cmd === 'ENL' || cmd === 'DIS') {
      if (args.length > 0) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const draft = ctx.draft();
      if (!draft.diagnostics) draft.diagnostics = { bsdEnabled: true, lastAudit: 'AUD000' };
      draft.diagnostics.bsdEnabled = cmd === 'ENL';
      ctx.commit();
      ctx.print(`BSD ${cmd === 'ENL' ? 'ENBL' : 'DSBL'}`);
      return { fidelity: 'approx' };
    }

    if (cmd === 'TEST' || cmd === 'LOOP') {
      if (args.length === 0 || (args.length === 1 && args[0].toUpperCase() === 'ALL')) {
        ctx.print('INTERLOOP TEST START');
        const loops = Object.entries(state.hardware.superloops).sort(([a], [b]) => Number(a) - Number(b));
        let faults = 0;
        for (const [lStr, loop] of loops) {
          if (!loop.enabled) {
            ctx.print(`BSD202 LOOP ${lStr.padStart(3, '0')} DSBL`);
            faults += 1;
          }
        }
        ctx.print(faults === 0 ? 'BSD000 OK' : `BSD TEST COMPLETE: ${faults} FAULT(S)`);
        return { fidelity: 'approx' };
      }
      if (args.length === 1 && /^\d+$/.test(args[0])) {
        const l = Number(args[0]);
        const loop = state.hardware.superloops[l];
        if (!loop) {
          ctx.print('UNEQ');
          return { fidelity: 'approx' };
        }
        ctx.print('INTERLOOP TEST START');
        ctx.print(loop.enabled ? `LOOP ${String(l).padStart(3, '0')} OK` : `BSD202 LOOP ${String(l).padStart(3, '0')} DSBL`);
        return { fidelity: 'approx' };
      }
      ctx.print('SCH0101');
      return { error: 'SCH0101', fidelity: 'approx' };
    }

    if (cmd === 'AUD') {
      const draft = ctx.draft();
      if (!draft.diagnostics) draft.diagnostics = { bsdEnabled: true, lastAudit: 'AUD000' };
      draft.diagnostics.lastAudit = 'AUD000';
      ctx.commit();
      ctx.print('AUD000');
      return { fidelity: 'approx' };
    }

    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
