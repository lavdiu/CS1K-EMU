// @ts-check

/**
 * @typedef {import('../../store/schema.js').RouteEntry} RouteEntry
 * @typedef {import('../../store/schema.js').TrunkEntry} TrunkEntry
 */

/**
 * Format a Route Data Block (`PRT RDB`) printout matching reference §7.2 capture.
 * @param {RouteEntry} route
 * @returns {string[]}
 */
export function formatRdb(route) {
  /** @type {string[]} */
  const lines = [
    'TYPE RDB',
    `CUST ${String(route.cust).padStart(2, '0')}`,
    `ROUT ${route.rout}`,
    `DES ${route.des}`,
    `TKTP ${route.tktp}`,
    `ESN ${route.esn}`,
    `DTRK ${route.dtrk}`,
  ];

  if (route.dtrk === 'YES' && route.dgtp) {
    lines.push(`DGTP ${route.dgtp}`);
  }

  lines.push(`ISDN ${route.isdn}`);

  if (route.isdn === 'YES') {
    if (route.mode) lines.push(`MODE ${route.mode}`);
    if (route.dch !== undefined) lines.push(`DCH ${route.dch}`);
    if (route.ifc) lines.push(`IFC ${route.ifc}`);
  }

  const targStr = (route.targ || []).map((n) => String(n).padStart(2, '0')).join(' ');
  lines.push(
    `ICOG ${route.icog}`,
    `SRCH ${route.srch}`,
    `TRMB ${route.trmb}`,
    `ACOD ${route.acod}`,
    targStr ? `TARG ${targStr}` : 'TARG',
    `CLEN ${route.clen}`,
    `CDR  ${route.cdr || 'YES'}`,
  );

  return lines;
}

/**
 * Format a List Trunk Members (`LTM`) printout matching reference §7.2 capture.
 * @param {RouteEntry} route
 * @param {Record<string, TrunkEntry> | Array<{ tn: string, trunk: TrunkEntry }>} trunks
 * @returns {string[]}
 */
export function formatLtm(route, trunks) {
  const entries = Array.isArray(trunks)
    ? trunks.map((e) => ({ tn: e.tn, trunk: e.trunk }))
    : Object.entries(trunks).map(([tn, trunk]) => ({ tn, trunk }));

  const members = entries
    .filter((e) => e.trunk.cust === route.cust && e.trunk.rtmb[0] === route.rout)
    .sort((a, b) => a.trunk.rtmb[1] - b.trunk.rtmb[1]);

  /** @type {string[]} */
  const lines = [
    'TYPE TLST',
    `TKTP ${route.tktp}`,
    `ROUT ${route.rout}`,
    `DES ${route.des}`,
  ];

  for (const { tn, trunk } of members) {
    lines.push(`TN ${tn} MBER ${trunk.rtmb[1]} ${trunk.des}`);
  }

  return lines;
}
