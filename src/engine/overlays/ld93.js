// @ts-check

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').TenantEntry} TenantEntry
 */

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: false,
    isReq: true,
    choices: ['NEW', 'CHG', 'OUT', 'PRT', 'END'],
    fidelity: 'approx',
    explain: 'ld93.req',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!['NEW', 'CHG', 'OUT', 'PRT', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TYPE: {
    name: 'TYPE',
    colon: false,
    choices: ['TEN'],
    fidelity: 'approx',
    explain: 'ld93.type',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'TEN') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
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
  TEN: {
    name: 'TEN',
    optional: true,
    fidelity: 'approx',
    explain: 'ld93.ten',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 1 || n > 511) return { ok: false, code: 'SCH0600' };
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
      if (!/^[A-Z0-9_-]{1,12}$/.test(u)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: u };
    },
  },
  ATDN: {
    name: 'ATDN',
    optional: true,
    fidelity: 'approx',
    explain: 'ld93.atdn',
    parse(raw) {
      const u = raw.trim();
      if (!/^\d{3,7}$/.test(u)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: u };
    },
  },
  ACCS: {
    name: 'ACCS',
    optional: true,
    fidelity: 'approx',
    explain: 'ld93.accs',
    parse(raw) {
      const parts = raw.trim().split(/\s+/).filter(Boolean);
      const nums = [];
      for (const p of parts) {
        if (!/^\d+$/.test(p)) return { ok: false, code: 'SCH0600' };
        const n = Number(p);
        if (n < 1 || n > 511) return { ok: false, code: 'SCH0600' };
        if (!nums.includes(n)) nums.push(n);
      }
      return { ok: true, value: nums };
    },
  },
};

/**
 * Print one tenant entry.
 * @param {any} ctx
 * @param {TenantEntry} t
 */
function printTenant(ctx, t) {
  ctx.print('TYPE TEN');
  ctx.print(`CUST ${t.cust}`);
  ctx.print(`TEN  ${t.ten}`);
  ctx.print(`DES  ${t.des}`);
  ctx.print(`ATDN ${t.atdn || ''}`.trimEnd());
  ctx.print(`ACCS ${(t.accs || []).join(' ')}`.trimEnd());
}

/** @type {OverlayDefinition} */
export const ld93 = {
  id: 93,
  name: 'Multi-Tenant Service',
  banner: 'MTS000',
  bannerFidelity: 'approx',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('MTS000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      yield ctx.ask(P.TYPE);
      const cust = yield ctx.ask(P.CUST);
      /** @type {PbxState} */
      const state = ctx.state;
      const tenants = state.tenants || {};

      if (req === 'PRT') {
        const ten = yield ctx.ask(P.TEN);
        ctx.approx();
        if (ten !== '' && ten !== undefined) {
          const entry = tenants[ten];
          if (!entry || entry.cust !== cust) {
            ctx.print('SCH0231');
            ctx.setError('SCH0231', 'approx');
            continue;
          }
          printTenant(ctx, entry);
        } else {
          for (const entry of Object.values(tenants).filter((t) => t.cust === cust).sort((a, b) => a.ten - b.ten)) {
            printTenant(ctx, entry);
          }
        }
        continue;
      }

      const ten = yield ctx.ask({ ...P.TEN, optional: false });
      const existing = tenants[ten];

      if (req === 'OUT') {
        if (!existing || existing.cust !== cust) {
          ctx.print('SCH0231');
          ctx.setError('SCH0231', 'approx');
          continue;
        }
        const draft = ctx.draft();
        delete draft.tenants[ten];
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

      const des = (yield ctx.ask(P.DES)) || (existing ? existing.des : `TENANT_${ten}`);
      const atdn = (yield ctx.ask(P.ATDN)) || (existing ? existing.atdn : '');
      const accsAns = yield ctx.ask(P.ACCS);
      const accs = Array.isArray(accsAns) && accsAns.length > 0
        ? accsAns
        : (existing ? existing.accs : [ten]);

      const draft = ctx.draft();
      if (!draft.tenants) draft.tenants = {};
      draft.tenants[ten] = { ten, cust, des, atdn, accs };
      ctx.commit();
      ctx.approx();
      ctx.memHeader();
    }
  },
};
