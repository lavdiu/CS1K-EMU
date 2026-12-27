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
    colon: false,
    isReq: true,
    choices: ['NEW', 'CHG', 'OUT', 'PRT', 'END'],
    fidelity: 'approx',
    explain: 'ld18.req',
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
    explain: 'ld18.type',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'SSC') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  LSNO: {
    name: 'LSNO',
    fidelity: 'approx',
    explain: 'ld18.lsno',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!/^\d{1,4}$/.test(u)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: u.padStart(4, '0') };
    },
  },
  NCOS: {
    name: 'NCOS',
    optional: true,
    defaultValue: '0',
    fidelity: 'approx',
    parse(raw) {
      if (!/^\d+$/.test(raw) || Number(raw) > 99) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: raw };
    },
  },
  DNSZ: {
    name: 'DNSZ',
    optional: true,
    defaultValue: '16',
    fidelity: 'approx',
    parse(raw) {
      if (!/^\d+$/.test(raw) || Number(raw) < 4 || Number(raw) > 31) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: raw };
    },
  },
  ENTR: {
    name: 'ENTR',
    optional: true,
    fidelity: 'approx',
    explain: 'ld18.entr',
  },
};

/** @type {OverlayDefinition} */
export const ld18 = {
  id: 18,
  name: 'Speed Call Lists',
  banner: 'SSC000',
  bannerFidelity: 'approx',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('SSC000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      yield ctx.ask(P.TYPE);
      const lsno = yield ctx.ask(P.LSNO);
      /** @type {PbxState} */
      const state = ctx.state;
      const existing = state.speedCalls?.[lsno];

      if (req === 'PRT') {
        if (!existing) {
          ctx.print('SCH0231');
          ctx.setError('SCH0231', 'approx');
          continue;
        }
        ctx.approx();
        ctx.print(`TYPE SSC`);
        ctx.print(`LSNO ${existing.lsno}`);
        ctx.print(`NCOS ${existing.ncos}`);
        ctx.print(`DNSZ ${existing.dnsz}`);
        for (const [idx, num] of Object.entries(existing.entries || {}).sort(([a], [b]) => a.localeCompare(b))) {
          ctx.print(`ENTR ${idx} ${num}`);
        }
        continue;
      }

      if (req === 'OUT') {
        if (!existing) {
          ctx.print('SCH0231');
          ctx.setError('SCH0231', 'approx');
          continue;
        }
        const draft = ctx.draft();
        delete draft.speedCalls[lsno];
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

      const ncosStr = yield ctx.ask({ ...P.NCOS, defaultValue: existing ? String(existing.ncos) : '0' });
      const dnszStr = yield ctx.ask({ ...P.DNSZ, defaultValue: existing ? String(existing.dnsz) : '16' });

      const draft = ctx.draft();
      if (!draft.speedCalls) draft.speedCalls = {};
      const record = existing
        ? structuredClone(existing)
        : { lsno, ncos: Number(ncosStr), dnsz: Number(dnszStr), entries: {} };
      record.ncos = Number(ncosStr);
      record.dnsz = Number(dnszStr);

      for (;;) {
        const entr = yield ctx.ask(P.ENTR);
        if (!entr) break;
        const parts = entr.trim().toUpperCase().split(/\s+/);
        if (parts[0].startsWith('X')) {
          delete record.entries[parts[0].slice(1).padStart(4, '0')];
          continue;
        }
        if (parts.length !== 2 || !/^\d{1,4}$/.test(parts[0])) {
          ctx.print('SCH0101');
          ctx.setError('SCH0101', 'approx');
          continue;
        }
        record.entries[parts[0].padStart(4, '0')] = parts[1];
      }

      draft.speedCalls[lsno] = record;
      ctx.commit();
      ctx.approx();
      ctx.memHeader();
    }
  },
};
