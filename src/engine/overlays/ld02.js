// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 */

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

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

    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
