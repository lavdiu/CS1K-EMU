// @ts-check
import { BASICS_LESSONS } from './lessons/basics.js';
import { CARD_LESSONS } from './lessons/cards.js';
import { FEATURE_LESSONS } from './lessons/features.js';
import { LINE_LESSONS } from './lessons/lines.js';
import { MAINTENANCE_LESSONS } from './lessons/maintenance.js';
import { TRUNK_LESSONS } from './lessons/trunks.js';

/**
 * Reading course: tracks, lessons in reading order, and links to labs and walkthroughs.
 * All prose is written fresh in our own words for educational use.
 *
 * @typedef {'start-here' | 'basics' | 'cards' | 'lines' | 'maintenance' | 'trunks-esn' | 'features-ip'} LessonCategory
 *
 * @typedef {Object} LessonSection
 * @property {string} heading
 * @property {string} body
 * @property {string[]} [points]
 * @property {import('./sample.js').Sample} [sample] Replayed through the engine when shown.
 * @property {string} [code] Fixed text, for things that are not a session.
 * @property {string} [approx] What in this section is not confirmed.
 *
 * @typedef {Object} LessonSource
 * @property {string} id Also the key of the "read" mark in localStorage, so never rename one.
 * @property {LessonCategory} category
 * @property {string} title
 * @property {string} summary
 * @property {LessonSection[]} sections
 * @property {string} tryIt
 *
 * @typedef {LessonSource & { level: string }} TutorialLesson `level` is the number and track shown in the list.
 */

/** In reading order. */
export const LESSON_TRACKS = [
  { id: 'all', label: 'All' },
  { id: 'start-here', label: 'Start here' },
  { id: 'basics', label: 'Basics' },
  { id: 'cards', label: 'Cards & loops' },
  { id: 'lines', label: 'Phones & names' },
  { id: 'maintenance', label: 'Troubleshoot' },
  { id: 'trunks-esn', label: 'Trunks & dial plan' },
  { id: 'features-ip', label: 'IP & features' },
];

/** @type {TutorialLesson[]} */
export const TUTORIAL_LESSONS = [
  ...BASICS_LESSONS,
  ...CARD_LESSONS,
  ...LINE_LESSONS,
  ...MAINTENANCE_LESSONS,
  ...TRUNK_LESSONS,
  ...FEATURE_LESSONS,
].map((lesson, i) => ({
  ...lesson,
  level: `${i + 1} · ${LESSON_TRACKS.find((t) => t.id === lesson.category)?.label}`,
}));

/**
 * Cross-links from tutorial lessons to matching Guided Labs and Walkthrough scripts.
 * @type {Record<string, { labs?: string[], walkthrough?: string }>}
 */
export const LESSON_LINKS = {
  'pbx-101-non-tech': { labs: ['p1-lookup-dn'], walkthrough: 'wt-non-tech-first-tour' },
  'reading-tnb-dnb': { labs: ['p1-lookup-dn'], walkthrough: 'wt-non-tech-first-tour' },
  'error-alarm-decoder': { labs: ['p7-wrong-load', 'p7-empty-port', 'p7-port-in-use', 'p7-wrong-type', 'p7-not-a-code', 'p7-key-clash', 'p7-name-exists', 'p7-blocked-loop', 'p1-audit-ldis'], walkthrough: 'wt-non-tech-first-tour' },
  'tty-basics': { walkthrough: 'wt-login-inspect' },
  'ram-vs-edd': { labs: ['p2-add-set'], walkthrough: 'wt-echg-cls' },
  'hardware-tn': { labs: ['p1-lookup-dn', 'p1-audit-ldis'], walkthrough: 'wt-diag-32' },
  'day1-recon-checklist': { labs: ['p1-day1-recon', 'p1-check-licences'], walkthrough: 'wt-day1-recon' },
  'card-loading-adding': { labs: ['p2-equip-card'], walkthrough: 'wt-diag-32' },
  'card-disable-enable': { labs: ['p2-card-disable-enable', 'p6-safe-disable', 'p6-shelf-cycle', 'p6-loop-cycle', 'p2-enable-set'], walkthrough: 'wt-card-disable-restore' },
  'card-troubleshooting': { labs: ['p3-card-recover', 'p6-top-down', 'p6-bad-port', 'p6-bad-cable', 'p1-audit-ldis'], walkthrough: 'wt-card-disable-restore' },
  'pre-provision-audit': { labs: ['p1-lookup-dn', 'p1-check-licences'], walkthrough: 'wt-find-port-add-analog' },
  'adding-digital-ip-lines': { labs: ['p2-add-set', 'p3-ip-verify'], walkthrough: 'wt-new-ip-cpnd' },
  'adding-analog-lines': { labs: ['p2-analog-add', 'p2-remove-set'], walkthrough: 'wt-find-port-add-analog' },
  'editing-moving-copying': { labs: ['p2-change-dn', 'p2-move-set', 'p2-clone-set'], walkthrough: 'wt-clone-audit' },
  'phone-upgrade-decommission': { labs: ['p2-upgrade-ip-set', 'p2-remove-set', 'p2-offboard-user'], walkthrough: 'wt-upgrade-chgtyp-reclaim' },
  'renaming-lines-cpnd': { labs: ['p2-rename-cpnd', 'p2-rename-cpnd-des'], walkthrough: 'wt-rename-line-cpnd' },
  'keys-cls-marp': { labs: ['p2-add-key', 'p2-exec-assistant'], walkthrough: 'wt-exec-assistant-setup' },
  'forwarding-voicemail-hunt': { labs: ['p2-voicemail'], walkthrough: 'wt-echg-cls' },
  'auditing-stations-reports': { labs: ['p5-audit-directory', 'p1-lookup-dn'], walkthrough: 'wt-clone-audit' },
  'phone-reset-desk-swap': { labs: ['p2-bounce-phone', 'p2-desk-swap'], walkthrough: 'wt-three-step-desk-swap' },
  'new-hire-offboard-playbook': { labs: ['p2-add-set', 'p2-offboard-user'], walkthrough: 'wt-find-port-add-analog' },
  'exec-assistant-shared-lines': { labs: ['p2-exec-assistant'], walkthrough: 'wt-exec-assistant-setup' },
  'pri-dch-troubleshooting': { labs: ['p3-pri-restore'], walkthrough: 'wt-pri-dch-recovery' },
  'call-trace-health': { labs: ['p3-call-trace'], walkthrough: 'wt-system-health-clock' },
  'tty-security-hardening': { labs: ['p3-tty-lockout-tune'], walkthrough: 'wt-security-cdb-loop' },
  'db-recovery-import': { labs: ['p1-day1-recon'], walkthrough: 'wt-login-inspect' },
  'change-window': { labs: ['p2-change-window', 'p2-back-out'] },
  'trunks-and-routes': { labs: ['p4-create-route-trunk'], walkthrough: 'wt-route-ltm' },
  'trunk-route-build': { labs: ['p4-create-route-trunk', 'p4-esn-rlb-route'], walkthrough: 'wt-build-route-trunk' },
  'dial-plan-esn': { labs: ['p4-esn-spn', 'p4-nctl-frl', 'p4-esn-rlb-route'], walkthrough: 'wt-route-ltm' },
  'ip-oam-zones': { labs: ['p3-ip-verify', 'p4-new-zone', 'p4-virtual-supl'], walkthrough: 'wt-virtual-zone-ssc' },
  'system-config-gates': { labs: ['p5-customer-gate'], walkthrough: 'wt-security-cdb-loop' },
  'night-pickup-acod': { labs: ['p2-add-key'], walkthrough: 'wt-route-ltm' },
  'dch-message-trace': { labs: ['p5-q931-trace'], walkthrough: 'wt-q931-ha-dst' },
  'clock-sync': { labs: ['p3-health-loop-clock'], walkthrough: 'wt-tty-clock-bsd' },
  'io-background-tests': { labs: ['p3-health-loop-clock'], walkthrough: 'wt-tty-clock-bsd' },
  'cpu-redundancy': { labs: ['p5-ha-swact'], walkthrough: 'wt-q931-ha-dst' },
  'clock-dst': { labs: ['p3-health-loop-clock'], walkthrough: 'wt-q931-ha-dst' },
  'code-restriction-did': { labs: ['p5-fcr-toll-block', 'p5-did-idc-mapping'], walkthrough: 'wt-consoles-hunt-fcr' },
  'sip-trunks': { labs: ['p5-sip-trunk-trace'] },
  'e1-multi-customer': { walkthrough: 'wt-e1-pri2-multicust-cdr' },
  'speed-hunt-codes': { labs: ['p5-speed-call', 'p5-acd-ffc'], walkthrough: 'wt-consoles-hunt-fcr' },
  'consoles-night-tenants': { walkthrough: 'wt-consoles-hunt-fcr' },
  'acd-queues': { labs: ['p5-acd-queue-build', 'p5-acd-ffc'] },
  'call-records-cdr': { walkthrough: 'wt-e1-pri2-multicust-cdr' },
  'option-11c-compact': { labs: ['11c-enable-unit', '11c-add-set'] },
};
