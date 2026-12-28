// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/** @param {number} n */
function pad3(n) {
  return String(n).padStart(3, '0');
}

/**
 * Ensure `dchMonitor` exists on state/draft.
 * @param {PbxState} state
 */
function ensureMon(state) {
  if (!state.dchMonitor) {
    state.dchMonitor = { ttyOut: true, logOut: false, seq: 0, log: [] };
  }
  return state.dchMonitor;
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

    // ── Live ISDN Q.931 / UIPE Message Monitoring (MSGI / MSGO / MON / PLOG) ──
    if (cmd === 'STAT' && obj === 'MON') {
      const mon = state.dchMonitor || { ttyOut: true, logOut: false, seq: 0, log: [] };
      const filterId = arg !== undefined && /^\d+$/.test(arg) ? Number(arg) : null;
      if (arg !== undefined && (filterId === null || !state.hardware.dchannels[filterId])) {
        ctx.print('DCH UNEQ');
        return { fidelity: 'approx' };
      }
      ctx.print('TRACE OUTPUT');
      ctx.print(`DCH LOG : ${mon.logOut ? 'ON' : 'OFF'}`);
      ctx.print(`DCH TTY : ${mon.ttyOut ? 'ON' : 'OFF'}`);
      ctx.print('ACTIVE TRACES');
      const ids = filterId !== null
        ? [filterId]
        : Object.keys(state.hardware.dchannels).map(Number).sort((a, b) => a - b);
      let any = false;
      for (const id of ids) {
        const dch = state.hardware.dchannels[id];
        if (!dch) continue;
        if (filterId !== null || dch.msgi || dch.msgo) {
          any = true;
          const mi = dch.msgi ? 'ENBL' : 'DSBL';
          const mo = dch.msgo ? 'ENBL' : 'DSBL';
          const flt = dch.monFilter && dch.monFilter.length > 0 ? `  MSG: ${dch.monFilter.join(' ')}` : '';
          ctx.print(`DCH ${pad3(id)} : MSGI - ${mi}  MSGO - ${mo}${flt}`);
        }
      }
      if (!any) {
        ctx.print('NONE');
      }
      return { fidelity: 'approx' };
    }

    if ((cmd === 'ENL' || cmd === 'DIS') && obj === 'MON') {
      const target = (arg || 'TTY').toUpperCase();
      if (!['TTY', 'LOG', 'ALL'].includes(target)) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const on = cmd === 'ENL';
      const draft = ctx.draft();
      const mon = ensureMon(draft);
      if (target === 'TTY' || target === 'ALL') mon.ttyOut = on;
      if (target === 'LOG' || target === 'ALL') mon.logOut = on;
      ctx.commit();
      ctx.print(`DCH MON ${target} ${on ? 'ENBL' : 'DSBL'}`);
      return { fidelity: 'approx' };
    }

    if ((cmd === 'ENL' || cmd === 'DIS') && (obj === 'MSGI' || obj === 'MSGO')) {
      if (!arg || !/^\d+$/.test(arg)) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const id = Number(arg);
      if (!state.hardware.dchannels[id]) {
        ctx.print('DCH UNEQ');
        return { fidelity: 'approx' };
      }
      const on = cmd === 'ENL';
      /** @type {string[] | undefined} */
      let msgFilter;
      if (on && parts[3] && parts[3].toUpperCase() === 'MSG' && parts.length > 4) {
        msgFilter = parts.slice(4).map((m) => m.toUpperCase());
      }
      const draft = ctx.draft();
      const dch = draft.hardware.dchannels[id];
      if (obj === 'MSGI') dch.msgi = on;
      else dch.msgo = on;
      if (msgFilter) dch.monFilter = msgFilter;
      else if (!on && !dch.msgi && !dch.msgo) dch.monFilter = [];
      ctx.commit();
      ctx.print(`DCH ${pad3(id)} : ${obj} ${on ? 'ENBL' : 'DSBL'}`);
      return { fidelity: 'approx' };
    }

    if (cmd === 'PLOG' && obj === 'DCH') {
      const mon = state.dchMonitor || { ttyOut: true, logOut: false, seq: 0, log: [] };
      const filterId = arg !== undefined && /^\d+$/.test(arg) ? Number(arg) : null;
      if (arg !== undefined && (filterId === null || !state.hardware.dchannels[filterId])) {
        ctx.print('DCH UNEQ');
        return { fidelity: 'approx' };
      }
      const entries = filterId !== null
        ? mon.log.filter((e) => e.dch === filterId)
        : mon.log;
      if (entries.length === 0) {
        ctx.print('NO DCH TRACE MESSAGES LOGGED');
        return { fidelity: 'approx' };
      }
      for (const entry of entries.slice(-20)) {
        for (const l of entry.lines) {
          ctx.print(l);
        }
      }
      return { fidelity: 'approx' };
    }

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
