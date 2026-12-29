// @ts-check
import { STATION_LOADS } from './stations.js';
import { SYSTEM_LOADS } from './system.js';
import { TRUNK_LOADS } from './trunks.js';

/**
 * One full page per overlay ("load"). All prose is written fresh in our own words.
 *
 * @typedef {Object} LoadPage
 * @property {number} id
 * @property {'change' | 'print' | 'maintenance'} kind
 * @property {string[]} purpose Paragraphs.
 * @property {string[]} when
 * @property {Array<[cmd: string, desc: string]>} commands Every request or command the lab accepts.
 * @property {Array<{ title: string, names: Array<string | [name: string, desc: string]> }>} prompts
 *   In the order they are asked. A plain name takes its text from PROMPT_DOCS.
 * @property {import('../sample.js').Sample[]} samples
 * @property {Array<[code: string, desc: string]>} mistakes
 * @property {string} check
 * @property {string} undo
 * @property {number[]} related
 * @property {string[]} lessons
 * @property {string} approx What on this page is not confirmed.
 */

export const LOAD_KINDS = [
  { id: 'all', label: 'All' },
  { id: 'change', label: 'Change data' },
  { id: 'print', label: 'Print only' },
  { id: 'maintenance', label: 'Maintenance' },
];

/** @type {LoadPage[]} */
export const LOAD_PAGES = [...STATION_LOADS, ...TRUNK_LOADS, ...SYSTEM_LOADS].sort((a, b) => a.id - b.id);
