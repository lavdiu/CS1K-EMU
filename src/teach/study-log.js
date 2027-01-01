// @ts-check

/**
 * Pure, DOM-free Study Log & Command Tracker.
 * Records terminal commands entered during the session, overlays visited,
 * and summarizes state changes for debriefing and Phase 1 read-only lab checks.
 *
 * @typedef {Object} StudyEntry
 * @property {string} time
 * @property {string} context
 * @property {string} command
 * @property {string} [note]
 * @property {string} [error] message code the line produced
 *
 * @typedef {Object} StudyState
 * @property {number[]} overlaysVisited
 * @property {string[]} commands
 * @property {StudyEntry[]} entries
 * @property {string[]} errors message codes the entered lines produced, oldest first
 */

/**
 * @returns {StudyState}
 */
export function createStudyState() {
  return {
    overlaysVisited: [],
    commands: [],
    entries: [],
    errors: [],
  };
}

/**
 * Record one submitted terminal line into an immutable next StudyState.
 * Masks password lines (`PASS?`).
 *
 * @param {StudyState} prev
 * @param {{
 *   phase: string,
 *   overlayId: number | null,
 *   promptName: string | null,
 *   line: string,
 *   timeStr: string,
 *   note?: string,
 *   dbChanged?: boolean,
 *   error?: string | null,
 * }} ev
 * @returns {StudyState}
 */
export function recordStudyCommand(prev, ev) {
  const isPassword = ev.phase === 'PASSWORD';
  const raw = isPassword ? '••••' : ev.line.trim();
  const displayCmd = raw === '' ? '<Enter>' : raw;

  const context = ev.overlayId !== null
    ? `LD ${ev.overlayId}${ev.promptName ? ` (${ev.promptName.trim()})` : ''}`
    : ev.phase === 'LOADER'
      ? '>'
      : ev.phase;

  const overlaysVisited = ev.overlayId !== null && !prev.overlaysVisited.includes(ev.overlayId)
    ? [...prev.overlaysVisited, ev.overlayId]
    : prev.overlaysVisited;

  const cmdUpper = isPassword ? '' : raw.toUpperCase();
  const commands = cmdUpper
    ? [...prev.commands, `${ev.overlayId ?? ev.phase}:${cmdUpper}`].slice(-500)
    : prev.commands;

  const entry = {
    time: ev.timeStr,
    context,
    command: displayCmd,
    note: ev.note ?? (ev.dbChanged ? 'DB updated' : undefined),
    error: ev.error ?? undefined,
  };

  return {
    overlaysVisited,
    commands,
    entries: [...prev.entries, entry].slice(-120),
    errors: ev.error ? [...prev.errors, ev.error].slice(-200) : prev.errors,
  };
}

/**
 * Export the study log as a readable plain-text debrief sheet.
 * @param {StudyState} study
 * @returns {string}
 */
export function formatStudyLogText(study) {
  const lines = [
    '# PBX CLI Practice Lab — Study Session Log',
    `Overlays visited: ${study.overlaysVisited.length ? study.overlaysVisited.map((n) => `LD ${n}`).join(', ') : '(none)'}`,
    '',
    'TIME   CONTEXT              COMMAND                       CHANGE / NOTE',
    '-----  -------------------  ----------------------------  ------------------------------',
  ];
  for (const e of study.entries) {
    const t = e.time.padEnd(5, ' ');
    const c = e.context.slice(0, 19).padEnd(19, ' ');
    const cmd = e.command.slice(0, 28).padEnd(28, ' ');
    lines.push(`${t}  ${c}  ${cmd}  ${e.note || ''}`.trimEnd());
  }
  return `${lines.join('\n')}\n`;
}
