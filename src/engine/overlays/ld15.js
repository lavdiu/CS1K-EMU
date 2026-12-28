// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 */

const GATE_CHOICES = [
  'NET_DATA',
  'FTR_DATA',
  'TIM_DATA',
  'RDR_DATA',
  'LDN_DATA',
  'NIT_DATA',
  'INT_DATA',
  'ATT_DATA',
  'CDR_DATA',
  'PWD_DATA',
  'ANI_DATA',
  'FFC_DATA',
  'CDB',
];

/** @type {Record<string, string[]>} */
const GATE_FIELDS = {
  NET_DATA: ['OPT', 'AC2', 'FNP', 'ISDN', 'PNI'],
  FTR_DATA: ['OPT', 'DGRP', 'SPRE', 'MUS'],
  TIM_DATA: ['FLSH', 'PHDT', 'DIND', 'DIDT'],
  RDR_DATA: ['OPT', 'FNAD', 'FNAT', 'FNAL', 'CFNA'],
  LDN_DATA: ['LDN0'],
  NIT_DATA: ['OPT'],
  INT_DATA: ['OPT'],
  ATT_DATA: ['OPT'],
  CDR_DATA: ['CDR', 'NEWF', 'ICDR', 'CLID', 'TRK'],
  PWD_DATA: ['OPT'],
  ANI_DATA: ['OPT'],
  FFC_DATA: ['OPT'],
};

/** @type {Record<string, PromptSpec>} */
const P = {
  REQ: {
    name: 'REQ',
    colon: true,
    isReq: true,
    choices: ['NEW', 'CHG', 'OUT', 'END'],
    fidelity: 'ntp',
    explain: 'ld15.req',
  },
  TYPE: {
    name: 'TYPE',
    colon: true,
    choices: GATE_CHOICES,
    fidelity: 'ntp',
    explain: 'ld15.type',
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
  CUST_NEW: {
    name: 'CUST',
    fidelity: 'ntp',
    explain: 'common.cust',
    parse(val, ctx) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      const c = Number(val);
      if (c < 0 || c > 99) return { ok: false, code: 'SCH0099' };
      if (ctx.state.customers[c]) return { ok: false, code: 'SCH0182' };
      return { ok: true, value: c };
    },
  },
};

/**
 * Create a clean new customer data block and matching ESN table.
 * @param {number} custNum
 */
export function buildDefaultCustomer(custNum) {
  return {
    customer: {
      cust: custNum,
      gates: {
        NET: { OPT: '', AC2: '', FNP: '', ISDN: 'YES', PNI: '' },
        FTR: { OPT: '', DGRP: '', SPRE: '', MUS: '' },
        TIM: { FLSH: '', PHDT: '', DIND: '', DIDT: '' },
        RDR: { OPT: '', FNAD: '', FNAT: '', FNAL: '', CFNA: '' },
        LDN: { LDN0: '' },
        NIT: {},
        INT: {},
        ATT: {},
        CDR: { CDR: 'YES', NEWF: 'YES', ICDR: 'YES', CLID: 'YES', TRK: 'YES' },
        PWD: {},
        ANI: {},
        FFC: {},
      },
      cpnd: {
        cnfg: 'ALON',
        mxln: 23,
        stal: 'YES',
        dfln: 13,
        des: 'YES',
        resn: 'YES',
        cfwd: 'F',
        cfna: 'N',
        hunt: 'B',
        pkup: 'P',
        xfer: 'T',
        aaa: 'A',
        nitc: 'NI',
        names: {},
      },
    },
    esn: {
      AC1: '9',
      AC2: '',
      DLTN: 'NO',
      TGAR: 'NO',
      nctl: { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7 },
      dmi: {
        0: { del: 0, inst: '', ctyp: 'UKWN' },
        1: { del: 1, inst: '', ctyp: 'UKWN' },
      },
      rli: {},
      net: { spn: {}, npa: {}, nxx: {} },
    },
  };
}

/**
 * Apply X-deletion or keep/update on a gate field.
 * @param {Record<string, string>} gateObj
 * @param {string} field
 * @param {string} input
 */
function applyFieldInput(gateObj, field, input) {
  if (!input) return;
  const upper = input.trim().toUpperCase();
  if (upper === 'X' || (upper.startsWith('X') && gateObj[field] && upper.slice(1) === gateObj[field].toUpperCase())) {
    gateObj[field] = '';
    return;
  }
  gateObj[field] = upper;
}

/** @type {OverlayDefinition} */
export const ld15 = {
  id: 15,
  name: 'Customer Data Block',
  banner: 'CDB000',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'ntp',
  prompts: P,
  *run(ctx) {
    ctx.banner('CDB000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const type = yield ctx.ask(P.TYPE);

      if (req === 'NEW') {
        const custNum = yield ctx.ask(P.CUST_NEW);
        const draft = ctx.draft();
        const created = buildDefaultCustomer(custNum);
        draft.customers[custNum] = created.customer;
        draft.esn[custNum] = created.esn;
        if (type !== 'CDB') {
          const gateKey = type.replace('_DATA', '');
          const gateObj = draft.customers[custNum].gates[gateKey];
          const fields = GATE_FIELDS[type] || [];
          for (const field of fields) {
            const val = yield ctx.ask({
              name: field,
              optional: true,
              fidelity: 'ntp',
              explain: `ld15.${field.toLowerCase()}`,
            });
            applyFieldInput(gateObj, field, val);
          }
        }
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      const custNum = yield ctx.ask(P.CUST);

      if (req === 'OUT') {
        if (custNum === 0) {
          ctx.print('SCH0152');
          ctx.setError('SCH0152', 'ntp');
          continue;
        }
        const inUse =
          Object.values(ctx.state.terminals).some((t) => t.cust === custNum) ||
          Object.values(ctx.state.routes).some((r) => r.cust === custNum) ||
          Object.values(ctx.state.trunks).some((t) => t.cust === custNum);
        if (inUse) {
          ctx.print('CCED020');
          ctx.setError('CCED020', 'approx');
          continue;
        }
        const draft = ctx.draft();
        delete draft.customers[custNum];
        delete draft.esn[custNum];
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (req === 'CHG') {
        const draft = ctx.draft();
        const gatesToWalk = type === 'CDB'
          ? Object.keys(GATE_FIELDS)
          : [type];

        for (const gateChoice of gatesToWalk) {
          const gateKey = gateChoice.replace('_DATA', '');
          if (!draft.customers[custNum].gates[gateKey]) {
            draft.customers[custNum].gates[gateKey] = {};
          }
          const gateObj = draft.customers[custNum].gates[gateKey];
          const fields = GATE_FIELDS[gateChoice] || Object.keys(gateObj);
          for (const field of fields) {
            const val = yield ctx.ask({
              name: field,
              optional: true,
              fidelity: 'ntp',
              explain: `ld15.${field.toLowerCase()}`,
            });
            applyFieldInput(gateObj, field, val);
          }
        }
        ctx.commit();
        ctx.memHeader();
      }
    }
  },
};
