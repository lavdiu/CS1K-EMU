// @ts-check
import { dialFromPhone } from '../../../engine/call-sim.js';
import { placeCall, triggerFault } from '../../simulate.js';

/** Track "Troubleshoot". @type {import('../lessons.js').LessonSource[]} */
export const MAINTENANCE_LESSONS = [
  {
    id: 'pri-dch-troubleshooting',
    category: 'maintenance',
    title: 'The Digital Line to the Carrier Is Down (PRI and D-Channel)',
    summary: 'Two things must be up before anyone can call out: the loop in LD 60 and the D-channel in LD 96.',
    sections: [
      {
        heading: 'Two layers',
        body: 'A PRI is one cable with many channels. On a T1, channels 1 to 23 carry the calls. Channel 24 is the D-channel, which carries the messages that set up each call. If the D-channel is down, the cable can be perfect and still nobody can call.',
      },
      {
        heading: 'What healthy looks like',
        approx: 'The T1 channel list is adapted from an E1 capture. The counter layout is a guess.',
        body: 'Learn the good picture first, so you notice when something is off.',
        points: [
          'ALARM STATUS: NO ALARM. A red alarm means no signal arrives, so call the carrier.',
          'Channels: IDLE or BUSY. DSBL means someone turned it off.',
          'LCNT counters at zero. SLIP counts clock problems, BPV and CRC count line errors.',
          'D-channel: OPER (we enabled it) and EST ACTV (the far end answers).',
        ],
        sample: { steps: ['ld 60', ['stat 12', 'The loop and its channels.', 8], 'lcnt 12', '****', 'ld 96', 'stat dch', '****'] },
      },
      {
        heading: 'Bring it back',
        body: 'After the carrier repairs the line, enable from the bottom up: loop, D-channel, then the link to the far end.',
        sample: {
          setup: (env) => triggerFault(env, 'DTA021'),
          steps: ['ld 60', ['stat 12', 'The loop is down.', 5], ['enll 12', '1. The loop.'], '****', 'ld 96', ['stat dch', 'Still no link.'], ['enl dch 5', '2. The D-channel.'], ['est dch 5', '3. Set up the link.'], ['stat dch', 'Working.'], '****'],
        },
      },
      {
        heading: 'Take it down for work',
        body: 'The other way round: DIS DCH in LD 96 first, then DISL in LD 60. In the wrong order you get PRI010. Remember that DISL cuts every call on the line.',
      },
    ],
    tryIt: 'Raise "PRI loop 12 down" with fault injection in Inspect. Repair it, then make an outside call to prove it.',
  },
  {
    id: 'dch-message-trace',
    category: 'maintenance',
    title: 'Watching Call Messages on the D-Channel',
    summary: 'When some outside calls fail, the D-channel messages show who ended the call and why.',
    sections: [
      {
        heading: 'When to use a trace',
        body: 'The line is up, but calls to one number fail, or callers hear a message. LD 60 will not explain that. The D-channel carries a message for each step of a call, and a rejected call contains a reason, called the cause.',
      },
      {
        heading: 'A normal call',
        approx: 'The trace commands are documented. The message layout in the lab is simplified.',
        body: 'MSGI shows messages that come in, MSGO messages that go out. Both print on a maintenance terminal while people call.',
        sample: {
          steps: [
            'ld 96', ['enl msgi 5', 'Incoming messages.'], ['enl msgo 5', 'Outgoing messages.'],
            { act: ({ store, session, now }) => { dialFromPhone({ store, session, fromTn: '004 0 01 01', dialed: '98005551234', now }); }, note: 'Alice dials 9 800 555 1234. SETUP goes out, the carrier accepts (PROCEED), it rings (ALERT), someone answers (CONF).' },
            '****',
          ],
        },
      },
      {
        heading: 'A failed call',
        approx: 'The trace layout in the lab is simplified.',
        body: 'Look for DISC and the cause. If DISC comes in (IMSG), the carrier or the far end ended the call. If it goes out (OMSG), your side did.',
        sample: {
          steps: [
            'ld 96', 'enl msgi 5', 'enl msgo 5',
            { act: ({ store, session, now }) => { dialFromPhone({ store, session, fromTn: '004 0 01 02', dialed: '98005551234', carrierCause: 1, now }); }, note: 'Bob calls a number that does not exist.' },
            ['dis msgi 5', 'Turn it off when you are done.'], 'dis msgo 5', '****',
          ],
        },
      },
      {
        heading: 'The causes you will meet most',
        body: 'These numbers are the same with every carrier, so you can quote them in a ticket:',
        points: [
          '1: the number does not exist. Check the digits you send.',
          '16: normal end of a call. Not a fault.',
          '17: busy.',
          '19: nobody answered.',
          '21: rejected by the far end.',
          '28: wrong number format. Often a digit too many or too few, so look at the digit table (DMI) in LD 86.',
          '34: no free channel.',
          '41: temporary fault in the network.',
        ],
      },
      {
        heading: 'Always turn it off',
        body: 'On a busy switch a trace prints without stopping and fills your screen. STAT MON shows which traces are on.',
      },
    ],
    tryIt: 'Turn on MSGI and MSGO for D-channel 5. In Inspect, make an outside call with a carrier rejection, and find the cause.',
  },
  {
    id: 'clock-sync',
    category: 'maintenance',
    title: 'The Clock Behind Digital Lines (LD 73 and LD 60)',
    summary: 'Clicks on calls, fax errors and dropped modems often have one cause: two switches that do not keep the same time.',
    sections: [
      {
        heading: 'Why a clock matters',
        body: 'A digital line sends thousands of samples per second. Both ends must send at exactly the same speed. If they differ a little, now and then a piece is lost or doubled. This is a slip. In speech you hear a click. A fax may fail. So the switch copies its clock from the carrier.',
      },
      {
        heading: 'Read the settings (LD 73)',
        approx: 'The questions are only partly confirmed.',
        body: 'PREF is the loop the switch copies its clock from. SREF is the second choice, if you have another digital line. SLIP is the number of slips before an alarm.',
        sample: { steps: ['ld 73', 'prt', ['ddb', 'PREF is loop 12. There is no second line here, so SREF is empty.'], '****'] },
      },
      {
        heading: 'See what the clock is doing (LD 60)',
        approx: 'The SSCK and TRCK output is a guess.',
        body: 'LD 73 says what should happen. SSCK in LD 60 says what is happening. LOCKED to the PREF loop is good.',
        sample: { steps: ['ld 60', 'ssck', ['lcnt 12', 'SLIP should stay the same when you look again later.'], '****'] },
      },
      {
        heading: 'Slips keep counting. What now?',
        body: 'Go through these in order:',
        points: [
          '1. SSCK: is the clock locked, and to the right loop?',
          '2. If the clock controller is disabled: ENL CC.',
          '3. If it runs free or follows the second line: TRCK PCK makes it follow PREF again.',
          '4. If it is locked and slips go on, ask the carrier to test the line.',
          'Never use a line to another PBX as PREF when you also have one to a carrier. The carrier has the better clock.',
        ],
      },
    ],
    tryIt: 'Disable the clock controller with DIS CC in LD 60, look at SSCK, then repair it.',
  },
  {
    id: 'call-trace-health',
    category: 'maintenance',
    title: 'Following a Live Call (LD 80)',
    summary: 'See who is talking to whom, on which trunk, while the call is still going on.',
    sections: [
      {
        heading: 'Four ways to find the call',
        body: 'Use whatever you know about it:',
        points: [
          'TRAC 0 4201: by customer and number.',
          'TRAC 4 0 1 1: by TN.',
          'TRAD 12 1: by digital channel.',
          'TRIP 10.10.20.10: by the IP address of an IP phone.',
        ],
      },
      {
        heading: 'Reading the answer',
        body: 'ORIG is the caller, TERM the other side. DIAL DN is what was dialled. ESTD means the two are connected. IDLE TN means no call at this moment.',
        sample: {
          setup: ({ store }) => { placeCall(store, '004 0 01 01', '004 0 01 00'); },
          steps: ['ld 80', ['trac 0 4201', 'Alice is calling Reception.'], ['trac 4 0 1 2', 'Bob is not in a call.'], '****'],
        },
      },
      {
        heading: 'What it is good for',
        body: 'It only helps while the call is up, so keep the user on the phone.',
        points: [
          'Noise on outside calls: trace a few of them. If it is always the same trunk, disable that trunk.',
          'A trunk that is always busy: trace it. If there is no real call, the trunk hangs.',
          'A strange number on the display: find out where the call comes from.',
        ],
      },
    ],
    tryIt: 'Start a call in the call simulator in Inspect, then find it once by number and once by TN.',
  },
  {
    id: 'io-background-tests',
    category: 'maintenance',
    title: 'Ports, Links and Self-Tests (LD 30, 37, 45, 48, 137)',
    summary: 'Five small maintenance loads. You need them rarely, but then you need to know which one.',
    sections: [
      {
        heading: 'Which one for which problem?',
        body: 'Start from the complaint:',
        points: [
          'A terminal or the call-record printer is dead: LD 37.',
          'A phone sounds bad or fails although it is IDLE: LD 30.',
          'Did the switch test itself last night? LD 45.',
          'A computer application lost the switch: LD 48, then LD 137.',
        ],
      },
      {
        heading: 'Ports (LD 37)',
        approx: 'The output is a guess.',
        body: 'Each terminal, printer or network session uses a port (TTY). STAT lists them. You cannot disable the port you are using.',
        sample: { steps: ['ld 37', ['stat', 'Port 1 is disabled.'], 'enl tty 1', ['tty 1', 'Send a test pattern.'], '****'] },
      },
      {
        heading: 'Test the speech path (LD 30)',
        body: 'Go from large to small until a test fails. That is where the fault is.',
        sample: { steps: ['ld 30', ['loop 4', 'The loop.'], ['shlf 4 0', 'The shelf.'], ['untt 4 0 1 0', 'One phone.'], '****'] },
      },
      {
        heading: 'Background tests (LD 45)',
        approx: 'The commands and output are partly guesses.',
        body: 'The switch tests itself at night. AUD000 means it found nothing. You can also start a test by hand.',
        sample: { steps: ['ld 45', 'stat', 'test 4', 'aud', '****'] },
      },
      {
        heading: 'Links to computers (LD 48 and LD 137)',
        approx: 'STAT ELAN follows a real capture. The LD 137 output is a guess.',
        body: 'The ELAN is the management network of the switch. Voicemail and call-center software use it. If LD 48 is not ACTIVE, check the network link in LD 137.',
        sample: { steps: ['ld 48', 'stat elan', '****', 'ld 137', 'stat elnk', 'stat host', '****'] },
      },
    ],
    tryIt: 'Enable port 1, send a test pattern, then check the ELAN.',
  },
  {
    id: 'cpu-redundancy',
    category: 'maintenance',
    title: 'Two Processors: Checking and Switching (LD 135)',
    summary: 'A large system has a spare processor. Learn how to see that it is ready, and how to switch to it.',
    sections: [
      {
        heading: 'One works, one follows',
        body: 'The active processor runs the switch. The standby one keeps a copy of the memory. If the active one fails, the standby takes over. This only works when both are in step, and then the state is REDUNDANT.',
      },
      {
        heading: 'Check before anything else',
        approx: 'The commands exist. The output in the lab is a guess.',
        body: 'Look for REDUNDANT twice: system and disk. The health numbers should be equal.',
        sample: { steps: ['ld 135', 'stat cpu', '****'] },
      },
      {
        heading: 'A planned switchover',
        approx: 'The output is a guess, and so is "calls preserved". Plan it outside working hours.',
        body: 'Save first (EDD). SCPU makes the standby processor active. Check afterwards that the other number is active.',
        sample: { steps: ['ld 43', ['edd', 'Save first.', 1], '****', 'ld 135', 'scpu', ['stat cpu', 'CPU 1 is active now.', 3], '****'] },
      },
      {
        heading: 'Split and join',
        approx: 'The replies in the lab are guesses.',
        body: 'SPLIT separates the two processors for maintenance. As long as they are split you have no spare, and SCPU is refused with CCED014. JOIN puts them together again. Never leave the site while they are split.',
        sample: { errors: ['CCED014'], steps: ['ld 135', 'split', ['scpu', 'Refused.'], 'join', ['stat cpu', 'Redundant again.', 3], '****'] },
      },
    ],
    tryIt: 'Check the state, switch to the other processor, check again, and switch back.',
  },
  {
    id: 'clock-dst',
    category: 'maintenance',
    title: 'Date, Time and Summer Time (LD 2)',
    summary: 'A wrong clock makes every call record, alarm and backup time wrong. It takes one minute to check.',
    sections: [
      {
        heading: 'Read and set',
        body: 'TTAD prints day, date and time. STAD sets them: day, month, year, hour, minute, second. The day comes first, also in the United States. STAD 12 28 is refused with SCH0600.',
        sample: { steps: ['ld 2', 'ttad', ['stad 28 12 2026 08 30 00', '28 December 2026, 08:30.'], 'ttad', '****'] },
      },
      {
        heading: 'Summer time',
        approx: 'These commands are not confirmed for your release.',
        body: 'FWTM is when the clock goes forward and BWTM when it goes back: month, week, day, hour. L means the last week of the month. SDST turns the automatic change on or off.',
        points: ['United States: second Sunday in March, first Sunday in November. This is the setting in the lab.', 'European Union: last Sunday in March, last Sunday in October.'],
        sample: { steps: ['ld 2', ['tdst', 'The present rule.'], ['fwtm mar l sun 2', 'Europe: forward.'], ['bwtm oct l sun 3', 'Europe: back.'], 'tdst', '****'] },
      },
      {
        heading: 'If the time is wrong again next week',
        body: 'Then something else sets it, or the hardware clock drifts. Phones and voicemail can also have their own clock. Compare them before you blame the switch.',
      },
    ],
    tryIt: 'Print the time and the summer-time rule. Set the rule for where you live, then save.',
  },
  {
    id: 'tty-security-hardening',
    category: 'maintenance',
    title: 'Securing the Terminals (LD 17)',
    summary: 'Limit password guessing, log out forgotten sessions, and give each port only the messages it needs.',
    sections: [
      {
        heading: 'Passwords and lockout (TYPE PWD)',
        approx: 'The questions are documented. The lab shortens the lock time to 60 seconds.',
        body: 'Change these three together:',
        points: [
          'FLTH: how many wrong passwords in a row before the port locks.',
          'LOCK: how many minutes it stays locked.',
          'LOUT: after how many quiet minutes the session is logged out.',
        ],
        sample: { steps: ['ld 17', 'chg', 'pwd', ['5', 'Five tries.'], ['30', 'Locked for 30 minutes.'], ['15', 'Logged out after 15 quiet minutes.'], '****', 'ld 22', 'prt', ['pwd', 'Read it back.'], '****'] },
      },
      {
        heading: 'What each port may see (TYPE ADAN)',
        body: 'Every port has a USER list that says which messages it gets:',
        points: [
          'SCH: may change data.',
          'MTC: maintenance messages and alarms.',
          'BUG: software messages.',
          'TRF: traffic reports.',
          'CTY: call records.',
          'A port for a printer needs only what it prints. Leave SCH out.',
        ],
      },
      {
        heading: 'Do not lock yourself out',
        body: 'You may be changing the port you use. Keep a second session open on another port before you change ADAN. Answer every question of a port until ADAN comes back, or the change is lost. Do not save with EDD until you have logged in again and it works.',
      },
      {
        heading: 'A short checklist',
        body: 'Good habits that cost nothing:',
        points: [
          'No default passwords.',
          'One account per person, so the history shows who did what.',
          'Give people who only look a user that may only print. USER1 in the lab is one.',
          'Disable ports nobody uses (LD 37).',
        ],
      },
    ],
    tryIt: 'Set FLTH to 5 and LOUT to 15, read them back in LD 22, then save.',
  },
  {
    id: 'db-recovery-import',
    category: 'maintenance',
    title: 'Undo, Backup and Import in the Lab',
    summary: 'How to go back after a mistake, how to keep your lab, and how to practise with your own phones.',
    sections: [
      {
        heading: 'What have I changed?',
        body: 'Inspect shows the difference between working memory and the saved copy. Look at it before every EDD. If it lists something you did not expect, do not save.',
      },
      {
        heading: 'Going back',
        body: 'Three levels, from small to large:',
        points: [
          'Reload system: back to the last EDD.',
          'Import JSON: back to a file you exported earlier.',
          'Reset lab: back to the starting database.',
        ],
      },
      {
        heading: 'On a real switch',
        body: 'There is no diff. Your protection is the printout you made before the change, and the backup from LD 43. Make an EDD before a big job, so the saved copy is a good starting point. Then do not save again until everything is tested.',
      },
      {
        heading: 'Practise with your own phones',
        body: 'Import TNB reads the text of a PRT TNB printout and builds those phones in the lab. Remove real names and numbers from the file first. The file stays in your browser.',
      },
    ],
    tryIt: 'Change a phone, look at the diff in Inspect, then click Reload system and see it disappear.',
  },
  {
    id: 'change-window',
    category: 'maintenance',
    title: 'A Planned Change, From Printout to Save',
    summary: 'One routine for every change on a live switch: know the way back before you touch anything.',
    sections: [
      {
        heading: 'Before: make the way back',
        body: 'Most bad nights start with a change that nobody can undo. These steps take five minutes:',
        points: [
          '1. Write down each change as a line you can type, and next to it the line that undoes it.',
          '2. Write down the tests, and a time at which you stop and go back.',
          '3. Print everything you are going to touch, and keep the text.',
          '4. Save with EDD, so the saved copy is the good starting point.',
        ],
        sample: { steps: ['ld 20', 'prt', 'dnb', '0', ['4204', 'Dave. His number will change to 4254.'], '', '', ['', 'Keep this: number, port, key and name.'], '****', 'ld 43', ['edd', 'The good starting point.', 1], '****'] },
      },
      {
        heading: 'During: one change at a time',
        body: 'Do one thing, look at the result, then do the next. The name belongs to the number, so a new number needs its name again.',
        sample: { steps: ['ld 11', 'chg', '2616', '4 0 1 4', 'yes', ['key 0 scr 4254', 'The new number.'], '', '****', 'ld 95', 'out', 'name', '0', '', ['4204', 'The old name goes.'], '', 'new', 'name', '0', '', ['4254', 'The new number gets it.'], 'Dave,Miller', '', '', '', '****'] },
      },
      {
        heading: 'Test before you save',
        body: 'Print again and compare it with the first printout. Only the planned lines may differ. Then test like a user: call the phone, call out from it, leave a voicemail. Look also at who used the old number: forwarding, hunt groups, speed call lists and incoming numbers.',
      },
      {
        heading: 'Save, or go back',
        body: 'All tests good: EDD, and write down what you did. A test fails and the time is up: type the undo lines and print again. Do not save while things are half done, because that puts the fault in the saved copy as well.',
      },
      {
        heading: 'What about a restart?',
        approx: 'How a real switch loads its saved copy, and what its nightly routine saves, is not in our sources. Ask whoever supports your switch.',
        body: 'In the lab, Reload system brings back the last EDD in a second. On a live switch, do not plan on a restart as your undo: it can cut off everybody. Also look at the times in DAT. If a dump is made every night, a half-finished change will be saved then too, so never leave one overnight.',
        sample: { steps: ['ld 43', ['dat', 'When were the last copies made?'], '****'] },
      },
    ],
    tryIt: 'Open Labs and do 53 (a planned change), then 54 (a change that has to be undone).',
  },
];
