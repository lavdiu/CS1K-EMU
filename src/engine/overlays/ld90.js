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
    explain: 'ld90.req',
    parse(val) {
      const u = val.toUpperCase();
      if (!['NEW', 'CHG', 'OUT', 'PRT', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  CUST: {
    name: 'CUST',
    fidelity: 'capture',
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
    fidelity: 'capture',
    parse(val) {
      const u = val.toUpperCase();
      if (u !== 'NET') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TRAN: {
    name: 'TRAN',
    fidelity: 'capture',
    parse(val) {
      const u = val.toUpperCase();
      if (u !== 'AC1') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TYPE: {
    name: 'TYPE',
    fidelity: 'capture',
    parse(val) {
      const u = val.toUpperCase();
      if (!['SPN', 'NPA', 'NXX'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  SPN: {
    name: 'SPN',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: val };
    },
  },
  NPA: {
    name: 'NPA',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: val };
    },
  },
  NXX: {
    name: 'NXX',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: val };
    },
  },
  FLEN: {
    name: 'FLEN',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  INPL: {
    name: 'INPL',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      const u = val.toUpperCase();
      if (!['YES', 'NO'].includes(u)) return { ok: false, code: 'SCH0387' };
      return { ok: true, value: u };
    },
  },
  RLI: {
    name: 'RLI',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  SDRR: { name: 'SDRR', optional: true, fidelity: 'capture' },
  ITEI: { name: 'ITEI', optional: true, fidelity: 'capture' },
});

/** @type {OverlayDefinition} */
export const ld90 = {
  id: 90,
  name: 'ESN Network Translation',
  banner: 'ESN000',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'capture',
  prompts: P,
  *run(ctx) {
    ctx.banner('ESN000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const cust = yield ctx.ask(P.CUST);
      yield ctx.ask(P.FEAT);
      yield ctx.ask(P.TRAN);
      const type = yield ctx.ask(P.TYPE);

      if (type === 'SPN') {
        const spn = yield ctx.ask(P.SPN);
        if (req === 'PRT') {
          const keys = spn ? [spn] : Object.keys(ctx.state.esn[cust].net.spn).sort();
          for (const k of keys) {
            const rec = ctx.state.esn[cust].net.spn[k];
            if (!rec) {
              ctx.print('SCH0101');
              ctx.setError('SCH0101', 'ntp');
              continue;
            }
            ctx.print('');
            ctx.print(`SPN  ${k}`);
            ctx.print(`FLEN ${rec.flen}`);
            ctx.print(`INPL ${rec.inpl}`);
            ctx.print(`RLI  ${rec.rli}`);
            ctx.print('SDRR NONE');
            ctx.print('ITEI NONE');
          }
          continue;
        }
        if (!spn) {
          ctx.print('SCH0274');
          ctx.setError('SCH0274', 'ntp');
          continue;
        }
        if (req === 'OUT') {
          const draft = ctx.draft();
          delete draft.esn[cust].net.spn[spn];
          ctx.commit();
          ctx.memHeader();
          continue;
        }
        const flen = yield ctx.ask(P.FLEN);
        const inpl = yield ctx.ask(P.INPL);
        const rli = yield ctx.ask(P.RLI);
        yield ctx.ask(P.SDRR);
        yield ctx.ask(P.ITEI);

        const draft = ctx.draft();
        const prev = draft.esn[cust].net.spn[spn] || { flen: spn.length, inpl: 'YES', rli: 1 };
        draft.esn[cust].net.spn[spn] = {
          flen: flen !== '' ? flen : prev.flen,
          inpl: inpl || prev.inpl,
          rli: rli !== '' ? rli : prev.rli,
        };
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      const tableKey = type === 'NPA' ? 'npa' : 'nxx';
      const code = yield ctx.ask(type === 'NPA' ? P.NPA : P.NXX);
      if (req === 'PRT') {
        const keys = code ? [code] : Object.keys(ctx.state.esn[cust].net[tableKey]).sort();
        for (const k of keys) {
          const rec = ctx.state.esn[cust].net[tableKey][k];
          if (!rec) continue;
          ctx.print(`${type}  ${k}`);
          ctx.print(`RLI  ${rec.rli}`);
        }
        continue;
      }
      if (!code) {
        ctx.print('SCH0274');
        ctx.setError('SCH0274', 'ntp');
        continue;
      }
      if (req === 'OUT') {
        const draft = ctx.draft();
        delete draft.esn[cust].net[tableKey][code];
        ctx.commit();
        ctx.memHeader();
        continue;
      }
      const rli = yield ctx.ask(P.RLI);
      const draft = ctx.draft();
      const prev = draft.esn[cust].net[tableKey][code] || { rli: 1 };
      draft.esn[cust].net[tableKey][code] = {
        rli: rli !== '' ? rli : prev.rli,
      };
      ctx.commit();
      ctx.memHeader();
    }
  },
};
