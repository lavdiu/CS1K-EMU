// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/** @param {number} n */
function pad3(n) {
  return String(n).padStart(3, '0');
}

/** @type {OverlayDefinition} */
export const ld96 = {
  id: 96,
  name: 'D-Channel Diagnostic',
  banner: 'DCH000',
  mode: 'dot',
  fidelity: 'capture',
  execLine(line, ctx) {
    const parts = line.trim().split(/\s+/);
    const cmd = parts[0].toUpperCase();
    const obj = (parts[1] || '').toUpperCase();
    const arg = parts[2];
    /** @type {PbxState} */
    const state = ctx.state;

    if (obj !== 'DCH') {
      ctx.print('SCH0101');
      return { error: 'SCH0101', fidelity: 'approx' };
    }

    if (cmd === 'STAT') {
      const ids = arg !== undefined
        ? (/^\d+$/.test(arg) ? [Number(arg)] : [])
        : Object.keys(state.hardware.dchannels).map(Number).sort((a, b) => a - b);

      if (arg !== undefined && (!/^\d+$/.test(arg) || !state.hardware.dchannels[Number(arg)])) {
        ctx.print('DCH UNEQ');
        return { fidelity: 'approx' };
      }
      for (const id of ids) {
        const dch = state.hardware.dchannels[id];
        if (!dch) continue;
        const autoStr = dch.auto ? ' AUTO' : '';
        ctx.print(`DCH ${pad3(id)} : ${dch.app} ${dch.link}${autoStr} DES :${dch.des}`);
      }
      return;
    }

    if (!arg || !/^\d+$/.test(arg)) {
      ctx.print('SCH0101');
      return { error: 'SCH0101', fidelity: 'approx' };
    }
    const id = Number(arg);
    const existing = state.hardware.dchannels[id];
    if (!existing) {
      ctx.print('DCH UNEQ');
      return { fidelity: 'approx' };
    }

    if (cmd === 'ENL') {
      const draft = ctx.draft();
      draft.hardware.dchannels[id].app = 'OPER';
      ctx.commit();
      return;
    }

    if (cmd === 'DIS') {
      const draft = ctx.draft();
      draft.hardware.dchannels[id].app = 'DSBL';
      draft.hardware.dchannels[id].link = 'RLS';
      ctx.commit();
      return;
    }

    if (cmd === 'EST') {
      const draft = ctx.draft();
      const dch = draft.hardware.dchannels[id];
      const dloop = draft.hardware.dloops[dch.loop];
      if (dch.app !== 'OPER' || (dloop && !dloop.enabled)) {
        dch.link = 'FAIL';
      } else {
        dch.link = 'EST ACTV';
      }
      ctx.commit();
      return;
    }

    if (cmd === 'RLS') {
      const draft = ctx.draft();
      draft.hardware.dchannels[id].link = 'RLS';
      ctx.commit();
      return;
    }

    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
