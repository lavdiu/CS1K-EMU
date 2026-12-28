// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').DstRule} DstRule
 */

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTHS = ['', 'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/**
 * Format a Date for LD 2 TTAD output (`WED 24 11 1976 15 41 49`, reference §7.4).
 * @param {Date} date
 * @returns {string}
 */
function formatTtad(date) {
  const dow = DAYS[date.getDay()];
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear());
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${dow} ${dd} ${mm} ${yyyy} ${hh} ${min} ${ss}`;
}

/**
 * Parse month token (`1`-`12` or `JAN`-`DEC`).
 * @param {string} raw
 * @returns {number | null}
 */
function parseMonth(raw) {
  const up = raw.toUpperCase();
  const idx = MONTHS.indexOf(up);
  if (idx >= 1) return idx;
  if (/^\d+$/.test(up)) {
    const n = Number(up);
    if (n >= 1 && n <= 12) return n;
  }
  return null;
}

/**
 * Parse week token (`1`-`5` or `L` for last).
 * @param {string} raw
 * @returns {number | 'L' | null}
 */
function parseWeek(raw) {
  const up = raw.toUpperCase();
  if (up === 'L') return 'L';
  if (/^\d+$/.test(up)) {
    const n = Number(up);
    if (n >= 1 && n <= 5) return n;
  }
  return null;
}

/**
 * Parse day-of-week token (`1`-`7` where 1=SUN, or `SUN`-`SAT`).
 * @param {string} raw
 * @returns {number | null}
 */
function parseDay(raw) {
  const up = raw.toUpperCase();
  const idx = DAYS.indexOf(up);
  if (idx >= 0) return idx + 1;
  if (/^\d+$/.test(up)) {
    const n = Number(up);
    if (n >= 1 && n <= 7) return n;
  }
  return null;
}

/**
 * Format a DST rule (`MAR 2 SUN 2 (AT 02:00)`).
 * @param {DstRule} rule
 * @returns {string}
 */
function formatDstRule(rule) {
  const mon = MONTHS[rule.month] || String(rule.month);
  const wk = rule.week === 'L' ? 'LAST' : String(rule.week);
  const day = DAYS[(rule.day - 1 + 7) % 7] || 'SUN';
  const hh = String(rule.hour).padStart(2, '0');
  return `${mon} ${wk} ${day} ${rule.hour} (AT ${hh}:00)`;
}

/**
 * Ensure `dst` state exists.
 * @param {import('../../store/schema.js').PbxState} state
 */
function getDst(state) {
  return state.dst || {
    enabled: true,
    fwtm: { month: 3, week: 2, day: 1, hour: 2 },
    bwtm: { month: 11, week: 1, day: 1, hour: 2 },
    driftDir: /** @type {0 | 1} */ (1),
    driftMs: 0,
  };
}

/** @type {OverlayDefinition} */
export const ld02 = {
  id: 2,
  name: 'ld02',
  banner: 'TFC000',
  mode: 'dot',
  fidelity: 'ntp',
  execLine(line, ctx) {
    const parts = line.trim().split(/\s+/);
    const verb = parts[0].toUpperCase();

    if (verb === 'TTAD') {
      if (parts.length !== 1) {
        ctx.print('SCH0100');
        return { error: 'SCH0100', fidelity: 'approx' };
      }
      // Printing on the next line is [UNV] per reference §7.4.
      ctx.print(formatTtad(ctx.now()));
      return { fidelity: 'approx' };
    }

    if (verb === 'STAD') {
      if (parts.length !== 7) {
        ctx.print('SCH0100');
        return { error: 'SCH0100', fidelity: 'approx' };
      }
      const nums = parts.slice(1).map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
      if (nums.some((n) => Number.isNaN(n))) {
        ctx.print('SCH0600');
        return { error: 'SCH0600', fidelity: 'approx' };
      }
      const [dd, mm, yyyy, hh, min, ss] = nums;
      if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || yyyy < 1970 || yyyy > 2099 || hh < 0 || hh > 23 || min < 0 || min > 59 || ss < 0 || ss > 59) {
        ctx.print('SCH0600');
        return { error: 'SCH0600', fidelity: 'approx' };
      }
      const target = new Date(yyyy, mm - 1, dd, hh, min, ss);
      if (target.getFullYear() !== yyyy || target.getMonth() !== mm - 1 || target.getDate() !== dd) {
        ctx.print('SCH0600');
        return { error: 'SCH0600', fidelity: 'approx' };
      }
      const currentOffset = ctx.state.meta.clockOffsetMs || 0;
      const baseClockMs = ctx.now().getTime() - currentOffset;
      ctx.setClockOffset(target.getTime() - baseClockMs);
      return { fidelity: 'ntp' };
    }

    if (verb === 'TDST') {
      if (parts.length !== 1) {
        ctx.print('SCH0100');
        return { error: 'SCH0100', fidelity: 'approx' };
      }
      const dst = getDst(ctx.state);
      ctx.print(`SDST ${dst.enabled ? 'ON' : 'OFF'}`);
      ctx.print(`FWTM ${formatDstRule(dst.fwtm)}`);
      ctx.print(`BWTM ${formatDstRule(dst.bwtm)}`);
      return { fidelity: 'approx' };
    }

    if (verb === 'SDST') {
      if (parts.length !== 2) {
        ctx.print('SCH0100');
        return { error: 'SCH0100', fidelity: 'approx' };
      }
      const arg = parts[1].toUpperCase();
      if (arg !== 'ON' && arg !== 'OFF') {
        ctx.print('SCH0101');
        return { error: 'SCH0101', fidelity: 'approx' };
      }
      const draft = ctx.draft();
      if (!draft.dst) draft.dst = getDst(draft);
      draft.dst.enabled = arg === 'ON';
      ctx.commit();
      ctx.print(`SDST ${arg}`);
      return { fidelity: 'approx' };
    }

    if (verb === 'FWTM' || verb === 'BWTM') {
      if (parts.length !== 5) {
        ctx.print('SCH0100');
        return { error: 'SCH0100', fidelity: 'approx' };
      }
      const month = parseMonth(parts[1]);
      const week = parseWeek(parts[2]);
      const day = parseDay(parts[3]);
      const hour = /^\d+$/.test(parts[4]) ? Number(parts[4]) : NaN;
      if (month === null || week === null || day === null || Number.isNaN(hour) || hour < 0 || hour > 23) {
        ctx.print('SCH0600');
        return { error: 'SCH0600', fidelity: 'approx' };
      }
      /** @type {DstRule} */
      const rule = { month, week, day, hour };
      const draft = ctx.draft();
      if (!draft.dst) draft.dst = getDst(draft);
      if (verb === 'FWTM') draft.dst.fwtm = rule;
      else draft.dst.bwtm = rule;
      ctx.commit();
      ctx.print(`${verb} ${formatDstRule(rule)}`);
      return { fidelity: 'approx' };
    }

    if (verb === 'TDTA') {
      if (parts.length !== 1) {
        ctx.print('SCH0100');
        return { error: 'SCH0100', fidelity: 'approx' };
      }
      const dst = getDst(ctx.state);
      ctx.print(`SDTA ${dst.driftDir} ${dst.driftMs}`);
      return { fidelity: 'approx' };
    }

    if (verb === 'SDTA') {
      if (parts.length !== 3) {
        ctx.print('SCH0100');
        return { error: 'SCH0100', fidelity: 'approx' };
      }
      const dir = parts[1] === '0' ? 0 : parts[1] === '1' ? 1 : -1;
      const ms = /^\d+$/.test(parts[2]) ? Number(parts[2]) : NaN;
      if (dir === -1 || Number.isNaN(ms) || ms < 0 || ms > 5000) {
        ctx.print('SCH0600');
        return { error: 'SCH0600', fidelity: 'approx' };
      }
      const draft = ctx.draft();
      if (!draft.dst) draft.dst = getDst(draft);
      draft.dst.driftDir = /** @type {0 | 1} */ (dir);
      draft.dst.driftMs = ms;
      ctx.commit();
      ctx.print(`SDTA ${dir} ${ms}`);
      return { fidelity: 'approx' };
    }

    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
