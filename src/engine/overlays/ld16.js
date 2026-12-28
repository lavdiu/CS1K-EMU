// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 */

const REQS = ['NEW', 'CHG', 'OUT', 'END'];

/** @type {Record<string, PromptSpec>} */
const P = {
  REQ: {
    name: 'REQ',
    isReq: true,
    fidelity: 'ntp',
    explain: 'ld16.req',
    parse(val) {
      const upper = val.toUpperCase();
      if (!REQS.includes(upper)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: upper };
    },
  },
  TYPE: {
    name: 'TYPE',
    fidelity: 'ntp',
    explain: 'ld16.type',
    parse(val) {
      const upper = val.toUpperCase();
      if (upper !== 'RDB') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: upper };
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
  ROUT: {
    name: 'ROUT',
    fidelity: 'ntp',
    explain: 'ld16.rout',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      const r = Number(val);
      if (r < 0 || r > 511) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: r };
    },
  },
  DES: { name: 'DES', optional: true, fidelity: 'ntp', explain: 'ld16.des' },
  TKTP: {
    name: 'TKTP',
    optional: true,
    fidelity: 'ntp',
    explain: 'ld16.tktp',
    parse(val) {
      const u = val.toUpperCase();
      if (!['DID', 'COT', 'TIE', 'WAT'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  ESN: {
    name: 'ESN',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      const u = val.toUpperCase();
      if (!['YES', 'NO'].includes(u)) return { ok: false, code: 'SCH0387' };
      return { ok: true, value: u };
    },
  },
  DTRK: {
    name: 'DTRK',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      const u = val.toUpperCase();
      if (!['YES', 'NO'].includes(u)) return { ok: false, code: 'SCH0387' };
      return { ok: true, value: u };
    },
  },
  DGTP: { name: 'DGTP', optional: true, fidelity: 'ntp' },
  ISDN: {
    name: 'ISDN',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      const u = val.toUpperCase();
      if (!['YES', 'NO'].includes(u)) return { ok: false, code: 'SCH0387' };
      return { ok: true, value: u };
    },
  },
  MODE: { name: 'MODE', optional: true, fidelity: 'ntp' },
  DCH: {
    name: 'DCH',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  IFC: { name: 'IFC', optional: true, fidelity: 'approx' },
  ICOG: {
    name: 'ICOG',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      const u = val.toUpperCase();
      if (!['IAO', 'OGT', 'ICT'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  SRCH: {
    name: 'SRCH',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      const u = val.toUpperCase();
      if (!['LIN', 'RR'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TRMB: {
    name: 'TRMB',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      const u = val.toUpperCase();
      if (!['YES', 'NO'].includes(u)) return { ok: false, code: 'SCH0387' };
      return { ok: true, value: u };
    },
  },
  ACOD: { name: 'ACOD', optional: true, fidelity: 'ntp' },
  TARG: { name: 'TARG', optional: true, fidelity: 'ntp' },
  CLEN: {
    name: 'CLEN',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  CDR: {
    name: 'CDR',
    optional: true,
    fidelity: 'ntp',
    explain: 'ld16.cdr',
    parse(val) {
      const u = val.toUpperCase();
      if (!['YES', 'NO'].includes(u)) return { ok: false, code: 'SCH0387' };
      return { ok: true, value: /** @type {'YES' | 'NO'} */ (u) };
    },
  },
};

/** @type {OverlayDefinition} */
export const ld16 = {
  id: 16,
  name: 'Route Data Block',
  banner: 'RDB000',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'ntp',
  prompts: P,
  *run(ctx) {
    ctx.banner('RDB000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      yield ctx.ask(P.TYPE);
      const cust = yield ctx.ask(P.CUST);
      const rout = yield ctx.ask(P.ROUT);

      const existing = ctx.state.routes[rout];
      if (req === 'NEW' && existing) {
        ctx.print('SCH0182');
        ctx.setError('SCH0182', 'ntp');
        continue;
      }
      if ((req === 'CHG' || req === 'OUT') && !existing) {
        ctx.print('SCH0101');
        ctx.setError('SCH0101', 'ntp');
        continue;
      }

      if (req === 'OUT') {
        const draft = ctx.draft();
        delete draft.routes[rout];
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      const draft = ctx.draft();
      const rec = existing
        ? draft.routes[rout]
        : {
          cust,
          rout,
          des: '',
          tktp: 'TIE',
          esn: 'NO',
          dtrk: 'NO',
          dgtp: 'NONE',
          isdn: 'NO',
          icog: 'IAO',
          srch: 'LIN',
          trmb: 'YES',
          acod: '',
          targ: [1],
          clen: 1,
          cdr: /** @type {'YES' | 'NO'} */ ('YES'),
        };

      const des = yield ctx.ask(P.DES);
      if (des) rec.des = des.toUpperCase();

      const tktp = yield ctx.ask(P.TKTP);
      if (tktp) rec.tktp = tktp;

      const esn = yield ctx.ask(P.ESN);
      if (esn) rec.esn = esn;

      const dtrk = yield ctx.ask(P.DTRK);
      if (dtrk) rec.dtrk = dtrk;

      if (rec.dtrk === 'YES') {
        const dgtp = yield ctx.ask(P.DGTP);
        if (dgtp) rec.dgtp = dgtp.toUpperCase();
      }

      const isdn = yield ctx.ask(P.ISDN);
      if (isdn) rec.isdn = isdn;

      if (rec.isdn === 'YES') {
        const mode = yield ctx.ask(P.MODE);
        if (mode) rec.mode = mode.toUpperCase();
        const dch = yield ctx.ask(P.DCH);
        if (dch !== '') rec.dch = dch;
        const ifc = yield ctx.ask(P.IFC);
        if (ifc) rec.ifc = ifc.toUpperCase();
        else if (!rec.ifc) rec.ifc = 'NI2';
      }

      const icog = yield ctx.ask(P.ICOG);
      if (icog) rec.icog = icog;

      const srch = yield ctx.ask(P.SRCH);
      if (srch) rec.srch = srch;

      const trmb = yield ctx.ask(P.TRMB);
      if (trmb) rec.trmb = trmb;

      const acod = yield ctx.ask(P.ACOD);
      if (acod) rec.acod = acod.toUpperCase();

      const targ = yield ctx.ask(P.TARG);
      if (targ) {
        rec.targ = targ.split(/\s+/).filter((x) => /^\d+$/.test(x)).map(Number);
      }

      const clen = yield ctx.ask(P.CLEN);
      if (clen !== '') rec.clen = clen;

      if (req === 'CHG') {
        const cdr = yield ctx.ask(P.CDR);
        if (cdr) rec.cdr = cdr;
      }

      draft.routes[rout] = rec;
      ctx.commit();
      ctx.memHeader();
    }
  },
};
