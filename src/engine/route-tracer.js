// @ts-check
import { getDnIndex } from '../store/rules.js';

/**
 * @typedef {import('../store/schema.js').PbxState} PbxState
 * @typedef {import('../store/schema.js').TerminalEntry} TerminalEntry
 * @typedef {import('../store/schema.js').RouteEntry} RouteEntry
 *
 * @typedef {Object} TraceStep
 * @property {string} stage
 * @property {string} detail
 * @property {boolean} ok
 *
 * @typedef {Object} TraceResult
 * @property {TraceStep[]} steps
 * @property {'INTERNAL' | 'ROUTED' | 'BLOCKED'} outcome
 * @property {number | null} route
 * @property {string | null} trunk
 * @property {string | null} outpulsed
 */

const RESTRICTION_CODES = ['UNR', 'CUN', 'CTD', 'TLD', 'SRE', 'FRE', 'FR1', 'FR2'];

/**
 * Extract the caller's restriction class mnemonic from its CLS slot map.
 * @param {TerminalEntry} term
 * @returns {string}
 */
export function getCallerRestrictionCls(term) {
  const values = Object.values(term.cls || {}).map((v) => String(v).toUpperCase());
  for (const code of RESTRICTION_CODES) {
    if (values.includes(code)) return code;
  }
  return 'CTD';
}

/**
 * Check whether an analog/digital trunk TN's physical card is enabled.
 * @param {PbxState} state
 * @param {string} trunkTn
 * @returns {boolean}
 */
function isTrunkHardwareUp(state, trunkTn) {
  const parts = trunkTn.trim().split(/\s+/).map(Number);
  if (parts.length === 2) {
    // PRI B-channel: "loop ch"
    const [loop, ch] = parts;
    const dloop = state.hardware.dloops?.[loop];
    if (!dloop || !dloop.enabled) return false;
    const dch = state.hardware.dchannels?.[dloop.dch];
    if (!dch || dch.app !== 'OPER' || dch.link !== 'EST ACTV') return false;
    const chObj = dloop.channels?.[ch];
    return Boolean(chObj && chObj.status === 'IDLE');
  }
  if (parts.length === 4) {
    // Physical card trunk: "l s c u"
    const [l, s, c] = parts;
    const supl = state.hardware.superloops?.[l];
    if (!supl || !supl.enabled) return false;
    const card = supl.shelves?.[s]?.cards?.[c];
    return Boolean(card && card.enabled);
  }
  return true;
}

/**
 * Find the first free IDLE trunk on a route (checking D-channel and hardware state).
 * @param {PbxState} state
 * @param {RouteEntry} routeObj
 * @returns {{ tn: string | null, reason?: string }}
 */
function findFreeTrunk(state, routeObj) {
  if (routeObj.isdn === 'YES' && routeObj.dch !== undefined) {
    const dch = state.hardware.dchannels?.[routeObj.dch];
    if (!dch || dch.app !== 'OPER' || dch.link !== 'EST ACTV') {
      return { tn: null, reason: `Route ${routeObj.rout} D-channel ${routeObj.dch} is not established` };
    }
    const dloop = state.hardware.dloops?.[dch.loop];
    if (!dloop || !dloop.enabled) {
      return { tn: null, reason: `Route ${routeObj.rout} PRI loop ${dch.loop} is disabled` };
    }
  }

  const candidates = Object.entries(state.trunks || {})
    .filter(([, trk]) => trk.rtmb?.[0] === routeObj.rout)
    .sort((a, b) => (a[1].rtmb?.[1] ?? 0) - (b[1].rtmb?.[1] ?? 0));

  if (candidates.length === 0) {
    return { tn: null, reason: `Route ${routeObj.rout} has no trunk members defined` };
  }

  for (const [tn, trk] of candidates) {
    if (trk.status !== 'IDLE') continue;
    if (!isTrunkHardwareUp(state, tn)) continue;
    return { tn };
  }

  return { tn: null, reason: `All ${candidates.length} trunk(s) on Route ${routeObj.rout} are busy or disabled` };
}

/**
 * Match post-AC1 digits against LD 90 NET tables (SPN -> NPA -> NXX).
 * @param {{ spn: Record<string, { flen: number, inpl: string, rli: number }>, npa: Record<string, { rli: number }>, nxx: Record<string, { rli: number }> }} net
 * @param {string} postAc1
 * @returns {{ kind: 'SPN' | 'NPA' | 'NXX', key: string, rli: number, isToll: boolean, flen?: number } | null}
 */
function resolveLd90(net, postAc1) {
  // 1. SPN longest prefix match
  const spnKeys = Object.keys(net.spn || {}).sort((a, b) => b.length - a.length);
  for (const key of spnKeys) {
    if (postAc1.startsWith(key)) {
      const entry = net.spn[key];
      const isToll = key !== '911';
      return { kind: 'SPN', key, rli: entry.rli, isToll, flen: entry.flen };
    }
  }

  // 2. NPA match (supports 1+NPA or direct NPA)
  const npaTable = net.npa || {};
  const npaCandidate = postAc1.slice(0, 3);
  if (npaTable[npaCandidate]) {
    const isToll = !['800', '888', '877', '866'].includes(npaCandidate);
    return { kind: 'NPA', key: npaCandidate, rli: npaTable[npaCandidate].rli, isToll };
  }
  if (postAc1.startsWith('1') && postAc1.length >= 4) {
    const npaAfter1 = postAc1.slice(1, 4);
    if (npaTable[npaAfter1]) {
      const isToll = !['800', '888', '877', '866'].includes(npaAfter1);
      return { kind: 'NPA', key: npaAfter1, rli: npaTable[npaAfter1].rli, isToll };
    }
  }

  // 3. NXX local exchange match
  const nxxTable = net.nxx || {};
  const nxxCandidate = postAc1.slice(0, 3);
  if (nxxTable[nxxCandidate]) {
    return { kind: 'NXX', key: nxxCandidate, rli: nxxTable[nxxCandidate].rli, isToll: false };
  }

  return null;
}

/**
 * Check whether caller CLS permits the requested external/toll call.
 * @param {string} clsCode
 * @param {boolean} isToll
 * @returns {{ ok: boolean, reason: string }}
 */
function checkExternalCls(clsCode, isToll) {
  if (['FRE', 'FR1', 'FR2', 'SRE'].includes(clsCode)) {
    return { ok: false, reason: `Caller CLS ${clsCode} blocks external trunk dialing` };
  }
  if ((clsCode === 'CTD' || clsCode === 'TLD') && isToll) {
    return { ok: false, reason: `Caller CLS ${clsCode} denies toll/long-distance dialing` };
  }
  return { ok: true, reason: `Caller CLS ${clsCode} permits this call type` };
}

/**
 * Simulate CS 1000 dial-plan resolution step by step.
 * @param {{ state: PbxState, fromTn: string, dialed: string }} params
 * @returns {TraceResult}
 */
export function traceCall({ state, fromTn, dialed }) {
  /** @type {TraceStep[]} */
  const steps = [];
  const cleanDialed = String(dialed || '').trim();

  /** @param {string} stage @param {string} detail @param {boolean} ok */
  function addStep(stage, detail, ok) {
    steps.push({ stage, detail, ok });
  }

  /** @returns {TraceResult} */
  function blocked() {
    return { steps, outcome: 'BLOCKED', route: null, trunk: null, outpulsed: null };
  }

  // 1. Caller terminal check
  const term = state.terminals?.[fromTn];
  if (!term) {
    addStep('Originating Set', `Terminal ${fromTn} does not exist in database.`, false);
    return blocked();
  }
  if (term.status === 'DSBL') {
    addStep('Originating Set', `Terminal ${fromTn} (${term.des}) is DSBL (disabled).`, false);
    return blocked();
  }
  if (term.registered === false) {
    addStep('Originating Set', `IP terminal ${fromTn} (${term.des}) is unregistered.`, false);
    return blocked();
  }
  addStep(
    'Originating Set',
    `${fromTn} (${term.type} ${term.des}, CUST ${term.cust}, NCOS ${term.ncos}, TGAR ${term.tgar}) is ${term.status}.`,
    true,
  );

  if (!cleanDialed || !/^\d+$/.test(cleanDialed)) {
    addStep('Dial Input', `Invalid or empty dialed digits "${cleanDialed}".`, false);
    return blocked();
  }

  // 2. Caller CLS inspection
  const clsCode = getCallerRestrictionCls(term);
  addStep('Class of Service', `Caller restriction class is ${clsCode}.`, true);

  // 3. Internal DN match check (scoped to caller's customer)
  const dnIndex = getDnIndex(state);
  const internalMatches = (dnIndex[cleanDialed] || []).filter(
    (m) => state.terminals?.[m.tn]?.cust === term.cust,
  );
  if (internalMatches.length > 0) {
    const marp = internalMatches.find((m) => m.marp) || internalMatches[0];
    const targetTerm = state.terminals?.[marp.tn];
    const targetState = targetTerm ? targetTerm.status : 'UNKNOWN';
    addStep(
      'Internal DN Lookup',
      `Digits "${cleanDialed}" match internal DN in CUST ${term.cust} (${internalMatches.length} appearance(s); MARP on ${marp.tn}, status ${targetState}).`,
      true,
    );
    return {
      steps,
      outcome: 'INTERNAL',
      route: null,
      trunk: null,
      outpulsed: cleanDialed,
    };
  }
  if (state.customers?.[term.cust]?.cpnd?.names?.[cleanDialed] && cleanDialed === '5555') {
    addStep('Internal DN Lookup', `Digits "5555" match internal Voicemail pilot DN.`, true);
    return { steps, outcome: 'INTERNAL', route: null, trunk: null, outpulsed: cleanDialed };
  }

  // 4. Direct ACOD route access check
  const acodRoute = Object.values(state.routes || {}).find(
    (r) => r.acod && (cleanDialed === r.acod || cleanDialed.startsWith(r.acod)),
  );
  if (acodRoute) {
    addStep(
      'ACOD Match',
      `Digits "${cleanDialed}" match direct route access code ACOD ${acodRoute.acod} (Route ${acodRoute.rout} ${acodRoute.des}).`,
      true,
    );

    const clsCheck = checkExternalCls(clsCode, false);
    if (!clsCheck.ok) {
      addStep('CLS Restriction', clsCheck.reason, false);
      return blocked();
    }

    const targList = acodRoute.targ || [];
    if (targList.includes(term.tgar)) {
      addStep(
        'TGAR / TARG Check',
        `Denied: caller TGAR ${term.tgar} is blocked by Route ${acodRoute.rout} TARG list [${targList.join(', ')}].`,
        false,
      );
      return blocked();
    }
    addStep(
      'TGAR / TARG Check',
      `Caller TGAR ${term.tgar} is not in Route ${acodRoute.rout} TARG list [${targList.join(', ') || 'none'}].`,
      true,
    );

    const trunkPick = findFreeTrunk(state, acodRoute);
    if (!trunkPick.tn) {
      addStep('Trunk Hunt', trunkPick.reason || `No free trunk on Route ${acodRoute.rout}.`, false);
      return blocked();
    }
    const outDigits = cleanDialed.slice(acodRoute.acod.length);
    addStep('Trunk Hunt', `Seized free trunk ${trunkPick.tn} on Route ${acodRoute.rout}.`, true);
    addStep('Outpulse', `Direct ACOD stripped; outpulsed digits: "${outDigits || '(none)'}".`, true);

    return {
      steps,
      outcome: 'ROUTED',
      route: acodRoute.rout,
      trunk: trunkPick.tn,
      outpulsed: outDigits,
    };
  }

  // 5. ESN AC1 stripping
  const esn = state.esn?.[term.cust];
  if (!esn) {
    addStep('ESN Table', `No ESN dial plan configured for Customer ${term.cust}.`, false);
    return blocked();
  }

  const ac1 = esn.AC1 || '9';
  if (!cleanDialed.startsWith(ac1)) {
    addStep(
      'Internal / AC1 Check',
      `"${cleanDialed}" is not a local DN, route ACOD, or ESN AC1 (${ac1}) prefix.`,
      false,
    );
    return blocked();
  }

  const postAc1 = cleanDialed.slice(ac1.length);
  addStep('AC1 Stripping', `Stripped ESN AC1 "${ac1}"; analyzing "${postAc1 || '(empty)'}".`, Boolean(postAc1));
  if (!postAc1) {
    return blocked();
  }

  // 6. LD 90 Translation (SPN / NPA / NXX -> RLI)
  const ld90 = resolveLd90(esn.net, postAc1);
  if (!ld90) {
    addStep('LD 90 Translation', `No SPN, NPA, or NXX rule matched "${postAc1}".`, false);
    return blocked();
  }
  if (ld90.kind === 'SPN' && ld90.flen && postAc1.length < ld90.flen) {
    addStep(
      'LD 90 Translation',
      `SPN ${ld90.key} requires FLEN ${ld90.flen} digits (received ${postAc1.length}).`,
      false,
    );
    return blocked();
  }
  addStep(
    'LD 90 Translation',
    `Matched ${ld90.kind} "${ld90.key}" -> Route List Index RLI ${ld90.rli}.`,
    true,
  );

  // 7. CLS check for external/toll restriction
  const extCls = checkExternalCls(clsCode, ld90.isToll);
  addStep('CLS Restriction', extCls.reason, extCls.ok);
  if (!extCls.ok) {
    return blocked();
  }

  // 8. LD 87 NCOS -> FRL mapping
  const callerNcos = term.ncos ?? 0;
  const callerFrl = esn.nctl?.[callerNcos] ?? 0;
  addStep('LD 87 NCTL', `Caller NCOS ${callerNcos} maps to Facility Restriction Level FRL ${callerFrl}.`, true);

  // 9. LD 86 RLI walk
  const rliEntries = [...(esn.rli?.[ld90.rli] || [])].sort((a, b) => a.entr - b.entr);
  if (rliEntries.length === 0) {
    addStep('LD 86 RLB', `RLI ${ld90.rli} has no route entries.`, false);
    return blocked();
  }

  for (const entry of rliEntries) {
    if (callerFrl < entry.frl) {
      addStep(
        `LD 86 RLI ${ld90.rli} Entry ${entry.entr}`,
        `Skipped Route ${entry.rout}: requires FRL ${entry.frl} (caller has FRL ${callerFrl}).`,
        false,
      );
      continue;
    }

    const routeObj = state.routes?.[entry.rout];
    if (!routeObj) {
      addStep(
        `LD 86 RLI ${ld90.rli} Entry ${entry.entr}`,
        `Skipped Route ${entry.rout}: route data block not found.`,
        false,
      );
      continue;
    }

    if (esn.TGAR === 'YES' && (routeObj.targ || []).includes(term.tgar)) {
      addStep(
        `LD 86 RLI ${ld90.rli} Entry ${entry.entr}`,
        `Skipped Route ${entry.rout}: ESN TGAR check is YES and caller TGAR ${term.tgar} is in TARG.`,
        false,
      );
      continue;
    }

    const trunkPick = findFreeTrunk(state, routeObj);
    if (!trunkPick.tn) {
      addStep(
        `LD 86 RLI ${ld90.rli} Entry ${entry.entr}`,
        trunkPick.reason || `No idle trunk on Route ${entry.rout}.`,
        false,
      );
      continue;
    }

    addStep(
      `LD 86 RLI ${ld90.rli} Entry ${entry.entr}`,
      `Selected Route ${entry.rout} (${routeObj.des}), FRL ${entry.frl} <= ${callerFrl}; seized trunk ${trunkPick.tn}.`,
      true,
    );

    // 10. LD 86 DMI digit manipulation
    const dmiDef = esn.dmi?.[entry.dmi] || { del: 0, inst: '', ctyp: 'UKWN' };
    const delCount = dmiDef.del || 0;
    const instDigits = dmiDef.inst || '';
    const outpulsed = `${instDigits}${postAc1.slice(delCount)}`;

    addStep(
      `LD 86 DMI ${entry.dmi}`,
      `DEL ${delCount}, INST "${instDigits || '(none)'}" -> outpulsed "${outpulsed}".`,
      true,
    );

    return {
      steps,
      outcome: 'ROUTED',
      route: entry.rout,
      trunk: trunkPick.tn,
      outpulsed,
    };
  }

  addStep('Call Outcome', `All entries in RLI ${ld90.rli} were exhausted or blocked.`, false);
  return blocked();
}
