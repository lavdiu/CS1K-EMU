// @ts-check
import { useState } from 'preact/hooks';
import { getKeyRange } from '../store/rules.js';
import { getPrimaryDn, hasCls } from '../engine/call-sim.js';

const SOFT_KEY_HINTS = {
  16: 'MWK',
  17: 'TRN',
  18: 'AO6',
  19: 'CFW',
  20: 'RGA',
  21: 'PRK',
  22: 'RNP',
  23: 'SCU',
  24: 'PRS',
  25: 'CHG',
  26: 'CPN',
  27: 'CLT',
  28: 'RLT',
};

const CARRIER_CAUSE_OPTIONS = [
  { code: 0, label: 'Carrier: Normal Connect' },
  { code: 1, label: 'Carrier: #1 Unallocated Number' },
  { code: 17, label: 'Carrier: #17 User Busy' },
  { code: 21, label: 'Carrier: #21 Call Rejected' },
  { code: 28, label: 'Carrier: #28 Invalid Format' },
  { code: 34, label: 'Carrier: #34 No Circuit Avail' },
  { code: 41, label: 'Carrier: #41 Temp Failure' },
];

/**
 * Interactive desk phone faceplate, key-layout simulator, and live feature tester.
 * @param {{
 *   tn: string,
 *   term: import('../store/schema.js').TerminalEntry,
 *   pbxState?: import('../store/schema.js').PbxState,
 *   phoneActions?: any,
 * }} props
 */
export function PhoneKeymap({ tn, term, pbxState, phoneActions }) {
  const [dialInput, setDialInput] = useState('4200');
  const [carrierCause, setCarrierCause] = useState(0);
  const [feedback, setFeedback] = useState(/** @type {{ ok: boolean, text: string } | null} */ (null));

  const primaryDn = getPrimaryDn(term);
  const phoneSim = pbxState?.phoneSim || { cfwActive: {}, mwiCount: {}, parkedCalls: [] };
  const activeCalls = pbxState?.activeCalls || [];

  const mwiCount = primaryDn ? (phoneSim.mwiCount?.[primaryDn] || 0) : 0;
  const hasMwa = hasCls(term, 'MWA');
  const mwiLampLit = mwiCount > 0 && hasMwa;
  const cfwDest = primaryDn ? phoneSim.cfwActive?.[primaryDn] : '';

  // Calls involving this phone
  const myCalls = activeCalls.filter(
    (c) => c.origTn === tn || c.termTn === tn || (c.ringingTns || []).some((r) => r.tn === tn),
  );
  const ringingCall = myCalls.find((c) => c.state === 'RINGING' && (c.termTn === tn || (c.ringingTns || []).some((r) => r.tn === tn)));
  const activeCall = myCalls.find((c) => c.origTn === tn || (c.termTn === tn && c.state !== 'RINGING'));
  const anyRingingOther = activeCalls.find((c) => c.state === 'RINGING' && c.origTn !== tn);
  const parkedCalls = phoneSim.parkedCalls || [];

  /** @param {{ ok: boolean, message: string } | undefined} res */
  function report(res) {
    if (!res) return;
    setFeedback({ ok: Boolean(res.ok), text: res.message });
  }

  function handleKeyClick(k, keyDef) {
    if (!phoneActions || !keyDef) return;
    const feat = (keyDef.feat || '').toUpperCase();

    if (['SCR', 'SCN', 'MCR', 'MCN', 'ACD'].includes(feat)) {
      const keyDn = keyDef.dn || '';
      const ringOnKey = activeCalls.find(
        (c) => c.state === 'RINGING' && c.dialDn === keyDn && (c.ringingTns || []).some((r) => r.tn === tn && r.key === k),
      );
      if (ringOnKey) {
        report(phoneActions.answer(tn, ringOnKey.id));
        return;
      }
      if (activeCall && (activeCall.dialDn === keyDn || activeCall.origTn === tn)) {
        report(phoneActions.hold(tn, activeCall.id));
        return;
      }
      if (dialInput.trim()) {
        report(phoneActions.dial(tn, dialInput.trim(), carrierCause));
      } else {
        setFeedback({ ok: true, text: `Key ${String(k).padStart(2, '0')} (${feat} ${keyDn}) ready — type a DN or external number below and click Dial.` });
      }
      return;
    }

    if (feat === 'TRN') {
      if (!activeCall) {
        setFeedback({ ok: false, text: 'No active call to transfer — place or answer a call first.' });
        return;
      }
      report(phoneActions.transfer(tn, activeCall.id, dialInput.trim()));
      return;
    }

    if (feat === 'PRK') {
      if (activeCall) {
        report(phoneActions.park(tn, activeCall.id));
      } else if (parkedCalls.length > 0) {
        report(phoneActions.retrievePark(tn, parkedCalls[0].orbit));
      } else {
        setFeedback({ ok: false, text: 'No active call to park and no parked calls waiting.' });
      }
      return;
    }

    if (feat === 'CFW') {
      report(phoneActions.toggleCfw(tn, dialInput.trim() || keyDef.target || term.fdn || '5555'));
      return;
    }

    if (feat === 'MWK') {
      report(phoneActions.checkVm(tn));
      return;
    }

    if (feat === 'RNP' || feat === 'GPU' || feat === 'DPU') {
      report(phoneActions.pickup(tn, feat === 'DPU' ? dialInput.trim() : undefined));
      return;
    }

    if (feat === 'ADL' && (keyDef.target || keyDef.arg)) {
      report(phoneActions.dial(tn, keyDef.target || keyDef.arg, carrierCause));
      return;
    }

    setFeedback({ ok: true, text: `Pressed key ${String(k).padStart(2, '0')} (${feat}).` });
  }

  const lcdStatus = ringingCall
    ? (() => {
      const myRing = (ringingCall.ringingTns || []).find((r) => r.tn === tn);
      return myRing?.mode === 'SILENT' ? `SILENT FLASH (${ringingCall.dialDn})` : `RINGING (${ringingCall.dialDn})`;
    })()
    : activeCall
      ? `${activeCall.state === 'HELD' ? 'HELD' : activeCall.state === 'EXTERNAL' ? 'PSTN' : 'ACTIVE'} · ${activeCall.dialDn}`
      : term.status;

  const isAnalog = term.type === '500';
  const range = isAnalog ? null : getKeyRange(term.type);
  const slots = [];
  if (range) {
    for (let k = range.min; k <= range.max; k += 1) {
      const isInvalid = Boolean(range.invalidRange && k >= range.invalidRange[0] && k <= range.invalidRange[1]);
      slots.push({ k, isInvalid, keyDef: term.keys?.[k] || null });
    }
  }

  return (
    <div className="keymap-box">
      <div className="keymap-lcd">
        <div className="keymap-lcd-row">
          <span>{term.des || tn} · {isAnalog ? '500 Analog' : `M${term.type}`}</span>
          <span>{primaryDn ? `DN ${primaryDn}` : 'No DN'}</span>
        </div>
        <div className="keymap-lcd-sub">
          <span className={`lcd-state ${ringingCall ? 'ringing' : activeCall ? 'active' : ''}`}>{lcdStatus}</span>
          <span className="lcd-badges">
            {cfwDest && <span className="lcd-badge cfw">CFW→{cfwDest}</span>}
            {mwiCount > 0 && (
              <span className={`lcd-badge ${mwiLampLit ? 'mwi-on' : 'mwi-off'}`} title={mwiLampLit ? 'MWI Lamp ON (CLS MWA)' : 'Voicemail waiting, lamp OFF (CLS MWD)'}>
                {mwiLampLit ? `● VM ${mwiCount}` : `○ VM ${mwiCount} (MWD)`}
              </span>
            )}
          </span>
        </div>
      </div>

      {isAnalog ? (
        <div className="keymap-analog">
          <span className="code-inline">TYPE 500</span>
          <span className="code-inline">CLS {hasCls(term, 'PUA') ? 'PUA' : 'PUD'} / {hasMwa ? 'MWA' : 'MWD'}</span>
          {(term.ftr || []).map((f, i) => (
            <span key={i} className="code-inline">
              FTR {f.feat} {f.arg}
            </span>
          ))}
        </div>
      ) : (
        <div className="keymap-grid">
          {slots.map(({ k, isInvalid, keyDef }) => {
            if (isInvalid) {
              return (
                <div key={k} className="keymap-btn invalid" title="Not valid on this set model (SCH0361)">
                  <span className="keymap-num">{String(k).padStart(2, '0')}</span>
                  <span className="keymap-lbl">N/A</span>
                </div>
              );
            }

            const isDn = keyDef && ['SCR', 'SCN', 'MCR', 'MCN', 'ACD'].includes(keyDef.feat);
            const clsName = keyDef ? (isDn ? 'dn' : 'feat') : 'empty';
            const softHint = SOFT_KEY_HINTS[k];

            // Live LED indicator per key
            let ledClass = '';
            let ringBadge = '';
            if (keyDef && isDn && keyDef.dn) {
              const ringMatch = activeCalls.find(
                (c) => c.state === 'RINGING' && c.dialDn === keyDef.dn && (c.ringingTns || []).some((r) => r.tn === tn && r.key === k),
              );
              if (ringMatch) {
                const mode = (ringMatch.ringingTns || []).find((r) => r.tn === tn && r.key === k)?.mode;
                ledClass = mode === 'SILENT' ? 'led-silent' : 'led-ring';
                ringBadge = mode === 'SILENT' ? 'SILENT' : 'RING';
              } else if (activeCall && (activeCall.dialDn === keyDef.dn || (k === 0 && activeCall.origTn === tn))) {
                ledClass = activeCall.state === 'HELD' ? 'led-hold' : 'led-active';
              }
            } else if (keyDef?.feat === 'MWK' && mwiLampLit) {
              ledClass = 'led-mwi';
            } else if (keyDef?.feat === 'CFW' && cfwDest) {
              ledClass = 'led-cfw';
            } else if (keyDef?.feat === 'PRK' && parkedCalls.length > 0) {
              ledClass = 'led-hold';
            }

            const Tag = keyDef && phoneActions ? 'button' : 'div';
            return (
              <Tag
                key={k}
                type={Tag === 'button' ? 'button' : undefined}
                className={`keymap-btn ${clsName} ${Tag === 'button' ? 'clickable' : ''} ${ledClass}`}
                title={keyDef ? `Click to press Key ${String(k).padStart(2, '0')} (${keyDef.feat})` : undefined}
                onClick={Tag === 'button' ? () => handleKeyClick(k, keyDef) : undefined}
              >
                <div className="keymap-top">
                  <span className="keymap-num">
                    {ledClass && <span className={`key-led ${ledClass}`} />}
                    {String(k).padStart(2, '0')}
                  </span>
                  {ringBadge && <span className={`keymap-ring-tag ${ringBadge === 'SILENT' ? 'silent' : ''}`}>{ringBadge}</span>}
                  {!ringBadge && keyDef?.marp && <span className="keymap-marp">MARP</span>}
                  {!keyDef && softHint && <span className="keymap-soft">{softHint}</span>}
                </div>
                <div className="keymap-lbl">
                  {keyDef
                    ? `${keyDef.feat}${keyDef.dn ? ` ${keyDef.dn}` : keyDef.target ? ` ${keyDef.target}` : keyDef.arg ? ` ${keyDef.arg}` : ''}`
                    : '—'}
                </div>
              </Tag>
            );
          })}
        </div>
      )}

      {phoneActions && (
        <div className="phone-sim-controls">
          <div className="phone-sim-row">
            <input
              type="text"
              className="input-search phone-dial-input"
              placeholder="DN / External # / Xfer target"
              value={dialInput}
              onInput={(e) => setDialInput(e.currentTarget.value)}
            />
            <button
              type="button"
              className="btn btn-xs"
              onClick={() => report(phoneActions.dial(tn, dialInput.trim(), carrierCause))}
            >
              Dial
            </button>
          </div>

          <div className="phone-sim-row">
            <select
              className="select phone-cause-select"
              value={String(carrierCause)}
              onChange={(e) => setCarrierCause(Number(e.currentTarget.value))}
              title="Simulated carrier Q.850 response on outbound PRI calls"
            >
              {CARRIER_CAUSE_OPTIONS.map((opt) => (
                <option key={opt.code} value={String(opt.code)}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="phone-sim-actions">
            {ringingCall && (
              <>
                <button
                  type="button"
                  className="btn btn-xs btn-sim-ok"
                  onClick={() => report(phoneActions.answer(tn, ringingCall.id))}
                >
                  Answer
                </button>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => report(phoneActions.noAnswer(ringingCall.id))}
                  title="Simulate Ring-No-Answer (tests CLS FNA + FDN -> Voicemail)"
                >
                  No-Ans→VM
                </button>
              </>
            )}
            {activeCall && (
              <>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => report(phoneActions.hold(tn, activeCall.id))}
                >
                  {activeCall.state === 'HELD' ? 'Resume' : 'Hold'}
                </button>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => report(phoneActions.transfer(tn, activeCall.id, dialInput.trim()))}
                  title="Transfer active call to number in input box (requires TRN key)"
                >
                  Transfer
                </button>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => report(phoneActions.park(tn, activeCall.id))}
                  title="Park active call on orbit 100-109 (requires PRK key)"
                >
                  Park
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-sim-danger"
                  onClick={() => report(phoneActions.hangup(activeCall.id, 16))}
                >
                  Hang Up
                </button>
              </>
            )}
            {anyRingingOther && !activeCall && (
              <button
                type="button"
                className="btn btn-xs btn-sim-ok"
                onClick={() => report(phoneActions.pickup(tn))}
                title="Pick up ringing call on another phone (requires CLS PUA)"
              >
                Pickup (PUA)
              </button>
            )}
            <button
              type="button"
              className="btn btn-xs"
              onClick={() => report(phoneActions.toggleCfw(tn, dialInput.trim()))}
              title="Toggle Call Forward All to target in input box (requires CFW key)"
            >
              {cfwDest ? 'Cancel CFW' : 'CFW'}
            </button>
            <button
              type="button"
              className="btn btn-xs"
              onClick={() => report(phoneActions.leaveVm(tn))}
              title="Deposit a voicemail to test MWK + CLS MWA vs MWD lamp"
            >
              Leave VM
            </button>
            {mwiCount > 0 && (
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => report(phoneActions.checkVm(tn))}
              >
                Check VM
              </button>
            )}
          </div>

          {parkedCalls.length > 0 && !activeCall && (
            <div className="phone-park-bar">
              {parkedCalls.map((p) => (
                <button
                  key={p.orbit}
                  type="button"
                  className="btn btn-xs btn-sim-ok"
                  onClick={() => report(phoneActions.retrievePark(tn, p.orbit))}
                >
                  Retrieve Orbit {p.orbit} ({p.origDn})
                </button>
              ))}
            </div>
          )}

          {feedback && (
            <div className={`phone-sim-feedback ${feedback.ok ? 'ok' : 'fail'}`}>
              {feedback.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
