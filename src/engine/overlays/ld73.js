// @ts-check

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').ClockConfigState} ClockConfigState
 */

/** @param {PbxState} state @returns {ClockConfigState} */
function getClockConfig(state) {
  return state.clockConfig || {
    pref: 12,
    sref: null,
    mgclk: state.meta.profile === 'OPT11C' ? '000 0 01' : '004 0 01',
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

/**
 * Parse a PRI clock reference loop number (or `X` to clear).
 * @param {string} raw
 * @param {any} ctx
 * @returns {{ ok: true, value: number | null } | { ok: false, code: string }}
 */
function parseClockLoop(raw, ctx) {
  const u = raw.trim().toUpperCase();
  if (u === 'X') return { ok: true, value: null };
  if (!/^\d+$/.test(u)) return { ok: false, code: 'SCH0600' };
  const l = Number(u);
  if (!ctx.state.hardware.dloops[l]) return { ok: false, code: 'SCH0122' };
  return { ok: true, value: l };
}

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: false,
    isReq: true,
    choices: ['CHG', 'PRT', 'END'],
    fidelity: 'approx',
    explain: 'ld73.req',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!['CHG', 'PRT', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TYPE: {
    name: 'TYPE',
    colon: false,
    choices: ['DDB', 'PRI2'],
    fidelity: 'approx',
    explain: 'ld73.type',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'DDB' && u !== 'PRI2') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  FEAT: {
    name: 'FEAT',
    colon: false,
    optional: true,
    defaultValue: 'SYTI',
    choices: ['SYTI'],
    fidelity: 'approx',
    explain: 'ld73.feat',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'SYTI') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  PREF: {
    name: 'PREF',
    optional: true,
    fidelity: 'approx',
    explain: 'ld73.pref',
    parse: parseClockLoop,
  },
  SREF: {
    name: 'SREF',
    optional: true,
    fidelity: 'approx',
    explain: 'ld73.sref',
    parse: parseClockLoop,
  },
  RALM: {
    name: 'RALM',
    optional: true,
    fidelity: 'approx',
    explain: 'ld73.ralm',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 1 || n > 255) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  LALM: {
    name: 'LALM',
    optional: true,
    fidelity: 'approx',
    explain: 'ld73.lalm',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 1 || n > 255) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  SLIP: {
    name: 'SLIP',
    optional: true,
    fidelity: 'approx',
    explain: 'ld73.slip',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 1 || n > 255) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  MGCLK: {
    name: 'MGCLK',
    optional: true,
    fidelity: 'approx',
    explain: 'ld73.mgclk',
    parse(raw) {
      const parts = raw.trim().split(/\s+/);
      if (parts.length !== 3 || parts.some((p) => !/^\d+$/.test(p))) return { ok: false, code: 'SCH0600' };
      const [l, s, c] = parts.map(Number);
      if (l < 0 || l > 252 || s < 0 || s > 1 || c < 1 || c > 10) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: `${String(l).padStart(3, '0')} ${s} ${String(c).padStart(2, '0')}` };
    },
  },
  CCGD: {
    name: 'CCGD',
    optional: true,
    fidelity: 'approx',
    explain: 'ld73.ccgd',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 0 || n > 60) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  CCAR: {
    name: 'CCAR',
    optional: true,
    fidelity: 'approx',
    explain: 'ld73.ccar',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 0 || n > 60) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
};

/** @type {OverlayDefinition} */
export const ld73 = {
  id: 73,
  name: 'Digital Trunk Interface & Clock Data',
  banner: 'DDB000',
  bannerFidelity: 'approx',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('DDB000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const type = yield ctx.ask(P.TYPE);
      /** @type {PbxState} */
      const state = ctx.state;
      const cfg = getClockConfig(state);

      if (type === 'DDB') {
        if (req === 'PRT') {
          ctx.approx();
          ctx.print('TYPE DDB');
          ctx.print(`PREF ${cfg.pref !== null ? cfg.pref : ''}`.trimEnd());
          ctx.print(`SREF ${cfg.sref !== null ? cfg.sref : ''}`.trimEnd());
          ctx.print(`RALM ${cfg.ralm}`);
          ctx.print(`LALM ${cfg.lalm}`);
          ctx.print(`SLIP ${cfg.slip}`);
          continue;
        }

        const prefAns = yield ctx.ask(P.PREF);
        const srefAns = yield ctx.ask(P.SREF);
        const ralmAns = yield ctx.ask(P.RALM);
        const lalmAns = yield ctx.ask(P.LALM);
        const slipAns = yield ctx.ask(P.SLIP);

        const draft = ctx.draft();
        const next = structuredClone(cfg);
        if (prefAns !== '' && prefAns !== undefined) next.pref = prefAns;
        if (srefAns !== '' && srefAns !== undefined) next.sref = srefAns;
        if (ralmAns !== '' && ralmAns !== undefined) next.ralm = Number(ralmAns);
        if (lalmAns !== '' && lalmAns !== undefined) next.lalm = Number(lalmAns);
        if (slipAns !== '' && slipAns !== undefined) next.slip = Number(slipAns);
        draft.clockConfig = next;
        ctx.commit();
        ctx.approx();
        ctx.memHeader();
        continue;
      }

      // TYPE === 'PRI2' (FEAT SYTI)
      yield ctx.ask(P.FEAT);
      if (req === 'PRT') {
        ctx.approx();
        ctx.print('TYPE PRI2');
        ctx.print('FEAT SYTI');
        ctx.print(`MGCLK ${cfg.mgclk}`);
        ctx.print(`PREF  ${cfg.pref !== null ? cfg.pref : ''}`.trimEnd());
        ctx.print(`SREF  ${cfg.sref !== null ? cfg.sref : ''}`.trimEnd());
        ctx.print(`CCGD  ${cfg.ccgd}`);
        ctx.print(`CCAR  ${cfg.ccar}`);
        continue;
      }

      const mgclkAns = yield ctx.ask(P.MGCLK);
      const prefAns = yield ctx.ask(P.PREF);
      const srefAns = yield ctx.ask(P.SREF);
      const ccgdAns = yield ctx.ask(P.CCGD);
      const ccarAns = yield ctx.ask(P.CCAR);

      const draft = ctx.draft();
      const next = structuredClone(cfg);
      if (mgclkAns) next.mgclk = mgclkAns;
      if (prefAns !== '' && prefAns !== undefined) next.pref = prefAns;
      if (srefAns !== '' && srefAns !== undefined) next.sref = srefAns;
      if (ccgdAns !== '' && ccgdAns !== undefined) next.ccgd = Number(ccgdAns);
      if (ccarAns !== '' && ccarAns !== undefined) next.ccar = Number(ccarAns);
      draft.clockConfig = next;
      ctx.commit();
      ctx.approx();
      ctx.memHeader();
    }
  },
};
