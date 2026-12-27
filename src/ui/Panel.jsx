// @ts-check
import { useState } from 'preact/hooks';

const SESSION_HINTS = {
  IDLE: {
    title: 'Idle TTY Port',
    body: 'Press Enter to view the TTY header and OVL111 status, then type LOGI ADMIN1 (default password 0000).',
  },
  USERID: {
    title: 'User ID Prompt',
    body: 'Enter your login name (ADMIN1 or ADMIN2).',
  },
  PASSWORD: {
    title: 'Password Prompt (PASS?)',
    body: 'Passwords are blind-typed (characters are not echoed). Default password is 0000. Three failures trigger OVL400 lockout.',
  },
  LOCKED: {
    title: 'Port Locked (OVL400)',
    body: 'On a real CS 1000 this locks for 60 minutes (LOCK). This lab locks for 60 seconds or until you click Clear Lock.',
  },
  LOADER: {
    title: 'Loader Prompt (>)',
    body: 'Type LD <num> to load an overlay, WHO to list logged-in ports, ERR <code> to look up a code, or LOGO to log out.',
  },
  OVERLAY: {
    title: 'Inside Overlay',
    body: 'Use **** to abort back to >, ** to restart at REQ, * to re-ask, ? at colon prompts for options, and ! for a one-command shell-out.',
  },
};

/**
 * Side panel shell (Phase 0: Explain, Inspect, Labs tabs).
 * @param {{
 *   sessionState: any,
 *   pbxState: any,
 * }} props
 */
export function Panel({ sessionState, pbxState }) {
  const [tab, setTab] = useState(/** @type {'explain' | 'inspect' | 'labs'} */ ('explain'));
  const hint = SESSION_HINTS[sessionState.phase] || SESSION_HINTS.IDLE;
  const err = sessionState.lastError;
  const isApprox = sessionState.fidelity === 'approx';

  return (
    <aside className="side-panel">
      <div className="panel-tabs">
        <button
          type="button"
          className={`panel-tab ${tab === 'explain' ? 'active' : ''}`}
          onClick={() => setTab('explain')}
        >
          Explain
        </button>
        <button
          type="button"
          className={`panel-tab ${tab === 'inspect' ? 'active' : ''}`}
          onClick={() => setTab('inspect')}
        >
          Inspect
        </button>
        <button
          type="button"
          className={`panel-tab ${tab === 'labs' ? 'active' : ''}`}
          onClick={() => setTab('labs')}
        >
          Labs
        </button>
      </div>

      <div className="panel-body">
        {tab === 'explain' && (
          <>
            <div className="card">
              <div className="card-header">
                <span className="card-title">{hint.title}</span>
                {isApprox && <span className="pill approx">Approximated</span>}
              </div>
              <div>{hint.body}</div>
            </div>

            {err && (
              <div className="card error">
                <div className="card-header">
                  <span className="card-title">Last Message: {err.code}</span>
                  {err.fidelity === 'approx' && <span className="pill approx">Approximated</span>}
                </div>
                <div>{err.shortText}</div>
                {err.explanation && <div style={{ marginTop: 6, color: 'var(--muted)' }}>{err.explanation}</div>}
                {err.tip && <div style={{ marginTop: 6 }}><strong>Tip:</strong> {err.tip}</div>}
              </div>
            )}

            <div className="card">
              <div className="card-header">
                <span className="card-title">Quick Start (Phase 0)</span>
              </div>
              <div>
                Click the terminal, press <span className="code-inline">Enter</span>, then log in with{' '}
                <span className="code-inline">logi admin1</span> and password{' '}
                <span className="code-inline">0000</span>. Try <span className="code-inline">who</span>,{' '}
                <span className="code-inline">err sch0600</span>, or <span className="code-inline">logo</span>.
              </div>
            </div>
          </>
        )}

        {tab === 'inspect' && (
          <div className="card">
            <div className="card-header">
              <span className="card-title">Seed Database Loaded</span>
            </div>
            <div>
              System <span className="code-inline">{pbxState.meta.systemName}</span> ({pbxState.meta.release})
              has {Object.keys(pbxState.terminals).length} seeded sets and {Object.keys(pbxState.trunks).length} trunks.
            </div>
            <div style={{ marginTop: 8, color: 'var(--muted)' }}>
              The interactive hardware tree and DN directory arrive in Phase 1 alongside LD 20, LD 22, LD 32, LD 43, and LD 2.
            </div>
          </div>
        )}

        {tab === 'labs' && (
          <div className="card">
            <div className="card-header">
              <span className="card-title">Guided Labs</span>
            </div>
            <div style={{ color: 'var(--muted)' }}>
              Interactive labs unlock in Phase 2 once station move/add/change overlays (LD 11, LD 10, LD 95) are built.
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
