// @ts-check
import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { createTerminalView } from './terminal.js';
import { Toolbar } from './Toolbar.jsx';
import { Panel } from './Panel.jsx';
import { importTnbPrintouts } from '../store/import-tnb.js';
import { formatTimeHHMM } from '../engine/format/header.js';
import { hangupCall, placeCall, toggleIpRegistration, triggerFault } from '../teach/simulate.js';
import {
  acdAgentLogin,
  acdAgentLogout,
  acdAgentSetStatus,
  acdOverflowQueuedCall,
  answerSimCall,
  checkVoicemail,
  createCustomer1,
  dialFromPhone,
  hangupSimCall,
  leaveVoicemail,
  noAnswerToVoicemail,
  parkSimCall,
  pickupRingingCall,
  placeSipCall,
  provisionE1Pri2Loop,
  retrieveParkedCall,
  toggleCallForward,
  toggleHoldCall,
  transferSimCall,
} from '../engine/call-sim.js';
import { createStudyState, formatStudyLogText, recordStudyCommand } from '../teach/study-log.js';

const TAB_COMPLETE_KEY = 'cs1000.tabComplete.v1';

/** @returns {boolean} */
function loadTabCompletePref() {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage?.getItem(TAB_COMPLETE_KEY) : null;
    if (raw === 'false') return false;
    if (raw === 'true') return true;
    return true;
  } catch {
    return true;
  }
}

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
  const workspaceRef = useRef(/** @type {HTMLElement | null} */ (null));
  const termHostRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const termViewRef = useRef(/** @type {ReturnType<typeof createTerminalView> | null} */ (null));

  const sessionStateSig = useRef(signal(session.getState())).current;
  const pbxStateSig = useRef(signal(store.getState())).current;
  const unsavedSig = useRef(signal(persistence.hasUnsavedChanges(store.getState()))).current;
  const pacingSig = useRef(signal(/** @type {'instant' | '9600'} */ ('instant'))).current;
  const tabCompleteSig = useRef(signal(loadTabCompletePref())).current;
  const examModeSig = useRef(signal(false)).current;
  const studySig = useRef(signal(createStudyState())).current;
  const noticeSig = useRef(
    signal(initialRecovered ? 'Saved browser state was unreadable and has been reset to the default lab.' : ''),
  ).current;

  useEffect(() => {
    const unsubSession = session.onState((next) => {
      sessionStateSig.value = next;
    });
    const unsubCommand = session.onCommand
      ? session.onCommand((ev) => {
        const prevSeq = store.getState().meta.dbSeq;
        const prevTermCount = Object.keys(store.getState().terminals || {}).length;
        const now = new Date(Date.now() + (store.getState().meta.clockOffsetMs || 0));
        studySig.value = recordStudyCommand(studySig.value, {
          ...ev,
          timeStr: formatTimeHHMM(now),
          note: prevSeq !== store.getState().meta.dbSeq || prevTermCount !== Object.keys(store.getState().terminals || {}).length
            ? 'DB updated'
            : undefined,
        });
      })
      : () => {};
    const unsubStore = store.subscribe((nextState) => {
      pbxStateSig.value = nextState;
      persistence.saveWork(nextState);
      unsavedSig.value = persistence.hasUnsavedChanges(nextState);
    });
    const unsubPersist = persistence.onChange
      ? persistence.onChange(() => {
        unsavedSig.value = persistence.hasUnsavedChanges(store.getState());
      })
      : () => {};
    return () => {
      unsubSession();
      unsubCommand();
      unsubStore();
      unsubPersist();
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
    session.setTabComplete?.(tabCompleteSig.value);
    view.setPacing(pacingSig.value);
    view.setTabComplete(tabCompleteSig.value);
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

  function handleToggleTabComplete() {
    const next = !tabCompleteSig.value;
    tabCompleteSig.value = next;
    session.setTabComplete?.(next);
    termViewRef.current?.setTabComplete(next);
    try {
      window.localStorage?.setItem(TAB_COMPLETE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
    termViewRef.current?.focus();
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
    const currentProfile = store.getState().meta.profile || 'CS1000E';
    const { work } = persistence.resetToSeed(currentProfile);
    store.replaceState(work);
    session.dropToIdle();
    termViewRef.current?.clear();
    termViewRef.current?.focus();
    noticeSig.value = 'Lab database reset to default seed.';
  }

  function handleProfileChange(nextProfile) {
    const currentProfile = store.getState().meta.profile || 'CS1000E';
    if (nextProfile === currentProfile) return;
    if (!window.confirm(`Switch lab database to ${nextProfile === 'OPT11C' ? 'Option 11C (c u)' : 'CS 1000E (l s c u)'}? This resets working and saved lab copies to that profile's seed.`)) {
      return;
    }
    const { work } = persistence.resetToSeed(nextProfile);
    store.replaceState(work);
    session.dropToIdle();
    termViewRef.current?.clear();
    termViewRef.current?.focus();
    noticeSig.value = `Switched profile to ${nextProfile === 'OPT11C' ? 'Option 11C (c u)' : 'CS 1000E (l s c u)'}.`;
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
    triggerFault({ store, session }, faultId);
  }

  function handlePlaceCall(origTn, termTn) {
    const res = placeCall(store, origTn, termTn);
    if (!res.ok && res.reason) noticeSig.value = res.reason;
  }

  function handleHangupCall(callId) {
    const call = (store.getState().activeCalls || []).find((c) => c.id === callId);
    if (call?.dchId !== undefined) {
      hangupSimCall({ store, session, callId, causeCode: 16 });
    } else {
      hangupCall(store, callId);
    }
  }

  function handleToggleIpReg(tn) {
    toggleIpRegistration(store, tn);
  }

  const phoneActions = {
    dial: (fromTn, dialed, carrierCause = 0) => dialFromPhone({ store, session, fromTn, dialed, carrierCause }),
    answer: (tn, callId) => answerSimCall({ store, tn, callId }),
    noAnswer: (callId) => noAnswerToVoicemail({ store, callId }),
    hold: (tn, callId) => toggleHoldCall({ store, tn, callId }),
    transfer: (fromTn, callId, targetDn) => transferSimCall({ store, fromTn, callId, targetDn }),
    park: (byTn, callId) => parkSimCall({ store, byTn, callId }),
    retrievePark: (byTn, orbit) => retrieveParkedCall({ store, byTn, orbit }),
    pickup: (byTn, targetDn) => pickupRingingCall({ store, byTn, targetDn }),
    toggleCfw: (tn, targetDn) => toggleCallForward({ store, tn, targetDn }),
    leaveVm: (tn) => leaveVoicemail({ store, tn }),
    checkVm: (tn) => checkVoicemail({ store, session, tn }),
    hangup: (callId, causeCode = 16) => hangupSimCall({ store, session, callId, causeCode }),
    toggleMsgi: (dchId) => {
      store.transact((draft) => {
        const dch = draft.hardware.dchannels[dchId];
        if (!dch) return;
        const next = !(dch.msgi || dch.msgo);
        dch.msgi = next;
        dch.msgo = next;
      });
    },
    clearDchLog: () => {
      store.transact((draft) => {
        if (draft.dchMonitor) draft.dchMonitor.log = [];
      });
    },
    clearCdr: () => {
      store.transact((draft) => {
        if (draft.cdr) draft.cdr.records = [];
      });
    },
    exportCdr: () => {
      const recs = store.getState().cdr?.records || [];
      const txt = recs.map((r) => r.raw).join('\n') + (recs.length ? '\n' : '');
      const blob = new Blob([txt], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cs1000-cdr.txt';
      a.click();
      URL.revokeObjectURL(url);
    },
    provisionE1: () => {
      const res = provisionE1Pri2Loop({ store });
      noticeSig.value = res.message;
      return res;
    },
    addCustomer1: () => {
      const res = createCustomer1({ store });
      noticeSig.value = res.message;
      return res;
    },
    acdLogin: (tn, acdn, agentId) => {
      const res = acdAgentLogin({ store, tn, acdn, agentId });
      noticeSig.value = res.message;
      return res;
    },
    acdSetStatus: (tn, status) => {
      const res = acdAgentSetStatus({ store, tn, status });
      noticeSig.value = res.message;
      return res;
    },
    acdLogout: (tn) => {
      const res = acdAgentLogout({ store, tn });
      noticeSig.value = res.message;
      return res;
    },
    acdOverflow: (queuedId) => {
      const res = acdOverflowQueuedCall({ store, session, queuedId });
      noticeSig.value = res.message;
      return res;
    },
    placeSipCall: (fromTn, dialed, trunkId, failCode = 0) => {
      const res = placeSipCall({ store, session, fromTn, dialed, trunkId, failCode });
      noticeSig.value = res.message;
      return res;
    },
    toggleSipTrace: () => {
      store.transact((draft) => {
        if (!draft.sipTrace) draft.sipTrace = { enabled: false, seq: 0, log: [] };
        draft.sipTrace.enabled = !draft.sipTrace.enabled;
      });
    },
    clearSipLog: () => {
      store.transact((draft) => {
        if (draft.sipTrace) draft.sipTrace.log = [];
      });
    },
  };

  function handleClearEvents() {
    store.transact((draft) => {
      draft.events = [];
    });
  }

  function handleSendToTerminal(text) {
    session.input(text.replace(/\n/g, '\r'));
    termViewRef.current?.focus();
  }

  function handleStartTicket(ticket) {
    store.transact((draft) => {
      ticket.setup(draft);
    });
    noticeSig.value = `${ticket.ticketNumber} injected into working memory. Diagnose and repair it via the terminal.`;
    termViewRef.current?.focus();
  }

  function handleClearStudyLog() {
    studySig.value = createStudyState();
  }

  function handleExportStudyLog() {
    const txt = formatStudyLogText(studySig.value);
    const blob = new Blob([txt], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cs1000-study-log.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  const sess = sessionStateSig.value || session.getState();

  return (
    <div className="workbench">
      <Toolbar
        profile={pbxStateSig.value.meta.profile || 'CS1000E'}
        unsavedChanges={unsavedSig.value}
        pacing={pacingSig.value}
        tabComplete={tabCompleteSig.value}
        examMode={examModeSig.value}
        isLocked={sess.phase === 'LOCKED'}
        onProfileChange={handleProfileChange}
        onPacingChange={handlePacingChange}
        onToggleTabComplete={handleToggleTabComplete}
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

      <main ref={workspaceRef} className="workspace">
        <section className="terminal-pane" onClick={() => termViewRef.current?.focus()}>
          <div ref={termHostRef} className="terminal-host" />
        </section>

        {!examModeSig.value && (
          <Panel
            workspaceRef={workspaceRef}
            sessionState={sess}
            pbxState={pbxStateSig.value}
            unsavedChanges={unsavedSig.value}
            studyState={studySig.value}
            onTriggerFault={handleTriggerFault}
            onPlaceCall={handlePlaceCall}
            onHangupCall={handleHangupCall}
            onToggleIpReg={handleToggleIpReg}
            phoneActions={phoneActions}
            onClearEvents={handleClearEvents}
            onSendToTerminal={handleSendToTerminal}
            onStartTicket={handleStartTicket}
            onClearStudyLog={handleClearStudyLog}
            onExportStudyLog={handleExportStudyLog}
          />
        )}
      </main>
    </div>
  );
}
