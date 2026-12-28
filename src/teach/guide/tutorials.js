// @ts-check

/**
 * Original PBX CLI practice tutorials, command cheat-sheets, hardware matrices, and annotated terminal walkthroughs.
 * All prose is written fresh in our own words for educational use.
 */

/**
 * @typedef {'basics' | 'cards' | 'lines' | 'maintenance' | 'trunks-esn' | 'features-ip'} LessonCategory
 *
 * @typedef {Object} TutorialLesson
 * @property {string} id
 * @property {LessonCategory} category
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

export const LESSON_TRACKS = [
  { id: 'all', label: 'All' },
  { id: 'basics', label: 'Basics' },
  { id: 'cards', label: 'Cards & Loops' },
  { id: 'lines', label: 'Phone Lines & Names' },
  { id: 'maintenance', label: 'Troubleshoot' },
  { id: 'trunks-esn', label: 'Trunks & ESN' },
  { id: 'features-ip', label: 'IP & Features' },
];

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
  { code: 'NT8D02', role: 'Digital Line Card (DLC)', units: '32 (00–15 Voice, 16–31 Data)', overlays: 'LD 11, LD 20, LD 32' },
  { code: 'NT8D09', role: 'Analog Message-Waiting Line Card (ALC)', units: '16 (00–15)', overlays: 'LD 10, LD 20, LD 32' },
  { code: 'NT8D14', role: 'Universal Analog Trunk Card (COT/DID/TIE)', units: '8 (00–07)', overlays: 'LD 14, LD 16, LD 32' },
  { code: 'NT8D15', role: 'E&M Trunk Card', units: '4 (00–03)', overlays: 'LD 14, LD 16, LD 32' },
  { code: 'VIRTUAL', role: 'Virtual IP Superloop (built in LD 97)', units: 'Up to 1024 VTNs', overlays: 'LD 11, LD 117, LD 97' },
  { code: 'PRI (DLOOP)', role: 'T1 Digital Trunk Loop (23 B + DCH on 24)', units: '24 channels (<loop ch>)', overlays: 'LD 14, LD 16, LD 17, LD 60, LD 96' },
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
  // ── Track 1: Basics ────────────────────────────────────────────────────────
  {
    id: 'tty-basics',
    category: 'basics',
    level: 'Lesson 1 · Basics',
    title: 'TTY Login, Lockouts & Overlay Escape Keys',
    summary: 'Master the TTY loader lifecycle, blind PASS? prompts, lockout rules (OVL428/OVL400), and essential escape keys.',
    sections: [
      {
        heading: 'The Loader Prompt (>) vs. Overlays (LD xx)',
        body: 'The PBX terminal runs a serial TTY state machine rather than a Unix shell. Press Enter at idle to wake TTY 00, log in with LOGI ADMIN1, answer the blind PASS? prompt (no characters echo while typing 0000), and land at the bare > loader prompt.',
        code: 'TTY 00 SCH MTC TRF BUG OSN 9:21\nOVL111 IDLE 0\n>logi admin1\nPASS?\n...\n>',
      },
      {
        heading: 'Failed Logins & Port Lockout (OVL428 / OVL400)',
        body: 'Repeated wrong passwords increment the TTY failure counter set by LD 17 -> PWD (default FLTH = 3). Exceeding FLTH triggers OVL428 and locks TTY 00 (OVL400) for the configured lockout window—use "Clear Lock (OVL400)" in the lab toolbar to recover immediately.',
      },
      {
        heading: 'Four Navigation Lifesavers: ****, **, *, ? and !',
        body: 'Type ** to drop an unfinished transaction and return cleanly to REQ. Type **** from any prompt to abort the entire overlay back to > (except LD 17 ADAN, which saves on ****). Press ? at colon prompts to list valid choices, * to reprint the current prompt, and ! to shell out to > for WHO or ERR <code>.',
      },
      {
        heading: 'Decoding 4-Digit Error Codes',
        body: 'Most mistakes print only a short code such as SCH0127, NPR301, or PRI010. Type !ERR SCH0127 without leaving your prompt, or run ERR SCH0127 at >, or inspect the Last Error card inside the Explain panel.',
      },
    ],
    tryIt: 'Log in with logi admin1 (0000), load ld 20, press ? at REQ:, then shell out with !err sch0127 and exit via ****.',
  },
  {
    id: 'ram-vs-edd',
    category: 'basics',
    level: 'Lesson 2 · Basics',
    title: 'Working Memory (RAM) vs. Saved Disk (LD 43 EDD)',
    summary: 'Understand why phone edits work immediately yet disappear after a reload unless saved with Equipment Data Dump.',
    sections: [
      {
        heading: 'Why Live Changes Can Vanish After a Reboot',
        body: 'Every transaction in LD 10, LD 11, LD 15, LD 16, LD 32, or LD 95 updates working memory (RAM) right away. Calls and phones use the new configuration immediately, while the saved disk image remains untouched until an EDD runs.',
      },
      {
        heading: 'Inspecting Sequence Numbers (DAT) and Saving (EDD)',
        body: 'Load LD 43 (EDD000). Run DAT to inspect the Main, Secondary, and Backup database records, timestamps, and SEQNO. Run EDD to flush RAM to disk, bumping DB SEQ NUM by 1 and rotating the previous Main snapshot to Secondary.',
        code: '>ld 43\nEDD000\n.dat\nDATABASE ISSUE DATE(d/m/y)/TIME SIZE(bytes) SEQNO\nMain 750Q 27/12/2026 at 01:00:14 345088 5742\n.edd\nDB SEQ NUM = 5743\n...\nDATADUMP COMPLETE\nDatabase backup Complete!',
      },
      {
        heading: 'Testing Unsaved Rollback Safely',
        body: 'Watch the toolbar pill: it turns amber ("Working memory dirty") whenever RAM differs from saved disk. Try enabling unit 4 0 2 2 in LD 32, clicking "Reload system" before EDD (your edit disappears), then repeating it and saving with LD 43 -> EDD.',
      },
    ],
    tryIt: 'Load LD 43, run DAT, modify a station in LD 11, then run LD 43 -> EDD and run DAT again to watch SEQNO increment.',
  },
  {
    id: 'hardware-tn',
    category: 'basics',
    level: 'Lesson 3 · Basics',
    title: 'Hardware Addressing: Loops, Shelves, Cards & TNs',
    summary: 'Read physical l s c u Terminal Numbers, Option 11C c u shorthand, PRI digital loops, and virtual IP superloops.',
    sections: [
      {
        heading: 'Four-Part Physical TNs (l s c u)',
        body: 'Physical TDM equipment uses four numbers: Superloop (multiples of 4 from 0 to 252), Shelf (0 or 1 per Media Gateway), Card slot (1 to 10; slot 0 is never a line-card slot), and Unit (0 to 31). Typing 4 0 1 0 automatically normalizes to 004 0 01 00.',
        code: '004  0  01  00\n │   │   │   └── Unit (00-31)\n │   │   └────── Card slot (01-10, never 00)\n │   └────────── Shelf (0 or 1)\n └────────────── Superloop (multiple of 4: 0, 4, 8 ... 252)',
      },
      {
        heading: 'Standard Circuit Cards in This Lab',
        body: 'NT8D02 (Digital Line Card) provides 32 units: 00–15 for voice phones and 16–31 for data ports. NT8D09 (Analog Message-Waiting Line Card) provides 16 units (00–15). NT8D14 provides 8 analog trunk ports (00–07), and NT8D15 provides 4 E&M trunks (00–03).',
      },
      {
        heading: 'Virtual Superloops (IP) & PRI Loops (DLOOP)',
        body: 'IP sets (1120, 1140, 2004P2) live on virtual superloops such as 096 (built in LD 97) and print VIRTUAL in TNB reports. By contrast, a T1 PRI span is a Digital Loop (not a card with units) addressed as <loop> <ch>, e.g. 012 01 through 012 23 with D-channel 5 on channel 24.',
      },
    ],
    tryIt: 'Open Inspect -> Hardware Tree and compare Superloop 004 (IPMG physical cards), Superloop 096 (VIRTUAL IP ports), and PRI Loop 012.',
  },

  // ── Track 2: Cards & Loops ─────────────────────────────────────────────────
  {
    id: 'card-loading-adding',
    category: 'cards',
    level: 'Lesson 4 · Cards & Loops',
    title: 'Loading, Equipping & Adding Cards, Loops & PRI Spans',
    summary: 'Learn how cards and loops enter service: auditing empty slots (LD 20 LUC), building virtual superloops (LD 97), equipping PRI loops (LD 17 CEQU), and verifying cards (LD 32 IDC).',
    sections: [
      {
        heading: 'Physical Line Cards vs. Virtual & Digital Loops',
        body: 'On enterprise gateways, circuit packs sit in Shelf slots 1–10 (slot 0 hosts controller/clock functions, so assigning a station to Card 0 throws SCH0124). Physical voice/trunk ports exist once a card (NT8D02, NT8D09, NT8D14) is seated in a superloop shelf, whereas Virtual Superloops for IP sets and Digital Loops for PRI trunks must be defined explicitly in software before any TNs can be built on them.',
      },
      {
        heading: 'Step 1: Find Unequipped Slots with LD 20 (LUC)',
        body: 'Before installing or provisioning a new card, run LD 20 -> REQ: LUC (List Unused Cards) on a shelf such as 4 0. In the lab database, Cards 01–04 are equipped (two NT8D02 DLCs, one NT8D09 ALC, one NT8D14 trunk card), while slots 05–10 print UNEQ.',
        code: '>ld 20\nPT0000\nREQ: luc\nTN   4 0\nCARD 004 0 05  UNEQ\nCARD 004 0 06  UNEQ\n...\nCARD 004 0 10  UNEQ',
      },
      {
        heading: 'Step 2: Add a Virtual Superloop in LD 97 (SUPL Vxxx)',
        body: 'To host more IP phones when Loop 096 fills up (or to separate sites/VLANs), build a new virtual superloop in LD 97—not LD 17. Pick any unused multiple of 4 (such as V100) that does not collide with an existing superloop or PRI loop. First run PRT to see existing loops, then CHG to add one.',
        code: '>ld 97\nSUP000\nREQ prt\nTYPE supl\nSUPL 004  IPMG\nSUPL V096  VIRTUAL\nREQ chg\nTYPE supl\nSUPL V100\nREQ ****',
      },
      {
        heading: 'Step 3: Equip a New Line Card (MG_CARD) or PRI Digital Loop (DLOP) in LD 17',
        body: 'Hardware equipment blocks are built in LD 17 (CFN000) under REQ CHG -> TYPE CEQU. Skip DLOP with Enter if you only want to equip a line/trunk card, then enter <loop> <shelf> <card> [NT8D02|NT8D09|NT8D14|NT8D15] at MG_CARD (for example, 4 0 5 NT8D02). To add a PRI span, enter DLOP <loop> PRI <frame> (e.g. 16 PRI ESF, never colliding with superloop numbers) and define its D-channel under TYPE ADAN -> ADAN NEW DCH <num>.',
        code: '>ld 17\nCFN000\nREQ chg\nTYPE cequ\nDLOP        <-- Enter to skip if adding a line card\nMG_CARD 4 0 5 NT8D02\nTYPE ****',
      },
      {
        heading: 'Step 4: Load-Check an Installed Card in LD 32 (STAT & IDC)',
        body: 'Once a physical card is seated or provisioned, load LD 32 (NPR000) to confirm the switch sees it: STAT <l> <s> lists every equipped card slot and its code (NT8D02/NT8D09/NT8D14) plus ENBL/DSBL state, while IDC <l> <s> <c> polls the card hardware for its exact NT part code and serial number.',
        code: '>ld 32\nNPR000\n.stat 4 0\nCARD 01 = NT8D02 ENBL\nCARD 02 = NT8D02 ENBL\nCARD 03 = NT8D09 ENBL\nCARD 04 = NT8D14 ENBL\n.idc 4 0 2\n=> NT8D02GA 06 NNTM60G3AC02 0000',
      },
    ],
    tryIt: 'Run LD 20 -> LUC (4 0), equip card 4 0 5 NT8D02 in LD 17 CEQU, verify with LD 32 IDC 4 0 5, then add Virtual Superloop V100 in LD 97.',
  },
  {
    id: 'card-disable-enable',
    category: 'cards',
    level: 'Lesson 5 · Cards & Loops',
    title: 'Disabling & Restoring Cards, Units, Shelves & Loops',
    summary: 'Safely take cards, ports, shelves, superloops, and PRI spans out of service (DISC, DISI, DISU, DISS, DISL) and bring them cleanly back (ENLC, ENLU, ENLS, ENLL).',
    sections: [
      {
        heading: 'Two Ways to Disable a Card: DISC vs. DISI',
        body: 'In LD 32, DISC <l> <s> <c> disables the card immediately, dropping active traffic on all 8/16/32 units. DISI <l> <s> <c> ("Disable when Idle") is safer for maintenance: it checks every unit on the card first and aborts with UNIT BUSY if any phone or trunk on that card is currently on a call.',
        code: '>ld 32\nNPR000\n.disi 4 0 2\n.stat 4 0\nCARD 01 = NT8D02 ENBL\nCARD 02 = NT8D02 DSBL',
      },
      {
        heading: 'Bringing a Card or Unit Back: ENLC & ENLU',
        body: 'Restore an entire card with ENLC <l> <s> <c>, or enable a single unit with ENLU <l> <s> <c> <u >. Always remember the strict hardware hierarchy: if a card is DSBL, ENLU on a single port refuses with CARD DSBL; if the whole superloop is DSBL, both ENLC and ENLU print LOOP DSBL.',
        code: '.enlu 4 0 2 0\nCARD DSBL      <-- Card 2 must be enabled first!\n.enlc 4 0 2\n.stat 4 0 2',
      },
      {
        heading: 'Shelf & Superloop Controls (DISS/ENLS & DISL/ENLL)',
        body: 'Need to power down a full gateway shelf? DISS <l> <s> disables every card on that shelf cleanly, and ENLS <l> <s> brings them back once the parent loop is enabled. DISL <l> and ENLL <l> take an entire superloop offline or online in one command.',
      },
      {
        heading: 'PRI Loops Follow a Different Rule (LD 96 Before LD 60)',
        body: 'Running LD 32 on a PRI loop fails with NPR301. PRI loops belong to LD 60 and LD 96. Never run LD 60 DISL <loop> while its D-channel is OPER—the switch blocks you with PRI010. Disable the D-channel in LD 96 first (DIS DCH <id>), then DISL <loop> in LD 60; reverse the order when bringing it back (ENLL -> ENL DCH -> EST DCH).',
      },
    ],
    tryIt: 'In LD 32, run DISI 4 0 2, verify CARD 02 shows DSBL with STAT 4 0, then bring it back with ENLC 4 0 2.',
  },
  {
    id: 'card-troubleshooting',
    category: 'cards',
    level: 'Lesson 6 · Cards & Loops',
    title: 'Troubleshooting a Faulty Card, Port, or Loop',
    summary: 'Diagnose dead cards, XMI001 polling failures, disabled units, and unplugged sets using LD 32, LD 30, and error codes.',
    sections: [
      {
        heading: 'Top-Down Triage: System STAT -> Shelf STAT -> Card STAT',
        body: 'Start broad in LD 32: run STAT with no arguments to see DSBL and BUSY totals per superloop. Drill into a shelf with STAT <l> <s> (lists every card’s code and ENBL/DSBL status), then inspect every unit on a suspect card with STAT <l> <s> <c> or filter only broken ports with LDIS <l> <s>.',
        code: '>ld 32\nNPR000\n.stat\n004 = SUPER LOOP\n002 DSBL     000 BUSY\n.ldis 4 0\nCARD 02 UNIT 02\nCARD 03 UNIT 02',
      },
      {
        heading: 'Handling XMI001 Card Polling Alarms',
        body: 'When a line card loses communication or is pulled from a slot, an MTC/BUG TTY logs an unsolicited XMI001 <l> <s> <c> alarm. Run IDC <l> <s> <c> to verify card identity/seating, check STAT <l> <s> <c> and ECNT CARD <l> <s> <c>, cycle the card cleanly with DISC -> ENLC, and run LD 30 UNTT/LOOP tests.',
        code: 'XMI001 4 0 2    <-- Unsolicited card polling failure\n>ld 32\n.stat 4 0 2\n.idc 4 0 2\n.disc 4 0 2\n.enlc 4 0 2\n.ecnt card 4 0 2',
      },
      {
        heading: 'Reading Unit & IDU Errors: NPR503, NPR048, NPR047 & UNEQ',
        body: 'IDU <l> <s> <c> <u> queries a physical set or IP phone directly. On a physical digital set, DSBL or unplugged wiring returns NPR503. On a virtual IP set, unregistered phones return NPR048 (and commands other than STAT/DISU/ENLU/IDU on virtual TNs return NPR047). UNEQ means no terminal is programmed on that unit.',
      },
      {
        heading: 'Running Loop & Card Continuity Tests in LD 30 (NWS000)',
        body: 'After restoring a card in LD 32, load LD 30 to run network signaling diagnostics: STAT checks all superloops (x ENBL, y DSBL), STAT <l> shows BUSY/DSBL counts or DSBL: RESPONDING, and LOOP <l>, SHLF <l> <s>, or UNTT <l> <s> <c> (<u>) runs continuity checks ending with OK.',
        code: '>ld 30\nNWS000\n.stat 4\n.loop 4\nOK\n.untt 4 0 1 0\nOK',
      },
    ],
    tryIt: 'Open Inspect -> Fault Injection and inject XMI001 Card Polling Failure, then diagnose and restore the card in LD 32 and LD 30.',
  },

  // ── Track 3: Phone Lines, Sets & Names ─────────────────────────────────────
  {
    id: 'pre-provision-audit',
    category: 'lines',
    level: 'Lesson 7 · Phone Lines & Names',
    title: 'Before Adding a Line: Licences, Free Ports & Unused DNs',
    summary: 'Never guess which port or extension is free—audit licence counts (LD 22 SLT), unused ports (LD 20 LUVU/LUU), and open DNs (LD 20 LUDN) first.',
    sections: [
      {
        heading: 'Check Licence Headroom First (LD 22 SLT)',
        body: 'Always verify you have unused telephone and TN licences before planning bulk station adds. In LD 22, REQ SLT breaks down TOTAL, LEFT, and USED counts across analog, digital, IP, ACD agents, trunks, TNs, and D-channels.',
        code: '>ld 22\nPT2000\nREQ slt\nANALOGUE TELEPHONES 32 LEFT 29 USED 3\nDIGITAL TELEPHONES 128 LEFT 119 USED 9\nINTERNET TELEPHONES 64 LEFT 60 USED 4',
      },
      {
        heading: 'Find Free Ports by Phone Type (LD 20 LUVU / LUU / LUDU)',
        body: 'LD 20 lists unequipped ports filtered by the exact card family needed. LUVU lists free voice units (e.g. LUVU -> 3904 lists units 00–15 on NT8D02 cards; LUVU -> 500 lists 00–15 on NT8D09 cards; LUVU -> 1140 scans virtual superloop 096). LUU includes data ports (16–31), and LUDU lists data-only units.',
        code: '>ld 20\nPT0000\nREQ: luvu\nTYPE: 500\nTN   4 0 3\nTYPE 500 TN   004 0 03 03  4D VCE\nTYPE 500 TN   004 0 03 04  4D VCE',
      },
      {
        heading: 'Find Unused Extensions Without Prefix Collisions (LUDN)',
        body: 'Run LD 20 -> PRT -> LUDN and enter a numeric range (such as 4200 4225) to list every free Directory Number. Remember: a new DN cannot be a prefix of an existing DN (SCH0185) or start with an existing DN (SCH0183)—so if 4210 exists, neither 421 nor 42105 can be used.',
      },
    ],
    tryIt: 'Run LD 22 SLT, then run LD 20 LUVU (for 3904 on 4 0 2) and PRT -> LUDN (4200 4225).',
  },
  {
    id: 'adding-digital-ip-lines',
    category: 'lines',
    level: 'Lesson 8 · Phone Lines & Names',
    title: 'Adding New Digital & IP Phone Lines (LD 11)',
    summary: 'Walk step-by-step through creating digital sets (2616/3904) and virtual IP phones (1120/1140/2004P2) with inline CPND names.',
    sections: [
      {
        heading: 'Digital Set Creation on NT8D02 Cards',
        body: 'In LD 11 (SL1000), enter REQ: NEW, a valid physical TYPE (2008, 2616, 3904), and a free TN on an NT8D02 DLC card (card type mismatch throws SCH0126; IP TN on physical card throws SCH1967). DES is mandatory (1–6 characters; blank throws SCH0617). Enter CLS flags such as UNR HFA MWA, then assign KEY 00 (e.g. 0 SCR 4213).',
        code: '>ld 11\nREQ: new\nTYPE: 3904\nTN   4 0 2 3\nDES  NEWUSR\nCUST 0\n...\nCLS  UNR HFA MWA\n...\nKEY  0 scr 4213',
      },
      {
        heading: 'IP Phone Creation on Virtual Superloops (096)',
        body: 'IP sets (1120, 1140, 2004P2—never type 1140E or I2004) must sit on a virtual superloop (putting an IP phone on Loop 4 throws SCH1966). IP sets prompt for ZONE (e.g. 1, configured in LD 117—missing zones throw SCH1550) and enforce that KEY 00 must be a DN key (otherwise SCH1968).',
      },
      {
        heading: 'Inline CPND Prompt & Bulk NEW n',
        body: 'Right after entering a DN on a KEY, LD 11 prompts CPND—type NEW right away to give the caller a full Caller ID name without leaving LD 11, then press Enter at VMB and blank Enter at the next KEY: to commit. Need 5 identical phones in a row? Use REQ: NEW 5 to auto-populate 5 sequential units with incrementing DNs!',
      },
    ],
    tryIt: 'Add a 3904 digital phone on 4 0 2 3 with DN 4213 in LD 11 (or try REQ: NEW 2), verify in LD 20 PRT TNB, then save with LD 43 EDD.',
  },
  {
    id: 'adding-analog-lines',
    category: 'lines',
    level: 'Lesson 9 · Phone Lines & Names',
    title: 'Adding & Managing Analog Phone Lines (LD 10)',
    summary: 'Provision single-line analog sets, fax machines, and lobby phones (TYPE 500) on NT8D09 cards with DTN/DIP and FTR features.',
    sections: [
      {
        heading: 'How LD 10 (PBX000) Differs from LD 11',
        body: 'Analog devices (desk phones, modems, overhead paging adapters, fax lines) always use LD 10 and TYPE: 500 on an NT8D09 ALC card (units 00–15 only; unit 16+ throws SCH0125). Unlike LD 11, LD 10 prompts for Card Density (CDEN: SD, DD, 4D, or 8D, default 4D) and asks directly for a single DN instead of repeating KEY prompts.',
        code: '>ld 10\nREQ: new\nTYPE: 500\nTN   4 0 3 3\nCDEN 4D\nDES  BREAK\nCUST 0\nDIG\nDN   4105\n  CPND new\n    NAME Break,Room',
      },
      {
        heading: 'Touch-Tone (DTN) vs. Rotary (DIP) Class of Service',
        body: 'Analog CLS determines dialing signaling and capabilities. Use DTN for modern DTMF touch-tone sets or DIP for pulse/rotary lines. Remember that analog sets reject digital/IP-only CLS tokens (like HFA or MTD) with SCH0345, and reject FWD with SCH1510.',
      },
      {
        heading: 'Adding & Removing Analog Features via FTR',
        body: 'At the repeating FTR prompt, add analog features such as CFW, FDN <dn>, MWK, CWT, or HOT <dn>. Note: FDN requires CLS MWA or FNA or throws SCH0345. To delete a feature later under REQ: CHG, prefix it with X (e.g. FTR XCFW).',
      },
    ],
    tryIt: 'Follow Walkthrough 7 or add an analog 500 phone on 4 0 3 3 with DN 4105 and CLS UNR DTN in LD 10.',
  },
  {
    id: 'editing-moving-copying',
    category: 'lines',
    level: 'Lesson 10 · Phone Lines & Names',
    title: 'Editing, Moving, Copying, Upgrading & Removing Lines',
    summary: 'Master Easy Change (ECHG YES), physical port moves (MOV / MOV PAIR), bulk cloning (CPY n), IP upgrades (CHGTYP), and deletions (OUT).',
    sections: [
      {
        heading: 'Fast Targeted Edits with ECHG YES + ITEM',
        body: 'Never walk 30 prompts just to change one field. Load LD 11 or LD 10 with REQ: CHG, enter TYPE and TN, then answer YES at ECHG. At ITEM, change any single attribute (DES, NCOS, TGAR, FDN, CLS, KEY) and press Enter on a blank ITEM line to commit.',
        code: '>ld 11\nREQ: chg\nTYPE: 3904\nTN   4 0 1 1\nECHG yes\nITEM cls hfa\nITEM key 2 prk\nITEM\nREQ: ****',
      },
      {
        heading: 'Moving Physical Sets (MOV & MOV PAIR)',
        body: 'REQ: MOV relocates an existing digital or analog station from TN to a free TOTN on the same or another compatible card while keeping DNs, keys, and CLS intact (and printing SCH5524 if MARP moved). MOV PAIR moves two consecutive units (e.g. voice + companion unit) together. Virtual IP TNs cannot use MOV (SCH1967).',
      },
      {
        heading: 'Bulk Cloning (CPY n) & IP Type Conversion (CHGTYP)',
        body: 'REQ: CPY 5 clones an existing template phone (CFTN) across 5 destination TNs, prompting only for each target TN and new primary DN before printing SCH5525. To swap an IP phone model (e.g. 1120 -> 1140) without rebuilding keys, use REQ: CHGTYP (physical digital sets cannot CHGTYP—use OUT then NEW).',
      },
      {
        heading: 'Clearing Keys (NUL) & Removing Stations (OUT)',
        body: 'Inside KEY programming or ITEM KEY, clear a button with <key> NUL (typing NULL throws SCH0362). To delete an entire set, run REQ: OUT (or OUT n for consecutive units); if the deleted phone held MARP on a shared DN, MARP automatically fails over to another appearance with SCH5524.',
      },
    ],
    tryIt: 'Run LD 11 -> REQ: CHGTYP to upgrade Grace (096 0 00 01) from 1120 to 1140, or use ECHG YES to add KEY 2 PRK on Alice.',
  },
  {
    id: 'renaming-lines-cpnd',
    category: 'lines',
    level: 'Lesson 11 · Phone Lines & Names',
    title: 'Renaming Phone Lines & Caller ID (CPND) Administration',
    summary: 'Know the difference between the 6-character DES label and the full Calling Party Name Display (CPND) record in LD 95.',
    sections: [
      {
        heading: 'Two Names on Every Line: DES vs. CPND NAME',
        body: 'Every station carries two distinct identifiers: (1) DES—a short 1–6 character admin tag stored on the TN itself (e.g. ALICE, RECEPT) visible in TNB/DNB printouts—and (2) CPND NAME—the full caller ID name (up to MXLN characters, default 23) stored per DN in Customer CPND memory (LD 95). Changing DES does not rename Caller ID, and renaming in LD 95 does not alter DES.',
        code: 'DES  = ALICE          (TN admin label in LD 10/11, max 6 chars)\nCPND = Alice,Smith    (DN Caller ID in LD 95, up to MXLN chars)',
      },
      {
        heading: 'Renaming & Formatting Caller ID in LD 95 (TYPE NAME)',
        body: 'To rename an existing extension, load LD 95, choose REQ: CHG and TYPE: NAME, enter CUST 0, skip DIG, type the DN (e.g. 4201; missing DNs print SCH2115, duplicate NEW throws SCH2116), enter the new NAME (First,Last), XPLN (display length, Enter = auto), and DISPLAY_FMT (FIRST,LAST or LAST,FIRST). Press blank Enter at DN to commit.',
        code: '>ld 95\nCPND000\nREQ chg\nTYPE name\nCUST 0\nDIG\nDN 4201\nNAME Alice,Johnson\nXPLN\n  DISPLAY_FMT LAST,FIRST\nDN\nREQ ****',
      },
      {
        heading: 'Printing, Deleting & Customer Block Settings (TYPE CPND)',
        body: 'Audit Caller ID names with LD 95 -> REQ: PRT -> TYPE: NAME (choose SHRT YES for compact rows or NO for XPLN/DISPLAY_FMT details; DN ranges like 4200 4210 also work). Use REQ: OUT -> TYPE: NAME to remove a name, or TYPE: CPND to edit customer defaults such as MXLN (max name length) and DFLN.',
      },
      {
        heading: 'Updating the 6-Char DES Label via ECHG',
        body: 'To update the short TN tag alongside the CPND rename, run LD 11 (or LD 10) -> REQ: CHG -> ECHG YES -> ITEM DES <NEW_6CHAR>, then verify both DES and CPND together using LD 20 -> PRT -> DNB or TNB.',
      },
    ],
    tryIt: 'Rename DN 4201 to Alice,Johnson in LD 95, update DES to ALICJ in LD 11 ECHG, and inspect the result in LD 20 PRT DNB.',
  },
  {
    id: 'keys-cls-marp',
    category: 'lines',
    level: 'Lesson 12 · Phone Lines & Names',
    title: 'Station Keys, Shared Appearances (SCR/MCR) & MARP Rules',
    summary: 'Master single-call vs. multi-call keys, shared DN arrangements (SCH0187), MARP ownership (SCH5524), and CLS gotchas.',
    sections: [
      {
        heading: 'Single-Call (SCR/SCN) vs. Multi-Call (MCR/MCN) & Ringing',
        body: 'Key features ending in R ring audibly (SCR = Single-Call Ringing, MCR = Multi-Call Ringing), while N variants flash silently (SCN/MCN). You can never mix Single-Call and Multi-Call arrangements on the same DN across keys or phones—doing so throws SCH0187.',
      },
      {
        heading: 'One MARP Owner Per Directory Number',
        body: 'When a DN appears on multiple sets (such as 4200 on Reception Key 00 and Alice Key 01), exactly one key holds MARP (Multiple Appearance Redirection Prime). Calls forward and hunt according to the MARP owner’s FDN/HUNT timers. Assigning MARP to another set prints SCH5524 and transfers ownership cleanly.',
      },
      {
        heading: 'Set Key Ranges & Fixed Soft Keys (3904 / 1120 / 1140)',
        body: 'Different phone models restrict programmable keys differently: 2616 allows keys 00–15; 3904 allows 00–11 plus fixed soft keys 16=MWK, 17=TRN, 19=CFW, 21=PRK (keys 12–15 fail with SCH0361). Put MWK on Key 00 and you get SCH0655; add two MWK keys and you get SCH0659.',
      },
      {
        heading: 'Four Classic CLS Mistakes to Avoid',
        body: 'CLS stores ~90 positional feature pairs rather than an arbitrary tag list: (1) HFA enables Handsfree (HFD denies it). (2) MTD is Maintenance Telephone Denied (it does not mean Multi-Tenant). (3) DNDA allows Dialed Name Display (not Do-Not-Disturb). (4) FWD is not a valid CLS flag (SCH1510)—use KEY CFW or LD 10 FTR CFW.',
      },
    ],
    tryIt: 'Run LD 20 -> PRT -> DNB for DN 4200 to inspect how Reception (MARP) and Alice share the same DN.',
  },
  {
    id: 'forwarding-voicemail-hunt',
    category: 'lines',
    level: 'Lesson 13 · Phone Lines & Names',
    title: 'Call Forwarding, Hunting & Voicemail Setup (FDN/HUNT/MWK)',
    summary: 'Route unanswered or busy calls to voicemail (5555), wire Call Forward No Answer/Busy, and clear targets with X.',
    sections: [
      {
        heading: 'Busy Hunting vs. No-Answer Forwarding',
        body: 'HUNT (and EHT for external callers) tells the switch where to send a call when all line appearances are busy. FDN (Forward DN, plus EFD for external callers) sets the target on Ring-No-Answer. Both require the right CLS gates: HTA allows HUNT on busy and FNA allows FDN forwarding.',
        code: 'ITEM hunt 5555     <-- Send busy calls to Voicemail 5555\nITEM fdn 5555      <-- Send unanswered calls to Voicemail 5555\nITEM cls hta fna   <-- Ensure both forwarding gates are Allowed',
      },
      {
        heading: 'Adding Voicemail Lamp & Message-Waiting Key (MWA + MWK)',
        body: 'For the message-waiting lamp to light, the station must have CLS MWA (not MWD). On multi-key sets, also program a Message Waiting Key pointing to the voicemail pilot (e.g. KEY 16 MWK 5555 on 3904/1140, or KEY 5 MWK 5555 on 2616).',
      },
      {
        heading: 'User-Controlled Call Forward All (CFW)',
        body: 'Give digital/IP users a Call Forward key (e.g. ITEM KEY 19 CFW 16 on 3904/1140 or KEY 4 CFW 16 on 2616) and CLS CFXA/CFTA if needed, or add FTR CFW on analog 500 phones (or dial FFC *72 configured in LD 57). Clear FDN or HUNT anytime with ITEM XFDN / ITEM XHUNT.',
      },
    ],
    tryIt: 'Inspect Carol (4 0 1 3) in LD 20: notice she has no MWK key and HFD. Use LD 11 CHG ECHG to add FDN 5555, HUNT 5555, CLS MWA HFA, and KEY 16 MWK 5555.',
  },
  {
    id: 'auditing-stations-reports',
    category: 'lines',
    level: 'Lesson 14 · Phone Lines & Names',
    title: 'Auditing Stations, Feature Counts & Directory Listings',
    summary: 'Master targeted printouts in LD 20 (TNB, DNB, LTN, HNT, HTL), LD 81 feature searches, and LD 83 DN directories.',
    sections: [
      {
        heading: 'Scoping LD 20 TNB Printouts Without Flooding the Screen',
        body: 'At LD 20 -> PRT -> TNB, enter a full TN (4 0 1 0) for one phone, a card (4 0 1) for a whole line card, a shelf (4 0), or a loop (4) before skipping DATE/PAGE/DES—or filter by DES (such as RECEPT) or TYPE (3904, 1140, 2000, BCS, 500).',
        code: '>ld 20\nPT0000\nREQ: prt\nTYPE: tnb\nTN   4 0 1\nDATE\nPAGE\nDES',
      },
      {
        heading: 'Finding Every Phone With a Given Feature (LD 81)',
        body: 'Need a list or count of every phone using Handsfree (HFA), Park (PRK), Message Waiting (MWA), or model 3904? Load LD 81 (LST000) and run REQ LST (prints every matching TN + TYPE + DES + TOTAL) or REQ CNT (prints just the total count).',
        code: '>ld 81\nLST000\nREQ lst\nCUST 0\nFEAT HFA\nREQ cnt\nCUST 0\nFEAT 3904',
      },
      {
        heading: 'Clean DN-to-Name Directory Listings (LD 83)',
        body: 'LD 83 (DNL000) outputs a compact directory mapping every DN to its TN, KEY number, MARP flag, and CPND name—filterable by TYPE: ALL, SL1 (physical digital), 500 (analog), or IP.',
      },
    ],
    tryIt: 'Run LD 81 CNT on HFA, then run LD 83 LST filtered to IP to view all virtual IP phones and their names.',
  },

  // ── Track 4: Maintenance & Diagnostics ─────────────────────────────────────
  {
    id: 'pri-dch-troubleshooting',
    category: 'maintenance',
    level: 'Lesson 15 · Troubleshoot',
    title: 'Troubleshooting PRI Spans, T1 Alarms & D-Channels',
    summary: 'Correlate DTA021/DTA023 alarms, inspect B-channels and error counters (LD 60), and restore D-channels (LD 96).',
    sections: [
      {
        heading: 'How PRI B-Channels and D-Channels Depend on Each Other',
        body: 'A T1 PRI span carries 23 voice bearer channels (01–23) and 1 signaling D-channel (channel 24, mapped to DCH 5). Even if Loop 12 shows ENBL, outbound calls fail with RED ALARM if DCH 5 drops to DSBL RLS or FAIL.',
      },
      {
        heading: 'Inspecting B-Channels & Error Counters (LD 60 DTI000)',
        body: 'In LD 60, STAT lists all digital loops; STAT 12 prints loop enable state, ALARM STATUS (NO ALARM vs RED ALARM), and every B-channel 01–23 (IDLE, BUSY, DSBL) plus CH 24 - DCH 5. LCNT 12 and RCNT 12 read bipolar violation (BPV), CRC, and slip counters; SLFT/RLBK/DLBK run loopbacks; DSCH/ENCH disable or enable individual B-channels.',
        code: '>ld 60\nDTI000\n.stat 12\nPRI* TRK LOOP 12 - ENBL\nSERVICE RESTORE: YES\nYEL ALM PROCESS: YES\nALARM STATUS: NO ALARM\nCH 01 - IDLE DID   VOD  *  ...\nCH 24 - DCH 5',
      },
      {
        heading: 'Recovering D-Channels in LD 96 (DCH000) & Avoiding PRI010',
        body: 'LD 96 STAT DCH shows application state (OPER/DSBL) and Layer-2 link state (EST ACTV / RLS / FAIL). When a PRI loop is re-enabled after an outage (DTA021 -> ENLL 12), run ENL DCH 5 then EST DCH 5 in LD 96 until STAT DCH reads OPER EST ACTV. Conversely, to take a PRI down cleanly, always DIS DCH 5 in LD 96 BEFORE DISL 12 in LD 60 (otherwise PRI010 blocks you).',
        code: '>ld 96\nDCH000\n.stat dch\nDCH 005 : DSBL RLS AUTO DES :PSTN_PRI\n.enl dch 5\n.est dch 5\n.stat dch\nDCH 005 : OPER EST ACTV AUTO DES :PSTN_PRI',
      },
    ],
    tryIt: 'Inject "PRI Loop 12 Down (DTA021)" in Inspect -> Fault Injection, then repair Loop 12 and DCH 5 in LD 60 and LD 96.',
  },
  {
    id: 'call-trace-health',
    category: 'maintenance',
    level: 'Lesson 16 · Troubleshoot',
    title: 'Live Call Tracing, Talkslots & Core Health Diagnostics',
    summary: 'Trace active calls by TN, DN, PRI channel, or IP (LD 80), inspect core CPU/IO/ELAN health (LD 135/137/48), and read system time (LD 2).',
    sections: [
      {
        heading: 'Tracing Active Calls & Talkslots in LD 80 (TRA000)',
        body: 'Use LD 80 while a call is in progress: TRAC <cust> <dn> (e.g. TRAC 0 4201), TRAC <l> <s> <c> <u>, TRAD <loop> <ch> for a PRI trunk channel, or TRIP <ip> for an IP set. When busy, LD 80 prints ORIG, TERM, DIAL DN, MAIN PM ESTD, and TALKSLOT numbers; otherwise it prints IDLE TN or DSBL TN (and VTN for virtual IP sets).',
        code: '>ld 80\nTRA000\n.trac 0 4201\nACTIVE TN 004 0 01 01\nORIG 004 0 01 01 0 SCR 0 4201 3904\nTERM 004 0 01 00       0 4200 2616\nDIAL DN 4200\nMAIN PM ESTD\nTALKSLOT ORIG 22 TERM 22',
      },
      {
        heading: 'Core CPU, I/O & ELAN Link Health (LD 135, LD 137, LD 48)',
        body: 'Run quick system health checks with LD 135 (CCED000: STAT CPU, STAT HEALTH, STAT MEM), LD 137 (CIOD000: STAT, STAT ELNK, STAT HOST), and LD 48 (LNK000: STAT ELAN to confirm SERVER TASK: ENABLED and LYR7: ACTIVE).',
      },
      {
        heading: 'Checking & Setting Switch Time & Date (LD 2 TFC000)',
        body: 'LD 2 checks and sets the system clock used by CDR, alarms, and LD 43 DAT timestamps. Run TTAD to print the current time and STAD <dd> <mm> <yyyy> <hh> <mm> <ss> to adjust it.',
      },
    ],
    tryIt: 'Start a simulated call in Inspect -> Call Simulator, then trace it in LD 80 with TRAC, TRAD, or TRIP.',
  },
  {
    id: 'db-recovery-import',
    category: 'maintenance',
    level: 'Lesson 17 · Troubleshoot',
    title: 'Database Diffs, Rollback, JSON Backups & PRT TNB Import',
    summary: 'Safely test changes using Reload vs. Reset, export/import lab snapshots, and load real PRT TNB dumps into the workbench.',
    sections: [
      {
        heading: 'Comparing RAM vs. Saved Disk Before Running EDD',
        body: 'Whenever the toolbar badge shows "Working memory dirty", open Inspect -> DB Diff Summary to review which TNs, CPND names, cards, or ESN tables changed since your last LD 43 -> EDD. If you made a bad change, click "Reload system" to roll RAM back to the last EDD snapshot without losing earlier saved work.',
      },
      {
        heading: 'Exporting & Importing Full Lab Snapshots (JSON)',
        body: 'Use Export JSON in the toolbar to back up both your working RAM copy and saved EDD copy before major experiments, and Import JSON to restore that exact state later. Reset lab restores the clean factory seed database.',
      },
      {
        heading: 'Importing Station Data From Real LD 20 PRT TNB Text',
        body: 'Want to practice on your own dial plan or station layout? Click Import TNB and select a saved LD 20 -> PRT TNB printout (first scrub sensitive customer names or real numbers). The parser populates matching cards and sets directly into your practice lab.',
      },
    ],
    tryIt: 'Edit any phone in LD 11, check the Working-vs-EDD Diff inside Inspect, then click Reload system to watch the diff vanish cleanly.',
  },

  // ── Track 5: Trunks & ESN Dial Plan ────────────────────────────────────────
  {
    id: 'trunks-and-routes',
    category: 'trunks-esn',
    level: 'Lesson 18 · Trunks & ESN',
    title: 'Routes (LD 16), Trunk Members (LD 14) & Printing (LD 21)',
    summary: 'Understand how Route Data Blocks, PRI B-channels, and analog COT trunks connect and how to inspect them in LD 21.',
    sections: [
      {
        heading: 'Building Route Behavior First (LD 16 RDB000)',
        body: 'Every outbound or inbound trunk belongs to a Route Data Block in LD 16: trunk type (TKTP: DID, COT, TIE, WAT), ISDN/PRI signaling (ISDN YES, MODE PRA, DCH 5), search order (SRCH LIN or RRB), direct test code (ACOD, such as 7000), and restricted trunk group access list (TARG).',
      },
      {
        heading: 'Attaching Trunk Circuits to a Route (LD 14 TRK000)',
        body: 'In LD 14, individual trunks attach to a route via RTMB <route> <member>. Notice TN formatting: PRI bearer channels use <loop> <ch> (e.g. 012 01 through 012 23; channel 24 is reserved for DCH and throws SCH0125), while analog trunks use <l s c u> on an NT8D14 XTRK card (e.g. 004 0 04 00; wrong card type throws SCH0126).',
        code: '>ld 14\nREQ: new\nTYPE: cot\nTN   4 0 4 1\nDES  BAK_TRK\nCUST 0\nRTMB 1 2',
      },
      {
        heading: 'Auditing Routes & Trunk Members in LD 21 (PT1000)',
        body: 'Load LD 21 to inspect customer/route configuration: REQ: PRT -> TYPE: RDB prints a Route Data Block; REQ: LTM (List Trunk Members) prints every trunk TN and member index assigned to a route; REQ: PRT -> TYPE: CDB inspects Customer Data Block gates.',
        code: '>ld 21\nPT1000\nREQ: prt\nTYPE: rdb\nCUST 0\nROUT 0\nREQ: ltm\nCUST 0\nROUT 0',
      },
    ],
    tryIt: 'Load LD 21 and run PRT -> RDB (ROUT 0) followed by LTM (ROUT 0) to see all 23 PRI B-channels on Route 0.',
  },
  {
    id: 'dial-plan-esn',
    category: 'trunks-esn',
    level: 'Lesson 19 · Trunks & ESN',
    title: 'How "Dial 9 for an Outside Line" & ESN Routing Work',
    summary: 'Trace AC1 digit stripping, SPN/NPA/NXX lookup (LD 90), Route Lists & DMI (LD 86), and NCOS->FRL steering (LD 87).',
    sections: [
      {
        heading: 'Why 9 Is AC1, Not a Route ACOD',
        body: 'Beginners often confuse ACOD with dialing 9. ACOD (such as 7000 on Route 0 or 7001 on Route 1) is a direct trunk-access test code typically blocked by TGAR/TARG. Everyday outside calling uses AC1 = 9 in LD 86 -> FEAT ESN.',
      },
      {
        heading: 'The 6-Step Outbound Call Translation Pipeline',
        body: 'When a user dials 9-212-555-1234: (1) Check caller CLS is not TLD (Toll Denied). (2) Strip AC1 (9). (3) Match remaining digits in LD 90 (SPN for special numbers like 911/011, NPA for area codes like 800/212, or NXX for local exchange 555) to obtain a Route List Index (RLI). (4) Look up caller NCOS -> FRL in LD 87 NCTL. (5) Walk LD 86 RLI entries in order until caller FRL >= entry FRL and an IDLE trunk exists. (6) Apply LD 86 DGT (DMI DEL/INST) before outpulsing.',
        code: '9 212 5551234\n └─ Strip AC1 (9) -> LD 90 NPA 212 -> RLI 2 (requires FRL >= 3)\n    ├─ Lobby (NCOS 1 -> FRL 1): DENIED (FRL too low)\n    └─ Alice (NCOS 7 -> FRL 7): PERMITTED -> Route 0 (PRI)',
      },
      {
        heading: 'Modifying Dial Plan Tables Across LD 90, LD 86 & LD 87',
        body: 'Use LD 90 to add emergency/service codes (REQ NEW -> TYPE SPN, FLEN, RLI), LD 87 -> FEAT NCTL to adjust which NCOS levels receive higher FRL permissions, and LD 86 -> FEAT RLB / DGT to build failover routes and digit insertion/deletion rules.',
      },
    ],
    tryIt: 'Open Inspect -> Dial-Plan Route Tracer and compare dialing 98005551234 vs 92125551234 vs 7000 from Lobby (NCOS 1) and Reception (NCOS 7).',
  },

  // ── Track 6: Features, IP & Profiles ───────────────────────────────────────
  {
    id: 'ip-oam-zones',
    category: 'features-ip',
    level: 'Lesson 20 · IP & Features',
    title: 'IP Telephony OAM, Bandwidth Zones & Registration (LD 117)',
    summary: 'Operate the => OAM shell: trace DN-to-IP/MAC bindings (STIP, PRT DNIP/IPDN), manage zones, and audit Signaling Server / IPMG status.',
    sections: [
      {
        heading: 'Prefix-Friendly Command Syntax (=> Prompt)',
        body: 'Unlike colon overlays, LD 117 (OAM000) takes single-line => commands with ? help and unique prefix matching (unknown commands print SCH0099 or SCH0105; exit with ****).',
        code: '>ld 117\nOAM000\n=> stip tn 96 0 0 0\n=> prt dnip 4300 0\n=> prt ipdn 10.10.20.11\n=> ****',
      },
      {
        heading: 'Checking Server, IPMG & IP Set Registration',
        body: 'Run STAT SS (Signaling Server status), STAT SERV (TPS & registered count), STAT HOST, STAT IPMG (gateway loop registration), and STAT ISET ALL (lists every IP set showing REG vs UNREG, MAC address, and IP). Notice Spare IP (096 0 00 03) starts UNREG (0.0.0.0)—toggle registration in Inspect to watch LD 117 and LD 32 update live.',
      },
      {
        heading: 'Creating & Auditing Bandwidth Zones + ELAN (LD 48)',
        body: 'Every IP phone requires a valid ZONE ID. In LD 117, inspect zones with PRT ZONE ALL, or create one with NEW ZONE <id> <intraBW> <BQ|BB> <interBW> <BQ|BB> <MO|BMG|VTRK> (e.g. NEW ZONE 3 4096 BQ 1024 BQ BMG). Pair this with LD 48 -> STAT ELAN to verify the ELAN signaling link to the server.',
      },
    ],
    tryIt: 'In LD 117, run STAT ISET ALL, PRT ZONE ALL, and INV PRT SETS, then add Zone 3 with NEW ZONE 3 4096 BQ 1024 BQ BMG.',
  },
  {
    id: 'system-config-gates',
    category: 'features-ip',
    level: 'Lesson 21 · IP & Features',
    title: 'Customer Gates (LD 15), Security (LD 17) & Feature Overlays',
    summary: 'Configure customer feature gates (LD 15), TTY/lockout thresholds (LD 17), System Speed Call (LD 18), ACD queues (LD 23), and Feature Codes (LD 57).',
    sections: [
      {
        heading: 'Customer Data Block Gates (LD 15 CDB000)',
        body: 'LD 15 controls system-wide per-customer toggles organized into TYPE blocks: NET_DATA (ISDN, FNP, PNI), FTR_DATA (music/display options), TIM_DATA (flash/ring timers), RDR_DATA (redirect gates like CFNA), and LDN_DATA (Listed Directory Number, e.g. 4200). Three-letter prefixes like NET, FTR, and LDN work directly at TYPE:.',
      },
      {
        heading: 'System Config & Lockout Settings (LD 17 CFN000)',
        body: 'Under REQ CHG -> TYPE PWD, tune FLTH (allowed failed logins before OVL428/OVL400 lockout), LOCK (lockout minutes), and LOUT. Under TYPE ADAN, add/modify TTY ports (remember **** saves ADAN!) or DCH definitions, and under TYPE OVLY adjust BKGD/TODR/DROL options.',
      },
      {
        heading: 'Speed Call (LD 18), ACD Queues (LD 23) & Feature Codes (LD 57)',
        body: 'LD 18 (SSC000) builds shared System Speed Call lists (e.g. LSNO 0000 with entries 0001 -> 95551234). LD 23 (ACD000) builds call-center queues (ACDN, MAXP agents, NCFW night-call-forward target). LD 57 (FFC000) assigns dialable star codes such as *72 for CFW or *75 for PRK.',
        code: '>ld 18 -> chg -> ssc -> 0000 -> ENTR 0003 98005550199\n>ld 23 -> new -> acd -> 0 -> 5001 -> MAXP 12\n>ld 57 -> new -> ffc -> 0 -> FEAT PRK -> CODE *75',
      },
    ],
    tryIt: 'Print Speed Call list 0000 in LD 18, ACD queue 5000 in LD 23, and Flexible Feature Codes in LD 57.',
  },
  {
    id: 'option-11c-compact',
    category: 'features-ip',
    level: 'Lesson 22 · IP & Features',
    title: 'Compact Cabinet Profile (Option 11C c u) vs. CS 1000E (l s c u)',
    summary: 'Switch to Option 11C mode and practice two-number Card-Unit (c u) syntax across LD 32, LD 20, LD 11, and LD 80.',
    sections: [
      {
        heading: 'Why Compact Systems Omit Loop & Shelf on Physical Cards',
        body: 'Smaller cabinet systems house line and trunk cards directly in slots 1–10 without superloop/shelf prefixes. Instead of 004 0 02 02, physical digital and analog ports are addressed simply as 02 02 (Card 2, Unit 2). Meanwhile, IP phones still use 4-part TNs on virtual superloop 096 (e.g. 096 0 00 00).',
      },
      {
        heading: 'Two-Number Commands Across Overlays',
        body: 'In Option 11C mode: LD 32 uses STAT 2 (card units), STAT 2 2 (unit), ENLU 2 2, DISC 2 / ENLC 2, and IDC 2. LD 11 and LD 10 accept TN 1 6 instead of 4 0 1 6. LD 20 prints 2-part TNs, and LD 80 TRAC accepts both 2-part TNs and <cust> <dn> lookups.',
        code: 'Switch Profile -> Option 11C (c u)\n>ld 32\n.stat 2\n.enlu 2 2\n.idc 2\n>ld 11\nREQ: new -> TYPE: 3904 -> TN 1 6 -> KEY 0 scr 4260',
      },
      {
        heading: 'Confirming Profile & Platform in LD 22 ISSP',
        body: 'Whenever you inherit an unfamiliar switch, run LD 22 -> ISSP first to verify whether the platform expects c u compact addressing or l s c u Media Gateway addressing before touching any TNs.',
      },
    ],
    tryIt: 'Switch the toolbar System Profile to "Profile: Option 11C (c u)", run LD 22 ISSP, then run LD 32 STAT 2.',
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
    goal: 'Add a 1140 IP phone on 096 0 00 04 with DN 4310, inline CPND name, and exit cleanly.',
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
    goal: 'Trace Route 0 configuration in LD 21, list PRI trunk members, and view ESN SPN entries in LD 90.',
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
  {
    id: 'wt-card-disable-restore',
    title: '6. Troubleshoot, Disable & Restore a Card (LD 32)',
    goal: 'Identify cards on shelf 4 0, check Card 2 serial ID, gracefully disable when idle (DISI), and bring Card 2 back (ENLC).',
    steps: [
      { input: 'ld 32', note: 'Load LD 32 (NPR000)' },
      { input: 'stat 4 0', note: 'List equipped cards on Loop 4 Shelf 0' },
      { input: 'idc 4 0 2', note: 'Poll Card 2 NT part & serial number' },
      { input: 'ecnt card 4 0 2', note: 'Check error counter on Card 2' },
      { input: 'disi 4 0 2', note: 'Gracefully disable Card 2 (aborts if any unit BUSY)' },
      { input: 'stat 4 0', note: 'Confirm CARD 02 shows DSBL' },
      { input: 'enlc 4 0 2', note: 'Bring Card 2 back into service' },
      { input: 'stat 4 0 2', note: 'Inspect all units on restored Card 2' },
      { input: '****', note: 'Return to >' },
    ],
    pasteText: 'ld 32\nstat 4 0\nidc 4 0 2\necnt card 4 0 2\ndisi 4 0 2\nstat 4 0\nenlc 4 0 2\nstat 4 0 2\n****\n',
  },
  {
    id: 'wt-find-port-add-analog',
    title: '7. Find Free Port & DN, Add Analog Phone (LD 20 + LD 10)',
    goal: 'Audit unused analog ports and DNs in LD 20, add a 500 phone on 4 0 3 3 (DN 4105) with CPND, and save via EDD.',
    steps: [
      { input: 'ld 20', note: 'Load LD 20 (PT0000)' },
      { input: 'luvu', note: 'List unused voice units' },
      { input: '500', note: 'Filter by analog 500 sets' },
      { input: '4 0 3', note: 'Scope to NT8D09 card 4 0 3' },
      { input: 'prt', note: 'REQ: Print' },
      { input: 'ludn', note: 'Find unused DNs' },
      { input: '0', note: 'CUST 0' },
      { input: '4100 4110', note: 'Range 4100..4110' },
      { input: '****', note: 'Exit LD 20' },
      { input: 'ld 10', note: 'Load Analog Station Admin (PBX000)' },
      { input: 'new', note: 'REQ: NEW' },
      { input: '500', note: 'TYPE: 500' },
      { input: '4 0 3 3', note: 'Free analog TN 004 0 03 03' },
      { input: '4D', note: 'CDEN 4D' },
      { input: 'BREAK', note: 'Mandatory 1–6 char DES' },
      { input: '0', note: 'CUST 0' },
      { input: '', note: 'DIG (Enter = skip)' },
      { input: '4105', note: 'Unused DN 4105' },
      { input: 'new', note: 'Inline CPND NEW' },
      { input: 'Break,Room', note: 'CPND NAME' },
      { input: '', note: 'XPLN (auto)' },
      { input: '', note: 'DISPLAY_FMT (FIRST,LAST)' },
      { input: '', note: 'AST (skip)' },
      { input: '', note: 'IAPG (skip)' },
      { input: '', note: 'HUNT (skip)' },
      { input: '1', note: 'TGAR 1' },
      { input: '', note: 'LDN (default NO)' },
      { input: '3', note: 'NCOS 3' },
      { input: '', note: 'RNPG..SFLT (Enter x5)' },
      { input: '', note: 'SCPW' },
      { input: '', note: 'SGRP' },
      { input: '', note: 'XLST' },
      { input: '', note: 'SFLT' },
      { input: 'UNR DTN', note: 'CLS unrestricted + touch-tone' },
      { input: '', note: 'RCO..PLEV (Enter x4)' },
      { input: '', note: 'LNRS' },
      { input: '', note: 'SCI' },
      { input: '', note: 'PLEV' },
      { input: '', note: 'FTR (blank Enter commits analog line)' },
      { input: '****', note: 'Exit LD 10' },
      { input: 'ld 43', note: 'Load LD 43' },
      { input: 'edd', note: 'Persist new line to saved database' },
      { input: '****', note: 'Return to >' },
    ],
    pasteText: 'ld 20\nluvu\n500\n4 0 3\nprt\nludn\n0\n4100 4110\n****\nld 10\nnew\n500\n4 0 3 3\n4D\nBREAK\n0\n\n4105\nnew\nBreak,Room\n\n\n\n\n\n1\n\n3\n\n\n\n\n\nUNR DTN\n\n\n\n\n\n****\nld 43\nedd\n****\n',
  },
  {
    id: 'wt-rename-line-cpnd',
    title: '8. Rename a Phone Line & Caller ID (LD 95 + LD 11)',
    goal: 'Inspect Alice’s Caller ID in LD 95, rename DN 4201 to Alice,Johnson, update her TN DES tag in LD 11, and confirm in LD 20.',
    steps: [
      { input: 'ld 95', note: 'Load CPND Name Admin (CPND000)' },
      { input: 'prt', note: 'REQ PRT' },
      { input: 'name', note: 'TYPE NAME' },
      { input: '0', note: 'CUST 0' },
      { input: '', note: 'PAGE (Enter)' },
      { input: '', note: 'DIG (Enter)' },
      { input: '4201', note: 'DN 4201' },
      { input: 'NO', note: 'SHRT NO -> prints NAME, XPLN, DISPLAY_FMT' },
      { input: 'chg', note: 'REQ CHG' },
      { input: 'name', note: 'TYPE NAME' },
      { input: '0', note: 'CUST 0' },
      { input: '', note: 'DIG (Enter)' },
      { input: '4201', note: 'Target DN 4201' },
      { input: 'Alice,Johnson', note: 'New Caller ID NAME' },
      { input: '', note: 'XPLN (Enter = auto-update length)' },
      { input: '', note: 'DISPLAY_FMT (Enter = keep FIRST,LAST)' },
      { input: '', note: 'DN (blank Enter commits CPND rename)' },
      { input: '****', note: 'Exit LD 95' },
      { input: 'ld 11', note: 'Load LD 11 to update short DES label' },
      { input: 'chg', note: 'REQ: CHG' },
      { input: '3904', note: 'TYPE: 3904' },
      { input: '4 0 1 1', note: 'Alice TN 004 0 01 01' },
      { input: 'yes', note: 'ECHG YES' },
      { input: 'des ALICJ', note: 'ITEM DES ALICJ' },
      { input: '', note: 'ITEM (blank Enter commits)' },
      { input: '****', note: 'Exit LD 11' },
      { input: 'ld 20', note: 'Verify in LD 20' },
      { input: 'prt', note: 'REQ: PRT' },
      { input: 'tnb', note: 'TYPE: TNB' },
      { input: '4 0 1 1', note: 'TN 4 0 1 1' },
      { input: '', note: 'DATE' },
      { input: '', note: 'PAGE' },
      { input: '', note: 'DES' },
      { input: '****', note: 'Return to >' },
    ],
    pasteText: 'ld 95\nprt\nname\n0\n\n\n4201\nNO\nchg\nname\n0\n\n4201\nAlice,Johnson\n\n\n\n****\nld 11\nchg\n3904\n4 0 1 1\nyes\ndes ALICJ\n\n****\nld 20\nprt\ntnb\n4 0 1 1\n\n\n\n****\n',
  },
  {
    id: 'wt-pri-dch-recovery',
    title: '9. PRI Loop & D-Channel Shutdown and Recovery (LD 60 + LD 96)',
    goal: 'Practice safe PRI maintenance order: disable DCH 5 before Loop 12, then restore Loop 12 before establishing DCH 5.',
    steps: [
      { input: 'ld 60', note: 'Load Digital Trunk Diagnostic (DTI000)' },
      { input: 'stat 12', note: 'Inspect PRI Loop 12 and channels 01–24' },
      { input: 'lcnt 12', note: 'Check line error counters (BPV/CRC/SLIP)' },
      { input: '****', note: 'Exit LD 60' },
      { input: 'ld 96', note: 'Load D-Channel Diagnostic (DCH000)' },
      { input: 'stat dch', note: 'Verify DCH 005 is OPER EST ACTV' },
      { input: 'dis dch 5', note: 'Must disable DCH 5 before disabling PRI Loop 12' },
      { input: '****', note: 'Exit LD 96' },
      { input: 'ld 60', note: 'Return to LD 60' },
      { input: 'disl 12', note: 'Disable PRI Loop 12 cleanly (no PRI010 error)' },
      { input: 'stat 12', note: 'Observe RED ALARM & DSBL channels' },
      { input: 'enll 12', note: 'Re-enable PRI Loop 12 first' },
      { input: '****', note: 'Exit LD 60' },
      { input: 'ld 96', note: 'Restore signaling in LD 96' },
      { input: 'enl dch 5', note: 'Enable DCH 005 application (OPER)' },
      { input: 'est dch 5', note: 'Establish Layer-2 link (EST ACTV)' },
      { input: 'stat dch', note: 'Confirm DCH 005 : OPER EST ACTV' },
      { input: '****', note: 'Return to >' },
    ],
    pasteText: 'ld 60\nstat 12\nlcnt 12\n****\nld 96\nstat dch\ndis dch 5\n****\nld 60\ndisl 12\nstat 12\nenll 12\n****\nld 96\nenl dch 5\nest dch 5\nstat dch\n****\n',
  },
  {
    id: 'wt-virtual-zone-ssc',
    title: '10. Add Virtual Superloop, Zone & Speed Call (LD 97 + LD 117 + LD 18)',
    goal: 'Build Virtual Superloop V100, add Branch Zone 3, append a Speed Call entry, and commit with EDD.',
    steps: [
      { input: 'ld 97', note: 'Load Superloop Config (SUP000)' },
      { input: 'chg', note: 'REQ CHG' },
      { input: 'supl', note: 'TYPE SUPL' },
      { input: 'V100', note: 'Create Virtual Superloop V100' },
      { input: '****', note: 'Exit LD 97' },
      { input: 'ld 117', note: 'Load OAM Shell (OAM000)' },
      { input: 'prt zone all', note: 'List existing bandwidth zones' },
      { input: 'new zone 3 4096 BQ 1024 BQ BMG', note: 'Create Zone 3 for branch gateway' },
      { input: 'stat ipmg', note: 'Verify IPMG gateway loop registration' },
      { input: '****', note: 'Exit LD 117' },
      { input: 'ld 18', note: 'Load Speed Call Lists (SSC000)' },
      { input: 'prt', note: 'REQ PRT' },
      { input: 'ssc', note: 'TYPE SSC' },
      { input: '0000', note: 'Print existing list 0000' },
      { input: 'chg', note: 'REQ CHG' },
      { input: 'ssc', note: 'TYPE SSC' },
      { input: '0000', note: 'Edit list 0000' },
      { input: '', note: 'NCOS (Enter = keep 5)' },
      { input: '', note: 'DNSZ (Enter = keep 16)' },
      { input: '0003 98005550199', note: 'Add toll-free speed dial slot 0003' },
      { input: '', note: 'ENTR (blank Enter commits list)' },
      { input: '****', note: 'Exit LD 18' },
      { input: 'ld 43', note: 'Load LD 43' },
      { input: 'edd', note: 'Save everything to disk' },
      { input: '****', note: 'Return to >' },
    ],
    pasteText: 'ld 97\nchg\nsupl\nV100\n****\nld 117\nprt zone all\nnew zone 3 4096 BQ 1024 BQ BMG\nstat ipmg\n****\nld 18\nprt\nssc\n0000\nchg\nssc\n0000\n\n\n0003 98005550199\n\n****\nld 43\nedd\n****\n',
  },
  {
    id: 'wt-clone-audit',
    title: '11. Clone a Digital Phone (CPY) & Audit Directory (LD 20 + LD 83)',
    goal: 'Find open card slots & units, clone 4 0 2 0 onto 4 0 2 3 (DN 4213), then list all digital sets in LD 83.',
    steps: [
      { input: 'ld 20', note: 'Load LD 20 (PT0000)' },
      { input: 'luc', note: 'List unused card slots on Loop 4 Shelf 0' },
      { input: '4 0', note: 'TN scope: 4 0' },
      { input: 'luvu', note: 'List free digital voice units' },
      { input: '3904', note: 'TYPE: 3904' },
      { input: '4 0 2', note: 'Scope to Card 2' },
      { input: 'cpy 1', note: 'Linked REQ CPY 1 delegates to LD 11' },
      { input: '3904', note: 'TYPE: 3904' },
      { input: '4 0 2 0', note: 'CFTN template 004 0 02 00' },
      { input: 'CONFB', note: 'New 6-char DES label for clone' },
      { input: '4 0 2 3', note: 'Destination TN 004 0 02 03' },
      { input: '4213', note: 'New primary DN 4213' },
      { input: '****', note: 'Exit back to >' },
      { input: 'ld 83', note: 'Load DN Listing (DNL000)' },
      { input: 'lst', note: 'REQ LST' },
      { input: '0', note: 'CUST 0' },
      { input: 'sl1', note: 'Filter by physical SL1 digital phones' },
      { input: '****', note: 'Return to >' },
    ],
    pasteText: 'ld 20\nluc\n4 0\nluvu\n3904\n4 0 2\ncpy 1\n3904\n4 0 2 0\nCONFB\n4 0 2 3\n4213\n****\nld 83\nlst\n0\nsl1\n****\n',
  },
  {
    id: 'wt-system-health-clock',
    title: '12. Core Health, ELAN, Clock & Call-Trace Check (LD 2/48/80/135/137)',
    goal: 'Run a full daily switch health sweep across clock (LD 2), ELAN (LD 48), CPU/memory (LD 135), I/O (LD 137), and call trace (LD 80).',
    steps: [
      { input: 'ld 2', note: 'Load Time/Date overlay (TFC000)' },
      { input: 'ttad', note: 'Print current switch date & time' },
      { input: '****', note: 'Exit LD 2' },
      { input: 'ld 48', note: 'Load Link Diagnostic (LNK000)' },
      { input: 'stat elan', note: 'Check ELAN 016 server task & LYR7 state' },
      { input: '****', note: 'Exit LD 48' },
      { input: 'ld 135', note: 'Load Core Common Equipment Diag (CCED000)' },
      { input: 'stat cpu', note: 'Check CPU 0 & software release' },
      { input: 'stat health', note: 'Check CP PM fan & temperature status' },
      { input: 'stat mem', note: 'Check U/P database memory usage' },
      { input: '****', note: 'Exit LD 135' },
      { input: 'ld 137', note: 'Load Core I/O Diagnostic (CIOD000)' },
      { input: 'stat', note: 'Check Core I/O and TTY 00 status' },
      { input: 'stat elnk', note: 'Verify ELNK 016 IP link' },
      { input: 'stat host', note: 'Verify host signaling connection' },
      { input: '****', note: 'Exit LD 137' },
      { input: 'ld 80', note: 'Load Call Trace (TRA000)' },
      { input: 'trac 0 4201', note: 'Inspect idle/active/disabled state of DN 4201' },
      { input: '****', note: 'Return to >' },
    ],
    pasteText: 'ld 2\nttad\n****\nld 48\nstat elan\n****\nld 135\nstat cpu\nstat health\nstat mem\n****\nld 137\nstat\nstat elnk\nstat host\n****\nld 80\ntrac 0 4201\n****\n',
  },
];
