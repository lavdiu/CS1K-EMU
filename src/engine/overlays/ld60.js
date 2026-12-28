// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/** @param {number} n @param {number} w */
function pad(n, w) {
  return String(n).padStart(w, '0');
}

/**
 * Format one T1 channel cell for LD 60 STAT.
 * @param {PbxState} state
 * @param {number} loop
 * @param {number} ch
 */
function formatChanCell(state, loop, ch) {
  const dloop = state.hardware.dloops[loop];
  const chInfo = dloop.channels[ch];
  if (!chInfo) return `CH ${pad(ch, 2)} - UNEQ`;
  if (chInfo.kind === 'DCH') return `CH ${pad(ch, 2)} - DCH ${dloop.dch}`;
  const tn = `${pad(loop, 3)} ${pad(ch, 2)}`;
  const trk = state.trunks[tn];
  const status = !dloop.enabled ? 'DSBL' : chInfo.status;
  const type = trk ? trk.type : 'DID';
  return `CH ${pad(ch, 2)} - ${status.padEnd(4, ' ')} ${type.padEnd(5, ' ')} VOD  *`;
}

/** @type {OverlayDefinition} */
export const ld60 = {
  id: 60,
  name: 'Digital Trunk Diagnostic',
  banner: 'DTI000',
  mode: 'dot',
  fidelity: 'ntp',
  execLine(line, ctx) {
    const parts = line.trim().split(/\s+/);
    const cmd = parts[0].toUpperCase();
    const args = parts.slice(1);
    /** @type {PbxState} */
    const state = ctx.state;

    if (cmd === 'STAT') {
      if (args.length === 0) {
        const nums = Object.keys(state.hardware.dloops).map(Number).sort((a, b) => a - b);
        for (const l of nums) {
          const dl = state.hardware.dloops[l];
          const prefix = dl.kind === 'PRI2' ? 'PRI2 LOOP' : 'PRI* TRK LOOP';
          ctx.print(`${prefix} ${l} - ${dl.enabled ? 'ENBL' : 'DSBL'}`);
        }
        return { fidelity: 'approx' };
      }

      if (!/^\d+$/.test(args[0])) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const l = Number(args[0]);
      const dloop = state.hardware.dloops[l];
      if (!dloop) {
        ctx.print('LOOP UNEQ');
        return { fidelity: 'approx' };
      }

      if (args.length === 1) {
        const dch = state.hardware.dchannels[dloop.dch];
        const alarm = dloop.enabled && (!dch || dch.link === 'EST ACTV') ? 'NO ALARM' : 'RED ALARM';
        const prefix = dloop.kind === 'PRI2' ? 'PRI2 LOOP' : 'PRI* TRK LOOP';
        ctx.print(`${prefix} ${l} - ${dloop.enabled ? 'ENBL' : 'DSBL'}`);
        if (dloop.kind === 'PRI2') {
          ctx.print(`FRAMING: ${dloop.frame || 'CRC4'}  (E1 30B+D)`);
        }
        ctx.print('SERVICE RESTORE: YES');
        ctx.print('YEL ALM PROCESS: YES');
        ctx.print(`ALARM STATUS: ${alarm}`);
        const chans = Object.keys(dloop.channels).map(Number).sort((a, b) => a - b);
        const bearer = chans.filter((c) => dloop.channels[c].kind === 'BEARER');
        for (let i = 0; i < bearer.length; i += 2) {
          const left = formatChanCell(state, l, bearer[i]).padEnd(36, ' ');
          const right = bearer[i + 1] !== undefined ? formatChanCell(state, l, bearer[i + 1]) : '';
          ctx.print(right ? `${left}${right}` : left.trimEnd());
        }
        for (const c of chans.filter((ch) => dloop.channels[ch].kind === 'DCH')) {
          ctx.print(formatChanCell(state, l, c));
        }
        return { fidelity: 'approx' };
      }

      if (args.length === 2 && /^\d+$/.test(args[1])) {
        const ch = Number(args[1]);
        if (!dloop.channels[ch]) {
          ctx.print('UNIT UNEQ');
          return { fidelity: 'approx' };
        }
        ctx.print(formatChanCell(state, l, ch));
        return { fidelity: 'approx' };
      }

      ctx.print('SCH0101');
      return { error: 'SCH0101', fidelity: 'approx' };
    }

    if (cmd === 'LCNT' || cmd === 'RCNT') {
      if (args.length !== 1 || !/^\d+$/.test(args[0])) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const l = Number(args[0]);
      if (!state.hardware.dloops[l]) {
        ctx.print('LOOP UNEQ');
        return { fidelity: 'approx' };
      }
      ctx.print(`${cmd} LOOP ${l}: BPV 0000  CRC 0000  SLIP 0000`);
      return { fidelity: 'approx' };
    }

    if (cmd === 'DISL' || cmd === 'ENLL') {
      if (args.length !== 1 || !/^\d+$/.test(args[0])) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const l = Number(args[0]);
      const dloop = state.hardware.dloops[l];
      if (!dloop) {
        ctx.print('LOOP UNEQ');
        return { fidelity: 'approx' };
      }
      if (cmd === 'DISL') {
        const dch = state.hardware.dchannels[dloop.dch];
        if (dch && dch.app === 'OPER') {
          ctx.print('PRI010');
          return { error: 'PRI010', fidelity: 'ntp' };
        }
        const draft = ctx.draft();
        draft.hardware.dloops[l].enabled = false;
        ctx.commit();
        return;
      }
      const draft = ctx.draft();
      draft.hardware.dloops[l].enabled = true;
      ctx.commit();
      return;
    }

    if (cmd === 'DSCH' || cmd === 'ENCH') {
      if (args.length !== 2 || !/^\d+$/.test(args[0]) || !/^\d+$/.test(args[1])) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const l = Number(args[0]);
      const ch = Number(args[1]);
      const dloop = state.hardware.dloops[l];
      if (!dloop || !dloop.channels[ch]) {
        ctx.print('UNIT UNEQ');
        return { fidelity: 'approx' };
      }
      if (dloop.channels[ch].kind === 'DCH') {
        ctx.print('PRI010');
        return { error: 'PRI010', fidelity: 'ntp' };
      }
      const nextStatus = cmd === 'DSCH' ? 'DSBL' : 'IDLE';
      const draft = ctx.draft();
      draft.hardware.dloops[l].channels[ch].status = nextStatus;
      const tn = `${pad(l, 3)} ${pad(ch, 2)}`;
      if (draft.trunks[tn]) {
        draft.trunks[tn].status = nextStatus;
      }
      ctx.commit();
      return;
    }

    if (cmd === 'SSCK') {
      const cfg = state.clockConfig || {
        pref: 12,
        sref: null,
        mgclk: '004 0 01',
        ccgd: 15,
        ccar: 15,
        ralm: 10,
        lalm: 10,
        slip: 255,
        enabled: true,
        mode: 'LOCKED',
        tracking: 'PCK',
      };
      ctx.print(cfg.enabled ? 'ENBL' : 'DSBL');
      ctx.print(cfg.enabled ? 'CLOCK ACTIVE' : 'CLOCK DISABLED');
      if (cfg.mode === 'FREE RUN') {
        ctx.print('CLOCK CONTROLLER - FREE RUN');
      } else {
        const refLoop = cfg.tracking === 'SCLK' && cfg.sref !== null ? cfg.sref : cfg.pref;
        ctx.print(`CLOCK CONTROLLER - ${cfg.mode} TO LOOP ${refLoop ?? 'NONE'}`);
      }
      ctx.print(`PREF - ${cfg.pref !== null ? cfg.pref : 'NONE'}`);
      ctx.print(`SREF - ${cfg.sref !== null ? cfg.sref : 'NONE'}`);
      ctx.print('AUTO SWREF CLK - ENBL');
      return { fidelity: 'approx' };
    }

    if ((cmd === 'ENL' || cmd === 'DIS') && args[0]?.toUpperCase() === 'CC') {
      const draft = ctx.draft();
      if (!draft.clockConfig) {
        draft.clockConfig = {
          pref: 12,
          sref: null,
          mgclk: '004 0 01',
          ccgd: 15,
          ccar: 15,
          ralm: 10,
          lalm: 10,
          slip: 255,
          enabled: true,
          mode: 'LOCKED',
          tracking: 'PCK',
        };
      }
      draft.clockConfig.enabled = cmd === 'ENL';
      if (cmd === 'DIS') {
        draft.clockConfig.mode = 'FREE RUN';
      } else if (draft.clockConfig.tracking !== 'FRUN') {
        draft.clockConfig.mode = 'LOCKED';
      }
      ctx.commit();
      ctx.print('OK');
      return { fidelity: 'approx' };
    }

    if (cmd === 'TRCK') {
      const target = (args[0] || '').toUpperCase();
      if (!['PCK', 'SCLK', 'FRUN'].includes(target)) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const draft = ctx.draft();
      if (!draft.clockConfig) {
        draft.clockConfig = {
          pref: 12,
          sref: null,
          mgclk: '004 0 01',
          ccgd: 15,
          ccar: 15,
          ralm: 10,
          lalm: 10,
          slip: 255,
          enabled: true,
          mode: 'LOCKED',
          tracking: 'PCK',
        };
      }
      if (target === 'SCLK' && draft.clockConfig.sref === null) {
        ctx.print('SCH0231');
        return { error: 'SCH0231', fidelity: 'approx' };
      }
      draft.clockConfig.tracking = /** @type {'PCK' | 'SCLK' | 'FRUN'} */ (target);
      draft.clockConfig.mode = target === 'FRUN' ? 'FREE RUN' : 'LOCKED';
      ctx.commit();
      ctx.print(`CLOCK TRACKING: ${target}`);
      return { fidelity: 'approx' };
    }

    if (cmd === 'SLFT' || cmd === 'RLBK' || cmd === 'DLBK') {
      if (args.length !== 1 || !/^\d+$/.test(args[0])) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const l = Number(args[0]);
      if (!state.hardware.dloops[l]) {
        ctx.print('LOOP UNEQ');
        return { fidelity: 'approx' };
      }
      ctx.print(`${cmd} LOOP ${l} OK`);
      return { fidelity: 'approx' };
    }

    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
