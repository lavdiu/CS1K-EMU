// @ts-check

/** Track "IP and features". @type {import('../lessons.js').LessonSource[]} */
export const FEATURE_LESSONS = [
  {
    id: 'ip-oam-zones',
    category: 'features-ip',
    title: 'IP Phones, Registration and Zones (LD 117)',
    summary: 'An IP phone can be programmed perfectly and still be dead. LD 117 shows why.',
    sections: [
      {
        heading: 'LD 117 is different',
        body: 'It does not ask questions. You type a whole command after =>. Commands can be shortened as long as they stay unique. An unknown command gives SCH0099.',
      },
      {
        heading: 'Is the phone on the network?',
        approx: 'The commands are documented. Most output layouts are guesses.',
        body: 'REG means the phone found the switch and works. UNREG with address 0.0.0.0 means the switch has never heard from it.',
        sample: { steps: ['ld 117', 'stat iset all', ['prt dnip 4300 0', 'From number to address.'], ['prt ipdn 10.10.20.11', 'From address to number.'], '****'] },
      },
      {
        heading: 'Why a phone does not register',
        body: 'Check in this order:',
        points: [
          '1. Does the phone have power and a network cable?',
          '2. Does it have an IP address, in the right voice network?',
          '3. Does it have the right server address and node?',
          '4. Is the TN typed into the phone the same as in LD 11, with the right model?',
          '5. Is the signalling server up? Use STAT SERV. If all phones are gone, start here.',
        ],
      },
      {
        heading: 'Zones: how much bandwidth for speech?',
        approx: 'NEW ZONE is documented. The PRT ZONE layout is a guess.',
        body: 'A zone is a place, such as an office. It has a limit for calls inside and a limit for calls to other zones. BQ means best quality, BB means less bandwidth. When the limit is reached, no more calls are allowed, so the ones going on stay good.',
        sample: { steps: ['ld 117', ['new zone 3 4096 bq 1024 bb bmg', 'Inside: best quality. To other places: save bandwidth. BMG means branch.'], 'prt zone all', '****'] },
      },
    ],
    tryIt: 'Find the phone that is not registered. Register it in Inspect, and look again with STIP.',
  },
  {
    id: 'system-config-gates',
    category: 'features-ip',
    title: 'Settings for the Whole Company (LD 15)',
    summary: 'LD 15 holds the rules that apply to every phone of a customer. It is large, so you open one part at a time.',
    sections: [
      {
        heading: 'Open one gate, not the whole block',
        body: 'The customer data is split into parts, called gates. You choose one at TYPE. The first three letters are enough. Never use CDB with CHG for one small thing: you would walk through everything.',
        points: [
          'FTR: features, such as music on hold.',
          'NET: network and ISDN.',
          'TIM: timers, such as the hook flash.',
          'RDR: rules for forwarded calls.',
          'LDN: the main number of the company.',
          'CDR: call records.',
          'ATT, NIT, INT: console, night service and intercept.',
        ],
      },
      {
        heading: 'Print first, in LD 21',
        body: 'LD 15 can change but not print. Print the gate in LD 21, before and after.',
        sample: { steps: ['ld 21', 'prt', 'ftr', '0', '****', 'ld 15', 'chg', 'ftr', '0', '', '', '', ['yes', 'Music on hold.'], '****', 'ld 21', 'prt', 'ftr', '0', '****'] },
      },
      {
        heading: 'These changes reach everyone',
        body: 'A mistake in LD 11 hurts one phone. A mistake here hurts the whole company. So do it outside busy hours, change one thing at a time, and make test calls before you save.',
      },
      {
        heading: 'LD 15 or LD 17?',
        body: 'LD 15 is about a customer: the phones and their users. LD 17 is about the machine: ports, passwords, loops and nightly routines. A machine with two customers has two LD 15 blocks but one LD 17 configuration.',
      },
    ],
    tryIt: 'Turn on music on hold for customer 0, and prove it with LD 21.',
  },
  {
    id: 'speed-hunt-codes',
    category: 'features-ip',
    title: 'Speed Call Lists, Hunt Groups and Star Codes',
    summary: 'Short codes for long numbers, one number for a small team, and *codes for phones without keys.',
    sections: [
      {
        heading: 'Speed call list (LD 18, SSC)',
        approx: 'The questions in LD 18 are only partly confirmed.',
        body: 'A list of numbers for everybody. Users dial a short code in place of the long number. Store the number exactly as you would dial it, with the 9.',
        points: ['The list has its own NCOS. A phone that may not call long distance can still reach the numbers in the list. That is useful, and a reason to be careful with what you put in.'],
        sample: { steps: ['ld 18', 'chg', 'ssc', '0000', '', '', ['0003 98005550199', 'Entry 3.'], ['', 'Store.'], '****'] },
      },
      {
        heading: 'Hunt group (LD 18, GHT)',
        approx: 'The questions in LD 18 are only partly confirmed.',
        body: 'One number (the pilot) for a small team. The call goes to the first member who is free. LIN always starts with the first member. RRB takes turns, so everybody gets the same share.',
        sample: { steps: ['ld 18', 'prt', 'ght', ['0001', 'The team behind 4900.'], '****'] },
      },
      {
        heading: 'Hunt group or call-center queue?',
        body: 'In a hunt group, a caller who finds everybody busy is not put in a queue. In an ACD queue (LD 23) the caller waits, and agents can log in and out. For three colleagues use a hunt group. For a service desk use a queue.',
      },
      {
        heading: 'Star codes (LD 57)',
        approx: 'The questions in LD 57 are only partly confirmed.',
        body: 'Analog phones have no feature keys, so users dial a code. Each code belongs to one feature. Print the list before you add one, and make sure users can read it somewhere.',
        sample: { steps: ['ld 57', 'prt', 'ffc', '0', ['', 'Enter lists them all.'], 'new', 'ffc', '0', ['prk', 'Call park.'], '*75', '****'] },
      },
    ],
    tryIt: 'Add entry 3 to list 0000 and *75 for park. In Inspect, dial 4900 and see who rings.',
  },
  {
    id: 'night-pickup-acod',
    category: 'features-ip',
    title: 'Call Pickup and Direct Trunk Access',
    summary: 'Let colleagues answer each other’s phones, and stop people from going around the dial plan.',
    sections: [
      {
        heading: 'Call pickup',
        body: 'Someone’s phone rings and they are away. A colleague can take the call from their own phone. Two settings are needed on the phone:',
        points: [
          'CLS PUA: this phone may pick up calls. PUD denies it.',
          'RNPG: the pickup group. Give everyone in one room the same number, and other rooms a different one.',
          'DPUA allows picking up a certain extension, also outside the group.',
        ],
        sample: { steps: ['ld 11', 'chg', '3904', ['4 0 1 3', 'Carol.'], 'yes', ['rnpg 2', 'Pickup group 2.'], ['cls pua', 'Allowed.'], ['', 'Store.'], '****'] },
      },
      {
        heading: 'Direct trunk access (ACOD)',
        body: 'Each route has an ACOD, such as 7000. Whoever dials it gets a trunk at once. The dial plan, with its FRL levels, is skipped. A technician uses this to test a route. A user could use it to call anywhere.',
      },
      {
        heading: 'Close the door with TGAR and TARG',
        body: 'Every phone has a group number, TGAR. Every route has a list of groups it refuses, TARG. If the phone’s TGAR is in the route’s TARG, the code does not work. In this lab all phones have TGAR 1 and both routes refuse 1.',
        sample: { steps: ['ld 21', 'prt', 'rdb', '0', ['0', 'Look at ACOD and TARG.'], '****'] },
      },
      {
        heading: 'A test phone for the technician',
        body: 'Give one phone, in a locked room, a TGAR that is not in any TARG. That phone can test each route by its ACOD. Write it down, or the next person will think it is a mistake.',
      },
    ],
    tryIt: 'In the route tracer, dial 7000 from any phone and read why it fails. Change the TGAR of one phone and try again.',
  },
  {
    id: 'consoles-night-tenants',
    category: 'features-ip',
    title: 'Reception: Consoles, Night Service, Tones and Tenants',
    summary: 'What the receptionist works with, where calls go when reception is closed, and how one switch serves several firms.',
    sections: [
      {
        heading: 'The console (LD 12)',
        approx: 'The questions and print layout are only partly confirmed.',
        body: 'An attendant console is a phone for the receptionist, with keys to answer, pass on and hold many calls. It uses two ports on a digital card: TN and SETN. ANUM is its number, IADN is an extension that rings only this console.',
        sample: { steps: ['ld 12', 'prt', '2250', ['', 'Enter prints them all.'], '****'] },
      },
      {
        heading: 'Night service',
        approx: 'The night data itself is not modelled in the lab. Only the key and the queue setting are.',
        body: 'When reception closes, calls to the main number must go somewhere else: a guard, a mobile phone or an announcement. Reception switches this with a NITE key on the console. Where the calls go is customer data (LD 15, gate NIT). Call-center queues have their own night number, NCFW in LD 23.',
        sample: { steps: ['ld 12', 'chg', '2250', '4 0 2 4', '', '', '', ['5 nite', 'Key 5 becomes the night key.'], '', '****'] },
      },
      {
        heading: 'If callers reach nobody after hours',
        body: 'Test it like a caller. Call the main number from a mobile phone when reception is closed.',
        points: [
          'Did reception press the night key?',
          'Does the night number itself work? Call it directly.',
          'Is it a phone in an empty room? It needs voicemail or forwarding too.',
        ],
      },
      {
        heading: 'Tones (LD 56)',
        approx: 'The questions and values are only partly confirmed.',
        body: 'Dial tone, busy tone and ring differ per country. LD 56 holds those tables. You set them once, when the switch is installed. If a new site sounds foreign, look here.',
      },
      {
        heading: 'Tenants (LD 93)',
        approx: 'The questions are only partly confirmed.',
        body: 'Several firms can share one building, one switch and one receptionist. Each firm is a tenant. ACCS lists which tenants it may call. ATDN is who answers for it.',
        sample: { steps: ['ld 93', 'prt', 'ten', '0', '', '****'] },
      },
    ],
    tryIt: 'Print the console and both tenants. May tenant 2 call tenant 1? And the other way round?',
  },
  {
    id: 'acd-queues',
    category: 'features-ip',
    title: 'Call-Center Queues (ACD, LD 23)',
    summary: 'One number, many agents, and callers who wait their turn.',
    sections: [
      {
        heading: 'How a queue works',
        body: 'Callers dial the queue number (ACDN). Agents log in and say when they are ready. The call goes to the agent who has been free the longest, so the work is shared fairly. If nobody is free, the caller waits.',
      },
      {
        heading: 'The settings',
        approx: 'The lab asks only the main questions. A real queue has many more.',
        body: 'Three settings decide the behaviour in the lab:',
        points: [
          'ACDN: the number of the queue. Check in LD 20 that no phone has it.',
          'MAXP: on a real switch, the number of agent positions. The lab also uses it as the limit for waiting callers.',
          'NCFW: where calls go when no agent is logged in. Without it, callers at night wait for nobody.',
        ],
        sample: { steps: ['ld 23', 'new', 'acd', '0', '5100', '12', ['5555', 'At night: voicemail.'], 'prt', 'acd', '0', '5100', '****'] },
      },
      {
        heading: 'Ready, not ready, logged out',
        body: 'Only an agent who is ready gets calls. Not ready is for a break or for paperwork. Many "the queue is broken" tickets are just this: everybody is logged in, and nobody is ready.',
      },
      {
        heading: 'Callers wait too long',
        body: 'Look at the people before you look at the switch:',
        points: [
          '1. How many agents are logged in?',
          '2. How many of them are ready?',
          '3. Do their phones work? Check for DSBL in LD 32.',
          '4. Is NCFW right for the hours when nobody works?',
        ],
      },
    ],
    tryIt: 'In Inspect, log two agents in to queue 5000 and dial it several times. Then log both out and dial again.',
  },
  {
    id: 'call-records-cdr',
    category: 'features-ip',
    title: 'Call Records (CDR): Who Called Whom, and How Long',
    summary: 'The switch can print a line for every call. Three switches must be on, or you get nothing.',
    sections: [
      {
        heading: 'What it is for',
        body: 'Call detail records are used to split the phone bill, to find misuse, and to answer "did that call really happen?". The switch keeps no long history itself. It sends each record to a port, and a computer stores it.',
      },
      {
        heading: 'Three places, all must be on',
        body: 'If records are missing, check them in this order:',
        points: [
          '1. The customer: LD 15, gate CDR. ICDR decides whether internal calls count too.',
          '2. The route: CDR in LD 16. It can be off for one route only.',
          '3. The port: a port with user CTY in LD 17, and enabled in LD 37.',
        ],
        sample: { steps: ['ld 21', 'prt', ['cdr', '1. The customer.'], '0', 'prt', 'rdb', '0', ['0', '2. The route: CDR is the last line.'], '****', 'ld 37', ['stat', '3. The port. TTY 2 is for call records.'], '****'] },
      },
      {
        heading: 'Read a record',
        approx: 'The column layout is a guess. On a real switch it depends on the release and on NEWF.',
        body: 'Two calls from the lab: Alice calls outside, then Alice calls Bob.',
        code: 'N 001 00 DN4201  T000001 12/27 11:03:25 00:03:25 8005551234\nN 002 00 DN4201  DN4202  12/27 11:06:10 00:01:10 4202\n\nN        normal call (X: transferred, A: failed)\n001      record number: a gap means records were lost\n00       customer\nDN4201   who called\nT000001  route 0, member 1. DN4202 is an extension\n11:03:25 when it ended\n00:03:25 how long\nlast     the digits that were sent',
      },
      {
        heading: 'Leave internal calls out',
        body: 'Internal calls cost nothing and fill the file. Most companies turn ICDR off.',
        sample: { steps: ['ld 15', 'chg', 'cdr', '0', 'yes', '', ['no', 'ICDR: no records for internal calls.'], '', '', '****'] },
      },
      {
        heading: 'Records are personal data',
        body: 'They show who talks to whom. Give access only to people who need it, and delete them when the time allowed in your country is over.',
      },
    ],
    tryIt: 'Make an outside call in Inspect and hang up. Find the record. Then turn CDR off for the route and repeat.',
  },
  {
    id: 'option-11c-compact',
    category: 'features-ip',
    title: 'Small Systems: Option 11C and Two-Part TNs',
    summary: 'On a small cabinet there is no loop or shelf to name. A TN is just card and unit.',
    sections: [
      {
        heading: 'The difference',
        approx: 'The reference covers the CS 1000E. Option 11C screens in the lab are adapted from it.',
        body: 'A small cabinet has one row of slots, so 004 0 02 02 becomes 2 2: card 2, unit 2. IP phones still have four numbers, because their virtual loop does have a number.',
      },
      {
        heading: 'Find out which kind you have',
        body: 'Run ISSP first on any switch you do not know. The system type tells you how to write a TN.',
        sample: { profile: 'OPT11C', steps: ['ld 22', ['issp', 'Option 11C: two-part TNs.'], '****'] },
      },
      {
        heading: 'The same commands, shorter addresses',
        approx: 'Adapted from the CS 1000E.',
        body: 'Everything you know still works. A four-part TN for a normal phone gives LOOP UNEQ.',
        sample: { profile: 'OPT11C', steps: ['ld 32', ['stat 4 0 2 2', 'Habit from the big system.'], ['stat 2 2', 'Card 2, unit 2.'], 'enlu 2 2', 'stat 2 2', ['idc 2', 'The card.'], '****'] },
      },
      {
        heading: 'Instructions from the internet',
        body: 'Most examples you find are for one of the two. Look at the TN in the example before you copy it. If it has four parts and your switch uses two, drop the first two numbers.',
      },
    ],
    tryIt: 'Switch the toolbar to Option 11C, run ISSP, then enable unit 2 2.',
  },
];
