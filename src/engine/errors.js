// @ts-check

/**
 * Error and system message table.
 * All explanatory text is written fresh in our own words.
 *
 * @typedef {Object} ErrorInfo
 * @property {string} code
 * @property {string} shortText
 * @property {string} explanation
 * @property {string} tip
 * @property {'capture' | 'ntp' | 'approx'} fidelity
 */

/** @type {Record<string, ErrorInfo>} */
export const ERRORS = {
  OVL000: {
    code: 'OVL000',
    shortText: 'Overlay area idle and ready at loader prompt.',
    explanation: 'Returned when you press Enter at ">" or abort an overlay back to the loader.',
    tip: 'Enter an overlay such as LD 20, LD 11, or type LOGO to log out.',
    fidelity: 'capture',
  },
  OVL003: {
    code: 'OVL003',
    shortText: 'Requested overlay program is not loaded on this system.',
    explanation: 'The overlay number you asked to load is not included in this practice lab build yet.',
    tip: 'Check the phase list or try an implemented overlay.',
    fidelity: 'ntp',
  },
  OVL013: {
    code: 'OVL013',
    shortText: 'Unrecognized loader command.',
    explanation: 'The command typed at the ">" prompt is not valid here.',
    tip: 'Valid loader commands include LD <num>, WHO, ERR <code>, and LOGO.',
    fidelity: 'ntp',
  },
  OVL309: {
    code: 'OVL309',
    shortText: 'Overlay is not permitted for your account privilege level.',
    explanation: 'Your current login account is not allowed to use the requested overlay. In this lab USER1 may only load the print overlays; that list is a lab choice.',
    tip: 'Log out with LOGO and log in as ADMIN1 if you need to make the change.',
    fidelity: 'ntp',
  },
  OVL400: {
    code: 'OVL400',
    shortText: 'Terminal port is locked out after failed login attempts.',
    explanation: 'Too many incorrect passwords were entered on this TTY port (default threshold: 3). On a real system this locks for 60 minutes; this lab uses 60 seconds.',
    tip: 'Wait 60 seconds or click "Clear Lock" in the toolbar.',
    fidelity: 'approx',
  },
  OVL428: {
    code: 'OVL428',
    shortText: 'Invalid login name or password.',
    explanation: 'The account name and password combination did not match any configured account.',
    tip: 'Default lab credentials are ADMIN1, ADMIN2 or USER1, all with password 0000.',
    fidelity: 'capture',
  },
  OVL429: {
    code: 'OVL429',
    shortText: 'Overlay conflict with another active terminal.',
    explanation: 'Another logged-in user already has a conflicting overlay loaded. The lab only blocks the same overlay number.',
    tip: 'Run WHO to see who has it, then wait for them to finish.',
    fidelity: 'ntp',
  },
  SCH0099: {
    code: 'SCH0099',
    shortText: 'Input does not match a valid response for this prompt.',
    explanation: 'The response at a colon prompt was unknown, out of range, or an ambiguous abbreviation.',
    tip: 'Type "?" at any colon prompt to list valid choices.',
    fidelity: 'ntp',
  },
  SCH0100: {
    code: 'SCH0100',
    shortText: 'Wrong number of fields entered.',
    explanation: 'Expected a different number of space-separated values (for example, L S C U requires 4 numbers).',
    tip: 'Check the expected field count in the prompt guide.',
    fidelity: 'ntp',
  },
  SCH0101: {
    code: 'SCH0101',
    shortText: 'Unrecognized mnemonic input.',
    explanation: 'The entered keyword does not match any valid option for this prompt.',
    tip: 'Verify the exact spelling of the option or press Enter for default if optional.',
    fidelity: 'ntp',
  },
  SCH0105: {
    code: 'SCH0105',
    shortText: 'Invalid parameter or syntax in OAM command.',
    explanation: 'LD 117 could not parse the command arguments.',
    tip: 'Type "?" at the "=>" prompt to inspect supported commands.',
    fidelity: 'ntp',
  },
  SCH0121: {
    code: 'SCH0121',
    shortText: 'Loop number is not a valid superloop multiple.',
    explanation: 'CS 1000E superloop numbers must be multiples of 4 (0, 4, 8, ... 252).',
    tip: 'Use a valid superloop such as 4 or 96.',
    fidelity: 'ntp',
  },
  SCH0122: {
    code: 'SCH0122',
    shortText: 'Loop number out of valid range.',
    explanation: 'Superloop numbers range from 0 to 252.',
    tip: 'Check the Inspect tab for configured loops.',
    fidelity: 'ntp',
  },
  SCH0123: {
    code: 'SCH0123',
    shortText: 'Shelf number out of valid range.',
    explanation: 'On a CS 1000E Media Gateway superloop, valid shelves are 0 or 1.',
    tip: 'Use shelf 0 for the primary gateway shelf.',
    fidelity: 'ntp',
  },
  SCH0124: {
    code: 'SCH0124',
    shortText: 'Card slot number out of range.',
    explanation: 'Physical line/trunk cards sit in slots 1 through 10 (slot 0 is not a line card slot). Virtual superloops use cards 0 through 15.',
    tip: 'Check card slots in the Inspect hardware tree.',
    fidelity: 'ntp',
  },
  SCH0125: {
    code: 'SCH0125',
    shortText: 'Unit number out of range.',
    explanation: 'Terminal units range from 0 to 31 (or 1 to 24 for PRI channels).',
    tip: 'Enter a unit between 0 and 31.',
    fidelity: 'ntp',
  },
  SCH0126: {
    code: 'SCH0126',
    shortText: 'Station type conflicts with existing circuit card.',
    explanation: 'For example, trying to add an analog 500 set on a digital NT8D02 card or vice versa.',
    tip: 'Match the set type to the card kind (NT8D02 = digital, NT8D09 = analog).',
    fidelity: 'ntp',
  },
  SCH0127: {
    code: 'SCH0127',
    shortText: 'Terminal already exists at this TN.',
    explanation: 'You attempted NEW on a Terminal Number that already has a configured station or trunk.',
    tip: 'Use CHG to edit the existing TN or query unused ports with LD 20 LUVU.',
    fidelity: 'ntp',
  },
  SCH0128: {
    code: 'SCH0128',
    shortText: 'No terminal configured at this TN.',
    explanation: 'You attempted CHG, OUT, MOV, or PRT on an unequipped Terminal Number.',
    tip: 'Verify the TN with LD 20 or the Inspect tab.',
    fidelity: 'ntp',
  },
  SCH0130: {
    code: 'SCH0130',
    shortText: 'Entered TYPE does not match the phone configured on this TN.',
    explanation: 'When changing or removing a set, TYPE must match the existing hardware model.',
    tip: 'Print the TN first in LD 20 to verify its TYPE.',
    fidelity: 'ntp',
  },
  SCH0152: {
    code: 'SCH0152',
    shortText: 'Customer data block does not exist.',
    explanation: 'The specified CUST number is not configured.',
    tip: 'Use CUST 0 in this lab environment.',
    fidelity: 'ntp',
  },
  SCH0181: {
    code: 'SCH0181',
    shortText: 'Directory number already exists.',
    explanation: 'The DN is already assigned elsewhere where a unique DN is required.',
    tip: 'Use LD 20 PRT TYPE LUDN to find free extensions.',
    fidelity: 'ntp',
  },
  SCH0182: {
    code: 'SCH0182',
    shortText: 'Directory number conflicts with an existing number.',
    explanation: 'The DN clashes with another configured number or feature.',
    tip: 'Pick an unused DN.',
    fidelity: 'ntp',
  },
  SCH0183: {
    code: 'SCH0183',
    shortText: 'A shorter prefix DN already exists.',
    explanation: 'Because the switch dials digit-by-digit, having both DN 42 and DN 4200 is ambiguous.',
    tip: 'Keep DNs at consistent 4-digit lengths.',
    fidelity: 'ntp',
  },
  SCH0185: {
    code: 'SCH0185',
    shortText: 'A longer DN starting with these digits already exists.',
    explanation: 'Assigning a shorter DN would shadow existing longer extensions.',
    tip: 'Choose an unused 4-digit extension.',
    fidelity: 'ntp',
  },
  SCH0187: {
    code: 'SCH0187',
    shortText: 'DN call arrangement conflicts with existing appearances.',
    explanation: 'All appearances of the same DN must use the same ringing family (SCR/SCN vs MCR/MCN).',
    tip: 'Match SCR or MCR to the existing appearances of that DN.',
    fidelity: 'ntp',
  },
  SCH0231: {
    code: 'SCH0231',
    shortText: 'Directory number does not exist.',
    explanation: 'No configured station has the requested DN.',
    tip: 'Verify the DN in the Inspect tab or LD 20.',
    fidelity: 'ntp',
  },
  SCH0274: {
    code: 'SCH0274',
    shortText: 'Blank input is not permitted at this prompt.',
    explanation: 'This field is mandatory and cannot be skipped with Enter.',
    tip: 'Provide a valid value or type ** to cancel the transaction.',
    fidelity: 'ntp',
  },
  SCH0345: {
    code: 'SCH0345',
    shortText: 'Class of service code is not allowed for this set type.',
    explanation: 'Some CLS flags only apply to specific terminal families (e.g. DTN/DIP for analog).',
    tip: 'Check the CLS glossary for codes supported on this set.',
    fidelity: 'ntp',
  },
  SCH0361: {
    code: 'SCH0361',
    shortText: 'Key number is invalid for this telephone model.',
    explanation: 'For example, M3904 rejects keys 12-15, and M2616 only has keys 00-15 without an add-on.',
    tip: 'Check the valid key range for this set model.',
    fidelity: 'ntp',
  },
  SCH0362: {
    code: 'SCH0362',
    shortText: 'Unrecognized key feature mnemonic.',
    explanation: 'The feature keyword after the key number was not recognized (note: use NUL to clear a key, not NULL).',
    tip: 'Common key features: SCR, MCR, TRN, PRK, CFW, MWK, ADL, NUL.',
    fidelity: 'capture',
  },
  SCH0387: {
    code: 'SCH0387',
    shortText: 'Enter YES or NO.',
    explanation: 'This prompt expects YES or NO.',
    tip: 'Type YES or NO.',
    fidelity: 'ntp',
  },
  SCH0461: {
    code: 'SCH0461',
    shortText: 'Key number out of range.',
    explanation: 'Key index exceeds the maximum keys supported by this terminal.',
    tip: 'Use a key number within the set model limit.',
    fidelity: 'ntp',
  },
  SCH0600: {
    code: 'SCH0600',
    shortText: 'Illegal input character.',
    explanation: 'The value contained characters not allowed at this prompt.',
    tip: 'Use valid alphanumeric or numeric characters only.',
    fidelity: 'capture',
  },
  SCH0617: {
    code: 'SCH0617',
    shortText: 'DES (designation) is mandatory when creating a new set.',
    explanation: 'On NEW, a 1-6 character station designation must be supplied.',
    tip: 'Enter a short name such as JSMITH or LOBBY.',
    fidelity: 'ntp',
  },
  SCH0655: {
    code: 'SCH0655',
    shortText: 'MWK cannot be placed on key 00.',
    explanation: 'Key 00 is reserved for the primary line or feature, not Message Waiting Key.',
    tip: 'Assign MWK to key 16 on 39xx/IP sets or another programmable key on 2616.',
    fidelity: 'ntp',
  },
  SCH0659: {
    code: 'SCH0659',
    shortText: 'MWK key is already defined on this set.',
    explanation: 'Only one Message Waiting Key can be configured per telephone.',
    tip: 'Clear the existing MWK key with NUL before moving it.',
    fidelity: 'ntp',
  },
  SCH1510: {
    code: 'SCH1510',
    shortText: 'Invalid Class of Service (CLS) token.',
    explanation: 'One or more CLS mnemonics were invalid (note: FWD is not a CLS code; forwarding uses CFW key).',
    tip: 'Check the CLS glossary in the Explain tab.',
    fidelity: 'ntp',
  },
  SCH1550: {
    code: 'SCH1550',
    shortText: 'IP Zone is not configured.',
    explanation: 'The specified ZONE number has not been created in LD 117.',
    tip: 'Use Zone 1 or 2, or define the zone in LD 117.',
    fidelity: 'ntp',
  },
  SCH1966: {
    code: 'SCH1966',
    shortText: 'IP sets must be placed on a virtual superloop.',
    explanation: 'IP terminals cannot use physical NT8D02/NT8D09 line card slots.',
    tip: 'Use virtual superloop 096 (e.g. 096 0 00 04).',
    fidelity: 'ntp',
  },
  SCH1967: {
    code: 'SCH1967',
    shortText: 'Only IP sets are permitted on a virtual superloop.',
    explanation: 'Traditional digital sets (2616, 3904) cannot be built on virtual TNs.',
    tip: 'Use a physical superloop such as 004 for digital/analog sets.',
    fidelity: 'ntp',
  },
  SCH1968: {
    code: 'SCH1968',
    shortText: 'Key 00 must be a DN key on an IP telephone.',
    explanation: 'IP sets require a directory number key (e.g. SCR/MCR) on key 00.',
    tip: 'Program KEY 00 SCR <dn> first.',
    fidelity: 'ntp',
  },
  SCH2102: {
    code: 'SCH2102',
    shortText: 'CPND customer block does not exist.',
    explanation: 'Calling Party Name Display is not initialized for this customer.',
    tip: 'Use CUST 0.',
    fidelity: 'ntp',
  },
  SCH2105: {
    code: 'SCH2105',
    shortText: 'CPND customer block already exists.',
    explanation: 'A CPND block is already defined for this customer.',
    tip: 'Use CHG instead of NEW.',
    fidelity: 'ntp',
  },
  SCH2115: {
    code: 'SCH2115',
    shortText: 'CPND name entry does not exist for this DN.',
    explanation: 'No Calling Party Name is recorded for the given DN.',
    tip: 'Use NEW in LD 95 to add a name.',
    fidelity: 'ntp',
  },
  SCH2116: {
    code: 'SCH2116',
    shortText: 'CPND name entry already exists for this DN.',
    explanation: 'This DN already has a name in the CPND table.',
    tip: 'Use CHG in LD 95 to update it.',
    fidelity: 'ntp',
  },
  SCH5524: {
    code: 'SCH5524',
    shortText: 'MARP moved to a new Terminal Number.',
    explanation: 'Informational notice showing which TN now holds Multiple Appearance Redirection Prime.',
    tip: 'No action needed unless you want MARP on a different appearance.',
    fidelity: 'capture',
  },
  SCH5525: {
    code: 'SCH5525',
    shortText: 'Copy completed; new sets own MARP for their new DNs.',
    explanation: 'Informational confirmation after a CPY operation.',
    tip: 'Remember to save with LD 43 EDD when finished.',
    fidelity: 'capture',
  },
  SCH5526: {
    code: 'SCH5526',
    shortText: 'Warning: missing or duplicate MARP for a DN.',
    explanation: 'Every shared DN should have exactly one MARP appearance.',
    tip: 'Inspect the DN appearances and ensure one has MARP.',
    fidelity: 'ntp',
  },
  NPR001: {
    code: 'NPR001',
    shortText: 'Illegal character in maintenance command.',
    explanation: 'LD 32 encountered an unexpected character.',
    tip: 'Use numeric TN values without punctuation.',
    fidelity: 'ntp',
  },
  NPR002: {
    code: 'NPR002',
    shortText: 'Wrong number of parameters.',
    explanation: 'The LD 32 command received too few or too many arguments.',
    tip: 'Check whether the command expects L, L S, L S C, or L S C U.',
    fidelity: 'ntp',
  },
  NPR003: {
    code: 'NPR003',
    shortText: 'Unrecognized LD 32 command.',
    explanation: 'The command verb is not valid in LD 32.',
    tip: 'Common commands: STAT, DISU, ENLU, DISC, ENLC, IDC, IDU, LDIS.',
    fidelity: 'ntp',
  },
  NPR047: {
    code: 'NPR047',
    shortText: 'Command not valid on a virtual TN.',
    explanation: 'Virtual superloop TNs only support STAT, DISU, ENLU, and IDU.',
    tip: 'Use STAT or DISU/ENLU with the full virtual TN.',
    fidelity: 'ntp',
  },
  NPR048: {
    code: 'NPR048',
    shortText: 'IDU failed because the IP set is unregistered.',
    explanation: 'Hardware/firmware ID cannot be read while the IP phone is offline.',
    tip: 'Register the IP phone in the Inspect panel first.',
    fidelity: 'ntp',
  },
  NPR301: {
    code: 'NPR301',
    shortText: 'Loop is a DTI/PRI digital trunk loop.',
    explanation: 'Digital trunk loops are diagnosed in LD 60 rather than LD 32.',
    tip: 'Exit LD 32 and run LD 60.',
    fidelity: 'capture',
  },
  NPR302: {
    code: 'NPR302',
    shortText: 'Loop is a conference loop.',
    explanation: 'Conference loops do not carry line/trunk TNs.',
    tip: 'Target a line/trunk superloop instead.',
    fidelity: 'ntp',
  },
  NPR503: {
    code: 'NPR503',
    shortText: 'No IDU response within 2 seconds.',
    explanation: 'The physical phone is unplugged or not responding to polling.',
    tip: 'Verify unit status and physical connection.',
    fidelity: 'ntp',
  },
  NWS002: {
    code: 'NWS002',
    shortText: 'END entered with no active diagnostic test.',
    explanation: 'No continuous loop/shelf test is currently running in LD 30.',
    tip: 'Use **** to exit LD 30.',
    fidelity: 'ntp',
  },
  PRI010: {
    code: 'PRI010',
    shortText: 'Cannot disable PRI loop while its D-channel is enabled.',
    explanation: 'Disable or release the D-channel in LD 96 before disabling the loop in LD 60.',
    tip: 'Run LD 96 -> DIS DCH <n>, then return to LD 60.',
    fidelity: 'ntp',
  },
  IOD004: {
    code: 'IOD004',
    shortText: 'Cannot disable the active console TTY port.',
    explanation: 'LD 37 blocks DIS TTY on the terminal port you are currently logged in on so you do not lock yourself out.',
    tip: 'Disable a different port (for example, DIS TTY 1 or DIS TTY 2).',
    fidelity: 'approx',
  },
  IOD006: {
    code: 'IOD006',
    shortText: 'TTY hardware character test is not supported on a PTY.',
    explanation: 'Pseudo-TTY network sessions (PTY) do not support the serial SDI character loopback test.',
    tip: 'Run TTY <n> on a physical SDI port such as TTY 0.',
    fidelity: 'approx',
  },
  SCH1256: {
    code: 'SCH1256',
    shortText: 'Flexible Tones and Cadences (FTC) table already exists.',
    explanation: 'You ran NEW for an FTC table number that is already defined in LD 56.',
    tip: 'Use REQ CHG to modify the existing table, or choose an unused TABL number.',
    fidelity: 'approx',
  },
  SCH1257: {
    code: 'SCH1257',
    shortText: 'Flexible Tones and Cadences (FTC) table does not exist.',
    explanation: 'The requested FTC table number has not been created in LD 56.',
    tip: 'Run REQ PRT with blank TABL to see defined tables, or REQ NEW to create one.',
    fidelity: 'approx',
  },
  CCED014: {
    code: 'CCED014',
    shortText: 'CPU switchover blocked while system is in SPLIT mode.',
    explanation: 'Active/Standby Call Processor switchover (SCPU/SWACT) requires both cores to be synchronized in REDUNDANT mode.',
    tip: 'Run JOIN in LD 135 to resynchronize both CPUs before running SCPU.',
    fidelity: 'approx',
  },
  CCED020: {
    code: 'CCED020',
    shortText: 'Cannot remove customer while stations, routes, or trunks still belong to it.',
    explanation: 'Customer data block still has active terminals, routes, or trunks assigned.',
    tip: 'Remove all objects under that CUST before deleting the customer in LD 15.',
    fidelity: 'approx',
  },
};

/**
 * Look up an error code, normalizing 3-digit vs 4-digit forms (`SCH600` -> `SCH0600`).
 * @param {string} raw
 * @returns {ErrorInfo | null}
 */
export function lookupError(raw) {
  const clean = raw.trim().toUpperCase().split(/\s+/)[0];
  if (!clean) return null;
  if (ERRORS[clean]) return ERRORS[clean];
  const m = clean.match(/^([A-Z]+)(\d+)$/);
  if (!m) return null;
  const [, prefix, digits] = m;
  const pad3 = prefix + digits.padStart(3, '0');
  if (ERRORS[pad3]) return ERRORS[pad3];
  const pad4 = prefix + digits.padStart(4, '0');
  if (ERRORS[pad4]) return ERRORS[pad4];
  return null;
}
