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
    title: 'Traffic, System Clock & Daylight Saving (TFC000)',
    summary: 'Inspects or sets the system date/time (`TTAD`, `STAD`), automatic Daylight Saving Time rules (`TDST`, `SDST ON|OFF`, `FWTM`, `BWTM`), and clock drift adjustment (`TDTA`, `SDTA`).',
    plainEnglish: 'The PBX’s wall clock and Daylight Saving schedule — check or set the clock shown on phones and configure automatic spring-forward / fall-back rules.',
    commonCommands: [
      { cmd: 'TTAD', desc: 'Print current system day, date, and time.' },
      { cmd: 'STAD dd mm yyyy hh mm ss', desc: 'Set system date and time.' },
      { cmd: 'TDST', desc: 'Print Daylight Saving status (SDST ON/OFF) and FWTM/BWTM transition rules.' },
      { cmd: 'SDST ON | OFF', desc: 'Enable or disable automatic Daylight Saving adjustments.' },
      { cmd: 'FWTM MAR 2 SUN 2', desc: 'Set spring-forward rule (month, week, day-of-week, hour).' },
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
  12: {
    title: 'Attendant Console Administration (ATT000, approx)',
    summary: 'Provisions, modifies, prints, and removes reception Attendant Consoles (`TYPE: 2250`, `1250`, `ATT`, `PWR`), attendant numbers (`ANUM`), and console feature keys.',
    plainEnglish: 'The front-desk switchboard editor — sets up heavy-duty receptionist consoles (M2250) with busy-verify, night-service, and time/date keys.',
    commonCommands: [
      { cmd: 'REQ: PRT / TYPE: 2250', desc: 'Print configured M2250 attendant consoles.' },
      { cmd: 'REQ: NEW / TYPE: 2250', desc: 'Provision a new attendant console on digital card ports.' },
      { cmd: 'REQ: CHG / TYPE: 2250', desc: 'Edit console designation, CLS, or feature keys (00–19).' },
    ],
  },
  14: {
    title: 'Trunk Administration (TRK000)',
    summary: 'Defines individual trunk circuits (T1 PRI ch 1–23, E1 PRI2 ch 1–30, or analog trunk card ports) and assigns them to routes via `RTMB`.',
    plainEnglish: 'Registers each individual outside phone line (T1 PRI, E1 PRI2, or analog trunk port) and plugs it into a Route group.',
    commonCommands: [
      { cmd: 'REQ: NEW', desc: 'Add a trunk member to a route (e.g. DID on PRI/PRI2 or COT on NT8D14).' },
      { cmd: 'REQ: CHG', desc: 'Update trunk class of service, NCOS, or route member.' },
      { cmd: 'REQ: OUT', desc: 'Remove a trunk circuit.' },
    ],
  },
  15: {
    title: 'Customer Data Block (CDB000)',
    summary: 'Creates and configures customer data blocks (`CUST 0..99`) and customer-wide feature gates (`NET_DATA`, `FTR_DATA`, `TIM_DATA`, `RDR_DATA`, `LDN_DATA`, `CDR_DATA`).',
    plainEnglish: 'Company-wide phone settings — create separate companies (CUST 1+) and control global options like Call Detail Recording (CDR_DATA), reception number (LDN), and timers.',
    commonCommands: [
      { cmd: 'REQ: NEW / TYPE: CDB', desc: 'Create a new Customer Data Block (e.g. CUST 1 for Multi-Customer labs).' },
      { cmd: 'REQ: CHG / TYPE: CDR_DATA', desc: 'Enable or disable Call Detail Recording (CDR, NEWF, ICDR, CLID, TRK).' },
      { cmd: 'REQ: CHG / TYPE: RDR_DATA', desc: 'Modify a customer feature gate.' },
    ],
  },
  16: {
    title: 'Route Data Block (RDB000)',
    summary: 'Configures trunk routes (`ROUT`), trunk types (`DID`, `COT`, `TIE`), `ISDN`/`DCH` linkage, direct access codes (`ACOD`), `TARG` restrictions, and per-route `CDR` logging.',
    plainEnglish: 'Creates groups ("Routes") of outside phone lines and defines how they talk to the phone company, who can dial them, and whether calls generate CDR records.',
    commonCommands: [
      { cmd: 'REQ CHG / TYPE RDB', desc: 'Modify route attributes such as ACOD, TARG, DCH, or CDR (YES/NO).' },
      { cmd: 'REQ NEW / TYPE RDB', desc: 'Create a new trunk route (T1 PRI, E1 PRI2, or analog).' },
    ],
  },
  17: {
    title: 'System Configuration Record (CFN000)',
    summary: 'Edits core system tables: TTY/CTY/DCH ports (`ADAN`), security/password rules (`PWD`), common equipment (`CEQU` for T1 `PRI`, E1 `PRI2`, and cards), and overlay timers (`OVLY`).',
    plainEnglish: 'System-level BIOS/hardware settings — add plug-in circuit cards, T1 PRI (23B+D) or E1 PRI2 (30B+D) spans, configure CDR/TTY ports, and adjust login lockout rules.',
    commonCommands: [
      { cmd: 'REQ CHG / TYPE ADAN', desc: 'Configure TTY/CTY ports and D-channels (**** saves at ADAN).' },
      { cmd: 'REQ CHG / TYPE PWD', desc: 'Review or change lockout threshold (FLTH) and login options.' },
      { cmd: 'REQ CHG / TYPE CEQU', desc: 'Add a T1 PRI or E1 PRI2 loop (e.g. DLOP 16 PRI2 CRC4) or MG_CARD.' },
    ],
  },
  18: {
    title: 'Speed Call & Group Hunt Lists (SSC000, approx)',
    summary: 'Creates, edits, or prints shared System Speed Call (`SSC`) lists and Group Hunt (`GHT`) member extension lists.',
    plainEnglish: 'Two shared lists in one tool: company speed-dial phonebooks (SSC) and team ring-group lists (GHT) where calls hunt across member extensions.',
    commonCommands: [
      { cmd: 'REQ PRT / TYPE SSC', desc: 'Print entries in a speed-call list (e.g. LSNO 0000).' },
      { cmd: 'REQ PRT / TYPE GHT', desc: 'Print extensions in a Group Hunt list (e.g. LSNO 0001).' },
      { cmd: 'REQ NEW / TYPE GHT', desc: 'Create a new Group Hunt list with Linear or Round-Robin hunting.' },
    ],
  },
  20: {
    title: 'Print Stations & Directory Numbers (PT0000)',
    summary: 'Read-only inspection of station terminal blocks (`TNB`), directory number appearances (`DNB`), consoles (`2250`/`ATT`), group hunts (`GHT`), unused DNs (`LUDN`), and free ports (`LUVU`/`LUU`).',
    plainEnglish: 'Your safe, read-only phone lookup tool — look up who owns an extension (DNB), view all settings on a phone (TNB), inspect consoles/hunt lists, or find free ports.',
    commonCommands: [
      { cmd: 'REQ: PRT / TYPE: TNB', desc: 'Print full station configuration for one TN, a card, or all sets.' },
      { cmd: 'REQ: PRT / TYPE: DNB', desc: 'Show every appearance and MARP owner for a directory number.' },
      { cmd: 'REQ: PRT / TYPE: LUDN', desc: 'List unassigned directory numbers in the numbering range.' },
      { cmd: 'REQ: PRT / TYPE: GHT', desc: 'Print Group Hunt list members.' },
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
  37: {
    title: 'Input/Output & TTY Diagnostics (IOD000)',
    summary: 'Checks status of serial TTY and network PTY ports (`STAT`, `STAT TTY`), enables/disables ports (`ENL TTY`, `DIS TTY`), and runs serial loopback tests (`TTY <n>`).',
    plainEnglish: 'Terminal-port health console — check which serial/SSH admin ports or CDR logging ports are enabled, bounce a stuck port, or run a character test.',
    commonCommands: [
      { cmd: 'STAT', desc: 'List all configured TTY/PTY ports and their ENBL/DSBL status.' },
      { cmd: 'ENL TTY <n>', desc: 'Enable a disabled TTY port (e.g. ENL TTY 1).' },
      { cmd: 'DIS TTY <n>', desc: 'Disable another TTY port (active port is protected by IOD004).' },
      { cmd: 'TTY <n>', desc: 'Run the serial character-pattern diagnostic on an SDI port.' },
    ],
  },
  45: {
    title: 'Background Signaling & Switching Diagnostics (BSD000)',
    summary: 'Inspects and runs background interloop signaling tests (`STAT`, `TEST`, `LOOP`, `AUD`) and toggles scheduled midnight signaling checks (`ENL`, `DIS`).',
    plainEnglish: 'Overnight self-test runner — checks that internal switch loops can talk to each other cleanly and lets you run or pause the background audit.',
    commonCommands: [
      { cmd: 'STAT', desc: 'Check BSD schedule state, loop counts, and last audit code.' },
      { cmd: 'TEST', desc: 'Run an interloop signaling test across configured superloops.' },
      { cmd: 'AUD', desc: 'Run a background signaling audit (prints AUD000 when clean).' },
      { cmd: 'ENL / DIS', desc: 'Enable or disable scheduled background signaling tests.' },
    ],
  },
  49: {
    title: 'Flexible Code Restriction & Digit Conversion (DGT000)',
    summary: 'Administers New Flexible Code Restriction (`TYPE FCR`) toll-block trees (`CRNO`) and Incoming DID Digit Conversion (`TYPE IDC`) mapping tables (`DCNO`).',
    plainEnglish: 'Two dialing filters in one tool: FCR blocks/allows specific prefixes (like blocking 1-900 or 011 international calls), and IDC rewrites incoming DID numbers into internal extensions.',
    commonCommands: [
      { cmd: 'REQ PRT / TYPE FCR', desc: 'Print code restriction trees (e.g. CRNO 1 blocking 1900/011).' },
      { cmd: 'REQ CHG / TYPE FCR', desc: 'Add DENY/ALOW/BYPS digit rules to a restriction tree.' },
      { cmd: 'REQ PRT / TYPE IDC', desc: 'Print incoming DID digit conversion mappings (e.g. DCNO 1).' },
      { cmd: 'REQ CHG / TYPE IDC', desc: 'Map an incoming DID string to an internal extension.' },
    ],
  },
  56: {
    title: 'Flexible Tones & Cadences (FTC000, approx)',
    summary: 'Configures localized tone/ringing cadence tables (`TYPE FTC`, `XTON`/`XCAD`) and Special Dial Tone After Dialed Digits (`TYPE DTAD`).',
    plainEnglish: 'Audio & ringtone settings — defines regional dial/busy tones (North American vs international) and triggers a second dial tone after dialing a prefix like 9.',
    commonCommands: [
      { cmd: 'REQ PRT / TYPE FTC', desc: 'Print Flexible Tone & Cadence tables (Table 0 is North America).' },
      { cmd: 'REQ PRT / TYPE DTAD', desc: 'Print digit prefixes that trigger a second dial tone.' },
      { cmd: 'REQ NEW / TYPE FTC', desc: 'Create a custom regional tone table (TABL 0–31).' },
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
  73: {
    title: 'Digital Trunk Interface & Clock Data (DDB000, approx)',
    summary: 'Configures PRI/DTI digital clock reference sources (`PREF`, `SREF`), alarm/slip thresholds (`RALM`, `LALM`, `SLIP`), and Media Gateway clock controllers (`TYPE PRI2` / `FEAT SYTI`).',
    plainEnglish: 'Timing & sync settings for T1/PRI trunks — tells the PBX which phone-company PRI line to sync its digital clock to so calls never crackle or drop from clock slips.',
    commonCommands: [
      { cmd: 'REQ PRT / TYPE DDB', desc: 'Print Primary/Secondary clock loops (PREF/SREF) and alarm thresholds.' },
      { cmd: 'REQ CHG / TYPE DDB', desc: 'Update PREF/SREF clock source or RALM/LALM/SLIP thresholds.' },
      { cmd: 'REQ PRT / TYPE PRI2', desc: 'Print Media Gateway clock controller (SYTI) slot and timers.' },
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
      { cmd: 'REQ LST / TYPE IP', desc: 'List one kind of phone only: SL1 (digital), 500 (analog) or IP.' },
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
    title: 'Save the Database: Data Dump (EDD000)',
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
    summary: 'Monitors and controls T1/E1 PRI loops, B-channels (`STAT`, `ENLL`, `DISL`, `ENCH`, `DSCH`), and Clock Controller sync (`SSCK`, `ENL CC`, `DIS CC`, `TRCK`). Note: D-channel must be down before `DISL`.',
    plainEnglish: 'Health monitor for the main digital phone-company line (PRI) and its timing clock. Shows alarms, all 23 voice channels, and clock lock status — always turn off the D-channel in LD 96 before disabling the loop.',
    commonCommands: [
      { cmd: 'STAT <loop>', desc: 'Display PRI loop alarm state and channel 01-24 status.' },
      { cmd: 'SSCK', desc: 'Check Clock Controller lock status (LOCKED vs FREE RUN).' },
      { cmd: 'TRCK PCK', desc: 'Track the Clock Controller to the Primary Reference (PREF).' },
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
      { cmd: 'REQ CHG / FEAT NCTL', desc: 'Give an NCOS another FRL. This changes every phone with that NCOS.' },
    ],
  },
  90: {
    title: 'ESN Network Translation Tables (ESN000)',
    summary: 'Translates dialed digits after `AC1` (`SPN`, `NPA`, `NXX`) to a Route List Index (`RLI`).',
    plainEnglish: 'Area-code & special-number directory — looks at the digits after 9 (like 911, 800, or 212) and decides which outside Route List should handle the call.',
    commonCommands: [
      { cmd: 'REQ PRT / FEAT NET', desc: 'Print SPN, NPA, or NXX translation entries under TRAN AC1.' },
      { cmd: 'REQ NEW / FEAT NET', desc: 'Send a new code to a route list (RLI).' },
      { cmd: 'REQ OUT / FEAT NET', desc: 'Remove a code.' },
    ],
  },
  93: {
    title: 'Multi-Tenant Service (MTS000, approx)',
    summary: 'Partitions one PBX across independent organizations/departments (`TYPE TEN`), controlling inter-tenant calling permissions (`ACCS`) and per-tenant reception (`ATDN`).',
    plainEnglish: 'Shared-building partitioner — lets two separate companies or departments share one PBX hardware chassis while controlling whether they are allowed to dial each other.',
    commonCommands: [
      { cmd: 'REQ PRT / TYPE TEN', desc: 'Print configured tenant partitions and their ACCS access lists.' },
      { cmd: 'REQ NEW / TYPE TEN', desc: 'Create a new tenant partition (1–511) with its own reception DN.' },
      { cmd: 'REQ CHG / TYPE TEN', desc: 'Update which tenants are allowed to call one another.' },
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
    title: 'D-Channel Diagnostics & Live Q.931 Trace (DCH000)',
    summary: 'Inspects and controls ISDN PRI D-channel links (`STAT/ENL/DIS/EST/RLS DCH`) and live incoming/outgoing Q.931 call message tracing (`ENL MSGI`, `ENL MSGO`, `STAT MON`, `PLOG DCH`).',
    plainEnglish: 'Controls the PRI signaling channel AND lets you watch live call-setup messages (SETUP, PROCEEDING, CONNECT, DISCONNECT + carrier cause codes) in real time.',
    commonCommands: [
      { cmd: 'STAT DCH', desc: 'Show operational and link state (OPER/DSBL, EST ACTV/RLS) for D-channels.' },
      { cmd: 'ENL MSGI <n> / ENL MSGO <n>', desc: 'Enable live incoming/outgoing Q.931 message tracing on D-channel n.' },
      { cmd: 'STAT MON', desc: 'Show active D-channel message traces and TTY/LOG output settings.' },
      { cmd: 'PLOG DCH <n>', desc: 'Print recent logged Q.931 trace frames for D-channel n.' },
      { cmd: 'DIS DCH <n> / EST DCH <n>', desc: 'Disable or re-establish a D-channel link.' },
    ],
  },
  97: {
    title: 'Superloop & Virtual Superloop Configuration',
    summary: 'Creates or prints virtual superloops (`SUPL Vxxx`) used to host IP telephones.',
    plainEnglish: 'Creates software-only "virtual racks" (like V096 or V100) so you have room to add network IP desk phones without installing physical copper cards.',
    commonCommands: [
      { cmd: 'REQ PRT / TYPE SUPL', desc: 'Print configured physical and virtual superloops.' },
      { cmd: 'REQ CHG / TYPE SUPL', desc: 'Add a virtual superloop: V and a free multiple of 4, such as V100.' },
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
    title: 'Core Common Equipment & Dual-CPU HA (CCED000)',
    summary: 'Monitors and controls redundant Active/Standby Call Processors (`STAT CPU`, `SCPU`/`SWACT` switchover, `SPLIT`/`JOIN` mode, `TEST CPU`, `STAT HEALTH`, `STAT MEM`, `MIDN`).',
    plainEnglish: 'System vitals & High Availability control — check both redundant PBX CPUs, perform a hitless active/standby failover (SCPU/SWACT), or split/rejoin the cores for maintenance.',
    commonCommands: [
      { cmd: 'STAT CPU', desc: 'Show Active and Standby CPU states, REDUNDANT/SPLIT mode, disk mirror, and health.' },
      { cmd: 'SCPU  (or SWACT)', desc: 'Perform hitless Call Processor switchover (CPU 0 <-> CPU 1) when REDUNDANT.' },
      { cmd: 'SPLIT / JOIN', desc: 'Isolate Standby CPU for maintenance (SPLIT) or resynchronize back to REDUNDANT (JOIN).' },
      { cmd: 'TEST CPU / MIDN', desc: 'Run CPU/HSPIPE self-test or execute midnight routine checks.' },
    ],
  },
  137: {
    title: 'Core I/O Diagnostics (CIOD000)',
    summary: 'Inspects core Ethernet/ELNK and host interfaces (`STAT`, `STAT ELNK`, `STAT HOST`).',
    plainEnglish: 'Checks the PBX’s core network adapters, terminal ports, and host signaling link.',
    commonCommands: [
      { cmd: 'STAT', desc: 'Overview of the core I/O and the terminal ports.' },
      { cmd: 'STAT ELNK', desc: 'Check core Ethernet link status.' },
      { cmd: 'STAT HOST', desc: 'Check the connection to the host.' },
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
    validInputs: 'ADMIN1, ADMIN2, USER1',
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
    title: 'LD 60 PRI Loop & Clock Diagnostic (.)',
    description: 'Inspect and toggle T1/E1 digital loops, B-channels, and Clock Controller sync. Disable the D-channel in LD 96 before DISL.',
    validInputs: 'STAT [loop [ch]] | SSCK | ENL CC | DIS CC | TRCK <PCK|SCLK|FRUN> | ENLL <loop> | DISL <loop> | ENCH <l ch> | DSCH <l ch> | ****',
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
  'ld10.totn': {
    title: 'New TN (TOTN)',
    description: 'The free port the set moves to.',
    validInputs: '<loop> <shelf> <card> <unit>',
    example: '4 0 3 5',
  },
  'ld10.cftn': {
    title: 'Copy From TN (CFTN)',
    description: 'The existing analog set used as the template for CPY.',
    validInputs: '<loop> <shelf> <card> <unit>',
    example: '4 0 3 0',
  },
  'ld10.echg': {
    title: 'Easy Change (ECHG)',
    description: 'YES jumps to ITEM so you change only what you name. NO or Enter walks through every prompt.',
    validInputs: 'YES, NO',
    example: 'yes',
  },
  'ld10.item': {
    title: 'Easy Change Item (ITEM)',
    description: 'One prompt name plus its new value. Repeats until a blank Enter, which commits the change.',
    validInputs: '<PROMPT> <value>, or Enter to finish',
    example: 'ftr cfw 4',
  },
  'ld11.proceed': {
    title: 'Confirm Type Change (PROCEED)',
    description: 'Confirms the CHGTYP conversion of an IP set.',
    validInputs: 'YES, NO',
    example: 'yes',
  },
  'ld14.req': {
    title: 'Trunk Request (REQ)',
    description: 'What to do with a trunk. NEW and OUT accept a count, so NEW 23 builds a whole T1 of B-channels.',
    validInputs: 'NEW, CHG, OUT, MOV, END',
    example: 'new',
  },
  'ld14.type': {
    title: 'Trunk Type (TYPE)',
    description: 'The kind of trunk. It should match TKTP on the route it joins.',
    validInputs: 'DID, COT, TIE, WAT',
    example: 'did',
  },
  'ld14.totn': {
    title: 'New Trunk TN (TOTN)',
    description: 'The free trunk port the member moves to.',
    validInputs: '<loop> <shelf> <card> <unit> or <loop> <ch>',
    example: '4 0 4 5',
  },
  'ld14.rtmb': {
    title: 'Route and Member (RTMB)',
    description: 'Ties this trunk to a route: route number, then member number within it. The route must already exist in LD 16.',
    validInputs: '<route> <member>',
    example: '2 1',
  },
  'ld14.cls': {
    title: 'Trunk Class of Service (CLS)',
    description: 'Restriction and dialing codes for the trunk, separated by spaces.',
    validInputs: 'UNR DTN, UNR DIP, ...',
    example: 'unr dtn',
  },
  'ld15.req': {
    title: 'Customer Data Request (REQ)',
    description: 'What to do with the customer data block. For daily work this is CHG.',
    validInputs: 'NEW, CHG, OUT, END',
    example: 'chg',
  },
  'ld15.type': {
    title: 'Customer Data Gate (TYPE)',
    description: 'Picks one group of customer settings, so you answer only those prompts. The first three unique letters are enough.',
    validInputs: 'NET_DATA, FTR_DATA, TIM_DATA, RDR_DATA, LDN_DATA, NIT_DATA, ... or CDB for all',
    example: 'ftr_data',
  },
  'ld16.req': {
    title: 'Route Request (REQ)',
    description: 'What to do with a trunk route. Print routes in LD 21.',
    validInputs: 'NEW, CHG, OUT, END',
    example: 'new',
  },
  'ld16.type': {
    title: 'Data Block Type (TYPE)',
    description: 'RDB is the route data block.',
    validInputs: 'RDB',
    example: 'rdb',
  },
  'ld16.rout': {
    title: 'Route Number (ROUT)',
    description: 'The route being built or changed. Trunk members point to it with RTMB in LD 14.',
    validInputs: 'Route number',
    example: '2',
  },
  'ld16.tktp': {
    title: 'Trunk Type (TKTP)',
    description: 'The kind of trunks the route carries. Its members in LD 14 should be the same type.',
    validInputs: 'DID, COT, TIE, WAT',
    example: 'tie',
  },
  'ld16.esn': {
    title: 'ESN Signaling (ESN)',
    description: 'Whether the route uses ESN signaling.',
    validInputs: 'YES, NO',
    example: 'yes',
  },
  'ld16.dtrk': {
    title: 'Digital Trunk Route (DTRK)',
    description: 'YES when the members are channels on a digital span; NO for analog trunk cards.',
    validInputs: 'YES, NO',
    example: 'no',
  },
  'ld16.dgtp': {
    title: 'Digital Trunk Type (DGTP)',
    description: 'The kind of digital span. Asked when DTRK is YES.',
    validInputs: 'PRI, ...',
    example: 'pri',
  },
  'ld16.isdn': {
    title: 'ISDN (ISDN)',
    description: 'Whether calls are signaled over an ISDN D-channel. A PRI route needs YES.',
    validInputs: 'YES, NO',
    example: 'yes',
  },
  'ld16.mode': {
    title: 'ISDN Mode (MODE)',
    description: 'PRA is the usual answer for a PRI to the public network.',
    validInputs: 'PRA',
    example: 'pra',
  },
  'ld16.dch': {
    title: 'D-Channel (DCH)',
    description: 'The D-channel that signals calls for this route. Check it in LD 96.',
    validInputs: 'D-channel number',
    example: '5',
  },
  'ld16.ifc': {
    title: 'Interface Type (IFC)',
    description: 'The protocol variant agreed with the far end. The value used in this lab is unverified.',
    validInputs: 'NI2 in this lab',
    example: 'ni2',
  },
  'ld16.icog': {
    title: 'Incoming / Outgoing (ICOG)',
    description: 'Direction of calls on the route. IAO allows both.',
    validInputs: 'IAO, ICT, OGT',
    example: 'iao',
  },
  'ld16.srch': {
    title: 'Trunk Search (SRCH)',
    description: 'How a free member is chosen. LIN is a linear search.',
    validInputs: 'LIN, RR',
    example: 'lin',
  },
  'ld16.trmb': {
    title: 'Tromboning (TRMB)',
    description: 'Whether a call that came in on this route may go back out on it.',
    validInputs: 'YES, NO',
    example: 'yes',
  },
  'ld16.acod': {
    title: 'Route Access Code (ACOD)',
    description: 'Digits that seize this route directly, mostly for testing. It is not the "dial 9" code, which is AC1 in LD 86, and must not equal it.',
    validInputs: 'Unused digits',
    example: '7002',
  },
  'ld16.targ': {
    title: 'Route Access Restriction (TARG)',
    description: 'List of TGAR values that may not dial this route directly. A phone whose TGAR is in the list is denied.',
    validInputs: 'One or more numbers',
    example: '1',
  },
  'ld16.cdr': {
    title: 'Call Records (CDR)',
    description: 'Whether calls on this route produce call detail records. Asked last when changing a route: leaving with **** here drops the whole change.',
    validInputs: 'YES, NO, or Enter to keep',
    example: 'yes',
  },
  'ld16.clen': {
    title: 'CLEN',
    description: 'Prompt seen in real route printouts; the lab stores the value but does not act on it.',
    validInputs: 'Number',
    example: '1',
  },
  'ld17.req': {
    title: 'Configuration Request (REQ)',
    description: 'LD 17 only changes the configuration record. Print it in LD 22.',
    validInputs: 'CHG, END',
    example: 'chg',
  },
  'ld17.type': {
    title: 'Configuration Gate (TYPE)',
    description: 'Picks the part of the system configuration to change.',
    validInputs: 'ADAN, PWD, PARM, CEQU, OVLY',
    example: 'pwd',
  },
  'ld17.adan': {
    title: 'Action Device and Number (ADAN)',
    description: 'Adds, changes or removes an I/O device: a terminal port or a D-channel. Careful: **** here saves the changes and exits.',
    validInputs: 'NEW, CHG or OUT, then TTY or DCH, then a number',
    example: 'new tty 3',
  },
  'ld17.ctyp': {
    title: 'Card Type (CTYP)',
    description: 'The hardware that carries the port.',
    validInputs: 'PTY and others',
    example: 'pty',
  },
  'ld17.port': {
    title: 'Port (PORT)',
    description: 'Port number on that hardware.',
    validInputs: 'Number',
    example: '1',
  },
  'ld17.dnum': {
    title: 'Device Number (DNUM)',
    description: 'Device number of the card.',
    validInputs: 'Number',
    example: '03',
  },
  'ld17.des': {
    title: 'Designator (DES)',
    description: 'Free-text label for the device.',
    validInputs: 'Short text',
    example: 'ELAN',
  },
  'ld17.flow': {
    title: 'Flow Control (FLOW)',
    description: 'Whether the port uses flow control.',
    validInputs: 'YES, NO',
    example: 'no',
  },
  'ld17.user': {
    title: 'Port User Classes (USER)',
    description: 'Decides what the port is for and which messages print on it. MTC and BUG ports receive alarms.',
    validInputs: 'MTC, BUG, SCH, TRF, ... separated by spaces',
    example: 'mtc bug sch',
  },
  'ld17.ttylog': {
    title: 'Port Log (TTYLOG)',
    description: 'Log file setting for the port.',
    validInputs: 'Number, or Enter to skip',
    example: '0',
  },
  'ld17.banr': {
    title: 'Login Banner (BANR)',
    description: 'Whether the security banner prints at login on this port.',
    validInputs: 'YES, NO',
    example: 'yes',
  },
  'ld17.loop': {
    title: 'D-Channel Loop (LOOP)',
    description: 'The PRI loop that carries this D-channel.',
    validInputs: 'Loop number',
    example: '12',
  },
  'ld17.flth': {
    title: 'Failed Login Threshold (FLTH)',
    description: 'Wrong passwords allowed before the port locks. Default 3.',
    validInputs: 'Number',
    example: '5',
  },
  'ld17.lock': {
    title: 'Lockout Time (LOCK)',
    description: 'Minutes a port stays locked. Default 60; this lab always unlocks after 60 seconds.',
    validInputs: 'Minutes',
    example: '60',
  },
  'ld17.lout': {
    title: 'Inactivity Logout (LOUT)',
    description: 'Minutes without input before the port logs itself out and drops an unfinished transaction. Default 20. In this lab 0 turns it off.',
    validInputs: 'Minutes',
    example: '20',
  },
  'ld17.bkgd': {
    title: 'Background Task (BKGD)',
    description: 'Overlay that runs by itself while nobody is using the overlay area.',
    validInputs: 'Overlay number',
    example: '044',
  },
  'ld17.todr': {
    title: 'Time of Day (TODR)',
    description: 'Hour setting for the daily routines.',
    validInputs: 'Hour',
    example: '02',
  },
  'ld17.drol': {
    title: 'Daily Routines (DROL)',
    description: 'Overlays that run once a day.',
    validInputs: 'Overlay numbers',
    example: '30 32',
  },
  'ld17.multiuser': {
    title: 'Multi-User Login (MULTI_USER)',
    description: 'Whether several technicians can be logged in at once.',
    validInputs: 'YES, NO',
    example: 'yes',
  },
  'ld17.parm': {
    title: 'System Parameters (PARM)',
    description: 'System-wide parameters, simplified to one free-text answer in this lab.',
    validInputs: 'Text, or Enter to skip',
    example: '',
  },
  'ld18.dnsz': {
    title: 'Entry Size (DNSZ)',
    description: 'Longest number an entry in the list may hold.',
    validInputs: 'Number of digits',
    example: '16',
  },
  'ld21.rout': {
    title: 'Route Number (ROUT)',
    description: 'The route to print, or whose members to list.',
    validInputs: 'Existing route number',
    example: '0',
  },
  'ld22.adan': {
    title: 'Device to Print (ADAN)',
    description: 'Which I/O device to print.',
    validInputs: 'TTY, DCH',
    example: 'tty',
  },
  'ld23.maxp': {
    title: 'Maximum Positions (MAXP)',
    description: 'Most agent positions the queue may have.',
    validInputs: 'Number',
    example: '12',
  },
  'ld23.ncfw': {
    title: 'Night Call Forward (NCFW)',
    description: 'Number that receives queue calls when the queue is in night service.',
    validInputs: 'DN, or Enter for none',
    example: '5555',
  },
  'ld86.req': {
    title: 'ESN Request (REQ)',
    description: 'What to do with the dial-plan tables. Unlike most data blocks, these also print from this overlay.',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'prt',
  },
  'ld86.feat': {
    title: 'ESN Table (FEAT)',
    description: 'ESN holds the access codes, RLB the route lists, DGT the digit manipulation tables.',
    validInputs: 'ESN, RLB, DGT',
    example: 'rlb',
  },
  'ld86.ac1': {
    title: 'Access Code 1 (AC1)',
    description: 'The code users dial for an outside line, usually 9. It is stripped before translation.',
    validInputs: 'Digits',
    example: '9',
  },
  'ld86.ac2': {
    title: 'Access Code 2 (AC2)',
    description: 'Optional second access code with its own translation tables.',
    validInputs: 'Digits, or Enter for none',
    example: '8',
  },
  'ld86.dltn': {
    title: 'Dial Tone (DLTN)',
    description: 'Whether the caller hears a second dial tone after the access code.',
    validInputs: 'YES, NO',
    example: 'no',
  },
  'ld86.tgar': {
    title: 'Check TGAR on ESN Calls (TGAR)',
    description: 'NO skips the TGAR/TARG check on access-code calls. YES applies it.',
    validInputs: 'YES, NO',
    example: 'no',
  },
  'ld86.rli': {
    title: 'Route List Index (RLI)',
    description: 'A numbered list of routes to try in order. LD 90 points dialed numbers at it.',
    validInputs: 'Number',
    example: '1',
  },
  'ld86.entr': {
    title: 'Route List Entry (ENTR)',
    description: 'Position in the list. Entry 0 is tried first.',
    validInputs: 'Number',
    example: '0',
  },
  'ld86.rout': {
    title: 'Route for This Entry (ROUT)',
    description: 'The route this entry uses.',
    validInputs: 'Route number',
    example: '0',
  },
  'ld86.frl': {
    title: 'Facility Restriction Level (FRL)',
    description: 'Lowest level that may use this entry. A caller with a lower FRL skips it, so a higher number is stricter.',
    validInputs: '0-7',
    example: '1',
  },
  'ld86.dmi': {
    title: 'Digit Manipulation Index (DMI)',
    description: 'Table that deletes or inserts digits before they are sent. 0 changes nothing.',
    validInputs: 'Number',
    example: '0',
  },
  'ld86.mfrl': {
    title: 'Minimum FRL (MFRL)',
    description: 'Minimum facility restriction level stored with the route list.',
    validInputs: '0-7',
    example: '7',
  },
  'ld86.del': {
    title: 'Digits to Delete (DEL)',
    description: 'How many leading digits are removed.',
    validInputs: 'Number',
    example: '1',
  },
  'ld86.inst': {
    title: 'Digits to Insert (INST)',
    description: 'Digits placed in front after the deletion.',
    validInputs: 'Digits',
    example: '1800',
  },
  'ld86.ctyp': {
    title: 'Call Type (CTYP)',
    description: 'Number type sent with the call. Enter keeps UKWN (unknown).',
    validInputs: 'UKWN and others',
    example: 'ukwn',
  },
  'ld87.req': {
    title: 'ESN Request (REQ)',
    description: 'What to do with the table chosen at FEAT.',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'chg',
  },
  'ld87.feat': {
    title: 'ESN Table (FEAT)',
    description: 'NCTL maps class of service to FRL. CDP is the coordinated dialing plan. FCAS is free calling area screening.',
    validInputs: 'CDP, NCTL, FCAS',
    example: 'nctl',
  },
  'ld87.frl': {
    title: 'Facility Restriction Level (FRL)',
    description: 'The level given to every phone with this NCOS. Higher reaches more routes.',
    validInputs: '0-7',
    example: '3',
  },
  'ld87.cdp': {
    title: 'Dialing Plan Entry (CDP)',
    description: 'Coordinated dialing plan entry, simplified in this lab.',
    validInputs: 'Digits',
    example: '',
  },
  'ld87.fcas': {
    title: 'Screening Entry (FCAS)',
    description: 'Free calling area screening entry, simplified in this lab.',
    validInputs: 'Digits',
    example: '',
  },
  'ld90.req': {
    title: 'Translation Request (REQ)',
    description: 'What to do with the dialed-number translation tables.',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'new',
  },
  'ld90.feat': {
    title: 'Table (FEAT)',
    description: 'NET is the network translation table.',
    validInputs: 'NET',
    example: 'net',
  },
  'ld90.tran': {
    title: 'Access Code Table (TRAN)',
    description: 'Which access code these numbers follow. AC1 is the "dial 9" table.',
    validInputs: 'AC1, AC2',
    example: 'ac1',
  },
  'ld90.type': {
    title: 'Number Type (TYPE)',
    description: 'NPA is an area code, NXX a local exchange, SPN any special number such as 911 or 011.',
    validInputs: 'NPA, NXX, SPN',
    example: 'spn',
  },
  'ld90.spn': {
    title: 'Special Number (SPN)',
    description: 'Leading digits to match after the access code.',
    validInputs: 'Digits',
    example: '411',
  },
  'ld90.npa': {
    title: 'Area Code (NPA)',
    description: 'Three-digit area code to route.',
    validInputs: '3 digits',
    example: '212',
  },
  'ld90.nxx': {
    title: 'Exchange Code (NXX)',
    description: 'Three-digit local exchange to route.',
    validInputs: '3 digits',
    example: '555',
  },
  'ld90.flen': {
    title: 'Number Length (FLEN)',
    description: 'How many digits to expect for this special number before the call is sent.',
    validInputs: 'Number',
    example: '3',
  },
  'ld90.inpl': {
    title: 'INPL',
    description: 'Setting stored with a special number. Real printouts show YES; its effect is not simulated.',
    validInputs: 'YES, NO',
    example: 'yes',
  },
  'ld90.rli': {
    title: 'Route List Index (RLI)',
    description: 'The LD 86 route list that carries these calls.',
    validInputs: 'Existing RLI',
    example: '1',
  },
  'ld90.sdrr': {
    title: 'SDRR',
    description: 'Shown as NONE in real printouts. The lab does not simulate it.',
    validInputs: 'Enter to skip',
    example: '',
  },
  'ld90.itei': {
    title: 'ITEI',
    description: 'Shown as NONE in real printouts. The lab does not simulate it.',
    validInputs: 'Enter to skip',
    example: '',
  },
  'ld95.dig': {
    title: 'Dialing Intercom Group (DIG)',
    description: 'Only for names inside a dial intercom group. Press Enter for normal extensions.',
    validInputs: 'Enter to skip',
    example: '',
  },
  'ld95.shrt': {
    title: 'Short Listing (SHRT)',
    description: 'YES prints one line per name; NO prints the full entry.',
    validInputs: 'YES, NO',
    example: 'yes',
  },
  'ld95.xpln': {
    title: 'Expected Name Length (XPLN)',
    description: 'Room reserved for the name. Enter uses the length of the name.',
    validInputs: 'Number, or Enter',
    example: '14',
  },
  'ld95.displayfmt': {
    title: 'Display Format (DISPLAY_FMT)',
    description: 'Order in which first and last name are shown.',
    validInputs: 'FIRST,LAST or LAST,FIRST',
    example: 'FIRST,LAST',
  },
  'ld97.req': {
    title: 'Superloop Request (REQ)',
    description: 'CHG adds or changes a superloop; PRT lists them.',
    validInputs: 'CHG, PRT, END',
    example: 'chg',
  },
  'ld97.type': {
    title: 'Data Type (TYPE)',
    description: 'SUPL is the superloop table.',
    validInputs: 'SUPL',
    example: 'supl',
  },
  'ld97.supl': {
    title: 'Superloop Number (SUPL)',
    description: 'Unused multiple of 4. Put V in front for a virtual superloop, which is where IP phones live.',
    validInputs: '0-252 in steps of 4, V for virtual',
    example: 'V100',
  },
  'ld18.req': {
    title: 'LD 18 Request (REQ)',
    description: 'Choose NEW, CHG, OUT, or PRT to manage System Speed Call (SSC) or Group Hunt (GHT) lists (approx).',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'PRT',
  },
  'ld18.type': {
    title: 'List Type (TYPE)',
    description: 'Enter SSC for System Speed Call lists or GHT for Group Hunt extension lists.',
    validInputs: 'SSC, GHT',
    example: 'GHT',
  },
  'ld18.lsno': {
    title: 'List Number (LSNO)',
    description: '4-digit list number (seeded SSC list: 0000; seeded GHT list: 0001).',
    validInputs: '0000-9999',
    example: '0001',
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
  'ld12.req': {
    title: 'LD 12 Request (REQ:)',
    description: 'Create, change, print, or delete reception Attendant Consoles (M2250/1250/ATT/PWR).',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'prt',
  },
  'ld12.type': {
    title: 'Console Type (TYPE:)',
    description: 'Select console hardware model: 2250 (standard M2250), 1250, ATT (all consoles on PRT), or PWR (auxiliary power TN).',
    validInputs: '2250, 1250, ATT, PWR',
    example: '2250',
  },
  'ld12.setn': {
    title: 'Secondary Console TN (SETN)',
    description: 'Optional second digital line-card port paired with an M2250 console.',
    validInputs: 'l s c u (or Enter to skip)',
    example: '4 0 2 9',
  },
  'ld12.anum': {
    title: 'Attendant Number (ANUM)',
    description: 'Unique attendant console ID (1–63) used to route operator calls.',
    validInputs: '1–63',
    example: '2',
  },
  'ld12.iadn': {
    title: 'Individual Attendant DN (IADN)',
    description: 'Direct extension number that rings this specific console.',
    validInputs: '3–7 digit DN (or Enter to skip)',
    example: '4001',
  },
  'ld12.cls': {
    title: 'Console Class of Service (CLS)',
    description: 'Space-separated console options (CNDA/DNDA caller display, ICDA/ABDA CDR, NITE night service).',
    validInputs: 'CNDA, CNDD, DNDA, DNDD, ICDA, ICDD, ABDA, ABDD, NITE',
    example: 'CNDA DNDA',
  },
  'ld12.key': {
    title: 'Console Feature Key (KEY)',
    description: 'Program keys 00–19 (e.g. 00 BVR, 02 DCW, 03 MTM, 04 MDT, or <n> NUL to clear). Press Enter when done.',
    validInputs: '<00-19> <BVR|BGN|DCW|MTM|MDT|EES|NITE|POSB|TRN|RGA|PRK|NUL>',
    example: '02 DCW',
  },
  'ld18.size': {
    title: 'Group Hunt Size (SIZE)',
    description: 'Maximum number of member extensions in this Group Hunt list (1–64).',
    validInputs: '1–64 (Enter for default 8)',
    example: '8',
  },
  'ld18.pldn': {
    title: 'Group Hunt Pilot DN (PLDN)',
    description: 'Pilot extension callers dial to hunt across the members in this GHT list.',
    validInputs: '3–7 digit DN (seeded list 0001 uses 4900)',
    example: '4901',
  },
  'ld18.htyp': {
    title: 'Hunting Order (HTYP)',
    description: 'LIN (Linear — always starts at slot 0) or RRB (Round-Robin — distributes evenly).',
    validInputs: 'LIN, RRB',
    example: 'RRB',
  },
  'ld18.stor': {
    title: 'Hunt Member Slot (STOR)',
    description: 'Assign a member extension with `<slot> <dn>`, remove with `X<slot>`, or press Enter to finish.',
    validInputs: '<0-63> <dn> | X<slot> | Enter',
    example: '3 4204',
  },
  'ld37.dot': {
    title: 'LD 37 I/O Diagnostic (.)',
    description: 'Inspect and control serial TTY and network PTY ports, or run a character test.',
    validInputs: 'STAT [TTY [n] | SDI | IOD] | ENL TTY <n> | DIS TTY <n> | TTY <n> | ****',
    example: 'STAT',
  },
  'ld45.dot': {
    title: 'LD 45 Background Signaling Diagnostic (.)',
    description: 'Inspect or run interloop signaling diagnostics and background audits.',
    validInputs: 'STAT [loop] | TEST [loop|ALL] | LOOP <loop> | AUD | ENL | DIS | ****',
    example: 'TEST',
  },
  'ld49.req': {
    title: 'LD 49 Request (REQ)',
    description: 'Create, change, print, or delete Flexible Code Restriction (FCR) or Incoming Digit Conversion (IDC) trees.',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'prt',
  },
  'ld49.type': {
    title: 'LD 49 Block Type (TYPE)',
    description: 'Choose FCR for outgoing number block/allow trees or IDC for incoming DID digit conversion.',
    validInputs: 'FCR, IDC',
    example: 'fcr',
  },
  'ld49.crno': {
    title: 'Code Restriction Tree Number (CRNO)',
    description: 'Tree number (0–254). On PRT, press Enter to print all trees (seeded: 0, 1, 2).',
    validInputs: '0–254 (or Enter on PRT)',
    example: '1',
  },
  'ld49.init': {
    title: 'Initial Tree Policy (INIT)',
    description: 'ALOW allows all numbers except DENY entries; DENY blocks all numbers except ALOW entries.',
    validInputs: 'ALOW, DENY',
    example: 'ALOW',
  },
  'ld49.code': {
    title: 'Digit Exception Rule (CODE)',
    description: 'Enter `DENY <digits>`, `ALOW <digits>`, `BYPS <digits>`, `X<digits>` to remove, or Enter to finish.',
    validInputs: 'DENY <digits> | ALOW <digits> | BYPS <digits> | X<digits> | Enter',
    example: 'DENY 1900',
  },
  'ld49.dcno': {
    title: 'Digit Conversion Tree Number (DCNO)',
    description: 'Incoming DID conversion tree number (0–254). On PRT, press Enter for all (seeded: 1).',
    validInputs: '0–254 (or Enter on PRT)',
    example: '1',
  },
  'ld49.sdid': {
    title: 'Supplemental DID (SDID)',
    description: 'Whether supplemental DID conversion applies to this tree (typically NO).',
    validInputs: 'YES, NO',
    example: 'NO',
  },
  'ld49.idgt': {
    title: 'Incoming Digits (IDGT)',
    description: 'Enter `<incomingDigits> <internalDn>` (or `<incomingDigits>` then `CDGT`, or `<incomingDigits> X` to delete). Press Enter to finish.',
    validInputs: '<incoming> <converted> | <incoming> X | Enter',
    example: '5550102 4202',
  },
  'ld49.cdgt': {
    title: 'Converted Digits (CDGT)',
    description: 'Internal destination DN that replaces the incoming DID digits, or X to delete the entry.',
    validInputs: '<digits> | X',
    example: '4202',
  },
  'ld56.req': {
    title: 'LD 56 Request (REQ)',
    description: 'Create, change, print, or delete Flexible Tone & Cadence (FTC) tables or DTAD second-dial-tone rules.',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'prt',
  },
  'ld56.type': {
    title: 'LD 56 Block Type (TYPE)',
    description: 'FTC configures regional tone/ringing cadence tables; DTAD triggers a second dial tone after specific digits.',
    validInputs: 'FTC, DTAD',
    example: 'ftc',
  },
  'ld56.tabl': {
    title: 'FTC Table Number (TABL)',
    description: 'Tone & cadence table index (0–31). Table 0 is North America default.',
    validInputs: '0–31 (or Enter on PRT)',
    example: '0',
  },
  'ld56.xton': {
    title: 'Tone Index (XTON)',
    description: 'Regional dial tone index (e.g. 4 = North America, 68 = South Africa, 175 = Germany).',
    validInputs: '0–255 (default 4)',
    example: '4',
  },
  'ld56.xcad': {
    title: 'Cadence Index (XCAD)',
    description: 'Cadence pattern index (0 = continuous dial tone).',
    validInputs: '0–255 (default 0)',
    example: '0',
  },
  'ld56.ddgt': {
    title: 'Dialed Digits (DDGT)',
    description: '1–5 digit prefix that triggers a second dial tone (e.g. 9). Press Enter to finish.',
    validInputs: '1–5 digits (or Enter to finish)',
    example: '9',
  },
  'ld56.tone': {
    title: 'Tone Source (TONE)',
    description: 'FTC source tone played after the DDGT prefix (SRC1–SRC8).',
    validInputs: 'SRC1–SRC8',
    example: 'SRC1',
  },
  'ld73.req': {
    title: 'LD 73 Request (REQ)',
    description: 'Print or change Digital Trunk Interface (DDB) and Clock Controller (PRI2 SYTI) settings.',
    validInputs: 'CHG, PRT, END',
    example: 'prt',
  },
  'ld73.type': {
    title: 'LD 73 Block Type (TYPE)',
    description: 'DDB configures primary/secondary clock loops and alarm thresholds; PRI2 configures Media Gateway clock controllers.',
    validInputs: 'DDB, PRI2',
    example: 'ddb',
  },
  'ld73.feat': {
    title: 'PRI2 Feature (FEAT)',
    description: 'Enter SYTI for System Timers & Media Gateway Clock Controller data.',
    validInputs: 'SYTI',
    example: 'syti',
  },
  'ld73.pref': {
    title: 'Primary Clock Reference (PREF)',
    description: 'Digital PRI loop number providing the Primary clock reference (seeded: 12), or X to clear.',
    validInputs: '<PRI loop> | X | Enter',
    example: '12',
  },
  'ld73.sref': {
    title: 'Secondary Clock Reference (SREF)',
    description: 'Backup PRI loop number for clock sync, or X to clear.',
    validInputs: '<PRI loop> | X | Enter',
    example: '16',
  },
  'ld73.ralm': {
    title: 'Remote (Yellow) Alarm Threshold (RALM)',
    description: '24-hour yellow alarm threshold count before manual restore is required (1–255).',
    validInputs: '1–255',
    example: '10',
  },
  'ld73.lalm': {
    title: 'Local (Red) Alarm Threshold (LALM)',
    description: 'Local red alarm threshold count (1–255).',
    validInputs: '1–255',
    example: '10',
  },
  'ld73.slip': {
    title: 'Clock Slip Threshold (SLIP)',
    description: 'Maximum clock slips allowed before switching reference or raising an alarm (1–255).',
    validInputs: '1–255',
    example: '255',
  },
  'ld73.mgclk': {
    title: 'Media Gateway Clock Slot (MGCLK)',
    description: 'Superloop, shelf, and card slot hosting the UDT clock controller daughterboard.',
    validInputs: '<loop> <shelf> <card>',
    example: '4 0 1',
  },
  'ld73.ccgd': {
    title: 'Clock Controller Guard Time (CCGD)',
    description: 'Minutes to wait before switching back from free-run (0–60).',
    validInputs: '0–60',
    example: '15',
  },
  'ld73.ccar': {
    title: 'Clock Controller Audit Rate (CCAR)',
    description: 'Minutes between automatic clock-controller health checks (0–60).',
    validInputs: '0–60',
    example: '15',
  },
  'ld93.req': {
    title: 'LD 93 Request (REQ)',
    description: 'Create, change, print, or delete Multi-Tenant Service (TEN) partitions.',
    validInputs: 'NEW, CHG, OUT, PRT, END',
    example: 'prt',
  },
  'ld93.type': {
    title: 'LD 93 Block Type (TYPE)',
    description: 'Enter TEN to manage tenant partitions.',
    validInputs: 'TEN',
    example: 'ten',
  },
  'ld93.ten': {
    title: 'Tenant Number (TEN)',
    description: 'Tenant partition ID (1–511). On PRT, press Enter to list all tenants (seeded: 1, 2).',
    validInputs: '1–511 (or Enter on PRT)',
    example: '1',
  },
  'ld93.atdn': {
    title: 'Tenant Attendant DN (ATDN)',
    description: 'Reception/operator extension for calls dialed to 0 inside this tenant.',
    validInputs: '3–7 digit DN (or Enter to skip)',
    example: '4200',
  },
  'ld93.accs': {
    title: 'Tenant Access List (ACCS)',
    description: 'Space-separated tenant numbers that this tenant is permitted to call.',
    validInputs: 'Space-separated tenant IDs (e.g. 1 2)',
    example: '1 2',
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
