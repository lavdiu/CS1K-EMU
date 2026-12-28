// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 */

const CARD_KIND_MAP = {
  NT8D02: 'DLC',
  NT8D09: 'ALC',
  NT8D14: 'XTRK',
  NT8D15: 'XTRK',
};

const P = /** @type {Record<string, PromptSpec>} */ ({
  REQ: {
    name: 'REQ',
    isReq: true,
    fidelity: 'ntp',
    explain: 'ld17.req',
    parse(val) {
      const u = val.toUpperCase();
      if (!['CHG', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TYPE: {
    name: 'TYPE',
    fidelity: 'ntp',
    explain: 'ld17.type',
    parse(val) {
      const u = val.toUpperCase();
      if (!['ADAN', 'PWD', 'CEQU', 'OVLY', 'PARM'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  ADAN: {
    name: 'ADAN',
    optional: true,
    onAbortSave: true,
    fidelity: 'capture',
    explain: 'ld17.adan',
    parse(val) {
      const parts = val.trim().toUpperCase().split(/\s+/);
      if (parts.length !== 3) return { ok: false, code: 'SCH0100' };
      const [act, dev, numStr] = parts;
      if (!['NEW', 'CHG', 'OUT'].includes(act)) return { ok: false, code: 'SCH0101' };
      if (!['TTY', 'DCH'].includes(dev)) return { ok: false, code: 'SCH0101' };
      if (!/^\d+$/.test(numStr)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: { act, dev, num: Number(numStr) } };
    },
  },
  CTYP: { name: 'CTYP', optional: true, fidelity: 'capture' },
  PORT: { name: 'PORT', optional: true, fidelity: 'capture' },
  DNUM: { name: 'DNUM', optional: true, fidelity: 'capture' },
  DES: { name: 'DES', optional: true, fidelity: 'capture' },
  FLOW: { name: 'FLOW', optional: true, fidelity: 'capture' },
  USER: { name: 'USER', optional: true, fidelity: 'capture' },
  TTYLOG: { name: 'TTYLOG', optional: true, fidelity: 'capture' },
  BANR: {
    name: 'BANR',
    optional: true,
    fidelity: 'capture',
    parse(val) {
      const u = val.toUpperCase();
      if (!['YES', 'NO'].includes(u)) return { ok: false, code: 'SCH0387' };
      return { ok: true, value: u };
    },
  },
  LOOP: {
    name: 'LOOP',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  FLTH: {
    name: 'FLTH',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  LOCK: {
    name: 'LOCK',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  LOUT: {
    name: 'LOUT',
    optional: true,
    fidelity: 'ntp',
    parse(val) {
      if (!/^\d+$/.test(val)) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: Number(val) };
    },
  },
  DLOP: {
    name: 'DLOP',
    optional: true,
    fidelity: 'ntp',
    explain: 'ld17.dlop',
    parse(val, ctx) {
      const parts = val.trim().toUpperCase().split(/\s+/);
      if (parts.length < 2 || !/^\d+$/.test(parts[0])) return { ok: false, code: 'SCH0100' };
      const loop = Number(parts[0]);
      if (loop < 0 || loop > 255) return { ok: false, code: 'SCH0122' };
      if (ctx.state.hardware.superloops[loop]) return { ok: false, code: 'SCH0121' };
      const kind = parts[1];
      const frame = parts[2] || 'ESF';
      return { ok: true, value: { loop, kind, frame } };
    },
  },
  MG_CARD: {
    name: 'MG_CARD',
    optional: true,
    fidelity: 'approx',
    explain: 'ld17.mg_card',
    parse(val, ctx) {
      const parts = val.trim().toUpperCase().split(/\s+/).filter(Boolean);
      const isOpt11c = ctx.state.meta.profile === 'OPT11C';
      let l = 0;
      let s = 0;
      let c = 0;
      let code = 'NT8D02';

      if (isOpt11c && (parts.length === 1 || (parts.length === 2 && !/^\d+$/.test(parts[1])))) {
        if (!/^\d+$/.test(parts[0])) return { ok: false, code: 'SCH0600' };
        c = Number(parts[0]);
        if (parts[1]) code = parts[1];
      } else if (parts.length === 3 || parts.length === 4) {
        if (!parts.slice(0, 3).every((p) => /^\d+$/.test(p))) return { ok: false, code: 'SCH0600' };
        [l, s, c] = parts.slice(0, 3).map(Number);
        if (parts[3]) code = parts[3];
      } else {
        return { ok: false, code: 'SCH0100' };
      }

      if (l < 0 || l > 252) return { ok: false, code: 'SCH0122' };
      if (l % 4 !== 0 || ctx.state.hardware.dloops?.[l]) return { ok: false, code: 'SCH0121' };
      if (ctx.state.hardware.superloops?.[l]?.kind === 'VIRTUAL') return { ok: false, code: 'SCH0121' };
      if (s < 0 || s > 1) return { ok: false, code: 'SCH0123' };
      if (c < 1 || c > 10) return { ok: false, code: 'SCH0124' };

      const kind = CARD_KIND_MAP[code];
      if (!kind) return { ok: false, code: 'SCH0101' };

      if (ctx.state.hardware.superloops?.[l]?.shelves?.[s]?.cards?.[c]) {
        return { ok: false, code: 'SCH0127' };
      }

      return { ok: true, value: { l, s, c, code, kind } };
    },
  },
  BKGD: { name: 'BKGD', optional: true, fidelity: 'ntp' },
  TODR: { name: 'TODR', optional: true, fidelity: 'ntp' },
  DROL: { name: 'DROL', optional: true, fidelity: 'ntp' },
  MULTI_USER: { name: 'MULTI_USER', optional: true, fidelity: 'ntp' },
  PARM_VAL: { name: 'PARM', optional: true, fidelity: 'approx' },
});

/** @type {OverlayDefinition} */
export const ld17 = {
  id: 17,
  name: 'Configuration Record',
  banner: 'CFN000',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'ntp',
  prompts: P,
  *run(ctx) {
    ctx.banner('CFN000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const type = yield ctx.ask(P.TYPE);

      if (type === 'ADAN') {
        const draft = ctx.draft();
        for (;;) {
          const adan = yield ctx.ask(P.ADAN);
          if (!adan) break;

          if (adan.dev === 'TTY') {
            if (adan.act === 'OUT') {
              const extra = /** @type {any} */ (draft);
              if (extra.ttyPorts) delete extra.ttyPorts[adan.num];
              continue;
            }
            yield ctx.ask(P.CTYP);
            yield ctx.ask(P.PORT);
            yield ctx.ask(P.DNUM);
            yield ctx.ask(P.DES);
            yield ctx.ask(P.FLOW);
            const user = yield ctx.ask(P.USER);
            yield ctx.ask(P.TTYLOG);
            const banr = yield ctx.ask(P.BANR);
            if (adan.num === draft.ttyPort.number) {
              if (user) draft.ttyPort.userClasses = user.toUpperCase().split(/\s+/).filter(Boolean);
              if (banr) draft.ttyPort.bannerEnabled = banr === 'YES';
            } else {
              const extra = /** @type {any} */ (draft);
              if (!extra.ttyPorts) extra.ttyPorts = {};
              extra.ttyPorts[adan.num] = {
                number: adan.num,
                userClasses: user ? user.toUpperCase().split(/\s+/).filter(Boolean) : ['MTC'],
                bannerEnabled: banr ? banr === 'YES' : true,
              };
            }
          } else if (adan.dev === 'DCH') {
            if (adan.act === 'OUT') {
              delete draft.hardware.dchannels[adan.num];
              continue;
            }
            yield ctx.ask(P.CTYP);
            const des = yield ctx.ask(P.DES);
            const loop = yield ctx.ask(P.LOOP);
            const existing = draft.hardware.dchannels[adan.num];
            draft.hardware.dchannels[adan.num] = {
              loop: loop !== '' ? loop : (existing?.loop ?? 12),
              app: existing?.app ?? 'OPER',
              link: existing?.link ?? 'EST ACTV',
              auto: existing?.auto ?? true,
              des: des ? des.toUpperCase() : (existing?.des ?? `DCH_${adan.num}`),
            };
          }
        }
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (type === 'PWD') {
        const draft = ctx.draft();
        const flth = yield ctx.ask(P.FLTH);
        const lock = yield ctx.ask(P.LOCK);
        const lout = yield ctx.ask(P.LOUT);
        if (flth !== '') draft.ttyPort.flth = flth;
        if (lock !== '') draft.ttyPort.lockMinutes = lock;
        if (lout !== '') (/** @type {any} */ (draft.ttyPort)).loutMinutes = lout;
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (type === 'CEQU') {
        const draft = ctx.draft();
        const dlop = yield ctx.ask(P.DLOP);
        const mgCard = yield ctx.ask(P.MG_CARD);
        if (dlop) {
          const channels = /** @type {Record<number, any>} */ ({});
          for (let ch = 1; ch <= 23; ch += 1) {
            channels[ch] = { kind: 'BEARER', status: 'UNEQ' };
          }
          channels[24] = { kind: 'DCH', status: 'IDLE' };
          draft.hardware.dloops[dlop.loop] = {
            kind: 'PRI',
            frame: dlop.frame,
            enabled: true,
            dch: 5,
            channels,
          };
        }
        if (mgCard) {
          if (!draft.hardware.superloops[mgCard.l]) {
            draft.hardware.superloops[mgCard.l] = {
              kind: 'IPMG',
              enabled: true,
              shelves: { [mgCard.s]: { cards: {} } },
            };
          }
          const loopObj = draft.hardware.superloops[mgCard.l];
          if (!loopObj.shelves[mgCard.s]) {
            loopObj.shelves[mgCard.s] = { cards: {} };
          }
          const lPad = String(mgCard.l).padStart(2, '0');
          const cPad = String(mgCard.c).padStart(2, '0');
          loopObj.shelves[mgCard.s].cards[mgCard.c] = {
            code: mgCard.code,
            kind: mgCard.kind,
            enabled: true,
            serial: `NNTM60G3${lPad}${cPad}`,
          };
          ctx.approx();
        }
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (type === 'OVLY') {
        const draft = ctx.draft();
        const bkgd = yield ctx.ask(P.BKGD);
        const todr = yield ctx.ask(P.TODR);
        const drol = yield ctx.ask(P.DROL);
        const multi = yield ctx.ask(P.MULTI_USER);
        const extra = /** @type {any} */ (draft.meta);
        extra.ovly = {
          ...(extra.ovly || {}),
          ...(bkgd ? { bkgd } : {}),
          ...(todr ? { todr: todr.toUpperCase() } : {}),
          ...(drol ? { drol: drol.toUpperCase() } : {}),
          ...(multi ? { multiUser: multi.toUpperCase() } : {}),
        };
        ctx.commit();
        ctx.memHeader();
        continue;
      }

      if (type === 'PARM') {
        const draft = ctx.draft();
        const pval = yield ctx.ask(P.PARM_VAL);
        if (pval) {
          (/** @type {any} */ (draft.meta)).parm = pval.toUpperCase();
        }
        ctx.commit();
        ctx.memHeader();
      }
    }
  },
};
