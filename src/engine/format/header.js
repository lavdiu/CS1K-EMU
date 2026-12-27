// @ts-check
import { getMemoryStats } from '../../store/rules.js';

/**
 * @typedef {import('../../store/schema.js').PbxState} PbxState
 */

/**
 * Format 24-hour HH:MM time (zero-padded).
 * @param {Date} date
 * @returns {string}
 */
export function formatTimeHHMM(date) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Format d/m/yyyy date (day and month NOT zero-padded, per reference §1.3).
 * @param {Date} date
 * @returns {string}
 */
export function formatDateDMY(date) {
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
}

/**
 * Format elapsed duration as HH:MM.
 * @param {number} ms
 * @returns {string}
 */
export function formatDurationHHMM(ms) {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/**
 * Format the CS 1000 administration overlay memory header (reference §3).
 * @param {PbxState} state
 * @returns {string[]}
 */
export function formatMemHeader(state) {
  const mem = getMemoryStats(state);
  return [
    `MEM AVAIL: (U/P): ${mem.availU} USED U P: ${mem.usedU} ${mem.usedP} TOT: ${mem.total}`,
    `DISK SPACE NEEDED: ${mem.diskKbytes} KBYTES`,
    `TNS AVAIL: ${mem.tnsAvail} USED: ${mem.tnsUsed} TOT: ${mem.tnsTotal}`,
  ];
}
