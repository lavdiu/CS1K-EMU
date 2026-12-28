// @ts-check

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').GroupHuntEntry} GroupHuntEntry
 */

/**
 * Format a Group Hunt (GHT) list printout (shared with LD 20).
 * @param {GroupHuntEntry} gh
 * @returns {string[]}
 */
export function formatGroupHuntBlock(gh) {
  const lines = [
    `GHLN ${gh.lsno}`,
    'TYPE GHT',
    `CUST ${gh.cust}`,
    `PLDN ${gh.pldn || ''}`.trimEnd(),
    `HTYP ${gh.htyp}`,
    `DNSZ ${gh.dnsz}`,
    `SIZE ${gh.size}`,
  ];
  const entries = gh.members || {};
  const keys = Object.keys(entries).map(Number).sort((a, b) => a - b);
  for (const idx of keys) {
    lines.push(`STOR ${idx} ${entries[String(idx)]}`);
  }
  return lines;
}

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
    choices: ['SSC', 'GHT'],
    fidelity: 'approx',
    explain: 'ld18.type',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'SSC' && u !== 'GHT') return { ok: false, code: 'SCH0101' };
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
  CUST: {
    name: 'CUST',
    optional: true,
    defaultValue: '0',
    fidelity: 'ntp',
    explain: 'common.cust',
    parse(raw, ctx) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const c = Number(raw.trim());
      if (!ctx.state.customers[c]) return { ok: false, code: 'SCH0152' };
      return { ok: true, value: c };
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
  SIZE: {
    name: 'SIZE',
    optional: true,
    defaultValue: '8',
    fidelity: 'approx',
    explain: 'ld18.size',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 1 || n > 64) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  PLDN: {
    name: 'PLDN',
    optional: true,
    fidelity: 'approx',
    explain: 'ld18.pldn',
    parse(raw) {
      const t = raw.trim();
      if (!/^\d{3,7}$/.test(t)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: t };
    },
  },
  HTYP: {
    name: 'HTYP',
    optional: true,
    defaultValue: 'RRB',
    choices: ['LIN', 'RRB'],
    fidelity: 'approx',
    explain: 'ld18.htyp',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'LIN' && u !== 'RRB') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  ENTR: {
    name: 'ENTR',
    optional: true,
    fidelity: 'approx',
    explain: 'ld18.entr',
  },
  STOR: {
    name: 'STOR',
    optional: true,
    fidelity: 'approx',
    explain: 'ld18.stor',
  },
};

/** @type {OverlayDefinition} */
export const ld18 = {
  id: 18,
  name: 'Speed Call & Group Hunt Lists',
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

      const type = yield ctx.ask(P.TYPE);
      const lsno = yield ctx.ask(P.LSNO);
      /** @type {PbxState} */
      const state = ctx.state;

      if (type === 'GHT') {
        const existing = state.groupHunts?.[lsno];

        if (req === 'PRT') {
          if (!existing) {
            ctx.print('SCH0231');
            ctx.setError('SCH0231', 'approx');
            continue;
          }
          ctx.approx();
          for (const line of formatGroupHuntBlock(existing)) {
            ctx.print(line);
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
          delete draft.groupHunts[lsno];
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

        const cust = req === 'NEW'
          ? yield ctx.ask(P.CUST)
          : (existing?.cust ?? 0);
        const dnszStr = yield ctx.ask({ ...P.DNSZ, defaultValue: existing ? String(existing.dnsz) : '4' });
        const sizeVal = yield ctx.ask({ ...P.SIZE, defaultValue: existing ? String(existing.size) : '8' });
        const pldnVal = (yield ctx.ask(P.PLDN)) || (existing ? existing.pldn : '');
        const htypVal = yield ctx.ask({ ...P.HTYP, defaultValue: existing ? existing.htyp : 'RRB' });

        /** @type {GroupHuntEntry} */
        const record = existing
          ? structuredClone(existing)
          : { lsno, cust, pldn: pldnVal, htyp: htypVal, dnsz: Number(dnszStr), size: Number(sizeVal), members: {} };
        record.dnsz = Number(dnszStr);
        record.size = Number(sizeVal);
        record.pldn = pldnVal;
        record.htyp = htypVal;

        for (;;) {
          const stor = yield ctx.ask(P.STOR);
          if (!stor) break;
          const parts = stor.trim().toUpperCase().split(/\s+/);
          if (parts[0].startsWith('X')) {
            const idxStr = parts[0].slice(1);
            if (!/^\d{1,2}$/.test(idxStr)) {
              ctx.print('SCH0600');
              ctx.setError('SCH0600', 'capture');
              continue;
            }
            delete record.members[String(Number(idxStr))];
            continue;
          }
          if (parts.length !== 2 || !/^\d{1,2}$/.test(parts[0]) || !/^\d{3,7}$/.test(parts[1])) {
            ctx.print('SCH0101');
            ctx.setError('SCH0101', 'approx');
            continue;
          }
          const idx = Number(parts[0]);
          if (idx >= record.size) {
            ctx.print('SCH0600');
            ctx.setError('SCH0600', 'capture');
            continue;
          }
          record.members[String(idx)] = parts[1];
        }

        const draft = ctx.draft();
        if (!draft.groupHunts) draft.groupHunts = {};
        draft.groupHunts[lsno] = record;
        ctx.commit();
        ctx.approx();
        ctx.memHeader();
        continue;
      }

      // TYPE === 'SSC' (System Speed Call)
      const existing = state.speedCalls?.[lsno];

      if (req === 'PRT') {
        if (!existing) {
          ctx.print('SCH0231');
          ctx.setError('SCH0231', 'approx');
          continue;
        }
        ctx.approx();
        ctx.print('TYPE SSC');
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
