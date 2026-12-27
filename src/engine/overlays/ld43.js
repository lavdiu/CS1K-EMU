// @ts-check

/**
 * @typedef {import('../runner.js').OverlayDefinition} OverlayDefinition
 * @typedef {import('../../store/schema.js').DumpRecord} DumpRecord
 */

/**
 * Format Date as `dd/mm/yyyy` and `hh:mm:ss` for LD 43 DAT records (reference §7.3).
 * @param {Date} date
 * @returns {{ dateStr: string, timeStr: string }}
 */
function formatDumpDateTime(date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear());
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return {
    dateStr: `${dd}/${mm}/${yyyy}`,
    timeStr: `${hh}:${min}:${ss}`,
  };
}

/** @type {OverlayDefinition} */
export const ld43 = {
  id: 43,
  name: 'ld43',
  banner: 'EDD000',
  mode: 'dot',
  fidelity: 'capture',
  execLine(line, ctx) {
    const parts = line.trim().toUpperCase().split(/\s+/);
    const cmd = parts.join(' ');

    if (cmd === 'DAT') {
      ctx.print('DATABASE ISSUE DATE(d/m/y)/TIME SIZE(bytes) SEQNO');
      for (const d of ctx.state.meta.dumps || []) {
        ctx.print(`${d.slot} ${d.releaseTag} ${d.dateStr} at ${d.timeStr} ${d.sizeBytes} ${d.seqNo}`);
      }
      return { fidelity: 'capture' };
    }

    if (cmd === 'EDD' || cmd === 'EDD CLR' || cmd === 'EDD NBK') {
      const draft = ctx.draft();
      const nextSeq = (draft.meta.dbSeq || 0) + 1;
      draft.meta.dbSeq = nextSeq;

      const { dateStr, timeStr } = formatDumpDateTime(ctx.now());
      const oldMain = (draft.meta.dumps || []).find((d) => d.slot === 'Main') || draft.meta.dumps?.[0];
      const releaseTag = oldMain?.releaseTag || '750Q';
      const sizeBytes = oldMain?.sizeBytes || 345088;
      const sizeKbytes = Math.max(1, Math.round(sizeBytes / 1024) + 540);

      /** @type {DumpRecord} */
      const newMain = {
        slot: 'Main',
        releaseTag,
        dateStr,
        timeStr,
        sizeBytes,
        seqNo: nextSeq,
      };
      /** @type {DumpRecord} */
      const newSecondary = oldMain
        ? { ...oldMain, slot: 'Secondary' }
        : { slot: 'Secondary', releaseTag, dateStr, timeStr, sizeBytes, seqNo: nextSeq - 1 };
      /** @type {DumpRecord} */
      const newBackup = {
        ...newMain,
        slot: 'Backup',
      };

      draft.meta.dumps = cmd === 'EDD NBK'
        ? [newMain, newSecondary, ...(draft.meta.dumps || []).filter((d) => d.slot === 'Backup')]
        : [newMain, newSecondary, newBackup];

      ctx.commit();
      ctx.commitEdd();

      ctx.printLines([
        `DB SEQ NUM = ${nextSeq}`,
        'CONFIG',
        'PHYSICAL MAP',
        'BCS TEMPLATE',
        'PBX TEMPLATE',
        'SUPER',
        'CUST',
        'ROUTE',
        'LTN TN',
        'CHECKING',
        `SIZE (KBYTES) = ${sizeKbytes}`,
        'DATADUMP COMPLETE',
      ]);
      if (cmd !== 'EDD NBK') {
        ctx.print('Starting database backup');
        ctx.print('Database backup Complete!');
      }
      return { fidelity: cmd === 'EDD' ? 'capture' : 'approx' };
    }

    ctx.print('SCH0101');
    return { error: 'SCH0101', fidelity: 'approx' };
  },
};
