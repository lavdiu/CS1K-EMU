// @ts-check
import { useEffect, useRef, useState } from 'preact/hooks';
import { APP_VERSION } from '../version.js';

/**
 * Top workbench toolbar with system status, profile/pacing selectors,
 * segmented Reload/Reset actions, Backup & Import dropdown menu, and Exam Mode toggle.
 *
 * @param {{
 *   profile: 'CS1000E' | 'OPT11C',
 *   unsavedChanges: boolean,
 *   pacing: 'instant' | '9600',
 *   tabComplete: boolean,
 *   examMode: boolean,
 *   isLocked: boolean,
 *   exerciseRunning: boolean,
 *   onProfileChange: (profile: 'CS1000E' | 'OPT11C') => void,
 *   onPacingChange: (mode: 'instant' | '9600') => void,
 *   onToggleTabComplete: () => void,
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
  const [dataMenuOpen, setDataMenuOpen] = useState(false);
  const menuRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const triggerRef = useRef(/** @type {HTMLButtonElement | null} */ (null));
  const fileInputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const tnbInputRef = useRef(/** @type {HTMLInputElement | null} */ (null));

  useEffect(() => {
    if (!dataMenuOpen) return undefined;

    /** @param {PointerEvent} e */
    function handleOutsidePointerDown(e) {
      if (menuRef.current && !menuRef.current.contains(/** @type {Node} */ (e.target))) {
        setDataMenuOpen(false);
      }
    }

    /** @param {KeyboardEvent} e */
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setDataMenuOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handleOutsidePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dataMenuOpen]);
  // These replace the whole database, which would break a running lab, ticket or exam.
  const dbLock = props.exerciseRunning
    ? { disabled: true, title: 'Finish the running lab, ticket or exam first' }
    : {};

  return (
    <header className="toolbar">
      <div className="toolbar-group toolbar-brand-group">
        <span className="brand">
          <svg className="brand-icon" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
            <path d="M4.5 6.5l2.5 2-2.5 2M8.5 10.5h3" />
          </svg>
          PBX Practice Lab
        </span>
        <span className="pill pill-mono" title={`Practice Lab v${APP_VERSION}`}>
          v{APP_VERSION}
        </span>
        <span className="pill pill-mono" title="Active serial maintenance terminal port">
          TTY 00
        </span>
        <span
          className={`pill status-badge ${props.unsavedChanges ? 'warn' : 'ok'}`}
          title={
            props.unsavedChanges
              ? 'Working RAM has edits not yet saved to disk — load LD 43 and run EDD to save permanently.'
              : 'Working RAM matches the last LD 43 EDD backup.'
          }
        >
          <span className="status-dot" aria-hidden="true" />
          {props.unsavedChanges ? 'Unsaved RAM (run LD 43 EDD)' : 'DB in sync'}
        </span>
        {props.isLocked && (
          <button type="button" className="btn warn" onClick={props.onClearLock}>
            Clear Lock (OVL400)
          </button>
        )}
      </div>

      <div className="toolbar-group toolbar-actions-group">
        <select
          aria-label="System profile"
          title="Switch between CS 1000E (4-part l s c u) and Option 11C (2-part c u)"
          className="select"
          value={props.profile}
          {...dbLock}
          onChange={(e) => props.onProfileChange(/** @type {'CS1000E' | 'OPT11C'} */ (e.currentTarget.value))}
        >
          <option value="CS1000E">CS 1000E (l s c u)</option>
          <option value="OPT11C">Option 11C (c u)</option>
        </select>

        <select
          aria-label="Output pacing"
          title="Terminal output speed"
          className="select"
          value={props.pacing}
          onChange={(e) => props.onPacingChange(/** @type {'instant' | '9600'} */ (e.currentTarget.value))}
        >
          <option value="instant">Instant</option>
          <option value="9600">9600 baud</option>
        </select>

        <span className="toolbar-sep" aria-hidden="true" />

        <div className="btn-segmented" role="group" aria-label="Lab recovery actions">
          <button
            type="button"
            className="btn btn-icon-label"
            title="Discard unsaved RAM edits and reload from the last LD 43 EDD backup"
            onClick={props.onReloadSystem}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M13 8a5 5 0 1 1-1.4-3.5L13 6" />
              <path d="M13 2.5V6H9.5" />
            </svg>
            Reload
          </button>
          <button
            type="button"
            className="btn btn-icon-label btn-danger-hover"
            disabled={props.exerciseRunning}
            title="Reset both working memory and saved EDD backup to the default Acme lab"
            onClick={props.onResetLab}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 8a5 5 0 0 1 8.6-3.5M13 8a5 5 0 0 1-8.6 3.5" />
              <path d="M11.6 2v2.6H9M4.4 14v-2.6H7" />
            </svg>
            Reset
          </button>
        </div>

        <div ref={menuRef} className="toolbar-dropdown">
          <button
            ref={triggerRef}
            type="button"
            className={`btn btn-icon-label ${dataMenuOpen ? 'active' : ''}`}
            aria-haspopup="menu"
            aria-expanded={dataMenuOpen}
            title="Export JSON backup, import JSON backup, or import a real LD 20 PRT TNB printout"
            onClick={() => setDataMenuOpen((open) => !open)}
          >
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" />
              <path d="M8 2.5v7.5M5.5 7.5L8 10l2.5-2.5" />
            </svg>
            Data
            <svg className={`dropdown-caret ${dataMenuOpen ? 'open' : ''}`} viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4.5L6 7.5L9 4.5" />
            </svg>
          </button>

          {dataMenuOpen && (
            <div className="dropdown-menu" role="menu" aria-label="Backup and import actions">
              <div className="dropdown-section-label">Lab Snapshots (.json)</div>
              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                onClick={() => {
                  setDataMenuOpen(false);
                  props.onExport();
                }}
              >
                <span className="dropdown-item-icon" aria-hidden="true">
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" />
                    <path d="M8 2.5v7.5M5.5 7.5L8 10l2.5-2.5" />
                  </svg>
                </span>
                <span className="dropdown-item-text">
                  <span className="dropdown-item-title">Export JSON Backup</span>
                  <span className="dropdown-item-desc">Download working RAM &amp; saved EDD state</span>
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                {...dbLock}
                onClick={() => {
                  setDataMenuOpen(false);
                  fileInputRef.current?.click();
                }}
              >
                <span className="dropdown-item-icon" aria-hidden="true">
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" />
                    <path d="M8 10V2.5M5.5 5L8 2.5 10.5 5" />
                  </svg>
                </span>
                <span className="dropdown-item-text">
                  <span className="dropdown-item-title">Import JSON Backup</span>
                  <span className="dropdown-item-desc">Restore a previously exported lab file</span>
                </span>
              </button>

              <div className="dropdown-divider" role="separator" />
              <div className="dropdown-section-label">Switch Printout Import</div>

              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                {...dbLock}
                onClick={() => {
                  setDataMenuOpen(false);
                  tnbInputRef.current?.click();
                }}
              >
                <span className="dropdown-item-icon" aria-hidden="true">
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 2.5h5.5L13 6v7.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z" />
                    <path d="M9.5 2.5V6H13M5.5 9h5M5.5 11.5h3.5" />
                  </svg>
                </span>
                <span className="dropdown-item-text">
                  <span className="dropdown-item-title">Import TNB Printout (.txt)</span>
                  <span className="dropdown-item-desc">Load phones from LD 20 PRT TNB text</span>
                </span>
              </button>
            </div>
          )}
        </div>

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

        <span className="toolbar-sep" aria-hidden="true" />

        <button
          type="button"
          className={`btn btn-icon-label ${props.tabComplete ? 'active' : ''}`}
          aria-pressed={props.tabComplete}
          title={
            props.tabComplete
              ? 'Tab-to-complete commands and prompt choices is ON (click to disable)'
              : 'Tab-to-complete commands is OFF (click to enable)'
          }
          onClick={props.onToggleTabComplete}
        >
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 8h9M8 4.5L11.5 8 8 11.5M13.5 4v8" />
          </svg>
          {props.tabComplete ? 'Tab: ON' : 'Tab: OFF'}
        </button>

        <button
          type="button"
          className={`btn btn-icon-label ${props.examMode ? 'active' : ''}`}
          aria-pressed={props.examMode}
          title={props.examMode ? 'Exit Exam Mode and show the helper side panel' : 'Hide the side panel to practice without hints'}
          onClick={props.onToggleExam}
        >
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 2.5L1.5 6 8 9.5 14.5 6 8 2.5z" />
            <path d="M4 7.5v3.5c0 1 1.8 2 4 2s4-1 4-2V7.5" />
          </svg>
          {props.examMode ? 'Exam: ON' : 'Exam Mode'}
        </button>
      </div>
    </header>
  );
}
