// @ts-check

export const SCHEMA_VERSION = 1;

/**
 * @typedef {'capture' | 'ntp' | 'approx'} FidelityLevel
 */

/**
 * @typedef {Object} AccountEntry
 * @property {string} name
 * @property {number} level
 * @property {string} password
 */

/**
 * @typedef {Object} TtyPortConfig
 * @property {number} number
 * @property {string[]} userClasses
 * @property {boolean} bannerEnabled
 * @property {number} flth
 * @property {number} lockMinutes
 */

/**
 * @typedef {Object} DumpRecord
 * @property {'Main' | 'Secondary' | 'Backup'} slot
 * @property {string} releaseTag
 * @property {string} dateStr
 * @property {string} timeStr
 * @property {number} sizeBytes
 * @property {number} seqNo
 */

/**
 * @typedef {Object} MetaState
 * @property {number} schemaVersion
 * @property {'CS1000E' | 'OPT11C'} [profile]
 * @property {string} release
 * @property {string} version
 * @property {number} releaseNum
 * @property {string} issue
 * @property {string} systemName
 * @property {number} dbSeq
 * @property {DumpRecord[]} dumps
 * @property {number} clockOffsetMs
 */

/**
 * @typedef {Object} CpndNameEntry
 * @property {string} name
 * @property {number} xpln
 * @property {string} fmt
 */

/**
 * @typedef {Object} CustomerEntry
 * @property {number} cust
 * @property {Record<string, Record<string, string>>} gates
 * @property {{
 *   cnfg: string,
 *   mxln: number,
 *   stal: string,
 *   dfln: number,
 *   des: string,
 *   resn: string,
 *   cfwd: string,
 *   cfna: string,
 *   hunt: string,
 *   pkup: string,
 *   xfer: string,
 *   aaa: string,
 *   nitc: string,
 *   names: Record<string, CpndNameEntry>
 * }} cpnd
 */

/**
 * @typedef {Object} CardEntry
 * @property {string} code
 * @property {'DLC' | 'ALC' | 'XTRK'} kind
 * @property {boolean} enabled
 * @property {string} [serial]
 */

/**
 * @typedef {Object} SuperloopEntry
 * @property {'IPMG' | 'VIRTUAL'} kind
 * @property {boolean} enabled
 * @property {Record<number, { cards: Record<number, CardEntry> }>} shelves
 */

/**
 * @typedef {Object} DigitalLoopEntry
 * @property {'PRI'} kind
 * @property {string} frame
 * @property {boolean} enabled
 * @property {number} dch
 * @property {Record<number, { kind: 'BEARER' | 'DCH', status: 'IDLE' | 'BUSY' | 'MBSY' | 'DSBL' | 'UNEQ', route?: number }>} channels
 */

/**
 * @typedef {Object} DChannelEntry
 * @property {number} loop
 * @property {'OPER' | 'DSBL'} app
 * @property {'EST ACTV' | 'RLS' | 'FAIL'} link
 * @property {boolean} auto
 * @property {string} des
 */

/**
 * @typedef {Object} KeyEntry
 * @property {string} feat
 * @property {string} [dn]
 * @property {number} [clid]
 * @property {boolean} [marp]
 * @property {string} [arg]
 * @property {number} [maxLen]
 * @property {string} [target]
 */

/**
 * @typedef {Object} TerminalEntry
 * @property {'set'} kind
 * @property {string} type
 * @property {string} des
 * @property {number} cust
 * @property {string} cden
 * @property {string} [ctyp]
 * @property {number} [zone]
 * @property {string} fdn
 * @property {number} tgar
 * @property {string} ldn
 * @property {number} ncos
 * @property {number} sgrp
 * @property {number} rnpg
 * @property {number} sci
 * @property {string} ssu
 * @property {number} [lnrs]
 * @property {string} xlst
 * @property {string} scpw
 * @property {string} [sflt]
 * @property {number} [cacMfc]
 * @property {number} [aom]
 * @property {Record<string, string>} cls
 * @property {number} rco
 * @property {string} [efd]
 * @property {string} hunt
 * @property {string} [eht]
 * @property {number} lhk
 * @property {number} [lpk]
 * @property {number} plev
 * @property {string} [csdn]
 * @property {string} ast
 * @property {number} iapg
 * @property {string} aacs
 * @property {string} itna
 * @property {string} dgrp
 * @property {number} mlwuLang
 * @property {string} [mlng]
 * @property {number} dndr
 * @property {Record<number, KeyEntry>} keys
 * @property {Array<{ feat: string, arg: string }>} [ftr]
 * @property {string} [dn]
 * @property {boolean} [marp]
 * @property {'IDLE' | 'BUSY' | 'DSBL'} status
 * @property {boolean} [registered]
 * @property {string} [ip]
 * @property {string} [mac]
 * @property {string} date
 */

/**
 * @typedef {Object} RouteEntry
 * @property {number} cust
 * @property {number} rout
 * @property {string} des
 * @property {string} tktp
 * @property {string} esn
 * @property {string} dtrk
 * @property {string} dgtp
 * @property {string} isdn
 * @property {string} [mode]
 * @property {number} [dch]
 * @property {string} [ifc]
 * @property {string} icog
 * @property {string} srch
 * @property {string} trmb
 * @property {string} acod
 * @property {number[]} targ
 * @property {number} clen
 */

/**
 * @typedef {Object} TrunkEntry
 * @property {string} type
 * @property {string} des
 * @property {number} cust
 * @property {number} ncos
 * @property {[number, number]} rtmb
 * @property {number} tgar
 * @property {string[]} cls
 * @property {'IDLE' | 'BUSY' | 'MBSY' | 'DSBL'} status
 */

/**
 * @typedef {Object} ZoneEntry
 * @property {number} id
 * @property {string} des
 * @property {number} intraBw
 * @property {string} intraStrategy
 * @property {number} interBw
 * @property {string} interStrategy
 * @property {string} intent
 */

/**
 * @typedef {Object} SystemEvent
 * @property {string} timestamp
 * @property {string} text
 */

/**
 * @typedef {Object} PbxState
 * @property {MetaState} meta
 * @property {TtyPortConfig} ttyPort
 * @property {AccountEntry[]} accounts
 * @property {Record<number, CustomerEntry>} customers
 * @property {Record<number, {
 *   AC1: string,
 *   AC2: string,
 *   DLTN: string,
 *   TGAR: string,
 *   nctl: Record<number, number>,
 *   dmi: Record<number, { del: number, inst: string, ctyp: string }>,
 *   rli: Record<number, Array<{ entr: number, rout: number, frl: number, dmi: number, mfrl: number }>>,
 *   net: { spn: Record<string, { flen: number, inpl: string, rli: number }>, npa: Record<string, { rli: number }>, nxx: Record<string, { rli: number }> }
 * }>} esn
 * @property {{
 *   superloops: Record<number, SuperloopEntry>,
 *   dloops: Record<number, DigitalLoopEntry>,
 *   dchannels: Record<number, DChannelEntry>
 * }} hardware
 * @property {Record<string, TerminalEntry>} terminals
 * @property {Record<number, RouteEntry>} routes
 * @property {Record<string, TrunkEntry>} trunks
 * @property {Record<number, ZoneEntry>} zones
 * @property {Record<string, { lsno: string, ncos: number, dnsz: number, entries: Record<string, string> }>} [speedCalls]
 * @property {Record<string, { cust: number, acdn: string, maxp: number, ncfw: string }>} [acdQueues]
 * @property {Array<{ cust: number, feat: string, code: string }>} [ffcs]
 * @property {Array<{ id: string, origTn: string, termTn: string, dialDn: string, talkslot: number }>} [activeCalls]
 * @property {SystemEvent[]} events
 */

/**
 * Validate and migrate a raw parsed state object.
 * Returns null if the data is malformed or from an incompatible version.
 * @param {unknown} raw
 * @returns {PbxState | null}
 */
export function migrateState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const obj = /** @type {Record<string, any>} */ (raw);
  if (!obj.meta || typeof obj.meta !== 'object') return null;
  if (obj.meta.schemaVersion !== SCHEMA_VERSION) return null;
  if (!obj.hardware || !obj.terminals || !obj.customers || !obj.accounts) return null;
  const cloned = /** @type {PbxState} */ (structuredClone(obj));
  if (!cloned.meta.profile) cloned.meta.profile = 'CS1000E';
  if (!cloned.speedCalls) cloned.speedCalls = {};
  if (!cloned.acdQueues) cloned.acdQueues = {};
  if (!cloned.ffcs) cloned.ffcs = [];
  return cloned;
}
