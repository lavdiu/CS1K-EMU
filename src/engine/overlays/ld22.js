// @ts-check
import { getLicenceCounts } from '../../store/rules.js';

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 */

const VALID_REQ = ['PRT', 'ISS', 'ISSP', 'SLT', 'TID', 'END'];
const VALID_PRT_TYPES = ['PKG', 'CFN', 'ADAN', 'ADAN TTY', 'ADAN DCH', 'CEQU', 'OVLY', 'PARM', 'PWD'];

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: false,
    isReq: true,
    parse(raw) {
      const upper = raw.trim().toUpperCase();
      if (!VALID_REQ.includes(upper)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: upper };
    },
    fidelity: 'ntp',
    explain: 'ld22.req',
  },
  TYPE: {
    name: 'TYPE',
    colon: false,
    parse(raw) {
      const upper = raw.trim().toUpperCase().replace(/\s+/g, ' ');
      if (!VALID_PRT_TYPES.includes(upper)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: upper };
    },
    fidelity: 'ntp',
    explain: 'ld22.type',
  },
  ADAN: {
    name: 'ADAN',
    colon: false,
    optional: true,
    parse(raw) {
      const upper = raw.trim().toUpperCase().replace(/\s+/g, ' ');
      if (!['TTY', 'DCH', 'TTY 0', 'DCH 5'].includes(upper) && !/^TTY \d+$/.test(upper) && !/^DCH \d+$/.test(upper)) {
        return { ok: false, code: 'SCH0101' };
      }
      return { ok: true, value: upper };
    },
    fidelity: 'capture',
    explain: 'ld22.adan',
  },
};

/**
 * Format ISSP timestamp `dd/mm/yy hh:mm:ss` (reference §7.1).
 * @param {Date} date
 * @returns {string}
 */
function formatIsspStamp(date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear() % 100).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${dd}/${mm}/${yy} ${hh}:${min}:${ss}`;
}

/**
 * Format `PRT ADAN TTY` matching reference §7.1 capture.
 * @param {any} state
 * @returns {string[]}
 */
function formatAdanTty(state) {
  const tty = state.ttyPort;
  return [
    `ADAN     TTY ${tty.number}`,
    '  CTYP QSDI',
    '  GRP',
    `  DNUM ${tty.number}`,
    '  DES',
    '  FLOW NO',
    `  USER ${tty.userClasses.join(' ')}`,
    '  XSM  YES',
    '  TTYLOG       0',
    `  BANR ${tty.bannerEnabled ? 'YES' : 'NO'}`,
  ];
}

/**
 * Format `PRT ADAN DCH` (approx).
 * @param {any} state
 * @param {number | null} [onlyId]
 * @returns {string[]}
 */
function formatAdanDch(state, onlyId = null) {
  /** @type {string[]} */
  const lines = [];
  for (const [idStr, dch] of Object.entries(state.hardware.dchannels || {})) {
    const id = Number(idStr);
    if (onlyId !== null && id !== onlyId) continue;
    lines.push(
      `ADAN     DCH ${id}`,
      '  CTYP MSDL',
      `  PORT ${dch.loop}`,
      `  DES  ${dch.des}`,
      '  USR  PRI',
    );
  }
  return lines;
}

/**
 * Format `PRT CEQU` summary (approx).
 * @param {any} state
 * @returns {string[]}
 */
function formatCequ(state) {
  /** @type {string[]} */
  const lines = ['CEQU'];
  const supls = Object.keys(state.hardware.superloops || {}).map(Number).sort((a, b) => a - b);
  lines.push(`  SUPL ${supls.map((n) => String(n).padStart(3, '0')).join(' ')}`);
  const dlops = Object.keys(state.hardware.dloops || {}).map(Number).sort((a, b) => a - b);
  for (const loopId of dlops) {
    const dl = state.hardware.dloops[loopId];
    lines.push(`  DLOP ${String(loopId).padStart(3, '0')} ${dl.dch} ${dl.frame}`);
  }
  return lines;
}

/** @type {OverlayDefinition} */
export const ld22 = {
  id: 22,
  name: 'ld22',
  banner: 'PT2000',
  mode: 'prompt',
  fidelity: 'capture',
  prompts: P,
  *run(ctx) {
    ctx.banner('PT2000');
    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      if (req === 'ISS') {
        const meta = ctx.state.meta;
        ctx.print(`VERSION ${meta.version}`);
        ctx.print(`RELEASE ${meta.releaseNum}`);
        ctx.print(`ISSUE ${meta.issue}`);
        ctx.approx();
        continue;
      }

      if (req === 'ISSP') {
        const meta = ctx.state.meta;
        const loops = Object.values(ctx.state.hardware.superloops || {}).filter((l) => l.kind === 'IPMG');
        const reg = loops.filter((l) => l.enabled).length;
        const unreg = loops.filter((l) => !l.enabled).length;
        ctx.print(formatIsspStamp(ctx.now()));
        ctx.print('TID: 178829037');
        ctx.print(`VERSION ${meta.version}`);
        if (meta.profile === 'OPT11C') {
          ctx.print('System type is - Meridian 1 Option 11C / SSC');
          ctx.approx();
        } else {
          ctx.print('System type is - Communication Server 1000E/CP PM');
          ctx.print('CP PM - Pentium M 1.4 GHz');
          ctx.print(`IPMGs Registered: ${reg}`);
          ctx.print(`IPMGs Unregistered: ${unreg}`);
          ctx.print(`IPMGs Configured/unregistered: ${unreg}`);
        }
        ctx.print(`RELEASE ${meta.releaseNum}`);
        ctx.print(`ISSUE ${meta.issue}`);
        ctx.print(`IDLE_SET_DISPLAY ${meta.systemName || 'NORTEL'}`);
        ctx.print('SYSTEM HAS NO IN-SERVICE DEPLISTS');
        ctx.print('SYSTEM HAS NO IN-SERVICE PEPS');
        continue;
      }

      if (req === 'SLT') {
        const c = getLicenceCounts(ctx.state);
        ctx.print(`ANALOGUE TELEPHONES ${c.analog.total} LEFT ${c.analog.left} USED ${c.analog.used}`);
        ctx.print(`DIGITAL TELEPHONES ${c.digital.total} LEFT ${c.digital.left} USED ${c.digital.used}`);
        ctx.print(`INTERNET TELEPHONES ${c.ip.total} LEFT ${c.ip.left} USED ${c.ip.used}`);
        ctx.print(`ACD AGENTS ${c.acd.total} LEFT ${c.acd.left} USED ${c.acd.used}`);
        ctx.print(`AST ${c.ast.total} LEFT ${c.ast.left} USED ${c.ast.used}`);
        ctx.print(`TNS ${c.tns.total} LEFT ${c.tns.left} USED ${c.tns.used}`);
        ctx.print(`TRADITIONAL TRUNKS ${c.trunks.total} LEFT ${c.trunks.left} USED ${c.trunks.used}`);
        ctx.print(`DCH ${c.dch.total} LEFT ${c.dch.left} USED ${c.dch.used}`);
        continue;
      }

      if (req === 'TID') {
        // fidelity: approx
        ctx.print('TID: 178829037');
        ctx.approx();
        continue;
      }

      if (req === 'PRT') {
        const type = yield ctx.ask(P.TYPE);

        if (type === 'ADAN TTY') {
          ctx.printLines(formatAdanTty(ctx.state));
          continue;
        }
        if (type === 'ADAN DCH') {
          ctx.printLines(formatAdanDch(ctx.state));
          ctx.approx();
          continue;
        }
        if (type === 'ADAN') {
          const adanTarget = yield ctx.ask(P.ADAN);
          if (!adanTarget || adanTarget === 'TTY' || adanTarget === `TTY ${ctx.state.ttyPort.number}`) {
            ctx.printLines(formatAdanTty(ctx.state));
          }
          if (!adanTarget || adanTarget === 'DCH' || adanTarget.startsWith('DCH ')) {
            const dchId = adanTarget.startsWith('DCH ') ? Number(adanTarget.split(' ')[1]) : null;
            ctx.printLines(formatAdanDch(ctx.state, dchId));
            ctx.approx();
          }
          continue;
        }

        if (type === 'PKG') {
          // fidelity: approx (reference §7.1 marks PRT PKG output [UNV]).
          ctx.printLines([
            '1:BASIC  3:OPTF  7:ANI  10:CUST  18:DASS  26:DNXP',
            '44:CPND  144:ISDN  145:PRA  299:IP_LINE',
          ]);
          ctx.approx();
          continue;
        }

        if (type === 'CFN') {
          // fidelity: approx
          const meta = ctx.state.meta;
          ctx.printLines([
            'TYPE CFN',
            `  SYSTEM ${meta.systemName}`,
            `  RELEASE ${meta.release}`,
            ...formatCequ(ctx.state).map((l) => `  ${l}`),
          ]);
          ctx.approx();
          continue;
        }

        if (type === 'CEQU') {
          // fidelity: approx
          ctx.printLines(formatCequ(ctx.state));
          ctx.approx();
          continue;
        }

        if (type === 'OVLY') {
          // fidelity: approx
          ctx.printLines([
            'OVLY',
            '  BKGD 044',
            '  MULTI_USER YES',
          ]);
          ctx.approx();
          continue;
        }

        if (type === 'PARM') {
          // fidelity: approx
          const meta = ctx.state.meta;
          ctx.printLines([
            'PARM',
            `  SYSTEM ${meta.systemName}`,
            `  RELEASE ${meta.release}`,
          ]);
          ctx.approx();
          continue;
        }

        if (type === 'PWD') {
          // fidelity: approx
          const tty = ctx.state.ttyPort;
          ctx.printLines([
            'PWD',
            `  FLTH ${tty.flth}`,
            `  LOCK ${tty.lockMinutes}`,
            `  LOUT ${tty.loutMinutes ?? 20}`,
            '  LNAME_OPTION YES',
            ...ctx.state.accounts.map((a) => `  USER ${a.name} LEVEL ${a.level}`),
          ]);
          ctx.approx();
          continue;
        }
      }
    }
  },
};
