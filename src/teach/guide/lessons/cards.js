// @ts-check
import { triggerFault } from '../../simulate.js';

/** Track "Cards and loops". @type {import('../lessons.js').LessonSource[]} */
export const CARD_LESSONS = [
  {
    id: 'card-loading-adding',
    category: 'cards',
    title: 'Adding Cards, Virtual Loops and Digital Loops',
    summary: 'A phone needs a port, and a port needs a card or a loop. This is how you add them.',
    sections: [
      {
        heading: 'Which load adds what?',
        body: 'The three kinds of equipment are added in different places:',
        points: [
          'A line or trunk card: LD 17, TYPE CEQU, at MG_CARD.',
          'A digital loop to the carrier: LD 17, TYPE CEQU, at DLOP.',
          'A virtual loop for IP phones: LD 97, TYPE SUPL.',
        ],
      },
      {
        heading: 'Find an empty slot',
        approx: 'No capture of a LUC printout was found, so its layout is a guess.',
        body: 'LUC in LD 20 lists the unused slots on a shelf. Slot 0 is never offered: a phone on card 0 gives SCH0124.',
        sample: { steps: ['ld 20', 'luc', '4 0', '****'] },
      },
      {
        heading: 'Add a line card and check it',
        approx: 'MG_CARD is a real question. Giving the card type on the same line is a lab simplification.',
        body: 'Skip DLOP with Enter, then give loop, shelf, slot and type. Check in LD 32: STAT shows the card, and IDC asks the card itself for its part number.',
        sample: { steps: ['ld 17', 'chg', 'cequ', ['', 'No digital loop this time.'], '4 0 5 nt8d02', '****', 'ld 32', ['stat 4 0', 'Card 5 is there.'], ['idc 4 0 5', 'The card answers.'], '****'] },
      },
      {
        heading: 'Add a virtual loop for more IP phones',
        approx: 'The questions are documented. The SUP000 banner and the print layout are guesses.',
        body: 'Use a free multiple of 4 with a V in front. Print first, so you do not pick one that is taken.',
        sample: { steps: ['ld 97', 'prt', 'supl', 'chg', 'supl', ['v100', 'V means virtual.'], '****'] },
      },
      {
        heading: 'Add a digital loop',
        approx: 'The lab creates the D-channel together with the loop.',
        body: 'Give the loop number, PRI for a T1 or PRI2 for an E1, and the framing your carrier uses. After that you still need a route (LD 16) and trunks (LD 14) before anyone can call. The lesson about building a route shows the rest.',
        sample: { steps: ['ld 17', 'chg', 'cequ', ['16 pri esf', 'T1 on loop 16.'], '', '****', 'ld 60', 'stat', '****'] },
      },
    ],
    tryIt: 'Add an NT8D02 card in slot 5, check it with IDC, then add virtual loop V100. Save with EDD.',
  },
  {
    id: 'card-disable-enable',
    category: 'cards',
    title: 'Turning Equipment Off and On',
    summary: 'Every size of equipment has a disable and an enable command. The order matters.',
    sections: [
      {
        heading: 'The commands in LD 32',
        body: 'The last letter says how big the thing is. DIS turns off, ENL turns on.',
        points: [
          'DISU and ENLU: one unit (one phone).',
          'DISC and ENLC: one card.',
          'DISS and ENLS: one shelf.',
          'DISL and ENLL: one whole loop.',
          'DISI: a card, but only when nobody is using it.',
        ],
      },
      {
        heading: 'DISC cuts calls, DISI does not',
        approx: 'Both commands are documented. The UNIT BUSY text is a lab message.',
        body: 'DISC turns the card off at once, and everyone on it loses their call. DISI refuses with UNIT BUSY while a unit on the card is in a call. During working hours, use DISI.',
        sample: { steps: ['ld 32', 'disi 4 0 2', ['stat 4 0', 'Card 2 is off.'], '****'] },
      },
      {
        heading: 'Work from big to small when you enable',
        approx: 'The CARD DSBL reply is a lab message.',
        body: 'A unit cannot come up on a disabled card, and a card cannot come up on a disabled loop. Enable the loop first, then the card, then the unit.',
        sample: { steps: ['ld 32', 'disc 4 0 2', ['enlu 4 0 2 0', 'Refused: the card is off.'], ['enlc 4 0 2', 'Card first.'], ['stat 4 0 2 0', 'The phone is back.'], '****'] },
      },
      {
        heading: 'Digital trunks use other loads',
        body: 'LD 32 answers NPR301 for a digital loop. Use LD 60 for the loop and LD 96 for its D-channel. To take it down, the D-channel goes first. To bring it back, the loop goes first.',
        sample: { errors: ['NPR301', 'PRI010'], steps: ['ld 32', ['disl 12', 'Wrong load.'], '****', 'ld 60', ['disl 12', 'Right load, wrong order: the D-channel is still up.'], '****', 'ld 96', 'dis dch 5', '****', 'ld 60', ['disl 12', 'Accepted.'], '****'] },
      },
    ],
    tryIt: 'Turn card 4 0 2 off with DISI, check it with STAT, and turn it on again.',
  },
  {
    id: 'card-troubleshooting',
    category: 'cards',
    title: 'Finding a Faulty Card, Port or Phone',
    summary: 'Go from the whole system down to one port, and let the switch tell you where the fault is.',
    sections: [
      {
        heading: 'Start wide, then zoom in',
        body: 'Each step takes seconds and rules out a lot. How many phones are dead tells you where to look: one phone means the port or the cable, all phones on a card mean the card.',
        sample: { steps: ['ld 32', ['stat', 'DSBL totals for each loop.'], ['stat 4 0', 'Are all cards enabled?'], ['ldis 4 0', 'Which units are off?'], ['stat 4 0 2 2', 'One unit.'], '****'] },
      },
      {
        heading: 'A card stopped answering (XMI001)',
        approx: 'The alarm follows a real one. The ECNT output is a guess.',
        body: 'The alarm gives the address of the card. Look at its state, enable it, and ask it for its part number. If it does not come up, reseat or replace it.',
        sample: {
          setup: (env) => triggerFault(env, 'XMI001'),
          steps: ['ld 32', ['stat 4 0', 'Card 2 is down.'], 'enlc 4 0 2', ['idc 4 0 2', 'The card answers again.'], ['ecnt card 4 0 2', 'Its error counters.'], '****'],
        },
      },
      {
        heading: 'What the replies mean',
        approx: 'The codes are documented. The IDU layout is a guess.',
        body: 'IDU asks the phone itself. The reply tells you which side the fault is on.',
        points: [
          'IDLE: ready for calls.',
          'BUSY: in a call. That is good news.',
          'DSBL: turned off. Use ENLU.',
          'UNEQ: nothing is programmed on this port.',
          'NPR503: a digital phone does not answer. It is off, unplugged or broken.',
          'NPR048: an IP phone is not registered.',
        ],
        sample: { errors: ['NPR048'], steps: ['ld 32', ['idu 4 0 1 1', 'This phone answers.'], ['idu 96 0 0 3', 'This one is not on the network.'], '****'] },
      },
      {
        heading: 'Phone, cable or port?',
        approx: 'NPR503 is documented. In the lab STAT stays IDLE when a phone is broken or unplugged. A real switch may show it differently.',
        body: 'When the port is not switched off but the phone does not answer, the fault is outside the database. Three swaps with a phone that works find it. Do them before you replace anything.',
        points: [
          'A working phone works on this jack: the old phone is broken.',
          'It is dead on the jack but works at the port in the wiring closet: the cable is broken.',
          'It is dead at the port too: the port is broken. Move the number to a free port with MOV in LD 11 and save.',
        ],
      },
      {
        heading: 'Test the path with LD 30',
        body: 'LD 32 shows state. LD 30 tests the path through the network. Run it after a repair. OK means the test passed.',
        sample: { steps: ['ld 30', ['loop 4', 'The whole loop.'], ['untt 4 0 1 0', 'One phone.'], '****'] },
      },
    ],
    tryIt: 'Open Labs, choose Random Faults, and solve three in a row without a hint.',
  },
];
