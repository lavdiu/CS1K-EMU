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
    explain: 'ld86.req',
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
    explain: 'ld86.feat',
    parse(val) {
      const u = val.toUpperCase();
      if (!['ESN', 'RLB', 'DGT'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  AC1: { name: 'AC1', optional: true, fidelity: 'ntp' },
  AC2: { name: 'AC2', optional: true, fidelity: 'ntp' },
  DLTN: {
    name: 'DLTN',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      const u = val.toUpperCase();
      if (!['YES', 'NO'].includes(u)) return { ok: false, code: 'SCH0387' };
      return { ok: true, value: u };
    },
  },
  TGAR: {
    name: 'TGAR',
    optional: true,
    fidelity: 'ntp',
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
  ENTR: {
    name: 'ENTR',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  ROUT: {
    name: 'ROUT',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  FRL: {
    name: 'FRL',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      const n = Number(val);
      if (n < 0 || n > 7) return { ok: false, code: 'SCH0099' };
      return { ok: true, value: n };
    },
  },
  DMI: {
    name: 'DMI',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  MFRL: {
    name: 'MFRL',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      const n = Number(val);
      if (n < 0 || n > 7) return { ok: false, code: 'SCH0099' };
      return { ok: true, value: n };
    },
  },
  DEL: {
    name: 'DEL',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  INST: { name: 'INST', optional: true, fidelity: 'capture' },
  CTYP: { name: 'CTYP', optional: true, fidelity: 'capture' },
});

/** @type {OverlayDefinition} */
export const ld86 = {
  id: 86,
  name: 'ESN Data Block (ESN / RLB / DGT)',
  banner: 'ESN000',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'ntp',
  prompts: P,
  *run(ctx) {
    ctx.banner('ESN000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const cust = yield ctx.ask(P.CUST);
      const feat = yield ctx.ask(P.FEAT);

      if (feat === 'ESN') {
        const esn = ctx.state.esn[cust];
        if (req === 'PRT') {
          ctx.print(`CUST ${cust}`);
          ctx.print(`AC1  ${esn.AC1}`);
          ctx.print(`AC2  ${esn.AC2}`);
          ctx.print(`DLTN ${esn.DLTN}`);
          ctx.print(`TGAR ${esn.TGAR}`);
          continue;
        }
        if (req === 'OUT') {
          ctx.print('SCH0101');
          ctx.setError('SCH0101', 'ntp');
          continue;
        }
        const ac1 = yield ctx.ask(P.AC1);
        const ac2 = yield ctx.ask(P.AC2);
        const dltn = yield ctx.ask(P.DLTN);
        const tgar = yield ctx.ask(P.TGAR);
        const draft = ctx.draft();
        if (ac1) draft.esn[cust].AC1 = ac1;
        if (ac2) draft.esn[cust].AC2 = ac2;
        if (dltn) draft.esn[cust].DLTN = dltn;
        if (tgar) draft.esn[cust].TGAR = tgar;
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (feat === 'RLB') {
        const rli = yield ctx.ask(P.RLI);
        if (req === 'PRT') {
          const ids = rli !== '' ? [rli] : Object.keys(ctx.state.esn[cust].rli).map(Number).sort((a, b) => a - b);
          for (const id of ids) {
            const entries = ctx.state.esn[cust].rli[id];
            if (!entries) {
              ctx.print('SCH0101');
              ctx.setError('SCH0101', 'ntp');
              continue;
            }
            for (const e of entries) {
              ctx.print('');
              ctx.print(`RLI ${id}`);
              ctx.print(`ENTR ${e.entr}`);
              ctx.print('LTER NO');
              ctx.print(`ROUT ${e.rout}`);
              ctx.print('TOD 0 ON 1 ON 2 ON 3 ON');
              ctx.print('4 ON 5 ON 6 ON 7 ON');
              ctx.print(`FRL ${e.frl}`);
              ctx.print(`DMI ${e.dmi}`);
              ctx.print('ISET 0');
              ctx.print(`MFRL ${e.mfrl}`);
            }
          }
          continue;
        }

        if (rli === '') {
          ctx.print('SCH0274');
          ctx.setError('SCH0274', 'ntp');
          continue;
        }

        if (req === 'OUT') {
          const entr = yield ctx.ask(P.ENTR);
          const draft = ctx.draft();
          if (entr === '') {
            delete draft.esn[cust].rli[rli];
          } else if (draft.esn[cust].rli[rli]) {
            draft.esn[cust].rli[rli] = draft.esn[cust].rli[rli].filter((e) => e.entr !== entr);
            if (draft.esn[cust].rli[rli].length === 0) delete draft.esn[cust].rli[rli];
          }
          ctx.commit();
          ctx.memHeader();
          continue;
        }

        const entrVal = yield ctx.ask(P.ENTR);
        const entr = entrVal === '' ? 0 : entrVal;
        const rout = yield ctx.ask(P.ROUT);
        const frl = yield ctx.ask(P.FRL);
        const dmi = yield ctx.ask(P.DMI);
        const mfrl = yield ctx.ask(P.MFRL);

        const draft = ctx.draft();
        if (!draft.esn[cust].rli[rli]) draft.esn[cust].rli[rli] = [];
        const list = draft.esn[cust].rli[rli];
        let entry = list.find((e) => e.entr === entr);
        if (!entry) {
          entry = { entr, rout: 0, frl: 0, dmi: 0, mfrl: 7 };
          list.push(entry);
        }
        if (rout !== '') entry.rout = rout;
        if (frl !== '') entry.frl = frl;
        if (dmi !== '') entry.dmi = dmi;
        if (mfrl !== '') entry.mfrl = mfrl;
        list.sort((a, b) => a.entr - b.entr);
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (feat === 'DGT') {
        const dmi = yield ctx.ask(P.DMI);
        if (req === 'PRT') {
          const ids = dmi !== '' ? [dmi] : Object.keys(ctx.state.esn[cust].dmi).map(Number).sort((a, b) => a - b);
          for (const id of ids) {
            const d = ctx.state.esn[cust].dmi[id];
            if (!d) {
              ctx.print('SCH0101');
              ctx.setError('SCH0101', 'ntp');
              continue;
            }
            ctx.print('FEAT DGT');
            ctx.print(`DMI  ${id}`);
            ctx.print(`DEL  ${d.del}`);
            ctx.print(`INST ${d.inst}`);
            ctx.print(`CTYP ${d.ctyp}`);
          }
          continue;
        }

        if (dmi === '') {
          ctx.print('SCH0274');
          ctx.setError('SCH0274', 'ntp');
          continue;
        }

        if (req === 'OUT') {
          const draft = ctx.draft();
          delete draft.esn[cust].dmi[dmi];
          ctx.commit();
          ctx.memHeader();
          continue;
        }

        const del = yield ctx.ask(P.DEL);
        const inst = yield ctx.ask(P.INST);
        const ctyp = yield ctx.ask(P.CTYP);

        const draft = ctx.draft();
        const prev = draft.esn[cust].dmi[dmi] || { del: 0, inst: '', ctyp: 'UKWN' };
        draft.esn[cust].dmi[dmi] = {
          del: del !== '' ? del : prev.del,
          inst: inst || prev.inst,
          ctyp: ctyp ? ctyp.toUpperCase() : prev.ctyp,
        };
        ctx.commit();
        ctx.memHeader();
      }
    }
  },
};
