// @ts-check
import { formatTn, parsePriTn, parseTn } from '../tn.js';
import { getDnIndex, getVirtualLoops } from '../../store/rules.js';

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/**
 * @param {PbxState} state
 * @param {string} tn
 */
function isVirtualTn(state, tn) {
  const l = Number(tn.split(' ')[0]);
  return state.hardware.superloops[l]?.kind === 'VIRTUAL';
}

/**
 * @param {PbxState} state
 * @param {string} tn
 */
function printTraceForTn(state, tn, ctx) {
  const term = state.terminals[tn];
  const trunk = state.trunks[tn];
  if (!term && !trunk) {
    ctx.print('UNIT UNEQ');
    return;
  }

  const vtn = isVirtualTn(state, tn);
  const tnPrefix = vtn ? 'VTN' : 'TN';
  const call = (state.activeCalls || []).find((c) => c.origTn === tn || c.termTn === tn);

  if (call) {
    const origTerm = state.terminals[call.origTn];
    const termTerm = state.terminals[call.termTn];
    const origKeyEntry = origTerm
      ? Object.entries(origTerm.keys || {}).find(([, k]) => ['SCR', 'SCN', 'MCR', 'MCN'].includes(k.feat))
      : null;
    const origKeyNum = origKeyEntry ? origKeyEntry[0] : '0';
    const origFeat = origKeyEntry ? origKeyEntry[1].feat : 'DN';
    const origClid = origKeyEntry ? (origKeyEntry[1].clid ?? 0) : 0;
    const origDn = origTerm?.dn || origKeyEntry?.[1].dn || call.dialDn;
    const termKeyEntry = termTerm
      ? Object.entries(termTerm.keys || {}).find(([, k]) => k.dn === call.dialDn)
      : null;
    const termKeyNum = termKeyEntry ? termKeyEntry[0] : '0';

    ctx.print(`ACTIVE ${tnPrefix} ${tn}`);
    ctx.print(`ORIG ${call.origTn} ${origKeyNum} ${origFeat} ${origClid} ${origDn} ${origTerm?.type || 'TRK'}`);
    ctx.print(`TERM ${call.termTn}       ${termKeyNum} ${call.dialDn} ${termTerm?.type || 'TRK'}`);
    ctx.print(`DIAL DN ${call.dialDn}`);
    ctx.print('MAIN PM ESTD');
    ctx.print(`TALKSLOT ORIG ${call.talkslot} TERM ${call.talkslot}`);
    ctx.print('QUEUE NONE');
    return;
  }

  const [lStr, sStr, cStr] = tn.split(' ');
  const l = Number(lStr);
  const superloop = state.hardware.superloops[l];
  const card = superloop?.shelves[Number(sStr)]?.cards[Number(cStr)];
  const parentDsbl = superloop
    ? (!superloop.enabled || (superloop.kind !== 'VIRTUAL' && !card?.enabled))
    : Boolean(state.hardware.dloops[l] && !state.hardware.dloops[l].enabled);

  const rawStatus = term ? term.status : trunk.status;
  const effStatus = parentDsbl ? 'DSBL' : rawStatus;

  if (effStatus === 'DSBL') {
    ctx.print(`DSBL ${tnPrefix} ${tn}`);
  } else {
    ctx.print(`IDLE ${tnPrefix} ${tn}`);
  }
}

/** @type {OverlayDefinition} */
export const ld80 = {
  id: 80,
  name: 'Call Trace',
  banner: 'TRA000',
  mode: 'dot',
  fidelity: 'ntp',
  execLine(line, ctx) {
    const parts = line.trim().split(/\s+/);
    const cmd = parts[0].toUpperCase();
    const args = parts.slice(1);
    /** @type {PbxState} */
    const state = ctx.state;

    if (cmd === 'TRAC') {
      if (args.length === 2) {
        if (!/^\d+$/.test(args[0]) || !/^\d+$/.test(args[1])) {
          ctx.print('SCH0101');
          return { error: 'SCH0101', fidelity: 'approx' };
        }
        if (state.meta.profile === 'OPT11C') {
          const parsedShort = parseTn(args.join(' '), {
            virtualLoops: getVirtualLoops(state),
            profile: 'OPT11C',
          });
          if (parsedShort.ok && state.terminals[parsedShort.canonical]) {
            printTraceForTn(state, parsedShort.canonical, ctx);
            return;
          }
        }
        const cust = Number(args[0]);
        const dn = args[1];
        if (!state.customers[cust]) {
          ctx.print('SCH0152');
          return { error: 'SCH0152', fidelity: 'ntp' };
        }
        const apps = getDnIndex(state)[dn] || [];
        const custApps = apps.filter((a) => state.terminals[a.tn]?.cust === cust);
        if (custApps.length === 0) {
          ctx.print('SCH0231');
          return { error: 'SCH0231', fidelity: 'ntp' };
        }
        const holder = custApps.find((a) => a.marp) || custApps[0];
        printTraceForTn(state, holder.tn, ctx);
        return;
      }

      if (args.length === 4) {
        const parsed = parseTn(args.join(' '), {
          virtualLoops: getVirtualLoops(state),
          profile: state.meta.profile,
        });
        if (!parsed.ok) {
          ctx.print(parsed.code);
          return { error: parsed.code, fidelity: 'ntp' };
        }
        printTraceForTn(state, formatTn(parsed), ctx);
        return;
      }

      ctx.print('SCH0101');
      return { error: 'SCH0101', fidelity: 'approx' };
    }

    if (cmd === 'TRAD') {
      if (args.length !== 2) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const parsed = parsePriTn(args.join(' '), { maxCh: 31 });
      if (!parsed.ok) {
        ctx.print(parsed.code);
        return { error: parsed.code, fidelity: 'ntp' };
      }
      printTraceForTn(state, parsed.canonical, ctx);
      return;
    }

    if (cmd === 'TRIP') {
      if (args.length !== 1) {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const ip = args[0];
      const match = Object.entries(state.terminals).find(([, t]) => t.ip === ip);
      if (!match) {
        ctx.print('UNIT UNEQ');
        return { fidelity: 'approx' };
      }
      printTraceForTn(state, match[0], ctx);
      return;
    }

    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
