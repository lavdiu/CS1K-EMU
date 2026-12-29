// @ts-check
import { SCHEMA_VERSION, printOnlyAccount } from './schema.js';

/**
 * @typedef {import('./schema.js').PbxState} PbxState
 */

/**
 * Default CLS slot map for M39xx digital sets (copied from reference §6.5 M3904 capture).
 * Also used for the M2616, whose real block differs slightly: approx for that set type.
 * @returns {Record<string, string>}
 */
export function defaultDigitalCls() {
  const slots = [
    'UNR', 'FBD', 'WTA', 'LPR', 'PUA', 'MTA', 'FNA', 'HTA', 'TDD', 'HFA', 'GRLD', 'CRPD', 'STSA',
    'MWA', 'LMPN', 'RMMD', 'SMWD', 'AAD', 'IMD', 'XHD', 'IRA', 'NID', 'OLD', 'VCE', 'DRG1',
    'POD', 'DSX', 'VMD', 'CMSD', 'SLKD', 'CCSD', 'SWD', 'LNA', 'CNDA',
    'CFTD', 'SFD', 'MRD', 'DDV', 'CNID', 'CDCD', 'MSID', 'DAPA', 'BFED', 'RCBD',
    'ICDD', 'CDMD', 'LLCN', 'MCTA', 'CLBD', 'AUTU',
    'GPUA', 'DPUD', 'DNDA', 'CFXA', 'ARHA', 'FITA', 'CLTD', 'ASCD',
    'CPFA', 'CPTA', 'ABDD', 'CFHD', 'FICA', 'NAID', 'RNGI', 'AGRD', 'MOAD', 'AHD',
    'DDGA', 'NAMA',
    'DRDD', 'EXR0',
    'USMD', 'USRD', 'ULAD', 'RTDD', 'RBDD', 'RBHD', 'PGND', 'OCBD', 'FLXD', 'FTTC', 'DNDY', 'DNO3', 'MCBN',
  ];
  /** @type {Record<string, string>} */
  const map = {};
  slots.forEach((code, idx) => {
    map[String(idx)] = code;
  });
  return map;
}

/**
 * Default CLS slot map for IP sets (copied from reference §6.5 2004 capture).
 * @returns {Record<string, string>}
 */
export function defaultIpCls() {
  const slots = [
    'UNR', 'FBD', 'WTA', 'LPR', 'MTD', 'FNA', 'HTA', 'TDD', 'HFD', 'CRPD',
    'MWA', 'LMPN', 'RMMD', 'SMWD', 'AAD', 'IMD', 'XHD', 'IRD', 'NID', 'OLD', 'VCE', 'DRG1',
    'POD', 'DSX', 'VMD', 'CMSD', 'SLKD', 'CCSD', 'SWD', 'LND', 'CNDD',
    'CFTA', 'SFA', 'MRD', 'DDV', 'CNID', 'CDCA', 'MSID', 'DAPA', 'BFED', 'RCBD',
    'ICDD', 'CDMD', 'LLCN', 'MCTD', 'CLBD', 'AUTU',
    'GPUD', 'DPUD', 'DNDD', 'CFXD', 'ARHD', 'CLTD', 'ASCD',
    'CPFA', 'CPTA', 'ABDD', 'CFHD', 'FICD', 'NAID', 'BUZZ', 'AGRD', 'MOAD',
    'UDI', 'RCC', 'HBTA', 'AHD', 'IPND', 'DDGA', 'NAMA', 'MIND', 'PRSD', 'NRWD', 'NRCD', 'NROD',
    'DRDD', 'EXR0',
    'USRD', 'ULAD', 'CCBD', 'RTDD', 'RBDD', 'RBHD', 'PGND', 'FLXD', 'FTTC', 'DNDY', 'DNO3', 'MCBN',
    'FDSD', 'NOVD', 'VOLA', 'VOUD', 'CDMR',
  ];
  /** @type {Record<string, string>} */
  const map = {};
  slots.forEach((code, idx) => {
    map[String(idx)] = code;
  });
  return map;
}

/**
 * Default CLS slot map for analog 500 sets.
 * fidelity: approx. No real analog TNB was found (reference §6.4), so this slot list and its
 * order are a guess; replace it when a capture is available and write no golden test on it.
 * @returns {Record<string, string>}
 */
export function defaultAnalogCls() {
  const slots = ['CTD', 'DTN', 'FBD', 'FND', 'HTD', 'WTA', 'LPR', 'MWD', 'LPD', 'XFD', 'PUD'];
  /** @type {Record<string, string>} */
  const map = {};
  slots.forEach((code, idx) => {
    map[String(idx)] = code;
  });
  return map;
}

/**
 * Helper to create a digital or IP set record.
 * @param {object} opts
 */
function makeSet(opts) {
  const isIp = opts.isIp || false;
  const cls = isIp ? defaultIpCls() : defaultDigitalCls();
  if (opts.clsOverrides) {
    for (const [k, v] of Object.entries(opts.clsOverrides)) {
      cls[k] = v;
    }
  }
  return {
    kind: /** @type {'set'} */ ('set'),
    type: opts.type,
    des: opts.des,
    cust: 0,
    cden: '8D',
    ctyp: isIp ? undefined : 'XDLC',
    zone: isIp ? (opts.zone ?? 1) : undefined,
    fdn: opts.fdn || '',
    tgar: opts.tgar ?? 1,
    ldn: 'NO',
    ncos: opts.ncos ?? 5,
    sgrp: 0,
    rnpg: 0,
    sci: 0,
    ssu: '',
    lnrs: isIp ? undefined : 16,
    xlst: '',
    scpw: '',
    sflt: isIp ? 'NO' : undefined,
    cacMfc: isIp ? 0 : undefined,
    aom: opts.type === '2616' ? 0 : undefined,
    cls,
    rco: 0,
    efd: opts.efd || '',
    hunt: opts.hunt || '',
    eht: opts.eht || '',
    lhk: 0,
    lpk: isIp ? undefined : 10,
    plev: 2,
    csdn: isIp ? '' : undefined,
    ast: '',
    iapg: 0,
    aacs: 'NO',
    itna: 'NO',
    dgrp: '',
    mlwuLang: 0,
    mlng: opts.type.startsWith('39') ? 'ENG' : undefined,
    dndr: 0,
    keys: opts.keys,
    status: opts.status || 'IDLE',
    registered: isIp ? (opts.registered ?? true) : undefined,
    ip: isIp ? opts.ip : undefined,
    mac: isIp ? opts.mac : undefined,
    date: opts.date || '27 DEC 2026',
  };
}

/**
 * Helper to create an analog 500 set.
 * @param {object} opts
 */
function makeAnalog(opts) {
  const cls = defaultAnalogCls();
  if (opts.clsOverrides) {
    for (const [k, v] of Object.entries(opts.clsOverrides)) {
      cls[k] = v;
    }
  }
  return {
    kind: /** @type {'set'} */ ('set'),
    type: '500',
    des: opts.des,
    cust: 0,
    cden: '4D',
    fdn: '',
    tgar: 1,
    ldn: 'NO',
    ncos: opts.ncos ?? 3,
    sgrp: 0,
    rnpg: 0,
    sci: 0,
    ssu: '',
    xlst: '',
    scpw: '',
    cls,
    rco: 0,
    hunt: opts.hunt || '',
    lhk: 0,
    plev: 2,
    ast: '',
    iapg: 0,
    aacs: 'NO',
    itna: 'NO',
    dgrp: '',
    mlwuLang: 0,
    dndr: 0,
    dn: opts.dn,
    marp: opts.marp ?? true,
    ftr: opts.ftr || [],
    keys: {},
    status: opts.status || 'IDLE',
    date: '27 DEC 2026',
  };
}

/**
 * Build the default "Acme" CS 1000 lab database (plan §8).
 * Supports `'CS1000E'` (default `l s c u`) and `'OPT11C'` (`c u` physical + `096 0 c u` IP).
 * @param {'CS1000E' | 'OPT11C'} [profile='CS1000E']
 * @returns {PbxState}
 */
export function createSeedState(profile = 'CS1000E') {
  const priChannels = /** @type {Record<number, any>} */ ({});
  for (let ch = 1; ch <= 23; ch += 1) {
    priChannels[ch] = { kind: 'BEARER', status: 'IDLE', route: 0 };
  }
  priChannels[24] = { kind: 'DCH', status: 'IDLE' };

  /** @type {Record<string, any>} */
  const trunks = {};
  for (let ch = 1; ch <= 23; ch += 1) {
    const tn = `012 ${String(ch).padStart(2, '0')}`;
    trunks[tn] = {
      type: 'DID',
      des: 'PSTN',
      cust: 0,
      ncos: 0,
      rtmb: [0, ch],
      tgar: 1,
      cls: ['UNR', 'DTN'],
      status: 'IDLE',
    };
  }
  for (let u = 0; u < 4; u += 1) {
    const tn = `004 0 04 ${String(u).padStart(2, '0')}`;
    trunks[tn] = {
      type: 'COT',
      des: 'LOCAL_COT',
      cust: 0,
      ncos: 0,
      rtmb: [1, u + 1],
      tgar: 1,
      cls: ['UNR', 'DTN'],
      status: 'IDLE',
    };
  }

  /** @type {PbxState} */
  const seed = {
    meta: {
      schemaVersion: SCHEMA_VERSION,
      profile,
      release: profile === 'OPT11C' ? 'Meridian 1 Option 11C Rls 7.5' : 'CS 1000E Rls 7.5',
      version: '4121',
      releaseNum: 7,
      issue: '50 Q +',
      systemName: profile === 'OPT11C' ? 'ACME-11C' : 'ACME',
      dbSeq: 5742,
      dumps: [
        { slot: 'Main', releaseTag: '750Q', dateStr: '27/12/2026', timeStr: '01:00:14', sizeBytes: 345088, seqNo: 5742 },
        { slot: 'Secondary', releaseTag: '750Q', dateStr: '26/12/2026', timeStr: '01:00:14', sizeBytes: 345088, seqNo: 5741 },
        { slot: 'Backup', releaseTag: '750Q', dateStr: '27/12/2026', timeStr: '01:00:14', sizeBytes: 345088, seqNo: 5742 },
      ],
      clockOffsetMs: 0,
    },
    ttyPort: {
      number: 0,
      userClasses: ['SCH', 'MTC', 'TRF', 'BUG', 'OSN'],
      bannerEnabled: true,
      flth: 3,
      lockMinutes: 60,
    },
    accounts: [
      { name: 'ADMIN1', level: 1, password: '0000' },
      { name: 'ADMIN2', level: 2, password: '0000' },
      printOnlyAccount(),
    ],
    customers: {
      0: {
        cust: 0,
        gates: {
          // Gate contents are filled in with Phase 3/4 (LD 21 / LD 15) from reference §10.2.
          // Only prompt names the reference lists are present; values are left empty rather
          // than invented (the first build had made-up OPT mnemonics such as 'C6C' and 'AOP').
          NET: { OPT: '', AC2: '', FNP: '', ISDN: 'YES', PNI: '' },
          FTR: { OPT: '', DGRP: '', SPRE: '', MUS: '' },
          TIM: { FLSH: '', PHDT: '', DIND: '', DIDT: '' },
          RDR: { OPT: '', FNAD: '', FNAT: '', FNAL: '', CFNA: '' },
          LDN: { LDN0: '4200' },
          NIT: {},
          INT: {},
          ATT: {},
          CDR: { CDR: 'YES', NEWF: 'YES', ICDR: 'YES', CLID: 'YES', TRK: 'YES' },
          PWD: {},
          ANI: {},
          FFC: {},
        },
        cpnd: {
          cnfg: 'ALON',
          mxln: 23,
          stal: 'YES',
          dfln: 13,
          des: 'YES',
          resn: 'YES',
          cfwd: 'F',
          cfna: 'N',
          hunt: 'B',
          pkup: 'P',
          xfer: 'T',
          aaa: 'A',
          nitc: 'NI',
          names: {
            '4100': { name: 'Lobby,Phone', xpln: 11, fmt: 'FIRST,LAST' },
            '4101': { name: 'Fax,Main', xpln: 8, fmt: 'FIRST,LAST' },
            '4102': { name: 'Warehouse,Dock', xpln: 14, fmt: 'FIRST,LAST' },
            '4200': { name: 'Reception,Desk', xpln: 14, fmt: 'FIRST,LAST' },
            '4201': { name: 'Alice,Smith', xpln: 11, fmt: 'FIRST,LAST' },
            '4202': { name: 'Bob,Jones', xpln: 9, fmt: 'FIRST,LAST' },
            '4203': { name: 'Carol,Lee', xpln: 9, fmt: 'FIRST,LAST' },
            '4204': { name: 'Dave,Miller', xpln: 11, fmt: 'FIRST,LAST' },
            '4205': { name: 'Eve,Taylor', xpln: 10, fmt: 'FIRST,LAST' },
            '4210': { name: 'Conf,Room A', xpln: 11, fmt: 'FIRST,LAST' },
            '4211': { name: 'IT,Support', xpln: 10, fmt: 'FIRST,LAST' },
            '4212': { name: 'Lab,Bench', xpln: 9, fmt: 'FIRST,LAST' },
            '4300': { name: 'Frank,Wilson', xpln: 12, fmt: 'FIRST,LAST' },
            '4301': { name: 'Grace,Clark', xpln: 11, fmt: 'FIRST,LAST' },
            '4302': { name: 'Henry,Davis', xpln: 11, fmt: 'FIRST,LAST' },
            '4303': { name: 'Spare,IP', xpln: 8, fmt: 'FIRST,LAST' },
            '5555': { name: 'Voice,Mail', xpln: 10, fmt: 'FIRST,LAST' },
          },
        },
      },
    },
    esn: {
      0: {
        AC1: '9',
        AC2: '',
        DLTN: 'NO',
        TGAR: 'NO',
        nctl: { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7 },
        dmi: {
          0: { del: 0, inst: '', ctyp: 'UKWN' },
          1: { del: 1, inst: '', ctyp: 'UKWN' },
        },
        rli: {
          1: [
            { entr: 0, rout: 0, frl: 1, dmi: 0, mfrl: 7 },
            { entr: 1, rout: 1, frl: 1, dmi: 0, mfrl: 7 },
          ],
          2: [
            { entr: 0, rout: 0, frl: 3, dmi: 0, mfrl: 7 },
          ],
        },
        net: {
          spn: {
            '911': { flen: 3, inpl: 'YES', rli: 1 },
            '011': { flen: 12, inpl: 'YES', rli: 2 },
          },
          npa: {
            '800': { rli: 1 },
            '212': { rli: 2 },
          },
          nxx: {
            '555': { rli: 1 },
          },
        },
      },
    },
    hardware: {
      superloops: {
        4: {
          kind: 'IPMG',
          enabled: true,
          shelves: {
            0: {
              cards: {
                1: { code: 'NT8D02', kind: 'DLC', enabled: true, serial: 'NNTM60G3AC01' },
                2: { code: 'NT8D02', kind: 'DLC', enabled: true, serial: 'NNTM60G3AC02' },
                3: { code: 'NT8D09', kind: 'ALC', enabled: true, serial: 'NNTM60G3AC03' },
                4: { code: 'NT8D14', kind: 'XTRK', enabled: true, serial: 'NNTM60G3AC04' },
              },
            },
          },
        },
        96: {
          kind: 'VIRTUAL',
          enabled: true,
          shelves: {
            0: {
              cards: {},
            },
          },
        },
      },
      dloops: {
        12: {
          kind: 'PRI',
          frame: 'ESF',
          enabled: true,
          dch: 5,
          channels: priChannels,
        },
      },
      dchannels: {
        5: {
          loop: 12,
          app: 'OPER',
          link: 'EST ACTV',
          auto: true,
          des: 'PSTN_PRI',
        },
      },
    },
    terminals: {
      '004 0 01 00': makeSet({
        type: '2616',
        des: 'RECEPT',
        ncos: 7,
        fdn: '5555',
        hunt: '5555',
        keys: {
          0: { feat: 'SCR', dn: '4200', clid: 0, marp: true },
          1: { feat: 'SCR', dn: '4200', clid: 0, marp: false },
          2: { feat: 'TRN' },
          3: { feat: 'PRK' },
          4: { feat: 'CFW', maxLen: 16, target: '5555' },
          5: { feat: 'MWK', dn: '5555' },
        },
      }),
      '004 0 01 01': makeSet({
        type: '3904',
        des: 'ALICE',
        ncos: 7,
        fdn: '5555',
        hunt: '5555',
        keys: {
          0: { feat: 'SCR', dn: '4201', clid: 0, marp: true },
          1: { feat: 'SCR', dn: '4200', clid: 0, marp: false },
          16: { feat: 'MWK', dn: '5555' },
          17: { feat: 'TRN' },
          19: { feat: 'CFW', maxLen: 16, target: '' },
          21: { feat: 'PRK' },
        },
      }),
      '004 0 01 02': makeSet({
        type: '3904',
        des: 'BOB',
        ncos: 5,
        fdn: '5555',
        hunt: '5555',
        keys: {
          0: { feat: 'SCR', dn: '4202', clid: 0, marp: true },
          16: { feat: 'MWK', dn: '5555' },
          17: { feat: 'TRN' },
        },
      }),
      '004 0 01 03': makeSet({
        type: '3904',
        des: 'CAROL',
        ncos: 5,
        keys: {
          0: { feat: 'SCR', dn: '4203', clid: 0, marp: true },
          17: { feat: 'TRN' },
        },
      }),
      '004 0 01 04': makeSet({
        type: '2616',
        des: 'DAVE',
        ncos: 5,
        keys: {
          0: { feat: 'SCR', dn: '4204', clid: 0, marp: true },
          1: { feat: 'TRN' },
        },
      }),
      '004 0 01 05': makeSet({
        type: '2616',
        des: 'EVE',
        ncos: 5,
        keys: {
          0: { feat: 'SCR', dn: '4205', clid: 0, marp: true },
          1: { feat: 'TRN' },
        },
      }),
      '004 0 02 00': makeSet({
        type: '3904',
        des: 'CONFA',
        ncos: 5,
        keys: {
          0: { feat: 'SCR', dn: '4210', clid: 0, marp: true },
          17: { feat: 'TRN' },
        },
      }),
      '004 0 02 01': makeSet({
        type: '3904',
        des: 'ITSUP',
        ncos: 7,
        keys: {
          0: { feat: 'SCR', dn: '4211', clid: 0, marp: true },
          17: { feat: 'TRN' },
        },
      }),
      '004 0 02 02': makeSet({
        type: '3904',
        des: 'LAB1',
        ncos: 3,
        status: 'DSBL',
        keys: {
          0: { feat: 'SCR', dn: '4212', clid: 0, marp: true },
          17: { feat: 'TRN' },
        },
      }),
      '004 0 03 00': makeAnalog({
        des: 'LOBBY',
        dn: '4100',
        ncos: 1,
        clsOverrides: { 0: 'UNR' },
      }),
      '004 0 03 01': makeAnalog({
        des: 'FAX1',
        dn: '4101',
        ncos: 3,
        clsOverrides: { 0: 'UNR' },
      }),
      '004 0 03 02': makeAnalog({
        des: 'WAREH',
        dn: '4102',
        ncos: 1,
        status: 'DSBL',
      }),
      '096 0 00 00': makeSet({
        isIp: true,
        type: '1140',
        des: 'FRANK',
        zone: 1,
        ncos: 7,
        fdn: '5555',
        hunt: '5555',
        ip: '10.10.20.10',
        mac: '001122334400',
        registered: true,
        keys: {
          0: { feat: 'SCR', dn: '4300', clid: 0, marp: true },
          16: { feat: 'MWK', dn: '5555' },
          17: { feat: 'TRN' },
        },
      }),
      '096 0 00 01': makeSet({
        isIp: true,
        type: '1120',
        des: 'GRACE',
        zone: 1,
        ncos: 5,
        ip: '10.10.20.11',
        mac: '001122334401',
        registered: true,
        keys: {
          0: { feat: 'SCR', dn: '4301', clid: 0, marp: true },
          17: { feat: 'TRN' },
        },
      }),
      '096 0 00 02': makeSet({
        isIp: true,
        type: '2004P2',
        des: 'HENRY',
        zone: 1,
        ncos: 5,
        ip: '10.10.20.12',
        mac: '001122334402',
        registered: true,
        keys: {
          0: { feat: 'SCR', dn: '4302', clid: 0, marp: true },
          17: { feat: 'TRN' },
        },
      }),
      '096 0 00 03': makeSet({
        isIp: true,
        type: '1140',
        des: 'SPAREIP',
        zone: 1,
        ncos: 3,
        ip: '0.0.0.0',
        mac: '001122334403',
        registered: false,
        keys: {
          0: { feat: 'SCR', dn: '4303', clid: 0, marp: true },
        },
      }),
    },
    routes: {
      0: {
        cust: 0,
        rout: 0,
        des: 'PSTN_PRI',
        tktp: 'DID',
        esn: 'YES',
        dtrk: 'YES',
        dgtp: 'PRI',
        isdn: 'YES',
        mode: 'PRA',
        dch: 5,
        ifc: 'NI2',
        icog: 'IAO',
        srch: 'LIN',
        trmb: 'YES',
        acod: '7000',
        targ: [1],
        clen: 1,
        cdr: 'YES',
      },
      1: {
        cust: 0,
        rout: 1,
        des: 'LOCAL_COT',
        tktp: 'COT',
        esn: 'YES',
        dtrk: 'NO',
        dgtp: 'NONE',
        isdn: 'NO',
        icog: 'IAO',
        srch: 'LIN',
        trmb: 'YES',
        acod: '7001',
        targ: [1],
        clen: 1,
        cdr: 'YES',
      },
    },
    trunks,
    zones: {
      1: { id: 1, des: 'MAIN_OFFICE', intraBw: 10000, intraStrategy: 'BQ', interBw: 2048, interStrategy: 'BQ', intent: 'MO' },
      2: { id: 2, des: 'BRANCH_OFFICE', intraBw: 5000, intraStrategy: 'BQ', interBw: 1024, interStrategy: 'BB', intent: 'BMG' },
    },
    speedCalls: {
      '0000': {
        lsno: '0000',
        ncos: 5,
        dnsz: 16,
        entries: {
          '0001': '95551234',
          '0002': '98005551234',
        },
      },
    },
    groupHunts: {
      '0001': {
        lsno: '0001',
        cust: 0,
        pldn: '4900',
        htyp: 'RRB',
        dnsz: 4,
        size: 8,
        members: {
          '0': '4201',
          '1': '4202',
          '2': '4203',
        },
      },
    },
    acdQueues: {
      '5000': {
        cust: 0,
        acdn: '5000',
        maxp: 16,
        ncfw: '5555',
      },
    },
    ffcs: [
      { cust: 0, feat: 'CFW', code: '*72' },
      { cust: 0, feat: 'GHD', code: '*73' },
    ],
    consoles: {
      '004 0 02 04': {
        tn: '004 0 02 04',
        setn: '004 0 02 05',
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
    },
    ttyPorts: {
      0: { port: 0, type: 'SDI', des: 'LOCAL', enabled: true, userClasses: ['SCH', 'MTC', 'TRF', 'BUG', 'OSN'] },
      1: { port: 1, type: 'SDI', des: 'REMOTE', enabled: false, userClasses: ['SCH', 'MTC', 'BUG'] },
      2: { port: 2, type: 'SDI', des: 'CDR', enabled: true, userClasses: ['CTY'] },
      14: { port: 14, type: 'PTY', des: 'ELAN_PTY', enabled: true, userClasses: ['SCH', 'MTC', 'BUG'] },
    },
    diagnostics: {
      bsdEnabled: true,
      lastAudit: 'AUD000',
    },
    fcrTrees: {
      0: { crno: 0, cust: 0, init: 'ALOW', alow: [], deny: [], byps: [] },
      1: { crno: 1, cust: 0, init: 'ALOW', alow: [], deny: ['1900', '1976', '011'], byps: [] },
      2: { crno: 2, cust: 0, init: 'DENY', alow: ['911', '411', '800', '888'], deny: [], byps: [] },
    },
    idcTrees: {
      1: {
        dcno: 1,
        cust: 0,
        sdid: 'NO',
        entries: {
          '5550100': '4200',
          '5550101': '4201',
        },
      },
    },
    ftcTables: {
      0: {
        tabl: 0,
        des: 'NORTH_AMERICA',
        xton: 4,
        xcad: 0,
        ndr: { NDR1: 1, NDR2: 2, NDR3: 3, NDR4: 4 },
      },
    },
    dtadRules: {
      '9': 'SRC1',
    },
    clockConfig: {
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
    },
    tenants: {
      1: { ten: 1, cust: 0, des: 'CORP_HQ', accs: [1, 2], atdn: '4200' },
      2: { ten: 2, cust: 0, des: 'TENANT_B', accs: [2], atdn: '4300' },
    },
    dchMonitor: {
      ttyOut: true,
      logOut: false,
      seq: 0,
      log: [],
    },
    cdr: {
      seq: 0,
      records: [],
    },
    cpu: {
      redundant: true,
      activeCpu: 0,
      systemState: 'REDUNDANT',
      diskState: 'REDUNDANT',
      health0: 14,
      health1: 14,
      switchoverCount: 0,
    },
    dst: {
      enabled: true,
      fwtm: { month: 3, week: 2, day: 1, hour: 2 },
      bwtm: { month: 11, week: 1, day: 1, hour: 2 },
      driftDir: 1,
      driftMs: 0,
    },
    phoneSim: {
      cfwActive: {},
      mwiCount: {},
      parkedCalls: [],
    },
    acdRuntime: {
      agents: {},
      queue: [],
      stats: { offered: 0, answered: 0, overflowed: 0, abandoned: 0 },
    },
    sipTrunks: {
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
    },
    sipTrace: {
      enabled: false,
      seq: 0,
      log: [],
    },
    activeCalls: [],
    events: [],
  };

  if (profile === 'OPT11C') {
    const loop4 = seed.hardware.superloops[4];
    delete seed.hardware.superloops[4];
    seed.hardware.superloops[0] = loop4;

    /** @type {Record<string, any>} */
    const remappedTerms = {};
    for (const [tn, term] of Object.entries(seed.terminals)) {
      const nextTn = tn.startsWith('004 0 ') ? tn.slice(6) : tn;
      remappedTerms[nextTn] = term;
    }
    seed.terminals = remappedTerms;

    /** @type {Record<string, any>} */
    const remappedTrunks = {};
    for (const [tn, trk] of Object.entries(seed.trunks)) {
      const nextTn = tn.startsWith('004 0 ') ? tn.slice(6) : tn;
      remappedTrunks[nextTn] = trk;
    }
    seed.trunks = remappedTrunks;

    /** @type {Record<string, any>} */
    const remappedConsoles = {};
    for (const [tn, con] of Object.entries(seed.consoles || {})) {
      const nextTn = tn.startsWith('004 0 ') ? tn.slice(6) : tn;
      const nextSetn = con.setn && con.setn.startsWith('004 0 ') ? con.setn.slice(6) : con.setn;
      remappedConsoles[nextTn] = { ...con, tn: nextTn, setn: nextSetn };
    }
    seed.consoles = remappedConsoles;
    if (seed.clockConfig) {
      seed.clockConfig.mgclk = '000 0 01';
    }
  }

  return seed;
}
