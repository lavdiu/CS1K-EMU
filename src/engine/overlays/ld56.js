// @ts-check

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').FtcTableEntry} FtcTableEntry
 */

const VALID_TONE_SOURCES = ['SRC1', 'SRC2', 'SRC3', 'SRC4', 'SRC5', 'SRC6', 'SRC7', 'SRC8'];

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: false,
    isReq: true,
    choices: ['NEW', 'CHG', 'OUT', 'PRT', 'END'],
    fidelity: 'approx',
    explain: 'ld56.req',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!['NEW', 'CHG', 'OUT', 'PRT', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TYPE: {
    name: 'TYPE',
    colon: false,
    choices: ['FTC', 'DTAD'],
    fidelity: 'approx',
    explain: 'ld56.type',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'FTC' && u !== 'DTAD') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TABL: {
    name: 'TABL',
    optional: true,
    fidelity: 'approx',
    explain: 'ld56.tabl',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 0 || n > 31) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  DES: {
    name: 'DES',
    optional: true,
    fidelity: 'approx',
    explain: 'common.des',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!/^[A-Z0-9_-]{1,16}$/.test(u)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: u };
    },
  },
  XTON: {
    name: 'XTON',
    optional: true,
    defaultValue: '4',
    fidelity: 'approx',
    explain: 'ld56.xton',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 0 || n > 255) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  XCAD: {
    name: 'XCAD',
    optional: true,
    defaultValue: '0',
    fidelity: 'approx',
    explain: 'ld56.xcad',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 0 || n > 255) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  DDGT: {
    name: 'DDGT',
    optional: true,
    fidelity: 'approx',
    explain: 'ld56.ddgt',
    parse(raw) {
      const u = raw.trim();
      if (!/^\d{1,5}$/.test(u)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: u };
    },
  },
  TONE: {
    name: 'TONE',
    optional: true,
    defaultValue: 'SRC1',
    choices: VALID_TONE_SOURCES,
    fidelity: 'approx',
    explain: 'ld56.tone',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!VALID_TONE_SOURCES.includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
};

/**
 * Print one FTC table.
 * @param {any} ctx
 * @param {FtcTableEntry} t
 */
function printFtcTable(ctx, t) {
  ctx.print('TYPE FTC');
  ctx.print(`TABL ${t.tabl}`);
  ctx.print(`DES  ${t.des}`);
  ctx.print(`XTON ${t.xton}`);
  ctx.print(`XCAD ${t.xcad}`);
  const ndr = t.ndr || {};
  ctx.print(`NDR1 ${ndr.NDR1 ?? 1}  NDR2 ${ndr.NDR2 ?? 2}  NDR3 ${ndr.NDR3 ?? 3}  NDR4 ${ndr.NDR4 ?? 4}`);
}

/** @type {OverlayDefinition} */
export const ld56 = {
  id: 56,
  name: 'Flexible Tones & Cadences',
  banner: 'FTC000',
  bannerFidelity: 'approx',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('FTC000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const type = yield ctx.ask(P.TYPE);
      /** @type {PbxState} */
      const state = ctx.state;

      if (type === 'FTC') {
        const tables = state.ftcTables || {};

        if (req === 'PRT') {
          const tabl = yield ctx.ask(P.TABL);
          ctx.approx();
          if (tabl !== '' && tabl !== undefined) {
            const entry = tables[tabl];
            if (!entry) {
              ctx.print('SCH1257');
              ctx.setError('SCH1257', 'approx');
              continue;
            }
            printFtcTable(ctx, entry);
          } else {
            for (const entry of Object.values(tables).sort((a, b) => a.tabl - b.tabl)) {
              printFtcTable(ctx, entry);
            }
          }
          continue;
        }

        const tabl = yield ctx.ask({ ...P.TABL, optional: false });
        const existing = tables[tabl];

        if (req === 'OUT') {
          if (!existing) {
            ctx.print('SCH1257');
            ctx.setError('SCH1257', 'approx');
            continue;
          }
          const draft = ctx.draft();
          delete draft.ftcTables[tabl];
          ctx.commit();
          ctx.memHeader();
          continue;
        }

        if (req === 'NEW' && existing) {
          ctx.print('SCH1256');
          ctx.setError('SCH1256', 'approx');
          continue;
        }
        if (req === 'CHG' && !existing) {
          ctx.print('SCH1257');
          ctx.setError('SCH1257', 'approx');
          continue;
        }

        const des = (yield ctx.ask(P.DES)) || (existing ? existing.des : `TABLE_${tabl}`);
        const xton = yield ctx.ask({ ...P.XTON, defaultValue: existing ? String(existing.xton) : '4' });
        const xcad = yield ctx.ask({ ...P.XCAD, defaultValue: existing ? String(existing.xcad) : '0' });

        const draft = ctx.draft();
        if (!draft.ftcTables) draft.ftcTables = {};
        draft.ftcTables[tabl] = {
          tabl,
          des,
          xton: Number(xton),
          xcad: Number(xcad),
          ndr: existing?.ndr || { NDR1: 1, NDR2: 2, NDR3: 3, NDR4: 4 },
        };
        ctx.commit();
        ctx.approx();
        ctx.memHeader();
        continue;
      }

      // TYPE === 'DTAD' (Special Dial Tone After Dialed Digits)
      const rules = state.dtadRules || {};

      if (req === 'PRT') {
        ctx.approx();
        ctx.print('TYPE DTAD');
        const keys = Object.keys(rules).sort((a, b) => a.localeCompare(b));
        if (keys.length === 0) {
          ctx.print('NONE');
        } else {
          for (const ddgt of keys) {
            ctx.print(`DDGT ${ddgt.padEnd(6, ' ')} TONE ${rules[ddgt]}`);
          }
        }
        continue;
      }

      if (req === 'OUT') {
        const ddgt = yield ctx.ask({ ...P.DDGT, optional: false });
        if (!rules[ddgt]) {
          ctx.print('SCH0231');
          ctx.setError('SCH0231', 'approx');
          continue;
        }
        const draft = ctx.draft();
        delete draft.dtadRules[ddgt];
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      const draft = ctx.draft();
      if (!draft.dtadRules) draft.dtadRules = {};
      let updated = false;
      for (;;) {
        const ddgt = yield ctx.ask(P.DDGT);
        if (!ddgt) break;
        const tone = yield ctx.ask({ ...P.TONE, defaultValue: draft.dtadRules[ddgt] || 'SRC1' });
        draft.dtadRules[ddgt] = tone;
        updated = true;
      }
      if (updated) {
        ctx.commit();
        ctx.approx();
        ctx.memHeader();
      }
    }
  },
};
