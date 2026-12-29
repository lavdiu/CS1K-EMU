// @ts-check
import { enters } from '../sample.js';

/** Track "Phones and names". @type {import('../lessons.js').LessonSource[]} */
export const LINE_LESSONS = [
  {
    id: 'pre-provision-audit',
    category: 'lines',
    title: 'Before You Add a Phone: Licence, Port and Number',
    summary: 'Three quick checks that prevent most errors in LD 10 and LD 11.',
    sections: [
      {
        heading: '1. Is there a licence left?',
        body: 'Each kind of phone has its own licence count. Look at LEFT.',
        sample: { steps: ['ld 22', 'slt', '****'] },
      },
      {
        heading: '2. Which port is free?',
        approx: 'LUVU follows a real capture. LUU and LUDU are assumed to look the same.',
        body: 'LUVU lists free voice ports for the model you name. It only shows ports where that model fits, so you cannot pick the wrong card.',
        points: ['LUDU: free data ports only.', 'LUU: all free ports, voice and data.', 'For an IP phone, search on loop 96.'],
        sample: { steps: ['ld 20', 'luvu', ['500', 'An analog phone.'], '4 0 3', '****'] },
      },
      {
        heading: '3. Which number is free?',
        body: 'LUDN lists unused numbers in a range. A new number may not be the start of an existing one, or the other way round. Otherwise the switch cannot know when the caller has finished dialling. If 4210 exists, 421 gives SCH0185 and 42105 gives SCH0183.',
        sample: { steps: ['ld 20', 'prt', 'ludn', '0', '4200 4225', '****'] },
      },
    ],
    tryIt: 'Find a free port for a 3904 on card 4 0 2 and a free number between 4200 and 4225. Write both down for the next lesson.',
  },
  {
    id: 'adding-digital-ip-lines',
    category: 'lines',
    title: 'Adding a Digital or IP Phone (LD 11)',
    summary: 'LD 11 asks about 30 questions. You answer ten and press Enter for the rest.',
    sections: [
      {
        heading: 'A digital phone from start to finish',
        body: 'DES is a label of up to 6 characters, and it is mandatory. The keys come last. Each key is one line: key number, function, target. Enter at KEY stores the phone. Until then nothing is stored.',
        sample: {
          title: 'A 3904 with voicemail',
          steps: [
            'ld 11', 'new', '3904', ['4 0 2 3', 'A free voice port from LUVU.'], ['NEWUSR', 'The label.'], '0', '', '',
            ['5555', 'FDN: no answer goes to voicemail.'], '', '', ['5', 'NCOS: how far this phone may call.'], ...enters(5),
            ['unr mwa fna hta', 'The class of service: dial out, message lamp, forward on no answer, hunt when busy.'], '',
            ['5555', 'HUNT: busy goes to voicemail.'], ...enters(8),
            ['0 scr 4213', 'Key 0: the user’s own line.'], ['new', 'Add the display name now.'], ['New,User', 'First name, comma, last name.'], '', '',
            ['16 mwk 5555', 'The message key.'], ['', 'Enter stores the phone.'], '****',
          ],
        },
      },
      {
        heading: 'What is different for an IP phone',
        body: 'The questions are almost the same, with these exceptions:',
        points: [
          'TYPE is 1120, 1140 or 2004P2. The letters on the label (1140E, i2004) are not accepted.',
          'The TN must be on a virtual loop. A real card gives SCH1966. A digital phone on a virtual loop gives SCH1967.',
          'ZONE is mandatory. The zone must exist in LD 117, or you get SCH1550.',
          'Key 0 must be a line. Anything else gives SCH1968.',
          'After this, the phone must register over the network. Check it with STIP or STAT ISET ALL in LD 117.',
        ],
      },
      {
        heading: 'Several phones at once',
        approx: 'NEW with a number is documented for LD 10. In LD 11 it is not confirmed.',
        body: 'NEW 5 creates five phones on the next five ports, with numbers that count up. Check first that all five ports and numbers are free.',
      },
      {
        heading: 'Always finish the same way',
        body: 'Print the phone in LD 20, check that it is IDLE in LD 32, make a test call, then save with EDD.',
      },
    ],
    tryIt: 'Add a 3904 on 4 0 2 3 with number 4213. Check it with PRT TNB, then save.',
  },
  {
    id: 'adding-analog-lines',
    category: 'lines',
    title: 'Adding an Analog Phone or Fax (LD 10)',
    summary: 'Fax machines, door phones and simple phones are all TYPE 500. They have one line and no keys.',
    sections: [
      {
        heading: 'What is different from LD 11',
        body: 'The TN must be on an analog card (NT8D09), units 0 to 15. There are no keys. The number is asked at DN, directly after DIG, and the features come at FTR near the end.',
        sample: {
          title: 'A break-room phone',
          steps: [
            'ld 10', 'new', '500', ['4 0 3 3', 'A free port on the analog card.'], ['4d', 'Card density. Enter gives the same.'], 'BREAK', '0', '',
            ['4105', 'The extension.'], ['new', 'Add the display name.'], 'Break,Room', '', '', ...enters(3), ['1', 'TGAR 1, as on the other phones.'], '', ['3', 'NCOS 3: a shared phone should not call everywhere.'],
            ...enters(5), ['unr dtn', 'DTN: tone dialling.'], ...enters(4), ['', 'Enter at FTR stores the phone.'], '****',
          ],
        },
      },
      {
        heading: 'Class of service for analog',
        body: 'DTN means tone dialling. DIP means an old rotary phone. Settings for digital phones, such as HFA (hands-free), are refused with SCH0345.',
        points: ['For a lamp that shows messages: MWA and LPA.', 'For transfer with the hook button: XFA.'],
      },
      {
        heading: 'Features are added at FTR',
        body: 'FTR takes one feature per line. An X in front removes it.',
        points: [
          'FTR FDN 5555: forward on no answer. Set CLS FNA or MWA first, or you get SCH0345.',
          'FTR CFW 16: let the user forward calls, up to 16 digits.',
          'FTR XCFW: take it away again.',
        ],
        sample: { errors: ['SCH0345'], steps: ['ld 10', 'chg', '500', '4 0 3 2', 'yes', ['ftr fdn 5555', 'Refused.'], ['cls fna', 'Allow it first.'], ['ftr fdn 5555', 'Now it is accepted.'], ['', 'Store.'], '****'] },
      },
    ],
    tryIt: 'Add an analog phone on 4 0 3 3 with number 4105. Then add voicemail on no answer with ECHG.',
  },
  {
    id: 'editing-moving-copying',
    category: 'lines',
    title: 'Changing, Moving, Copying and Removing Phones',
    summary: 'Five requests in LD 11 cover almost every job on an existing phone.',
    sections: [
      {
        heading: 'Change one thing (CHG with ECHG YES)',
        body: 'Without ECHG YES you walk through every question. With it you get ITEM, and you name only what you want to change. Enter at ITEM stores.',
        sample: { steps: ['ld 11', 'chg', '3904', ['4 0 1 2', 'Bob’s phone.'], 'yes', ['cls hfa', 'Hands-free on.'], ['key 21 prk', 'A park key.'], ['', 'Store.'], '****'] },
      },
      {
        heading: 'Move a phone to another port (MOV)',
        body: 'The number, keys and settings all go along. The new port must be free, or you get SCH0127. This is for wired phones only: an IP phone gives SCH1967, because you just plug it in somewhere else.',
        sample: { steps: ['ld 11', 'mov', '3904', ['4 0 2 0', 'From.'], ['4 0 2 5', 'To. SCH5524 is not an error here: it says the number now lives on the new port.'], '****'] },
      },
      {
        heading: 'Copy a phone (CPY)',
        body: 'CPY 1 makes one copy of a phone you already have. You give the model phone, then a label, port and number for the copy. CPY 5 asks for five.',
        sample: { steps: ['ld 11', 'cpy 1', '3904', ['4 0 2 0', 'CFTN: the phone to copy.'], ['CONFB', 'The label of the copy.'], '4 0 2 3', '4213', '****'] },
      },
      {
        heading: 'Clear a key (NUL)',
        body: 'Give the key number and NUL. NULL with two Ls gives SCH0362.',
        sample: { errors: ['SCH0362'], steps: ['ld 11', 'chg', '3904', '4 0 1 1', 'yes', ['key 1 null', 'A common typing mistake.'], ['key 1 nul', 'Alice no longer has Reception’s number.'], '', '****'] },
      },
      {
        heading: 'Remove a phone (OUT)',
        body: 'OUT asks for the model and the TN, and removes the phone at once. There is no "are you sure". Print it first with PRT TNB, so you can build it again. If the phone owned a shared number, another phone takes over MARP and SCH5524 tells you so.',
      },
    ],
    tryIt: 'Add a park key to Bob (4 0 1 2) with ECHG, then clear it again with NUL.',
  },
  {
    id: 'phone-upgrade-decommission',
    category: 'lines',
    title: 'Replacing a Phone Model and Removing Old Phones',
    summary: 'IP phones can change model in place. Digital phones must be removed and built again.',
    sections: [
      {
        heading: 'IP phone to a newer IP phone (CHGTYP)',
        body: 'All keys and settings stay. Only YES at PROCEED makes the change.',
        sample: { steps: ['ld 11', 'chgtyp', ['1120', 'The model it is now.'], '96 0 0 1', ['1140', 'The model it becomes.'], 'yes', '****'] },
      },
      {
        heading: 'Digital phones: OUT, then NEW',
        body: 'CHGTYP refuses a digital phone with SCH0345. Print the old phone first, remove it, then build the new model on the same port. Check the key numbers: a 2616 has keys 0 to 15, but on a 3904 the message key must be key 16.',
        sample: { errors: ['SCH0345'], steps: ['ld 11', 'chgtyp', '3904', '****'] },
      },
      {
        heading: 'Remove a phone completely',
        body: 'OUT frees the port, the number and the licence. The display name stays behind in LD 95, so remove that too. Otherwise the next person with this number gets the old name.',
        sample: { steps: ['ld 11', 'out', '2616', '4 0 1 5', '****', 'ld 95', 'out', 'name', '0', '', '4205', '', '****', 'ld 22', ['slt', 'One more digital licence is free.', 3], '****'] },
      },
    ],
    tryIt: 'Change Grace’s phone (96 0 0 1) from 1120 to 1140. Check with PRT TNB that her keys are still there.',
  },
  {
    id: 'renaming-lines-cpnd',
    category: 'lines',
    title: 'Names on the Display (LD 95)',
    summary: 'A phone has a label for technicians and a name for people. They live in different loads.',
    sections: [
      {
        heading: 'DES and CPND are two different things',
        body: 'Changing one never changes the other.',
        points: [
          'DES is a label of up to 6 characters on the TN. Only technicians see it. Change it in LD 10 or LD 11.',
          'CPND is the name of the DN. It shows on the display when that number calls. Change it in LD 95.',
        ],
      },
      {
        heading: 'Change a name',
        body: 'Write first name, comma, last name, with no space. Use CHG when a name exists and NEW when there is none. The wrong one gives SCH2115 or SCH2116. After the last question you are asked for the next DN. Enter ends it.',
        sample: { steps: ['ld 95', 'chg', 'name', '0', ['', 'DIG: only for intercom groups.'], '4201', 'Alice,Johnson', ['', 'The length is worked out for you.'], '', ['', 'No more names.'], '****'] },
      },
      {
        heading: 'Print or remove names',
        body: 'SHRT YES prints one line per name. OUT removes a name. Take care with ALL at DN: it removes every name of the customer, after a question.',
        sample: { steps: ['ld 95', 'prt', 'name', '0', '', '', '4200 4205', 'yes', '****'] },
      },
      {
        heading: 'Change the label too',
        body: 'When a person changes, the label is usually wrong as well. Change it with ECHG in LD 11.',
        sample: { steps: ['ld 11', 'chg', '3904', '4 0 1 1', 'yes', 'des ALICJ', '', '****'] },
      },
    ],
    tryIt: 'Rename 4201 to Alice,Johnson, set the label to ALICJ, and check both in one printout with PRT DNB.',
  },
  {
    id: 'keys-cls-marp',
    category: 'lines',
    title: 'Keys, Shared Numbers and MARP',
    summary: 'What the key functions mean, what happens when two phones share a number, and which one is in charge.',
    sections: [
      {
        heading: 'Four kinds of line key',
        body: 'The first letters say how many calls, the last letter says whether it rings.',
        points: [
          'SCR: one call at a time, rings.',
          'SCN: one call at a time, only flashes.',
          'MCR: several calls at once, rings.',
          'MCN: several calls at once, only flashes.',
          'All phones that share a number must use the same kind, S or M. Mixing gives SCH0187.',
        ],
      },
      {
        heading: 'One phone is in charge: MARP',
        body: 'When a number is on several phones, one of them holds MARP. Its FDN and HUNT decide where an unanswered or busy call goes. When you add the number to another phone, the switch shows the present owner and asks MARP. Answer NO, or voicemail may stop working for the real owner. SCH5524 tells you that the owner changed.',
        sample: { steps: ['ld 20', 'prt', 'dnb', '0', ['4200', 'Three keys on two phones.'], '', '', '', '****'] },
      },
      {
        heading: 'Key numbers depend on the model',
        body: 'A key that the model does not have gives SCH0361.',
        points: [
          '2616: keys 0 to 15.',
          '3904, 1120, 1140: keys 0 to 11, then fixed keys: 16 message, 17 transfer, 19 forward, 21 park.',
          'A message key on key 0 gives SCH0655. A second message key gives SCH0659.',
        ],
      },
      {
        heading: 'Four codes people misread',
        body: 'These cause wrong changes again and again:',
        points: [
          'DNDA is dialed name display allowed. It is not do-not-disturb.',
          'MTD is maintenance phone denied. It has nothing to do with tenants.',
          'HFA allows hands-free. HFD denies it.',
          'FWD does not exist (SCH1510). Forwarding is a CFW key, or FTR CFW on an analog phone.',
        ],
      },
    ],
    tryIt: 'Print DN 4200. Find both phones, their keys, and which one has MARP.',
  },
  {
    id: 'exec-assistant-shared-lines',
    category: 'lines',
    title: 'A Manager’s Line on the Assistant’s Phone',
    summary: 'Add a shared line without breaking the manager’s voicemail, and add a one-touch dial key.',
    sections: [
      {
        heading: 'Add the line',
        body: 'Decide first: should the assistant’s phone ring (SCR) or only flash (SCN)? The switch sees that 4201 already exists, shows the owner and asks MARP. Answer NO.',
        sample: { steps: ['ld 11', 'chg', '3904', ['4 0 1 2', 'Bob, the assistant.'], 'yes', ['key 1 scn 4201', 'Alice’s number, flashing only.'], ['no', 'Alice stays in charge.'], ['key 2 adl 4 4200', 'One touch dials Reception. 4 is the maximum length.'], ['', 'Store.'], '****'] },
      },
      {
        heading: 'Why NO matters',
        body: 'With YES, Bob’s phone would own the number. Calls Alice misses would follow Bob’s forwarding, and her callers would end up in the wrong place. The owner is always the person whose voicemail should answer.',
      },
      {
        heading: 'Check and repair',
        body: 'PRT DNB must show two TNs, with MARP on Alice. If it is wrong, change the key on the right phone again and answer YES there.',
        sample: { setup: ({ session }) => session.input('ld 11\rchg\r3904\r4 0 1 2\ryes\rkey 1 scn 4201\rno\r\r****\r'), steps: ['ld 20', 'prt', 'dnb', '0', '4201', '', '', '', '****'] },
      },
      {
        heading: 'Useful extra keys',
        body: 'For someone who handles calls for others, add transfer and park. On a 3904 these are fixed: KEY 17 TRN and KEY 21 PRK. For an outside number on an ADL key, allow 16 digits and include the 9.',
      },
    ],
    tryIt: 'Add Alice’s line to Bob, then call 4201 from the desk phone in Inspect and watch both phones.',
  },
  {
    id: 'forwarding-voicemail-hunt',
    category: 'lines',
    title: 'Forwarding, Hunting and Voicemail',
    summary: 'Three different things can move a call to another number. Know which one you are looking at.',
    sections: [
      {
        heading: 'Three reasons to move a call',
        body: 'Each one needs a target and a permission. If one half is missing, nothing happens.',
        points: [
          'Nobody answers: target FDN, permission CLS FNA.',
          'The line is busy: target HUNT, permission CLS HTA.',
          'The user forwards everything: a CFW key on the phone.',
          'EFD and EHT are the same as FDN and HUNT, but only for outside callers.',
        ],
      },
      {
        heading: 'Voicemail on a digital or IP phone',
        body: 'Voicemail is just a number, 5555 in this lab. You need four settings: both targets, the permissions, the lamp (MWA) and a message key.',
        sample: { steps: ['ld 11', 'chg', '3904', ['4 0 1 3', 'Carol has no voicemail yet.'], 'yes', 'fdn 5555', 'hunt 5555', ['cls mwa fna hta', 'Lamp and both permissions.'], ['key 16 mwk 5555', 'The message key.'], ['', 'Store.'], '****'] },
      },
      {
        heading: 'Voicemail on an analog phone',
        body: 'There are no keys, so the lamp is LPA and the no-answer target is a feature: CLS MWA FNA HTA LPA, then HUNT 5555 and FTR FDN 5555.',
      },
      {
        heading: 'Let users forward their own phone',
        body: 'KEY 19 CFW 16 gives a 3904, 1120 or 1140 a forward key for numbers of up to 16 digits. Forwarding to an outside number also needs CLS CFXA. Think twice about that one: the company pays for the forwarded call.',
      },
      {
        heading: 'Finding the fault',
        body: 'A call does not reach voicemail? Print the TNB and look at FDN, HUNT and CLS. If the number is shared, look at the phone with MARP, not at the one that rings. To clear a target, use XFDN or XHUNT at ITEM.',
      },
    ],
    tryIt: 'Give Carol voicemail. Then call 4203 from the desk phone in Inspect and choose "no answer".',
  },
  {
    id: 'auditing-stations-reports',
    category: 'lines',
    title: 'Lists and Counts: Who Has What?',
    summary: 'Answer questions such as "which phones have a park key?" without reading every phone.',
    sections: [
      {
        heading: 'Print a group in LD 20',
        body: 'At TN you can give a loop, a shelf, a card or a unit. The shorter the address, the longer the printout. TYPE also takes a model, such as 3904, to print only those phones.',
        sample: { steps: ['ld 20', 'prt', 'hnt', ['0', 'HNT lists where each phone hunts to when it is busy.'], '', '', '', '****'] },
      },
      {
        heading: 'Search for a feature (LD 81)',
        approx: 'LD 81 is a real load. Its questions and output here are guesses.',
        body: 'LST gives the phones, CNT only the number. FEAT can be a key function, a class of service or a model.',
        sample: { steps: ['ld 81', 'lst', '0', ['prk', 'Everyone with a park key.'], 'cnt', '0', ['hfa', 'How many have hands-free?'], '****'] },
      },
      {
        heading: 'A phone list by number (LD 83)',
        approx: 'LD 83 is a real load. Its questions and output here are guesses.',
        body: 'One line per number, with TN, key and name. Good for a directory, or to find numbers without a name.',
        sample: { steps: ['ld 83', 'lst', '0', '500', '****'] },
      },
    ],
    tryIt: 'Count the phones with HFA, then list all IP phones with LD 83.',
  },
  {
    id: 'phone-reset-desk-swap',
    category: 'lines',
    title: 'Two Common Tickets: Frozen Phone and Desk Swap',
    summary: 'Restart a phone from your chair, and let two people swap desks without touching a cable.',
    sections: [
      {
        heading: 'Ticket 1: "my phone is frozen"',
        body: 'Find the TN, look at the state, then turn the port off and on. If it was DSBL when you arrived, ask why before you enable it. DISU cuts a call, so check that it is not BUSY.',
        sample: { steps: ['ld 20', 'prt', 'dnb', '0', '4204', '', '', ['', 'The TN is 4 0 1 4.'], '****', 'ld 32', 'stat 4 0 1 4', ['disu 4 0 1 4', 'Off.'], ['enlu 4 0 1 4', 'On.'], ['stat 4 0 1 4', 'IDLE: ready.'], '****'] },
      },
      {
        heading: 'Ticket 2: Bob and Carol swap desks',
        body: 'You cannot move Bob to Carol’s port while she is there (SCH0127). So park one of them on a free port first. Three moves, then save.',
        sample: { steps: ['ld 11', 'mov', '3904', '4 0 1 3', ['4 0 1 7', '1. Carol to a free port.'], 'mov', '3904', '4 0 1 2', ['4 0 1 3', '2. Bob to Carol’s old port.'], 'mov', '3904', '4 0 1 7', ['4 0 1 2', '3. Carol to Bob’s old port.'], '****', 'ld 43', ['edd', 'Save.', 1], '****'] },
      },
      {
        heading: 'This is only for wired phones',
        body: 'An IP phone keeps its number wherever it is plugged in. The user takes it along and you change nothing in LD 11. Check only that the new place uses the right zone.',
      },
    ],
    tryIt: 'Do the desk swap, then print both numbers with DNB. The names must have moved with the phones.',
  },
  {
    id: 'new-hire-offboard-playbook',
    category: 'lines',
    title: 'Checklists: Someone Joins, Someone Leaves',
    summary: 'The complete list for both jobs, so nothing is left behind.',
    sections: [
      {
        heading: 'Someone joins',
        body: 'Five steps, each covered in an earlier lesson:',
        points: [
          '1. LD 22 SLT: is there a licence?',
          '2. LD 20 LUVU and PRT LUDN: a free port and a free number.',
          '3. LD 11 NEW (or LD 10): build the phone with voicemail and a name. CPY of a colleague’s phone is faster.',
          '4. LD 32 STAT: the phone is IDLE. Make a test call and leave a voicemail.',
          '5. LD 43 EDD: save.',
        ],
      },
      {
        heading: 'Someone leaves',
        body: 'Print first, then remove the phone and the name, then save. Check also whether other phones forward to this number, or have it on a key.',
        sample: { steps: ['ld 20', 'prt', 'dnb', '0', '4205', '', '', ['', 'Keep this. Is the number on another phone too?'], '****', 'ld 11', 'out', '2616', '4 0 1 5', '****', 'ld 95', 'out', 'name', '0', '', '4205', '', '****', 'ld 43', ['edd', 'Save.', 1], '****'] },
      },
      {
        heading: 'Same desk, new person',
        body: 'Do not remove the phone. Change the name in LD 95 and the label in LD 11, check the calling rights (NCOS), and ask the voicemail administrator to reset the mailbox.',
      },
    ],
    tryIt: 'Do the "someone leaves" list for 4205, then prove with LD 20 that nothing is left.',
  },
];
