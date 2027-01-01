// @ts-check
import { triggerFault } from '../simulate.js';

/**
 * Troubleshooting by symptom: start from what the user says, and check one thing at a time.
 * Checks are in the order in which they rule out most. Each example shows the fault, replayed
 * through the engine, so the learner knows what to look for.
 *
 * @typedef {Object} SymptomFault
 * @property {string} see what is on the screen
 * @property {string} means
 * @property {string} fix
 *
 * @typedef {Object} SymptomCheck
 * @property {string} ask the question this check answers
 * @property {string} how
 * @property {import('./sample.js').Sample} [sample]
 * @property {string} [approx] what is not confirmed on a real switch
 * @property {SymptomFault[]} faults
 *
 * @typedef {Object} SymptomGuide
 * @property {string} id
 * @property {string} title
 * @property {string} says in the user's words
 * @property {string} first what to ask before you log in
 * @property {SymptomCheck[]} checks
 * @property {string} last what to do when every check is fine
 * @property {string[]} lessons
 * @property {import('../exercise.js').TaskRef[]} practice
 */

/** @param {(d: import('../../store/schema.js').PbxState) => void} change @returns {import('./sample.js').Sample['setup']} */
const broken = (change) => ({ store }) => store.transact(change);

/** @type {SymptomGuide[]} */
export const SYMPTOMS = [
  {
    id: 'phone-dead',
    title: 'One phone is dead',
    says: 'My phone is dead. There is nothing on the display and no dial tone.',
    first: 'Ask which number it is, and whether the phones next to it work. If several are dead, use "Many phones are dead" instead.',
    checks: [
      {
        ask: 'Which port is it on?',
        how: 'Everything else needs the TN. Print the number in LD 20.',
        sample: { errors: ['SCH0231'], steps: ['ld 20', 'prt', 'dnb', '0', ['4212', 'The Lab Bench phone.'], '', '', ['', 'The TN is 4 0 2 2.'], 'prt', 'dnb', '0', ['4299', 'A number that is on no phone gives SCH0231.'], '****'] },
        faults: [
          { see: 'SCH0231', means: 'No phone has this number. It was removed, or the user gave you a wrong number.', fix: 'Check the number with the user. If it was removed by mistake, build the phone again in LD 11 from the last printout.' },
          { see: 'More than one TN', means: 'The number is on several phones.', fix: 'Ask where the dead phone stands, and use the DES label to pick the right TN. Then go on with the next check.' },
        ],
      },
      {
        ask: 'Is the port switched on?',
        how: 'Look at the unit in LD 32.',
        approx: 'The layout of a one-unit STAT is a guess. The states are documented.',
        sample: { steps: ['ld 32', ['stat 4 0 2 2', 'DSBL: somebody switched it off.'], '****'] },
        faults: [
          { see: 'DSBL', means: 'The port is switched off.', fix: 'Find out why first: it may be off on purpose. Then ENLU with the TN, and STAT again.' },
          { see: 'BUSY', means: 'The switch thinks that the phone is in a call. So the phone and its cable work.', fix: 'Ask the user to hang up, also the handset of a second phone on the same desk. If it stays BUSY, switch the port off and on: DISU, then ENLU.' },
          { see: 'UNEQ', means: 'Nothing is programmed on this port. You may have the wrong TN.', fix: 'Compare with the DNB printout.' },
        ],
      },
      {
        ask: 'Is its card switched on?',
        how: 'A unit can look fine while the card above it is off.',
        approx: 'The layout of a shelf STAT is a guess.',
        sample: { setup: broken((d) => { d.hardware.superloops[4].shelves[0].cards[2].enabled = false; }), steps: ['ld 32', ['stat 4 0', 'Card 2 is off.'], '****'] },
        faults: [
          { see: 'The card is DSBL', means: 'The whole card is off, so the other phones on it are dead too.', fix: 'ENLC with loop, shelf and card. Then STAT the card, and look for single ports that are still DSBL.' },
        ],
      },
      {
        ask: 'Does the phone answer?',
        how: 'IDU asks the phone itself.',
        approx: 'NPR503 and NPR048 are documented. That STAT stays IDLE for a broken phone is a lab choice.',
        sample: { setup: broken((d) => { d.lineFault = { part: 'phone', tn: '004 0 01 02', dn: '4202' }; }), errors: ['NPR503'], steps: ['ld 32', ['stat 4 0 1 2', 'The port looks fine.'], ['idu 4 0 1 2', 'But the phone does not answer.'], '****'] },
        faults: [
          { see: 'NPR503', means: 'The fault is outside the switch: the phone, the cable or the port.', fix: 'Try a phone that works on this jack. If it works there, replace the old phone. If it is dead too, try it at the port in the wiring closet: works means a bad cable, dead means a bad port. For a bad port, move the number with MOV in LD 11.' },
          { see: 'NPR048', means: 'It is an IP phone, and it is not registered.', fix: 'Use "An IP phone does not come up".' },
        ],
      },
    ],
    last: 'The switch and the line are fine. Visit the desk: handset cord, volume, and the right phone for the right number.',
    lessons: ['card-troubleshooting', 'phone-reset-desk-swap'],
    practice: [{ kind: 'drill', id: 'random' }, { kind: 'lab', id: 'p6-bad-port' }],
  },
  {
    id: 'many-phones-dead',
    title: 'Many phones are dead',
    says: 'All the phones on our side of the floor went dead at the same time.',
    first: 'Collect three or four dead numbers, and one nearby that works. Ask whether there was electrical work or a power cut.',
    checks: [
      {
        ask: 'What do they have in common?',
        how: 'Print two or three of the numbers and compare the TNs from the left: loop, shelf, card. The last part that is the same is your suspect.',
        sample: { steps: ['ld 20', 'prt', 'dnb', '0', ['4210', 'The first dead phone.'], '', '', '', 'prt', 'dnb', '0', ['4211', 'The second.'], '', '', ['', 'Both start with 4 0 2: card 2.'], '****'] },
        faults: [
          { see: 'All on loop 96', means: 'They are IP phones. No card is involved.', fix: 'Use "An IP phone does not come up", and start with its first check.' },
        ],
      },
      {
        ask: 'Is the loop on?',
        how: 'Work from the top down. A card cannot come up while its loop is off.',
        approx: 'The layout of STAT for one loop is a guess.',
        sample: { setup: broken((d) => { d.hardware.superloops[4].enabled = false; }), steps: ['ld 32', ['stat 4', 'The loop itself is DSBL.'], '****'] },
        faults: [
          { see: 'SUPER LOOP DSBL', means: 'Every wired phone on the loop is dead.', fix: 'ENLL with the loop number. Then check the shelf and the cards below it.' },
        ],
      },
      {
        ask: 'Are the cards on?',
        how: 'STAT with loop and shelf lists all cards. Look also for an XMI001 message: it gives the address of a card that stopped answering.',
        approx: 'The layout of a shelf STAT is a guess.',
        sample: { setup: (env) => triggerFault(env, 'XMI001'), steps: ['ld 32', ['stat 4 0', 'Card 2 is down.'], ['enlc 4 0 2', 'Try to bring it back.'], ['idc 4 0 2', 'Does the card answer?'], '****'] },
        faults: [
          { see: 'One card is DSBL', means: 'The card was switched off, or it failed.', fix: 'ENLC, then IDC. If it does not answer, have it reseated or replaced.' },
          { see: 'All cards of a shelf are DSBL', means: 'The shelf was switched off, or it has no power.', fix: 'Check its power first. Then ENLS with loop and shelf.' },
        ],
      },
      {
        ask: 'Are single ports still off?',
        how: 'After a big fault, some ports may have been off before it. LDIS lists them.',
        sample: { steps: ['ld 32', ['ldis 4 0', 'Unit 2 on card 2 and unit 2 on card 3.'], '****'] },
        faults: [
          { see: 'Units in the list', means: 'These ports are off on their own.', fix: 'ENLU only the ones that were reported. The others may be off on purpose.' },
        ],
      },
    ],
    last: 'Loop, cards and ports are on. Look at what the phones share outside the switch: a wiring block, a cable that was cut, or power in the wiring closet.',
    lessons: ['card-troubleshooting', 'card-disable-enable'],
    practice: [{ kind: 'lab', id: 'p6-top-down' }, { kind: 'ticket', id: 'tkt-105' }],
  },
  {
    id: 'no-outside-calls',
    title: 'No outside calls at all',
    says: 'I can call my colleagues, but no outside number works.',
    first: 'Ask who has the problem: everybody, or only this phone? Everybody means the line to the carrier. One phone means its settings, so start with the third check.',
    checks: [
      {
        ask: 'Is the line to the carrier up?',
        how: 'Look at the digital loop in LD 60.',
        approx: 'The T1 channel list is adapted from an E1 capture.',
        sample: { setup: (env) => triggerFault(env, 'DTA021'), steps: ['ld 60', ['stat 12', 'The loop is off.', 5], '****'] },
        faults: [
          { see: 'The loop is DSBL', means: 'The line is switched off on our side.', fix: 'ENLL with the loop number, and then the D-channel in the next check.' },
          { see: 'A red alarm', means: 'No signal arrives from the carrier.', fix: 'Check the cable, then call the carrier. You cannot repair this from the terminal.' },
        ],
      },
      {
        ask: 'Is the D-channel up?',
        how: 'It carries the messages that set up each call. Look at it in LD 96.',
        sample: { setup: (env) => triggerFault(env, 'DTA021'), steps: ['ld 96', ['stat dch', 'RLS: no link to the far end.'], '****'] },
        faults: [
          { see: 'DSBL', means: 'The D-channel is switched off.', fix: 'ENL DCH, then EST DCH, with its number.' },
          { see: 'OPER, but RLS', means: 'We are ready, and the far end does not answer.', fix: 'Check the loop first. If it is up, try EST DCH. If that fails, call the carrier.' },
        ],
      },
      {
        ask: 'May this phone call out?',
        how: 'Print the phone in LD 20 and read the first code after CLS.',
        approx: 'The TNB layout of an analog phone is a guess.',
        sample: { setup: broken((d) => { d.terminals['004 0 03 00'].cls['0'] = 'FRE'; }), steps: ['ld 20', 'prt', 'tnb', ['4 0 3 0', 'The lobby phone.'], '', '', ['', 'CLS starts with FRE: no outside calls.'], '****'] },
        faults: [
          { see: 'FRE, FR1, FR2 or SRE', means: 'The class of service blocks outside calls.', fix: 'Ask whether that is on purpose, as in a lobby. If not, set CLS UNR, or CTD for local calls only, in LD 10 or LD 11.' },
        ],
      },
    ],
    last: 'The line is up and the phone may call out. Check whether only some numbers fail, with the next guide.',
    lessons: ['pri-dch-troubleshooting', 'dial-plan-esn'],
    practice: [{ kind: 'lab', id: 'p3-pri-restore' }, { kind: 'ticket', id: 'tkt-103' }, { kind: 'mixed', id: 'random' }],
  },
  {
    id: 'some-numbers-fail',
    title: 'Some outside numbers do not work',
    says: 'Local calls are fine, but I cannot call long distance.',
    first: 'Get the exact digits, including the 9, and a phone that can dial the number. Then you can compare two printouts.',
    checks: [
      {
        ask: 'Does the class of service block it?',
        how: 'Print the phone in LD 20 and read the first code after CLS.',
        sample: { setup: broken((d) => { d.terminals['004 0 01 03'].cls['0'] = 'CTD'; }), steps: ['ld 20', 'prt', 'tnb', ['4 0 1 3', 'Carol.'], '', '', ['', 'CTD: local calls only. Note the NCOS too.', 19], '****'] },
        faults: [
          { see: 'CTD or TLD', means: 'Long-distance calls are denied.', fix: 'If the user may call long distance, set CLS UNR in LD 11.' },
        ],
      },
      {
        ask: 'Does the switch know this number?',
        how: 'Look up the area code in LD 90. It gives a route list.',
        sample: { steps: ['ld 90', 'prt', '0', 'net', 'ac1', 'npa', ['212', 'Known: route list 2.'], 'prt', '0', 'net', 'ac1', 'npa', ['416', 'Nothing is printed: this area code is not in the table.'], '****'] },
        faults: [
          { see: 'Nothing is printed', means: 'The code is missing, so nobody can call it.', fix: 'Try NXX for a local number and SPN for a special one. If it is in none of them, add it with NEW in LD 90.' },
        ],
      },
      {
        ask: 'Is the caller’s level high enough?',
        how: 'The route list asks for a level (FRL) in LD 86. The phone’s NCOS gives a level in LD 87. Compare the two.',
        sample: { setup: broken((d) => { d.esn[0].nctl[5] = 1; }), steps: ['ld 86', 'prt', '0', 'rlb', ['2', 'The caller needs FRL 3.'], '****', 'ld 87', 'prt', '0', 'nctl', ['5', 'Carol’s NCOS 5 gives only FRL 1.'], '****'] },
        approx: 'The LD 87 printout is a guess.',
        faults: [
          { see: 'The phone’s FRL is lower', means: 'The dial plan refuses this caller.', fix: 'If one person needs more, change the NCOS of the phone. If a whole group lost the right, someone changed the table: correct LD 87 or the FRL in LD 86.' },
        ],
      },
    ],
    last: 'The plan allows the call. Check that the route has free lines, with LTM in LD 21 and STAT in LD 60. Then watch the call on the D-channel in LD 96: the far end may refuse it.',
    lessons: ['dial-plan-esn', 'trunks-and-routes', 'dch-message-trace'],
    practice: [{ kind: 'ticket', id: 'tkt-108' }, { kind: 'lab', id: 'p4-nctl-frl' }, { kind: 'mixed', id: 'random' }],
  },
  {
    id: 'no-voicemail',
    title: 'Calls do not go to voicemail',
    says: 'People tell me that my phone rings forever. I never get a message.',
    first: 'Ask what fails: callers never reach voicemail (start here), or messages arrive but the phone shows nothing (third check).',
    checks: [
      {
        ask: 'Is there a target and a permission?',
        how: 'Print the phone. A missed call needs FDN and CLS FNA. A busy line needs HUNT and CLS HTA.',
        sample: { steps: ['ld 20', 'prt', 'tnb', ['4 0 1 3', 'Carol.'], '', '', ['', 'FDN is empty, so a missed call has nowhere to go.', 19], '****'] },
        faults: [
          { see: 'FDN or HUNT is empty', means: 'The call has no target.', fix: 'LD 11, CHG, ECHG YES: FDN and HUNT with the voicemail number. In this lab that is 5555.' },
          { see: 'FND or HTD', means: 'The target is there, but the phone may not use it.', fix: 'Set CLS FNA HTA.' },
          { see: 'FDN is another person', means: 'Missed calls go there.', fix: 'Ask whether that is wanted. If not, enter the voicemail number.' },
        ],
      },
      {
        ask: 'Is another phone in charge of the number?',
        how: 'When a number is on several phones, the one with MARP decides where missed calls go. Print the number.',
        sample: { steps: ['ld 20', 'prt', 'dnb', '0', ['4200', 'Two phones. Look for MARP.'], '', '', '', '****'] },
        faults: [
          { see: 'MARP is on someone else’s phone', means: 'Missed calls follow that phone’s FDN and HUNT.', fix: 'On the owner’s phone, enter the key again in LD 11 and answer YES at MARP.' },
        ],
      },
      {
        ask: 'Can the phone show a message?',
        how: 'Look for MWA in CLS and an MWK key in the same printout.',
        faults: [
          { see: 'MWD', means: 'The message lamp is not allowed.', fix: 'Set CLS MWA. An analog phone also needs LPA.' },
          { see: 'No MWK key', means: 'There is no message key.', fix: 'Add one: KEY 16 MWK with the voicemail number on a 3904 or an IP phone, or any free key except 0 on a 2616.' },
        ],
      },
    ],
    last: 'The phone is set up correctly. Ask the voicemail administrator whether the mailbox exists.',
    lessons: ['forwarding-voicemail-hunt', 'keys-cls-marp'],
    practice: [{ kind: 'lab', id: 'p2-voicemail' }, { kind: 'ticket', id: 'tkt-102' }, { kind: 'mixed', id: 'random' }],
  },
  {
    id: 'wrong-name',
    title: 'The wrong name shows on the display',
    says: 'When I call someone, they see the name of the person who had this desk before me.',
    first: 'Get the number that shows the wrong name. The fault is with that number, not with the phone that displays it.',
    checks: [
      {
        ask: 'What name belongs to the number?',
        how: 'Print it in LD 95.',
        approx: 'The short print layout is a guess.',
        sample: { setup: broken((d) => { d.customers[0].cpnd.names['4202'].name = 'Old,Employee'; }), steps: ['ld 95', 'prt', 'name', '0', '', '', '4202', ['yes', 'The old name is still there.'], '****'] },
        faults: [
          { see: 'An old or misspelled name', means: 'The name was never changed.', fix: 'LD 95, CHG NAME, and the number. Write first name, comma, last name.' },
          { see: 'No name', means: 'The number has none, so others see only digits.', fix: 'LD 95, NEW NAME, and the number.' },
        ],
      },
      {
        ask: 'Is the right number on the phone?',
        how: 'If the name is correct in LD 95, the phone may have another number than you think. Print the phone, not the number.',
        sample: { steps: ['ld 20', 'prt', 'dnb', '0', ['4202', 'Port, key, label and name together.'], '', '', '', '****'] },
        faults: [
          { see: 'Another number on KEY 00', means: 'The phones were swapped, or the wrong number was entered.', fix: 'If two people swapped desks, move the phones with MOV in LD 11. If it was a typing mistake, correct the key.' },
          { see: 'Only the DES label is wrong', means: 'Users never see that one.', fix: 'Correct it with DES in LD 11, so that the next technician is not misled.' },
        ],
      },
    ],
    last: 'The name is right inside the switch. If people outside see a wrong name, it comes from the carrier’s own records.',
    lessons: ['renaming-lines-cpnd'],
    practice: [{ kind: 'ticket', id: 'tkt-109' }, { kind: 'lab', id: 'p2-rename-cpnd' }],
  },
  {
    id: 'no-incoming-calls',
    title: 'Callers from outside cannot reach us',
    says: 'A customer says that our number does not work. Calling out is no problem.',
    first: 'Get the number the customer dialed, and call it yourself from a mobile phone. Then call the extension from inside.',
    checks: [
      {
        ask: 'Does the extension ring from inside?',
        how: 'If it does not, the outside line is not the problem. Look at the extension.',
        sample: { steps: ['ld 20', 'prt', 'dnb', '0', ['4202', 'Is the number on a phone? Is that phone on?'], '', '', '', '****', 'ld 32', ['stat 4 0 1 2', 'IDLE is good.'], '****'] },
        approx: 'The layout of a one-unit STAT is a guess.',
        faults: [
          { see: 'The phone is off or has no number', means: 'Nobody can reach it, from inside or outside.', fix: 'Use "One phone is dead".' },
        ],
      },
      {
        ask: 'Is the line to the carrier up?',
        how: 'Look at the D-channel in LD 96.',
        sample: { setup: (env) => triggerFault(env, 'DTA021'), steps: ['ld 96', ['stat dch', 'RLS: no calls in or out.'], '****'] },
        faults: [
          { see: 'RLS or DSBL', means: 'No call can come in.', fix: 'Use "No outside calls at all".' },
        ],
      },
      {
        ask: 'Is the outside number translated?',
        how: 'The carrier sends digits. If they are not the same as the extension, a table in LD 49 has to translate them.',
        approx: 'The questions and the output of LD 49 are only partly confirmed.',
        sample: { steps: ['ld 49', 'prt', 'idc', '0', ['1', 'Left: what comes in. Right: the extension.'], '****'] },
        faults: [
          { see: 'The number is missing', means: 'The switch does not know where to send the call.', fix: 'LD 49, CHG IDC: enter the incoming digits and the extension.' },
          { see: 'It points to another extension', means: 'The wrong phone rings.', fix: 'LD 49, CHG IDC: enter the same digits with the right extension.' },
        ],
      },
    ],
    last: 'Turn on message monitoring for the D-channel in LD 96 and call again. No SETUP message means that the call never arrived: ask the carrier. If it does arrive, count the digits.',
    lessons: ['code-restriction-did', 'dch-message-trace'],
    practice: [{ kind: 'lab', id: 'p5-did-idc-mapping' }, { kind: 'lab', id: 'p5-q931-trace' }],
  },
  {
    id: 'ip-phone-down',
    title: 'An IP phone does not come up',
    says: 'My IP phone keeps starting again, or it says that it cannot find the server.',
    first: 'Ask whether other IP phones work, and whether the computer on the same network socket works.',
    checks: [
      {
        ask: 'Is it one phone or all of them?',
        how: 'List all IP phones in LD 117.',
        approx: 'The command is documented. The layout is a guess.',
        sample: { steps: ['ld 117', ['stat iset all', 'Three work, one does not.'], '****'] },
        faults: [
          { see: 'All are UNREG', means: 'The fault is not in the phones: the signaling server or the network is down.', fix: 'Look at the server with STAT SERV in LD 117, and call the network team.' },
        ],
      },
      {
        ask: 'Has the switch ever heard from it?',
        how: 'Ask about this one phone. HOSTIP is the address of the phone.',
        approx: 'The layout is a guess.',
        sample: { steps: ['ld 117', ['stip tn 96 0 0 3', 'UNREG, and the address is 0.0.0.0.'], '****'] },
        faults: [
          { see: 'UNREG and 0.0.0.0', means: 'The phone never reached the server.', fix: 'At the desk: power, network cable, IP address, and the server address and node in the phone. Then the TN typed into the phone.' },
          { see: 'REG', means: 'The phone is connected.', fix: 'The network is fine. Look at its state in the next check.' },
        ],
      },
      {
        ask: 'Is it switched on in the switch?',
        how: 'IP phones have a state in LD 32 too.',
        approx: 'The layout of a one-unit STAT is a guess.',
        sample: { setup: broken((d) => { d.terminals['096 0 00 01'].status = 'DSBL'; }), steps: ['ld 32', ['stat 96 0 0 1', 'Registered, but switched off.'], '****'] },
        faults: [
          { see: 'DSBL', means: 'Somebody switched it off.', fix: 'ENLU with the TN.' },
        ],
      },
      {
        ask: 'Is it the right model?',
        how: 'Compare TYPE in the printout with the label under the phone.',
        approx: 'The printout of this model is adapted from another IP phone.',
        sample: { steps: ['ld 20', 'prt', 'tnb', '96 0 0 3', '', '', ['', 'TYPE 1140, in ZONE 1.', 6], '****'] },
        faults: [
          { see: 'Another TYPE', means: 'The phone was replaced by a different model.', fix: 'Change the model with CHGTYP in LD 11. Number and keys stay.' },
        ],
      },
    ],
    last: 'The switch is ready for this phone. Take it to a desk where an IP phone works. If it comes up there, the network socket is the problem.',
    lessons: ['ip-oam-zones', 'phone-upgrade-decommission'],
    practice: [{ kind: 'lab', id: 'p3-ip-verify' }, { kind: 'ticket', id: 'tkt-104' }],
  },
  {
    id: 'wrong-phone-rings',
    title: 'The wrong phone rings',
    says: 'When someone calls me, my colleague’s phone rings, and mine stays silent.',
    first: 'Ask whether it happens on every call, only when nobody answers, or only when the line is busy. Each has its own setting.',
    checks: [
      {
        ask: 'Who has this number on a key?',
        how: 'Print the number. Every phone in the list gets the call.',
        sample: { steps: ['ld 20', 'prt', 'dnb', '0', ['4200', 'Reception has it twice, and Alice has it on key 1.'], '', '', '', '****'] },
        faults: [
          { see: 'A phone that should not be there', means: 'The number is shared with it.', fix: 'Remove the key from that phone: LD 11, CHG, ECHG YES, KEY with its number and NUL.' },
        ],
      },
      {
        ask: 'Does the key ring or only flash?',
        how: 'Print both phones and look at the letters of the key. SCR and MCR ring, SCN and MCN only flash.',
        sample: { setup: broken((d) => { d.terminals['004 0 01 03'].keys[0].feat = 'SCN'; }), steps: ['ld 20', 'prt', 'tnb', '4 0 1 3', '', '', ['', 'KEY 00 is SCN: Carol’s own phone never rings.'], '****'] },
        faults: [
          { see: 'SCN or MCN on the user’s own phone', means: 'The call arrives, but silently.', fix: 'Enter the key again with SCR (or MCR) and the same number.' },
        ],
      },
      {
        ask: 'Is the phone forwarded?',
        how: 'In the same printout: a number after CFW forwards every call, FDN takes missed calls, HUNT takes calls when the line is busy.',
        faults: [
          { see: 'A number after CFW', means: 'The user has forwarded the phone, perhaps by accident.', fix: 'Ask the user to press the forward key to cancel it.' },
          { see: 'FDN or HUNT is the colleague', means: 'Missed or busy calls go there.', fix: 'Enter the right target in LD 11, or clear it with XFDN or XHUNT.' },
        ],
      },
    ],
    last: 'The number is not shared and not forwarded. Look for a hunt group that contains it, in LD 18.',
    lessons: ['keys-cls-marp', 'forwarding-voicemail-hunt', 'exec-assistant-shared-lines'],
    practice: [{ kind: 'lab', id: 'p2-exec-assistant' }, { kind: 'order', id: 'random' }],
  },
];
