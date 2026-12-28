// @ts-check

/**
 * Original explanatory reference content for CS 1000 overlays, prompts,
 * Class of Service (CLS) mnemonics, and Key features.
 * All descriptions are written fresh in our own words.
 */

/**
 * @typedef {Object} OverlayDoc
 * @property {string} title
 * @property {string} summary
 * @property {string} plainEnglish
 * @property {Array<{ cmd: string, desc: string }>} commonCommands
 */

/** @type {Record<number, OverlayDoc>} */
export const OVERLAY_DOCS = {
  2: {
    title: 'Traffic & System Clock (TFC000)',
    summary: 'Inspects or sets the system date and time, and reports traffic measurements.',
    plainEnglish: 'The PBX’s wall clock — check or adjust the time and date shown on desk phones, alarms, and backup logs.',
    commonCommands: [
      { cmd: 'TTAD', desc: 'Print current system day, date, and time.' },
      { cmd: 'STAD dd mm yyyy hh mm ss', desc: 'Set system date and time.' },
    ],
  },
  10: {
    title: 'Analog (500/2500-Type) Stations (PBX000)',
    summary: 'Builds, modifies, moves, copies, and removes single-line analog stations (`TYPE: 500`) using `FTR` feature lines.',
    plainEnglish: 'Settings for basic 1-line plug-in phones, fax machines, lobby phones, and paging boxes (everything analog uses TYPE: 500).',
    commonCommands: [
      { cmd: 'REQ: NEW', desc: 'Provision one or more analog sets on an NT8D09 card.' },
      { cmd: 'REQ: CHG', desc: 'Modify an existing analog station (with ECHG YES for quick ITEM edits).' },
      { cmd: 'REQ: OUT', desc: 'Remove an analog station from its TN.' },
      { cmd: 'REQ: MOV', desc: 'Relocate an analog station to another compatible port.' },
    ],
  },
  11: {
    title: 'Digital & IP Telephones (SL1000)',
    summary: 'Primary overlay for multi-key digital sets (M2616, M3904) and IP sets (1120, 1140, 2004). Manages DNs, keys, CLS, and MARP.',
    plainEnglish: 'The main desk-phone editor — where you create, customize buttons/permissions, move, clone, or delete wired digital and network IP office phones.',
    commonCommands: [
      { cmd: 'REQ: NEW', desc: 'Create a new digital or IP phone on a free TN.' },
      { cmd: 'REQ: CHG', desc: 'Edit an existing set; enter ECHG YES for targeted ITEM changes.' },
      { cmd: 'REQ: MOV', desc: 'Move a physical digital set to a new TN (not valid for virtual IP TNs).' },
      { cmd: 'REQ: CPY <n>', desc: 'Clone a template set onto n free ports with new DNs.' },
      { cmd: 'REQ: CHGTYP', desc: 'Convert an IP set model (e.g. 1120 -> 1140).' },
      { cmd: 'REQ: OUT', desc: 'Delete a set from its TN.' },
    ],
  },
  14: {
    title: 'Trunk Administration (TRK000)',
    summary: 'Defines individual trunk circuits (PRI B-channels or analog trunk card ports) and assigns them to routes via `RTMB`.',
    plainEnglish: 'Registers each individual outside phone line (a PRI channel or analog trunk port) and plugs it into a Route group.',
    commonCommands: [
      { cmd: 'REQ: NEW', desc: 'Add a trunk member to a route (e.g. DID on PRI or COT on NT8D14).' },
      { cmd: 'REQ: CHG', desc: 'Update trunk class of service, NCOS, or route member.' },
      { cmd: 'REQ: OUT', desc: 'Remove a trunk circuit.' },
    ],
  },
  15: {
    title: 'Customer Data Block (CDB000)',
    summary: 'Configures customer-wide feature gates (`NET_DATA`, `FTR_DATA`, `TIM_DATA`, `RDR_DATA`, `LDN_DATA`) for Customer 0.',
    plainEnglish: 'Company-wide phone settings — controls global options like main reception number (LDN), music-on-hold, call timers, and system redirect rules.',
    commonCommands: [
      { cmd: 'REQ: CHG', desc: 'Modify a customer data gate (e.g. TYPE: RDR_DATA).' },
    ],
  },
  16: {
    title: 'Route Data Block (RDB000)',
    summary: 'Configures trunk routes (`ROUT`), trunk types (`DID`, `COT`, `TIE`), `ISDN`/`DCH` linkage, direct access codes (`ACOD`), and `TARG` restrictions.',
    plainEnglish: 'Creates groups ("Routes") of outside phone lines and defines how they talk to the phone company and who can dial them directly.',
    commonCommands: [
      { cmd: 'REQ CHG / TYPE RDB', desc: 'Modify route attributes such as ACOD, TARG, or DCH.' },
      { cmd: 'REQ NEW / TYPE RDB', desc: 'Create a new trunk route.' },
    ],
  },
  17: {
    title: 'System Configuration Record (CFN000)',
    summary: 'Edits core system tables: TTY ports (`ADAN`), security/password rules (`PWD`), common equipment (`CEQU`), and overlay timers (`OVLY`).',
    plainEnglish: 'System-level BIOS/hardware settings — add plug-in circuit cards or PRI spans, configure terminal ports, and adjust login lockout rules.',
    commonCommands: [
      { cmd: 'REQ CHG / TYPE ADAN', desc: 'Configure TTY port classes and banners (**** saves at ADAN).' },
      { cmd: 'REQ CHG / TYPE PWD', desc: 'Review or change lockout threshold (FLTH) and login options.' },
      { cmd: 'REQ CHG / TYPE CEQU', desc: 'Add a PRI digital loop (DLOP) or equip a physical line/trunk card via MG_CARD.' },
    ],
  },
  18: {
    title: 'System Speed Call Lists (SSC000, approx)',
    summary: 'Creates, edits, or prints shared System Speed Call (`SSC`) lists (`LSNO`, `NCOS`, `DNSZ`, `ENTR`).',
    plainEnglish: 'Shared company speed-dial phonebook — store frequently dialed outside numbers once so multiple phones can dial them with short codes.',
    commonCommands: [
      { cmd: 'REQ PRT / TYPE SSC', desc: 'Print entries in a speed-call list (e.g. LSNO 0000).' },
      { cmd: 'REQ NEW / TYPE SSC', desc: 'Create a new system speed-call list.' },
    ],
  },
  20: {
    title: 'Print Stations & Directory Numbers (PT0000)',
    summary: 'Read-only inspection of station terminal blocks (`TNB`), directory number appearances (`DNB`), unused DNs (`LUDN`), and free ports (`LUVU`/`LUU`).',
    plainEnglish: 'Your safe, read-only phone lookup tool — look up who owns an extension (DNB), view all settings on a phone (TNB), or find free ports and extensions.',
    commonCommands: [
      { cmd: 'REQ: PRT / TYPE: TNB', desc: 'Print full station configuration for one TN, a card, or all sets.' },
      { cmd: 'REQ: PRT / TYPE: DNB', desc: 'Show every appearance and MARP owner for a directory number.' },
      { cmd: 'REQ: PRT / TYPE: LUDN', desc: 'List unassigned directory numbers in the numbering range.' },
      { cmd: 'REQ: LUVU', desc: 'List unequipped/unused ports for a given set type.' },
    ],
  },
  21: {
    title: 'Print Customer & Route Data (PT1000)',
    summary: 'Read-only printing of customer data gates (`CDB`), route data blocks (`RDB`), and trunk member lists (`LTM`).',
    plainEnglish: 'Safe, read-only viewer for company-wide settings and outside phone-line routes (shows every trunk channel inside a route).',
    commonCommands: [
      { cmd: 'REQ: PRT / TYPE: RDB', desc: 'Print a route definition including TKTP, ACOD, and TARG.' },
      { cmd: 'REQ: LTM', desc: 'List all physical/PRI trunk members assigned to a route.' },
      { cmd: 'REQ: PRT / TYPE: CDB', desc: 'Print customer feature gates.' },
    ],
  },
  22: {
    title: 'Print System Configuration (PT2000)',
    summary: 'Read-only reporting of software release (`ISS`, `ISSP`), licence capacities (`SLT`), TTY port config (`PRT ADAN TTY`), and system tables.',
    plainEnglish: 'The "About This PBX" screen — safely check software version, hardware model, and how many phone licences you have left.',
    commonCommands: [
      { cmd: 'ISSP', desc: 'Print system platform, release, issue, and IPMG counts.' },
      { cmd: 'ISS', desc: 'Print software version, release, and patch indicator.' },
      { cmd: 'SLT', desc: 'Print licence totals, used counts, and remaining capacity.' },
      { cmd: 'PRT / TYPE ADAN', desc: 'Print TTY or DCH port configuration.' },
    ],
  },
  23: {
    title: 'ACD Queue Administration (ACD000)',
    summary: 'Configures Automatic Call Distribution (`ACD`) pilot queues (`ACDN`), max agent positions (`MAXP`), and night forward (`NCFW`).',
    plainEnglish: 'Call-center queue setup — creates pilot numbers (like a support desk queue) that hold callers in line and route them to available agents.',
    commonCommands: [
      { cmd: 'REQ: PRT / TYPE: ACD', desc: 'Print an ACD queue (e.g. ACDN 5000).' },
      { cmd: 'REQ: NEW / TYPE: ACD', desc: 'Create a new ACD queue.' },
    ],
  },
  57: {
    title: 'Flexible Feature Codes (FFC000)',
    summary: 'Maps short dial codes (e.g. `*72`, `*73`) to system features such as Call Forward (`CFW`) or Group Hunt (`GHD`).',
    plainEnglish: 'Dial-pad shortcuts — lets users trigger features by dialing star codes like *72 (Forward) or *75 (Park) from any phone keypad.',
    commonCommands: [
      { cmd: 'REQ PRT / TYPE FFC', desc: 'Print configured flexible feature codes.' },
      { cmd: 'REQ NEW / TYPE FFC', desc: 'Bind a feature mnemonic to a dial code.' },
    ],
  },
  81: {
    title: 'Feature & Station Listing (approx)',
    summary: 'Lists or counts configured stations matching a set type, CLS token, or key feature.',
    plainEnglish: 'Search & inventory report — quickly answer "how many phones have speakerphone (HFA)?" or "which desks use model 3904?"',
    commonCommands: [
      { cmd: 'REQ LST / FEAT HFA', desc: 'List all sets with Handsfree Allowed (HFA).' },
      { cmd: 'REQ CNT / FEAT 3904', desc: 'Count all M3904 stations.' },
    ],
  },
  83: {
    title: 'Directory Number Listing (approx)',
    summary: 'Lists configured directory numbers across the customer with their TNs, key positions, MARP flags, and CPND names.',
    plainEnglish: 'Prints a clean company phone directory mapping every extension to its port and Caller ID name (filterable by digital, analog, or IP).',
    commonCommands: [
      { cmd: 'REQ LST / TYPE ALL', desc: 'List all configured DNs for Customer 0.' },
    ],
  },
  30: {
    title: 'Network & Signaling Diagnostics (NWS000)',
    summary: 'Tests and toggles superloops and shelves (`STAT`, `LOOP`, `DISL`, `ENLL`). Dot-prompt overlay.',
    plainEnglish: 'Self-test & continuity checker for major hardware loops — like running a cable/health test on a switch rack after a repair.',
    commonCommands: [
      { cmd: 'STAT', desc: 'Summary of enabled and disabled loops.' },
      { cmd: 'STAT <loop>', desc: 'Check loop state and unit counts.' },
      { cmd: 'LOOP <loop>', desc: 'Run diagnostic loop test.' },
    ],
  },
  32: {
    title: 'Network & Peripheral Equipment Maintenance (NPR000)',
    summary: 'Checks live port/card status (`STAT`, `LDIS`), enables/disables units and cards (`ENLU`, `DISU`, `ENLC`, `DISC`), and queries hardware IDs (`IDC`, `IDU`).',
    plainEnglish: 'Live hardware control panel — see if a phone or card is working or disabled, reboot a frozen phone (DISU then ENLU), or read card serial numbers.',
    commonCommands: [
      { cmd: 'STAT <l s c>', desc: 'Show status (IDLE/BUSY/DSBL/UNEQ) for all units on a card.' },
      { cmd: 'LDIS <l s>', desc: 'List all disabled units on a superloop shelf.' },
      { cmd: 'ENLU <l s c u>', desc: 'Enable a disabled station unit.' },
      { cmd: 'DISU <l s c u>', desc: 'Disable a station unit.' },
      { cmd: 'ENLC <l s c>', desc: 'Enable an entire line or trunk card.' },
      { cmd: 'IDC <l s c>', desc: 'Read circuit card part number and serial.' },
    ],
  },
  43: {
    title: 'Equipment Data Dump (EDD000)',
    summary: 'Saves working RAM database changes to non-volatile storage (`EDD`) and inspects database backup timestamps (`DAT`).',
    plainEnglish: 'The "Save to Disk" (Ctrl+S) tool — all phone and route changes stay only in temporary RAM until you run EDD here.',
    commonCommands: [
      { cmd: 'EDD', desc: 'Write working memory to Main/Backup database and increment DB SEQ NUM.' },
      { cmd: 'DAT', desc: 'Display Main, Secondary, and Backup dump timestamps and sequence numbers.' },
    ],
  },
  48: {
    title: 'Link Diagnostics (LNK000)',
    summary: 'Reports status of ELAN and signaling application links (`STAT ELAN`).',
    plainEnglish: 'Checks the internal control network link connecting the phone system to add-on servers like voicemail and IP signaling.',
    commonCommands: [
      { cmd: 'STAT ELAN', desc: 'Display ELAN server task and Layer 7 application state.' },
    ],
  },
  60: {
    title: 'Digital Trunk Interface / PRI Diagnostics (DTI000)',
    summary: 'Monitors and controls T1/E1 PRI loops and individual B-channels (`STAT`, `ENLL`, `DISL`, `ENCH`, `DSCH`). Note: D-channel must be down before `DISL`.',
    plainEnglish: 'Health monitor for the main digital phone-company line (PRI). Shows alarms and all 23 voice channels — always turn off its D-channel in LD 96 before disabling it.',
    commonCommands: [
      { cmd: 'STAT <loop>', desc: 'Display PRI loop alarm state and channel 01-24 status.' },
      { cmd: 'ENLL <loop>', desc: 'Enable a disabled PRI digital loop.' },
      { cmd: 'DISL <loop>', desc: 'Disable a PRI loop (fails with PRI010 if its D-channel is enabled).' },
    ],
  },
  80: {
    title: 'Call Trace (TRA000)',
    summary: 'Traces active calls by TN (`TRAC l s c u`), customer/DN (`TRAC c dn`), or PRI channel (`TRAD l ch`), showing originator, terminator, and talkslot.',
    plainEnglish: 'Live call x-ray — see in real time whether a phone is idle or on a call, who they are connected to, and which audio path is carrying the voice.',
    commonCommands: [
      { cmd: 'TRAC <l s c u>', desc: 'Trace the call state of a specific terminal.' },
      { cmd: 'TRAC <cust> <dn>', desc: 'Trace the active call on a directory number.' },
      { cmd: 'TRAD <loop> <ch>', desc: 'Trace a call on a PRI B-channel.' },
    ],
  },
  86: {
    title: 'ESN Access, Route Lists & Digit Manipulation (ESN000)',
    summary: 'Manages ESN access code (`AC1`), Route List Indices (`RLB` with `ROUT`/`FRL`/`DMI`), and Digit Manipulation tables (`DGT` with `DEL`/`INST`).',
    plainEnglish: 'Outside-calling rulebook — defines the "dial 9" prefix (AC1), backup route order (RLB), and rules that strip or insert digits before dialing out (DGT).',
    commonCommands: [
      { cmd: 'REQ PRT / FEAT RLB', desc: 'Print ordered route entries and FRL thresholds for an RLI.' },
      { cmd: 'REQ PRT / FEAT DGT', desc: 'Print digit deletion and insertion rules for a DMI.' },
      { cmd: 'REQ PRT / FEAT ESN', desc: 'Print customer ESN access codes (AC1) and TGAR flag.' },
    ],
  },
  87: {
    title: 'ESN NCOS-to-FRL & CDP Tables (ESN000)',
    summary: 'Maps station Network Class of Service (`NCOS`) values to Facility Restriction Levels (`FRL`) via `FEAT NCTL`.',
    plainEnglish: 'Calling-permission translator — converts each phone’s badge group (NCOS) into a security clearance level (FRL 0–7) to allow or block long-distance routes.',
    commonCommands: [
      { cmd: 'REQ PRT / FEAT NCTL', desc: 'Print the NCOS -> FRL mapping table.' },
    ],
  },
  90: {
    title: 'ESN Network Translation Tables (ESN000)',
    summary: 'Translates dialed digits after `AC1` (`SPN`, `NPA`, `NXX`) to a Route List Index (`RLI`).',
    plainEnglish: 'Area-code & special-number directory — looks at the digits after 9 (like 911, 800, or 212) and decides which outside Route List should handle the call.',
    commonCommands: [
      { cmd: 'REQ PRT / FEAT NET', desc: 'Print SPN, NPA, or NXX translation entries under TRAN AC1.' },
    ],
  },
  95: {
    title: 'Calling Party Name Display / CPND (ESN/CPND)',
    summary: 'Creates, updates, deletes, and prints caller ID display names (`First,Last`) mapped to directory numbers.',
    plainEnglish: 'The Caller ID name editor — change the full display name (like "Alice,Johnson") that shows up on phone screens for any extension.',
    commonCommands: [
      { cmd: 'REQ NEW / TYPE NAME', desc: 'Add a CPND name for a DN.' },
      { cmd: 'REQ CHG / TYPE NAME', desc: 'Rename an existing DN entry.' },
      { cmd: 'REQ PRT / TYPE NAME', desc: 'Print CPND names (enter ALL for the full directory).' },
      { cmd: 'REQ PRT / TYPE CPND', desc: 'Print customer CPND configuration options.' },
    ],
  },
  96: {
    title: 'D-Channel Diagnostics (DCH000)',
    summary: 'Inspects and manages ISDN PRI D-channel links (`STAT DCH`, `ENL DCH`, `DIS DCH`, `EST DCH`, `RLS DCH`).',
    plainEnglish: 'Controls the signaling "air-traffic controller" (D-channel) for your PRI phone line — must be OPER EST ACTV for outside PRI calls to work.',
    commonCommands: [
      { cmd: 'STAT DCH', desc: 'Show operational and link state (OPER/DSBL, EST ACTV/RLS) for D-channels.' },
      { cmd: 'ENL DCH <n>', desc: 'Enable a disabled D-channel.' },
      { cmd: 'EST DCH <n>', desc: 'Establish Layer 2/3 link on an enabled D-channel.' },
      { cmd: 'DIS DCH <n>', desc: 'Disable a D-channel (required before disabling its PRI loop in LD 60).' },
    ],
  },
  97: {
    title: 'Superloop & Virtual Superloop Configuration',
    summary: 'Creates or prints virtual superloops (`SUPL Vxxx`) used to host IP telephones.',
    plainEnglish: 'Creates software-only "virtual racks" (like V096 or V100) so you have room to add network IP desk phones without installing physical copper cards.',
    commonCommands: [
      { cmd: 'REQ PRT / TYPE SUPL', desc: 'Print configured physical and virtual superloops.' },
    ],
  },
  117: {
    title: 'IP Line & OAM Administration (OAM000)',
    summary: 'Command-line OAM overlay (`=> `) for checking IP set registration (`STIP`), DN-to-IP mapping (`PRT DNIP`), and bandwidth zones (`PRT ZONE`).',
    plainEnglish: 'Network/IP phone console — check whether IP phones are online (REG), look up their IP and MAC addresses, and manage bandwidth zones.',
    commonCommands: [
      { cmd: 'STIP TN <l s c u>', desc: 'Show IP set MAC, registration status, host IP, and signaling IP.' },
      { cmd: 'PRT DNIP <dn> <cust>', desc: 'List IP sets and addresses associated with a DN.' },
      { cmd: 'PRT ZONE ALL', desc: 'Display all configured IP bandwidth zones.' },
      { cmd: 'STAT IPMG', desc: 'Show Media Gateway registration summary.' },
      { cmd: '****', desc: 'Exit LD 117 back to the loader prompt.' },
    ],
  },
  135: {
    title: 'Core Common Equipment Diagnostics (CCED000)',
    summary: 'Checks Call Processor status, health, and memory (`STAT CPU`, `STAT HEALTH`, `STAT MEM`).',
    plainEnglish: 'System vitals check — inspect the main PBX processor’s CPU status, fans/temperature, and memory usage.',
    commonCommands: [
      { cmd: 'STAT CPU', desc: 'Check processor state.' },
      { cmd: 'STAT HEALTH', desc: 'Check core health status.' },
    ],
  },
  137: {
    title: 'Core I/O Diagnostics (CIOD000)',
    summary: 'Inspects core Ethernet/ELNK and host interfaces (`STAT`, `STAT ELNK`, `STAT HOST`).',
    plainEnglish: 'Checks the PBX’s core network adapters, terminal ports, and host signaling link.',
    commonCommands: [
      { cmd: 'STAT ELNK', desc: 'Check core Ethernet link status.' },
    ],
  },
};

/**
 * @typedef {Object} PromptDoc
 * @property {string} title
 * @property {string} description
 * @property {string} validInputs
 * @property {string} example
 */

/** @type {Record<string, PromptDoc>} */
export const PROMPT_DOCS = {
  'session.idle': {
    title: 'Idle TTY Port',
    description: 'The terminal is waiting for a user login. Press Enter to display the TTY header and OVL111 status.',
    validInputs: 'Enter, or LOGI <username>',
    example: 'logi admin1',
  },
  'session.userid': {
    title: 'User ID Prompt (USERID?)',
    description: 'Enter the account name when LOGI was entered without a username.',
    validInputs: 'ADMIN1, ADMIN2',
    example: 'ADMIN1',
  },
  'session.pass': {
    title: 'Password Prompt (PASS?)',
    description: 'Enter your account password. Keystrokes are intentionally hidden. Three bad attempts lock the port with OVL400.',
    validInputs: 'Account password (default lab password: 0000)',
    example: '0000',
  },
  'session.loader': {
    title: 'Loader Prompt (>)',
    description: 'Top-level command prompt. Load overlays with LD <num>, inspect ports with WHO, decode errors with ERR <code>, or log out with LOGO.',
    validInputs: 'LD <num>, WHO, ERR <code>, LOGO',
    example: 'ld 20',
  },
  'common.tn': {
    title: 'Terminal Number (TN)',
    description: 'CS 1000E large-system address in 4 space-separated numbers: Superloop (multiple of 4), Shelf (0-1), Card (1-10 physical, 0-15 virtual), Unit (0-31).',
    validInputs: '<loop> <shelf> <card> <unit> (Enter for all in print overlays)',
    example: '4 0 1 6',
  },
  'common.cust': {
    title: 'Customer Number (CUST)',
    description: 'Selects which customer partition owns this station, DN, or route.',
    validInputs: '0 (in this Acme lab)',
    example: '0',
  },
  'common.des': {
    title: 'Station Designation (DES)',
    description: 'Short alphanumeric label printed on reports and station blocks (1-6 characters). Mandatory when creating a new set.',
    validInputs: '1-6 uppercase/alphanumeric characters',
    example: 'JSMITH',
  },
  'common.dn': {
    title: 'Directory Number (DN)',
    description: 'Internal extension number (4 digits in this lab, e.g. 4100-4399).',
    validInputs: '4-digit DN (no prefix collision with shorter/longer DNs)',
    example: '4220',
  },
  'common.date': {
    title: 'Date Filter (DATE)',
    description: 'Optional date filter when printing TNB/DNB reports. Press Enter to skip.',
    validInputs: 'Enter to skip, or d mmm yyyy',
    example: '(Enter)',
  },
  'common.page': {
    title: 'Page Option (PAGE)',
    description: 'Optional pagination control for long printouts. Press Enter for continuous output.',
    validInputs: 'Enter to skip',
    example: '(Enter)',
  },
  'common.cden': {
    title: 'Card Density (CDEN)',
    description: 'Ports per card slot (4D for analog NT8D09, 8D for digital NT8D02). Prompted in LD 10, automatic in LD 11.',
    validInputs: '4D (default in LD 10), 8D, DD, SD',
    example: '4D',
  },
  'common.fdn': {
    title: 'Flexible Call Forward No Answer DN (FDN)',
    description: 'Destination extension (often voicemail pilot 5555) when an incoming call rings unanswered. Requires CLS FNA.',
    validInputs: 'Valid DN or Enter to keep/skip',
    example: '5555',
  },
  'common.hunt': {
    title: 'Hunt / Forward Busy DN (HUNT)',
    description: 'Destination extension when all appearances on the set are busy (often voicemail pilot 5555). Requires CLS HTA.',
    validInputs: 'Valid DN or Enter to keep/skip',
    example: '5555',
  },
  'common.ncos': {
    title: 'Network Class of Service (NCOS)',
    description: '0-99 index mapped via LD 87 NCTL to a Facility Restriction Level (FRL) controlling which trunk routes a caller may use.',
    validInputs: '0-99 (lab maps 0-7 -> FRL 0-7)',
    example: '5',
  },
  'common.tgar': {
    title: 'Trunk Group Access Restriction (TGAR)',
    description: '0-31 restriction group checked against route TARG lists on direct ACOD dialing (and ESN calls when ESN TGAR is YES).',
    validInputs: '0-31',
    example: '1',
  },
  'common.zone': {
    title: 'IP Bandwidth Zone (ZONE)',
    description: 'Assigns an IP phone to a configured LD 117 zone for codec and bandwidth management.',
    validInputs: 'Configured zone number (1 or 2 in this lab)',
    example: '1',
  },
  'ld10.req': {
    title: 'LD 10 Request (REQ:)',
    description: 'Selects the analog station operation. Supports abbreviations and ? to list valid choices.',
    validInputs: 'NEW [n], CHG, OUT [n], MOV, CPY [n], END',
    example: 'new',
  },
  'ld10.type': {
    title: 'LD 10 Set Type (TYPE:)',
    description: 'Analog line model. CS 1000 uses 500 for all standard analog/2500 sets.',
    validInputs: '500',
    example: '500',
  },
  'ld10.ftr': {
    title: 'Analog Feature Assignment (FTR)',
    description: 'Adds or removes analog features in a loop until bare Enter. Prefix a feature with X (e.g. XCFW) to delete it.',
    validInputs: 'CFW <len>, FDN <dn>, ADL <len> <num>, SCU <list>, X<feat>, or Enter to finish',
    example: 'FDN 5555',
  },
  'ld11.req': {
    title: 'LD 11 Request (REQ:)',
    description: 'Selects the digital/IP station operation. Supports ? for choices, ** to restart, and **** to exit.',
    validInputs: 'NEW, CHG, OUT, MOV, CPY <n>, CHGTYP, END (plus linked LD 20/32 verbs)',
    example: 'chg',
  },
  'ld11.type': {
    title: 'LD 11 Set Type (TYPE:)',
    description: 'Telephone model mnemonic. Digital sets include 2616, 3904, 2008; IP sets include 1120, 1140, 2004P2 (do not append E to 1140).',
    validInputs: '2616, 3904, 2008, 1120, 1140, 2004P2, etc.',
    example: '3904',
  },
  'ld11.echg': {
    title: 'Easy Change Mode (ECHG)',
    description: 'Enter YES to jump straight to an ITEM prompt for targeted edits; press Enter or NO to step sequentially through every prompt.',
    validInputs: 'YES, NO (or Enter for NO)',
    example: 'yes',
  },
  'ld11.item': {
    title: 'Easy Change Item (ITEM)',
    description: 'Enter any station prompt mnemonic followed by its new value. Repeats until bare Enter commits the change.',
    validInputs: 'KEY <n> <feat> ..., CLS <codes>, FDN <dn>, HUNT <dn>, DES <name>, NCOS <n>, or Enter to save',
    example: 'KEY 16 MWK 5555',
  },
  'ld11.cls': {
    title: 'Class of Service (CLS)',
    description: 'Space-separated capability/restriction mnemonics (e.g. UNR, MWA, FNA, HTA, HFA). Note: FWD is not valid; use a CFW key.',
    validInputs: 'One or more CLS mnemonics from the CLS Glossary, or Enter to keep',
    example: 'UNR MWA FNA HTA',
  },
  'ld11.key': {
    title: 'Programmable Key (KEY)',
    description: 'Assigns line or feature functions to key slots. Repeats until bare Enter. Use NUL (not NULL) to clear a key.',
    validInputs: '<keyNum> SCR|MCR <dn> | MWK <dn> | CFW <len> [target] | TRN | PRK | ADL <len> [num] | NUL',
    example: '0 SCR 4220',
  },
  'ld11.marp': {
    title: 'MARP Confirmation (MARP)',
    description: 'Every DN with multiple appearances has exactly one Multiple Appearance Redirection Prime (MARP). Answer YES to move MARP to this set.',
    validInputs: 'YES or NO',
    example: 'yes',
  },
  'ld11.cpnd': {
    title: 'Inline CPND Prompt (CPND)',
    description: 'Optional Calling Party Name Display entry right after adding a DN key. Type NEW to add a name or press Enter to skip.',
    validInputs: 'NEW or Enter to skip',
    example: 'new',
  },
  'ld11.totn': {
    title: 'Destination TN (TOTN)',
    description: 'Target Terminal Number when moving a physical station with MOV.',
    validInputs: '<loop> <shelf> <card> <unit> (free compatible port)',
    example: '4 0 2 5',
  },
  'ld11.cftn': {
    title: 'Copy-From Template TN (CFTN)',
    description: 'Existing Terminal Number whose configuration is cloned during CPY.',
    validInputs: 'Equipped <l s c u>',
    example: '4 0 1 1',
  },
  'ld11.newtyp': {
    title: 'New IP Set Model (NEWTYP)',
    description: 'Target IP telephone model when running CHGTYP.',
    validInputs: 'Valid IP set mnemonic (e.g. 1140)',
    example: '1140',
  },
  'ld20.req': {
    title: 'LD 20 Request (REQ:)',
    description: 'Selects read-only lookup command. Supports abbreviations and ? for choices.',
    validInputs: 'PRT, LUVU, LUU, LUC, LTN, LUDU, END',
    example: 'prt',
  },
  'ld20.type': {
    title: 'LD 20 Print Type (TYPE:)',
    description: 'Selects what report to print under PRT (e.g. TNB for terminal block, DNB for DN appearances, LUDN for unused DNs).',
    validInputs: 'TNB, DNB, LUDN, 500, 2616, 3904, 1140, 2000, BCS, etc.',
    example: 'tnb',
  },
  'ld21.req': {
    title: 'LD 21 Request (REQ:)',
    description: 'Read-only customer, route, and trunk member reports.',
    validInputs: 'PRT, LTM, END',
    example: 'prt',
  },
  'ld21.type': {
    title: 'LD 21 Print Type (TYPE:)',
    description: 'Selects RDB (route data block), CDB (all customer gates), or a single gate mnemonic.',
    validInputs: 'RDB, CDB, NET, FTR, TIM, RDR, LDN, etc.',
    example: 'rdb',
  },
  'ld22.req': {
    title: 'LD 22 Request (REQ)',
    description: 'System-level read-only queries (note: LD 22 REQ has no colon).',
    validInputs: 'PRT, ISS, ISSP, SLT, TID, END',
    example: 'issp',
  },
  'ld22.type': {
    title: 'LD 22 Print Type (TYPE)',
    description: 'Selects which configuration record to print under PRT.',
    validInputs: 'ADAN, PKG, CFN, CEQU, OVLY, PARM, PWD, VAS, AHST',
    example: 'adan tty',
  },
  'ld17.dlop': {
    title: 'Digital Loop (DLOP)',
    description: 'Defines a PRI digital loop (e.g. `16 PRI ESF`) without colliding with existing superloops.',
    validInputs: '<loop> PRI [ESF|SF] or Enter to skip',
    example: '16 PRI ESF',
  },
  'ld17.mg_card': {
    title: 'Media Gateway Card (MG_CARD, approx)',
    description: 'Equips a physical card in an empty shelf slot (1–10) or ties hardware to a PRI loop. Card code defaults to NT8D02.',
    validInputs: '<loop> <shelf> <card> [NT8D02|NT8D09|NT8D14|NT8D15] (or <card> [code] in Option 11C)',
    example: '4 0 5 NT8D02',
  },
  'ld95.req': {
    title: 'LD 95 Request (REQ)',
    description: 'Manages Calling Party Name Display (CPND) entries (no colon on LD 95 prompts).',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'chg',
  },
  'ld95.type': {
    title: 'LD 95 Type (TYPE)',
    description: 'Choose NAME to work with individual DN names or CPND for customer display settings.',
    validInputs: 'NAME, CPND',
    example: 'name',
  },
  'ld95.name': {
    title: 'CPND Name (NAME)',
    description: 'Caller display name formatted as First,Last (comma separates first and last name).',
    validInputs: 'First,Last (max 23 chars)',
    example: 'Carol,White',
  },
  'ld02.dot': {
    title: 'LD 2 Command (.)',
    description: 'Query or change system time and date.',
    validInputs: 'TTAD | STAD dd mm yyyy hh mm ss | ****',
    example: 'TTAD',
  },
  'ld30.dot': {
    title: 'LD 30 Command (.)',
    description: 'Check or test superloops and shelves.',
    validInputs: 'STAT [loop] | LOOP <loop> | DISL <loop> | ENLL <loop> | ****',
    example: 'STAT 4',
  },
  'ld32.dot': {
    title: 'LD 32 Maintenance Command (.)',
    description: 'Inspect and control physical cards/units and virtual TNs. Use **** to exit.',
    validInputs: 'STAT [l [s [c [u]]]] | LDIS <l s> | ENLU <l s c u> | DISU <l s c u> | ENLC <l s c> | DISC <l s c> | IDC <l s c> | IDU <l s c u>',
    example: 'LDIS 4 0',
  },
  'ld43.dot': {
    title: 'LD 43 Data Dump Command (.)',
    description: 'Run EDD to save working memory to persistent storage, or DAT to view database backup history.',
    validInputs: 'EDD | DAT | ****',
    example: 'EDD',
  },
  'ld48.dot': {
    title: 'LD 48 Link Diagnostic (.)',
    description: 'Query ELAN application link status.',
    validInputs: 'STAT ELAN | ****',
    example: 'STAT ELAN',
  },
  'ld60.dot': {
    title: 'LD 60 PRI Loop Diagnostic (.)',
    description: 'Inspect and toggle T1/E1 digital loops and B-channels. Disable the D-channel in LD 96 before DISL.',
    validInputs: 'STAT [loop [ch]] | ENLL <loop> | DISL <loop> | ENCH <l ch> | DSCH <l ch> | ****',
    example: 'STAT 12',
  },
  'ld80.dot': {
    title: 'LD 80 Call Trace (.)',
    description: 'Trace active calls by TN, customer+DN, or PRI channel.',
    validInputs: 'TRAC <l s c u> | TRAC <cust> <dn> | TRAD <loop> <ch> | ****',
    example: 'TRAC 4 0 1 0',
  },
  'ld96.dot': {
    title: 'LD 96 D-Channel Diagnostic (.)',
    description: 'Inspect, enable/disable, and establish/release ISDN D-channels.',
    validInputs: 'STAT DCH [n] | ENL DCH <n> | DIS DCH <n> | EST DCH <n> | RLS DCH <n> | ****',
    example: 'STAT DCH',
  },
  'ld117.prompt': {
    title: 'LD 117 OAM Prompt (=>)',
    description: 'Query IP stations, DN-to-IP mappings, and bandwidth zones. Type ? for help or **** to exit.',
    validInputs: 'STIP TN <l s c u> | PRT DNIP <dn> <cust> | PRT ZONE ALL | STAT IPMG | ****',
    example: 'STIP TN 96 0 0 3',
  },
  'ld18.req': {
    title: 'LD 18 Request (REQ)',
    description: 'Choose NEW, CHG, OUT, or PRT to manage System Speed Call lists (approx).',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'PRT',
  },
  'ld18.type': {
    title: 'Speed Call Type (TYPE)',
    description: 'Enter SSC for System Speed Call list administration.',
    validInputs: 'SSC',
    example: 'SSC',
  },
  'ld18.lsno': {
    title: 'List Number (LSNO)',
    description: '4-digit speed call list number (default seeded list is 0000).',
    validInputs: '0000-9999',
    example: '0000',
  },
  'ld18.entr': {
    title: 'Speed Call Entry (ENTR)',
    description: 'Enter <4-digit index> <dialed digits>, X<index> to remove, or Enter to finish.',
    validInputs: '<index> <digits> | X<index> | Enter',
    example: '0003 98005550199',
  },
  'ld23.req': {
    title: 'LD 23 Request (REQ:)',
    description: 'Create, change, print, or delete ACD pilot queues (approx prompts).',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'PRT',
  },
  'ld23.type': {
    title: 'ACD Block Type (TYPE:)',
    description: 'Enter ACD for Automatic Call Distribution queue configuration.',
    validInputs: 'ACD',
    example: 'ACD',
  },
  'ld23.acdn': {
    title: 'ACD Pilot DN (ACDN)',
    description: 'The pilot extension number callers dial to enter the ACD queue.',
    validInputs: '3-7 digit DN (seeded queue: 5000)',
    example: '5001',
  },
  'ld57.req': {
    title: 'LD 57 Request (REQ)',
    description: 'Administer Flexible Feature Codes (short dial codes mapped to features).',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'PRT',
  },
  'ld57.type': {
    title: 'FFC Block Type (TYPE)',
    description: 'Enter FFC for Flexible Feature Code administration.',
    validInputs: 'FFC',
    example: 'FFC',
  },
  'ld57.feat': {
    title: 'Feature Mnemonic (FEAT)',
    description: 'Feature to bind to a dial code (leave blank on PRT to print all).',
    validInputs: 'CFW, GHD, PRK, DND, MWA, PUA, RLT, SCU',
    example: 'PRK',
  },
  'ld57.code': {
    title: 'Feature Access Code (CODE)',
    description: '1-4 character dial sequence (*, #, 0-9).',
    validInputs: '1-4 chars of *, #, 0-9',
    example: '*75',
  },
  'ld81.req': {
    title: 'LD 81 Request (REQ)',
    description: 'List or count stations matching a set model, CLS flag, or key feature (approx).',
    validInputs: 'LST, CNT, END',
    example: 'CNT',
  },
  'ld81.feat': {
    title: 'Filter Feature / Type (FEAT)',
    description: 'Enter a set model (3904), CLS flag (HFA, MWA), or key feature (MWK, PRK).',
    validInputs: 'Set type, CLS token, or KEY mnemonic',
    example: 'HFA',
  },
  'ld83.req': {
    title: 'LD 83 Request (REQ)',
    description: 'List directory number appearances across the customer (approx).',
    validInputs: 'LST, PRT, END',
    example: 'LST',
  },
  'ld83.type': {
    title: 'Station Category Filter (TYPE)',
    description: 'Filter DN report by ALL, SL1 (digital), 500 (analog), or IP.',
    validInputs: 'ALL, SL1, 500, IP (Enter = ALL)',
    example: 'ALL',
  },
  'ld135.dot': {
    title: 'LD 135 Core Equipment (.)',
    description: 'Inspect Call Processor CPU, health, and memory.',
    validInputs: 'STAT CPU | STAT HEALTH | STAT MEM | ****',
    example: 'STAT CPU',
  },
  'ld137.dot': {
    title: 'LD 137 Core I/O (.)',
    description: 'Inspect core ELNK and host connectivity.',
    validInputs: 'STAT | STAT ELNK | STAT HOST | ****',
    example: 'STAT ELNK',
  },
};

/**
 * @typedef {Object} GlossaryEntry
 * @property {string} code
 * @property {string} opposite
 * @property {string} title
 * @property {string} desc
 * @property {string} [note]
 */

/** @type {GlossaryEntry[]} */
export const CLS_GLOSSARY = [
  { code: 'UNR', opposite: 'CTD/TLD/SRE/FRE', title: 'Unrestricted', desc: 'Allows internal, local, and long-distance external calling without CLS toll blocks.' },
  { code: 'CUN', opposite: 'CTD', title: 'Conditionally Unrestricted', desc: 'Allows full calling subject only to route/FRL rules.' },
  { code: 'CTD', opposite: 'UNR', title: 'Conditionally Toll Denied (Default)', desc: 'Permits internal and local calls while blocking standard toll/long-distance dialing.' },
  { code: 'TLD', opposite: 'UNR', title: 'Toll Denied', desc: 'Blocks long-distance/toll trunk dialing while allowing local calls.' },
  { code: 'SRE', opposite: 'UNR', title: 'Semi-Restricted', desc: 'Blocks direct outgoing trunk access; permits internal calls.' },
  { code: 'FRE', opposite: 'UNR', title: 'Fully Restricted (also FR1/FR2)', desc: 'Restricts station from outgoing external trunk calls.' },
  { code: 'HFA', opposite: 'HFD', title: 'Handsfree Allowed / Denied', desc: 'Enables speakerphone/handsfree operation (on M2616 uses key 15).' },
  { code: 'MWA', opposite: 'MWD', title: 'Message Waiting Allowed / Denied', desc: 'Permits the message-waiting lamp/indicator to light for voicemail.' },
  { code: 'FNA', opposite: 'FND', title: 'Forward No Answer Allowed / Denied', desc: 'Allows calls to forward to the FDN extension when unanswered.' },
  { code: 'HTA', opposite: 'HTD', title: 'Hunting Allowed / Denied', desc: 'Allows calls to hunt to the HUNT extension when busy.' },
  { code: 'FBA', opposite: 'FBD', title: 'Forward Busy Allowed / Denied', desc: 'Allows external/internal forwarding on busy.' },
  { code: 'PUA', opposite: 'PUD', title: 'Call Pickup Allowed / Denied', desc: 'Permits answering ringing phones in the same pickup group.' },
  { code: 'LNA', opposite: 'LND', title: 'Last Number Redial Allowed / Denied', desc: 'Allows redialing the last dialed external number.' },
  { code: 'MTA', opposite: 'MTD', title: 'Maintenance Telephone Allowed / Denied', desc: 'Allows a set to run special maintenance test functions (not Multi-Tenant).' },
  { code: 'DNDA', opposite: 'DNDD', title: 'Dialed Name Display Allowed / Denied', desc: 'Displays the called party CPND name while dialing (NOT Do-Not-Disturb).' },
  { code: 'CNDA', opposite: 'CNDD', title: 'Called-Party Name Display Allowed / Denied', desc: 'Shows name information of connected party.' },
  { code: 'WTA', opposite: 'WTD', title: 'Warning Tone Allowed / Denied', desc: 'Plays warning tones for camp-on or intrusion.' },
  { code: 'LPR', opposite: 'HPR', title: 'Low / High Priority Station', desc: 'Sets queue/override priority for the station.' },
  { code: 'TDD', opposite: 'ADD/DDS/NDD', title: 'Tandem Digit Display (also ADD, DDS, NDD)', desc: 'Controls how dialed digits appear on the phone display.' },
  { code: 'CFXA', opposite: 'CFXD', title: 'Forward to External DN Allowed / Denied', desc: 'Permits call forwarding destinations outside the switch.' },
  { code: 'CFTA', opposite: 'CFTD', title: 'Forward by Call Type Allowed / Denied', desc: 'Enables separate internal vs external forward targets (EFD/EHT).' },
  { code: 'XFA', opposite: 'XFD', title: 'Transfer Allowed / Denied (Analog)', desc: 'Permits hookswitch-flash call transfer on analog 500 sets.' },
  { code: 'DTN', opposite: 'DIP', title: 'Digitone / Dial Pulse (Analog)', desc: 'Selects DTMF touch-tone (DTN) vs rotary pulse (DIP) signaling on analog lines.' },
  { code: 'LPA', opposite: 'LPD', title: 'Message Waiting Lamp Allowed / Denied (Analog)', desc: 'Drives high-voltage message waiting lamp on analog sets.' },
  { code: 'GPUA', opposite: 'GPUD', title: 'Group Pickup Allowed / Denied', desc: 'Allows picking up calls ringing in another pickup group.' },
  { code: 'DPUA', opposite: 'DPUD', title: 'Directed Pickup Allowed / Denied', desc: 'Allows picking up a specific ringing extension.' },
];

/**
 * @type {Array<{ code: string, syntax: string, title: string, desc: string }>}
 */
export const KEY_GLOSSARY = [
  { code: 'SCR', syntax: 'KEY <n> SCR <dn>', title: 'Single Call Ringing', desc: 'Primary or secondary DN key that rings on incoming calls and holds one call at a time.' },
  { code: 'SCN', syntax: 'KEY <n> SCN <dn>', title: 'Single Call Non-Ringing', desc: 'Monitors/answers a shared DN without audible ringing.' },
  { code: 'MCR', syntax: 'KEY <n> MCR <dn>', title: 'Multiple Call Ringing', desc: 'Permits multiple simultaneous calls on the same DN key (must match arrangement across appearances).' },
  { code: 'MCN', syntax: 'KEY <n> MCN <dn>', title: 'Multiple Call Non-Ringing', desc: 'Multiple call appearance key without audible ringing.' },
  { code: 'MWK', syntax: 'KEY <n> MWK <vmDn>', title: 'Message Waiting Key', desc: 'One-button voicemail access key (cannot be key 00; soft-key 16 on 39xx/IP sets).' },
  { code: 'CFW', syntax: 'KEY <n> CFW <maxLen> [target]', title: 'Call Forward All Calls', desc: 'Activates/deactivates forwarding for all incoming calls (FWD is not a CLS code).' },
  { code: 'TRN', syntax: 'KEY <n> TRN', title: 'Call Transfer', desc: 'Transfers the active call to another internal or external number (soft-key 17 on 39xx/IP).' },
  { code: 'PRK', syntax: 'KEY <n> PRK', title: 'Call Park', desc: 'Parks an active call on a virtual orbit for retrieval from another phone (soft-key 21 on 39xx/IP).' },
  { code: 'ADL', syntax: 'KEY <n> ADL <maxLen> [digits]', title: 'Autodial', desc: 'Speed-dials a stored internal or external number with one press.' },
  { code: 'SCU', syntax: 'KEY <n> SCU <list>', title: 'Speed Call User', desc: 'Accesses a personal or user-editable speed-call list.' },
  { code: 'SCC', syntax: 'KEY <n> SCC <list>', title: 'Speed Call Controller', desc: 'Controls/edits a shared system or group speed-call list.' },
  { code: 'AO3', syntax: 'KEY <n> AO3', title: 'Add-On 3-Party Conference', desc: 'Bridges up to three parties into a local conference.' },
  { code: 'AO6', syntax: 'KEY <n> AO6', title: 'Add-On 6-Party Conference', desc: 'Bridges up to six parties into a conference (soft-key 18 on 39xx/IP).' },
  { code: 'RGA', syntax: 'KEY <n> RGA', title: 'Ring Again', desc: 'Requests a callback alert when a busy internal extension becomes idle.' },
  { code: 'PRS', syntax: 'KEY <n> PRS', title: 'Privacy Release', desc: 'Allows another appearance on a shared DN to bridge into the active call.' },
  { code: 'CHG', syntax: 'KEY <n> CHG', title: 'Charge Account / Force Charge', desc: 'Prompts for an account/charge code when placing calls.' },
  { code: 'CPN', syntax: 'KEY <n> CPN', title: 'Calling Party Number', desc: 'Toggles or reveals calling number/name information on the display.' },
  { code: 'RNP', syntax: 'KEY <n> RNP', title: 'Ring Number Pickup', desc: 'Picks up a ringing call inside your pickup group.' },
  { code: 'DPU', syntax: 'KEY <n> DPU', title: 'Directed Call Pickup', desc: 'Answers a specific ringing extension by dialing its DN.' },
  { code: 'GPU', syntax: 'KEY <n> GPU', title: 'Group Call Pickup', desc: 'Answers a call ringing in a designated pickup group.' },
  { code: 'CWT', syntax: 'KEY <n> CWT', title: 'Call Waiting', desc: 'Notifies and lets the user toggle to a waiting call.' },
  { code: 'MSB', syntax: 'KEY <n> MSB', title: 'Make Set Busy', desc: 'Marks the phone busy to incoming calls without going off-hook.' },
  { code: 'NRD', syntax: 'KEY <n> NRD', title: 'Last Number Redial', desc: 'Redials the most recently dialed external number.' },
  { code: 'ACD', syntax: 'KEY <n> ACD <dn> <posId>', title: 'Automatic Call Distribution', desc: 'Agent queue key for ACD login and call presentation.' },
  { code: 'HOT', syntax: 'KEY <n> HOT D <len> <dn>', title: 'Hot Line', desc: 'Automatically dials a preset target as soon as the handset goes off-hook.' },
  { code: 'NUL', syntax: 'KEY <n> NUL', title: 'Clear Key Assignment', desc: 'Clears a programmed key back to blank (always type NUL, not NULL -> SCH0362).' },
];

/**
 * Look up prompt documentation with smart fallbacks.
 * @param {string | undefined} explainKey
 * @param {number | undefined} overlayId
 * @param {string | undefined} promptName
 * @returns {PromptDoc | null}
 */
export function resolvePromptDoc(explainKey, overlayId, promptName) {
  if (explainKey && PROMPT_DOCS[explainKey]) {
    return PROMPT_DOCS[explainKey];
  }
  const cleanName = String(promptName || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (overlayId !== undefined && cleanName) {
    const ovlKey = `ld${overlayId}.${cleanName}`;
    if (PROMPT_DOCS[ovlKey]) return PROMPT_DOCS[ovlKey];
  }
  if (cleanName && PROMPT_DOCS[`common.${cleanName}`]) {
    return PROMPT_DOCS[`common.${cleanName}`];
  }
  return null;
}
