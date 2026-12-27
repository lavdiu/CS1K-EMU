// @ts-check

/**
 * Original CS 1000 tutorials, command cheat-sheets, and annotated terminal walkthroughs.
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
];
