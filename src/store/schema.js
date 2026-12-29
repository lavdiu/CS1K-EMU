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
 * @property {number[]} [overlays] overlays this account may load; absent means all
 */

/**
 * @typedef {Object} TtyPortConfig
 * @property {number} number
 * @property {string[]} userClasses
 * @property {boolean} bannerEnabled
 * @property {number} flth
 * @property {number} lockMinutes
 * @property {number} [loutMinutes] inactivity logout; absent means the 20 minute default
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
 * @property {'PRI' | 'PRI2'} kind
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
 * @property {boolean} [msgi]
 * @property {boolean} [msgo]
 * @property {string[]} [monFilter]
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
 * @property {'YES' | 'NO'} [cdr]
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
 * @typedef {Object} ConsoleEntry
 * @property {string} tn
 * @property {string} [setn]
 * @property {'2250' | '1250' | 'ATT' | 'PWR'} type
 * @property {number} cust
 * @property {string} des
 * @property {number} anum
 * @property {string} iadn
 * @property {string[]} cls
 * @property {Record<number, { feat: string, arg?: string }>} keys
 * @property {'IDLE' | 'BUSY' | 'DSBL'} status
 * @property {boolean} nightMode
 */

/**
 * @typedef {Object} GroupHuntEntry
 * @property {string} lsno
 * @property {number} cust
 * @property {string} pldn
 * @property {'LIN' | 'RRB'} htyp
 * @property {number} dnsz
 * @property {number} size
 * @property {Record<string, string>} members
 */

/**
 * @typedef {Object} TtyPortEntry
 * @property {number} port
 * @property {'SDI' | 'PTY'} type
 * @property {string} des
 * @property {boolean} enabled
 * @property {string[]} userClasses
 */

/**
 * @typedef {Object} FcrTreeEntry
 * @property {number} crno
 * @property {number} cust
 * @property {'ALOW' | 'DENY'} init
 * @property {string[]} alow
 * @property {string[]} deny
 * @property {string[]} byps
 */

/**
 * @typedef {Object} IdcTreeEntry
 * @property {number} dcno
 * @property {number} cust
 * @property {'YES' | 'NO'} sdid
 * @property {Record<string, string>} entries
 */

/**
 * @typedef {Object} FtcTableEntry
 * @property {number} tabl
 * @property {string} des
 * @property {number} xton
 * @property {number} xcad
 * @property {Record<string, number>} ndr
 */

/**
 * @typedef {Object} ClockConfigState
 * @property {number | null} pref
 * @property {number | null} sref
 * @property {string} mgclk
 * @property {number} ccgd
 * @property {number} ccar
 * @property {number} ralm
 * @property {number} lalm
 * @property {number} slip
 * @property {boolean} enabled
 * @property {'LOCKED' | 'TRACKING' | 'FREE RUN'} mode
 * @property {'PCK' | 'SCLK' | 'FRUN'} tracking
 */

/**
 * @typedef {Object} TenantEntry
 * @property {number} ten
 * @property {number} cust
 * @property {string} des
 * @property {number[]} accs
 * @property {string} atdn
 */

/**
 * @typedef {Object} DchTraceEntry
 * @property {number} id
 * @property {number} dch
 * @property {number} loop
 * @property {number} ch
 * @property {string} ref
 * @property {'IN' | 'OUT'} dir
 * @property {string} msg
 * @property {string} timeStr
 * @property {string} [calling]
 * @property {string} [called]
 * @property {number} [causeCode]
 * @property {string} [causeText]
 * @property {string[]} lines
 */

/**
 * @typedef {Object} DchMonitorState
 * @property {boolean} ttyOut
 * @property {boolean} logOut
 * @property {number} seq
 * @property {DchTraceEntry[]} log
 */

/**
 * @typedef {Object} CdrRecord
 * @property {number} id
 * @property {'N' | 'S' | 'E' | 'X' | 'A'} type
 * @property {number} seq
 * @property {number} cust
 * @property {string} origId
 * @property {string} termId
 * @property {string} dateStr
 * @property {string} timeStr
 * @property {string} durationStr
 * @property {number} durationSec
 * @property {string} dialed
 * @property {number | null} route
 * @property {string} [cause]
 * @property {string} raw
 */

/**
 * @typedef {Object} CdrState
 * @property {number} seq
 * @property {CdrRecord[]} records
 */

/**
 * @typedef {Object} CpuHaState
 * @property {boolean} redundant
 * @property {0 | 1} activeCpu
 * @property {'REDUNDANT' | 'SPLIT'} systemState
 * @property {'REDUNDANT' | 'NOT REDUNDANT'} diskState
 * @property {number} health0
 * @property {number} health1
 * @property {number} switchoverCount
 */

/**
 * @typedef {Object} DstRule
 * @property {number} month
 * @property {number | 'L'} week
 * @property {number} day
 * @property {number} hour
 */

/**
 * @typedef {Object} DstState
 * @property {boolean} enabled
 * @property {DstRule} fwtm
 * @property {DstRule} bwtm
 * @property {0 | 1} driftDir
 * @property {number} driftMs
 */

/**
 * @typedef {Object} ParkedCallEntry
 * @property {string} orbit
 * @property {string} callId
 * @property {string} origTn
 * @property {string} origDn
 * @property {string} parkedByTn
 * @property {string} parkedByDn
 * @property {string} dialed
 * @property {number} startedAt
 * @property {number} parkedAt
 * @property {number} [route]
 * @property {string} [trunk]
 * @property {string} [dchRef]
 * @property {number} [dchId]
 */

/**
 * @typedef {Object} PhoneSimState
 * @property {Record<string, string>} cfwActive
 * @property {Record<string, number>} mwiCount
 * @property {ParkedCallEntry[]} parkedCalls
 */

/**
 * @typedef {Object} AcdAgentState
 * @property {string} tn
 * @property {string} agentId
 * @property {string} acdn
 * @property {'LOGGED_OUT' | 'READY' | 'NOT_READY' | 'BUSY'} status
 * @property {number} readySince
 * @property {number} callsHandled
 */

/**
 * @typedef {Object} AcdQueuedCall
 * @property {string} id
 * @property {string} acdn
 * @property {string} origTn
 * @property {string} origDn
 * @property {number} enqueuedAt
 */

/**
 * @typedef {Object} AcdRuntimeState
 * @property {Record<string, AcdAgentState>} agents
 * @property {AcdQueuedCall[]} queue
 * @property {{ offered: number, answered: number, overflowed: number, abandoned: number }} stats
 */

/**
 * @typedef {Object} SipTrunkEntry
 * @property {string} id
 * @property {string} des
 * @property {string} host
 * @property {number} port
 * @property {'UDP' | 'TCP' | 'TLS'} transport
 * @property {number} route
 * @property {boolean} enabled
 * @property {boolean} registered
 * @property {string} nrsDomain
 */

/**
 * @typedef {Object} SipTraceEntry
 * @property {number} id
 * @property {string} trunkId
 * @property {string} callId
 * @property {'OUT' | 'IN'} dir
 * @property {string} method
 * @property {string} fromUri
 * @property {string} toUri
 * @property {string} timeStr
 * @property {string[]} lines
 */

/**
 * @typedef {Object} SipTraceState
 * @property {boolean} enabled
 * @property {number} seq
 * @property {SipTraceEntry[]} log
 */

/**
 * @typedef {Object} ActiveCallEntry
 * @property {string} id
 * @property {string} origTn
 * @property {string} termTn
 * @property {string} dialDn
 * @property {number} talkslot
 * @property {'RINGING' | 'ACTIVE' | 'HELD' | 'EXTERNAL'} [state]
 * @property {number} [startedAt]
 * @property {number} [route]
 * @property {string} [trunk]
 * @property {string} [outpulsed]
 * @property {string} [dchRef]
 * @property {number} [dchId]
 * @property {string} [transferredFrom]
 * @property {string} [acdQueue]
 * @property {string} [sipTrunk]
 * @property {string} [sipCallId]
 * @property {Array<{ tn: string, key: number, mode: 'RING' | 'SILENT' }>} [ringingTns]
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
 * @property {{ part: 'phone' | 'cable' | 'port', tn: string, dn: string }} [lineFault] practice fault outside the switch, not part of the database
 * @property {Record<number, RouteEntry>} routes
 * @property {Record<string, TrunkEntry>} trunks
 * @property {Record<number, ZoneEntry>} zones
 * @property {Record<string, { lsno: string, ncos: number, dnsz: number, entries: Record<string, string> }>} [speedCalls]
 * @property {Record<string, GroupHuntEntry>} [groupHunts]
 * @property {Record<string, { cust: number, acdn: string, maxp: number, ncfw: string }>} [acdQueues]
 * @property {Array<{ cust: number, feat: string, code: string }>} [ffcs]
 * @property {Record<string, ConsoleEntry>} [consoles]
 * @property {Record<number, TtyPortEntry>} [ttyPorts]
 * @property {{ bsdEnabled: boolean, lastAudit: string }} [diagnostics]
 * @property {Record<number, FcrTreeEntry>} [fcrTrees]
 * @property {Record<number, IdcTreeEntry>} [idcTrees]
 * @property {Record<number, FtcTableEntry>} [ftcTables]
 * @property {Record<string, string>} [dtadRules]
 * @property {ClockConfigState} [clockConfig]
 * @property {Record<number, TenantEntry>} [tenants]
 * @property {DchMonitorState} [dchMonitor]
 * @property {CdrState} [cdr]
 * @property {CpuHaState} [cpu]
 * @property {DstState} [dst]
 * @property {PhoneSimState} [phoneSim]
 * @property {AcdRuntimeState} [acdRuntime]
 * @property {Record<string, SipTrunkEntry>} [sipTrunks]
 * @property {SipTraceState} [sipTrace]
 * @property {ActiveCallEntry[]} [activeCalls]
 * @property {SystemEvent[]} events
 */

/**
 * Print-only practice account for OVL309. The name follows the real USER0-USER99 defaults;
 * which overlays it may load is a lab choice.
 * @returns {AccountEntry}
 */
export function printOnlyAccount() {
  return { name: 'USER1', level: 2, password: '0000', overlays: [2, 20, 21, 22, 81, 83] };
}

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
  if (!cloned.groupHunts) {
    cloned.groupHunts = {
      '0001': {
        lsno: '0001',
        cust: 0,
        pldn: '4900',
        htyp: 'RRB',
        dnsz: 4,
        size: 8,
        members: { '0': '4201', '1': '4202', '2': '4203' },
      },
    };
  }
  if (!cloned.acdQueues) cloned.acdQueues = {};
  if (!cloned.ffcs) cloned.ffcs = [];
  if (!cloned.consoles) {
    const primaryTn = cloned.meta.profile === 'OPT11C' ? '02 04' : '004 0 02 04';
    const secTn = cloned.meta.profile === 'OPT11C' ? '02 05' : '004 0 02 05';
    cloned.consoles = {
      [primaryTn]: {
        tn: primaryTn,
        setn: secTn,
        type: '2250',
        cust: 0,
        des: 'ATT1',
        anum: 1,
        iadn: '4000',
        cls: ['CNDA', 'DNDA', 'ICDA', 'ABDA'],
        keys: {
          0: { feat: 'BVR' },
          1: { feat: 'BGN' },
          2: { feat: 'DCW' },
          3: { feat: 'MTM' },
          4: { feat: 'MDT' },
        },
        status: 'IDLE',
        nightMode: false,
      },
    };
  }
  if (!cloned.ttyPorts) {
    cloned.ttyPorts = {
      0: { port: 0, type: 'SDI', des: 'LOCAL', enabled: true, userClasses: ['SCH', 'MTC', 'TRF', 'BUG', 'OSN'] },
      1: { port: 1, type: 'SDI', des: 'REMOTE', enabled: false, userClasses: ['SCH', 'MTC', 'BUG'] },
      2: { port: 2, type: 'SDI', des: 'CDR', enabled: true, userClasses: ['CTY'] },
      14: { port: 14, type: 'PTY', des: 'ELAN_PTY', enabled: true, userClasses: ['SCH', 'MTC', 'BUG'] },
    };
  }
  if (!cloned.diagnostics) {
    cloned.diagnostics = { bsdEnabled: true, lastAudit: 'AUD000' };
  }
  if (!cloned.fcrTrees) {
    cloned.fcrTrees = {
      0: { crno: 0, cust: 0, init: 'ALOW', alow: [], deny: [], byps: [] },
      1: { crno: 1, cust: 0, init: 'ALOW', alow: [], deny: ['1900', '1976', '011'], byps: [] },
      2: { crno: 2, cust: 0, init: 'DENY', alow: ['911', '411', '800', '888'], deny: [], byps: [] },
    };
  }
  if (!cloned.idcTrees) {
    cloned.idcTrees = {
      1: { dcno: 1, cust: 0, sdid: 'NO', entries: { '5550100': '4200', '5550101': '4201' } },
    };
  }
  if (!cloned.ftcTables) {
    cloned.ftcTables = {
      0: { tabl: 0, des: 'NORTH_AMERICA', xton: 4, xcad: 0, ndr: { NDR1: 1, NDR2: 2, NDR3: 3, NDR4: 4 } },
    };
  }
  if (!cloned.dtadRules) {
    cloned.dtadRules = { '9': 'SRC1' };
  }
  if (!cloned.clockConfig) {
    cloned.clockConfig = {
      pref: 12,
      sref: null,
      mgclk: '004 0 01',
      ccgd: 15,
      ccar: 15,
      ralm: 10,
      lalm: 10,
      slip: 255,
      enabled: true,
      mode: 'LOCKED',
      tracking: 'PCK',
    };
  }
  if (!cloned.tenants) {
    cloned.tenants = {
      1: { ten: 1, cust: 0, des: 'CORP_HQ', accs: [1, 2], atdn: '4200' },
      2: { ten: 2, cust: 0, des: 'TENANT_B', accs: [2], atdn: '4300' },
    };
  }
  if (!cloned.dchMonitor) {
    cloned.dchMonitor = { ttyOut: true, logOut: false, seq: 0, log: [] };
  }
  if (!cloned.cdr) {
    cloned.cdr = { seq: 0, records: [] };
  }
  if (!cloned.cpu) {
    cloned.cpu = {
      redundant: true,
      activeCpu: 0,
      systemState: 'REDUNDANT',
      diskState: 'REDUNDANT',
      health0: 14,
      health1: 14,
      switchoverCount: 0,
    };
  }
  if (!cloned.dst) {
    cloned.dst = {
      enabled: true,
      fwtm: { month: 3, week: 2, day: 1, hour: 2 },
      bwtm: { month: 11, week: 1, day: 1, hour: 2 },
      driftDir: 1,
      driftMs: 0,
    };
  }
  if (!cloned.phoneSim) {
    cloned.phoneSim = { cfwActive: {}, mwiCount: {}, parkedCalls: [] };
  }
  if (!cloned.acdRuntime) {
    cloned.acdRuntime = {
      agents: {},
      queue: [],
      stats: { offered: 0, answered: 0, overflowed: 0, abandoned: 0 },
    };
  }
  if (!cloned.sipTrunks) {
    cloned.sipTrunks = {
      SIP01: {
        id: 'SIP01',
        des: 'ITSP_PRIMARY',
        host: '203.0.113.10',
        port: 5060,
        transport: 'UDP',
        route: 10,
        enabled: true,
        registered: true,
        nrsDomain: 'pbx.acme.local',
      },
    };
  }
  if (!cloned.sipTrace) {
    cloned.sipTrace = { enabled: false, seq: 0, log: [] };
  }
  for (const cust of Object.values(cloned.customers)) {
    if (!cust.gates.CDR || Object.keys(cust.gates.CDR).length === 0) {
      cust.gates.CDR = { CDR: 'YES', NEWF: 'YES', ICDR: 'YES', CLID: 'YES', TRK: 'YES' };
    }
  }
  for (const r of Object.values(cloned.routes || {})) {
    if (!r.cdr) r.cdr = 'YES';
  }
  if (!cloned.accounts.some((a) => a.name === 'USER1')) cloned.accounts.push(printOnlyAccount());
  return cloned;
}
