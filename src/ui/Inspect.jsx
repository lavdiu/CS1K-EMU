// @ts-check
import { useState } from 'preact/hooks';
import { getDnIndex } from '../store/rules.js';
import { SAVED_KEY } from '../store/persist.js';
import { migrateState } from '../store/schema.js';
import { formatTn } from '../engine/tn.js';
import { traceCall } from '../engine/route-tracer.js';
import { OVERLAYS } from '../engine/overlays/index.js';
import { PhoneKeymap } from './PhoneKeymap.jsx';

/**
 * Compute a concise human-readable diff summary between working state and localStorage saved EDD copy.
 * @param {import('../store/schema.js').PbxState} work
 * @param {boolean} unsavedChanges
 * @returns {string[]}
 */
function summarizeDbDiff(work, unsavedChanges) {
  if (!unsavedChanges) return [];
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage?.getItem(SAVED_KEY) : null;
    if (!raw) return ['Working memory differs from saved EDD database.'];
    const saved = migrateState(JSON.parse(raw));
    if (!saved) return ['Working memory differs from saved EDD database.'];

    /** @type {string[]} */
    const diffs = [];
    const workTns = Object.keys(work.terminals || {});
    const savedTns = Object.keys(saved.terminals || {});

    const addedTns = workTns.filter((tn) => !saved.terminals[tn]);
    const removedTns = savedTns.filter((tn) => !work.terminals[tn]);
    const changedTns = workTns.filter(
      (tn) => saved.terminals[tn] && JSON.stringify(work.terminals[tn]) !== JSON.stringify(saved.terminals[tn]),
    );

    if (addedTns.length) diffs.push(`+${addedTns.length} station(s) added (${addedTns.slice(0, 3).join(', ')})`);
    if (removedTns.length) diffs.push(`-${removedTns.length} station(s) removed (${removedTns.slice(0, 3).join(', ')})`);
    if (changedTns.length) diffs.push(`~${changedTns.length} station(s) modified (${changedTns.slice(0, 3).join(', ')})`);

    const workNames = work.customers?.[0]?.cpnd?.names || {};
    const savedNames = saved.customers?.[0]?.cpnd?.names || {};
    if (JSON.stringify(workNames) !== JSON.stringify(savedNames)) {
      diffs.push('CPND name directory modified');
    }

    if (JSON.stringify(work.hardware) !== JSON.stringify(saved.hardware)) {
      diffs.push('Hardware / PRI / D-channel state modified');
    }

    if (JSON.stringify(work.routes) !== JSON.stringify(saved.routes) || JSON.stringify(work.esn) !== JSON.stringify(saved.esn)) {
      diffs.push('Routes or ESN dial-plan tables modified');
    }

    return diffs.length > 0 ? diffs : ['System configuration modified since last LD 43 EDD.'];
  } catch {
    return ['Working memory differs from saved EDD backup.'];
  }
}

/**
 * Status badge class helper.
 * @param {string} status
 * @returns {string}
 */
function statusClass(status) {
  if (status === 'IDLE' || status === 'OPER' || status === 'EST ACTV' || status === 'ENBL' || status === 'REG') {
    return 'status-pill ok';
  }
  if (status === 'BUSY') return 'status-pill warn';
  if (status === 'DSBL' || status === 'FAIL' || status === 'RLS' || status === 'UNREG') return 'status-pill danger';
  return 'status-pill muted';
}

/**
 * Inspect tab: Hardware tree, DN directory, working vs saved diff,
 * Phase 3 fault/call simulator, and Phase 4 route tracer.
 * @param {{
 *   pbxState: import('../store/schema.js').PbxState,
 *   unsavedChanges?: boolean,
 *   onTriggerFault?: (faultId: string) => void,
 *   onPlaceCall?: (origTn: string, termTn: string) => void,
 *   onHangupCall?: (callId: string) => void,
 *   onToggleIpReg?: (tn: string) => void,
 *   phoneActions?: any,
 *   onSendToTerminal?: (text: string) => void,
 *   remoteUser?: import('../engine/session.js').RemoteUser | null,
 *   onSetRemoteUser?: (overlay: number | null) => void,
 * }} props
 */
export function Inspect({
  pbxState,
  unsavedChanges = false,
  onTriggerFault,
  onPlaceCall,
  onHangupCall,
  onToggleIpReg,
  phoneActions,
  onSendToTerminal,
  remoteUser = null,
  onSetRemoteUser,
}) {
  const terminalEntries = Object.entries(pbxState.terminals || {}).sort((a, b) => a[0].localeCompare(b[0]));
  const ipEntries = terminalEntries.filter(([, t]) => t.registered !== undefined);

  const [selectedTn, setSelectedTn] = useState(/** @type {string | null} */ (terminalEntries[0]?.[0] ?? null));
  const [showAllUnits, setShowAllUnits] = useState(false);
  const [expandedCards, setExpandedCards] = useState(/** @type {Record<string, boolean>} */ ({ '4-0-1': true, '96-0': true }));
  const [expandedDloops, setExpandedDloops] = useState(/** @type {Record<string, boolean>} */ ({}));
  const [dnFilter, setDnFilter] = useState('');

  // Phase 3 controls state
  const [selectedIpTn, setSelectedIpTn] = useState(
    ipEntries.find(([tn]) => tn === '096 0 00 03')?.[0] || ipEntries[0]?.[0] || '',
  );
  const [callOrigTn, setCallOrigTn] = useState(terminalEntries[0]?.[0] || '');
  const [callTermTn, setCallTermTn] = useState(terminalEntries[1]?.[0] || '');

  const [remoteOverlay, setRemoteOverlay] = useState(remoteUser?.overlay ?? 11);

  // Phase 4 route tracer state
  const [traceFromTn, setTraceFromTn] = useState(terminalEntries[0]?.[0] || '');
  const [traceDialed, setTraceDialed] = useState('98005551234');

  // ACD Queue & Agent Simulator state
  const acdQueueList = Object.values(pbxState.acdQueues || {});
  const [acdSelectedQueue, setAcdSelectedQueue] = useState(acdQueueList[0]?.acdn || '5000');
  const [acdAgentTn, setAcdAgentTn] = useState(terminalEntries[1]?.[0] || terminalEntries[0]?.[0] || '');
  const [acdCallerTn, setAcdCallerTn] = useState(terminalEntries[0]?.[0] || '');

  // SIP Trunking & Signaling Trace state
  const sipTrunkList = Object.values(pbxState.sipTrunks || {});
  const [sipTrunkId, setSipTrunkId] = useState(sipTrunkList[0]?.id || 'SIP01');
  const [sipFromTn, setSipFromTn] = useState(terminalEntries[0]?.[0] || '');
  const [sipDialed, setSipDialed] = useState('18005550199');
  const [sipFailCode, setSipFailCode] = useState(0);

  const dnIndex = getDnIndex(pbxState);
  const cpndNames = pbxState.customers?.[0]?.cpnd?.names || {};
  const diffLines = summarizeDbDiff(pbxState, unsavedChanges);
  const selectedTerm = selectedTn ? pbxState.terminals?.[selectedTn] : null;
  const activeCalls = pbxState.activeCalls || [];

  const traceResult = traceFromTn
    ? traceCall({ state: pbxState, fromTn: traceFromTn, dialed: traceDialed })
    : null;

  const sortedDns = Object.keys(dnIndex)
    .sort((a, b) => a.localeCompare(b))
    .filter((dn) => {
      const q = dnFilter.trim().toLowerCase();
      if (!q) return true;
      const name = (cpndNames[dn]?.name || '').toLowerCase();
      return dn.includes(q) || name.includes(q);
    });

  function toggleCard(key) {
    setExpandedCards((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function toggleDloop(key) {
    setExpandedDloops((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <>
      {/* 1. Working Copy vs Saved Copy Diff */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Database Sync (RAM vs EDD)</span>
          <span className={`pill ${unsavedChanges ? 'warn' : 'ok'}`}>
            {unsavedChanges ? 'Unsaved Changes' : 'In Sync'}
          </span>
        </div>
        {!unsavedChanges ? (
          <div className="muted-text">
            Working memory matches the saved LD 43 EDD database (DB SEQ {pbxState.meta.dbSeq}).
          </div>
        ) : (
          <ul className="diff-list">
            {diffLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </div>

      {/* 2. Interactive Hardware Tree */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Hardware Tree</span>
          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={showAllUnits}
              onChange={(e) => setShowAllUnits(e.currentTarget.checked)}
            />
            Show UNEQ
          </label>
        </div>

        <div className="hw-tree">
          {Object.entries(pbxState.hardware.superloops || {}).map(([loopStr, loop]) => {
            const l = Number(loopStr);
            const isVirtual = loop.kind === 'VIRTUAL';
            const isOpt11cCabinet = pbxState.meta.profile === 'OPT11C' && l === 0;
            return (
              <div key={`sl-${l}`} className="hw-node">
                <div className="hw-row">
                  <span className="code-inline">
                    {isOpt11cCabinet ? 'Option 11C Cabinet' : `Loop ${String(l).padStart(3, '0')}`}
                  </span>
                  <span className="hw-kind">{loop.kind}</span>
                  <span className={statusClass(loop.enabled ? 'ENBL' : 'DSBL')}>
                    {loop.enabled ? 'ENBL' : 'DSBL'}
                  </span>
                </div>

                {Object.entries(loop.shelves || {}).map(([shelfStr, shelf]) => {
                  const s = Number(shelfStr);
                  if (isVirtual) {
                    const vKey = `${l}-${s}`;
                    const open = Boolean(expandedCards[vKey]);
                    const vTerminals = terminalEntries.filter(([tn]) => tn.startsWith(`${String(l).padStart(3, '0')} ${s} `));
                    return (
                      <div key={vKey} className="hw-indent">
                        <button type="button" className="tree-toggle" onClick={() => toggleCard(vKey)}>
                          {open ? '▾' : '▸'} Shelf {s} · Virtual TNs ({vTerminals.length})
                        </button>
                        {open && (
                          <div className="unit-list">
                            {vTerminals.map(([tn, term]) => (
                              <button
                                key={tn}
                                type="button"
                                className={`unit-btn ${selectedTn === tn ? 'selected' : ''}`}
                                onClick={() => setSelectedTn(tn)}
                              >
                                <span className="code-inline">{tn}</span>
                                <span className="unit-meta">{term.type} {term.des}</span>
                                <span className={statusClass(term.status)}>{term.status}</span>
                                <span className={statusClass(term.registered ? 'REG' : 'UNREG')}>
                                  {term.registered ? 'REG' : 'UNREG'}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div key={`${l}-${s}`} className="hw-indent">
                      <div className="hw-shelf-label">Shelf {s}</div>
                      {Object.entries(shelf.cards || {}).map(([cardStr, card]) => {
                        const c = Number(cardStr);
                        const cKey = `${l}-${s}-${c}`;
                        const open = Boolean(expandedCards[cKey]);
                        const maxUnits = card.kind === 'DLC' ? 32 : card.kind === 'ALC' ? 16 : 4;
                        const units = [];
                        for (let u = 0; u < maxUnits; u += 1) {
                          const tn = formatTn({ l, s, c, u, isShort: isOpt11cCabinet });
                          const term = pbxState.terminals?.[tn];
                          const trunk = pbxState.trunks?.[tn];
                          if (!showAllUnits && !term && !trunk) continue;
                          units.push({ u, tn, term, trunk });
                        }
                        return (
                          <div key={cKey} className="hw-indent">
                            <button type="button" className="tree-toggle" onClick={() => toggleCard(cKey)}>
                              <span>
                                {open ? '▾' : '▸'} Card {String(c).padStart(2, '0')} ({card.code} {card.kind})
                              </span>
                              <span className={statusClass(card.enabled ? 'ENBL' : 'DSBL')}>
                                {card.enabled ? 'ENBL' : 'DSBL'}
                              </span>
                            </button>
                            {open && (
                              <div className="unit-list">
                                {units.map(({ u, tn, term, trunk }) => {
                                  if (term) {
                                    const dn = term.dn || term.keys?.[0]?.dn || '';
                                    return (
                                      <button
                                        key={tn}
                                        type="button"
                                        className={`unit-btn ${selectedTn === tn ? 'selected' : ''}`}
                                        onClick={() => setSelectedTn(tn)}
                                      >
                                        <span className="code-inline">U{String(u).padStart(2, '0')}</span>
                                        <span className="unit-meta">
                                          {term.type} {term.des} {dn ? `(${dn})` : ''}
                                        </span>
                                        <span className={statusClass(term.status)}>{term.status}</span>
                                      </button>
                                    );
                                  }
                                  if (trunk) {
                                    return (
                                      <div key={tn} className="unit-row">
                                        <span className="code-inline">U{String(u).padStart(2, '0')}</span>
                                        <span className="unit-meta">
                                          TRK {trunk.type} R{trunk.rtmb[0]}
                                        </span>
                                        <span className={statusClass(trunk.status)}>{trunk.status}</span>
                                      </div>
                                    );
                                  }
                                  return (
                                    <div key={tn} className="unit-row muted-row">
                                      <span className="code-inline">U{String(u).padStart(2, '0')}</span>
                                      <span className="unit-meta">Unused</span>
                                      <span className={statusClass('UNEQ')}>UNEQ</span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            );
          })}

          {/* Digital Loops (PRI / E1 PRI2) */}
          {Object.entries(pbxState.hardware.dloops || {}).map(([loopStr, dloop]) => {
            const open = Boolean(expandedDloops[loopStr]);
            const isE1 = dloop.kind === 'PRI2';
            return (
              <div key={`dl-${loopStr}`} className="hw-node">
                <button type="button" className="tree-toggle" onClick={() => toggleDloop(loopStr)}>
                  <span>
                    {open ? '▾' : '▸'} <span className="code-inline">{isE1 ? 'PRI2' : 'PRI'} {String(loopStr).padStart(3, '0')}</span> ({isE1 ? 'E1 30B+D' : 'T1 23B+D'}, {dloop.frame}, DCH {dloop.dch})
                  </span>
                  <span className={statusClass(dloop.enabled ? 'ENBL' : 'DSBL')}>
                    {dloop.enabled ? 'ENBL' : 'DSBL'}
                  </span>
                </button>
                {open && (
                  <div className="pri-grid">
                    {Object.entries(dloop.channels || {}).map(([chStr, ch]) => (
                      <div key={chStr} className="pri-ch">
                        <span>CH{String(chStr).padStart(2, '0')}</span>
                        <span className={statusClass(ch.kind === 'DCH' ? 'IDLE' : ch.status)}>
                          {ch.kind === 'DCH' ? `DCH${dloop.dch}` : ch.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* D-Channels */}
          {Object.entries(pbxState.hardware.dchannels || {}).map(([dchStr, dch]) => (
            <div key={`dch-${dchStr}`} className="hw-node">
              <div className="hw-row">
                <span className="code-inline">DCH {String(dchStr).padStart(3, '0')}</span>
                <span className="hw-kind">Loop {dch.loop} ({dch.des})</span>
                <span className={statusClass(dch.app)}>{dch.app}</span>
                <span className={statusClass(dch.link)}>{dch.link}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Selected TN Inspector + Interactive Desk Phone */}
        {selectedTn && selectedTerm && (
          <div className="tn-summary">
            <div className="card-header">
              <span className="card-title">Selected: {selectedTn} (CUST {selectedTerm.cust})</span>
              <span className={statusClass(selectedTerm.status)}>{selectedTerm.status}</span>
            </div>
            <div className="summary-grid">
              <div><strong>Type:</strong> {selectedTerm.type}</div>
              <div><strong>DES:</strong> {selectedTerm.des}</div>
              <div><strong>NCOS/TGAR:</strong> {selectedTerm.ncos} / {selectedTerm.tgar}</div>
              <div><strong>FDN/HUNT:</strong> {selectedTerm.fdn || '-'} / {selectedTerm.hunt || '-'}</div>
              {selectedTerm.zone !== undefined && (
                <div><strong>Zone/IP:</strong> Z{selectedTerm.zone} · {selectedTerm.ip || '0.0.0.0'} ({selectedTerm.registered ? 'REG' : 'UNREG'})</div>
              )}
            </div>
            <div className="summary-keys">
              {selectedTerm.dn ? (
                <span className="code-inline">DN {selectedTerm.dn}</span>
              ) : (
                Object.entries(selectedTerm.keys || {}).map(([k, kd]) => (
                  <span key={k} className="code-inline">
                    K{String(k).padStart(2, '0')} {kd.feat}
                    {kd.dn ? ` ${kd.dn}` : kd.target ? ` ${kd.target}` : ''}
                    {kd.marp ? '*' : ''}
                  </span>
                ))
              )}
            </div>
            <PhoneKeymap
              tn={selectedTn}
              term={selectedTerm}
              pbxState={pbxState}
              phoneActions={phoneActions}
            />
          </div>
        )}
      </div>

      {/* 3. System HA (Dual-CPU), Daylight Saving, E1 PRI2 & Multi-Customer */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">System HA, DST &amp; Lab Capacity</span>
          <span className={`pill ${(pbxState.cpu?.systemState || 'REDUNDANT') === 'REDUNDANT' ? 'ok' : 'warn'}`}>
            CPU {pbxState.cpu?.activeCpu ?? 0} · {pbxState.cpu?.systemState || 'REDUNDANT'}
          </span>
        </div>
        <div className="summary-grid" style={{ marginBottom: 8 }}>
          <div><strong>Active CPU:</strong> CPU {pbxState.cpu?.activeCpu ?? 0} (Standby: CPU {(pbxState.cpu?.activeCpu ?? 0) === 0 ? 1 : 0})</div>
          <div><strong>Disk Mirror:</strong> {pbxState.cpu?.diskState || 'REDUNDANT'}</div>
          <div><strong>DST Rule:</strong> {pbxState.dst?.enabled === false ? 'SDST OFF' : 'SDST ON (LD 2 TDST)'}</div>
          <div><strong>Customers:</strong> {Object.keys(pbxState.customers || {}).map((c) => `CUST ${c}`).join(', ')}</div>
        </div>
        <div className="btn-grid">
          {!pbxState.hardware.dloops?.[16] && (
            <button type="button" className="btn btn-xs" onClick={() => phoneActions?.provisionE1?.()}>
              + Provision E1 PRI2 Loop 16 (30B+D)
            </button>
          )}
          {!pbxState.customers?.[1] && (
            <button type="button" className="btn btn-xs" onClick={() => phoneActions?.addCustomer1?.()}>
              + Add Customer 1 (Multi-CUST)
            </button>
          )}
          {onSendToTerminal && (
            <>
              <button type="button" className="btn btn-xs" onClick={() => onSendToTerminal('ld 135\rstat cpu\r')}>
                LD 135 STAT CPU
              </button>
              <button type="button" className="btn btn-xs" onClick={() => onSendToTerminal('ld 2\rtdst\r')}>
                LD 2 TDST
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4. Live ISDN D-Channel Q.931 Trace (LD 96 MSGI/MSGO) */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Live ISDN Q.931 Trace (LD 96 MSGI)</span>
          <span className="muted-text" style={{ fontSize: 11 }}>
            {(pbxState.dchMonitor?.log || []).length} msg(s)
          </span>
        </div>
        <div className="dch-mon-bar">
          {Object.entries(pbxState.hardware.dchannels || {}).map(([idStr, dch]) => {
            const id = Number(idStr);
            const active = Boolean(dch.msgi || dch.msgo);
            return (
              <button
                key={id}
                type="button"
                className={`btn btn-xs ${active ? 'btn-sim-ok' : ''}`}
                onClick={() => phoneActions?.toggleMsgi?.(id)}
                title="Toggle MSGI + MSGO live Q.931 tracing on this D-channel (same as LD 96 ENL MSGI / ENL MSGO)"
              >
                DCH {id}: {active ? 'MSGI/O ON' : 'MSGI/O OFF'}
              </button>
            );
          })}
          {(pbxState.dchMonitor?.log || []).length > 0 && (
            <button type="button" className="btn btn-xs" onClick={() => phoneActions?.clearDchLog?.()}>
              Clear
            </button>
          )}
        </div>
        {(pbxState.dchMonitor?.log || []).length === 0 ? (
          <div className="muted-text" style={{ marginTop: 6 }}>
            Enable <strong>MSGI/MSGO</strong> above (or run <span className="code-inline">LD 96 → ENL MSGI 5</span> &amp; <span className="code-inline">ENL MSGO 5</span>), then dial an external number like <span className="code-inline">98005551234</span> from the Desk Phone above to watch real-time Q.931 messages &amp; Q.850 cause codes.
          </div>
        ) : (
          <div className="q931-feed">
            {[...(pbxState.dchMonitor?.log || [])].slice(-24).reverse().map((entry) => (
              <div
                key={entry.id}
                className={`q931-item ${entry.causeCode && entry.causeCode !== 16 ? 'reject' : entry.dir === 'OUT' ? 'out' : 'in'}`}
              >
                {entry.lines.map((ln, idx) => (
                  <div key={idx} className="q931-line">{ln}</div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Live Call Detail Recording (CDR / SMDR) */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Live CDR / SMDR Log ({(pbxState.cdr?.records || []).length})</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {(pbxState.cdr?.records || []).length > 0 && (
              <>
                <button type="button" className="btn btn-xs" onClick={() => phoneActions?.exportCdr?.()}>
                  Export
                </button>
                <button type="button" className="btn btn-xs" onClick={() => phoneActions?.clearCdr?.()}>
                  Clear
                </button>
              </>
            )}
          </div>
        </div>
        <div className="muted-text" style={{ fontSize: 11, marginBottom: 6 }}>
          LD 15 CDR_DATA: <strong>{pbxState.customers?.[0]?.gates?.CDR?.CDR || 'YES'}</strong> ·
          ICDR: <strong>{pbxState.customers?.[0]?.gates?.CDR?.ICDR || 'YES'}</strong> ·
          CTY Port: <strong>{Object.values(pbxState.ttyPorts || {}).some((p) => p.enabled && p.userClasses.includes('CTY')) ? 'TTY 2 ENBL' : 'NONE'}</strong>
        </div>
        {(pbxState.cdr?.records || []).length === 0 ? (
          <div className="muted-text">
            No call accounting records yet. Place and hang up a simulated call (internal or external) to generate New Format CDR lines.
          </div>
        ) : (
          <div className="cdr-feed">
            {[...(pbxState.cdr?.records || [])].slice(-20).reverse().map((rec) => (
              <div key={rec.id} className={`cdr-line ${rec.type === 'A' ? 'abandoned' : ''}`}>
                {rec.raw}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 6. DN Directory */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">DN Directory ({Object.keys(dnIndex).length})</span>
        </div>
        <input
          type="search"
          className="input-search"
          placeholder="Filter DN or CPND name..."
          value={dnFilter}
          onInput={(e) => setDnFilter(e.currentTarget.value)}
        />
        <div className="dn-table">
          {sortedDns.map((dn) => {
            const apps = dnIndex[dn] || [];
            const name = cpndNames[dn]?.name || '';
            return (
              <div key={dn} className="dn-row">
                <div className="dn-main">
                  <span className="code-inline">{dn}</span>
                  <span className="dn-name">{name}</span>
                </div>
                <div className="dn-apps">
                  {apps.map((app) => (
                    <button
                      key={`${app.tn}-${app.key}`}
                      type="button"
                      className="tn-link"
                      onClick={() => setSelectedTn(app.tn)}
                    >
                      {app.tn} {app.marp ? 'MARP' : `K${app.key}`}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 7. Phase 3 Faults, IP Registration, & Simulated Calls */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Fault Injection &amp; Call Simulator</span>
        </div>

        <div className="btn-grid">
          <button type="button" className="btn" onClick={() => onTriggerFault?.('XMI001')}>
            Simulate Card Poll Fail (XMI001)
          </button>
          <button type="button" className="btn" onClick={() => onTriggerFault?.('DTA021')}>
            Drop PRI Loop 12 (DTA021)
          </button>
          <button type="button" className="btn" onClick={() => onTriggerFault?.('DTA023')}>
            Restore PRI Loop 12 (DTA023)
          </button>
          <button type="button" className="btn" onClick={() => onTriggerFault?.('TIM001')}>
            Emit Hourly TIM001
          </button>
          <button type="button" className="btn" onClick={() => onTriggerFault?.('AUD000')}>
            Background AUD000
          </button>
        </div>

        {ipEntries.length > 0 && (
          <div className="control-group">
            <div className="control-label">IP Set Registration</div>
            <div className="control-row">
              <select
                className="select flex-1"
                value={selectedIpTn}
                onChange={(e) => setSelectedIpTn(e.currentTarget.value)}
              >
                {ipEntries.map(([tn, term]) => (
                  <option key={tn} value={tn}>
                    {tn} · {term.des} ({term.registered ? 'REG' : 'UNREG'})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn"
                onClick={() => selectedIpTn && onToggleIpReg?.(selectedIpTn)}
              >
                Toggle Reg
              </button>
            </div>
          </div>
        )}

        <div className="control-group">
          <div className="control-label">Second Technician on TTY 01 (for WHO and OVL429)</div>
          <div className="control-row">
            <select
              className="select flex-1"
              value={remoteOverlay}
              disabled={Boolean(remoteUser)}
              onChange={(e) => setRemoteOverlay(Number(e.currentTarget.value))}
            >
              {Object.keys(OVERLAYS).map((id) => <option key={id} value={id}>Working in LD {id}</option>)}
            </select>
            <button type="button" className="btn" onClick={() => onSetRemoteUser?.(remoteUser ? null : remoteOverlay)}>
              {remoteUser ? 'Log Out' : 'Log In'}
            </button>
          </div>
        </div>

        <div className="control-group">
          <div className="control-label">Simulated Call (for LD 80 TRAC)</div>
          <div className="control-row">
            <select
              className="select flex-1"
              value={callOrigTn}
              onChange={(e) => setCallOrigTn(e.currentTarget.value)}
            >
              {terminalEntries.map(([tn, term]) => (
                <option key={`orig-${tn}`} value={tn}>
                  From: {tn} ({term.des})
                </option>
              ))}
            </select>
            <select
              className="select flex-1"
              value={callTermTn}
              onChange={(e) => setCallTermTn(e.currentTarget.value)}
            >
              {terminalEntries.map(([tn, term]) => (
                <option key={`term-${tn}`} value={tn}>
                  To: {tn} ({term.des})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn"
            style={{ marginTop: 6 }}
            disabled={!callOrigTn || !callTermTn || callOrigTn === callTermTn}
            onClick={() => onPlaceCall?.(callOrigTn, callTermTn)}
          >
            Place Call
          </button>

          {activeCalls.length > 0 && (
            <div className="active-calls">
              {activeCalls.map((call) => (
                <div key={call.id} className="call-row">
                  <span>
                    <span className="code-inline">{call.origTn}</span> →{' '}
                    <span className="code-inline">{call.termTn}</span> (DN {call.dialDn}
                    {call.state ? ` · ${call.state}` : ''})
                  </span>
                  <button
                    type="button"
                    className="btn btn-xs"
                    onClick={() => onHangupCall?.(call.id)}
                  >
                    Hang Up
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 8. Phase 4 Route Tracer */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Dial-Plan Route Tracer</span>
          {traceResult && (
            <span
              className={`pill ${
                traceResult.outcome === 'BLOCKED' ? 'warn' : 'ok'
              }`}
            >
              {traceResult.outcome}
            </span>
          )}
        </div>

        <div className="control-group" style={{ marginTop: 0 }}>
          <select
            className="select"
            value={traceFromTn}
            onChange={(e) => setTraceFromTn(e.currentTarget.value)}
          >
            {terminalEntries.map(([tn, term]) => (
              <option key={`tr-${tn}`} value={tn}>
                {tn} · {term.des} (NCOS {term.ncos}, TGAR {term.tgar})
              </option>
            ))}
          </select>

          <div className="control-row" style={{ marginTop: 6 }}>
            <input
              type="text"
              className="input-search flex-1"
              style={{ marginBottom: 0 }}
              placeholder="Dialed digits (e.g. 98005551234)"
              value={traceDialed}
              onInput={(e) => setTraceDialed(e.currentTarget.value)}
            />
          </div>

          <div className="preset-row">
            {['4201', '95551234', '98005551234', '92125551234', '9011442079460000', '9911', '7000'].map((sample) => (
              <button
                key={sample}
                type="button"
                className="btn btn-xs"
                onClick={() => setTraceDialed(sample)}
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {traceResult && (
          <div className="trace-steps">
            {traceResult.steps.map((step, i) => (
              <div key={`${step.stage}-${i}`} className={`trace-step ${step.ok ? 'ok' : 'fail'}`}>
                <div className="trace-stage">
                  <span>{step.ok ? '✓' : '✗'} {step.stage}</span>
                </div>
                <div className="trace-detail">{step.detail}</div>
              </div>
            ))}
            {traceResult.outcome === 'ROUTED' && (
              <div className="trace-summary">
                Route <strong>{traceResult.route}</strong> · Trunk{' '}
                <span className="code-inline">{traceResult.trunk}</span> · Outpulsed{' '}
                <span className="code-inline">{traceResult.outpulsed || '(none)'}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 9. ACD Queue & Agent Simulator (LD 23) */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">ACD Queue &amp; Agent Simulator (LD 23)</span>
          <span className="pill">
            {(pbxState.acdRuntime?.queue || []).length} waiting
          </span>
        </div>
        <div className="muted-text" style={{ marginBottom: 8 }}>
          Log stations in as ACD agents (longest-idle routing), toggle <strong>Ready / Make Busy</strong>, or dial an ACD-DN to test queuing and <span className="code-inline">NCFW</span> overflow.
        </div>

        <div className="control-row" style={{ gap: 6, marginBottom: 6 }}>
          <select
            className="select flex-1"
            value={acdSelectedQueue}
            onChange={(e) => setAcdSelectedQueue(e.currentTarget.value)}
          >
            {acdQueueList.map((q) => (
              <option key={q.acdn} value={q.acdn}>
                ACD {q.acdn} (CUST {q.cust} · MAXP {q.maxp} · NCFW {q.ncfw || 'none'})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-xs"
            onClick={() => phoneActions?.dial(acdCallerTn, acdSelectedQueue)}
            disabled={!acdSelectedQueue || !acdCallerTn}
          >
            Call Queue
          </button>
        </div>

        <div className="control-row" style={{ gap: 6, marginBottom: 8 }}>
          <select
            className="select flex-1"
            value={acdAgentTn}
            onChange={(e) => setAcdAgentTn(e.currentTarget.value)}
          >
            {terminalEntries.map(([tn, term]) => (
              <option key={`acd-${tn}`} value={tn}>
                Agent Set: {tn} · {term.des}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-xs"
            onClick={() => phoneActions?.acdLogin(acdAgentTn, acdSelectedQueue)}
            disabled={!acdAgentTn || !acdSelectedQueue}
          >
            Login Ready
          </button>
        </div>

        {pbxState.acdRuntime?.stats && (
          <div className="muted-text" style={{ marginBottom: 6 }}>
            Stats: <strong>{pbxState.acdRuntime.stats.offered}</strong> offered ·{' '}
            <strong>{pbxState.acdRuntime.stats.answered}</strong> routed ·{' '}
            <strong>{pbxState.acdRuntime.stats.overflowed}</strong> overflowed ·{' '}
            <strong>{pbxState.acdRuntime.stats.abandoned}</strong> abandoned
          </div>
        )}

        {Object.values(pbxState.acdRuntime?.agents || {}).filter((a) => a.status !== 'LOGGED_OUT').length > 0 && (
          <div className="control-group" style={{ marginTop: 4 }}>
            <div className="control-label">Logged-In Agents</div>
            {Object.values(pbxState.acdRuntime?.agents || {})
              .filter((a) => a.status !== 'LOGGED_OUT')
              .map((ag) => (
                <div key={ag.tn} className="active-call-row">
                  <span>
                    <strong>{ag.agentId}</strong> ({pbxState.terminals[ag.tn]?.des || ag.tn}) · Q {ag.acdn} ·{' '}
                    <span className={`pill ${ag.status === 'READY' ? 'ok' : 'warn'}`}>{ag.status}</span> · {ag.callsHandled} handled
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {ag.status === 'READY' && (
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => phoneActions?.acdSetStatus(ag.tn, 'NOT_READY')}
                      >
                        Make Busy
                      </button>
                    )}
                    {ag.status === 'NOT_READY' && (
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => phoneActions?.acdSetStatus(ag.tn, 'READY')}
                      >
                        Ready
                      </button>
                    )}
                    {ag.status !== 'BUSY' && (
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => phoneActions?.acdLogout(ag.tn)}
                      >
                        Logout
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        )}

        {(pbxState.acdRuntime?.queue || []).length > 0 && (
          <div className="control-group" style={{ marginTop: 6 }}>
            <div className="control-label">Queued Callers</div>
            {(pbxState.acdRuntime?.queue || []).map((q, idx) => (
              <div key={q.id} className="active-call-row">
                <span>
                  #{idx + 1} Caller <strong>{q.origDn}</strong> ({q.origTn}) waiting in ACD <strong>{q.acdn}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => phoneActions?.acdOverflow(q.id)}
                >
                  Overflow → NCFW
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 10. SIP Trunking & Live Signaling Trace (LD 117) */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">SIP Trunking &amp; Signaling Trace (LD 117)</span>
          <span className={`pill ${pbxState.sipTrace?.enabled ? 'ok' : ''}`}>
            SIPT {pbxState.sipTrace?.enabled ? 'ON' : 'OFF'}
          </span>
        </div>
        <div className="muted-text" style={{ marginBottom: 8 }}>
          Manage SIP trunks in <span className="code-inline">LD 117</span> (<span className="code-inline">PRT SIP</span>, <span className="code-inline">NEW SIP</span>, <span className="code-inline">ENL SIPT</span>, <span className="code-inline">PLOG SIP</span>) and watch live <span className="code-inline">INVITE / 180 / 200 OK / ACK / BYE</span> frames.
        </div>

        <div className="control-row" style={{ gap: 6, marginBottom: 6 }}>
          <button
            type="button"
            className="btn btn-xs"
            onClick={() => phoneActions?.toggleSipTrace()}
          >
            {pbxState.sipTrace?.enabled ? 'Disable SIPT Trace' : 'Enable SIPT Trace'}
          </button>
          <button
            type="button"
            className="btn btn-xs"
            onClick={() => onSendToTerminal?.('ld 117\nstat sip\n****\n')}
          >
            Run LD 117 STAT SIP
          </button>
          <button
            type="button"
            className="btn btn-xs"
            onClick={() => phoneActions?.clearSipLog()}
          >
            Clear Log
          </button>
        </div>

        <div className="control-row" style={{ gap: 6, marginBottom: 6 }}>
          <select
            className="select flex-1"
            value={sipTrunkId}
            onChange={(e) => setSipTrunkId(e.currentTarget.value)}
          >
            {sipTrunkList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} · {s.host}:{s.port} ({s.transport}, ROUT {s.route}, {s.enabled ? 'ENBL' : 'DSBL'})
              </option>
            ))}
          </select>
          <select
            className="select"
            value={String(sipFailCode)}
            onChange={(e) => setSipFailCode(Number(e.currentTarget.value))}
          >
            <option value="0">200 OK</option>
            <option value="404">404 Not Found</option>
            <option value="486">486 Busy Here</option>
            <option value="503">503 Unavailable</option>
          </select>
        </div>

        <div className="control-row" style={{ gap: 6, marginBottom: 8 }}>
          <select
            className="select flex-1"
            value={sipFromTn}
            onChange={(e) => setSipFromTn(e.currentTarget.value)}
          >
            {terminalEntries.map(([tn, term]) => (
              <option key={`sip-${tn}`} value={tn}>
                From: {tn} · {term.des}
              </option>
            ))}
          </select>
          <input
            type="text"
            className="input-search"
            style={{ width: 120, marginBottom: 0 }}
            value={sipDialed}
            onInput={(e) => setSipDialed(e.currentTarget.value)}
            placeholder="18005550199"
          />
          <button
            type="button"
            className="btn btn-xs"
            onClick={() => phoneActions?.placeSipCall(sipFromTn, sipDialed, sipTrunkId, sipFailCode)}
            disabled={!sipFromTn || !sipTrunkId}
          >
            SIP Call
          </button>
        </div>

        {(pbxState.sipTrace?.log || []).length > 0 ? (
          <pre className="code-block" style={{ maxHeight: 160, overflowY: 'auto', fontSize: 11 }}>
            {(pbxState.sipTrace?.log || [])
              .slice(-14)
              .map((entry) => entry.lines.join('\n'))
              .join('\n')}
          </pre>
        ) : (
          <div className="muted-text">No SIP trace frames yet. Place a SIP test call above to inspect signaling.</div>
        )}
      </div>
    </>
  );
}
