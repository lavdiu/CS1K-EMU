// @ts-check

/**
 * Interactive CS 1000 quizzes and flashcard drills.
 * All questions and explanations are written fresh in our own words.
 *
 * @typedef {Object} QuizQuestion
 * @property {string} id
 * @property {'overlays' | 'errors' | 'cls-keys'} category
 * @property {string} question
 * @property {string[]} options
 * @property {number} answerIndex
 * @property {string} explanation
 */

/** @type {QuizQuestion[]} */
export const QUIZ_QUESTIONS = [
  // ── Overlays ──
  {
    id: 'ovl-1',
    category: 'overlays',
    question: 'Which overlay do you load to print a Terminal Number Block (TNB) or Directory Number Block (DNB)?',
    options: ['LD 11', 'LD 20', 'LD 22', 'LD 32'],
    answerIndex: 1,
    explanation: 'LD 20 (PT0000) prints station configurations (PRT -> TNB), DN appearances (PRT -> DNB), unused DNs (LUDN), and free ports (LUVU).',
  },
  {
    id: 'ovl-2',
    category: 'overlays',
    question: 'You added a new digital phone in LD 11. Which overlay and command saves it so it survives a system reload?',
    options: ['LD 17 -> SAVE', 'LD 22 -> CFN', 'LD 43 -> EDD', 'LD 32 -> ENLU'],
    answerIndex: 2,
    explanation: 'Changes live in working memory (RAM) until you run Equipment Data Dump (EDD) inside LD 43 (EDD000).',
  },
  {
    id: 'ovl-3',
    category: 'overlays',
    question: 'Which overlay manages Caller Name Display (CPND) entries such as "Carol,White"?',
    options: ['LD 95', 'LD 11', 'LD 20', 'LD 83'],
    answerIndex: 0,
    explanation: 'LD 95 administers CPND blocks and NAME entries (formatted First,Last), though LD 11 also offers inline CPND during key setup.',
  },
  {
    id: 'ovl-4',
    category: 'overlays',
    question: 'Where do you check the status of a PRI ISDN D-channel (OPER / EST ACTV)?',
    options: ['LD 32', 'LD 60', 'LD 96', 'LD 117'],
    answerIndex: 2,
    explanation: 'LD 96 (DCH000) inspects and controls D-channels (STAT DCH, ENL DCH, DIS DCH, EST DCH, RLS DCH). LD 60 manages the PRI loop and bearer B-channels.',
  },
  {
    id: 'ovl-5',
    category: 'overlays',
    question: 'Which overlay builds a Virtual Superloop (such as SUPL V100) for IP phones on a CS 1000E?',
    options: ['LD 17', 'LD 97', 'LD 117', 'LD 14'],
    answerIndex: 1,
    explanation: 'Virtual superloops are created in LD 97 (REQ CHG, TYPE SUPL, SUPL Vxxx). LD 117 configures IP zones and queries registered IP sets.',
  },
  {
    id: 'ovl-6',
    category: 'overlays',
    question: 'Where is the "dial 9" external access code (AC1) actually configured?',
    options: ['LD 16 (ACOD)', 'LD 15 (NET_DATA)', 'LD 86 (FEAT ESN)', 'LD 90 (FEAT NET)'],
    answerIndex: 2,
    explanation: 'AC1 is defined in LD 86 under FEAT ESN. ACOD in LD 16 is a route direct-access code used mainly for testing, not the user dial-9 code.',
  },
  {
    id: 'ovl-7',
    category: 'overlays',
    question: 'Which overlay prints software version, release, and licence limits (ISS, ISSP, SLT)?',
    options: ['LD 20', 'LD 21', 'LD 22', 'LD 135'],
    answerIndex: 2,
    explanation: 'LD 22 (PT2000) prints system-level configuration, software release/issue (ISS, ISSP), and licence headroom (SLT).',
  },
  {
    id: 'ovl-8',
    category: 'overlays',
    question: 'You want to trace an active phone call to see ORIG, TERM, and TALKSLOT. Which overlay do you load?',
    options: ['LD 30', 'LD 80', 'LD 32', 'LD 48'],
    answerIndex: 1,
    explanation: 'LD 80 (TRA000) traces active or idle calls using TRAC <tn>, TRAC <cust> <dn>, TRAD <loop ch>, or TRIP <ip>.',
  },

  // ── Errors & Traps ──
  {
    id: 'err-1',
    category: 'errors',
    question: 'While running DISL 12 in LD 60, the terminal prints PRI010. Why did it fail?',
    options: [
      'Loop 12 does not exist',
      'PRI Loop 12 still has its D-channel enabled (OPER)',
      'Another technician is logged into TTY 01',
      'You must use LD 32 instead of LD 60',
    ],
    answerIndex: 1,
    explanation: 'PRI010 means a PRI loop cannot be disabled while its D-channel is active. Run LD 96 -> DIS DCH <n> first, then DISL <loop> in LD 60.',
  },
  {
    id: 'err-2',
    category: 'errors',
    question: 'Inside LD 32 you run STAT 12 and see NPR301. What does NPR301 tell you?',
    options: [
      'Loop 12 is a DTI/PRI digital trunk loop—use LD 60',
      'Loop 12 is unequipped hardware',
      'You typed an illegal character',
      'The IP set is unregistered',
    ],
    answerIndex: 0,
    explanation: 'LD 32 only manages superloops and peripheral cards; DTI/PRI loops return NPR301 and are diagnosed in LD 60.',
  },
  {
    id: 'err-3',
    category: 'errors',
    question: 'In LD 11 you type TYPE: 1140E and get SCH0101. What is the valid input mnemonic?',
    options: ['1140E-IP', 'I1140', '1140', '2004E'],
    answerIndex: 2,
    explanation: 'LD 11 accepts 1140, 1120, and 2004P2 (never 1140E, 1120E, or I2004; I2004 only appears in TNB printouts).',
  },
  {
    id: 'err-4',
    category: 'errors',
    question: 'Which command aborts an overlay back to > from ANY prompt without saving uncommitted edits?',
    options: ['END', '**', '****', 'LOGO'],
    answerIndex: 2,
    explanation: '**** aborts the active overlay from any prompt and returns to > (printing OVL000). ** cancels only the current transaction and restarts at REQ.',
  },
  {
    id: 'err-5',
    category: 'errors',
    question: 'You try to add a digital phone on 004 0 00 01 and receive SCH0124. Why?',
    options: [
      'Slot 0 is not a physical line-card slot on a CS 1000E gateway (cards sit in slots 1–10)',
      'Loop 4 is a virtual superloop',
      'Unit 1 is out of range',
      'DES is mandatory on NEW',
    ],
    answerIndex: 0,
    explanation: 'Physical line and trunk cards occupy card slots 1 through 10 (SCH0124 flags an out-of-range or unequipped card slot).',
  },
  {
    id: 'err-6',
    category: 'errors',
    question: 'In LD 11 you try KEY 05 NULL to erase a key and get SCH0362. What should you type instead?',
    options: ['KEY 05 DEL', 'KEY 05 NUL', 'KEY 05 CLR', 'KEY 05 X'],
    answerIndex: 1,
    explanation: 'The CS 1000 mnemonic to clear a programmed key is 3-letter NUL (not NULL).',
  },
  {
    id: 'err-7',
    category: 'errors',
    question: 'You run IDU on IP phone 096 0 00 03 in LD 32 and get NPR048. What does that indicate?',
    options: [
      'The IP set is currently unregistered (offline)',
      'IDU is blocked on all virtual TNs',
      'The card is disabled',
      'The set is an analog 500 phone',
    ],
    answerIndex: 0,
    explanation: 'NPR048 occurs when running IDU on an unregistered IP set; register/connect the IP set first.',
  },
  {
    id: 'err-8',
    category: 'errors',
    question: 'You try to add an IP phone (1140) on 004 0 01 07 and get SCH1966. Why?',
    options: [
      'The zone number is missing',
      'IP sets must be built on a virtual superloop (e.g. 096 0 00 04), not a physical card',
      'Key 00 must be a DN key',
      'The NT8D02 card is full',
    ],
    answerIndex: 1,
    explanation: 'SCH1966 enforces that IP sets live on virtual superloops (Loop 096), while SCH1967 forbids non-IP sets on virtual superloops.',
  },

  // ── CLS, Keys & Addressing ──
  {
    id: 'cls-1',
    category: 'cls-keys',
    question: 'You want to enable Call Forward All Calls on a digital phone. Why does CLS FWD fail with SCH1510?',
    options: [
      'It is spelled FWDA in CLS',
      'FWD is not a CLS flag—Call Forward All is a CFW key (LD 11) or FTR CFW (LD 10)',
      'Only analog phones support forwarding',
      'You must enable FBA first',
    ],
    answerIndex: 1,
    explanation: 'FWD is a common misconception—it is not a Class of Service. Program KEY <n> CFW <len> [target] in LD 11 or FTR CFW in LD 10.',
  },
  {
    id: 'cls-2',
    category: 'cls-keys',
    question: 'What does the Class of Service mnemonic MTD actually mean on a CS 1000?',
    options: [
      'Multi-Tenant Denied',
      'Maintenance Telephone Denied (vs MTA = Allowed)',
      'Make Telephone Busy Denied',
      'Message Tracking Disabled',
    ],
    answerIndex: 1,
    explanation: 'MTD stands for Maintenance Telephone Denied (paired with MTA = Allowed), controlling test-phone privileges.',
  },
  {
    id: 'cls-3',
    category: 'cls-keys',
    question: 'What does DNDA mean in a TNB CLS printout?',
    options: [
      'Do Not Disturb Allowed',
      'Dialed Name Display Allowed (vs DNDD = Denied)',
      'Direct Number Dialing Active',
      'Digital Network Data Allowed',
    ],
    answerIndex: 1,
    explanation: 'DNDA means Dialed Name Display Allowed (showing the called CPND name as you dial). Do-Not-Disturb uses DNDY/DNO3 or MSB.',
  },
  {
    id: 'cls-4',
    category: 'cls-keys',
    question: 'On an M3904 digital phone, which key numbers are rejected with SCH0361?',
    options: ['Keys 00–03', 'Keys 12–15', 'Keys 16–20', 'Keys 29–31'],
    answerIndex: 1,
    explanation: 'On M3904, keys 00–11 are programmable, 12–15 do not exist (rejected), 16–28 are fixed soft-key positions, and 29–31 accept NUL only.',
  },
  {
    id: 'cls-5',
    category: 'cls-keys',
    question: 'How many appearances of a shared DN (e.g. 4200 on two phones) may hold MARP at the same time?',
    options: [
      'One per phone',
      'Zero or one',
      'Exactly one appearance per DN across the customer',
      'Up to four',
    ],
    answerIndex: 2,
    explanation: 'MARP (Multiple Appearance Redirection Prime) belongs to exactly one TN/key per DN and controls forwarding/coverage for that DN.',
  },
  {
    id: 'cls-6',
    category: 'cls-keys',
    question: 'On an NT8D02 digital line card (32 TNs), which units are voice ports vs. data ports?',
    options: [
      'All 32 units are analog',
      'Units 00–15 are voice, units 16–31 are data',
      'Units 00–07 are voice, 08–31 are trunk',
      'Odd units are voice, even units are data',
    ],
    answerIndex: 1,
    explanation: 'An NT8D02 has 32 TNs: 00–15 are voice terminal units (VCE) and 16–31 are data units (DTA).',
  },
  {
    id: 'cls-7',
    category: 'cls-keys',
    question: 'What is the only valid station TYPE input in LD 10 (analog phones)?',
    options: ['2500', '500 or 2500', '500 only (use CLS DTN for touch-tone)', 'SL1'],
    answerIndex: 2,
    explanation: 'LD 10 accepts TYPE: 500 only. Touch-tone phones use CLS DTN and rotary dial-pulse phones use CLS DIP.',
  },
  {
    id: 'cls-8',
    category: 'cls-keys',
    question: 'Which soft-key slot is reserved for the Message Waiting Key (MWK) on 3904 and IP phones?',
    options: ['Key 00', 'Key 16', 'Key 17', 'Key 21'],
    answerIndex: 1,
    explanation: 'On 3903/3904/3905 and IP sets, key 16 is MWK (key 00 is rejected with SCH0655). Key 17 is TRN, 19 is CFW, and 21 is PRK.',
  },
];
