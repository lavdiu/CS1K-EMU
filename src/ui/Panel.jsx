// @ts-check
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { coachTip } from '../teach/coach.js';
import { Explain } from './Explain.jsx';
import { Guide } from './Guide.jsx';
import { Inspect } from './Inspect.jsx';
import { Labs } from './Labs.jsx';
import {
  DEFAULT_PANEL_WIDTH,
  MIN_FLOAT_HEIGHT,
  MIN_FLOAT_WIDTH,
  MIN_PANEL_WIDTH,
  STACKED_BREAKPOINT,
  clamp,
  clampDockedWidth,
  clampFloatRect,
  clampStackedHeight,
  detectDockSnapZone,
  getEffectiveDockedWidth,
  getEffectiveFloatRect,
  getEffectiveStackedHeight,
  getMaxDockedWidth,
  loadPanelLayout,
  savePanelLayout,
} from './panel-layout.js';

/**
 * Side panel shell hosting Explain, Guide, Inspect, and Labs tabs.
 * Supports docking left/right, free floating drag, edge/corner resizing,
 * expand/restore, collapse, and localStorage persistence of position & width.
 *
 * @param {{
 *   sessionState: any,
 *   pbxState: import('../store/schema.js').PbxState,
 *   workspaceRef?: { current: HTMLElement | null },
 *   unsavedChanges?: boolean,
 *   hasUnsaved?: boolean,
 *   hidden?: boolean,
 *   progress: import('../teach/progress.js').Progress,
 *   requestedLessonId?: string | null,
 *   onClearRequestedLesson?: () => void,
 *   onProgress: (patch: Partial<import('../teach/progress.js').Progress>) => void,
 *   onSetRemoteUser?: (overlay: number | null) => void,
 *   onTriggerFault?: (faultId: string) => void,
 *   onPlaceCall?: (origTn: string, termTn: string) => void,
 *   onHangupCall?: (callId: string) => void,
 *   onToggleIpReg?: (tn: string) => void,
 *   phoneActions?: any,
 *   onClearEvents?: () => void,
 *   onSendToTerminal?: (text: string) => void,
 *   onStartTask: (ref: import('../teach/exercise.js').TaskRef) => void,
 *   onOpenHints: (id: string, count: number) => void,
 *   onFinishTask: () => void,
 *   onDeskAction: (action: import('../teach/desk.js').DeskActionId) => void,
 *   onClearStudyLog?: () => void,
 *   onExportStudyLog?: () => void,
 * }} props
 */
export function Panel({
  sessionState,
  pbxState,
  workspaceRef,
  unsavedChanges,
  hasUnsaved,
  hidden = false,
  progress,
  requestedLessonId = null,
  onClearRequestedLesson,
  onProgress,
  onSetRemoteUser,
  onTriggerFault,
  onPlaceCall,
  onHangupCall,
  onToggleIpReg,
  phoneActions,
  onClearEvents,
  onSendToTerminal,
  onStartTask,
  onOpenHints,
  onFinishTask,
  onDeskAction,
  onClearStudyLog,
  onExportStudyLog,
}) {
  const [tab, setTab] = useState(/** @type {'explain' | 'guide' | 'inspect' | 'labs'} */ (progress.active ? 'labs' : 'explain'));
  const [requestedTask, setRequestedTask] = useState(/** @type {import('../teach/exercise.js').TaskRef | null} */ (null));
  const [requestedLoadId, setRequestedLoadId] = useState(/** @type {number | null} */ (null));
  const clearRequestedLoad = useCallback(() => setRequestedLoadId(null), []);
  const clearRequestedTask = useCallback(() => setRequestedTask(null), []);
  const [layout, setLayout] = useState(() => loadPanelLayout());
  const [workspaceSize, setWorkspaceSize] = useState({ width: 0, height: 0 });
  const [dragPreview, setDragPreview] = useState(
    /** @type {{ x: number, y: number, width: number, height: number, snapZone: 'left' | 'right' | null } | null} */ (null),
  );
  const [isResizing, setIsResizing] = useState(false);

  const panelRef = useRef(/** @type {HTMLElement | null} */ (null));
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const isDirty = Boolean(unsavedChanges ?? hasUnsaved);
  const coach = hidden ? null : coachTip({
    study: progress.active?.study ?? progress.study,
    sessionState,
    unsavedChanges: isDirty,
    compact: pbxState.meta.profile === 'OPT11C',
  });
  const isStacked = workspaceSize.width > 0 && workspaceSize.width <= STACKED_BREAKPOINT;

  useEffect(() => {
    const ws = workspaceRef?.current;
    if (!ws) return undefined;

    function syncSize() {
      if (!ws) return;
      const rect = ws.getBoundingClientRect();
      setWorkspaceSize((prev) => (
        prev.width === Math.round(rect.width) && prev.height === Math.round(rect.height)
          ? prev
          : { width: Math.round(rect.width), height: Math.round(rect.height) }
      ));
    }

    syncSize();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', syncSize);
      return () => window.removeEventListener('resize', syncSize);
    }

    const observer = new ResizeObserver(syncSize);
    observer.observe(ws);
    return () => observer.disconnect();
  }, [workspaceRef]);

  useEffect(() => {
    if (requestedLessonId) setTab('guide');
  }, [requestedLessonId]);

  /**
   * Apply a layout update and optionally persist immediately to localStorage.
   * @param {(prev: import('./panel-layout.js').PanelLayout) => import('./panel-layout.js').PanelLayout} updater
   * @param {boolean} [persist]
   */
  function updateLayout(updater, persist = true) {
    const next = updater(layoutRef.current);
    layoutRef.current = next;
    setLayout(next);
    if (persist) {
      savePanelLayout(next);
    }
    return next;
  }

  /** @returns {{ width: number, height: number, left: number, top: number }} */
  function getWorkspaceRect() {
    const ws = workspaceRef?.current;
    if (ws) {
      const r = ws.getBoundingClientRect();
      return { width: r.width, height: r.height, left: r.left, top: r.top };
    }
    return {
      width: typeof window !== 'undefined' ? window.innerWidth : 1280,
      height: typeof window !== 'undefined' ? window.innerHeight - 48 : 720,
      left: 0,
      top: 0,
    };
  }

  /** @param {PointerEvent} e */
  function handleHeaderPointerDown(e) {
    if (isStacked || e.button !== 0) return;
    const target = /** @type {HTMLElement | null} */ (e.target);
    if (target?.closest('button')) return;

    const panelEl = panelRef.current;
    if (!panelEl) return;

    const wsRect = getWorkspaceRect();
    const panelRect = panelEl.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const current = layoutRef.current;
    const wasFloating = current.dock === 'float';
    const wasCollapsed = current.collapsed;

    const floatW = wasCollapsed && wasFloating
      ? Math.max(180, Math.round(panelRect.width))
      : Math.round(clamp(
        wasFloating && !current.expanded
          ? panelRect.width
          : wasFloating
            ? current.floatRect.width
            : Math.max(current.floatRect.width, current.width),
        MIN_FLOAT_WIDTH,
        Math.max(MIN_FLOAT_WIDTH, wsRect.width - 24),
      ));
    const floatH = wasCollapsed && wasFloating
      ? Math.round(panelRect.height)
      : Math.round(clamp(
        wasFloating && !current.expanded ? panelRect.height : current.floatRect.height,
        MIN_FLOAT_HEIGHT,
        Math.max(MIN_FLOAT_HEIGHT, wsRect.height - 24),
      ));

    const grabFracX = clamp((startX - panelRect.left) / Math.max(1, panelRect.width), 0.1, 0.9);
    const grabOffsetX = wasFloating && !current.expanded
      ? clamp(startX - panelRect.left, 8, Math.max(8, floatW - 8))
      : grabFracX * floatW;
    const grabOffsetY = clamp(startY - panelRect.top, 6, 28);

    let dragging = false;
    /** @type {{ x: number, y: number, width: number, height: number, snapZone: 'left' | 'right' | null } | null} */
    let latestPreview = null;

    /** @param {PointerEvent} ev */
    function onPointerMove(ev) {
      if (!dragging) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 4) return;
        dragging = true;
        document.body.classList.add('panel-interacting', 'panel-dragging');
      }
      const relX = ev.clientX - wsRect.left;
      const relY = ev.clientY - wsRect.top;
      const x = Math.round(clamp(relX - grabOffsetX, 0, Math.max(0, wsRect.width - floatW)));
      const y = Math.round(clamp(relY - grabOffsetY, 0, Math.max(0, wsRect.height - floatH)));
      const snapZone = detectDockSnapZone(relX, wsRect.width);
      latestPreview = { x, y, width: floatW, height: floatH, snapZone };
      setDragPreview(latestPreview);
    }

    function finishDrag() {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      document.body.classList.remove('panel-interacting', 'panel-dragging');

      if (dragging && latestPreview) {
        const preview = latestPreview;
        if (preview.snapZone === 'left' || preview.snapZone === 'right') {
          const dockTarget = preview.snapZone;
          updateLayout((prev) => ({
            ...prev,
            dock: dockTarget,
            expanded: false,
          }), true);
        } else {
          updateLayout((prev) => ({
            ...prev,
            dock: 'float',
            expanded: false,
            floatRect: {
              x: preview.x,
              y: preview.y,
              width: wasCollapsed ? prev.floatRect.width : preview.width,
              height: wasCollapsed ? prev.floatRect.height : preview.height,
            },
          }), true);
        }
      }
      setDragPreview(null);
    }

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
  }

  /**
   * Start horizontal resize when docked left or right.
   * @param {'left' | 'right'} handleSide
   * @param {PointerEvent} e
   */
  function handleDockedResizeStart(handleSide, e) {
    if (e.button !== 0) return;
    e.preventDefault();
    const wsRect = getWorkspaceRect();
    const startX = e.clientX;
    const startWidth = getEffectiveDockedWidth(layoutRef.current, wsRect.width);

    setIsResizing(true);
    document.body.classList.add('panel-interacting', 'panel-resizing-ew');

    /** @param {PointerEvent} ev */
    function onPointerMove(ev) {
      const delta = ev.clientX - startX;
      const rawWidth = handleSide === 'left' ? startWidth - delta : startWidth + delta;
      const nextWidth = clampDockedWidth(rawWidth, wsRect.width);
      updateLayout((prev) => ({
        ...prev,
        width: nextWidth,
        expanded: false,
      }), false);
    }

    function finishResize() {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishResize);
      window.removeEventListener('pointercancel', finishResize);
      document.body.classList.remove('panel-interacting', 'panel-resizing-ew');
      setIsResizing(false);
      savePanelLayout(layoutRef.current);
    }

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishResize);
    window.addEventListener('pointercancel', finishResize);
  }

  /**
   * Start vertical resize when stacked on narrow viewports.
   * @param {PointerEvent} e
   */
  function handleStackedResizeStart(e) {
    if (e.button !== 0) return;
    e.preventDefault();
    const wsRect = getWorkspaceRect();
    const startY = e.clientY;
    const startHeight = getEffectiveStackedHeight(layoutRef.current, wsRect.height);

    setIsResizing(true);
    document.body.classList.add('panel-interacting', 'panel-resizing-ns');

    /** @param {PointerEvent} ev */
    function onPointerMove(ev) {
      const delta = startY - ev.clientY;
      const nextHeight = clampStackedHeight(startHeight + delta, wsRect.height);
      updateLayout((prev) => ({
        ...prev,
        stackedHeight: nextHeight,
        expanded: false,
      }), false);
    }

    function finishResize() {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishResize);
      window.removeEventListener('pointercancel', finishResize);
      document.body.classList.remove('panel-interacting', 'panel-resizing-ns');
      setIsResizing(false);
      savePanelLayout(layoutRef.current);
    }

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishResize);
    window.addEventListener('pointercancel', finishResize);
  }

  /**
   * Start edge or corner resize when floating.
   * @param {'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'} dir
   * @param {PointerEvent} e
   */
  function handleFloatResizeStart(dir, e) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const wsRect = getWorkspaceRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const startRect = getEffectiveFloatRect(layoutRef.current, wsRect.width, wsRect.height);

    setIsResizing(true);
    const cursorClass = dir === 'n' || dir === 's'
      ? 'panel-resizing-ns'
      : dir === 'e' || dir === 'w'
        ? 'panel-resizing-ew'
        : dir === 'ne' || dir === 'sw'
          ? 'panel-resizing-nesw'
          : 'panel-resizing-nwse';
    document.body.classList.add('panel-interacting', cursorClass);

    /** @param {PointerEvent} ev */
    function onPointerMove(ev) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      let { x, y, width, height } = startRect;

      if (dir.includes('e')) {
        width = clamp(startRect.width + dx, MIN_FLOAT_WIDTH, Math.max(MIN_FLOAT_WIDTH, wsRect.width - startRect.x));
      }
      if (dir.includes('w')) {
        const appliedDx = clamp(dx, -startRect.x, startRect.width - MIN_FLOAT_WIDTH);
        x = startRect.x + appliedDx;
        width = startRect.width - appliedDx;
      }
      if (dir.includes('s')) {
        height = clamp(startRect.height + dy, MIN_FLOAT_HEIGHT, Math.max(MIN_FLOAT_HEIGHT, wsRect.height - startRect.y));
      }
      if (dir.includes('n')) {
        const appliedDy = clamp(dy, -startRect.y, startRect.height - MIN_FLOAT_HEIGHT);
        y = startRect.y + appliedDy;
        height = startRect.height - appliedDy;
      }

      const nextRect = clampFloatRect({ x, y, width, height }, wsRect.width, wsRect.height);
      updateLayout((prev) => ({
        ...prev,
        expanded: false,
        floatRect: nextRect,
      }), false);
    }

    function finishResize() {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishResize);
      window.removeEventListener('pointercancel', finishResize);
      document.body.classList.remove('panel-interacting', cursorClass);
      setIsResizing(false);
      savePanelLayout(layoutRef.current);
    }

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishResize);
    window.addEventListener('pointercancel', finishResize);
  }

  /**
   * Keyboard resize support on the docked splitter.
   * @param {KeyboardEvent} e
   */
  function handleResizerKeyDown(e) {
    const wsRect = getWorkspaceRect();
    const step = e.shiftKey ? 64 : 24;
    const isRightDock = layoutRef.current.dock === 'right';
    const currentWidth = getEffectiveDockedWidth(layoutRef.current, wsRect.width);

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const grow = (isRightDock && e.key === 'ArrowLeft') || (!isRightDock && e.key === 'ArrowRight');
      const nextWidth = clampDockedWidth(currentWidth + (grow ? step : -step), wsRect.width);
      updateLayout((prev) => ({ ...prev, width: nextWidth, expanded: false }), true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      updateLayout((prev) => ({ ...prev, width: MIN_PANEL_WIDTH, expanded: false }), true);
    } else if (e.key === 'End') {
      e.preventDefault();
      updateLayout((prev) => ({ ...prev, width: getMaxDockedWidth(wsRect.width), expanded: false }), true);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      updateLayout((prev) => ({ ...prev, width: DEFAULT_PANEL_WIDTH, expanded: false }), true);
    }
  }

  function handleResetDockedWidth() {
    updateLayout((prev) => ({
      ...prev,
      width: DEFAULT_PANEL_WIDTH,
      expanded: false,
    }), true);
  }

  function handleToggleExpand() {
    updateLayout((prev) => ({
      ...prev,
      collapsed: false,
      expanded: !prev.expanded,
    }), true);
  }

  function handleToggleCollapse() {
    updateLayout((prev) => ({
      ...prev,
      collapsed: !prev.collapsed,
    }), true);
  }

  /** @param {'left' | 'right' | 'float'} nextDock */
  function handleSetDock(nextDock) {
    updateLayout((prev) => {
      if (nextDock === 'float') {
        const wsRect = getWorkspaceRect();
        const floatRect = clampFloatRect(
          {
            ...prev.floatRect,
            width: Math.max(prev.floatRect.width, Math.min(prev.width, 520)),
          },
          wsRect.width,
          wsRect.height,
        );
        return {
          ...prev,
          dock: 'float',
          collapsed: false,
          expanded: false,
          floatRect,
        };
      }
      return {
        ...prev,
        dock: nextDock,
        collapsed: false,
      };
    }, true);
  }

  const effectiveDockedWidth = getEffectiveDockedWidth(layout, workspaceSize.width);
  const effectiveFloatRect = getEffectiveFloatRect(layout, workspaceSize.width, workspaceSize.height);
  const effectiveStackedHeight = getEffectiveStackedHeight(layout, workspaceSize.height);

  const isFloatingRender = !isStacked && (layout.dock === 'float' || dragPreview !== null);
  const dockClass = isStacked
    ? 'dock-bottom'
    : isFloatingRender
      ? 'dock-float'
      : layout.dock === 'left'
        ? 'dock-left'
        : 'dock-right';

  // Collapsed docked rail (desktop left/right or stacked bottom)
  const isRail = layout.collapsed && !dragPreview && (isStacked || layout.dock !== 'float');
  const rail = isRail && !hidden && (
    <aside
      className={`side-panel-collapsed ${isStacked ? 'dock-bottom' : layout.dock === 'left' ? 'dock-left' : 'dock-right'}`}
    >
      <button
        type="button"
        className="collapsed-restore-btn"
        title="Expand side panel"
        aria-label="Expand side panel"
        onClick={handleToggleCollapse}
      >
        <span className="collapsed-arrow" aria-hidden="true">
          {isStacked ? '▲' : layout.dock === 'left' ? '❯' : '❮'}
        </span>
        <span className="collapsed-label">Panel</span>
      </button>
    </aside>
  );

  /** @type {Record<string, string | number>} */
  const panelStyle = {};
  if (dragPreview) {
    panelStyle.left = `${dragPreview.x}px`;
    panelStyle.top = `${dragPreview.y}px`;
    panelStyle.width = `${dragPreview.width}px`;
    if (!layout.collapsed) {
      panelStyle.height = `${dragPreview.height}px`;
    }
  } else if (isStacked) {
    panelStyle.height = `${effectiveStackedHeight}px`;
    panelStyle.flex = `0 0 ${effectiveStackedHeight}px`;
  } else if (layout.dock === 'float') {
    panelStyle.left = `${effectiveFloatRect.x}px`;
    panelStyle.top = `${effectiveFloatRect.y}px`;
    panelStyle.width = `${layout.collapsed ? 220 : effectiveFloatRect.width}px`;
    if (!layout.collapsed) {
      panelStyle.height = `${effectiveFloatRect.height}px`;
    }
  } else {
    panelStyle.width = `${effectiveDockedWidth}px`;
    panelStyle.flex = `0 0 ${effectiveDockedWidth}px`;
  }

  const dropZoneWidth = Math.min(effectiveDockedWidth, Math.max(MIN_PANEL_WIDTH, Math.round((workspaceSize.width || 1000) * 0.4)));

  return (
    <>
      {rail}
      {dragPreview?.snapZone && (
        <div
          className={`panel-drop-zone ${dragPreview.snapZone}`}
          style={{ width: `${dropZoneWidth}px` }}
          aria-hidden="true"
        >
          <span className="panel-drop-label">
            Dock {dragPreview.snapZone === 'left' ? 'Left' : 'Right'}
          </span>
        </div>
      )}

      <aside
        ref={panelRef}
        hidden={hidden || isRail}
        className={`side-panel ${dockClass} ${layout.expanded ? 'is-expanded' : ''} ${layout.collapsed ? 'is-float-collapsed' : ''} ${dragPreview ? 'is-dragging' : ''} ${isResizing ? 'is-resizing' : ''}`}
        style={panelStyle}
      >
        {/* Docked resize handle */}
        {!isFloatingRender && !isStacked && (
          <div
            role="separator"
            tabIndex={0}
            aria-label="Resize side panel"
            aria-orientation="vertical"
            aria-valuemin={MIN_PANEL_WIDTH}
            aria-valuemax={getMaxDockedWidth(workspaceSize.width)}
            aria-valuenow={effectiveDockedWidth}
            title="Drag to resize · Double-click to reset width"
            className={`panel-resizer ${layout.dock === 'left' ? 'edge-right' : 'edge-left'}`}
            onPointerDown={(e) => handleDockedResizeStart(layout.dock === 'left' ? 'right' : 'left', e)}
            onDblClick={handleResetDockedWidth}
            onKeyDown={handleResizerKeyDown}
          />
        )}

        {/* Stacked vertical resize handle */}
        {isStacked && (
          <div
            role="separator"
            aria-label="Resize side panel height"
            aria-orientation="horizontal"
            title="Drag to resize height"
            className="panel-resizer edge-top"
            onPointerDown={handleStackedResizeStart}
          />
        )}

        {/* Floating multi-edge and corner resize handles */}
        {isFloatingRender && !layout.collapsed && !dragPreview && (
          <>
            <div className="float-resizer edge-n" onPointerDown={(e) => handleFloatResizeStart('n', e)} />
            <div className="float-resizer edge-s" onPointerDown={(e) => handleFloatResizeStart('s', e)} />
            <div className="float-resizer edge-e" onPointerDown={(e) => handleFloatResizeStart('e', e)} />
            <div className="float-resizer edge-w" onPointerDown={(e) => handleFloatResizeStart('w', e)} />
            <div className="float-resizer corner-ne" onPointerDown={(e) => handleFloatResizeStart('ne', e)} />
            <div className="float-resizer corner-nw" onPointerDown={(e) => handleFloatResizeStart('nw', e)} />
            <div className="float-resizer corner-se" onPointerDown={(e) => handleFloatResizeStart('se', e)} />
            <div className="float-resizer corner-sw" onPointerDown={(e) => handleFloatResizeStart('sw', e)} />
          </>
        )}

        <div
          className={`panel-header ${!isStacked ? 'draggable' : ''}`}
          title={!isStacked ? 'Drag to reposition (drop near left/right edge to dock, or release to float) · Double-click to expand' : undefined}
          onPointerDown={handleHeaderPointerDown}
          onDblClick={(e) => {
            const target = /** @type {HTMLElement | null} */ (e.target);
            if (target?.closest('button')) return;
            handleToggleExpand();
          }}
        >
          <div className="panel-header-drag">
            {!isStacked && (
              <svg className="panel-grip-icon" viewBox="0 0 10 14" width="10" height="14" aria-hidden="true">
                <circle cx="2.5" cy="2.5" r="1.2" fill="currentColor" />
                <circle cx="7.5" cy="2.5" r="1.2" fill="currentColor" />
                <circle cx="2.5" cy="7" r="1.2" fill="currentColor" />
                <circle cx="7.5" cy="7" r="1.2" fill="currentColor" />
                <circle cx="2.5" cy="11.5" r="1.2" fill="currentColor" />
                <circle cx="7.5" cy="11.5" r="1.2" fill="currentColor" />
              </svg>
            )}
            <span className="panel-header-title">
              {dragPreview
                ? dragPreview.snapZone
                  ? `Release to dock ${dragPreview.snapZone}`
                  : 'Release to float'
                : 'Panel'}
            </span>
          </div>

          <div className="panel-header-actions">
            {!isStacked && layout.dock !== 'left' && (
              <button
                type="button"
                className="panel-icon-btn"
                title="Dock left"
                aria-label="Dock panel to left"
                onClick={() => handleSetDock('left')}
              >
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
                  <rect x="2.5" y="3" width="4" height="10" fill="currentColor" stroke="none" />
                </svg>
              </button>
            )}
            {!isStacked && layout.dock !== 'right' && (
              <button
                type="button"
                className="panel-icon-btn"
                title="Dock right"
                aria-label="Dock panel to right"
                onClick={() => handleSetDock('right')}
              >
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
                  <rect x="9.5" y="3" width="4" height="10" fill="currentColor" stroke="none" />
                </svg>
              </button>
            )}
            {!isStacked && layout.dock !== 'float' && (
              <button
                type="button"
                className="panel-icon-btn"
                title="Float panel"
                aria-label="Undock to floating panel"
                onClick={() => handleSetDock('float')}
              >
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                  <rect x="2" y="4.5" width="9" height="9" rx="1.5" />
                  <path d="M5.5 4.5V3a1 1 0 0 1 1-1H13a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-2" />
                </svg>
              </button>
            )}

            {!layout.collapsed && (
              <button
                type="button"
                className={`panel-icon-btn ${layout.expanded ? 'active' : ''}`}
                title={layout.expanded ? 'Restore panel size' : 'Expand panel'}
                aria-label={layout.expanded ? 'Restore panel size' : 'Expand panel'}
                aria-pressed={layout.expanded}
                onClick={handleToggleExpand}
              >
                {layout.expanded ? (
                  <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 2.5V6H2.5M10 13.5V10h3.5M13.5 6H10V2.5M2.5 10H6v3.5" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5L9 7M2.5 13.5L7 9" />
                  </svg>
                )}
              </button>
            )}

            <button
              type="button"
              className="panel-icon-btn"
              title={layout.collapsed ? 'Restore panel' : 'Collapse panel'}
              aria-label={layout.collapsed ? 'Restore panel' : 'Collapse panel'}
              onClick={handleToggleCollapse}
            >
              {layout.collapsed ? (
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 10l4-4 4 4" />
                </svg>
              ) : isStacked ? (
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 6l4 4 4-4" />
                </svg>
              ) : layout.dock === 'left' ? (
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 4L6 8l4 4" />
                </svg>
              ) : layout.dock === 'float' ? (
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                  <path d="M3.5 8h9" />
                </svg>
              ) : (
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" />
                </svg>
              )}
            </button>
          </div>
        </div>

        <div className="panel-content" hidden={layout.collapsed}>
          <div className="panel-tabs">
            <button
              type="button"
              className={`panel-tab ${tab === 'explain' ? 'active' : ''}`}
              onClick={() => setTab('explain')}
            >
              Explain
              {coach && coach.kind !== 'unsaved' && <span className="tab-dot" role="img" aria-label="Coach has a tip" title="Coach has a tip" />}
            </button>
            <button
              type="button"
              className={`panel-tab ${tab === 'guide' ? 'active' : ''}`}
              onClick={() => setTab('guide')}
            >
              Guide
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
            <div className="panel-pane" hidden={tab !== 'explain'}>
              <Explain
                sessionState={sessionState}
                pbxState={pbxState}
                studyState={progress.study}
                coach={coach}
                onClearEvents={onClearEvents}
                onClearStudyLog={onClearStudyLog}
                onExportStudyLog={onExportStudyLog}
                onOpenLoad={(id) => {
                  setRequestedLoadId(id);
                  setTab('guide');
                }}
              />
            </div>

            <div className="panel-pane" hidden={tab !== 'guide'}>
              <Guide
                progress={progress}
                onProgress={onProgress}
                requestedLessonId={requestedLessonId}
                onClearRequestedLesson={onClearRequestedLesson}
                requestedLoadId={requestedLoadId}
                onClearRequestedLoad={clearRequestedLoad}
                onSendToTerminal={onSendToTerminal}
                onOpenTask={(ref) => {
                  setRequestedTask(ref);
                  setTab('labs');
                }}
              />
            </div>

            <div className="panel-pane" hidden={tab !== 'inspect'}>
              <Inspect
                key={pbxState.meta.profile}
                remoteUser={sessionState?.remoteUser ?? null}
                onSetRemoteUser={onSetRemoteUser}
                pbxState={pbxState}
                unsavedChanges={isDirty}
                onTriggerFault={onTriggerFault}
                onPlaceCall={onPlaceCall}
                onHangupCall={onHangupCall}
                onToggleIpReg={onToggleIpReg}
                phoneActions={phoneActions}
                onSendToTerminal={onSendToTerminal}
              />
            </div>

            <div className="panel-pane" hidden={tab !== 'labs'}>
              <Labs
                pbxState={pbxState}
                unsavedChanges={isDirty}
                progress={progress}
                requestedTask={requestedTask}
                onClearRequestedTask={clearRequestedTask}
                onStartTask={onStartTask}
                onOpenHints={onOpenHints}
                onFinishTask={onFinishTask}
                onDeskAction={onDeskAction}
              />
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
