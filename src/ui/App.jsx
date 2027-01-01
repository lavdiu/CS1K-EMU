// @ts-check
import { signal } from '@preact/signals';
import { useCallback, useEffect, useRef } from 'preact/hooks';
import { createTerminalView } from './terminal.js';
import { Toolbar } from './Toolbar.jsx';
import { ExamPanel } from './ExamPanel.jsx';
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
import { createExam, currentExamTask, endExam, submitExamTask } from '../teach/exam.js';
import { findTask, finishExercise, gradeTask, startExercise } from '../teach/exercise.js';
import { runDeskAction } from '../teach/desk.js';
import { beginAttempt, canImprove, hintLabel, loadProgress, openHints, recordPass, saveProgress } from '../teach/progress.js';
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
  const progressSig = useRef(signal(loadProgress())).current;
  /** 'off' | 'panel' (exam panel shown) | 'hidden' (no side panel at all) */
  const examModeSig = useRef(
    signal(/** @type {'off' | 'panel' | 'hidden'} */ (progressSig.value.exam ? 'panel' : 'off')),
  ).current;
  const lessonRequestSig = useRef(signal(/** @type {string | null} */ (null))).current;
  const noticeSig = useRef(
    signal(initialRecovered ? 'Saved browser state was unreadable and has been reset to the default lab.' : ''),
  ).current;

  const exerciseEnv = { store, persistence, session };

  /** @param {Partial<import('../teach/progress.js').Progress>} patch */
  function updateProgress(patch) {
    progressSig.value = { ...progressSig.value, ...patch };
    saveProgress(progressSig.value);
  }

  /**
   * Remember a pass, or a better hint score, as soon as the running lab or ticket is solved.
   * Exams are graded on submit.
   */
  function checkActiveTask() {
    const { active, exam } = progressSig.value;
    if (!active || exam || !canImprove(progressSig.value, active.id)) return;
    if (!gradeTask(active, store.getState(), persistence, active.study).ok) return;
    const again = Boolean(progressSig.value.passed[active.id]);
    updateProgress(recordPass(progressSig.value, active.id));
    const used = progressSig.value.bestHints[active.id];
    noticeSig.value = `${again ? 'New best' : 'Passed'}${used === undefined ? '' : ` with ${hintLabel(used)}`}: ${findTask(active)?.title}`;
  }

  useEffect(() => {
    const unsubSession = session.onState((next) => {
      sessionStateSig.value = next;
    });
    const unsubCommand = session.onCommand
      ? session.onCommand((ev) => {
        const now = new Date(Date.now() + (store.getState().meta.clockOffsetMs || 0));
        const entry = { ...ev, timeStr: formatTimeHHMM(now) };
        const { study, active } = progressSig.value;
        updateProgress({
          study: recordStudyCommand(study, entry),
          active: active && { ...active, study: recordStudyCommand(active.study, entry) },
        });
        checkActiveTask();
      })
      : () => {};
    const unsubStore = store.subscribe((nextState) => {
      pbxStateSig.value = nextState;
      persistence.saveWork(nextState);
      unsavedSig.value = persistence.hasUnsavedChanges(nextState);
      checkActiveTask();
    });
    const unsubPersist = persistence.onChange
      ? persistence.onChange(() => {
        unsavedSig.value = persistence.hasUnsavedChanges(store.getState());
      })
      : () => {};
    const timer = window.setInterval(() => {
      session.checkIdle();
      const { exam } = progressSig.value;
      if (exam && exam.finishedAt === null && Date.now() >= exam.endsAt) handleExamTimeout();
    }, 1000);
    return () => {
      window.clearInterval(timer);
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

  function handleSetRemoteUser(overlay) {
    session.setRemoteUser(overlay === null ? null : { port: 1, name: 'USER5', overlay });
  }

  /** @param {import('../teach/exercise.js').TaskRef} ref */
  function startTask(ref) {
    // Set first: loading the database already notifies the pass check, which must see the new task.
    updateProgress({ ...beginAttempt(progressSig.value, ref.id), active: { ...ref, study: createStudyState() } });
    termViewRef.current?.clear();
    startExercise(exerciseEnv, ref);
    termViewRef.current?.focus();
  }

  function leaveTask() {
    updateProgress({ active: null });
    finishExercise(exerciseEnv);
    termViewRef.current?.clear();
    termViewRef.current?.focus();
  }

  function handleStartTask(ref) {
    startTask(ref);
    noticeSig.value = `Started: ${findTask(ref)?.title}. Log in to begin.`;
  }

  /** @param {import('../teach/desk.js').DeskActionId} action */
  function handleDeskAction(action) {
    const { active } = progressSig.value;
    const task = active && findTask(active);
    if (!active || !task?.deskDn) return;
    const note = runDeskAction(exerciseEnv, action, task.deskDn);
    const now = new Date(Date.now() + (store.getState().meta.clockOffsetMs || 0));
    const entry = { phase: 'DESK', overlayId: null, promptName: null, line: action, timeStr: formatTimeHHMM(now), note };
    updateProgress({
      study: recordStudyCommand(progressSig.value.study, entry),
      active: { ...active, study: recordStudyCommand(active.study, entry) },
    });
    checkActiveTask();
  }

  function handleFinishTask() {
    leaveTask();
    noticeSig.value = 'Exercise closed. Your own database is back.';
  }

  function handleToggleExam() {
    const { exam, active } = progressSig.value;
    if (examModeSig.value !== 'off') {
      if (exam && exam.finishedAt === null && !window.confirm('Leave the exam? The result will not be kept.')) return;
      closeExam();
      return;
    }
    if (active) {
      noticeSig.value = 'Finish the running lab or ticket before starting an exam.';
      return;
    }
    examModeSig.value = 'panel';
  }

  function handleExamStart() {
    const exam = createExam({ now: Date.now() });
    updateProgress({ exam });
    noticeSig.value = '';
    startTask(exam.tasks[0]);
  }

  function gradeExamTask() {
    const { exam, active } = progressSig.value;
    if (!exam || !active) return null;
    const grade = gradeTask(active, store.getState(), persistence, active.study);
    return submitExamTask(exam, grade, active.study, Date.now());
  }

  function handleExamSubmit() {
    const exam = gradeExamTask();
    if (!exam) return;
    updateProgress({ exam });
    const next = currentExamTask(exam);
    if (next) startTask(next);
    else leaveTask();
  }

  function handleExamTimeout() {
    const exam = gradeExamTask();
    if (!exam) return;
    updateProgress({ exam: endExam(exam, Date.now()) });
    leaveTask();
  }

  function handleExamEnd() {
    if (window.confirm('End the exam now? The current task is graded as it is; the rest count as failed.')) {
      handleExamTimeout();
    }
  }

  function closeExam() {
    if (progressSig.value.active) leaveTask();
    updateProgress({ exam: null });
    examModeSig.value = 'off';
    termViewRef.current?.focus();
  }

  const clearLessonRequest = useCallback(() => { lessonRequestSig.value = null; }, []);

  function handleClearStudyLog() {
    updateProgress({ study: createStudyState() });
  }

  function handleExportStudyLog() {
    const txt = formatStudyLogText(progressSig.value.study);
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
        examMode={examModeSig.value !== 'off'}
        exerciseRunning={Boolean(progressSig.value.active)}
        tabComplete={tabCompleteSig.value}
        onToggleTabComplete={handleToggleTabComplete}
        isLocked={sess.phase === 'LOCKED'}
        onProfileChange={handleProfileChange}
        onPacingChange={handlePacingChange}
        onToggleExam={handleToggleExam}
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

        <Panel
          hidden={examModeSig.value !== 'off'}
          workspaceRef={workspaceRef}
          sessionState={sess}
          pbxState={pbxStateSig.value}
          unsavedChanges={unsavedSig.value}
          progress={progressSig.value}
          requestedLessonId={lessonRequestSig.value}
          onClearRequestedLesson={clearLessonRequest}
          onProgress={updateProgress}
          onTriggerFault={handleTriggerFault}
          onPlaceCall={handlePlaceCall}
          onHangupCall={handleHangupCall}
          onToggleIpReg={handleToggleIpReg}
          phoneActions={phoneActions}
          onSetRemoteUser={handleSetRemoteUser}
          onClearEvents={handleClearEvents}
          onSendToTerminal={handleSendToTerminal}
          onStartTask={handleStartTask}
          onOpenHints={(id, count) => updateProgress(openHints(progressSig.value, id, count))}
          onFinishTask={handleFinishTask}
          onDeskAction={handleDeskAction}
          onClearStudyLog={handleClearStudyLog}
          onExportStudyLog={handleExportStudyLog}
        />

        {examModeSig.value === 'panel' && (
          <ExamPanel
            exam={progressSig.value.exam}
            onStart={handleExamStart}
            onHidePanel={() => {
              examModeSig.value = 'hidden';
              termViewRef.current?.focus();
            }}
            onSubmit={handleExamSubmit}
            onEnd={handleExamEnd}
            onClose={closeExam}
            onOpenLesson={(id) => {
              closeExam();
              lessonRequestSig.value = id;
            }}
          />
        )}
      </main>
    </div>
  );
}
