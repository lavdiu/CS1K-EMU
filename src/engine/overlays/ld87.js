// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 */

const P = /** @type {Record<string, PromptSpec>} */ ({
  REQ: {
    name: 'REQ',
    isReq: true,
    fidelity: 'ntp',
    explain: 'ld87.req',
    parse(val) {
      const u = val.toUpperCase();
      if (!['NEW', 'CHG', 'OUT', 'PRT', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  CUST: {
    name: 'CUST',
    fidelity: 'ntp',
    explain: 'common.cust',
    parse(val, ctx) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      const c = Number(val);
      if (!ctx.state.customers[c]) return { ok: false, code: 'SCH0152' };
      return { ok: true, value: c };
    },
  },
  FEAT: {
    name: 'FEAT',
    fidelity: 'ntp',
    explain: 'ld87.feat',
    parse(val) {
      const u = val.toUpperCase();
      if (!['CDP', 'NCTL', 'FCAS'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  NCOS: {
    name: 'NCOS',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      const n = Number(val);
      if (n < 0 || n > 99) return { ok: false, code: 'SCH0099' };
      return { ok: true, value: n };
    },
  },
  FRL: {
    name: 'FRL',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      const n = Number(val);
      if (n < 0 || n > 7) return { ok: false, code: 'SCH0099' };
      return { ok: true, value: n };
    },
  },
  CDP_DATA: { name: 'CDP', optional: true, fidelity: 'approx' },
  FCAS_DATA: { name: 'FCAS', optional: true, fidelity: 'approx' },
});

/** @type {OverlayDefinition} */
export const ld87 = {
  id: 87,
  name: 'ESN Data Block (CDP / NCTL / FCAS)',
  banner: 'ESN000',
  // Reference §3: no source found for this overlay's banner.
  bannerFidelity: 'approx',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('ESN000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const cust = yield ctx.ask(P.CUST);
      const feat = yield ctx.ask(P.FEAT);

      if (feat === 'NCTL') {
        const ncos = yield ctx.ask(P.NCOS);
        if (req === 'PRT') {
          const keys = ncos !== ''
            ? [ncos]
            : Object.keys(ctx.state.esn[cust].nctl).map(Number).sort((a, b) => a - b);
          ctx.print('FEAT NCTL');
          for (const k of keys) {
            const frl = ctx.state.esn[cust].nctl[k];
            if (frl === undefined) continue;
            ctx.print(`NCOS ${k}`);
            ctx.print(`FRL  ${frl}`);
          }
          continue;
        }
        if (ncos === '') {
          ctx.print('SCH0274');
          ctx.setError('SCH0274', 'ntp');
          continue;
        }
        if (req === 'OUT') {
          const draft = ctx.draft();
          delete draft.esn[cust].nctl[ncos];
          ctx.commit();
          ctx.memHeader();
          continue;
        }
        const frl = yield ctx.ask(P.FRL);
        if (frl !== '') {
          const draft = ctx.draft();
          draft.esn[cust].nctl[ncos] = frl;
          ctx.commit();
        }
        ctx.memHeader();
        continue;
      }

      if (feat === 'CDP') {
        const extra = /** @type {any} */ (ctx.state.esn[cust]);
        if (req === 'PRT') {
          ctx.print('FEAT CDP');
          ctx.print(`CDP  ${extra.cdp || ''}`);
          continue;
        }
        if (req === 'OUT') {
          const draft = ctx.draft();
          delete (/** @type {any} */ (draft.esn[cust])).cdp;
          ctx.commit();
          ctx.memHeader();
          continue;
        }
        const val = yield ctx.ask(P.CDP_DATA);
        const draft = ctx.draft();
        (/** @type {any} */ (draft.esn[cust])).cdp = val.toUpperCase();
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (feat === 'FCAS') {
        const extra = /** @type {any} */ (ctx.state.esn[cust]);
        if (req === 'PRT') {
          ctx.print('FEAT FCAS');
          ctx.print(`FCAS ${extra.fcas || ''}`);
          continue;
        }
        if (req === 'OUT') {
          const draft = ctx.draft();
          delete (/** @type {any} */ (draft.esn[cust])).fcas;
          ctx.commit();
          ctx.memHeader();
          continue;
        }
        const val = yield ctx.ask(P.FCAS_DATA);
        const draft = ctx.draft();
        (/** @type {any} */ (draft.esn[cust])).fcas = val.toUpperCase();
        ctx.commit();
        ctx.memHeader();
      }
    }
  },
};
