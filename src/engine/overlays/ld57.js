// @ts-check

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

const VALID_FEATS = ['CFW', 'GHD', 'PRK', 'DND', 'MWA', 'PUA', 'RLT', 'SCU'];

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: false,
    isReq: true,
    choices: ['NEW', 'CHG', 'OUT', 'PRT', 'END'],
    fidelity: 'approx',
    explain: 'ld57.req',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!['NEW', 'CHG', 'OUT', 'PRT', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TYPE: {
    name: 'TYPE',
    colon: false,
    fidelity: 'approx',
    explain: 'ld57.type',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'FFC') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  CUST: {
    name: 'CUST',
    optional: true,
    defaultValue: '0',
    fidelity: 'ntp',
    explain: 'common.cust',
    parse(raw, ctx) {
      if (!/^\d+$/.test(raw)) return { ok: false, code: 'SCH0600' };
      const c = Number(raw);
      if (!ctx.state.customers[c]) return { ok: false, code: 'SCH0152' };
      return { ok: true, value: c };
    },
  },
  FEAT: {
    name: 'FEAT',
    optional: true,
    fidelity: 'approx',
    explain: 'ld57.feat',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!VALID_FEATS.includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  CODE: {
    name: 'CODE',
    fidelity: 'approx',
    explain: 'ld57.code',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!/^[*#0-9]{1,4}$/.test(u)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: u };
    },
  },
};

/** @type {OverlayDefinition} */
export const ld57 = {
  id: 57,
  name: 'Flexible Feature Codes',
  banner: 'FFC000',
  bannerFidelity: 'capture',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('FFC000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      yield ctx.ask(P.TYPE);
      const cust = yield ctx.ask(P.CUST);
      /** @type {PbxState} */
      const state = ctx.state;
      const list = state.ffcs || [];

      if (req === 'PRT') {
        const feat = yield ctx.ask(P.FEAT);
        ctx.approx();
        const rows = list.filter((f) => f.cust === cust && (!feat || f.feat === feat));
        ctx.print('TYPE FFC');
        ctx.print(`CUST ${cust}`);
        for (const row of rows) {
          ctx.print(`FEAT ${row.feat.padEnd(4, ' ')} CODE ${row.code}`);
        }
        continue;
      }

      const feat = yield ctx.ask({ ...P.FEAT, optional: false });
      const idx = list.findIndex((f) => f.cust === cust && f.feat === feat);

      if (req === 'OUT') {
        if (idx === -1) {
          ctx.print('SCH0101');
          ctx.setError('SCH0101', 'approx');
          continue;
        }
        const draft = ctx.draft();
        draft.ffcs.splice(idx, 1);
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      const code = yield ctx.ask(P.CODE);
      const draft = ctx.draft();
      if (!draft.ffcs) draft.ffcs = [];
      if (req === 'NEW') {
        if (idx !== -1) {
          ctx.print('SCH0181');
          ctx.setError('SCH0181', 'approx');
          continue;
        }
        draft.ffcs.push({ cust, feat, code });
      } else if (req === 'CHG') {
        if (idx === -1) {
          ctx.print('SCH0101');
          ctx.setError('SCH0101', 'approx');
          continue;
        }
        draft.ffcs[idx].code = code;
      }
      ctx.commit();
      ctx.approx();
      ctx.memHeader();
    }
  },
};
