// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/** @type {OverlayDefinition} */
export const ld37 = {
  id: 37,
  name: 'Input/Output Diagnostic',
  banner: 'IOD000',
  bannerFidelity: 'capture',
  mode: 'dot',
  fidelity: 'approx',
  execLine(line, ctx) {
    const parts = line.trim().split(/\s+/).filter(Boolean);
    const cmd = (parts[0] || '').toUpperCase();
    const args = parts.slice(1);
    /** @type {PbxState} */
    const state = ctx.state;
    const ports = state.ttyPorts || {
      0: {
        port: state.ttyPort.number,
        type: 'SDI',
        des: 'LOCAL',
        enabled: true,
        userClasses: state.ttyPort.userClasses,
      },
    };

    if (cmd === 'STAT') {
      if (args.length === 0 || (args.length === 1 && args[0].toUpperCase() === 'TTY')) {
        const nums = Object.keys(ports).map(Number).sort((a, b) => a - b);
        for (const n of nums) {
          const p = ports[n];
          const st = p.enabled ? 'ENBL' : 'DSBL';
          ctx.print(`TTY ${String(p.port).padStart(2, ' ')} : ${st}  DES: ${p.des.padEnd(10, ' ')} (${p.type})`);
        }
        return { fidelity: 'approx' };
      }

      const sub = args[0].toUpperCase();
      if (sub === 'TTY' && args.length === 2 && /^\d+$/.test(args[1])) {
        const n = Number(args[1]);
        const p = ports[n];
        if (!p) {
          ctx.print('UNEQ');
          return { fidelity: 'approx' };
        }
        ctx.print(`TTY ${String(p.port).padStart(2, ' ')} : ${p.enabled ? 'ENBL' : 'DSBL'}  DES: ${p.des}  (${p.type})`);
        ctx.print(`USER: ${p.userClasses.join(' ')}`);
        return { fidelity: 'approx' };
      }

      if (sub === 'SDI' || sub === 'IOD') {
        const all = Object.values(ports);
        const enbl = all.filter((p) => p.enabled).length;
        const dsbl = all.length - enbl;
        ctx.print(`IOD/SDI PORTS: ${enbl} ENBL, ${dsbl} DSBL`);
        return { fidelity: 'approx' };
      }

      ctx.print('SCH0101');
      return { error: 'SCH0101', fidelity: 'approx' };
    }

    if (cmd === 'ENL' || cmd === 'DIS') {
      if (args.length !== 2 || args[0].toUpperCase() !== 'TTY' || !/^\d+$/.test(args[1])) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const n = Number(args[1]);
      const p = ports[n];
      if (!p) {
        ctx.print('UNEQ');
        return { fidelity: 'approx' };
      }
      if (cmd === 'DIS' && n === state.ttyPort.number) {
        ctx.print('IOD004');
        return { error: 'IOD004', fidelity: 'approx' };
      }
      const draft = ctx.draft();
      if (!draft.ttyPorts) draft.ttyPorts = structuredClone(ports);
      draft.ttyPorts[n].enabled = cmd === 'ENL';
      ctx.commit();
      ctx.print('OK');
      return { fidelity: 'approx' };
    }

    if (cmd === 'TTY') {
      if (args.length !== 1 || !/^\d+$/.test(args[0])) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const n = Number(args[0]);
      const p = ports[n];
      if (!p) {
        ctx.print('UNEQ');
        return { fidelity: 'approx' };
      }
      if (p.type === 'PTY') {
        ctx.print('IOD006');
        return { error: 'IOD006', fidelity: 'approx' };
      }
      if (!p.enabled) {
        ctx.print(`TTY ${n} : DSBL`);
        return { fidelity: 'approx' };
      }
      ctx.print('ABCDEFGHIJKLM NOPQRSTUVWXYZ 0123456789"#$ %*!&()<>=:,.?');
      ctx.print('OK');
      return { fidelity: 'approx' };
    }

    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
