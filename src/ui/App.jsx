// @ts-check
import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { createTerminalView } from './terminal.js';
import { Toolbar } from './Toolbar.jsx';
import { Panel } from './Panel.jsx';
import { getDnIndex } from '../store/rules.js';
import { importTnbPrintouts } from '../store/import-tnb.js';
import { formatDateDMY, formatTimeHHMM } from '../engine/format/header.js';

/**
 * Root workbench UI component.
 * @param {{
 *   store: any,
 *   persistence: any,
 *   session: any,
 *   initialRecovered: boolean,
 * }} props
 */
export function App({ store, persistence, session, initialRecovered }) {
  const termHostRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const termViewRef = useRef(/** @type {ReturnType<typeof createTerminalView> | null} */ (null));

  const sessionStateSig = useRef(signal(session.getState())).current;
  const pbxStateSig = useRef(signal(store.getState())).current;
  const unsavedSig = useRef(signal(persistence.hasUnsavedChanges(store.getState()))).current;
  const pacingSig = useRef(signal(/** @type {'instant' | '9600'} */ ('instant'))).current;
  const examModeSig = useRef(signal(false)).current;
  const noticeSig = useRef(
    signal(initialRecovered ? 'Saved browser state was unreadable and has been reset to the default lab.' : ''),
  ).current;

  useEffect(() => {
    const unsubSession = session.onState((next) => {
      sessionStateSig.value = next;
    });
    const unsubStore = store.subscribe((nextState) => {
      pbxStateSig.value = nextState;
      persistence.saveWork(nextState);
      unsavedSig.value = persistence.hasUnsavedChanges(nextState);
    });
    return () => {
      unsubSession();
      unsubStore();
    };
  }, [session, store, persistence]);

  useEffect(() => {
    if (!termHostRef.current) return undefined;
    const view = createTerminalView({
      container: termHostRef.current,
      onInput: (chars) => session.input(chars),
    });
    termViewRef.current = view;
    session.attachWriter((text) => view.write(text));
    view.setPacing(pacingSig.value);
    view.focus();

    return () => {
      termViewRef.current = null;
      view.dispose();
    };
  }, [session]);

  function handlePacingChange(mode) {
    pacingSig.value = mode;
    termViewRef.current?.setPacing(mode);
  }

  function handleReloadSystem() {
    if (!window.confirm('Reload system from the last LD 43 EDD backup? Unsaved working-memory changes will be lost.')) {
      return;
    }
    const reloaded = persistence.reloadFromSaved();
    store.replaceState(reloaded);
    session.dropToIdle();
    termViewRef.current?.clear();
    termViewRef.current?.focus();
    noticeSig.value = 'System reloaded from saved EDD backup.';
  }

  function handleResetLab() {
    if (!window.confirm('Reset both working memory and saved EDD backup to the default Acme lab?')) {
      return;
    }
    const { work } = persistence.resetToSeed();
    store.replaceState(work);
    session.dropToIdle();
    termViewRef.current?.clear();
    termViewRef.current?.focus();
    noticeSig.value = 'Lab database reset to default seed.';
  }

  function handleExport() {
    const json = persistence.exportJson(store.getState());
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cs1000-lab-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportFile(file) {
    const text = await file.text();
    const imported = persistence.importJson(text);
    if (!imported) {
      noticeSig.value = 'Import failed: file is not a valid CS 1000 lab backup.';
      return;
    }
    store.replaceState(imported.work);
    session.dropToIdle();
    termViewRef.current?.clear();
    termViewRef.current?.focus();
    noticeSig.value = 'Imported backup into working and saved storage.';
  }

  async function handleImportTnbFile(file) {
    const text = await file.text();
    const res = importTnbPrintouts(text, store.getState());
    if (res.importedCount === 0) {
      noticeSig.value = 'No valid TNB blocks found in file.';
      return;
    }
    store.replaceState(res.nextState);
    noticeSig.value = `Imported ${res.importedCount} station(s) from TNB printout into working memory (run LD 43 EDD to save).`;
  }

  function handleClearLock() {
    session.clearLock();
    termViewRef.current?.focus();
  }

  function handleTriggerFault(faultId) {
    const now = new Date(Date.now() + (store.getState().meta.clockOffsetMs || 0));
    const tStr = `${formatTimeHHMM(now)}:${String(now.getSeconds()).padStart(2, '0')}`;
    const dStr = formatDateDMY(now);

    if (faultId === 'XMI001') {
      store.transact((draft) => {
        const card = draft.hardware.superloops[4]?.shelves?.[0]?.cards?.[2];
        if (card) card.enabled = false;
      });
      session.emitUnsolicited(['XMI001 4 0 2 XUT']);
      return;
    }

    if (faultId === 'DTA021') {
      store.transact((draft) => {
        const dloop = draft.hardware.dloops[12];
        if (dloop) dloop.enabled = false;
        const dch = draft.hardware.dchannels[5];
        if (dch) dch.link = 'RLS';
      });
      session.emitUnsolicited([
        'DTA021 12',
        `DCH: 5 RLS RED ALRM TIME: ${tStr} ${dStr}`,
      ]);
      return;
    }

    if (faultId === 'DTA023') {
      store.transact((draft) => {
        const dloop = draft.hardware.dloops[12];
        if (dloop) dloop.enabled = true;
        const dch = draft.hardware.dchannels[5];
        if (dch) {
          dch.app = 'OPER';
          dch.link = 'EST ACTV';
        }
      });
      session.emitUnsolicited([
        'DTA023 12',
        `DCH: 5 EST CONFIRM TIME: ${tStr} ${dStr}`,
      ]);
      return;
    }

    if (faultId === 'TIM001') {
      session.emitUnsolicited([`TIM001 ${formatTimeHHMM(now)} ${dStr} CPU 0`]);
      return;
    }

    if (faultId === 'AUD000') {
      session.emitUnsolicited(['DROL000 DAILY ROUTINE BEGIN', 'AUD000']);
    }
  }

  function handlePlaceCall(origTn, termTn) {
    store.transact((draft) => {
      const orig = draft.terminals[origTn];
      const term = draft.terminals[termTn];
      if (!orig || !term) return false;
      if (orig.status === 'DSBL' || term.status === 'DSBL') {
        noticeSig.value = 'Cannot place call: one of the selected terminals is DSBL.';
        return false;
      }
      const dnIndex = getDnIndex(draft);
      let dialDn = term.dn || '';
      if (!dialDn) {
        for (const [dn, apps] of Object.entries(dnIndex)) {
          if (apps.some((a) => a.tn === termTn)) {
            dialDn = dn;
            break;
          }
        }
      }
      if (!dialDn) dialDn = '0000';
      orig.status = 'BUSY';
      term.status = 'BUSY';
      if (!draft.activeCalls) draft.activeCalls = [];
      draft.activeCalls.push({
        id: `${origTn}->${termTn}@${Date.now()}`,
        origTn,
        termTn,
        dialDn,
        talkslot: 22 + draft.activeCalls.length,
      });
      return true;
    });
  }

  function handleHangupCall(callId) {
    store.transact((draft) => {
      const calls = draft.activeCalls || [];
      const idx = calls.findIndex((c) => c.id === callId);
      if (idx === -1) return false;
      const [removed] = calls.splice(idx, 1);
      const stillBusyOrig = calls.some((c) => c.origTn === removed.origTn || c.termTn === removed.origTn);
      const stillBusyTerm = calls.some((c) => c.origTn === removed.termTn || c.termTn === removed.termTn);
      if (!stillBusyOrig && draft.terminals[removed.origTn]?.status === 'BUSY') {
        draft.terminals[removed.origTn].status = 'IDLE';
      }
      if (!stillBusyTerm && draft.terminals[removed.termTn]?.status === 'BUSY') {
        draft.terminals[removed.termTn].status = 'IDLE';
      }
      return true;
    });
  }

  function handleToggleIpReg(tn) {
    store.transact((draft) => {
      const term = draft.terminals[tn];
      if (!term || term.registered === undefined) return false;
      term.registered = !term.registered;
      if (term.registered && (!term.ip || term.ip === '0.0.0.0')) {
        term.ip = '10.10.20.99';
      }
      return true;
    });
  }

  function handleClearEvents() {
    store.transact((draft) => {
      draft.events = [];
    });
  }

  const sess = sessionStateSig.value || session.getState();

  return (
    <div className="workbench">
      <Toolbar
        unsavedChanges={unsavedSig.value}
        pacing={pacingSig.value}
        examMode={examModeSig.value}
        isLocked={sess.phase === 'LOCKED'}
        onPacingChange={handlePacingChange}
        onToggleExam={() => {
          examModeSig.value = !examModeSig.value;
          termViewRef.current?.focus();
        }}
        onReloadSystem={handleReloadSystem}
        onResetLab={handleResetLab}
        onExport={handleExport}
        onImportFile={handleImportFile}
        onImportTnbFile={handleImportTnbFile}
        onClearLock={handleClearLock}
      />

      {noticeSig.value && (
        <div className="notice-bar">
          {noticeSig.value}{' '}
          <button
            type="button"
            className="btn"
            style={{ marginLeft: 8, padding: '2px 6px' }}
            onClick={() => {
              noticeSig.value = '';
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="workspace">
        <section className="terminal-pane" onClick={() => termViewRef.current?.focus()}>
          <div ref={termHostRef} className="terminal-host" />
        </section>

        {!examModeSig.value && (
          <Panel
            sessionState={sess}
            pbxState={pbxStateSig.value}
            unsavedChanges={unsavedSig.value}
            onTriggerFault={handleTriggerFault}
            onPlaceCall={handlePlaceCall}
            onHangupCall={handleHangupCall}
            onToggleIpReg={handleToggleIpReg}
            onClearEvents={handleClearEvents}
          />
        )}
      </main>
    </div>
  );
}
