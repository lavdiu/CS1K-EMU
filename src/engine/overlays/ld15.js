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
  CDR_DATA: ['OPT'],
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
};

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
      const custNum = yield ctx.ask(P.CUST);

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
      } else {
        ctx.print('SCH0152');
        ctx.setError('SCH0152', 'ntp');
      }
    }
  },
};
