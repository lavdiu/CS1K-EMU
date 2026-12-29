// @ts-check

/**
 * Reading course: lessons, tracks, and links from lessons to labs and walkthroughs.
 * All prose is written fresh in our own words for educational use.
 */

/**
 * @typedef {'start-here' | 'basics' | 'cards' | 'lines' | 'maintenance' | 'trunks-esn' | 'features-ip'} LessonCategory
 *
 * @typedef {Object} TutorialLesson
 * @property {string} id
 * @property {LessonCategory} category
 * @property {string} level
 * @property {string} title
 * @property {string} summary
 * @property {Array<{ heading: string, body: string, code?: string, approx?: string }>} sections
 * @property {string} tryIt
 */

export const LESSON_TRACKS = [
  { id: 'all', label: 'All' },
  { id: 'start-here', label: 'Start Here (101)' },
  { id: 'basics', label: 'Basics' },
  { id: 'cards', label: 'Cards & Loops' },
  { id: 'lines', label: 'Phone Lines & Names' },
  { id: 'maintenance', label: 'Troubleshoot' },
  { id: 'trunks-esn', label: 'Trunks & ESN' },
  { id: 'features-ip', label: 'IP & Features' },
];

/** @type {TutorialLesson[]} */
export const TUTORIAL_LESSONS = [
  // ── Track 0: Start Here (Plain-English 101 for Non-PBX Folk) ───────────────
  {
    id: 'pbx-101-non-tech',
    category: 'start-here',
    level: 'Start Here · 101',
    title: 'PBX 101: Plain-English Crash Course for Non-PBX Folk',
    summary: 'Never touched a phone switch before? Learn what a PBX does, why commands look so cryptic, and the 5 mental models that make the whole system click.',
    sections: [
      {
        heading: '1. What Is a PBX? (No Telecom Degree Required)',
        body: 'A PBX ("Private Branch Exchange") is simply your company’s private phone router. Instead of paying the phone company for 100 separate phone lines, the office plugs all desk phones into the PBX, and the PBX shares a bundle of outside phone lines ("trunks") with everyone. The CS 1000 is Nortel/Avaya’s classic enterprise PBX.',
      },
      {
        heading: '2. Overlays (LD xx) Are Just Numbered Mini-Apps',
        body: 'When you log in and see a bare > prompt, you are on the home screen. Instead of clicking icons, you open numbered mini-programs by typing LD ("Load") plus a number: LD 20 = Look up phones (read-only, super safe!), LD 11 = Edit desk phones, LD 95 = Change Caller ID names, LD 32 = Reboot/check broken phones, and LD 43 = Save to disk. Typing **** from anywhere acts like pressing the Home button and brings you back to >.',
        code: '>ld 20      <-- Open the "Look Up Phones" app (read-only)\n>ld 11      <-- Open the "Edit Desk Phones" app\n>ld 95      <-- Open the "Change Caller ID Name" app\n>ld 32      <-- Open the "Hardware Status / Reset Phone" app\n>ld 43      <-- Open the "Save to Disk (EDD)" app\n****        <-- Exit ANY app back to > without saving half-finished edits',
      },
      {
        heading: '3. The #1 Concept: Wall Port (TN) vs. Extension (DN)',
        body: 'Newcomers almost always mix up TN and DN at first. Think of a TN (Terminal Number, like 004 0 01 01) as a physical apartment address ("Building 4, Floor 0, Hall 1, Desk 1") — it identifies the port the phone plugs into. Think of a DN (Directory Number, like 4201) as the phone number of the person living there. That is why every helpdesk call starts in LD 20: the caller tells you their extension (DN), and you look up their port address (TN)!',
      },
      {
        heading: '4. Editing Is Temporary Until You Hit Save (LD 43 -> EDD)',
        body: 'Every edit you make in LD 10, LD 11, or LD 95 starts working right away in temporary RAM, but it is NOT written to permanent disk until you load LD 43 and run EDD ("Equipment Data Dump"). Think of EDD as pressing Ctrl+S — if the switch reboots before EDD, unsaved edits disappear. Watch the amber badge in the top toolbar to see if you have unsaved edits.',
      },
      {
        heading: '5. Your 5-Command Safe Survival Kit',
        body: 'You cannot break anything with read-only lookups! Remember these five lifelines: (1) LOGI ADMIN1 + 0000 to sign in, (2) ? at any prompt ending in a colon (REQ:, TYPE:) to list valid choices, (3) ** to restart a question if you mistyped, (4) **** to bail out safely to >, and (5) ! followed by ERR <code> whenever a mysterious error code pops up.',
      },
    ],
    tryIt: 'Open the Lingo tab to browse everyday analogies, or run Walkthrough #17 ("Beginner Tour") step-by-step with zero risk.',
  },
  {
    id: 'reading-tnb-dnb',
    category: 'start-here',
    level: 'Start Here · 101',
    title: 'Reading a Phone Printout (DNB & TNB) Line by Line',
    summary: 'Turn that intimidating wall of abbreviations from LD 20 PRT DNB and PRT TNB into plain English so you know exactly what to look for.',
    sections: [
      {
        heading: 'Step 1: Find the Port From an Extension (PRT -> DNB)',
        body: 'Users call IT saying "My extension 4201 isn’t working," never "My Terminal Number is 004 0 01 01." In LD 20, run PRT -> DNB (Directory Number Block) for 4201. In plain English, DNB tells you: the Caller ID name (Alice,Smith), the exact port address (TN 004 0 01 01), which button holds it (KEY 00), whether this phone is the primary owner (MARP), and the phone model in parentheses (3904).',
        code: 'DN   4201                             <-- Extension number\n     CPND\n       NAME Alice,Smith               <-- Caller ID name shown on screens\nTYPE SL1\nTN   004 0 01 01  KEY 00 H MARP  DES ALICE\n     (3904 )                          <-- Port address, button 00, primary owner, model',
      },
      {
        heading: 'Step 2: Read the Full Phone Blueprint (PRT -> TNB)',
        body: 'Once you know the TN (004 0 01 01), run LD 20 -> PRT -> TNB (Terminal Number Block). Even though it prints 40+ lines, you only need to look at 7 key things 95% of the time: DES (6-letter tech nickname), TYPE (phone model), FDN & HUNT (where unanswered or busy calls go — usually voicemail 5555), NCOS (calling permission level for outside/long-distance calls), CLS (the big grid of on/off feature switches like HFA = speakerphone and MWA = voicemail light), and KEY 00..31 (every programmed button on the phone).',
        code: 'DES  ALICE             <-- Short 6-char technician label on the port\nTN   004 0 01 01       <-- Loop 4, Shelf 0, Card 1, Unit 1\nTYPE 3904              <-- Model M3904 digital desk phone\nFDN  5555              <-- Ring-no-answer forwards to voicemail 5555\nNCOS 7                 <-- High calling clearance (can dial long distance)\nCLS  UNR ... HFA ... MWA ...  <-- Unrestricted, Handsfree ON, Voicemail lamp ON\nHUNT 5555              <-- Busy calls forward to voicemail 5555\nKEY  00 SCR 4201 0     MARP   <-- Button 00: primary ringing line 4201\n     16 MWK 5555              <-- Soft-key 16: one-touch voicemail button',
      },
      {
        heading: 'Don’t Be Scared of the Giant CLS Block!',
        body: 'You will see 70–90 three- and four-letter codes under CLS (UNR, FBD, WTA, HFA, MWA, etc.). You NEVER have to memorize all 90! Every switch is just an Allowed/Denied pair sitting in a fixed slot. In day-to-day helpdesk work, you mainly check ~6 of them: UNR vs TLD (outside calling), HFA vs HFD (speakerphone), MWA vs MWD (voicemail lamp), FNA & HTA (voicemail forwarding), and PUA (call pickup). Use the Explain tab’s glossary to search any code you see.',
      },
    ],
    tryIt: 'Load LD 20, run PRT -> DNB for 4201, then run PRT -> TNB for 4 0 1 1 and spot DES, FDN, HUNT, HFA, MWA, and KEY 00.',
  },
  {
    id: 'error-alarm-decoder',
    category: 'start-here',
    level: 'Start Here · 101',
    title: 'Don’t Panic: Error Codes & Console Alarms in Plain English',
    summary: 'Learn what OVL, SCH, NPR, and PRI error prefixes mean, how to look up any code without leaving your screen, and which console alerts are harmless.',
    sections: [
      {
        heading: 'The 4 Error Code Prefixes (Instant Translation)',
        body: 'The CS 1000 rarely prints a friendly sentence when something goes wrong — it prints a short code like SCH0127 or PRI010. Just look at the first 3 letters: OVL = login or loader issue (wrong password, unknown LD number); SCH = typing or configuration rule mistake (port already taken, invalid button, missing field); NPR = physical port/card maintenance issue (unplugged phone, wrong command on a virtual IP phone); PRI = phone-company digital T1 trunk issue (trying to disable a PRI while its D-channel is still on).',
        code: 'OVL428   -> Wrong username/password (3 strikes locks port with OVL400)\nSCH0127  -> That wall port (TN) already has a phone on it\nSCH0128  -> That wall port (TN) is empty (nothing programmed there)\nSCH0362  -> Typo on a KEY (did you type NULL instead of NUL?)\nNPR301   -> That loop is a PRI trunk — use LD 60 instead of LD 32\nPRI010   -> Turn off the D-channel in LD 96 before disabling the PRI in LD 60',
      },
      {
        heading: 'Look Up Any Error Without Losing Your Place (! then ERR)',
        body: 'Suppose you are halfway through building a phone in LD 11 and see SCH1550. Do NOT abort with ****! Just type a single exclamation mark ! and press Enter. The switch drops you to a temporary > prompt, where you type ERR SCH1550. It prints the explanation ("Zone not configured — configure it in LD 117") and returns you right back to your exact prompt!',
        code: 'ZONE 9\nSCH1550\nZONE !\n>err sch1550\nSCH1550  ZONE NOT CONFIGURED (CONFIGURE IN LD 117)\nZONE 1',
      },
      {
        heading: 'Live Console Messages: Harmless Heartbeats vs. Real Outages',
        body: 'A real PBX terminal occasionally prints messages on its own ("unsolicited messages"). Do not panic when you see TIM001 (just the hourly clock stamp) or AUD000 (just a clean background self-check). The ones that DO mean trouble are DTA021 (the phone-company PRI line went down) and XMI001 (a physical line card stopped responding and needs checking in LD 32).',
      },
    ],
    tryIt: 'Inside LD 20, type ! then press Enter, type err sch0127 to decode an error mid-session, then check the Last Message card in Explain.',
  },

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
        body: 'Most mistakes print only a short code such as SCH0127, NPR301, or PRI010. Type ! and Enter to get a > without leaving your prompt, then ERR SCH0127; you return to the same prompt. You can also run ERR SCH0127 at >, or inspect the Last Error card inside the Explain panel.',
      },
    ],
    tryIt: 'Log in with logi admin1 (0000), load ld 20, press ? at REQ:, then type ! and Enter, run err sch0127 at the >, and exit via ****.',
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
        approx: 'No real LUC printout was found, so its layout here is a best guess.',
        body: 'Before installing or provisioning a new card, run LD 20 -> REQ: LUC (List Unused Cards) on a shelf such as 4 0. In the lab database, Cards 01–04 are equipped (two NT8D02 DLCs, one NT8D09 ALC, one NT8D14 trunk card), while slots 05–10 print UNEQ.',
        code: '>ld 20\nPT0000\nREQ: luc\nTN   4 0\nCARD 004 0 05  UNEQ\nCARD 004 0 06  UNEQ\n...\nCARD 004 0 10  UNEQ',
      },
      {
        heading: 'Step 2: Add a Virtual Superloop in LD 97 (SUPL Vxxx)',
        approx: 'The prompts are documented; the SUP000 banner and the PRT layout are best guesses.',
        body: 'To host more IP phones when Loop 096 fills up (or to separate sites/VLANs), build a new virtual superloop in LD 97—not LD 17. Pick any unused multiple of 4 (such as V100) that does not collide with an existing superloop or PRI loop. First run PRT to see existing loops, then CHG to add one.',
        code: '>ld 97\nSUP000\nREQ prt\nTYPE supl\nSUPL 004  IPMG\nSUPL V096  VIRTUAL\nREQ chg\nTYPE supl\nSUPL V100\nREQ ****',
      },
      {
        heading: 'Step 3: Equip a New Line Card (MG_CARD) or PRI Digital Loop (DLOP) in LD 17',
        approx: 'MG_CARD is a real prompt, but naming the card type on the same line is a lab simplification.',
        body: 'Hardware equipment blocks are built in LD 17 (CFN000) under REQ CHG -> TYPE CEQU. Skip DLOP with Enter if you only want to equip a line/trunk card, then enter <loop> <shelf> <card> [NT8D02|NT8D09|NT8D14|NT8D15] at MG_CARD (for example, 4 0 5 NT8D02). To add a PRI span, enter DLOP <loop> PRI <frame> (e.g. 16 PRI ESF, never colliding with superloop numbers) and define its D-channel under TYPE ADAN -> ADAN NEW DCH <num>.',
        code: '>ld 17\nCFN000\nREQ chg\nTYPE cequ\nDLOP        <-- Enter to skip if adding a line card\nMG_CARD 4 0 5 NT8D02\nTYPE ****',
      },
      {
        heading: 'Step 4: Load-Check an Installed Card in LD 32 (STAT & IDC)',
        approx: 'IDC output follows a real capture. The STAT <l> <s> card list layout is a best guess.',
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
        approx: 'The commands are documented. The UNIT BUSY text is a lab message, not a verified switch response.',
        body: 'In LD 32, DISC <l> <s> <c> disables the card immediately, dropping active traffic on all 8/16/32 units. DISI <l> <s> <c> ("Disable when Idle") is safer for maintenance: it checks every unit on the card first and aborts with UNIT BUSY if any phone or trunk on that card is currently on a call.',
        code: '>ld 32\nNPR000\n.disi 4 0 2\n.stat 4 0\nCARD 01 = NT8D02 ENBL\nCARD 02 = NT8D02 DSBL',
      },
      {
        heading: 'Bringing a Card or Unit Back: ENLC & ENLU',
        approx: 'The commands are documented. The CARD DSBL and LOOP DSBL replies are lab messages.',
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
        approx: 'The alarm format is real. ECNT output is a best guess.',
        body: 'When a line card loses communication or is pulled from a slot, an MTC/BUG TTY logs an unsolicited XMI001 <l> <s> <c> alarm. Run IDC <l> <s> <c> to verify card identity/seating, check STAT <l> <s> <c> and ECNT CARD <l> <s> <c>, cycle the card cleanly with DISC -> ENLC, and run LD 30 UNTT/LOOP tests.',
        code: 'XMI001 4 0 2    <-- Unsolicited card polling failure\n>ld 32\n.stat 4 0 2\n.idc 4 0 2\n.disc 4 0 2\n.enlc 4 0 2\n.ecnt card 4 0 2',
      },
      {
        heading: 'Reading Unit & IDU Errors: NPR503, NPR048, NPR047 & UNEQ',
        approx: 'The codes are documented; the IDU printout layout is a best guess.',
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
        code: '>ld 22\nPT2000\nREQ slt\nANALOGUE TELEPHONES 88 LEFT 85 USED 3\nDIGITAL TELEPHONES 336 LEFT 327 USED 9\nINTERNET TELEPHONES 64 LEFT 60 USED 4',
      },
      {
        heading: 'Find Free Ports by Phone Type (LD 20 LUVU / LUU / LUDU)',
        approx: 'LUVU follows a real capture. LUU and LUDU output is assumed to look the same.',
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
        body: 'In LD 11 (SL1000), enter REQ: NEW, a valid physical TYPE (2008, 2616, 3904), and a free TN on an NT8D02 DLC card (card type mismatch throws SCH0126; a digital set on a virtual loop throws SCH1967). DES is mandatory (1–6 characters; blank throws SCH0617). Enter CLS flags such as UNR HFA MWA, then assign KEY 00 (e.g. 0 SCR 4213).',
        code: '>ld 11\nREQ: new\nTYPE: 3904\nTN   4 0 2 3\nDES  NEWUSR\nCUST 0\n...\nCLS  UNR HFA MWA\n...\nKEY  0 scr 4213',
      },
      {
        heading: 'IP Phone Creation on Virtual Superloops (096)',
        body: 'IP sets (1120, 1140, 2004P2—never type 1140E or I2004) must sit on a virtual superloop (putting an IP phone on Loop 4 throws SCH1966). IP sets prompt for ZONE (e.g. 1, configured in LD 117—missing zones throw SCH1550) and enforce that KEY 00 must be a DN key (otherwise SCH1968).',
      },
      {
        heading: 'Inline CPND Prompt & Bulk NEW n',
        approx: 'NEW <n> is documented for analog sets in LD 10. In LD 11 it is unverified.',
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
        approx: 'LD 81 is a real overlay, but its banner, prompts and output here are best guesses.',
        body: 'Need a list or count of every phone using Handsfree (HFA), Park (PRK), Message Waiting (MWA), or model 3904? Load LD 81 (LST000) and run REQ LST (prints every matching TN + TYPE + DES + TOTAL) or REQ CNT (prints just the total count).',
        code: '>ld 81\nLST000\nREQ lst\nCUST 0\nFEAT HFA\nREQ cnt\nCUST 0\nFEAT 3904',
      },
      {
        heading: 'Clean DN-to-Name Directory Listings (LD 83)',
        approx: 'LD 83 is a real overlay, but its banner, prompts and output here are best guesses.',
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
        approx: 'The T1 channel list is adapted from an E1 capture; the counter layout is a best guess.',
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
        approx: 'Only LD 48 STAT ELAN follows a real capture. LD 135 and LD 137 output is a best guess.',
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
        approx: 'The commands are documented; most LD 117 output layouts are best guesses.',
        body: 'Run STAT SS (Signaling Server status), STAT SERV (TPS & registered count), STAT HOST, STAT IPMG (gateway loop registration), and STAT ISET ALL (lists every IP set showing REG vs UNREG, MAC address, and IP). Notice Spare IP (096 0 00 03) starts UNREG (0.0.0.0)—toggle registration in Inspect to watch LD 117 and LD 32 update live.',
      },
      {
        heading: 'Creating & Auditing Bandwidth Zones + ELAN (LD 48)',
        approx: 'The zone commands are documented; the PRT ZONE layout is a best guess.',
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
        approx: 'The prompt sequences in these overlays are simplified and only partly verified.',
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
        approx: 'The reference covers the CS 1000E. Option 11C screens in this lab are adapted from it.',
        body: 'Smaller cabinet systems house line and trunk cards directly in slots 1–10 without superloop/shelf prefixes. Instead of 004 0 02 02, physical digital and analog ports are addressed simply as 02 02 (Card 2, Unit 2). Meanwhile, IP phones still use 4-part TNs on virtual superloop 096 (e.g. 096 0 00 00).',
      },
      {
        heading: 'Two-Number Commands Across Overlays',
        approx: 'The reference covers the CS 1000E. Option 11C screens in this lab are adapted from it.',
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
  {
    id: 'day1-recon-checklist',
    category: 'basics',
    level: 'Lesson 23 · Basics',
    title: 'Day-1 Read-Only Switch Recon Checklist ("First 15 Minutes")',
    summary: 'Follow a zero-risk read-only sweep across LD 22, LD 43, LD 32, LD 60/96, LD 117, and LD 21 before making any live changes.',
    sections: [
      {
        heading: 'Step 1: Platform, Release, Licences & Backup Age (LD 22 + LD 43)',
        body: 'Start by confirming what hardware model and software release you are logged into with LD 22 ISSP and SLT (available phone/trunk licences), then check LD 43 DAT to confirm when the last EDD database backup completed before changing anything.',
        code: '>ld 22\nISSP\nSLT\n****\n>ld 43\nDAT\n****',
      },
      {
        heading: 'Step 2: Physical Loops, Cards, PRI & IP Endpoints (LD 32 / 60 / 96 / 117)',
        body: 'Run LD 32 STAT and LDIS to spot existing DSBL ports so you never blame a pre-existing outage on your own work. Check PRI Loop/D-channel status in LD 60 STAT and LD 96 STAT DCH, then audit IP set registration in LD 117 STAT ISET ALL.',
      },
      {
        heading: 'Step 3: Customer Gates, Routes & Trunk Members (LD 21)',
        body: 'Finish reconnaissance by printing routes (LD 21 PRT RDB), trunk channel memberships (LTM), and customer gate settings (PRT CDB / NET / FTR) so you understand how outside dialing and call coverage are wired.',
      },
    ],
    tryIt: 'Run the Day-1 Recon Sweep walkthrough (#13) or complete Lab 0d without modifying working memory.',
  },
  {
    id: 'phone-upgrade-decommission',
    category: 'lines',
    level: 'Lesson 24 · Phone Lines & Names',
    title: 'Upgrading Phone Models (CHGTYP), Decommissioning & Reclaiming Licences',
    summary: 'Convert IP set types in place with CHGTYP, understand why TDM upgrades require OUT + NEW, and cleanly reclaim unused TNs and DNs.',
    sections: [
      {
        heading: 'In-Place IP Set Upgrades (LD 11 REQ: CHGTYP)',
        body: 'IP sets (1120, 1140, 2004P2) share virtual TN architecture, so LD 11 REQ: CHGTYP changes the model (for example 1120 -> 1140) while preserving keys, CLS, and DN bindings.',
        code: '>ld 11\nREQ: chgtyp\nTYPE: 1120\nTN 96 0 0 1\nNEWTYP 1140\nPROCEED? yes',
      },
      {
        heading: 'Why TDM Sets (2616 / 3904) Reject CHGTYP (SCH0345)',
        body: 'Physical digital sets have fixed key ranges and card firmware mappings. Attempting CHGTYP on a 2616 or 3904 returns SCH0345—document the phone with LD 20 PRT TNB, remove it with OUT, and rebuild it with NEW.',
      },
      {
        heading: 'Clean Decommission & Licence Reclamation',
        body: 'Removing a retired station takes three steps: run OUT on the TN in LD 11 (or LD 10 for 500 sets), delete orphaned Caller ID names in LD 95 (OUT -> NAME), confirm free licences increased in LD 22 SLT / LD 81 CNT, and persist via LD 43 -> EDD.',
      },
    ],
    tryIt: 'Use LD 11 CHGTYP to upgrade Grace (096 0 00 01) from 1120 to 1140, check LD 20 PRT TNB, and save via LD 43 EDD.',
  },
  {
    id: 'trunk-route-build',
    category: 'trunks-esn',
    level: 'Lesson 25 · Trunks & ESN',
    title: 'Building a Trunk Route & Assigning Channels End-to-End (LD 16 + LD 14 + LD 86)',
    summary: 'Design a Route Data Block in LD 16, add physical or PRI trunk members in LD 14, map it into ESN RLB/DGT in LD 86, and verify with LD 21.',
    sections: [
      {
        heading: '1. Create the Route Data Block (LD 16 RDB000)',
        body: 'Every group of trunks shares one Route Data Block defining TKTP (COT, DID, TIE, WAT), signaling mode (DTRK/DGTP/ISDN), ICOG direction (IAO/OGT/ICT), trunk search order (LIN/RRB), direct ACOD test code, and TARG restrictions.',
        code: '>ld 16\nREQ new -> TYPE rdb -> CUST 0 -> ROUT 2 -> DES TIE_BAK\nTKTP TIE -> ESN YES -> DTRK NO -> ISDN NO -> ICOG IAO\nSRCH LIN -> TRMB YES -> ACOD 7002 -> TARG 1 -> CLEN 1',
      },
      {
        heading: '2. Add Trunk Members to the Route (LD 14 TRK000)',
        body: 'Next load LD 14 and bind individual trunk circuits (either PRI <loop ch> channels or analog NT8D14/NT8D15 <l s c u> units) using RTMB <route> <member>. Notice Card 4 (004 0 04) is an 8-port NT8D14 XTRK card with units 04–07 free.',
        code: '>ld 14\nREQ: new -> TYPE: tie -> TN 4 0 4 4 -> DES TIE_01\nCUST 0 -> NCOS 0 -> RTMB 2 1 -> TGAR 1 -> CLS UNR DTN',
      },
      {
        heading: '3. Wire Into ESN RLB/DGT & Audit with LD 21 (LTM / PRT RDB)',
        body: 'Add an entry in LD 86 FEAT RLB (pointing RLI 3 -> ROUT 2 with an optional DMI table from FEAT DGT to delete/insert digits). Verify the complete route and member list anytime in LD 21 using PRT RDB and LTM.',
      },
    ],
    tryIt: 'Build ROUT 2 in LD 16, add trunk TN 4 0 4 4 in LD 14 (RTMB 2 1), and verify both with LD 21 PRT RDB / LTM.',
  },
  {
    id: 'tty-security-hardening',
    category: 'maintenance',
    level: 'Lesson 26 · Maintenance',
    title: 'TTY Port Security, Lockouts, Clock Sync & Core Health (LD 17, LD 2, LD 48/135/137)',
    summary: 'Tune TTY login lockout thresholds and port USER permissions (LD 17), check switch date/time (LD 2), and run Core CPU/ELAN/I/O health sweeps.',
    sections: [
      {
        heading: 'Hardening Login Lockouts & TTY Ports (LD 17 PWD & ADAN)',
        approx: 'FLTH, LOCK and LOUT are documented. The lab shortens the lockout to 60 seconds.',
        body: 'In LD 17 REQ CHG -> TYPE PWD, tune FLTH (consecutive failed password limit before OVL428/OVL400 triggers), LOCK (lockout duration in minutes), and LOUT (idle timeout). Under TYPE ADAN, adjust TTY USER classes (SCH, MTC, TRF, BUG, OSN) and BANR login headers—always finish ADAN loops with **** so edits commit.',
        code: '>ld 17\nREQ chg -> TYPE pwd -> FLTH 5 -> LOCK 30 -> LOUT 15\nTYPE adan -> ADAN chg tty 0 -> ... -> USER MTC SCH OSN -> BANR YES -> ****',
      },
      {
        heading: 'Switch Date & Time Verification (LD 2 TFC000)',
        body: 'Unsolicited alarms (DTA021, TIM001) and LD 43 EDD dump timestamps rely on the system clock. Load LD 2 and run TTAD to print the current day/date/time, or STAD dd mm yyyy hh mm ss to synchronize it.',
      },
      {
        heading: 'ELAN, CPU & Core I/O Health Checks (LD 48, LD 135, LD 137)',
        approx: 'Only LD 48 STAT ELAN follows a real capture. LD 135 and LD 137 output is a best guess.',
        body: 'Verify CTI/ELAN host connectivity via LD 48 (STAT ELAN), Core CP PM CPU/fan health and U/P memory via LD 135 (STAT CPU, STAT HEALTH, STAT MEM), and TTY/ELNK/Host signaling via LD 137 (STAT, STAT ELNK, STAT HOST).',
      },
    ],
    tryIt: 'Raise FLTH to 5 in LD 17 PWD, inspect clock time in LD 2 TTAD, and sweep LD 48, LD 135, and LD 137.',
  },
  {
    id: 'night-pickup-acod',
    category: 'features-ip',
    level: 'Lesson 27 · IP & Features',
    title: 'Night Service, Call Pickup, Audible Queues & Direct ACOD Access',
    summary: 'Tie together LD 15 customer gates (LDN/FTR/RDR/TIM), Pickup/Speed-Call keys, ACD night forwarding, and TGAR/TARG direct-trunk restrictions.',
    sections: [
      {
        heading: 'Listed Directory Number (LDN) & Redirect Gates (LD 15)',
        body: 'Customer gate LDN_DATA sets the main published receptionist DN (LDN0 = 4200). Under FTR_DATA enable options like MUS (music on hold) or DGRP, under TIM_DATA tune hookflash/dial timers (FLSH, PHDT), and under RDR_DATA control redirect-to-attendant/night rules (CFNA, FNAD).',
      },
      {
        heading: 'Call Pickup (PUA / GPUA), Star Codes (LD 57) & Speed Call (LD 18)',
        approx: 'The prompt sequences in LD 57 and LD 18 are simplified and only partly verified.',
        body: 'Grant stations CLS PUA (Directed Pickup) or GPUA (Group Pickup) in LD 11/10, then pair with Feature Codes in LD 57 (e.g. *73 GHD, *75 PRK) and shared dial lists in LD 18 (LSNO 0000) so front-desk staff can answer and speed-transfer calls quickly.',
      },
      {
        heading: 'Controlling Direct Trunk Access with TGAR vs. TARG',
        body: 'Every route in LD 16 defines an ACOD (for example 7000 or 7002) that lets technicians seize that route directly without going through dial-9 ESN translation. To block normal users from bypassing ESN restrictions, set TGAR (Trunk Group Access Restriction) on stations/trunks and list restricted TGAR numbers inside the route TARG prompt.',
      },
    ],
    tryIt: 'Inspect Customer 0 gates in LD 21 PRT CDB, update FTR_DATA/TIM_DATA in LD 15, and review TGAR/TARG on Route 0 in LD 21 PRT RDB.',
  },
  {
    id: 'phone-reset-desk-swap',
    category: 'lines',
    level: 'Lesson 28 · Phone Lines & Names',
    title: 'Helpdesk Classics: Resetting a Frozen Phone & The 3-Step Desk Swap',
    summary: 'Handle the two most frequent real-world office phone tickets: power-cycling a frozen desk set (DISU/ENLU) and swapping two employees’ desks without touching patch cables.',
    sections: [
      {
        heading: 'Ticket #1: "My Desk Phone Is Frozen / Has No Dial Tone"',
        body: 'Just like restarting a frozen computer, bouncing a phone port in LD 32 clears stuck display states and resets the handset without walking to the wiring closet. First look up the caller’s extension (DN) in LD 20 -> PRT -> DNB to get their TN. Next load LD 32, check STAT <tn> (maybe it was already DSBL!), run DISU <tn> to turn the port off, wait a moment, then run ENLU <tn> to bring it back to IDLE.',
        code: '>ld 20 -> prt -> dnb -> 0 -> 4204   (finds TN 004 0 01 04)\n>ld 32\n.stat 4 0 1 4\n.disu 4 0 1 4       <-- Turns off / resets the port\n.enlu 4 0 1 4       <-- Powers the port back on\n.stat 4 0 1 4       <-- Confirm IDLE',
      },
      {
        heading: 'Ticket #2: Swapping Two Offices Without Rewiring (The 3-Step MOV)',
        body: 'Suppose Bob (TN 004 0 01 02, DN 4202) and Carol (TN 004 0 01 03, DN 4203) trade offices. You CANNOT run MOV from Bob straight onto Carol’s port — the PBX blocks you with SCH0127 because Carol is sitting there! Instead, use any empty port on a digital card (like 004 0 01 07) as a temporary parking spot: (1) MOV Carol -> 4 0 1 7, (2) MOV Bob -> 4 0 1 3, (3) MOV Carol from 4 0 1 7 -> 4 0 1 2. Then save with LD 43 -> EDD!',
        code: '>ld 11\nREQ: mov -> TYPE: 3904 -> TN 4 0 1 3 -> TOTN 4 0 1 7   (Carol -> temp)\nREQ: mov -> TYPE: 3904 -> TN 4 0 1 2 -> TOTN 4 0 1 3   (Bob -> Carol’s desk)\nREQ: mov -> TYPE: 3904 -> TN 4 0 1 7 -> TOTN 4 0 1 2   (Carol -> Bob’s desk)\nREQ: **** -> ld 43 -> edd',
      },
      {
        heading: 'Remember: MOV Is Only for Physical Wired Sets',
        body: 'Physical digital phones (2616/3904) and analog sets (500) are tied to wall jacks, which is why MOV shifts them between ports. IP phones (1120/1140/2004) follow their Ethernet/network registration instead and reject MOV with SCH1967 — just unplug an IP phone and plug it in at the new desk!',
      },
    ],
    tryIt: 'Run Walkthrough #18 (bounce Dave’s phone) or Walkthrough #19 / Lab 34 to practice the 3-step Bob/Carol desk swap.',
  },
  {
    id: 'new-hire-offboard-playbook',
    category: 'lines',
    level: 'Lesson 29 · Phone Lines & Names',
    title: 'End-to-End Playbook: New Hire Onboarding & Employee Offboarding',
    summary: 'Follow a plain-English checklist from start to finish whenever HR asks you to set up a new employee’s phone or cleanly remove a departing employee’s extension.',
    sections: [
      {
        heading: 'New Hire Onboarding Checklist (5 Safe Steps)',
        body: '(1) Check remaining licences in LD 22 -> SLT. (2) Find a free port in LD 20 -> LUVU (for their phone model) and a free extension in LD 20 -> PRT -> LUDN. (3) Build the phone in LD 11 -> REQ: NEW (or LD 10 for analog), giving it a 6-char DES, voicemail forwarding (FDN 5555, HUNT 5555, CLS MWA FNA HTA), KEY 00 SCR <dn> + inline CPND NEW ("First,Last"), and KEY 16 MWK 5555. (4) Verify the port is IDLE in LD 32 -> STAT. (5) Hit Save with LD 43 -> EDD!',
      },
      {
        heading: 'Employee Offboarding Checklist (Leave Zero Orphans)',
        body: 'When someone leaves the company, deleting only the phone leaves their old Caller ID name sitting in LD 95! Follow four tidy steps: (1) Print their current phone in LD 20 -> PRT -> DNB and PRT -> TNB so you have a record in case they return. (2) Delete the station port in LD 11 -> REQ: OUT (or LD 10 -> OUT for analog). (3) Remove their Caller ID name in LD 95 -> REQ: OUT -> TYPE: NAME -> DN <ext>. (4) Run LD 43 -> EDD so the reclaimed licence and DN stay freed after a reboot.',
        code: '>ld 20 -> prt -> dnb -> 0 -> 4205     (confirm TN 004 0 01 05, TYPE 2616)\n>ld 11 -> out -> 2616 -> 4 0 1 5      (delete the desk phone)\n>ld 95 -> out -> name -> 0 -> [Enter] -> 4205  (remove old Caller ID)\n>ld 43 -> edd                         (save to disk)',
      },
      {
        heading: 'Tip: Reassigning an Existing Desk to a New Hire',
        body: 'If the new employee is sitting at the exact same desk and keeping the same extension, you do NOT need to delete and rebuild the phone! Just rename Caller ID in LD 95 (REQ: CHG -> TYPE: NAME) and update the 6-char DES tag in LD 11 (ECHG YES -> ITEM DES <NEW>), then run LD 43 -> EDD.',
      },
    ],
    tryIt: 'Complete Lab 36 to practice a full employee offboarding (LD 11 OUT + LD 95 OUT NAME + LD 43 EDD).',
  },
  {
    id: 'exec-assistant-shared-lines',
    category: 'lines',
    level: 'Lesson 30 · Phone Lines & Names',
    title: 'Shared Lines, Executive-Assistant Coverage & One-Button Speed Dials',
    summary: 'Learn how to put a manager’s extension on an assistant’s phone without breaking voicemail (MARP), make it flash silently (SCN), and add one-touch Autodial (ADL) buttons.',
    sections: [
      {
        heading: 'Putting a Manager’s Line on an Assistant’s Phone (SCR vs. SCN)',
        body: 'To let Bob answer calls for Alice (DN 4201) from his own desk, add Alice’s extension to an open button on Bob’s phone using LD 11 -> REQ: CHG -> ECHG YES. Use SCR ("Single-Call Ringing") if Bob’s phone should ring out loud whenever Alice gets a call, or SCN ("Single-Call Non-Ringing") if the button should just flash quietly so Bob can pick up when Alice is away.',
        code: '>ld 11 -> chg -> 3904 -> 4 0 1 2 -> ECHG yes\nITEM key 1 scn 4201\nMARP on TN 004 0 01 01\nMARP no              <-- IMPORTANT: keep MARP on Alice’s desk!',
      },
      {
        heading: 'Why You MUST Answer "MARP NO" on the Assistant’s Phone',
        body: 'When the PBX sees that DN 4201 already exists on Alice’s desk, it asks MARP — meaning "Should THIS new button become the primary owner that controls voicemail and forwarding?" Always answer NO (or press Enter) on an assistant’s phone so missed calls keep following Alice’s voicemail rules. If someone accidentally answers YES, check LD 20 -> PRT -> DNB 4201 to see who holds MARP and move it back.',
      },
      {
        heading: 'Adding One-Button Speed Dials (ADL) & Call Park (PRK)',
        body: 'Assistants and receptionists love one-touch helper buttons: ITEM KEY 2 ADL 4 4200 creates an Autodial button (max 4 digits, dials Reception 4200 with one press — use 16 for full outside numbers like 95551212). Pair it with Transfer (TRN, soft-key 17) and Call Park (PRK, soft-key 21 on 3904/IP) for effortless call handling.',
      },
    ],
    tryIt: 'Run Walkthrough #20 or complete Lab 35 to add Alice’s line (SCN 4201, MARP NO) and an ADL button to Bob’s phone.',
  },
];

/**
 * Cross-links from tutorial lessons to matching Guided Labs and Walkthrough scripts.
 * @type {Record<string, { labs?: string[], walkthrough?: string }>}
 */
export const LESSON_LINKS = {
  'pbx-101-non-tech': { labs: ['p1-lookup-dn'], walkthrough: 'wt-non-tech-first-tour' },
  'reading-tnb-dnb': { labs: ['p1-lookup-dn'], walkthrough: 'wt-non-tech-first-tour' },
  'error-alarm-decoder': { labs: ['p1-audit-ldis'], walkthrough: 'wt-non-tech-first-tour' },
  'tty-basics': { walkthrough: 'wt-login-inspect' },
  'ram-vs-edd': { labs: ['p2-add-set'], walkthrough: 'wt-echg-cls' },
  'hardware-tn': { labs: ['p1-lookup-dn', 'p1-audit-ldis'], walkthrough: 'wt-diag-32' },
  'day1-recon-checklist': { labs: ['p1-day1-recon', 'p1-check-licences'], walkthrough: 'wt-day1-recon' },
  'card-loading-adding': { labs: ['p2-equip-card'], walkthrough: 'wt-diag-32' },
  'card-disable-enable': { labs: ['p2-card-disable-enable', 'p2-enable-set'], walkthrough: 'wt-card-disable-restore' },
  'card-troubleshooting': { labs: ['p3-card-recover', 'p1-audit-ldis'], walkthrough: 'wt-card-disable-restore' },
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
  'call-trace-health': { labs: ['p3-call-trace', 'p3-health-loop-clock'], walkthrough: 'wt-system-health-clock' },
  'tty-security-hardening': { labs: ['p3-tty-lockout-tune', 'p3-health-loop-clock'], walkthrough: 'wt-security-cdb-loop' },
  'db-recovery-import': { labs: ['p1-day1-recon'], walkthrough: 'wt-login-inspect' },
  'trunks-and-routes': { labs: ['p4-create-route-trunk'], walkthrough: 'wt-route-ltm' },
  'trunk-route-build': { labs: ['p4-create-route-trunk', 'p4-esn-rlb-route'], walkthrough: 'wt-build-route-trunk' },
  'dial-plan-esn': { labs: ['p4-esn-spn', 'p4-nctl-frl', 'p4-esn-rlb-route'], walkthrough: 'wt-route-ltm' },
  'ip-oam-zones': { labs: ['p3-ip-verify', 'p4-new-zone', 'p4-virtual-supl'], walkthrough: 'wt-virtual-zone-ssc' },
  'system-config-gates': { labs: ['p5-customer-gate', 'p5-speed-call', 'p5-acd-ffc'], walkthrough: 'wt-virtual-zone-ssc' },
  'night-pickup-acod': { labs: ['p5-customer-gate', 'p5-speed-call'], walkthrough: 'wt-security-cdb-loop' },
  'option-11c-compact': { labs: ['11c-enable-unit', '11c-add-set'] },
};
