// @ts-check
import { triggerFault } from '../../simulate.js';

/** Tracks "Start here" and "Basics", in reading order. @type {import('../lessons.js').LessonSource[]} */
export const BASICS_LESSONS = [
  {
    id: 'pbx-101-non-tech',
    category: 'start-here',
    title: 'PBX 101: The Five Ideas Behind Everything',
    summary: 'Never touched a phone switch? These five ideas make the rest of the course easy to follow.',
    sections: [
      {
        heading: '1. A PBX is the company’s own phone exchange',
        body: 'All desk phones connect to the PBX. The PBX connects calls between them, and it shares a small number of outside lines (trunks) between everybody. The CS 1000 is a PBX made by Nortel, later Avaya. You manage it by typing commands.',
      },
      {
        heading: '2. A load (LD) is a small program',
        body: 'After login you see >. Nothing is open yet. You open one program at a time by typing LD and a number. The program asks questions, you answer, and **** closes it. The manuals call these programs overlays; most people say "loads".',
        points: [
          'LD 20 shows phones. It cannot change anything.',
          'LD 11 changes digital and IP phones. LD 10 does the same for analog phones.',
          'LD 95 changes the names on the display.',
          'LD 32 turns phones, cards and loops off and on.',
          'LD 43 saves.',
        ],
        sample: { steps: [['ld 20', 'Open the program that shows phones. PT0000 means it is ready.'], ['****', 'Close it. This works from any question.']] },
      },
      {
        heading: '3. TN is the socket, DN is the number',
        body: 'A TN (terminal number) is the socket a phone is wired to, such as 004 0 01 01. A DN (directory number) is the extension people dial, such as 4201. A user tells you the DN. Most commands need the TN. So nearly every job starts in LD 20, turning one into the other.',
      },
      {
        heading: '4. A change works at once, but it is not saved',
        body: 'The switch runs from working memory. Your change is active as soon as you finish the questions. It is only on disk after LD 43 and EDD. If the switch restarts before that, the change is gone. The badge in the toolbar shows when you have unsaved work.',
      },
      {
        heading: '5. You can always get out',
        body: 'You cannot break anything by looking. If a question confuses you, leave:',
        points: [
          '? lists the valid answers, at questions that end with a colon.',
          '** throws away the current entry and goes back to REQ.',
          '**** closes the load and goes back to >.',
          '! gives you a > in the middle of a question, so you can look up an error with ERR.',
        ],
      },
    ],
    tryIt: 'Run the walkthrough below. It logs in, looks up a phone and leaves. It changes nothing.',
  },
  {
    id: 'reading-tnb-dnb',
    category: 'start-here',
    title: 'Reading a Phone Printout (DNB and TNB)',
    summary: 'LD 20 prints a wall of short codes. Learn which lines matter, and ignore the rest.',
    sections: [
      {
        heading: 'Step 1: from extension to socket (DNB)',
        body: 'The user says "my extension is 4201". PRT DNB answers four things: the name, the TN, the button that holds the number, and the model in brackets.',
        points: [
          'KEY 00 is the button. Key 0 is normally the user’s own line.',
          'MARP marks the phone whose forwarding rules count, when several phones share the number.',
          'If the same DN prints more than one TN, the number is shared.',
        ],
        sample: { steps: ['ld 20', 'prt', 'dnb', ['0', 'Customer 0.'], '4201', ['', 'DATE, PAGE and DES are filters. Enter skips them.'], '', ''] },
      },
      {
        heading: 'Step 2: the full setup (TNB)',
        body: 'PRT TNB prints everything about one TN. Read these lines first:',
        points: [
          'TYPE: the model. LD 11 asks for it when you change the phone.',
          'FDN and HUNT: where the call goes when nobody answers, and when the line is busy. 5555 is voicemail here.',
          'NCOS: how far the phone may call. A higher number may usually call further.',
          'CLS: the list of switches (see below).',
          'KEY: what each button does.',
        ],
        sample: { steps: ['ld 20', 'prt', 'tnb', '4 0 1 1', '', '', ''] },
      },
      {
        heading: 'How to read the CLS block',
        body: 'Class of service (CLS) is a list of about 90 on/off switches. Each switch always sits in the same place, and it prints one of two codes: one for allowed, one for denied. You only need a few:',
        points: [
          'UNR or TLD: may dial everything, or no toll calls.',
          'HFA or HFD: hands-free speaker on or off.',
          'MWA or MWD: message lamp on or off.',
          'FNA or FND: forward on no answer, on or off.',
          'HTA or HTD: hunt when busy, on or off.',
          'PUA or PUD: may pick up other people’s calls, or not.',
        ],
      },
    ],
    tryIt: 'Print DN 4200 with DNB. It is on two phones. Which one has MARP?',
  },
  {
    id: 'error-alarm-decoder',
    category: 'start-here',
    title: 'Error Codes and Alarms, Without Panic',
    summary: 'The switch answers mistakes with a code, not a sentence. The first letters already tell you where to look.',
    sections: [
      {
        heading: 'The letters name the area, the digits name the problem',
        body: 'An error never leaves half a change behind. The switch prints the code and asks the same question again, or returns to REQ.',
        points: [
          'OVL: login, or opening a load.',
          'SCH: your answer broke a rule while changing data.',
          'NPR: LD 32 and the hardware behind phones and cards.',
          'PRI: the digital line to the carrier.',
        ],
        sample: {
          errors: ['SCH0099', 'SCH0128'],
          steps: ['ld 11', ['change', 'Not a valid request.'], 'chg', '3904', ['4 0 1 9', 'SCH0128: nothing is programmed on that TN.'], '****'],
        },
      },
      {
        heading: 'Look up a code without losing your place',
        body: 'Type ! and Enter. You get a > while your question waits. Type ERR and the code. After the answer, the same question comes back.',
        sample: {
          errors: ['SCH0127'],
          steps: ['ld 11', 'new', '3904', ['4 0 1 1', 'Alice’s port.'], ['!', 'Step out for a moment.'], 'err sch0127', ['**', 'Back at TN. Start again from REQ.'], '****'],
        },
      },
      {
        heading: 'Messages that appear by themselves',
        body: 'A maintenance terminal also prints events. Some are routine and some are real trouble:',
        points: [
          'TIM001: the hourly time stamp. Ignore it.',
          'AUD000: the background check found nothing. Ignore it.',
          'XMI001: a card stopped answering. Look in LD 32.',
          'DTA021: the digital line to the carrier went down. Look in LD 60 and LD 96.',
        ],
        sample: { steps: [{ act: (env) => triggerFault(env, 'XMI001'), note: 'A card stops answering while nobody types.' }, ['ld 32', 'The first thing to do: look.'], ['stat 4 0', 'Card 2 is down.'], '****'] },
      },
    ],
    tryIt: 'In LD 20, type ! and Enter, then err sch0127. The Explain tab also shows the last error in plain words.',
  },

  {
    id: 'tty-basics',
    category: 'basics',
    title: 'Logging In, Lockout and the Escape Keys',
    summary: 'How a session starts, what happens after wrong passwords, and the keys that work inside every load.',
    sections: [
      {
        heading: 'Starting a session',
        body: 'Press Enter to wake the port. It prints a header with the time and the port number. Type LOGI and your user name, then the password at PASS?. Nothing shows while you type the password. That is normal. When you are done, LOGO logs you out.',
        code: '>logi admin1\nPASS?\n>',
      },
      {
        heading: 'Wrong passwords',
        body: 'Each failed login prints OVL428. After too many in a row, the port locks and prints OVL400. The limit is FLTH in LD 17 (3 by default) and the lock time is LOCK. In the lab a lock lasts 60 seconds, or use the clear-lock button in the toolbar.',
      },
      {
        heading: 'Keys that work inside a load',
        body: 'Learn these before anything else:',
        points: [
          'Enter: take the default, keep the old value, or skip.',
          '?: list valid answers. Only at questions that end with a colon.',
          '*: ask the same question again.',
          '**: drop this entry and go back to REQ.',
          '****: close the load. An unfinished entry is thrown away.',
          '!: get a > for WHO or ERR, then come back to the same question.',
        ],
        sample: { steps: ['ld 20', ['?', 'REQ ends with a colon, so ? works.'], 'prt', 'tnb', ['*', 'Asks TN again.'], ['**', 'Back to REQ.'], '****'] },
      },
      {
        heading: 'One exception: ADAN in LD 17',
        body: 'In LD 17 you can edit several ports in a row. After each one the question ADAN comes back. **** at that question saves the ports you finished. In the middle of a port, **** still throws that port away.',
      },
      {
        heading: 'Only one person per load',
        body: 'The switch does not let two terminals work in the same load at once. The second one gets OVL429. WHO shows who is logged in and where.',
        sample: { steps: ['who'] },
      },
    ],
    tryIt: 'Log in, open LD 20, try ?, * and **, and leave with ****.',
  },
  {
    id: 'ram-vs-edd',
    category: 'basics',
    title: 'Working Memory and the Saved Database (EDD)',
    summary: 'Why a change can work all day and be gone after a restart, and how to be sure it is saved.',
    sections: [
      {
        heading: 'Two copies',
        body: 'The switch works from memory. Every change goes there and is active at once. The disk holds a second copy, which is read only when the switch starts. Until you save, the two are different.',
      },
      {
        heading: 'Save with EDD, prove it with DAT',
        body: 'EDD in LD 43 writes memory to disk. This is called a data dump. DAT lists the saved copies with a time and a sequence number. After a good EDD the number of Main is one higher.',
        sample: { steps: ['ld 43', ['dat', 'Main is number 5742.'], ['edd', 'Wait for DATADUMP COMPLETE.'], ['dat', 'Main is now 5743. The old one moved to Secondary.'], '****'] },
      },
      {
        heading: 'When not to save',
        body: 'Not saving is your undo. If a change goes wrong, do not run EDD. In the lab, "Reload system" restarts from the saved copy and your change is gone. On a real switch a restart drops calls, so it is a last resort: undo the change by hand instead.',
      },
      {
        heading: 'Turning equipment on is a change too',
        body: 'It is not only LD 10 and LD 11. In the lab, a phone you enable with LD 32 is disabled again after a reload if you did not save.',
      },
    ],
    tryIt: 'Enable 4 0 2 2 in LD 32, click Reload system, and look again. Then repeat it with an EDD in between.',
  },
  {
    id: 'hardware-tn',
    category: 'basics',
    title: 'Addresses: Loops, Shelves, Cards and Units',
    summary: 'Read any TN at a glance: four numbers for phones, two for digital trunks, and a virtual loop for IP phones.',
    sections: [
      {
        heading: 'Four numbers for a phone',
        body: 'A TN goes from big to small: loop, shelf, card, unit. You can leave out the zeros in front. The switch prints them anyway.',
        code: '004 0 01 03\n |  |  |  unit: the port on the card (0 to 31)\n |  |  card: the slot (1 to 10)\n |  shelf (0 or 1)\n loop: a multiple of 4',
      },
      {
        heading: 'The cards in this lab',
        body: 'The card decides what can be connected. The wrong kind of phone gives SCH0126.',
        points: [
          'NT8D02: digital phones. Units 0 to 15 are voice, 16 to 31 are data.',
          'NT8D09: analog phones, 16 units.',
          'NT8D14: analog trunks, 8 units.',
          'NT8D15: E&M trunks (lines between two switches), 4 units.',
        ],
        sample: { steps: ['ld 32', ['stat 4 0', 'The cards on loop 4, shelf 0.'], ['stat 4 0 1', 'The units on card 1.', 8], '****'] },
      },
      {
        heading: 'IP phones: a loop that is not there',
        body: 'An IP phone is on the network, not on a card. It still needs a TN, so the switch keeps a virtual loop for them. In this lab that is loop 96. The status word is different too: an IP phone can be programmed and still not be registered.',
      },
      {
        heading: 'Digital trunks: loop and channel',
        body: 'A digital line to the carrier is a loop of its own, with channels in place of cards and units. So its TN has two numbers: 12 1 is channel 1 on loop 12. On a T1 line, channels 1 to 23 carry calls and channel 24 carries the signalling.',
      },
    ],
    tryIt: 'Open the hardware tree in Inspect. Find a phone, an IP phone and a trunk channel, and say each TN out loud.',
  },
  {
    id: 'day1-recon-checklist',
    category: 'basics',
    title: 'The First 15 Minutes on an Unknown Switch',
    summary: 'A safe round of read-only commands to do before you change anything on a switch you do not know.',
    sections: [
      {
        heading: '1. What is it, is there room, and is it saved?',
        body: 'ISSP tells you the model and the release. That decides how you write a TN. SLT shows free licences. DAT shows how old the last backup is.',
        sample: { steps: ['ld 22', ['issp', 'CS 1000E: TNs have four parts.'], ['slt', 'Look at LEFT.'], '****', 'ld 43', 'dat', '****'] },
      },
      {
        heading: '2. What is already broken?',
        body: 'Write down what is disabled before you start. Otherwise you may be blamed for it later, or spend time repairing something that was off on purpose.',
        sample: { steps: ['ld 32', ['ldis 4 0', 'Two units are off.'], '****', 'ld 60', 'stat', '****', 'ld 96', ['stat dch', 'The link to the carrier is up.'], '****', 'ld 117', ['stat iset all', 'One IP phone is not registered.'], '****'] },
      },
      {
        heading: '3. How do calls leave the building?',
        body: 'Print the routes and count their trunks. Then you know what "outside line" means on this switch.',
        sample: { steps: ['ld 21', 'prt', 'rdb', '0', ['0', 'DES gives the purpose, TKTP the kind of trunk.'], 'ltm', '0', ['1', 'The trunks on route 1.'], '****'] },
      },
      {
        heading: '4. Keep the output',
        body: 'Copy the whole session to a file with the date in its name. Before every later change, print the phone or route again and keep that too. It is the quickest way back.',
      },
    ],
    tryIt: 'Do the round yourself without looking at the list. You are ready when nothing in it surprises you.',
  },
];
