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
 * Count BUSY and DSBL units on a superloop.
 * @param {PbxState} state
 * @param {number} l
 */
function countLoopUnits(state, l) {
  const loop = state.hardware.superloops[l];
  const prefix = `${pad(l, 3)} `;
  let busy = 0;
  let dsbl = 0;
  for (const [tn, term] of Object.entries(state.terminals)) {
    if (!tn.startsWith(prefix)) continue;
    const [, sStr, cStr] = tn.split(' ');
    const card = loop.shelves[Number(sStr)]?.cards[Number(cStr)];
    const eff = !loop.enabled || (loop.kind !== 'VIRTUAL' && !card?.enabled) ? 'DSBL' : term.status;
    if (eff === 'BUSY') busy += 1;
    else if (eff === 'DSBL') dsbl += 1;
  }
  for (const [tn, trk] of Object.entries(state.trunks)) {
    if (!tn.startsWith(prefix)) continue;
    const [, sStr, cStr] = tn.split(' ');
    const card = loop.shelves[Number(sStr)]?.cards[Number(cStr)];
    const eff = !loop.enabled || !card?.enabled ? 'DSBL' : trk.status;
    if (eff === 'BUSY') busy += 1;
    else if (eff === 'DSBL') dsbl += 1;
  }
  return { busy, dsbl };
}

/**
 * Create LD 30 overlay instance with per-session active test tracking.
 * @returns {OverlayDefinition}
 */
export function createLd30() {
  let activeTest = false;
  return {
    id: 30,
    name: 'Network & Signaling Diagnostic',
    banner: 'NWS000',
    mode: 'dot',
    fidelity: 'ntp',
    execLine(line, ctx) {
      const parts = line.trim().split(/\s+/);
      const cmd = parts[0].toUpperCase();
      const args = parts.slice(1);
      /** @type {PbxState} */
      const state = ctx.state;

      if (cmd === 'END') {
        if (!activeTest) {
          ctx.print('NWS002');
          return { error: 'NWS002', fidelity: 'ntp' };
        }
        activeTest = false;
        ctx.print('OK');
        return;
      }

      if (cmd === 'STAT') {
        if (args.length === 0) {
          const loops = Object.values(state.hardware.superloops);
          const enbl = loops.filter((x) => x.enabled).length;
          const dsbl = loops.length - enbl;
          ctx.print(`${enbl} ENBL, ${dsbl} DSBL`);
          return;
        }
        if (args.length === 1 && /^\d+$/.test(args[0])) {
          const l = Number(args[0]);
          const loop = state.hardware.superloops[l];
          if (!loop) {
            ctx.print('UNEQ');
            return;
          }
          if (!loop.enabled) {
            ctx.print('DSBL: RESPONDING');
            return;
          }
          const { busy, dsbl } = countLoopUnits(state, l);
          ctx.print(`${busy} BUSY, ${dsbl} DSBL`);
          return;
        }
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }

      if (cmd === 'LOOP') {
        if (args.length !== 1) {
          ctx.print('SCH0101');
          return { error: 'SCH0101', fidelity: 'approx' };
        }
        if (args[0].toUpperCase() === 'ALL') {
          ctx.print('OK');
          return;
        }
        if (!/^\d+$/.test(args[0])) {
          ctx.print('SCH0101');
          return { error: 'SCH0101', fidelity: 'approx' };
        }
        const l = Number(args[0]);
        if (!state.hardware.superloops[l]) {
          ctx.print('UNEQ');
          return;
        }
        ctx.print('OK');
        return;
      }

      if (cmd === 'SHLF') {
        if (args.length !== 2 || !/^\d+$/.test(args[0]) || !/^\d+$/.test(args[1])) {
          ctx.print('SCH0101');
          return { error: 'SCH0101', fidelity: 'approx' };
        }
        const l = Number(args[0]);
        const s = Number(args[1]);
        if (!state.hardware.superloops[l]?.shelves[s]) {
          ctx.print('UNEQ');
          return;
        }
        ctx.print('OK');
        return;
      }

      if (cmd === 'DISL' || cmd === 'ENLL') {
        if (args.length !== 1 || !/^\d+$/.test(args[0])) {
          ctx.print('SCH0101');
          return { error: 'SCH0101', fidelity: 'approx' };
        }
        const l = Number(args[0]);
        if (!state.hardware.superloops[l]) {
          ctx.print('UNEQ');
          return;
        }
        const draft = ctx.draft();
        draft.hardware.superloops[l].enabled = cmd === 'ENLL';
        ctx.commit();
        return { fidelity: 'approx' };
      }

      if (cmd === 'LDIS' || cmd === 'LENL') {
        const wantEnabled = cmd === 'LENL';
        const matching = Object.keys(state.hardware.superloops)
          .map(Number)
          .sort((a, b) => a - b)
          .filter((l) => state.hardware.superloops[l].enabled === wantEnabled);
        ctx.print(matching.length ? matching.map((l) => pad(l, 3)).join(' ') : 'NONE');
        return { fidelity: 'approx' };
      }

      if (cmd === 'UNTT') {
        if (args.length < 3 || args.length > 4 || args.some((a) => !/^\d+$/.test(a))) {
          ctx.print('SCH0101');
          return { error: 'SCH0101', fidelity: 'approx' };
        }
        const [l, s, c] = args.map(Number);
        const loop = state.hardware.superloops[l];
        const card = loop?.shelves[s]?.cards[c];
        if (!loop || !loop.shelves[s] || (!card && loop.kind !== 'VIRTUAL')) {
          ctx.print('UNEQ');
          return;
        }
        ctx.print('OK');
        return;
      }

      ctx.print('SCH0101');
      return { error: 'SCH0101', fidelity: 'approx' };
    },
  };
}

export const ld30 = createLd30();
