// @ts-check
import { formatTn } from '../tn.js';
import { isLineDead } from '../../store/rules.js';

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').FidelityLevel} FidelityLevel
 */

/** @param {number} n @param {number} w */
function pad(n, w) {
  return String(n).padStart(w, '0');
}

/**
 * Parse space-separated numeric parameters for LD 32.
 * Reports NPR001 (illegal char) or NPR002 (wrong arg count), never SCH codes.
 * @param {string[]} args
 * @param {number} expected
 * @returns {{ ok: true, nums: number[] } | { ok: false, code: 'NPR001' | 'NPR002' }}
 */
function parseNums(args, expected) {
  if (args.length !== expected) return { ok: false, code: 'NPR002' };
  const nums = [];
  for (const a of args) {
    if (!/^\d+$/.test(a)) return { ok: false, code: 'NPR001' };
    nums.push(Number(a));
  }
  return { ok: true, nums };
}

/**
 * Max unit count for a circuit card.
 * @param {string} code
 */
function cardUnitCount(code) {
  if (code === 'NT8D09') return 16;
  if (code === 'NT8D14') return 8;
  if (code === 'NT8D15') return 4;
  return 32;
}

/**
 * @typedef {Object} HwSuccess
 * @property {true} ok
 * @property {import('../../store/schema.js').SuperloopEntry} loop
 * @property {boolean} isVirtual
 * @property {{ cards: Record<number, import('../../store/schema.js').CardEntry> }} [shelf]
 * @property {import('../../store/schema.js').CardEntry | null} [card]
 * @property {string} [tn]
 * @property {import('../../store/schema.js').TerminalEntry | null} [term]
 * @property {import('../../store/schema.js').TrunkEntry | null} [trunk]
 *
 * @typedef {Object} HwFail
 * @property {false} ok
 * @property {string} word
 * @property {string} [error]
 * @property {FidelityLevel} fidelity
 */

/**
 * Resolve hardware path in LD 32 using word errors (LOOP UNEQ, SHELF UNEQ, CARD UNEQ, UNIT UNEQ)
 * or NPR301 (PRI loop) / NPR047 (virtual TN). Never emits SCH codes.
 * @param {PbxState} state
 * @param {number} l
 * @param {number} [s]
 * @param {number} [c]
 * @param {number} [u]
 * @param {{ allowVirtual?: boolean }} [opts]
 * @returns {HwSuccess | HwFail}
 */
function resolveHw(state, l, s, c, u, opts = {}) {
  if (state.hardware.dloops[l]) {
    return { ok: false, word: `NPR301 ${l}`, error: 'NPR301', fidelity: 'capture' };
  }
  const loop = state.hardware.superloops[l];
  if (!loop) {
    return { ok: false, word: 'LOOP UNEQ', fidelity: 'ntp' };
  }
  const isVirtual = loop.kind === 'VIRTUAL';
  if (isVirtual && !opts.allowVirtual) {
    return { ok: false, word: 'NPR047', error: 'NPR047', fidelity: 'ntp' };
  }
  if (s === undefined) {
    return { ok: true, loop, isVirtual };
  }
  const shelf = loop.shelves[s];
  if (!shelf) {
    return { ok: false, word: 'SHELF UNEQ', fidelity: 'ntp' };
  }
  if (c === undefined) {
    return { ok: true, loop, shelf, isVirtual };
  }
  if (isVirtual) {
    if (c < 0 || c > 15) {
      return { ok: false, word: 'CARD UNEQ', fidelity: 'ntp' };
    }
    if (u === undefined) {
      return { ok: true, loop, shelf, card: null, isVirtual };
    }
    if (u < 0 || u > 31) {
      return { ok: false, word: 'UNIT UNEQ', fidelity: 'ntp' };
    }
    const tn = formatTn({ l, s, c, u, isShort: state.meta.profile === 'OPT11C' && l === 0 });
    const term = state.terminals[tn];
    if (!term) {
      return { ok: false, word: 'UNIT UNEQ', fidelity: 'ntp' };
    }
    return { ok: true, loop, shelf, card: null, isVirtual, tn, term, trunk: null };
  }

  const card = shelf.cards[c];
  if (!card) {
    return { ok: false, word: 'CARD UNEQ', fidelity: 'ntp' };
  }
  if (u === undefined) {
    return { ok: true, loop, shelf, card, isVirtual };
  }
  const maxUnits = cardUnitCount(card.code);
  if (u < 0 || u >= maxUnits) {
    return { ok: false, word: 'UNIT UNEQ', fidelity: 'ntp' };
  }
  const tn = formatTn({ l, s, c, u, isShort: state.meta.profile === 'OPT11C' && l === 0 });
  const term = state.terminals[tn] || null;
  const trunk = state.trunks[tn] || null;
  if (!term && !trunk) {
    return { ok: false, word: 'UNIT UNEQ', fidelity: 'ntp' };
  }
  return { ok: true, loop, shelf, card, isVirtual, tn, term, trunk };
}

/**
 * Effective status of a unit taking parent loop & card enabled flags into account.
 * @param {PbxState} state
 * @param {number} l
 * @param {number} s
 * @param {number} c
 * @param {number} u
 */
function getUnitInfo(state, l, s, c, u) {
  const loop = state.hardware.superloops[l];
  const shelf = loop?.shelves[s];
  const card = shelf?.cards[c];
  const tn = formatTn({ l, s, c, u, isShort: state.meta.profile === 'OPT11C' && l === 0 });
  const term = state.terminals[tn];
  const trunk = state.trunks[tn];
  if (!term && !trunk) return null;
  const parentDisabled = !loop?.enabled || (loop.kind !== 'VIRTUAL' && !card?.enabled);
  const rawStatus = term ? term.status : trunk.status;
  const status = parentDisabled ? 'DSBL' : rawStatus;
  const label = term ? (term.type === '500' ? 'L500' : term.type) : 'TRK';
  return { tn, term, trunk, status, label };
}

/** @type {OverlayDefinition} */
export const ld32 = {
  id: 32,
  name: 'Network & Peripheral Equipment',
  banner: 'NPR000',
  mode: 'dot',
  fidelity: 'capture',
  execLine(line, ctx) {
    const parts = line.trim().split(/\s+/);
    const cmd = parts[0].toUpperCase();
    const args = parts.slice(1);
    /** @type {PbxState} */
    const state = ctx.state;

    const failCode = (/** @type {string} */ code, /** @type {FidelityLevel} */ fidelity = 'ntp') => {
      ctx.print(code);
      return { error: code, fidelity };
    };
    const failRes = (/** @type {any} */ res) => {
      ctx.print(res.word);
      if (res.error) return { error: res.error, fidelity: res.fidelity || 'ntp' };
      return { fidelity: res.fidelity || 'ntp' };
    };

    if (cmd === 'STAT') {
      if (args.length === 0) {
        ctx.print('');
        const superNums = Object.keys(state.hardware.superloops).map(Number).sort((a, b) => a - b);
        for (const l of superNums) {
          const loop = state.hardware.superloops[l];
          const isShortLoop = state.meta.profile === 'OPT11C' && l === 0;
          let dsbl = 0;
          let busy = 0;
          const matchesTn = (/** @type {string} */ tn) => (isShortLoop ? tn.length === 5 : tn.startsWith(`${pad(l, 3)} `));
          for (const [tn, term] of Object.entries(state.terminals)) {
            if (!matchesTn(tn)) continue;
            const partsTn = tn.split(' ').map(Number);
            const sNum = isShortLoop ? 0 : partsTn[1];
            const cNum = isShortLoop ? partsTn[0] : partsTn[2];
            const card = loop.shelves[sNum]?.cards[cNum];
            const eff = !loop.enabled || (loop.kind !== 'VIRTUAL' && !card?.enabled) ? 'DSBL' : term.status;
            if (eff === 'DSBL') dsbl += 1;
            else if (eff === 'BUSY') busy += 1;
          }
          for (const [tn, trk] of Object.entries(state.trunks)) {
            if (!matchesTn(tn)) continue;
            const partsTn = tn.split(' ').map(Number);
            const sNum = isShortLoop ? 0 : partsTn[1];
            const cNum = isShortLoop ? partsTn[0] : partsTn[2];
            const card = loop.shelves[sNum]?.cards[cNum];
            const eff = !loop.enabled || !card?.enabled ? 'DSBL' : trk.status;
            if (eff === 'DSBL') dsbl += 1;
            else if (eff === 'BUSY') busy += 1;
          }
          ctx.print(`${pad(l, 3)} = ${isShortLoop ? 'CABINET' : 'SUPER LOOP'}`);
          ctx.print(`${pad(dsbl, 3)} DSBL     ${pad(busy, 3)} BUSY`);
        }
        const dloopNums = Object.keys(state.hardware.dloops).map(Number).sort((a, b) => a - b);
        for (const l of dloopNums) {
          const dloop = state.hardware.dloops[l];
          let dsbl = 0;
          let busy = 0;
          for (const ch of Object.values(dloop.channels)) {
            if (ch.kind !== 'BEARER') continue;
            const eff = !dloop.enabled ? 'DSBL' : ch.status;
            if (eff === 'DSBL') dsbl += 1;
            else if (eff === 'BUSY') busy += 1;
          }
          ctx.print(`${pad(l, 3)} = DTI TRK LOOP`);
          ctx.print(`${pad(dsbl, 2)} DSBL     ${pad(busy, 2)} BUSY  NPR301`);
        }
        return;
      }

      if (args.length === 1) {
        const p = parseNums(args, 1);
        if (!p.ok) return failCode(p.code);
        if (state.meta.profile === 'OPT11C' && p.nums[0] >= 1 && p.nums[0] <= 10) {
          const c = p.nums[0];
          const res = resolveHw(state, 0, 0, c);
          if (!res.ok || !res.card) return failRes(res);
          const total = cardUnitCount(res.card.code);
          for (let u = 0; u < total; u += 1) {
            const info = getUnitInfo(state, 0, 0, c, u);
            if (!info) ctx.print(`${pad(u, 2)} = UNIT ${pad(u, 2)} = UNEQ`);
            else ctx.print(`${pad(u, 2)} = UNIT ${pad(u, 2)} = ${info.status}  (${info.label})`);
          }
          return { fidelity: 'approx' };
        }
        const res = resolveHw(state, p.nums[0]);
        if (!res.ok) return failRes(res);
        const l = p.nums[0];
        let dsbl = 0;
        let busy = 0;
        const prefix = `${pad(l, 3)} `;
        for (const tn of [...Object.keys(state.terminals), ...Object.keys(state.trunks)]) {
          if (!tn.startsWith(prefix)) continue;
          const [, sStr, cStr, uStr] = tn.split(' ');
          const info = getUnitInfo(state, l, Number(sStr), Number(cStr), Number(uStr));
          if (info?.status === 'DSBL') dsbl += 1;
          else if (info?.status === 'BUSY') busy += 1;
        }
        ctx.print(`${pad(l, 3)} = SUPER LOOP ${res.loop.enabled ? 'ENBL' : 'DSBL'}`);
        ctx.print(`${pad(dsbl, 3)} DSBL     ${pad(busy, 3)} BUSY`);
        return { fidelity: 'approx' };
      }

      if (args.length === 2) {
        const p = parseNums(args, 2);
        if (!p.ok) return failCode(p.code);
        if (state.meta.profile === 'OPT11C') {
          const [c, u] = p.nums;
          const res = resolveHw(state, 0, 0, c, u);
          if (!res.ok) return failRes(res);
          const info = getUnitInfo(state, 0, 0, c, u);
          if (!info) {
            ctx.print('UNIT UNEQ');
            return;
          }
          ctx.print(`${pad(u, 2)} = UNIT ${pad(u, 2)} = ${info.status}  (${info.label})`);
          return { fidelity: 'approx' };
        }
        const [l, s] = p.nums;
        const res = resolveHw(state, l, s);
        if (!res.ok || !res.shelf) return failRes(res);
        const cardNums = Object.keys(res.shelf.cards).map(Number).sort((a, b) => a - b);
        for (const c of cardNums) {
          const card = res.shelf.cards[c];
          ctx.print(`CARD ${pad(c, 2)} = ${card.code} ${res.loop.enabled && card.enabled ? 'ENBL' : 'DSBL'}`);
        }
        return { fidelity: 'approx' };
      }

      if (args.length === 3) {
        const p = parseNums(args, 3);
        if (!p.ok) return failCode(p.code);
        const [l, s, c] = p.nums;
        const res = resolveHw(state, l, s, c);
        if (!res.ok || !res.card) return failRes(res);
        const total = cardUnitCount(res.card.code);
        for (let u = 0; u < total; u += 1) {
          const info = getUnitInfo(state, l, s, c, u);
          if (!info) {
            ctx.print(`${pad(u, 2)} = UNIT ${pad(u, 2)} = UNEQ`);
          } else {
            ctx.print(`${pad(u, 2)} = UNIT ${pad(u, 2)} = ${info.status}  (${info.label})`);
          }
        }
        return;
      }

      if (args.length === 4) {
        const p = parseNums(args, 4);
        if (!p.ok) return failCode(p.code);
        const [l, s, c, u] = p.nums;
        const res = resolveHw(state, l, s, c, u, { allowVirtual: true });
        if (!res.ok) return failRes(res);
        const info = getUnitInfo(state, l, s, c, u);
        if (!info) {
          ctx.print('UNIT UNEQ');
          return;
        }
        if (res.isVirtual && info.term) {
          const reg = info.term.registered ? 'REGISTERED' : 'UNREGISTERED';
          ctx.print(`${pad(u, 2)} = UNIT ${pad(u, 2)} = ${info.status} ${reg}  (${info.label})`);
        } else {
          ctx.print(`${pad(u, 2)} = UNIT ${pad(u, 2)} = ${info.status}  (${info.label})`);
        }
        return { fidelity: 'approx' };
      }

      return failCode('NPR002');
    }

    const parseUnitTuple = () => {
      if (state.meta.profile === 'OPT11C' && args.length === 2) {
        const p = parseNums(args, 2);
        return p.ok ? { ok: true, nums: [0, 0, p.nums[0], p.nums[1]] } : p;
      }
      return parseNums(args, 4);
    };
    const parseCardTuple = () => {
      if (state.meta.profile === 'OPT11C' && args.length === 1) {
        const p = parseNums(args, 1);
        return p.ok ? { ok: true, nums: [0, 0, p.nums[0]] } : p;
      }
      return parseNums(args, 3);
    };

    if (cmd === 'DISU') {
      const p = parseUnitTuple();
      if (!p.ok) return failCode(/** @type {any} */ (p).code);
      const [l, s, c, u] = p.nums;
      const res = resolveHw(state, l, s, c, u, { allowVirtual: true });
      if (!res.ok || !res.tn) return failRes(res);
      const draft = ctx.draft();
      if (draft.terminals[res.tn]) draft.terminals[res.tn].status = 'DSBL';
      else if (draft.trunks[res.tn]) draft.trunks[res.tn].status = 'DSBL';
      ctx.commit();
      return { fidelity: 'approx' };
    }

    if (cmd === 'ENLU') {
      const p = parseUnitTuple();
      if (!p.ok) return failCode(/** @type {any} */ (p).code);
      const [l, s, c, u] = p.nums;
      const res = resolveHw(state, l, s, c, u, { allowVirtual: true });
      if (!res.ok || !res.tn) return failRes(res);
      if (!res.loop.enabled) {
        ctx.print('LOOP DSBL');
        return { fidelity: 'approx' };
      }
      if (!res.isVirtual && res.card && !res.card.enabled) {
        ctx.print('CARD DSBL');
        return { fidelity: 'approx' };
      }
      const draft = ctx.draft();
      if (draft.terminals[res.tn]) draft.terminals[res.tn].status = 'IDLE';
      else if (draft.trunks[res.tn]) draft.trunks[res.tn].status = 'IDLE';
      ctx.commit();
      return { fidelity: 'approx' };
    }

    if (cmd === 'DISC') {
      const p = parseCardTuple();
      if (!p.ok) return failCode(/** @type {any} */ (p).code);
      const [l, s, c] = p.nums;
      const res = resolveHw(state, l, s, c);
      if (!res.ok) return failRes(res);
      const draft = ctx.draft();
      draft.hardware.superloops[l].shelves[s].cards[c].enabled = false;
      ctx.commit();
      return { fidelity: 'approx' };
    }

    if (cmd === 'ENLC') {
      const p = parseCardTuple();
      if (!p.ok) return failCode(/** @type {any} */ (p).code);
      const [l, s, c] = p.nums;
      const res = resolveHw(state, l, s, c);
      if (!res.ok) return failRes(res);
      if (!res.loop.enabled) {
        ctx.print('LOOP DSBL');
        return { fidelity: 'approx' };
      }
      const draft = ctx.draft();
      draft.hardware.superloops[l].shelves[s].cards[c].enabled = true;
      ctx.commit();
      return { fidelity: 'approx' };
    }

    if (cmd === 'DISI') {
      const p = parseCardTuple();
      if (!p.ok) return failCode(/** @type {any} */ (p).code);
      const [l, s, c] = p.nums;
      const res = resolveHw(state, l, s, c);
      if (!res.ok || !res.card) return failRes(res);
      const total = cardUnitCount(res.card.code);
      for (let u = 0; u < total; u += 1) {
        const info = getUnitInfo(state, l, s, c, u);
        if (info && info.status === 'BUSY') {
          ctx.print('UNIT BUSY');
          return { fidelity: 'approx' };
        }
      }
      const draft = ctx.draft();
      draft.hardware.superloops[l].shelves[s].cards[c].enabled = false;
      ctx.commit();
      return { fidelity: 'approx' };
    }

    if (cmd === 'DISL') {
      const p = parseNums(args, 1);
      if (!p.ok) return failCode(p.code);
      const [l] = p.nums;
      const res = resolveHw(state, l);
      if (!res.ok) return failRes(res);
      const draft = ctx.draft();
      draft.hardware.superloops[l].enabled = false;
      ctx.commit();
      return { fidelity: 'approx' };
    }

    if (cmd === 'ENLL') {
      const p = parseNums(args, 1);
      if (!p.ok) return failCode(p.code);
      const [l] = p.nums;
      const res = resolveHw(state, l);
      if (!res.ok) return failRes(res);
      const draft = ctx.draft();
      draft.hardware.superloops[l].enabled = true;
      ctx.commit();
      return { fidelity: 'approx' };
    }

    if (cmd === 'DISS' || cmd === 'ENLS') {
      const p = parseNums(args, 2);
      if (!p.ok) return failCode(p.code);
      const [l, s] = p.nums;
      const res = resolveHw(state, l, s);
      if (!res.ok) return failRes(res);
      if (cmd === 'ENLS' && !res.loop.enabled) {
        ctx.print('LOOP DSBL');
        return { fidelity: 'approx' };
      }
      const draft = ctx.draft();
      const cards = draft.hardware.superloops[l].shelves[s].cards;
      for (const card of Object.values(cards)) {
        card.enabled = cmd === 'ENLS';
      }
      ctx.commit();
      return { fidelity: 'approx' };
    }

    if (cmd === 'IDC') {
      const p = parseCardTuple();
      if (!p.ok) return failCode(/** @type {any} */ (p).code);
      const [l, s, c] = p.nums;
      const res = resolveHw(state, l, s, c);
      if (!res.ok || !res.card) return failRes(res);
      const serial = res.card.serial || 'NNTM60G30000';
      ctx.print(`=> ${res.card.code}GA 06 ${serial} 0000`);
      return;
    }

    if (cmd === 'IDU') {
      const p = parseUnitTuple();
      if (!p.ok) return failCode(/** @type {any} */ (p).code);
      const [l, s, c, u] = p.nums;
      const res = resolveHw(state, l, s, c, u, { allowVirtual: true });
      if (!res.ok) return failRes(res);
      if (!res.term) {
        ctx.print('UNIT UNEQ');
        return;
      }
      if (res.isVirtual) {
        if (!res.term.registered) {
          return failCode('NPR048', 'ntp');
        }
        ctx.print(`ISET MAC ADR: ${res.term.mac || '001122334400'}`);
        ctx.print(`ISET IP ADR : ${res.term.ip || '10.10.20.10'}`);
        ctx.print('LTPS IP ADR : 10.10.20.2');
        ctx.print(`MODEL       : ${res.term.type}`);
        ctx.print('FW/SW VERSION: 0624C8J');
        return { fidelity: 'approx' };
      }
      if (res.term.status === 'DSBL' || isLineDead(state, res.tn ?? '')) {
        return failCode('NPR503', 'ntp');
      }
      ctx.print(`TN ID CODE: M${res.term.type}`);
      ctx.print('NT CODE   : NT2K08WC');
      ctx.print('COLOR CODE: 35');
      ctx.print('RLS CODE  : 01');
      ctx.print('SER NUM   : NNTM60G3UNIT');
      return { fidelity: 'approx' };
    }

    if (cmd === 'LDIS' || cmd === 'LBSY' || cmd === 'LIDL') {
      const p = parseNums(args, 2);
      if (!p.ok) return failCode(p.code);
      const [l, s] = p.nums;
      const res = resolveHw(state, l, s);
      if (!res.ok || !res.shelf) return failRes(res);
      const target = cmd === 'LDIS' ? 'DSBL' : cmd === 'LBSY' ? 'BUSY' : 'IDLE';
      ctx.print('');
      const cardNums = Object.keys(res.shelf.cards).map(Number).sort((a, b) => a - b);
      for (const c of cardNums) {
        const card = res.shelf.cards[c];
        const total = cardUnitCount(card.code);
        const matches = [];
        for (let u = 0; u < total; u += 1) {
          const info = getUnitInfo(state, l, s, c, u);
          if (info && info.status === target) matches.push(pad(u, 2));
        }
        if (matches.length > 0) {
          ctx.print(`CARD ${pad(c, 2)} UNIT ${matches.join(' ')}`);
        }
      }
      return;
    }

    if (cmd === 'ECNT') {
      if (args.length < 2) return failCode('NPR002');
      const scope = args[0].toUpperCase();
      if (scope === 'CARD') {
        const p = parseNums(args.slice(1), 3);
        if (!p.ok) return failCode(p.code);
        const res = resolveHw(state, p.nums[0], p.nums[1], p.nums[2]);
        if (!res.ok) return failRes(res);
        ctx.print(`ECNT CARD ${pad(p.nums[0], 3)} ${p.nums[1]} ${pad(p.nums[2], 2)} : 0000`);
        return { fidelity: 'approx' };
      }
      if (scope === 'ZONE' || scope === 'NODE') {
        const p = parseNums(args.slice(1), 1);
        if (!p.ok) return failCode(p.code);
        ctx.print(`ECNT ${scope} ${p.nums[0]} : 0000`);
        return { fidelity: 'approx' };
      }
      return failCode('NPR003');
    }

    return failCode('NPR003');
  },
};
