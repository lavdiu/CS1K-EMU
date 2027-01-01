// @ts-check

/**
 * Terminal input that solves each lab and ticket from its own starting database, after login.
 * `|` is Enter. Used to prove that every exercise can be finished by itself.
 * @param {number} n
 */
const enters = (n) => '|'.repeat(n);
const EDD = 'ld 43|edd|****|';

/** @type {Record<string, string>} */
export const LAB_SOLUTIONS = {
  'p1-lookup-dn': 'ld 20|prt|dnb|0|4201||||luvu|3904||****|',
  'p1-check-licences': 'ld 22|issp|slt|****|',
  'p1-audit-ldis': 'ld 32|stat|ldis 4 0|****|',
  'p2-add-set': `ld 11|new|3904|4 0 1 6|NEWUSR|0|${enters(22)}0 scr 4220|||****|${EDD}`,
  'p2-change-dn': `ld 11|chg|2616|4 0 1 5|yes|key 0 scr 4225||****|${EDD}`,
  'p2-add-key': `ld 11|chg|2616|4 0 1 4|yes|key 2 prk||****|${EDD}`,
  'p2-voicemail': `ld 11|chg|3904|4 0 1 3|yes|fdn 5555|hunt 5555|cls mwa fna hta|key 16 mwk 5555||****|${EDD}`,
  'p2-rename-cpnd': `ld 95|chg|name|0||4203|Carol,White||||****|${EDD}`,
  'p2-move-set': `ld 11|mov|3904|4 0 2 0|4 0 2 5|****|${EDD}`,
  'p2-remove-set': `ld 10|out|500|4 0 3 2|****|${EDD}`,
  'p2-enable-set': `ld 32|enlu 4 0 2 2|****|${EDD}`,
  'p3-pri-restore': 'ld 60|enll 12|****|ld 96|enl dch 5|est dch 5|****|',
  'p3-card-recover': 'ld 32|enlc 4 0 2|****|',
  'p3-call-trace': 'ld 80|trac 4 0 1 0|****|',
  'p3-ip-verify': 'ld 117|stip tn 96 0 0 3|prt zone all|****|',
  'p4-new-zone': `ld 117|new zone 3 4096 BQ 1024 BQ BMG|****|${EDD}`,
  'p4-virtual-supl': `ld 97|chg|supl|V100|****|${EDD}`,
  'p4-esn-spn': 'ld 90|new|0|net|ac1|spn|411|3|yes|1|||****|',
  'p4-nctl-frl': 'ld 87|chg|0|nctl|1|3|****|',
  'p5-speed-call': 'ld 18|chg|ssc|0000|||0003 98005550199||****|',
  'p5-acd-ffc': 'ld 23|new|acd|0|5001|12||****|ld 57|new|ffc|0|PRK|*75|****|',
  '11c-enable-unit': `ld 32|stat 2|enlu 2 2|****|${EDD}`,
  '11c-add-set': `ld 11|new|3904|1 6|OPT11C|0|${enters(22)}0 scr 4260|||****|${EDD}`,
  'p2-equip-card': `ld 17|chg|cequ||4 0 5 NT8D02|****|${EDD}`,
  'p2-card-disable-enable': 'ld 32|idc 4 0 2|disi 4 0 2|enlc 4 0 2|****|',
  'p2-rename-cpnd-des':
    `ld 95|chg|name|0||4201|Alice,Johnson||||****|ld 11|chg|3904|4 0 1 1|yes|des ALICJ||****|${EDD}`,
  'p2-analog-add': `ld 10|new|500|4 0 3 3|4D|BREAK|0||4105|||||1||3||||||UNR DTN||||||****|${EDD}`,
  'p2-clone-set': 'ld 11|cpy 1|3904|4 0 2 0|CONFB|4 0 2 3|4213|****|',
  'p1-day1-recon': 'ld 22|issp|****|ld 43|dat|****|ld 32|stat|****|ld 21|prt|rdb|0|0|****|',
  'p2-upgrade-ip-set': `ld 11|chgtyp|1120|96 0 0 1|1140|yes|****|${EDD}`,
  'p3-health-loop-clock':
    'ld 2|ttad|****|ld 30|loop 4|****|ld 48|stat elan|****|ld 135|stat health|****|ld 137|stat|****|',
  'p3-tty-lockout-tune': `ld 17|chg|pwd|5|||****|ld 2|ttad|****|${EDD}`,
  'p4-create-route-trunk':
    'ld 16|new|rdb|0|2|TIE_BAK|TIE|YES|NO|NO|IAO|LIN|YES|7002|1|1|****|'
    + 'ld 14|new|tie|4 0 4 4|TIE_01|0|0|2 1|1|unr dtn|****|ld 21|ltm|0|2|****|',
  'p4-esn-rlb-route': 'ld 86|new|0|dgt|2|1|1800||new|0|rlb|3|0|2|2|2|7|****|',
  'p5-customer-gate': 'ld 15|chg|ftr|0||||YES|****|',
  'p5-audit-directory': 'ld 81|cnt|0|HFA|****|ld 83|lst|0|ALL|****|',
  'p2-bounce-phone': 'ld 20|prt|dnb|0|4202||||****|ld 32|disu 4 0 1 2|enlu 4 0 1 2|****|',
  'p2-desk-swap':
    `ld 11|mov|3904|4 0 1 3|4 0 1 7|mov|3904|4 0 1 2|4 0 1 3|mov|3904|4 0 1 7|4 0 1 2|****|${EDD}`,
  'p2-exec-assistant': `ld 11|chg|3904|4 0 1 2|yes|key 1 scn 4201|no|key 2 adl 4 4200||****|${EDD}`,
  'p2-offboard-user': `ld 11|out|2616|4 0 1 5|****|ld 95|out|name|0||4205||****|${EDD}`,
  'p5-fcr-toll-block': `ld 49|chg|fcr|0|1||DENY 01153||****|${EDD}`,
  'p5-did-idc-mapping': `ld 49|chg|idc|0|1|5550199 4202||****|${EDD}`,
  'p5-ha-swact': 'ld 135|scpu|swact|scpu|****|',
  'p5-q931-trace': 'ld 96|enl msgi 5|enl msgo 5|****|',
  'p5-acd-queue-build': `ld 23|new|acd|0|5100|12|5555|****|${EDD}`,
  'p5-sip-trunk-trace': `ld 117|new sip SIP02 198.51.100.20 5060 TLS 11|enl sipt|****|${EDD}`,
};

Object.assign(LAB_SOLUTIONS, {
  // `[...]` is a desk check from the side panel.
  'p6-shelf-cycle': 'ld 32|lbsy 4 1|diss 4 1|stat 4 1|enls 4 1|ldis 4 1|****|',
  'p6-loop-cycle': 'ld 32|lbsy 4 0|disl 4|stat 4|enll 4|stat 4 0|****|',
  'p6-top-down': `ld 32|enll 4|enlc 4 0 1|enlu 4 0 1 3|****|${EDD}`,
  'p6-safe-disable': 'ld 32|stat 4 0 1|disi 4 0 1|[END CALLS]disi 4 0 1|enlc 4 0 1|****|',
  'p6-bad-port': `[GOOD PHONE][CLOSET]ld 11|mov|3904|4 0 1 2|4 0 1 6|****|${EDD}`,
  'p2-change-window': `ld 20|prt|dnb|0|4204||||****|${EDD}ld 11|chg|2616|4 0 1 4|yes|key 0 scr 4254||****|`
    + `ld 95|out|name|0||4204||new|name|0||4254|Dave,Miller||||****|ld 20|prt|dnb|0|4254||||****|${EDD}`,
  'p2-back-out': 'ld 11|chg|2616|4 0 1 5|yes|key 0 scr 4205|ncos 5|cls unr||****|ld 20|prt|dnb|0|4205||||****|',
  'p6-bad-cable': '[GOOD PHONE][CLOSET][NEW CABLE]ld 32|idu 4 0 2 1|****|',
});

Object.assign(LAB_SOLUTIONS, {
  // Error clinic: the message comes first, then the look-up, then the way around it.
  'p7-wrong-load': 'ld 32|stat 12|!|err npr301|****|ld 60|stat 12|****|',
  'p7-empty-port': `ld 11|chg|3904|4 0 1 13|!|err sch0128|****|ld 20|prt|dnb|0|4203||||****|ld 11|chg|3904|4 0 1 3|yes|des carol2||****|${EDD}`,
  'p7-port-in-use': `ld 11|mov|3904|4 0 2 0|4 0 2 1|!|err sch127|****|ld 11|mov|3904|4 0 2 0|4 0 2 6|****|${EDD}`,
  'p7-wrong-type': `ld 11|chg|3904|4 0 1 4|!|err sch0130|**|chg|2616|4 0 1 4|yes|key 2 prk||****|${EDD}`,
  'p7-not-a-code': `ld 11|chg|3904|4 0 1 2|yes|cls fwd|!|err sch1510|key 19 cfw 16||****|${EDD}`,
  'p7-key-clash': `ld 11|chg|3904|4 0 1 2|yes|key 1 mcr 4201|!|err sch0187|key 1 scr 4201|no||****|${EDD}`,
  'p7-name-exists': `ld 95|new|name|0||4205|!|err sch2116|**|chg|name|0||4205|Eve,Brown||||****|${EDD}`,
  'p7-blocked-loop': 'ld 60|disl 12|****|err pri010|ld 96|dis dch 5|****|ld 60|disl 12|enll 12|****|ld 96|enl dch 5|est dch 5|****|',
});

/** Messages that the error clinic labs run into on purpose. @type {Record<string, string[]>} */
export const LAB_ERRORS = {
  'p7-wrong-load': ['NPR301'],
  'p7-empty-port': ['SCH0128'],
  'p7-port-in-use': ['SCH0127'],
  'p7-wrong-type': ['SCH0130'],
  'p7-not-a-code': ['SCH1510'],
  'p7-key-clash': ['SCH0187'],
  'p7-name-exists': ['SCH2116'],
  'p7-blocked-loop': ['PRI010'],
};

/**
 * Terminal input that solves a random ticket, worked out from what is broken and the database.
 * @param {import('../../src/teach/labs/mixed-tickets.js').MixedTicket} ticket
 * @param {import('../../src/store/schema.js').PbxState} state
 */
export function solveMixed({ mixed, facts }, state) {
  const { part = '', dn = '', code = '' } = facts;
  const [tn, term] = /** @type {[string, any]} */ (Object.entries(state.terminals).find(([, t]) => t.keys[0]?.dn === dn) ?? ['', null]);
  const phone = (/** @type {string} */ item) => `ld 11|chg|${term.type}|${tn.split(' ').map(Number).join(' ')}|yes|${item}||****|${EDD}`;
  switch (mixed) {
    case 'voicemail':
      return phone({ fdn: 'fdn 5555', fna: 'cls fna', hunt: 'hunt 5555', hta: 'cls hta', mwa: 'cls mwa', mwk: `key ${term.type === '2616' ? 5 : 16} mwk 5555` }[part] ?? '');
    case 'rights':
      return phone(part === 'ncos' ? `ncos ${['4201', '4300'].includes(dn) ? 7 : 5}` : 'cls unr');
    case 'pickup': {
      const groups = Object.values(state.terminals).map((t) => t.rnpg).filter((g) => g > 0);
      return phone(part === 'pua' ? 'cls pua' : `rnpg ${groups.find((g, i) => groups.indexOf(g) !== i)}`);
    }
    case 'dchannel': return `ld 96|${part === 'disabled' ? 'enl dch 5|' : ''}est dch 5|****|${EDD}`;
    case 'pri': return `ld 60|enll 12|****|ld 96|enl dch 5|est dch 5|****|${EDD}`;
    case 'analogLines': return `ld 32|enlc 4 0 ${part}|****|${EDD}`;
    case 'areaCode': return `ld 90|${part === 'missing' ? 'new' : 'chg'}|0|net|ac1|npa|${code}|2|****|${EDD}`;
    case 'routeList': return `ld 86|chg|0|rlb|2|0|${part === 'frl' ? '|3' : '0|'}|||****|${EDD}`;
    case 'callingRule': return `ld 87|chg|0|nctl|5|5|****|${EDD}`;
    default: return `ld 86|chg|0|rlb|2|0|||0||****|${EDD}`;
  }
}

/**
 * Terminal input and desk checks that solve a random fault, worked out from its broken database.
 * @param {import('../../src/teach/labs/drills.js').Drill} drill
 * @param {import('../../src/store/schema.js').PbxState} state
 */
export function solveDrill(drill, state) {
  const typedTn = (/** @type {string} */ tn) => tn.split(' ').map(Number).join(' ');
  const fault = state.lineFault;
  if (fault?.part === 'phone') return '[GOOD PHONE][NEW PHONE]';
  if (fault?.part === 'cable') return '[GOOD PHONE][CLOSET][NEW CABLE]';
  if (fault) {
    const [l, s, c] = fault.tn.split(' ');
    const free = Array.from({ length: 16 }, (_, u) => `${l} ${s} ${c} ${String(u).padStart(2, '0')}`).find((tn) => !state.terminals[tn]);
    return `[CLOSET]ld 11|mov|${state.terminals[fault.tn].type}|${typedTn(fault.tn)}|${typedTn(free ?? '')}|****|${EDD}`;
  }
  return `ld 32|${[...drill.hints[2].matchAll(/ENL[USCL] [\d ]*\d/g)].map((m) => `${m[0]}|`).join('')}****|${EDD}`;
}

/**
 * Terminal input that completes a work order, worked out from what it asks for and the database.
 * @param {import('../../src/teach/labs/work-orders.js').WorkOrder} order
 * @param {import('../../src/store/schema.js').PbxState} state
 */
export function solveOrder({ order, facts }, state) {
  const { dn = '', otherDn = '', type = '', name = '', likeDn = '', pickupDn = '', range = [0, 0], toCard = '', rings } = facts;
  const typed = (/** @type {string} */ tn) => tn.split(' ').map(Number).join(' ');
  const numberOf = (/** @type {any} */ t) => t.dn || t.keys[0]?.dn;
  const find = (/** @type {string} */ number) => {
    const [tn, term] = Object.entries(state.terminals).find(([, t]) => numberOf(t) === number) ?? [];
    return { tn: typed(tn ?? ''), term: /** @type {any} */ (term) };
  };
  const free = (/** @type {string} */ card) => typed(Array.from({ length: 16 }, (_, u) => `${card} ${String(u).padStart(2, '0')}`).find((tn) => !state.terminals[tn]) ?? '');
  const used = Object.values(state.terminals).map(numberOf);
  let fresh = range[0];
  while (used.includes(String(fresh))) fresh += 1;
  const newName = `ld 95|new|name|0||${fresh}|${name}||||****|`;
  const like = likeDn ? find(likeDn).term : null;

  if (order === 'join') {
    const ip = type === '1140';
    const tn = free(ip ? '096 0 00' : '004 0 01');
    const walk = ip ? 23 : type === '2616' ? 20 : 22;
    return `ld 11|new|${type}|${tn}|NEWUSR|0|${enters(walk)}0 scr ${fresh}|${enters(ip ? 3 : 2)}`
      + `chg|${type}|${tn}|yes|ncos ${like.ncos}|cls ${like.cls['0']} mwa fna hta${pickupDn ? ' pua' : ''}|fdn 5555|hunt 5555|`
      + `key ${type === '2616' ? 5 : 16} mwk 5555|${pickupDn ? `rnpg ${find(pickupDn).term.rnpg}|` : ''}|****|${newName}${EDD}`;
  }
  if (order === 'analog') {
    return `ld 10|new|500|${free('004 0 03')}|4D|ROOM|0||${fresh}|||||1||${like.ncos}||||||${like.cls['0']} DTN||||||****|${newName}${EDD}`;
  }
  if (order === 'leave') {
    const other = find(otherDn);
    return `ld 11|chg|${other.term.type}|${other.tn}|yes|fdn 5555|hunt 5555||out|${type}|${find(dn).tn}|****|ld 95|out|name|0||${dn}||****|${EDD}`;
  }
  if (order === 'move') return `ld 11|mov|${type}|${find(dn).tn}|${free(toCard)}|****|${EDD}`;
  if (order === 'takeover') {
    return `ld 95|chg|name|0||${dn}|${name}||||****|ld 11|chg|${type}|${find(dn).tn}|yes|des NEWUSR|ncos ${like.ncos}||****|${EDD}`;
  }
  return `ld 11|chg|${type}|${find(otherDn).tn}|yes|key ${type === '2616' ? 2 : 1} ${rings ? 'scr' : 'scn'} ${dn}|no||****|${EDD}`;
}

/** @type {Record<string, string>} */
export const TICKET_SOLUTIONS = {
  'tkt-109': `ld 32|enlu 4 0 1 2|****|ld 95|chg|name|0||4202|Bob,Jones||||****|${EDD}`,
  'tkt-110': `ld 11|chg|3904|4 0 2 0|yes|cls hfa|key 2 adl 4 4200||****|${EDD}`,
  'tkt-11': `ld 117|enl sip SIP01|****|${EDD}`,
  'tkt-12': `ld 135|join|****|ld 60|enl cc|****|${EDD}`,
  'tkt-101':
    'ld 10|chg|500|4 0 3 0|yes|cls unr||****|ld 11|chg|3904|4 0 1 3|yes|cls mwa|key 16 mwk 5555||****|',
  'tkt-102': 'ld 11|chg|2616|4 0 1 0|yes|fdn 5555|key 0 scr 4200|yes||****|',
  'tkt-103':
    'ld 60|enll 12|****|ld 96|enl dch 5|est dch 5|****|ld 86|chg|0|rlb|1|0|0|1|0|7|****|',
  'tkt-104': 'ld 11|chg|1140|96 0 0 3|yes|zone 1||****|ld 32|enlu 96 0 0 3|****|',
  'tkt-105': `ld 32|enlc 4 0 2|enlu 4 0 2 2|****|${EDD}`,
  'tkt-106':
    `ld 32|enlc 4 0 3|enlu 4 0 3 2|****|ld 95|new|name|0||4204|Dave,Miller||||****|${EDD}`,
  'tkt-107':
    `ld 32|enlc 2|enlu 2 2|enlu 96 0 0 3|****|ld 11|chg|1140|96 0 0 3|yes|zone 1||****|${EDD}`,
  'tkt-108':
    'ld 16|chg|rdb|0|0|PSTN_PRI|DID|YES|YES|PRI|YES|PRA|5|NI2|IAO|LIN|YES|7000|1|1||****|'
    + 'ld 87|chg|0|nctl|5|5|****|ld 86|chg|0|rlb|1|0|0|1|0|7|****|',
};

/** Tasks that also need the Inspect tab: the IP set to register. @type {Record<string, string>} */
export const REGISTER_FIRST = { 'p3-ip-verify': '096 0 00 03', 'tkt-104': '096 0 00 03' };
