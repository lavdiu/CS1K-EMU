// @ts-check

/**
 * @typedef {import('../prompt.js').PromptSpec} PromptSpec
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 * @typedef {import('../../store/schema.js').FcrTreeEntry} FcrTreeEntry
 * @typedef {import('../../store/schema.js').IdcTreeEntry} IdcTreeEntry
 */

/** @type {Record<string, PromptSpec>} */
export const P = {
  REQ: {
    name: 'REQ',
    colon: false,
    isReq: true,
    choices: ['NEW', 'CHG', 'OUT', 'PRT', 'END'],
    fidelity: 'capture',
    explain: 'ld49.req',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (!['NEW', 'CHG', 'OUT', 'PRT', 'END'].includes(u)) return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  TYPE: {
    name: 'TYPE',
    colon: false,
    choices: ['FCR', 'IDC'],
    fidelity: 'capture',
    explain: 'ld49.type',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'FCR' && u !== 'IDC') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  CUST: {
    name: 'CUST',
    optional: true,
    defaultValue: '0',
    fidelity: 'capture',
    explain: 'common.cust',
    parse(raw, ctx) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const c = Number(raw.trim());
      if (!ctx.state.customers[c]) return { ok: false, code: 'SCH0152' };
      return { ok: true, value: c };
    },
  },
  CRNO: {
    name: 'CRNO',
    optional: true,
    fidelity: 'capture',
    explain: 'ld49.crno',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 0 || n > 254) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  INIT: {
    name: 'INIT',
    optional: true,
    defaultValue: 'ALOW',
    choices: ['ALOW', 'DENY'],
    fidelity: 'capture',
    explain: 'ld49.init',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'ALOW' && u !== 'DENY') return { ok: false, code: 'SCH0101' };
      return { ok: true, value: u };
    },
  },
  CODE: {
    name: 'CODE',
    optional: true,
    fidelity: 'approx',
    explain: 'ld49.code',
  },
  DCNO: {
    name: 'DCNO',
    optional: true,
    fidelity: 'capture',
    explain: 'ld49.dcno',
    parse(raw) {
      if (!/^\d+$/.test(raw.trim())) return { ok: false, code: 'SCH0600' };
      const n = Number(raw.trim());
      if (n < 0 || n > 254) return { ok: false, code: 'SCH0600' };
      return { ok: true, value: n };
    },
  },
  SDID: {
    name: 'SDID',
    optional: true,
    defaultValue: 'NO',
    choices: ['YES', 'NO'],
    fidelity: 'capture',
    explain: 'ld49.sdid',
    parse(raw) {
      const u = raw.trim().toUpperCase();
      if (u !== 'YES' && u !== 'NO') return { ok: false, code: 'SCH0387' };
      return { ok: true, value: u };
    },
  },
  IDGT: {
    name: 'IDGT',
    optional: true,
    fidelity: 'capture',
    explain: 'ld49.idgt',
  },
  CDGT: {
    name: 'CDGT',
    optional: true,
    fidelity: 'capture',
    explain: 'ld49.cdgt',
  },
};

/**
 * Print one FCR (NFCR) code restriction tree.
 * @param {any} ctx
 * @param {FcrTreeEntry} tree
 */
function printFcrTree(ctx, tree) {
  ctx.print(`CRNO ${tree.crno}`);
  ctx.print(`INIT ${tree.init}`);
  const printGroup = (label, list) => {
    if (!list || list.length === 0) return;
    list.forEach((digits, idx) => {
      ctx.print(`${idx === 0 ? label.padEnd(5, ' ') : '     '}${digits}`);
    });
  };
  printGroup('ALOW', tree.alow);
  printGroup('DENY', tree.deny);
  printGroup('BYPS', tree.byps);
}

/**
 * Print one IDC (Incoming DID Digit Conversion) tree.
 * @param {any} ctx
 * @param {IdcTreeEntry} tree
 */
function printIdcTree(ctx, tree) {
  ctx.print(`DCNO ${tree.dcno}`);
  ctx.print(`SDID ${tree.sdid}`);
  ctx.print('IDGT     CDGT');
  const keys = Object.keys(tree.entries || {}).sort((a, b) => a.localeCompare(b));
  for (const idgt of keys) {
    ctx.print(`${idgt.padEnd(9, ' ')}${tree.entries[idgt]}`);
  }
}

/** @type {OverlayDefinition} */
export const ld49 = {
  id: 49,
  name: 'Flexible Code Restriction & Digit Conversion',
  banner: 'DGT000',
  bannerFidelity: 'capture',
  mode: 'prompt',
  showMemHeader: true,
  fidelity: 'approx',
  prompts: P,
  *run(ctx) {
    ctx.banner('DGT000');
    ctx.memHeader();

    for (;;) {
      const req = yield ctx.ask(P.REQ);
      if (req === 'END') return;

      const type = yield ctx.ask(P.TYPE);
      const cust = yield ctx.ask(P.CUST);
      /** @type {PbxState} */
      const state = ctx.state;

      if (type === 'FCR') {
        const trees = state.fcrTrees || {};

        if (req === 'PRT') {
          const crno = yield ctx.ask(P.CRNO);
          ctx.approx();
          if (crno !== '' && crno !== undefined) {
            const tree = trees[crno];
            if (!tree || tree.cust !== cust) {
              ctx.print('SCH0231');
              ctx.setError('SCH0231', 'approx');
              continue;
            }
            printFcrTree(ctx, tree);
          } else {
            const matching = Object.values(trees)
              .filter((t) => t.cust === cust)
              .sort((a, b) => a.crno - b.crno);
            for (const tree of matching) {
              printFcrTree(ctx, tree);
            }
          }
          continue;
        }

        const crno = yield ctx.ask({ ...P.CRNO, optional: false });
        const existing = trees[crno];

        if (req === 'OUT') {
          if (!existing || existing.cust !== cust) {
            ctx.print('SCH0231');
            ctx.setError('SCH0231', 'approx');
            continue;
          }
          const draft = ctx.draft();
          delete draft.fcrTrees[crno];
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

        const init = yield ctx.ask({
          ...P.INIT,
          defaultValue: existing ? existing.init : 'ALOW',
        });

        /** @type {FcrTreeEntry} */
        const nextTree = existing
          ? structuredClone(existing)
          : { crno, cust, init, alow: [], deny: [], byps: [] };
        nextTree.init = init;

        for (;;) {
          const rawCode = yield ctx.ask(P.CODE);
          if (!rawCode) break;
          const parts = rawCode.trim().toUpperCase().split(/\s+/);
          if (parts[0].startsWith('X')) {
            const target = parts[0].slice(1) || parts[1] || '';
            if (!/^\d+$/.test(target)) {
              ctx.print('SCH0600');
              ctx.setError('SCH0600', 'capture');
              continue;
            }
            nextTree.alow = nextTree.alow.filter((d) => d !== target);
            nextTree.deny = nextTree.deny.filter((d) => d !== target);
            nextTree.byps = nextTree.byps.filter((d) => d !== target);
            continue;
          }
          const action = parts[0];
          const digits = parts[1];
          if (!['ALOW', 'DENY', 'BYPS'].includes(action) || !digits || !/^\d{1,16}$/.test(digits)) {
            ctx.print('SCH0101');
            ctx.setError('SCH0101', 'approx');
            continue;
          }
          nextTree.alow = nextTree.alow.filter((d) => d !== digits);
          nextTree.deny = nextTree.deny.filter((d) => d !== digits);
          nextTree.byps = nextTree.byps.filter((d) => d !== digits);
          if (action === 'ALOW') nextTree.alow.push(digits);
          else if (action === 'DENY') nextTree.deny.push(digits);
          else nextTree.byps.push(digits);
        }

        const draft = ctx.draft();
        if (!draft.fcrTrees) draft.fcrTrees = {};
        draft.fcrTrees[crno] = nextTree;
        ctx.commit();
        ctx.approx();
        ctx.memHeader();
        continue;
      }

      // TYPE === 'IDC' (Incoming DID Digit Conversion)
      const idcTrees = state.idcTrees || {};

      if (req === 'PRT') {
        const dcno = yield ctx.ask(P.DCNO);
        ctx.approx();
        if (dcno !== '' && dcno !== undefined) {
          const tree = idcTrees[dcno];
          if (!tree || tree.cust !== cust) {
            ctx.print('SCH0231');
            ctx.setError('SCH0231', 'approx');
            continue;
          }
          printIdcTree(ctx, tree);
        } else {
          const matching = Object.values(idcTrees)
            .filter((t) => t.cust === cust)
            .sort((a, b) => a.dcno - b.dcno);
          for (const tree of matching) {
            printIdcTree(ctx, tree);
          }
        }
        continue;
      }

      const dcno = yield ctx.ask({ ...P.DCNO, optional: false });
      const existing = idcTrees[dcno];

      if (req === 'OUT') {
        if (!existing || existing.cust !== cust) {
          ctx.print('SCH0231');
          ctx.setError('SCH0231', 'approx');
          continue;
        }
        const draft = ctx.draft();
        delete draft.idcTrees[dcno];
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

      const sdid = req === 'NEW'
        ? yield ctx.ask({ ...P.SDID, defaultValue: 'NO' })
        : (existing?.sdid || 'NO');

      /** @type {IdcTreeEntry} */
      const nextTree = existing
        ? structuredClone(existing)
        : { dcno, cust, sdid, entries: {} };
      nextTree.sdid = sdid;

      for (;;) {
        const rawIdgt = yield ctx.ask(P.IDGT);
        if (!rawIdgt) break;
        const parts = rawIdgt.trim().toUpperCase().split(/\s+/);
        const incoming = parts[0];
        if (!/^\d{1,16}$/.test(incoming)) {
          ctx.print('SCH0600');
          ctx.setError('SCH0600', 'capture');
          continue;
        }
        let replacement = parts[1];
        if (!replacement) {
          replacement = (yield ctx.ask(P.CDGT)) || '';
          replacement = replacement.trim().toUpperCase();
        }
        if (!replacement) continue;
        if (replacement === 'X') {
          delete nextTree.entries[incoming];
          continue;
        }
        if (!/^\d{1,16}$/.test(replacement)) {
          ctx.print('SCH0600');
          ctx.setError('SCH0600', 'capture');
          continue;
        }
        nextTree.entries[incoming] = replacement;
      }

      const draft = ctx.draft();
      if (!draft.idcTrees) draft.idcTrees = {};
      draft.idcTrees[dcno] = nextTree;
      ctx.commit();
      ctx.approx();
      ctx.memHeader();
    }
  },
};
