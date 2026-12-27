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
    explain: 'ld97.req',
    parse(val) {
      const u = val.toUpperCase();
      if (!['CHG', 'PRT', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TYPE: {
    name: 'TYPE',
    fidelity: 'ntp',
    explain: 'ld97.type',
    parse(val) {
      const u = val.toUpperCase();
      if (u !== 'SUPL') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  SUPL: {
    name: 'SUPL',
    fidelity: 'ntp',
    explain: 'ld97.supl',
    parse(val, ctx) {
      const u = val.trim().toUpperCase();
      const m = u.match(/^V?(\d+)$/);
      if (!m) return { ok: false, code: 'SCH0600' };
      const num = Number(m[1]);
      if (num < 0 || num > 252) return { ok: false, code: 'SCH0122' };
      if (num % 4 !== 0) return { ok: false, code: 'SCH0121' };
      if (ctx.state.hardware.dloops[num]) return { ok: false, code: 'SCH0121' };
      return { ok: true, value: { num, isVirtual: u.startsWith('V') } };
    },
  },
});

/** @type {OverlayDefinition} */
export const ld97 = {
  id: 97,
  name: 'Superloop Configuration',
  banner: 'SUP000',
  // Reference §3: no source found for this overlay's banner.
  bannerFidelity: 'approx',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('SUP000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      yield ctx.ask(P.TYPE);

      if (req === 'PRT') {
        const nums = Object.keys(ctx.state.hardware.superloops).map(Number).sort((a, b) => a - b);
        for (const l of nums) {
          const loop = ctx.state.hardware.superloops[l];
          const label = loop.kind === 'VIRTUAL' ? `V${String(l).padStart(3, '0')}` : String(l).padStart(3, '0');
          ctx.print(`SUPL ${label}  ${loop.kind}`);
        }
        continue;
      }

      const supl = yield ctx.ask(P.SUPL);
      const existing = ctx.state.hardware.superloops[supl.num];
      if (existing) {
        ctx.print('SCH0127');
        ctx.setError('SCH0127', 'ntp');
        continue;
      }

      const draft = ctx.draft();
      draft.hardware.superloops[supl.num] = {
        kind: supl.isVirtual ? 'VIRTUAL' : 'IPMG',
        enabled: true,
        shelves: { 0: { cards: {} } },
      };
      ctx.commit();
      ctx.memHeader();
    }
  },
};
