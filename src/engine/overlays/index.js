// @ts-check
import { ld02 } from './ld02.js';
import { ld10 } from './ld10.js';
import { ld11, runLd11FromReq } from './ld11.js';
import { ld12 } from './ld12.js';
import { ld14 } from './ld14.js';
import { ld15 } from './ld15.js';
import { ld16 } from './ld16.js';
import { ld17 } from './ld17.js';
import { ld18 } from './ld18.js';
import { ld20 } from './ld20.js';
import { ld21 } from './ld21.js';
import { ld22 } from './ld22.js';
import { ld23 } from './ld23.js';
import { ld30 } from './ld30.js';
import { ld32 } from './ld32.js';
import { ld37 } from './ld37.js';
import { ld43 } from './ld43.js';
import { ld45 } from './ld45.js';
import { ld48 } from './ld48.js';
import { ld49 } from './ld49.js';
import { ld56 } from './ld56.js';
import { ld57 } from './ld57.js';
import { ld60 } from './ld60.js';
import { ld73 } from './ld73.js';
import { ld80 } from './ld80.js';
import { ld81 } from './ld81.js';
import { ld83 } from './ld83.js';
import { ld86 } from './ld86.js';
import { ld87 } from './ld87.js';
import { ld90 } from './ld90.js';
import { ld93 } from './ld93.js';
import { ld95 } from './ld95.js';
import { ld96 } from './ld96.js';
import { ld97 } from './ld97.js';
import { ld117 } from './ld117.js';
import { ld135 } from './ld135.js';
import { ld137 } from './ld137.js';

/**
 * Registry of all implemented CS 1000 overlays keyed by overlay number.
 * @type {Record<number, import('../runner.js').OverlayDefinition>}
 */
export const OVERLAYS = {
  2: ld02,
  10: ld10,
  11: ld11,
  12: ld12,
  14: ld14,
  15: ld15,
  16: ld16,
  17: ld17,
  18: ld18,
  20: ld20,
  21: ld21,
  22: ld22,
  23: ld23,
  30: ld30,
  32: ld32,
  37: ld37,
  43: ld43,
  45: ld45,
  48: ld48,
  49: ld49,
  56: ld56,
  57: ld57,
  60: ld60,
  73: ld73,
  80: ld80,
  81: ld81,
  83: ld83,
  86: ld86,
  87: ld87,
  90: ld90,
  93: ld93,
  95: ld95,
  96: ld96,
  97: ld97,
  117: ld117,
  135: ld135,
  137: ld137,
};

/**
 * Linked-overlay dispatcher used by LD 20 when station requests
 * (NEW, CHG, OUT, MOV, CPY, CHGTYP) are entered at REQ:.
 * @param {string} req
 * @param {any} ctx
 */
export function* delegateLinked(req, ctx) {
  yield* runLd11FromReq(ctx, req, { printHeader: false });
}
