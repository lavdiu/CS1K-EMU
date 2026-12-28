// @ts-check
import { useRef } from 'preact/hooks';
import { APP_VERSION } from '../version.js';

/**
 * Top workbench toolbar.
 * @param {{
 *   profile: 'CS1000E' | 'OPT11C',
 *   unsavedChanges: boolean,
 *   pacing: 'instant' | '9600',
 *   examMode: boolean,
 *   isLocked: boolean,
 *   onProfileChange: (profile: 'CS1000E' | 'OPT11C') => void,
 *   onPacingChange: (mode: 'instant' | '9600') => void,
 *   onToggleExam: () => void,
 *   onReloadSystem: () => void,
 *   onResetLab: () => void,
 *   onExport: () => void,
 *   onImportFile: (file: File) => void,
 *   onImportTnbFile: (file: File) => void,
 *   onClearLock: () => void,
 * }} props
 */
export function Toolbar(props) {
  const fileInputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const tnbInputRef = useRef(/** @type {HTMLInputElement | null} */ (null));

  return (
    <header className="toolbar">
      <div className="toolbar-group">
        <span className="brand">
          PBX Practice Lab · {props.profile === 'OPT11C' ? 'Option 11C' : 'CS 1000E'} · TTY 00
        </span>
        <span className="pill" title={`Practice Lab v${APP_VERSION}`}>
          v{APP_VERSION}
        </span>
        <select
          aria-label="System profile"
          className="select"
          value={props.profile}
          onChange={(e) => props.onProfileChange(/** @type {'CS1000E' | 'OPT11C'} */ (e.currentTarget.value))}
        >
          <option value="CS1000E">Profile: CS 1000E (l s c u)</option>
          <option value="OPT11C">Profile: Option 11C (c u)</option>
        </select>
        <span className={`pill ${props.unsavedChanges ? 'warn' : 'ok'}`}>
          {props.unsavedChanges ? 'Working memory dirty (run LD 43 EDD)' : 'Saved DB in sync'}
        </span>
        {props.isLocked && (
          <button type="button" className="btn warn" onClick={props.onClearLock}>
            Clear Lock (OVL400)
          </button>
        )}
      </div>

      <div className="toolbar-group">
        <select
          aria-label="Output pacing"
          className="select"
          value={props.pacing}
          onChange={(e) => props.onPacingChange(/** @type {'instant' | '9600'} */ (e.currentTarget.value))}
        >
          <option value="instant">Pacing: Instant</option>
          <option value="9600">Pacing: 9600 baud</option>
        </select>

        <button type="button" className="btn" onClick={props.onReloadSystem}>
          Reload system
        </button>
        <button type="button" className="btn" onClick={props.onResetLab}>
          Reset lab
        </button>
        <button type="button" className="btn" onClick={props.onExport}>
          Export JSON
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => fileInputRef.current?.click()}
        >
          Import JSON
        </button>
        <button
          type="button"
          className="btn"
          title="Import pasted/saved LD 20 PRT TNB text into working memory"
          onClick={() => tnbInputRef.current?.click()}
        >
          Import TNB
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) props.onImportFile(file);
            e.currentTarget.value = '';
          }}
        />
        <input
          ref={tnbInputRef}
          type="file"
          accept="text/plain,.txt,.log"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) props.onImportTnbFile(file);
            e.currentTarget.value = '';
          }}
        />
        <button
          type="button"
          className={`btn ${props.examMode ? 'active' : ''}`}
          onClick={props.onToggleExam}
        >
          {props.examMode ? 'Exam mode: ON' : 'Exam mode'}
        </button>
      </div>
    </header>
  );
}
