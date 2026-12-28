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

const TOP_VERBS = ['?', 'STIP', 'PRT', 'NEW', 'CHG', 'OUT', 'STAT', 'INV', 'ENL', 'DIS', 'PLOG'];

const HELP_LINES = [
  'STIP TN|TYPE|ZONE|NODE|TERMIP',
  'PRT DNIP|IPDN|ZONE|HOST|ELNK|SIP',
  'NEW|CHG|OUT ZONE|SIP',
  'STAT SS|SERV|HOST|IPMG|ISET|SIP',
  'ENL|DIS SIP <id>|SIPT',
  'PLOG SIP',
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
      const objRes = matchToken(args[0], ['DNIP', 'IPDN', 'ZONE', 'HOST', 'ELNK', 'SIP']);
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

      if (obj === 'SIP') {
        const trunks = state.sipTrunks || {};
        const target = (args[1] || 'ALL').toUpperCase();
        const list = target === 'ALL'
          ? Object.values(trunks).sort((a, b) => a.id.localeCompare(b.id))
          : (trunks[target] ? [trunks[target]] : []);
        if (target !== 'ALL' && list.length === 0) return fail105();
        ctx.print('ID     DES           HOST:PORT            PROTO  ROUT  STATE');
        for (const s of list) {
          const hp = `${s.host}:${s.port}`;
          const st = `${s.enabled ? 'ENBL' : 'DSBL'} ${s.registered ? 'REG' : 'UNREG'}`;
          ctx.print(`${s.id.padEnd(6, ' ')} ${s.des.padEnd(13, ' ')} ${hp.padEnd(20, ' ')} ${s.transport.padEnd(6, ' ')} ${String(s.route).padStart(4, ' ')}  ${st}`);
        }
        return { fidelity: 'approx' };
      }
    }

    if (verb === 'NEW' || verb === 'CHG' || verb === 'OUT') {
      if (args.length < 2) return fail105();
      const objRes = matchToken(args[0], ['ZONE', 'SIP']);
      if (!objRes.ok) return fail99(objRes.line);

      if (objRes.value === 'SIP') {
        const sipId = args[1].toUpperCase();
        if (!/^[A-Z0-9_-]{2,12}$/.test(sipId)) return fail105();
        const existingSip = state.sipTrunks?.[sipId];

        if (verb === 'OUT') {
          if (!existingSip) return fail105();
          const draft = ctx.draft();
          if (draft.sipTrunks) delete draft.sipTrunks[sipId];
          ctx.commit();
          return { fidelity: 'approx' };
        }
        if (verb === 'NEW' && existingSip) return fail105();
        if (verb === 'CHG' && !existingSip) return fail105();

        const host = args[2] || existingSip?.host;
        if (!host) return fail105();
        const port = args[3] !== undefined ? Number(args[3]) : (existingSip?.port ?? 5060);
        const transport = /** @type {'UDP' | 'TCP' | 'TLS'} */ ((args[4] || existingSip?.transport || 'UDP').toUpperCase());
        const route = args[5] !== undefined ? Number(args[5]) : (existingSip?.route ?? 10);
        if (Number.isNaN(port) || port < 1 || port > 65535) return fail105();
        if (!['UDP', 'TCP', 'TLS'].includes(transport)) return fail105();
        if (Number.isNaN(route) || route < 0 || route > 511) return fail105();

        const draft = ctx.draft();
        if (!draft.sipTrunks) draft.sipTrunks = {};
        draft.sipTrunks[sipId] = {
          id: sipId,
          des: existingSip?.des ?? sipId,
          host,
          port,
          transport,
          route,
          enabled: existingSip?.enabled ?? true,
          registered: existingSip?.registered ?? true,
          nrsDomain: existingSip?.nrsDomain ?? 'pbx.acme.local',
        };
        ctx.commit();
        ctx.print(`SIP ${sipId} ${host}:${port} ${transport} ROUT ${route} ${draft.sipTrunks[sipId].enabled ? 'ENBL' : 'DSBL'}`);
        return { fidelity: 'approx' };
      }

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
      const objRes = matchToken(args[0], ['SS', 'SERV', 'HOST', 'IPMG', 'ISET', 'SIP']);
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
      if (obj === 'SIP') {
        const trunks = Object.values(state.sipTrunks || {});
        const regCount = trunks.filter((s) => s.enabled && s.registered).length;
        ctx.print(`NRS DOMAIN: pbx.acme.local  SIP GATEWAY: ACTIVE`);
        ctx.print(`SIP TRUNKS: ${trunks.length}  ACTIVE/REG: ${regCount}  SIP TRACE (SIPT): ${state.sipTrace?.enabled ? 'ON' : 'OFF'}`);
        for (const s of trunks) {
          ctx.print(`  ${s.id} (${s.des}) ${s.host}:${s.port} ${s.transport} ROUT ${s.route} : ${s.enabled ? 'ENBL' : 'DSBL'} ${s.registered ? 'REG' : 'UNREG'}`);
        }
        return { fidelity: 'approx' };
      }
    }

    if (verb === 'ENL' || verb === 'DIS') {
      if (args.length < 1) return fail105();
      const objRes = matchToken(args[0], ['SIP', 'SIPT']);
      if (!objRes.ok) return fail99(objRes.line);
      const enable = verb === 'ENL';

      if (objRes.value === 'SIPT') {
        const draft = ctx.draft();
        if (!draft.sipTrace) draft.sipTrace = { enabled: false, seq: 0, log: [] };
        draft.sipTrace.enabled = enable;
        ctx.commit();
        ctx.print(`SIP SIGNALING TRACE (SIPT) ${enable ? 'ENABLED' : 'DISABLED'}`);
        return { fidelity: 'approx' };
      }

      const sipId = (args[1] || '').toUpperCase();
      if (!sipId || !state.sipTrunks?.[sipId]) return fail105();
      const draft = ctx.draft();
      if (draft.sipTrunks?.[sipId]) {
        draft.sipTrunks[sipId].enabled = enable;
      }
      ctx.commit();
      ctx.print(`SIP ${sipId} ${enable ? 'ENABLED' : 'DISABLED'}`);
      return { fidelity: 'approx' };
    }

    if (verb === 'PLOG') {
      if (args.length < 1 || args[0].toUpperCase() !== 'SIP') return fail105();
      const entries = (state.sipTrace?.log || []).slice(-20);
      if (entries.length === 0) {
        ctx.print('NO SIP SIGNALING TRACE MESSAGES LOGGED (RUN ENL SIPT AND PLACE A SIP CALL)');
        return { fidelity: 'approx' };
      }
      for (const e of entries) {
        for (const ln of e.lines) ctx.print(ln);
      }
      return { fidelity: 'approx' };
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
