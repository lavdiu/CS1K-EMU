// @ts-check
import { placeSipCall } from '../../../engine/call-sim.js';

/** Track "Trunks and dial plan". @type {import('../lessons.js').LessonSource[]} */
export const TRUNK_LESSONS = [
  {
    id: 'trunks-and-routes',
    category: 'trunks-esn',
    title: 'Trunks and Routes: How They Fit Together',
    summary: 'A trunk is one outside line. A route is a group of them. Learn to read both.',
    sections: [
      {
        heading: 'Trunk, route, dial plan',
        body: 'One trunk carries one call. Trunks that do the same job are put in a route. The dial plan sends a call to a route, and the route picks a free trunk. So users never choose a trunk.',
        points: [
          'LD 16: the route and how it behaves.',
          'LD 14: the trunks. RTMB says which route a trunk belongs to, and its place in it.',
          'LD 21: prints both. It cannot change anything.',
        ],
      },
      {
        heading: 'Read a route',
        body: 'These are the lines to look at:',
        points: [
          'TKTP: the kind of trunk. COT is a plain outside line, DID also lets callers dial an extension directly, TIE goes to another PBX.',
          'ISDN and DCH: a digital route, and the D-channel it needs.',
          'ICOG: incoming, outgoing or both (IAO).',
          'SRCH: LIN always starts at the first trunk, RR takes turns.',
          'ACOD: a code to reach this route directly. For testing.',
          'TARG: the phone groups (TGAR) that may not use that code.',
        ],
        sample: { steps: ['ld 21', 'prt', 'rdb', '0', '0', '****'] },
      },
      {
        heading: 'Count its trunks',
        body: 'LTM lists the members of a route. The number of members is the number of calls that fit at the same time.',
        sample: { steps: ['ld 21', 'ltm', '0', ['1', 'Four analog lines, so four calls.'], '****'] },
      },
      {
        heading: 'Trunk addresses',
        body: 'An analog trunk has a normal TN on an NT8D14 or NT8D15 card, such as 4 0 4 0. A digital trunk has a loop and a channel, such as 12 1. Channel 24 of a T1 is the D-channel, so it cannot be a trunk (SCH0125).',
      },
    ],
    tryIt: 'Print route 0 and list its members. How many calls to the outside can this company make at once?',
  },
  {
    id: 'trunk-route-build',
    category: 'trunks-esn',
    title: 'Building a Route, From Nothing to the First Call',
    summary: 'Three loads in a fixed order: the route, its trunks, and the dial plan entry that uses it.',
    sections: [
      {
        heading: '1. The route (LD 16)',
        body: 'Start with a free route number. TKTP decides what kind of trunks may join later. With DTRK NO and ISDN NO the questions about digital lines are skipped.',
        sample: { steps: ['ld 16', 'new', 'rdb', '0', ['2', 'Route 2 is free.'], 'TIE_BAK', ['tie', 'A line to another PBX.'], 'yes', 'no', 'no', 'iao', 'lin', 'yes', ['7002', 'ACOD: a free code.'], ['1', 'Phones with TGAR 1 may not dial it.'], '1', '****'] },
      },
      {
        heading: '2. The trunks (LD 14)',
        body: 'TYPE must be the same as TKTP. RTMB 2 1 means route 2, member 1. Give each trunk the next member number.',
        sample: {
          setup: ({ session }) => session.input('ld 16\rnew\rrdb\r0\r2\rTIE_BAK\rtie\ryes\rno\rno\riao\rlin\ryes\r7002\r1\r1\r****\r'),
          steps: ['ld 14', 'new', 'tie', ['4 0 4 4', 'A free unit on the trunk card.'], 'TIE_01', '0', '0', ['2 1', 'Route 2, member 1.'], '1', 'unr dtn', '****', 'ld 21', 'ltm', '0', ['2', 'The route has a trunk.'], '****'],
        },
      },
      {
        heading: '3. The dial plan (LD 86)',
        approx: 'The lab does not check whether a route or digit table exists. Print both first.',
        body: 'Nobody can use the route until a route list points to it. A route list (RLI) names routes in order of preference. FRL is the level a caller needs.',
        sample: {
          setup: ({ session }) => session.input('ld 16\rnew\rrdb\r0\r2\rTIE_BAK\rtie\ryes\rno\rno\riao\rlin\ryes\r7002\r1\r1\r****\r'),
          steps: ['ld 86', 'new', '0', 'rlb', ['3', 'A new route list.'], ['0', 'First choice.'], ['2', 'Route 2.'], ['2', 'Callers need FRL 2.'], ['0', 'Digit table 0: send the digits as they are.'], '7', '****'],
        },
      },
      {
        heading: '4. Test',
        body: 'In LD 90, point a code to the new route list. Then make a call and trace it in LD 80 to be sure that it uses the new trunk. Save when it works.',
      },
      {
        heading: 'Removing it again',
        body: 'Go the other way: first the dial plan, then the trunks, then the route.',
      },
    ],
    tryIt: 'Build route 2 with one TIE trunk on 4 0 4 4, then print it with LD 21.',
  },
  {
    id: 'dial-plan-esn',
    category: 'trunks-esn',
    title: 'What Happens When Someone Dials 9',
    summary: 'Follow one call through the dial plan: three tables, one question each.',
    sections: [
      {
        heading: 'The three questions',
        body: 'The caller dials 9 212 555 1234. The 9 is AC1: it means "use the dial plan" and is dropped. Then:',
        points: [
          '1. Where does this go? LD 90 finds 212 and gives a route list, RLI 2.',
          '2. May this caller do it? The phone has an NCOS. LD 87 turns it into a level, the FRL.',
          '3. Which route, and which digits? LD 86 tries the entries of the route list in order. It takes the first one where the caller’s FRL is high enough and a trunk is free. The digit table (DMI) can then delete or add digits.',
        ],
      },
      {
        heading: 'Read the tables',
        body: 'Here is the path of 212 in this database.',
        sample: { steps: ['ld 90', 'prt', '0', 'net', 'ac1', 'npa', ['212', '1. Route list 2.'], '****', 'ld 86', 'prt', '0', 'rlb', ['2', '3. Route 0, and the caller needs FRL 3.'], '****'] },
      },
      {
        heading: 'Why the lobby phone cannot call 212',
        body: 'The lobby phone has NCOS 1, so FRL 1. The route list asks for 3. Alice has NCOS 7 and gets through. Numbers that start with 800 use route list 1, which needs less, so the lobby can dial those.',
      },
      {
        heading: 'Three kinds of code in LD 90',
        body: 'Use the right one, because the switch counts digits differently:',
        points: [
          'NPA: a three-digit area code.',
          'NXX: a local exchange, the first three digits of a local number.',
          'SPN: everything else, such as 911 or 011. FLEN is the length of the whole number, without the 9.',
        ],
        sample: { steps: ['ld 90', 'new', '0', 'net', 'ac1', 'spn', ['411', 'Directory assistance.'], ['3', 'FLEN: three digits in all.'], 'yes', ['1', 'Route list 1.'], '', '', '****'] },
      },
      {
        heading: 'Always test emergency calls',
        body: 'In this lab 9 911 works, but 911 without the 9 does not. People in a panic forget the 9. On a real switch both must work, from every phone, also the lobby. Know the rules in your country, and arrange test calls with the emergency center first.',
      },
      {
        heading: 'ACOD is not "dial 9"',
        body: 'ACOD is a code on one route that skips all these tables. It is for testing. Block it for normal phones with TGAR and TARG.',
      },
    ],
    tryIt: 'In the route tracer in Inspect, dial 92125551234 and 98005551234 from the lobby and from Alice. Explain each result.',
  },
  {
    id: 'code-restriction-did',
    category: 'trunks-esn',
    title: 'Blocking Numbers and Converting Incoming Calls (LD 49)',
    summary: 'One load, two jobs: a list of numbers nobody may dial, and a table that turns outside numbers into extensions.',
    sections: [
      {
        heading: 'Blocking numbers (FCR)',
        approx: 'The questions are only partly confirmed.',
        body: 'NCOS decides how far a phone may call in general. A code restriction tree (FCR) is finer: it blocks or allows certain first digits, such as premium-rate numbers. INIT is what happens to every number that is not on the list. With INIT ALOW, the list holds the exceptions.',
        sample: { steps: ['ld 49', 'chg', 'fcr', '0', ['1', 'Tree 1.'], ['', 'INIT stays ALOW.'], ['deny 1809', 'Block numbers that start with 1809.'], '', 'prt', 'fcr', '0', '1', '****'] },
      },
      {
        heading: 'Think about the digits',
        body: 'A tree looks at the digits from the left. Too short blocks too much: DENY 1 blocks every long-distance call. Too long misses some: DENY 19005 leaves the other 1900 numbers open. The route tracer in Inspect does not check these trees, so read them carefully.',
      },
      {
        heading: 'Converting incoming numbers (IDC)',
        approx: 'The questions are only partly confirmed.',
        body: 'With DID, the carrier sends the last digits of the number that was called. If your extensions are different, a conversion table says which extension must ring. IDGT is what comes in, followed by the extension.',
        sample: { steps: ['ld 49', 'chg', 'idc', '0', ['1', 'Table 1.'], ['5550199 4202', 'This outside number rings Bob.'], '', 'prt', 'idc', '0', '1', '****'] },
      },
      {
        heading: 'An outside number does not ring',
        body: 'Go through it from the outside in:',
        points: [
          '1. Does the call reach you? Turn on MSGI for the D-channel in LD 96 and call the number.',
          '2. How many digits arrive? The table must have exactly those.',
          '3. Is the number in the table, with the right extension?',
          '4. Does the extension itself ring from inside?',
        ],
      },
    ],
    tryIt: 'Block 01153 in tree 1, and send outside number 5550199 to extension 4202. Print both.',
  },
  {
    id: 'sip-trunks',
    category: 'trunks-esn',
    title: 'SIP Trunks: Outside Lines Over the Network (LD 117)',
    summary: 'A SIP trunk does the same job as a PRI, without the special cable. The faults are different.',
    sections: [
      {
        heading: 'What replaces what',
        body: 'With a PRI you have a cable, channels and a D-channel. With SIP you have an address, a port and a registration at the provider. The call messages are text: INVITE asks for a call, 200 OK accepts it, BYE ends it.',
      },
      {
        heading: 'Look at the trunk',
        approx: 'The SIP commands in the lab are simplified. On a real CS 1000, most SIP trunk settings are made in the web management pages.',
        body: 'ENBL means you turned it on. REG means the provider accepted you. You need both.',
        sample: { steps: ['ld 117', 'prt sip', '****'] },
      },
      {
        heading: 'Add a second provider',
        approx: 'Lab command, not confirmed for a real switch.',
        body: 'Give a name, address, port, transport and route. UDP is the most common. TLS is encrypted.',
        sample: { steps: ['ld 117', ['new sip SIP02 198.51.100.20 5060 tls 11', 'The lab brings it up at once.'], 'prt sip', '****'] },
      },
      {
        heading: 'Watch a call',
        approx: 'The trace layout is a guess. The message names are standard SIP.',
        body: 'ENL SIPT prints every message. Arrows show the direction: >>> is sent by you, <<< comes from the provider.',
        sample: {
          steps: ['ld 117', 'enl sipt', { act: ({ store, session, now }) => { placeSipCall({ store, session, fromTn: '004 0 01 01', dialed: '12125551234', now }); }, note: 'Alice calls out over SIP: INVITE, ringing, answered.' }, ['dis sipt', 'Turn it off again.'], '****'],
        },
      },
      {
        heading: 'What the answer tells you',
        body: 'The provider replies with a number. The first digit is enough to start:',
        points: [
          'No answer at all: wrong address, a firewall, or the provider is down.',
          '403: you are not allowed. Check the account and the caller number.',
          '404: the number does not exist, or has the wrong format.',
          '486: busy.',
          '503: the provider has no capacity, or a fault.',
          'The call connects but there is no sound: the messages pass, the audio does not. Look at the firewall.',
        ],
      },
    ],
    tryIt: 'Turn on SIPT, make a SIP call in Inspect with an error reply, and find the reason in the trace.',
  },
  {
    id: 'e1-multi-customer',
    category: 'trunks-esn',
    title: 'E1 Lines and a Second Customer',
    summary: 'Two things you meet outside the simple case: a European digital line, and two companies on one switch.',
    sections: [
      {
        heading: 'T1 and E1',
        body: 'North America uses T1, most other countries E1. The work is the same, the numbers are not:',
        points: [
          'T1: 23 calls, D-channel on 24. TYPE PRI, often framing ESF.',
          'E1: 30 calls, D-channel on 31 in this lab. TYPE PRI2, often framing CRC4.',
          'The framing must match the carrier’s. If it does not, you see alarms or errors in LD 60.',
        ],
      },
      {
        heading: 'Add an E1',
        approx: 'The D-channel is created together with the loop. That is a lab simplification.',
        body: 'The channels show UNEQ until you add trunks in LD 14. That is normal for a new loop.',
        sample: { steps: ['ld 17', 'chg', 'cequ', ['16 pri2 crc4', 'An E1 on loop 16.'], '', '****', 'ld 60', ['stat 16', 'New, so no trunks yet.', 7], '****'] },
      },
      {
        heading: 'Route and trunks for the E1',
        approx: 'The IFC values depend on the country and release.',
        body: 'Same order as always: route first. DTRK and ISDN are YES now, so you also get DGTP, MODE, DCH and IFC. NEW 2 makes two trunks in one go.',
        sample: {
          setup: ({ session }) => session.input('ld 17\rchg\rcequ\r16 pri2 crc4\r\r****\r'),
          steps: ['ld 16', 'new', 'rdb', '0', '3', 'EURO_E1', 'did', 'yes', 'yes', 'pri2', 'yes', 'pra', ['6', 'The D-channel of loop 16.'], ['euro', 'The European protocol.'], 'iao', 'lin', 'yes', '7003', '1', '1', '****', 'ld 14', 'new 2', 'did', ['16 1', 'Channels 1 and 2.'], 'EURO_CH', '0', '0', ['3 1', 'Route 3, members 1 and 2.'], '1', '', '****', 'ld 21', 'ltm', '0', '3', '****'],
        },
      },
      {
        heading: 'A second customer',
        body: 'One switch can serve two companies. Each is a customer with its own number: CUST 0, CUST 1. Each has its own extensions, dial plan and settings, so both may have an extension 200. That is why nearly every load asks CUST. Answer it with care.',
        sample: { steps: ['ld 15', 'new', 'cdb', ['1', 'A second customer with default settings.'], '****', 'ld 21', 'prt', ['ldn', 'Only one part of its data.'], '1', '****'] },
      },
      {
        heading: 'Customer or tenant?',
        body: 'Use customers for separate companies that share nothing. Use tenants (LD 93) for departments or small firms that share one number plan and one console, but may not all call each other.',
      },
    ],
    tryIt: 'Add an E1 on loop 16, then create customer 1 and print its settings with LD 21.',
  },
];
