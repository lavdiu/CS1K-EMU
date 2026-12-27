// @ts-check

/**
 * Original CS 1000 tutorials, command cheat-sheets, hardware matrices, and annotated terminal walkthroughs.
 * All prose is written fresh in our own words for educational use.
 */

/**
 * @typedef {Object} TutorialLesson
 * @property {string} id
 * @property {string} level
 * @property {string} title
 * @property {string} summary
 * @property {Array<{ heading: string, body: string, code?: string }>} sections
 * @property {string} tryIt
 */

/**
 * @typedef {Object} WalkthroughScript
 * @property {string} id
 * @property {string} title
 * @property {string} goal
 * @property {Array<{ input: string, note: string }>} steps
 * @property {string} pasteText
 */

export const CHEAT_SHEET_LOADER = [
  { cmd: 'Enter (at idle)', desc: 'Wakes the TTY port and prints the TTY header + OVL111 status.' },
  { cmd: 'LOGI ADMIN1', desc: 'Starts login for ADMIN1 (blind PASS? prompt follows; lab password is 0000).' },
  { cmd: 'LD <num>', desc: 'Loads an overlay program (for example: LD 20, LD 11, LD 32, LD 43).' },
  { cmd: 'WHO', desc: 'Lists active TTY ports, loaded overlay numbers, and logged-in usernames.' },
  { cmd: 'ERR <code>', desc: 'Prints short text for an error code (e.g. ERR SCH0600 or ERR SCH600).' },
  { cmd: 'Enter (at >)', desc: 'Prints OVL000 and re-displays > to confirm the overlay loader is idle.' },
  { cmd: 'LOGO', desc: 'Logs off the TTY session and prints total session duration.' },
];

export const CHEAT_SHEET_OVERLAY = [
  { key: '****', desc: 'Aborts the active overlay from ANY prompt (discards uncommitted edits) and returns to >.' },
  { key: '**', desc: 'Drops the current transaction in prompt overlays and restarts cleanly at REQ.' },
  { key: '*', desc: 'Re-issues the exact same prompt line.' },
  { key: '?', desc: 'At colon prompts (REQ:, TYPE:), lists valid answers without leaving the prompt.' },
  { key: 'Abbreviation', desc: 'At colon prompts, unique prefixes work (e.g. N -> NEW). Ambiguous prefixes trigger SCH0099.' },
  { key: '!', desc: 'Shells out to > for a loader command (WHO or ERR <code>), then returns to your prompt.' },
  { key: 'Enter (<CR>)', desc: 'Accepts defaults, skips optional fields, or closes repeating lists (KEY, ITEM, FTR).' },
  { key: 'X<value>', desc: 'Clears a field or removes a feature (e.g. FTR XCFW in LD 10, X in LD 11/15).' },
];

export const HARDWARE_MATRIX = [
  { code: 'NT8D02', role: 'Digital Line Card', units: '32 (00–15 Voice, 16–31 Data)', overlays: 'LD 11, LD 20, LD 32' },
  { code: 'NT8D09', role: 'Analog Message-Waiting Line Card', units: '16 (00–15)', overlays: 'LD 10, LD 20, LD 32' },
  { code: 'NT8D14', role: 'Universal Analog Trunk Card (COT/DID/TIE)', units: '8 (00–07)', overlays: 'LD 14, LD 16, LD 32' },
  { code: 'NT8D15', role: 'E&M Trunk Card', units: '4 (00–03)', overlays: 'LD 14, LD 16, LD 32' },
  { code: 'VIRTUAL', role: 'Virtual IP Superloop (built in LD 97)', units: 'Up to 1024 VTNs', overlays: 'LD 11, LD 117, LD 97' },
  { code: 'PRI (DLOOP)', role: 'T1 Digital Trunk Loop (23 B + DCH on 24)', units: '24 channels (<loop ch>)', overlays: 'LD 14, LD 16, LD 60, LD 96' },
];

export const SET_KEY_MATRIX = [
  { model: '500', overlay: 'LD 10', keys: 'Single DN + FTR lines', notes: 'Use CLS DTN (touch-tone) or DIP (rotary); no KEY prompt' },
  { model: '2008', overlay: 'LD 11', keys: '00–07 programmable', notes: 'Physical digital card (NT8D02)' },
  { model: '2616', overlay: 'LD 11', keys: '00–15 programmable', notes: 'Any feature on 00–15; key 15 used by HFA if enabled' },
  { model: '3904', overlay: 'LD 11', keys: '00–11 prog, 16–28 soft', notes: '12–15 invalid (SCH0361); 16=MWK 17=TRN 19=CFW 21=PRK' },
  { model: '1120', overlay: 'LD 11', keys: '00–03 prog, 16–26 soft', notes: 'IP phone on Virtual Superloop (096); Key 00 must be DN' },
  { model: '1140', overlay: 'LD 11', keys: '00–05 prog, 16–26 soft', notes: 'IP phone on Virtual Superloop (096); type 1140 not 1140E' },
  { model: '2004P2', overlay: 'LD 11', keys: '00–31 (16–28 soft)', notes: 'Prints as TYPE I2004 in TNB/DNB; requires ZONE' },
];

/** @type {TutorialLesson[]} */
export const TUTORIAL_LESSONS = [
  {
    id: 'tty-basics',
    level: 'Lesson 1 · Basics',
    title: 'How the CS 1000 Terminal & Overlays Work',
    summary: 'Learn the TTY login sequence, why overlays use prompt-by-prompt menus, and the escape keys every technician relies on.',
    sections: [
      {
        heading: 'Not a Linux or Bash Shell',
        body: 'The CS 1000 Call Server terminal is a line-oriented TTY interface. Instead of typing long one-line commands with flags, you log into a loader prompt (>), load a numbered program called an overlay (LD xx), and answer prompts one field at a time.',
        code: 'TTY 00 SCH MTC TRF BUG OSN 9:21\nOVL111 IDLE 0\n>logi admin1\nPASS?\n...\n>',
      },
      {
        heading: 'Blind Passwords & Case Preservation',
        body: 'At PASS?, your keystrokes are hidden on purpose—nothing echoes back until you press Enter. Everywhere else, the system leaves your typing in whatever case you typed it while treating keywords case-insensitively.',
      },
      {
        heading: 'Safety Escape Hatches: ** and ****',
        body: 'If you make a mistake halfway through adding a phone, type ** to discard the uncommitted transaction and jump back to REQ. To leave the overlay altogether from any prompt, type **** to abort back to >. Note: inside LD 17 at ADAN, **** saves instead of aborting.',
      },
      {
        heading: 'Looking Up Cryptic Error Codes',
        body: 'On a real CS 1000, most errors print only a 4-digit code like SCH0127 or SCH1510. Type ! at any prompt to shell out to > temporarily and run ERR SCH0127, or read the Last Message card in the Explain tab.',
      },
    ],
    tryIt: 'Press Enter, type logi admin1 (password 0000), type ? inside LD 20, then exit with ****.',
  },
  {
    id: 'ram-vs-edd',
    level: 'Lesson 2 · Persistence',
    title: 'Working Memory (RAM) vs. Saved Disk (LD 43 EDD)',
    summary: 'Understand why database changes take effect immediately yet vanish on a system reload unless you run an Equipment Data Dump.',
    sections: [
      {
        heading: 'Two Copies of the Switch Database',
        body: 'Every change in LD 10, LD 11, LD 15, LD 16, LD 32, or LD 95 updates working memory (RAM) as soon as the transaction commits. Phones and routes start using the new config immediately—but the permanent database file on disk is still unchanged.',
      },
      {
        heading: 'Checking Dump History (DAT) & Saving (EDD)',
        body: 'Load LD 43 and run DAT to view the Main, Secondary, and Backup database sequence numbers and timestamps. Run EDD to dump working memory to disk—incrementing DB SEQ NUM by 1 and rotating the old Main record to Secondary.',
        code: '>ld 43\nEDD000\n.dat\n.edd\nDB SEQ NUM = 5743\n...\nDATADUMP COMPLETE\nDatabase backup Complete!',
      },
      {
        heading: 'Test It Safely in This Lab',
        body: 'Look at the toolbar badge: it turns amber ("Working memory dirty") whenever RAM differs from your last EDD. Try making a change, clicking "Reload system" before EDD (your change disappears), then doing it again with LD 43 -> EDD.',
      },
    ],
    tryIt: 'Disable a unit in LD 32, watch the dirty badge turn amber, then run LD 43 -> DAT -> EDD.',
  },
  {
    id: 'hardware-tn',
    level: 'Lesson 3 · Hardware',
    title: 'Hardware Addressing: Loops, Shelves, Cards, Units & IP',
    summary: 'Decode Terminal Numbers (l s c u), PRI digital loops, Virtual Superloops for IP phones, and Option 11C shorthand.',
    sections: [
      {
        heading: 'CS 1000E Terminal Numbers (l s c u)',
        body: 'Physical TDM ports use four numbers: Superloop (multiple of 4, 0-252), Shelf (0-1), Card (1-10 — slot 0 is never a line card slot), and Unit (0-31). For example, 004 0 01 00 is Superloop 4, Shelf 0, Card 1, Unit 0.',
      },
      {
        heading: 'Line Cards & Port Counts',
        body: 'An NT8D02 digital line card provides 32 TNs (units 0-15 for voice sets, 16-31 for data). An NT8D09 analog line card provides 16 TNs (0-15). An NT8D14 universal trunk card provides 8 TNs (0-7).',
      },
      {
        heading: 'Virtual Superloops (IP Phones) & PRI Spans',
        body: 'IP phones (1120, 1140, 2004P2) live on virtual superloops (built in LD 97, such as Loop 096) and print VIRTUAL in TNB reports. By contrast, a T1 PRI trunk is a Digital Loop addressed as <loop> <channel> (e.g. 012 01 through 012 23, with D-channel 5 on channel 24).',
      },
      {
        heading: 'Option 11C Short TNs (c u)',
        body: 'Smaller Option 11C cabinets omit loop and shelf on physical cards and address ports as <card> <unit> (e.g. 01 00), while still using virtual superloops (096 0 c u) for IP sets. You can switch to Option 11C mode in the top toolbar.',
      },
    ],
    tryIt: 'Open Inspect -> Hardware Tree and compare Loop 004 (IPMG), Loop 096 (VIRTUAL), and PRI 012.',
  },
  {
    id: 'keys-cls-marp',
    level: 'Lesson 4 · Stations',
    title: 'Station Keys, Class of Service (CLS) & MARP Rules',
    summary: 'Avoid the most common programming mistakes when adding digital/IP phones in LD 11 or analog sets in LD 10.',
    sections: [
      {
        heading: 'Exact Set Type Mnemonics',
        body: 'When adding sets in LD 11, type 1120, 1140, or 2004P2 (not 1120E, 1140E, or I2004 — I2004 only appears in printouts). In LD 10, all analog sets use TYPE: 500 with CLS DTN for touch-tone or CLS DIP for rotary.',
      },
      {
        heading: 'One MARP Per Directory Number',
        body: 'When a DN appears on multiple phones (like 4200 on both Reception and Alice), exactly one key owns MARP (Multiple Appearance Redirection Prime), controlling where calls forward and redirect. Moving or changing a shared DN updates MARP and prints SCH5524.',
      },
      {
        heading: 'Common CLS Traps',
        body: 'CLS is a fixed block of ~90 allowed/denied pairs—not a short list of tags. Remember: HFA = Handsfree Allowed, MTD = Maintenance Telephone Denied, DNDA = Dialed Name Display (not Do-Not-Disturb), and FWD is NOT a CLS flag (use KEY <n> CFW 16 or FTR CFW in LD 10).',
      },
      {
        heading: 'Easy Change (ECHG YES) & NUL',
        body: 'Under REQ: CHG, answering YES to ECHG lets you edit single items via ITEM CLS HFA or ITEM KEY 2 PRK without walking 30 prompts. To erase a key, use NUL (typing NULL throws SCH0362).',
      },
    ],
    tryIt: 'Run LD 20 -> PRT -> TNB on 4 0 1 0 and 4 0 1 1 to see how MARP and fixed-slot CLS look.',
  },
  {
    id: 'maint-troubleshooting',
    level: 'Lesson 5 · Maintenance',
    title: 'Daily Diagnostics & Fault Troubleshooting',
    summary: 'Use LD 20, LD 32, LD 60, LD 96, and LD 80 together to locate disabled phones, dead cards, and PRI alarms.',
    sections: [
      {
        heading: 'Finding & Restoring Disabled Units (LD 32)',
        body: 'In LD 32 (dot prompt .), run STAT to summarize all loops, LDIS <l> <s> to list only disabled units on a shelf, or STAT <l> <s> <c> to see all 32 units on a card. Restore a unit with ENLU or an entire card with ENLC.',
        code: '>ld 32\nNPR000\n.ldis 4 0\nCARD 02 UNIT 02\n.enlu 4 0 2 2\n.****',
      },
      {
        heading: 'PRI Loops vs. D-Channels (LD 60 & LD 96)',
        body: 'LD 32 refuses to touch PRI loops (printing NPR301). Use LD 60 for T1/E1 bearer channels and LD 96 for D-channels. You cannot disable a PRI loop (DISL) while its D-channel is OPER—it fails with PRI010 until you run DIS DCH in LD 96.',
      },
      {
        heading: 'Live Call & Hardware ID Inspection (LD 80 & IDU/IDC)',
        body: 'Use LD 80 TRAC <l s c u> (or TRAC 0 <dn>) to inspect active talkslots and calling/called sets. In LD 32, IDC <l s c> reads a card part/serial number, and IDU <l s c u> queries an individual phone (failing with NPR048 on unregistered IP sets or NPR503 on unplugged digital sets).',
      },
    ],
    tryIt: 'Use Inspect -> Fault Injection to drop PRI Loop 12, then fix it in LD 60 and LD 96.',
  },
  {
    id: 'dial-plan-esn',
    level: 'Lesson 6 · Dial Plan',
    title: 'How "Dial 9 for an Outside Line" Really Works',
    summary: 'Trace how AC1, SPN/NPA/NXX translation, Route Lists (RLI), FRL permissions, and Digit Manipulation (DMI) fit together.',
    sections: [
      {
        heading: 'Why 9 Is Not a Route ACOD',
        body: 'On a CS 1000, ACOD (in LD 16) is a route direct-access code used mainly for trunk testing (such as 7000 or 7001), usually blocked by TGAR/TARG. Users dialing 9 hit AC1 (Access Code 1) in LD 86 ESN.',
      },
      {
        heading: 'The 6-Step Outbound Call Pipeline',
        body: '1) Verify caller CLS is not toll-denied (TLD). 2) Strip AC1 (9). 3) Match remaining digits in LD 90 (SPN, NPA, or NXX) to pick a Route List Index (RLI). 4) Map caller NCOS -> FRL in LD 87 NCTL. 5) Pick the first LD 86 RLI entry whose minimum FRL <= caller FRL and whose route has an IDLE trunk. 6) Apply DMI digit deletion/insertion (LD 86 DGT) and outpulse.',
      },
      {
        heading: 'Experiment Visually in the Route Tracer',
        body: 'Open Inspect -> Dial-Plan Route Tracer, pick Lobby (NCOS 1) vs Reception (NCOS 7), and compare dialing 98005551234 vs 92125551234 vs direct ACOD 7000.',
      },
    ],
    tryIt: 'In Inspect -> Route Tracer, test 92125551234 from 004 0 03 00 (NCOS 1) and from 004 0 01 00 (NCOS 7).',
  },
  {
    id: 'mac-ops-deep-dive',
    level: 'Lesson 7 · Advanced MACs',
    title: 'Analog (LD 10) vs. Digital/IP (LD 11), MOV, CPY & CHGTYP',
    summary: 'Compare single-line analog sets with multi-key sets and learn bulk provisioning, moving, and model swaps.',
    sections: [
      {
        heading: 'Analog Sets in LD 10 (PBX000)',
        body: 'Analog sets always use TYPE 500 and have a direct DN prompt instead of KEY prompts. Features like Call Forward (CFW) or Forward DN (FDN) are entered at the repeating FTR prompt (and removed with X, such as FTR XCFW).',
        code: '>ld 10\nREQ: new\nTYPE: 500\nTN   4 0 3 4\nCDEN 4D\nDES  BREAK\nCUST 0\n...\nDN   4105',
      },
      {
        heading: 'Moving & Copying Sets (MOV, MOV PAIR, CPY)',
        body: 'MOV relocates a physical digital or analog set from TN to TOTN (updating MARP and printing SCH5524). MOV cannot move virtual IP TNs. CPY clones an existing template set (CFTN) across 1–32 destination ports with new DNs and prints SCH5525.',
      },
      {
        heading: 'Upgrading IP Phone Models (CHGTYP)',
        body: 'Physical digital sets (2616 -> 3904) cannot be converted in place—you must OUT the old set and NEW the replacement. IP sets, however, support REQ: CHGTYP (e.g. converting 1120 -> 1140) while keeping keys and DN.',
      },
    ],
    tryIt: 'Try REQ: CHGTYP on 096 0 00 01 (currently 1120) in LD 11 to convert it to 1140.',
  },
  {
    id: 'trunks-and-routes',
    level: 'Lesson 8 · Trunks & Routes',
    title: 'Routes (LD 16), Trunk Members (LD 14) & Printing (LD 21)',
    summary: 'Understand how routes, PRI B-channels, and analog COT trunks link together and how to audit them in LD 21.',
    sections: [
      {
        heading: 'Routes Come Before Trunks',
        body: 'In LD 16 (RDB000), a Route Data Block defines shared trunk behavior: trunk type (TKTP: DID, COT, TIE), ISDN/PRI mode, associated D-channel (DCH), search order (SRCH), direct access code (ACOD), and restricted TGAR list (TARG).',
      },
      {
        heading: 'Trunk Members (LD 14)',
        body: 'In LD 14 (TRK000), individual circuits or PRI channels are added to a route using RTMB <route> <member>. Notice the TN difference: PRI channels are addressed as <loop> <channel> (012 01), while analog trunk ports use <l s c u> on an NT8D14 card (004 0 04 00).',
      },
      {
        heading: 'Inspecting Routes & Members in LD 21',
        body: 'Use LD 21 -> REQ: PRT -> TYPE: RDB to read a full route block, or REQ: LTM (List Trunk Members) to display every TN and member number attached to a route.',
        code: '>ld 21\nPT1000\nREQ: ltm\nCUST 0\nROUT 0',
      },
    ],
    tryIt: 'Load LD 21 and run REQ: PRT -> TYPE: RDB (ROUT 0) followed by REQ: LTM (ROUT 0).',
  },
  {
    id: 'system-config-gates',
    level: 'Lesson 9 · System Data',
    title: 'Customer Gates (LD 15), Config Record (LD 17) & Limits (LD 22)',
    summary: 'Inspect customer feature gates, TTY port definitions, security lockout thresholds, and licence headroom.',
    sections: [
      {
        heading: 'Customer Feature Gates (LD 15)',
        body: 'LD 15 edits customer-level gates such as NET_DATA, FTR_DATA, TIM_DATA, RDR_DATA, and LDN_DATA. Only prompt mnemonics are needed—the first three unique letters work at TYPE: because it is a colon prompt.',
      },
      {
        heading: 'System Configuration Record (LD 17)',
        body: 'LD 17 configures core system records without colons (REQ  CHG): ADAN (TTY and DCH ports), PWD (lockout threshold FLTH and timeout), CEQU (digital loops and card equipment), OVLY, and PARM. Uniquely, **** at the ADAN prompt saves changes before exiting.',
      },
      {
        heading: 'Reading System Health & Capacity (LD 22)',
        body: 'Before bulk provisioning, run LD 22 -> SLT to confirm remaining analog, digital, IP, and TN licence counts, and ISSP to check software version, issue, and IPMG registration counts.',
      },
    ],
    tryIt: 'Load LD 22 and run SLT, ISSP, and PRT -> ADAN TTY.',
  },
];

/** @type {WalkthroughScript[]} */
export const WALKTHROUGH_SCRIPTS = [
  {
    id: 'wt-login-inspect',
    title: '1. Log In, Check Release & Print a Set',
    goal: 'Log into TTY 00, verify system version in LD 22, and print Alice (DN 4201) in LD 20.',
    steps: [
      { input: 'logi admin1', note: 'Start login for ADMIN1' },
      { input: '0000', note: 'Blind password (characters hidden)' },
      { input: 'ld 22', note: 'Load System Print overlay (PT2000)' },
      { input: 'issp', note: 'Print platform, release, and IPMG status' },
      { input: '****', note: 'Abort back to >' },
      { input: 'ld 20', note: 'Load Station Print overlay (PT0000)' },
      { input: 'prt', note: 'REQ: Print' },
      { input: 'dnb', note: 'TYPE: Directory Number Block' },
      { input: '0', note: 'CUST 0' },
      { input: '4201', note: 'Look up DN 4201 -> shows TN 004 0 01 01' },
      { input: '', note: 'DATE (Enter = all)' },
      { input: '', note: 'PAGE (Enter = default)' },
      { input: '', note: 'DES (Enter = skip)' },
      { input: '****', note: 'Return to >' },
    ],
    pasteText: 'logi admin1\n0000\nld 22\nissp\n****\nld 20\nprt\ndnb\n0\n4201\n\n\n\n****\n',
  },
  {
    id: 'wt-echg-cls',
    title: '2. Quick-Edit a Phone with ECHG & Save (EDD)',
    goal: 'Grant Handsfree (HFA) to spare IP set 096 0 00 03 using Easy Change, then save to disk.',
    steps: [
      { input: 'ld 11', note: 'Load Digital & IP Set Admin (SL1000)' },
      { input: 'chg', note: 'REQ: Change existing set' },
      { input: '1140', note: 'TYPE: 1140 (must match existing set)' },
      { input: '96 0 0 3', note: 'TN: Virtual superloop 96, unit 3' },
      { input: 'yes', note: 'ECHG YES enters quick ITEM edit mode' },
      { input: 'cls hfa', note: 'Flip HFD -> HFA in the fixed CLS block' },
      { input: '', note: 'Blank Enter commits ITEM changes' },
      { input: '****', note: 'Return to >' },
      { input: 'ld 43', note: 'Load Data Dump overlay (EDD000)' },
      { input: 'edd', note: 'Write working memory to saved database' },
      { input: '****', note: 'Return to >' },
    ],
    pasteText: 'ld 11\nchg\n1140\n96 0 0 3\nyes\ncls hfa\n\n****\nld 43\nedd\n****\n',
  },
  {
    id: 'wt-diag-32',
    title: '3. Audit Disabled Hardware in LD 32',
    goal: 'Check system loop health, list disabled ports on shelf 0, and read card hardware ID.',
    steps: [
      { input: 'ld 32', note: 'Load Network & Peripheral Maintenance (NPR000)' },
      { input: 'stat', note: 'Summarize DSBL/BUSY counts per loop' },
      { input: 'ldis 4 0', note: 'List only disabled units on loop 4 shelf 0' },
      { input: 'stat 4 0 2', note: 'Inspect all 32 units on card 2' },
      { input: 'idc 4 0 2', note: 'Read circuit card code & serial number' },
      { input: '****', note: 'Return to >' },
    ],
    pasteText: 'ld 32\nstat\nldis 4 0\nstat 4 0 2\nidc 4 0 2\n****\n',
  },
  {
    id: 'wt-new-ip-cpnd',
    title: '4. Provision a New IP Set + Inline CPND Name',
    goal: 'Add a 1140 IP phone on 096 0 00 04 with DN 4310, inline CPND name, and save via EDD.',
    steps: [
      { input: 'ld 11', note: 'Load LD 11 (SL1000)' },
      { input: 'new', note: 'REQ: Create new station' },
      { input: '1140', note: 'TYPE: 1140 (never 1140E)' },
      { input: '96 0 0 4', note: 'TN on virtual superloop 096' },
      { input: 'JANE', note: 'Mandatory 1–6 char DES' },
      { input: '0', note: 'CUST 0' },
      { input: '', note: 'NUID (Enter = skip)' },
      { input: '', note: 'NHTN (Enter = skip)' },
      { input: '', note: 'KEM (Enter = skip)' },
      { input: '1', note: 'ZONE 1 (must exist in LD 117)' },
      { input: '', note: 'ERL (Enter)' },
      { input: '', note: 'ECL (Enter)' },
      { input: '', note: 'FDN (Enter)' },
      { input: '1', note: 'TGAR 1' },
      { input: '', note: 'LDN (Enter = NO)' },
      { input: '5', note: 'NCOS 5' },
      { input: '', note: 'RNPG..SGRP (Enter x4)' },
      { input: '', note: 'SSU' },
      { input: '', note: 'SGRP' },
      { input: '', note: 'XLST' },
      { input: 'UNR HFA MWA', note: 'CLS flags' },
      { input: '', note: 'HUNT..DNDR (Enter x8)' },
      { input: '', note: 'SCI' },
      { input: '', note: 'PLEV' },
      { input: '', note: 'DANI' },
      { input: '', note: 'AST' },
      { input: '', note: 'IAPG' },
      { input: '', note: 'MLWU_LANG' },
      { input: '', note: 'MLNG' },
      { input: '', note: 'DNDR' },
      { input: '0 SCR 4310', note: 'KEY 00 must be a DN key on IP sets' },
      { input: 'new', note: 'Inline CPND NEW' },
      { input: 'Jane,Doe', note: 'CPND NAME (First,Last)' },
      { input: '', note: 'XPLN (Enter = auto length)' },
      { input: '', note: 'DISPLAY_FMT (Enter = FIRST,LAST)' },
      { input: '', note: 'VMB (Enter = skip)' },
      { input: '', note: 'KEY (blank Enter commits set)' },
      { input: '****', note: 'Exit LD 11' },
    ],
    pasteText: 'ld 11\nnew\n1140\n96 0 0 4\nJANE\n0\n\n\n\n1\n\n\n\n1\n\n5\n\n\n\nUNR HFA MWA\n\n\n\n\n\n\n\n\n0 SCR 4310\nnew\nJane,Doe\n\n\n\n\n****\n',
  },
  {
    id: 'wt-route-ltm',
    title: '5. Inspect PRI Route, Trunk Members & ESN Translation',
    goal: 'Trace Route 0 configuration in LD 21, check PRI B-channels in LD 60, and view ESN SPN entries in LD 90.',
    steps: [
      { input: 'ld 21', note: 'Load Customer/Route Print (PT1000)' },
      { input: 'prt', note: 'REQ: Print' },
      { input: 'rdb', note: 'TYPE: Route Data Block' },
      { input: '0', note: 'CUST 0' },
      { input: '0', note: 'ROUT 0 (PRI route)' },
      { input: 'ltm', note: 'REQ: List Trunk Members' },
      { input: '0', note: 'CUST 0' },
      { input: '0', note: 'ROUT 0 -> lists TN 012 01..23' },
      { input: '****', note: 'Exit LD 21' },
      { input: 'ld 90', note: 'Load ESN Network Translation' },
      { input: 'prt', note: 'REQ PRT' },
      { input: '0', note: 'CUST 0' },
      { input: 'net', note: 'FEAT NET' },
      { input: 'ac1', note: 'TRAN AC1' },
      { input: 'spn', note: 'TYPE SPN' },
      { input: '', note: 'SPN (blank Enter = all SPNs)' },
      { input: '****', note: 'Exit LD 90' },
    ],
    pasteText: 'ld 21\nprt\nrdb\n0\n0\nltm\n0\n0\n****\nld 90\nprt\n0\nnet\nac1\nspn\n\n****\n',
  },
];
