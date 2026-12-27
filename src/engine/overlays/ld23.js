// @ts-check

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: true,
    isReq: true,
    choices: ['NEW', 'CHG', 'OUT', 'PRT', 'END'],
    fidelity: 'approx',
    explain: 'ld23.req',
  },
  TYPE: {
    name: 'TYPE',
    colon: true,
    choices: ['ACD'],
    fidelity: 'approx',
    explain: 'ld23.type',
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
  ACDN: {
    name: 'ACDN',
    fidelity: 'approx',
    explain: 'ld23.acdn',
    parse(raw) {
      const u = raw.trim();
      if (!/^\d{3,7}$/.test(u)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: u };
    },
  },
  MAXP: {
    name: 'MAXP',
    optional: true,
    defaultValue: '10',
    fidelity: 'approx',
    parse(raw) {
      if (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 240) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(raw) };
    },
  },
  NCFW: {
    name: 'NCFW',
    optional: true,
    defaultValue: '',
    fidelity: 'approx',
    parse(raw) {
      const u = raw.trim();
      if (u && !/^\d{1,7}$/.test(u)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: u };
    },
  },
};

/** @type {OverlayDefinition} */
export const ld23 = {
  id: 23,
  name: 'ACD Administration',
  banner: 'ACD000',
  bannerFidelity: 'ntp',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('ACD000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      yield ctx.ask(P.TYPE);
      const cust = yield ctx.ask(P.CUST);
      const acdn = yield ctx.ask(P.ACDN);
      /** @type {PbxState} */
      const state = ctx.state;
      const existing = state.acdQueues?.[acdn];

      if (req === 'PRT') {
        if (!existing) {
          ctx.print('SCH0231');
          ctx.setError('SCH0231', 'approx');
          continue;
        }
        ctx.approx();
        ctx.print('TYPE ACD');
        ctx.print(`CUST ${existing.cust}`);
        ctx.print(`ACDN ${existing.acdn}`);
        ctx.print(`MAXP ${existing.maxp}`);
        ctx.print(existing.ncfw ? `NCFW ${existing.ncfw}` : 'NCFW');
        continue;
      }

      if (req === 'OUT') {
        if (!existing) {
          ctx.print('SCH0231');
          ctx.setError('SCH0231', 'approx');
          continue;
        }
        const draft = ctx.draft();
        delete draft.acdQueues[acdn];
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (req === 'NEW' && existing) {
        ctx.print('SCH0181');
        ctx.setError('SCH0181', 'approx');
        continue;
      }
      if (req === 'CHG' && !existing) {
        ctx.print('SCH0231');
        ctx.setError('SCH0231', 'approx');
        continue;
      }

      const maxp = yield ctx.ask({ ...P.MAXP, defaultValue: existing ? String(existing.maxp) : '10' });
      const ncfw = yield ctx.ask({ ...P.NCFW, defaultValue: existing ? existing.ncfw : '' });

      const draft = ctx.draft();
      if (!draft.acdQueues) draft.acdQueues = {};
      draft.acdQueues[acdn] = { cust, acdn, maxp: Number(maxp), ncfw };
      ctx.commit();
      ctx.approx();
      ctx.memHeader();
    }
  },
};
