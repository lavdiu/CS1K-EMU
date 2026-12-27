// @ts-check
import { isIpSetType } from '../../store/rules.js';

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').TerminalEntry} TerminalEntry
 */

/**
 * Match a command token by exact match or unambiguous prefix.
 * @param {string} raw
 * @param {string[]} choices
 * @returns {{ ok: true, value: string } | { ok: false, code: 'SCH0099', line: string }}
 */
function matchToken(raw, choices) {
  const upper = raw.toUpperCase();
  if (choices.includes(upper)) return { ok: true, value: upper };
  const matches = choices.filter((c) => c.startsWith(upper));
  if (matches.length === 1) return { ok: true, value: matches[0] };
  if (matches.length > 1) {
    return { ok: false, code: 'SCH0099', line: `SCH0099 ${raw} : ${matches.slice(0, 3).join(' ')}` };
  }
  return { ok: false, code: 'SCH0099', line: `SCH0099 ${raw}?` };
}

/**
 * Format STIP output rows for a list of [tn, term] entries.
 * Layout fidelity: approx (column alignment lost in reference §9 capture).
 * @param {Array<[string, TerminalEntry]>} entries
 * @param {(line: string) => void} print
 */
function printStipRows(entries, print) {
  print('TN        type HWID   STATUS HOSTIP  SIGNALING IP');
  for (const [tn, term] of entries) {
    const shortTn = tn.split(' ').map((p) => String(Number(p))).join(' ');
    const status = term.registered ? 'REG' : 'UNREG';
    const ip = term.ip || '0.0.0.0';
    const mac = term.mac || '000000000000';
    const typeLabel = term.type.startsWith('200') ? `i${term.type.replace(/P\d$/, '')}` : term.type;
    print(`${shortTn} ${typeLabel} MAC:${mac} ${status} ${ip} 10.10.20.2:5000`);
  }
}

/**
 * Return all IP terminals as [tn, term] pairs sorted by TN.
 * @param {PbxState} state
 * @returns {Array<[string, TerminalEntry]>}
 */
function getIpTerminals(state) {
  return Object.entries(state.terminals)
    .filter(([, t]) => isIpSetType(t.type))
    .sort(([a], [b]) => a.localeCompare(b));
}

const TOP_VERBS = ['?', 'STIP', 'PRT', 'NEW', 'CHG', 'OUT', 'STAT', 'INV'];

const HELP_LINES = [
  'STIP TN|TYPE|ZONE|NODE|TERMIP',
  'PRT DNIP|IPDN|ZONE|HOST|ELNK',
  'NEW|CHG|OUT ZONE',
  'STAT SS|SERV|HOST|IPMG|ISET',
  'INV GENERATE|PRT SETS',
];

/** @type {OverlayDefinition} */
export const ld117 = {
  id: 117,
  name: 'OAM / IP Telephony',
  banner: 'OAM000',
  mode: 'oam',
  fidelity: 'approx',
  execLine(line, ctx) {
    const tokens = line.trim().split(/\s+/);
    /** @type {PbxState} */
    const state = ctx.state;

    const fail99 = (/** @type {string} */ msg) => {
      ctx.print(msg);
      return { error: 'SCH0099', fidelity: /** @type {const} */ ('ntp') };
    };
    const fail105 = () => {
      ctx.print('SCH0105');
      return { error: 'SCH0105', fidelity: /** @type {const} */ ('ntp') };
    };

    if (tokens[0] === '?') {
      ctx.printLines(HELP_LINES);
      return { fidelity: 'ntp' };
    }

    const vRes = matchToken(tokens[0], TOP_VERBS);
    if (!vRes.ok) return fail99(vRes.line);
    const verb = vRes.value;
    const args = tokens.slice(1);

    if (verb === 'STIP') {
      if (args.length < 2) return fail105();
      const objRes = matchToken(args[0], ['TN', 'TYPE', 'ZONE', 'NODE', 'TERMIP']);
      if (!objRes.ok) return fail99(objRes.line);
      const obj = objRes.value;
      const ipTerms = getIpTerminals(state);

      if (obj === 'TN') {
        const tnParts = args.slice(1);
        if (tnParts.some((p) => !/^\d+$/.test(p))) return fail105();
        let l = 0;
        let s = 0;
        let c = 0;
        let u = 0;
        if (tnParts.length === 4) {
          [l, s, c, u] = tnParts.map(Number);
        } else if (tnParts.length === 2) {
          [l, u] = tnParts.map(Number);
        } else {
          return fail105();
        }
        const key = `${String(l).padStart(3, '0')} ${s} ${String(c).padStart(2, '0')} ${String(u).padStart(2, '0')}`;
        const term = state.terminals[key];
        if (!term || !isIpSetType(term.type)) return fail105();
        printStipRows([[key, term]], ctx.print);
        return { fidelity: 'approx' };
      }

      if (obj === 'TYPE') {
        const want = args[1].toUpperCase();
        const matches = ipTerms.filter(([, t]) => t.type.toUpperCase() === want);
        printStipRows(matches, ctx.print);
        return { fidelity: 'approx' };
      }

      if (obj === 'ZONE') {
        if (!/^\d+$/.test(args[1])) return fail105();
        const z = Number(args[1]);
        if (!state.zones[z]) return fail105();
        const matches = ipTerms.filter(([, t]) => t.zone === z);
        printStipRows(matches, ctx.print);
        return { fidelity: 'approx' };
      }

      if (obj === 'NODE') {
        if (!/^\d+$/.test(args[1])) return fail105();
        printStipRows(ipTerms, ctx.print);
        return { fidelity: 'approx' };
      }

      if (obj === 'TERMIP') {
        const ip = args[1];
        const matches = ipTerms.filter(([, t]) => t.ip === ip);
        printStipRows(matches, ctx.print);
        return { fidelity: 'approx' };
      }
    }

    if (verb === 'PRT') {
      if (args.length < 1) return fail105();
      const objRes = matchToken(args[0], ['DNIP', 'IPDN', 'ZONE', 'HOST', 'ELNK']);
      if (!objRes.ok) return fail99(objRes.line);
      const obj = objRes.value;
      const ipTerms = getIpTerminals(state);

      if (obj === 'DNIP') {
        const dn = args[1];
        if (!dn || !/^\d+$/.test(dn)) return fail105();
        const cust = args[2] !== undefined ? Number(args[2]) : 0;
        if (Number.isNaN(cust) || !state.customers[cust]) return fail105();
        ctx.print(`CUST ${String(cust).padStart(2, '0')} DN ${dn}`);
        ctx.print('TN Type Key IP Address Zone Status');
        for (const [tn, term] of ipTerms) {
          if (term.cust !== cust) continue;
          for (const [kStr, kDef] of Object.entries(term.keys || {})) {
            if (kDef.dn !== dn) continue;
            const [l, , , u] = tn.split(' ');
            const shortTn = `${l}-${u}`;
            const typeLabel = term.type.startsWith('200') ? `i${term.type.replace(/P\d$/, '')}` : term.type;
            const zoneStr = String(term.zone ?? 0).padStart(3, '0');
            const status = term.registered ? 'REG' : 'UNREG';
            ctx.print(`${shortTn} ${typeLabel} ${kStr.padStart(2, '0')} ${kDef.feat} ${term.ip || '0.0.0.0'} ${zoneStr} ${status}`);
          }
        }
        return { fidelity: 'approx' };
      }

      if (obj === 'IPDN') {
        const ip = args[1];
        if (!ip) return fail105();
        ctx.print(`IP ${ip}`);
        ctx.print('TN Type Key DN Zone Status');
        for (const [tn, term] of ipTerms) {
          if (term.ip !== ip) continue;
          const kEntry = Object.entries(term.keys || {}).find(([, k]) => Boolean(k.dn));
          const kStr = kEntry ? kEntry[0].padStart(2, '0') : '00';
          const dnStr = kEntry?.[1].dn || '';
          const zoneStr = String(term.zone ?? 0).padStart(3, '0');
          const status = term.registered ? 'REG' : 'UNREG';
          ctx.print(`${tn} ${term.type} ${kStr} ${dnStr} ${zoneStr} ${status}`);
        }
        return { fidelity: 'approx' };
      }

      if (obj === 'ZONE') {
        if (args.length < 2) return fail105();
        if (args[1].toUpperCase() === 'ALL') {
          const ids = Object.keys(state.zones).map(Number).sort((a, b) => a - b);
          for (const id of ids) {
            const z = state.zones[id];
            ctx.print(`ZONE ${String(z.id).padStart(3, '0')} DES ${z.des} INTRA ${z.intraBw} ${z.intraStrategy} INTER ${z.interBw} ${z.interStrategy} INTENT ${z.intent}`);
          }
          return { fidelity: 'approx' };
        }
        if (!/^\d+$/.test(args[1])) return fail105();
        const id = Number(args[1]);
        const z = state.zones[id];
        if (!z) return fail105();
        ctx.print(`ZONE ${String(z.id).padStart(3, '0')} DES ${z.des} INTRA ${z.intraBw} ${z.intraStrategy} INTER ${z.interBw} ${z.interStrategy} INTENT ${z.intent}`);
        return { fidelity: 'approx' };
      }

      if (obj === 'HOST') {
        ctx.print(`HOST ${state.meta.systemName} IP 10.10.20.2 PORT 5000`);
        return { fidelity: 'approx' };
      }

      if (obj === 'ELNK') {
        ctx.print('ELNK 016 IP 10.0.74.5 ACTIVE');
        return { fidelity: 'approx' };
      }
    }

    if (verb === 'NEW' || verb === 'CHG' || verb === 'OUT') {
      if (args.length < 2) return fail105();
      const objRes = matchToken(args[0], ['ZONE']);
      if (!objRes.ok) return fail99(objRes.line);
      if (!/^\d+$/.test(args[1])) return fail105();
      const id = Number(args[1]);
      if (id < 0 || id > 255) return fail105();

      if (verb === 'OUT') {
        if (!state.zones[id]) return fail105();
        const inUse = Object.values(state.terminals).some((t) => t.zone === id);
        if (inUse) return fail105();
        const draft = ctx.draft();
        delete draft.zones[id];
        ctx.commit();
        return { fidelity: 'approx' };
      }

      const existing = state.zones[id];
      if (verb === 'NEW' && existing) return fail105();
      if (verb === 'CHG' && !existing) return fail105();

      const intraBw = args[2] !== undefined ? Number(args[2]) : (existing?.intraBw ?? 10000);
      const intraStrategy = args[3] ? args[3].toUpperCase() : (existing?.intraStrategy ?? 'BQ');
      const interBw = args[4] !== undefined ? Number(args[4]) : (existing?.interBw ?? 2048);
      const interStrategy = args[5] ? args[5].toUpperCase() : (existing?.interStrategy ?? 'BQ');
      const intent = args[6] ? args[6].toUpperCase() : (existing?.intent ?? 'MO');

      if (
        Number.isNaN(intraBw) ||
        Number.isNaN(interBw) ||
        !['BQ', 'BB'].includes(intraStrategy) ||
        !['BQ', 'BB'].includes(interStrategy) ||
        !['MO', 'BMG', 'VTRK'].includes(intent)
      ) {
        return fail105();
      }

      const draft = ctx.draft();
      draft.zones[id] = {
        id,
        des: existing?.des ?? `ZONE_${id}`,
        intraBw,
        intraStrategy,
        interBw,
        interStrategy,
        intent,
      };
      ctx.commit();
      return { fidelity: 'approx' };
    }

    if (verb === 'STAT') {
      if (args.length < 1) return fail105();
      const objRes = matchToken(args[0], ['SS', 'SERV', 'HOST', 'IPMG', 'ISET']);
      if (!objRes.ok) return fail99(objRes.line);
      const obj = objRes.value;
      const ipTerms = getIpTerminals(state);

      if (obj === 'SS') {
        ctx.print('SS 10.10.20.2 : REGISTERED ACTIVE');
        return { fidelity: 'approx' };
      }
      if (obj === 'SERV') {
        const regCount = ipTerms.filter(([, t]) => t.registered).length;
        ctx.print(`SERV TPS: ACTIVE  REGISTERED SETS: ${regCount}`);
        return { fidelity: 'approx' };
      }
      if (obj === 'HOST') {
        ctx.print(`HOST ${state.meta.systemName} 10.10.20.2 : CONNECTED`);
        return { fidelity: 'approx' };
      }
      if (obj === 'IPMG') {
        const superloops = Object.entries(state.hardware.superloops).filter(([, l]) => l.kind === 'IPMG');
        for (const [l, loop] of superloops) {
          ctx.print(`IPMG ${String(l).padStart(3, '0')} 0 : ${loop.enabled ? 'REGISTERED' : 'UNREGISTERED'}`);
        }
        return { fidelity: 'approx' };
      }
      if (obj === 'ISET') {
        if ((args[1] || '').toUpperCase() !== 'ALL') return fail105();
        const reg = ipTerms.filter(([, t]) => t.registered).length;
        const unreg = ipTerms.length - reg;
        ctx.print(`ISET REGISTERED: ${reg}  UNREGISTERED: ${unreg}`);
        printStipRows(ipTerms, ctx.print);
        return { fidelity: 'approx' };
      }
    }

    if (verb === 'INV') {
      if (args.length < 2) return fail105();
      const actRes = matchToken(args[0], ['GENERATE', 'PRT']);
      if (!actRes.ok) return fail99(actRes.line);
      if (args[1].toUpperCase() !== 'SETS') return fail105();
      const ipTerms = getIpTerminals(state);
      if (actRes.value === 'GENERATE') {
        ctx.print(`INVENTORY GENERATED FOR ${ipTerms.length} IP SETS`);
        return { fidelity: 'approx' };
      }
      ctx.print('TN           MODEL   MAC           IP');
      for (const [tn, t] of ipTerms) {
        ctx.print(`${tn}  ${t.type.padEnd(6, ' ')}  ${t.mac || '000000000000'}  ${t.ip || '0.0.0.0'}`);
      }
      return { fidelity: 'approx' };
    }

    return fail105();
  },
};
