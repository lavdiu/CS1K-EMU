// @ts-check
import { LABS } from './labs.js';

/**
 * Break-Fix "Helpdesk Ticket" troubleshooting scenarios.
 * Each ticket silently breaks a realistic configuration or hardware state via `setup(draft)`
 * and challenges the learner to diagnose and fix it using only the symptom description.
 *
 * @typedef {Object} HelpdeskTicket
 * @property {string} id
 * @property {string} ticketNumber
 * @property {string} title
 * @property {string} symptom
 * @property {string[]} hints
 * @property {(draft: import('../../store/schema.js').PbxState) => void} setup
 * @property {(state: import('../../store/schema.js').PbxState, persist?: { hasUnsavedChanges: (s: import('../../store/schema.js').PbxState) => boolean }) => { ok: boolean, detail: string }} check
 */

/**
 * @param {import('../../store/schema.js').TerminalEntry | undefined} term
 * @param {string} code
 */
function hasCls(term, code) {
  if (!term || !term.cls) return false;
  return Object.values(term.cls).some((v) => String(v).toUpperCase() === code.toUpperCase());
}

/** @type {HelpdeskTicket[]} */
export const HELPDESK_TICKETS = [
  {
    id: 'tkt-101',
    ticketNumber: 'Ticket #101',
    title: 'Lobby Cannot Dial Out & Carol Has No Voicemail Key',
    symptom:
      'Lobby phone (DN 4100 at 004 0 03 00) gets blocked from external calls, and Carol (DN 4203 at 004 0 01 03) reports her Message Waiting lamp/key for voicemail 5555 never works.',
    hints: [
      'Inspect 004 0 03 00 in LD 20 (PRT TNB): check its CLS (TLD vs UNR). Fix in LD 10 with ECHG YES -> ITEM CLS UNR.',
      'Inspect 004 0 01 03 in LD 20: check CLS (needs MWA) and KEY 16 (needs MWK 5555). Fix in LD 11 with ECHG YES.',
    ],
    setup(draft) {
      const lobby = draft.terminals['004 0 03 00'];
      if (lobby && lobby.cls) {
        lobby.cls['0'] = 'TLD';
      }
      const carol = draft.terminals['004 0 01 03'];
      if (carol) {
        for (const [k, v] of Object.entries(carol.cls || {})) {
          if (v === 'MWA') carol.cls[k] = 'MWD';
        }
        delete carol.keys[16];
      }
    },
    check(state) {
      const lobby = state.terminals['004 0 03 00'];
      const carol = state.terminals['004 0 01 03'];
      if (!lobby || !hasCls(lobby, 'UNR')) {
        return { ok: false, detail: 'Lobby 004 0 03 00 still does not have CLS UNR.' };
      }
      if (!carol || !hasCls(carol, 'MWA')) {
        return { ok: false, detail: 'Carol 004 0 01 03 is missing CLS MWA.' };
      }
      const hasMwk = Object.values(carol.keys || {}).some((k) => k?.feat === 'MWK' && k?.dn === '5555');
      if (!hasMwk) {
        return { ok: false, detail: 'Carol 004 0 01 03 is missing KEY 16 MWK 5555.' };
      }
      return { ok: true, detail: 'Lobby CLS restored to UNR and Carol configured with MWA + MWK 5555.' };
    },
  },
  {
    id: 'tkt-102',
    ticketNumber: 'Ticket #102',
    title: 'Shared DN 4200 Redirects to the Wrong Desk',
    symptom:
      'Reception (004 0 01 00) reports unanswered calls to DN 4200 no longer go to voicemail 5555, and MARP was moved onto Alice (004 0 01 01) by mistake.',
    hints: [
      'Run LD 20 -> PRT -> DNB on DN 4200 to see which TN currently owns MARP.',
      'Check Reception 004 0 01 00 FDN (needs 5555), and use LD 11 CHG ECHG YES on 004 0 01 00 -> ITEM KEY 0 SCR 4200 -> answer MARP YES.',
    ],
    setup(draft) {
      const rec = draft.terminals['004 0 01 00'];
      const alice = draft.terminals['004 0 01 01'];
      if (rec) {
        rec.fdn = '';
        if (rec.keys[0]) rec.keys[0].marp = false;
        if (rec.keys[1]) rec.keys[1].marp = false;
      }
      if (alice && alice.keys[1]) {
        alice.keys[1].marp = true;
      }
    },
    check(state) {
      const rec = state.terminals['004 0 01 00'];
      if (!rec || rec.fdn !== '5555') {
        return { ok: false, detail: 'Reception 004 0 01 00 FDN should be 5555.' };
      }
      if (!rec.keys?.[0]?.marp) {
        return { ok: false, detail: 'MARP for DN 4200 is not back on 004 0 01 00 KEY 00.' };
      }
      return { ok: true, detail: 'Reception 004 0 01 00 owns MARP for DN 4200 with FDN 5555.' };
    },
  },
  {
    id: 'tkt-103',
    ticketNumber: 'Ticket #103',
    title: 'All Outbound PRI Calls Are Dead',
    symptom:
      'Users dialing 9-800-555-1234 get reorder tone. Check PRI Loop 12, D-channel 5, and ESN Route List 1 (RLI 1) FRL permissions.',
    hints: [
      'Check LD 60 (STAT 12) and LD 96 (STAT DCH): enable Loop 12 (ENLL 12), enable/establish DCH 5 (ENL DCH 5, EST DCH 5).',
      'Check LD 86 -> PRT -> CUST 0 -> FEAT RLB -> RLI 1: Entry 0 FRL was raised too high (7); set Entry 0 FRL back to 1.',
    ],
    setup(draft) {
      if (draft.hardware.dloops[12]) draft.hardware.dloops[12].enabled = false;
      if (draft.hardware.dchannels[5]) {
        draft.hardware.dchannels[5].app = 'DSBL';
        draft.hardware.dchannels[5].link = 'RLS';
      }
      if (draft.esn[0]?.rli?.[1]?.[0]) {
        draft.esn[0].rli[1][0].frl = 7;
      }
    },
    check(state) {
      const dloop = state.hardware.dloops?.[12];
      const dch = state.hardware.dchannels?.[5];
      const entry0 = state.esn?.[0]?.rli?.[1]?.[0];
      if (!dloop?.enabled) return { ok: false, detail: 'PRI Loop 12 is still disabled (LD 60 -> ENLL 12).' };
      if (!dch || dch.app !== 'OPER' || dch.link !== 'EST ACTV') {
        return { ok: false, detail: 'D-channel 5 is not OPER / EST ACTV (LD 96 -> ENL DCH 5, EST DCH 5).' };
      }
      if (!entry0 || entry0.frl > 3) {
        return { ok: false, detail: `RLI 1 entry 0 FRL is ${entry0?.frl ?? '?'}; lower it to 1 in LD 86.` };
      }
      return { ok: true, detail: 'PRI Loop 12, DCH 5, and RLI 1 FRL 1 are all restored.' };
    },
  },
  {
    id: 'tkt-104',
    ticketNumber: 'Ticket #104',
    title: 'IP Phone 4303 Is Unreachable After Config Edit',
    symptom:
      'Spare IP phone 096 0 00 03 (DN 4303, TYPE 1140) shows DSBL, is unregistered, and was placed in invalid Zone 9.',
    hints: [
      'In LD 11 (CHG 1140, 96 0 0 3, ECHG YES), set ITEM ZONE 1.',
      'In LD 32, run ENLU 96 0 0 3, then toggle IP registration in Inspect (or check STIP TN 96 0 0 3 in LD 117).',
    ],
    setup(draft) {
      const ip = draft.terminals['096 0 00 03'];
      if (ip) {
        ip.status = 'DSBL';
        ip.registered = false;
        ip.zone = 9;
      }
    },
    check(state) {
      const ip = state.terminals['096 0 00 03'];
      if (!ip) return { ok: false, detail: '096 0 00 03 is missing.' };
      if (!state.zones?.[ip.zone ?? -1]) {
        return { ok: false, detail: `096 0 00 03 is in invalid Zone ${ip.zone}; change ZONE to 1 or 2 in LD 11.` };
      }
      if (ip.status === 'DSBL') {
        return { ok: false, detail: '096 0 00 03 is still DSBL; run LD 32 -> ENLU 96 0 0 3.' };
      }
      if (!ip.registered) {
        return { ok: false, detail: '096 0 00 03 is still UNREG; toggle IP registration in Inspect.' };
      }
      return { ok: true, detail: `096 0 00 03 is IDLE, REG, and assigned to Zone ${ip.zone}.` };
    },
  },
  {
    id: 'tkt-105',
    ticketNumber: 'Ticket #105',
    title: 'Card 2 Outage & Unsaved Database Changes',
    symptom:
      'Digital card 004 0 02 was disabled (taking Conference Room A and IT Support offline) and unit 004 0 02 02 is DSBL. Restore full service and make sure it survives a system reload.',
    hints: [
      'Run LD 32 -> STAT 4 0 2, ENLC 4 0 2, and ENLU 4 0 2 2.',
      'Save the recovered state with LD 43 -> EDD so Reload system will not re-disable the card.',
    ],
    setup(draft) {
      const card = draft.hardware.superloops[4]?.shelves?.[0]?.cards?.[2];
      if (card) card.enabled = false;
      const u2 = draft.terminals['004 0 02 02'];
      if (u2) u2.status = 'DSBL';
    },
    check(state, persist) {
      const card = state.hardware.superloops[4]?.shelves?.[0]?.cards?.[2];
      const u2 = state.terminals['004 0 02 02'];
      if (!card?.enabled) return { ok: false, detail: 'Card 004 0 02 is still disabled (LD 32 -> ENLC 4 0 2).' };
      if (!u2 || u2.status === 'DSBL') {
        return { ok: false, detail: 'Unit 004 0 02 02 is still DSBL (LD 32 -> ENLU 4 0 2 2).' };
      }
      if (persist && persist.hasUnsavedChanges(state)) {
        return { ok: false, detail: 'Hardware is up, but you still need LD 43 -> EDD to persist it.' };
      }
      return { ok: true, detail: 'Card 004 0 02 and unit 02 are online and saved via EDD.' };
    },
  },
  {
    id: 'tkt-106',
    ticketNumber: 'Ticket #106',
    title: 'Analog Card Offline & Missing Caller ID Name',
    symptom:
      'Lobby (4100), Fax (4101), and Warehouse (4102) on analog Card 3 are all dead, and Dave Miller (DN 4204) reports his internal Caller ID name vanished from displays.',
    hints: [
      'Check LD 32 STAT 4 0 and LDIS 4 0: Card 3 (004 0 03) is DSBL and unit 004 0 03 02 is DSBL. Run ENLC 4 0 3 and ENLU 4 0 3 2.',
      'Check LD 95 -> PRT -> NAME on DN 4204 (prints SCH2115). Restore with REQ: NEW -> TYPE: NAME -> CUST 0 -> DN 4204 -> NAME Dave,Miller.',
      'Persist all repairs via LD 43 -> EDD.',
    ],
    setup(draft) {
      const card3 = draft.hardware.superloops[4]?.shelves?.[0]?.cards?.[3];
      if (card3) card3.enabled = false;
      const wh = draft.terminals['004 0 03 02'];
      if (wh) wh.status = 'DSBL';
      if (draft.customers?.[0]?.cpnd?.names) {
        delete draft.customers[0].cpnd.names['4204'];
      }
    },
    check(state, persist) {
      const card3 = state.hardware.superloops?.[4]?.shelves?.[0]?.cards?.[3];
      const wh = state.terminals['004 0 03 02'];
      const daveName = state.customers?.[0]?.cpnd?.names?.['4204']?.name;
      if (!card3?.enabled) {
        return { ok: false, detail: 'Analog Card 004 0 03 is still disabled (LD 32 -> ENLC 4 0 3).' };
      }
      if (!wh || wh.status === 'DSBL') {
        return { ok: false, detail: 'Warehouse unit 004 0 03 02 is still DSBL (LD 32 -> ENLU 4 0 3 2).' };
      }
      if (!daveName || daveName.toLowerCase() !== 'dave,miller') {
        return { ok: false, detail: 'DN 4204 CPND name is missing or wrong (restore "Dave,Miller" in LD 95).' };
      }
      if (persist && persist.hasUnsavedChanges(state)) {
        return { ok: false, detail: 'Card 3 and Dave,Miller restored, but still need LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'Analog Card 3, unit 02, and DN 4204 Caller ID (Dave,Miller) restored and saved.' };
    },
  },
  {
    id: 'tkt-107',
    ticketNumber: 'Ticket #107',
    title: 'Option 11C / Cabinet Card 2 Outage & Spare IP Phone Fault',
    symptom:
      'Works best in Option 11C (c u) profile (also compatible with CS 1000E): Digital Card 2 and unit 02 02 (DN 4212) are disabled, and IP set 096 0 00 03 was assigned to invalid Zone 9 and DSBL.',
    hints: [
      'In Option 11C mode run LD 32 -> ENLC 2 and ENLU 2 2 (in CS 1000E use ENLC 4 0 2 and ENLU 4 0 2 2). Also enable IP TN 96 0 0 3 (ENLU 96 0 0 3).',
      'Fix 096 0 00 03 Zone in LD 11 (CHG 1140 -> 96 0 0 3 -> ECHG YES -> ZONE 1), then save with LD 43 -> EDD.',
    ],
    setup(draft) {
      const loopIdx = draft.meta.profile === 'OPT11C' ? 0 : 4;
      const card2 = draft.hardware.superloops?.[loopIdx]?.shelves?.[0]?.cards?.[2];
      if (card2) card2.enabled = false;
      const labKey = draft.meta.profile === 'OPT11C' ? '02 02' : '004 0 02 02';
      if (draft.terminals[labKey]) draft.terminals[labKey].status = 'DSBL';
      const spareIp = draft.terminals['096 0 00 03'];
      if (spareIp) {
        spareIp.status = 'DSBL';
        spareIp.zone = 9;
      }
    },
    check(state, persist) {
      const is11c = state.meta.profile === 'OPT11C';
      const loopIdx = is11c ? 0 : 4;
      const card2 = state.hardware.superloops?.[loopIdx]?.shelves?.[0]?.cards?.[2];
      const labKey = is11c ? '02 02' : '004 0 02 02';
      const labTerm = state.terminals[labKey];
      const spareIp = state.terminals['096 0 00 03'];
      if (!card2?.enabled) {
        return { ok: false, detail: `Card 2 is still disabled (LD 32 -> ENLC ${is11c ? '2' : '4 0 2'}).` };
      }
      if (!labTerm || labTerm.status === 'DSBL') {
        return { ok: false, detail: `Unit ${labKey} is still DSBL (LD 32 -> ENLU ${is11c ? '2 2' : '4 0 2 2'}).` };
      }
      if (!spareIp || !state.zones?.[spareIp.zone ?? -1]) {
        return { ok: false, detail: '096 0 00 03 still has invalid Zone; set ZONE 1 in LD 11 ECHG.' };
      }
      if (spareIp.status === 'DSBL') {
        return { ok: false, detail: '096 0 00 03 is still DSBL (LD 32 -> ENLU 96 0 0 3).' };
      }
      if (persist && persist.hasUnsavedChanges(state)) {
        return { ok: false, detail: 'Hardware and Zone restored; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: `Card 2, unit ${labKey}, and IP 096 0 00 03 restored and saved.` };
    },
  },
  {
    id: 'tkt-108',
    ticketNumber: 'Ticket #108',
    title: 'Dial-9 ESN Permission Regression & Broken PRI Route Flag',
    symptom:
      'Staff on NCOS 5 (Bob, Carol, Grace) cannot dial 9-1-800 calls: Route 0 ISDN signaling was turned OFF in LD 16, NCOS 5 FRL was dropped to 0 in LD 87, and RLI 1 Entry 0 FRL was set to 6 in LD 86.',
    hints: [
      'Inspect Route 0 in LD 21 PRT RDB -> notice ISDN NO. Fix in LD 16 (CHG -> RDB -> CUST 0 -> ROUT 0 -> set ISDN YES -> MODE PRA -> DCH 5 -> NI2).',
      'In LD 87 (CHG -> CUST 0 -> FEAT NCTL -> NCOS 5), restore FRL 5. In LD 86 (CHG -> CUST 0 -> FEAT RLB -> RLI 1 -> ENTR 0), lower FRL to 1.',
    ],
    setup(draft) {
      if (draft.routes?.[0]) {
        draft.routes[0].isdn = 'NO';
      }
      if (draft.esn?.[0]?.nctl) {
        draft.esn[0].nctl[5] = 0;
      }
      if (draft.esn?.[0]?.rli?.[1]?.[0]) {
        draft.esn[0].rli[1][0].frl = 6;
      }
    },
    check(state) {
      const r0 = state.routes?.[0];
      if (!r0 || r0.isdn !== 'YES') {
        return { ok: false, detail: 'Route 0 ISDN flag is still NO (restore ISDN YES in LD 16).' };
      }
      const nctl5 = state.esn?.[0]?.nctl?.[5] ?? 0;
      if (nctl5 < 5) {
        return { ok: false, detail: `NCOS 5 FRL is ${nctl5}; raise to 5 in LD 87 -> CHG -> NCTL.` };
      }
      const rliFrl = state.esn?.[0]?.rli?.[1]?.[0]?.frl ?? 7;
      if (rliFrl > 3) {
        return { ok: false, detail: `RLI 1 Entry 0 FRL is ${rliFrl}; lower to 1 in LD 86 -> CHG -> RLB.` };
      }
      return { ok: true, detail: 'Route 0 ISDN YES, NCOS 5 FRL 5, and RLI 1 FRL 1 restored.' };
    },
  },
  {
    id: 'tkt-109',
    ticketNumber: 'Ticket #109',
    title: 'New Hire’s Phone Is Dead & Caller ID Shows Previous Employee',
    symptom:
      'Bob Jones (extension 4202) says his desk phone has no dial tone, and whenever people look up his extension it still displays "Old,Employee" from the person who left last week. Fix both issues and save to disk.',
    hints: [
      'Step 1: Find Bob’s port (TN) using LD 20 -> PRT -> DNB -> CUST 0 -> DN 4202 (shows TN 004 0 01 02).',
      'Step 2: Check LD 32 -> STAT 4 0 1 2 (it is DSBL!). Bring it online with ENLU 4 0 1 2.',
      'Step 3: Rename DN 4202 in LD 95 (REQ: CHG -> TYPE: NAME -> CUST 0 -> Enter -> DN 4202 -> NAME Bob,Jones -> Enter x3 -> ****), then save with LD 43 -> EDD.',
    ],
    setup(draft) {
      const bob = draft.terminals['004 0 01 02'];
      if (bob) bob.status = 'DSBL';
      if (draft.customers?.[0]?.cpnd?.names) {
        draft.customers[0].cpnd.names['4202'] = { name: 'Old,Employee', xpln: 12, fmt: 'FIRST,LAST' };
      }
    },
    check(state, persist) {
      const bob = state.terminals['004 0 01 02'];
      if (!bob || bob.status === 'DSBL') {
        return { ok: false, detail: 'Bob’s port 004 0 01 02 is still disabled (LD 32 -> ENLU 4 0 1 2).' };
      }
      const name = state.customers?.[0]?.cpnd?.names?.['4202']?.name || '';
      if (name.toLowerCase() !== 'bob,jones') {
        return { ok: false, detail: `DN 4202 Caller ID is still "${name}"; change to "Bob,Jones" in LD 95.` };
      }
      if (persist && persist.hasUnsavedChanges(state)) {
        return { ok: false, detail: 'Phone enabled and Caller ID fixed — run LD 43 -> EDD to save permanently.' };
      }
      return { ok: true, detail: 'Bob’s port 004 0 01 02 is IDLE, Caller ID is "Bob,Jones", and EDD is saved.' };
    },
  },
  {
    id: 'tkt-110',
    ticketNumber: 'Ticket #110',
    title: 'Conference Room Speakerphone & Reception Speed-Dial Missing',
    symptom:
      'Staff in Conference Room A (extension 4210, port 004 0 02 00, M3904) say the Handsfree speakerphone button stopped working and their one-touch Autodial button for Reception (4200) disappeared. Restore both and save.',
    hints: [
      'Check 004 0 02 00 in LD 20 -> PRT -> TNB: notice CLS shows HFD (Handsfree Denied) instead of HFA.',
      'Open LD 11 -> REQ: CHG -> TYPE: 3904 -> TN 4 0 2 0 -> ECHG YES.',
      'Run ITEM CLS HFA and ITEM KEY 2 ADL 4 4200, press Enter to save ITEM, **** to exit, then LD 43 -> EDD.',
    ],
    setup(draft) {
      const conf = draft.terminals['004 0 02 00'];
      if (conf) {
        for (const [k, v] of Object.entries(conf.cls || {})) {
          if (v === 'HFA') conf.cls[k] = 'HFD';
        }
        delete conf.keys[2];
      }
    },
    check(state, persist) {
      const conf = state.terminals['004 0 02 00'];
      if (!conf) return { ok: false, detail: 'Conference Room A (004 0 02 00) is missing.' };
      if (!hasCls(conf, 'HFA')) {
        return { ok: false, detail: '004 0 02 00 still has HFD (Handsfree Denied); set CLS HFA in LD 11 ECHG.' };
      }
      const hasAdl = Object.values(conf.keys || {}).some((k) => k?.feat === 'ADL' && k?.target === '4200');
      if (!hasAdl) {
        return { ok: false, detail: '004 0 02 00 is missing an Autodial key to 4200 (e.g. ITEM KEY 2 ADL 4 4200).' };
      }
      if (persist && persist.hasUnsavedChanges(state)) {
        return { ok: false, detail: 'Handsfree and Autodial restored — run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'Conference Room A has Handsfree (HFA) and Reception Autodial (ADL 4200) saved.' };
    },
  },
  {
    id: 'tkt-11',
    ticketNumber: 'TKT-1011',
    title: 'Outbound SIP Trunk Calls Failing After Maintenance',
    symptom:
      'All calls attempting to use primary SIP trunk SIP01 are failing immediately. Inspect SIP trunk status in LD 117, bring SIP01 back into service, and save the database.',
    hints: [
      'Load LD 117 (=> prompt) and run STAT SIP or PRT SIP.',
      'Notice SIP01 is DSBL (disabled). Run ENL SIP SIP01.',
      'Exit with **** and save via LD 43 -> EDD.',
    ],
    setup(draft) {
      if (draft.sipTrunks?.SIP01) {
        draft.sipTrunks.SIP01.enabled = false;
      }
    },
    check(state, persist) {
      const sip = state.sipTrunks?.SIP01;
      if (!sip || !sip.enabled) {
        return { ok: false, detail: 'SIP01 is still disabled. Run LD 117 -> ENL SIP SIP01.' };
      }
      if (persist && persist.hasUnsavedChanges(state)) {
        return { ok: false, detail: 'SIP01 is re-enabled; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'Primary SIP trunk SIP01 is back in service and saved via EDD.' };
    },
  },
  {
    id: 'tkt-12',
    ticketNumber: 'TKT-1012',
    title: 'Dual-CPU Split Mode & Clock Controller Free-Running',
    symptom:
      'The Call Processor alarm panel reports the redundant CPUs are SPLIT and digital PRI synchronization is disabled (FREE RUN). Restore CPU redundancy in LD 135, re-enable the clock controller in LD 73, and save.',
    hints: [
      'Load LD 135 and run SCPU — notice System State is SPLIT. Run JOIN to restore REDUNDANT mode.',
      'Load LD 73 and run STAT CLK — notice clock is disabled. Run ENL CLK to re-lock onto primary reference.',
      'Save with LD 43 -> EDD.',
    ],
    setup(draft) {
      if (draft.cpu) {
        draft.cpu.systemState = 'SPLIT';
        draft.cpu.diskState = 'NOT REDUNDANT';
      }
      if (draft.clockConfig) {
        draft.clockConfig.enabled = false;
        draft.clockConfig.mode = 'FREE RUN';
      }
    },
    check(state, persist) {
      if (state.cpu?.systemState !== 'REDUNDANT') {
        return { ok: false, detail: 'Call Processors are still SPLIT. Run LD 135 -> JOIN.' };
      }
      if (!state.clockConfig?.enabled) {
        return { ok: false, detail: 'Clock controller is still disabled. Run LD 73 -> ENL CLK.' };
      }
      if (persist && persist.hasUnsavedChanges(state)) {
        return { ok: false, detail: 'CPU redundancy and clock sync restored; run LD 43 -> EDD to save.' };
      }
      return { ok: true, detail: 'Dual-CPU REDUNDANT mode and LD 73 clock sync restored and saved via EDD.' };
    },
  },
];

// Keep reference to LABS so callers can check counts if needed
export { LABS };
