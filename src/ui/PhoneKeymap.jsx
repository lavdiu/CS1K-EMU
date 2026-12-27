// @ts-check
import { getKeyRange } from '../store/rules.js';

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

/**
 * Visual phone faceplate and key-layout inspector.
 * @param {{
 *   tn: string,
 *   term: import('../store/schema.js').TerminalEntry,
 * }} props
 */
export function PhoneKeymap({ tn, term }) {
  if (term.type === '500') {
    return (
      <div className="keymap-box">
        <div className="keymap-lcd">
          <span>{term.des || 'ANALOG'}</span>
          <span>DN {term.dn || '-'}</span>
        </div>
        <div className="keymap-analog">
          <span className="code-inline">TYPE 500</span>
          {(term.ftr || []).map((f, i) => (
            <span key={i} className="code-inline">
              FTR {f.feat} {f.arg}
            </span>
          ))}
        </div>
      </div>
    );
  }

  const range = getKeyRange(term.type);
  const primaryApp = Object.values(term.keys || {}).find((k) => k?.dn);
  const slots = [];
  for (let k = range.min; k <= range.max; k += 1) {
    const isInvalid = Boolean(range.invalidRange && k >= range.invalidRange[0] && k <= range.invalidRange[1]);
    slots.push({ k, isInvalid, keyDef: term.keys?.[k] || null });
  }

  return (
    <div className="keymap-box">
      <div className="keymap-lcd">
        <span>{term.des || tn} · M{term.type}</span>
        <span>{primaryApp ? `DN ${primaryApp.dn}` : 'No DN'}</span>
      </div>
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

          return (
            <div key={k} className={`keymap-btn ${clsName}`}>
              <div className="keymap-top">
                <span className="keymap-num">{String(k).padStart(2, '0')}</span>
                {keyDef?.marp && <span className="keymap-marp">MARP</span>}
                {!keyDef && softHint && <span className="keymap-soft">{softHint}</span>}
              </div>
              <div className="keymap-lbl">
                {keyDef
                  ? `${keyDef.feat}${keyDef.dn ? ` ${keyDef.dn}` : keyDef.target ? ` ${keyDef.target}` : keyDef.arg ? ` ${keyDef.arg}` : ''}`
                  : '—'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
