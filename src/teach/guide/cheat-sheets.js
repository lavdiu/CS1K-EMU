// @ts-check

/**
 * Command cheat sheets and hardware matrices for the Reference tab.
 * All prose is written fresh in our own words for educational use.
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
