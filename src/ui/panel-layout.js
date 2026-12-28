// @ts-check

export const PANEL_LAYOUT_KEY = 'cs1000.panelLayout.v1';

export const DEFAULT_PANEL_WIDTH = 400;
export const MIN_PANEL_WIDTH = 260;
export const MIN_TERMINAL_WIDTH = 320;
export const EXPANDED_RATIO = 0.65;

export const MIN_FLOAT_WIDTH = 300;
export const MIN_FLOAT_HEIGHT = 240;
export const DEFAULT_FLOAT_RECT = Object.freeze({
  x: 48,
  y: 24,
  width: 460,
  height: 540,
});

export const DEFAULT_STACKED_HEIGHT = 300;
export const MIN_STACKED_HEIGHT = 160;
export const MIN_STACKED_TERMINAL_HEIGHT = 180;
export const STACKED_BREAKPOINT = 860;

export const DOCK_SNAP_ZONE = 84;

/**
 * @typedef {'left' | 'right' | 'float'} PanelDock
 * @typedef {{ x: number, y: number, width: number, height: number }} FloatRect
 * @typedef {{
 *   dock: PanelDock,
 *   width: number,
 *   expanded: boolean,
 *   collapsed: boolean,
 *   floatRect: FloatRect,
 *   stackedHeight: number,
 * }} PanelLayout
 */

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(value, min, max) {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * @param {unknown} val
 * @param {number} fallback
 * @returns {number}
 */
function finiteNumber(val, fallback) {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

/**
 * @returns {PanelLayout}
 */
export function createDefaultPanelLayout() {
  return {
    dock: 'right',
    width: DEFAULT_PANEL_WIDTH,
    expanded: false,
    collapsed: false,
    floatRect: { ...DEFAULT_FLOAT_RECT },
    stackedHeight: DEFAULT_STACKED_HEIGHT,
  };
}

/**
 * Validate and normalize a persisted panel layout object.
 * @param {unknown} raw
 * @returns {PanelLayout}
 */
export function sanitizePanelLayout(raw) {
  const def = createDefaultPanelLayout();
  if (!raw || typeof raw !== 'object') return def;
  const obj = /** @type {Record<string, unknown>} */ (raw);

  /** @type {PanelDock} */
  const dock = obj.dock === 'left' || obj.dock === 'right' || obj.dock === 'float' ? obj.dock : def.dock;
  const width = Math.max(MIN_PANEL_WIDTH, Math.round(finiteNumber(obj.width, def.width)));
  const expanded = typeof obj.expanded === 'boolean' ? obj.expanded : def.expanded;
  const collapsed = typeof obj.collapsed === 'boolean' ? obj.collapsed : def.collapsed;
  const stackedHeight = Math.max(MIN_STACKED_HEIGHT, Math.round(finiteNumber(obj.stackedHeight, def.stackedHeight)));

  const rawFloat = obj.floatRect && typeof obj.floatRect === 'object'
    ? /** @type {Record<string, unknown>} */ (obj.floatRect)
    : {};

  const floatRect = {
    x: Math.round(finiteNumber(rawFloat.x, def.floatRect.x)),
    y: Math.round(finiteNumber(rawFloat.y, def.floatRect.y)),
    width: Math.max(MIN_FLOAT_WIDTH, Math.round(finiteNumber(rawFloat.width, def.floatRect.width))),
    height: Math.max(MIN_FLOAT_HEIGHT, Math.round(finiteNumber(rawFloat.height, def.floatRect.height))),
  };

  return {
    dock,
    width,
    expanded,
    collapsed,
    floatRect,
    stackedHeight,
  };
}

/**
 * Load panel layout from browser storage, falling back safely to defaults.
 * @param {Pick<Storage, 'getItem'>} [storage]
 * @returns {PanelLayout}
 */
export function loadPanelLayout(storage) {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return createDefaultPanelLayout();
  try {
    const raw = store.getItem(PANEL_LAYOUT_KEY);
    if (!raw) return createDefaultPanelLayout();
    return sanitizePanelLayout(JSON.parse(raw));
  } catch {
    return createDefaultPanelLayout();
  }
}

/**
 * Persist panel layout to browser storage.
 * @param {PanelLayout} layout
 * @param {Pick<Storage, 'setItem'>} [storage]
 */
export function savePanelLayout(layout, storage) {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    store.setItem(PANEL_LAYOUT_KEY, JSON.stringify(sanitizePanelLayout(layout)));
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

/**
 * Compute max allowable docked width so the terminal stays usable.
 * @param {number} workspaceWidth
 * @returns {number}
 */
export function getMaxDockedWidth(workspaceWidth) {
  if (!workspaceWidth || workspaceWidth <= 0) return 1600;
  return Math.max(MIN_PANEL_WIDTH, Math.floor(workspaceWidth - MIN_TERMINAL_WIDTH));
}

/**
 * @param {number} width
 * @param {number} workspaceWidth
 * @returns {number}
 */
export function clampDockedWidth(width, workspaceWidth) {
  if (!workspaceWidth || workspaceWidth <= 0) {
    return Math.max(MIN_PANEL_WIDTH, Math.round(width));
  }
  return Math.round(clamp(width, MIN_PANEL_WIDTH, getMaxDockedWidth(workspaceWidth)));
}

/**
 * Effective docked panel width, accounting for expanded mode and workspace bounds.
 * @param {PanelLayout} layout
 * @param {number} workspaceWidth
 * @returns {number}
 */
export function getEffectiveDockedWidth(layout, workspaceWidth) {
  const maxWidth = getMaxDockedWidth(workspaceWidth);
  if (layout.expanded) {
    const target = workspaceWidth > 0 ? Math.round(workspaceWidth * EXPANDED_RATIO) : Math.max(layout.width, 640);
    return Math.round(clamp(Math.max(target, layout.width), MIN_PANEL_WIDTH, maxWidth));
  }
  return clampDockedWidth(layout.width, workspaceWidth);
}

/**
 * Clamp a floating panel rectangle inside workspace bounds.
 * @param {FloatRect} rect
 * @param {number} workspaceWidth
 * @param {number} workspaceHeight
 * @returns {FloatRect}
 */
export function clampFloatRect(rect, workspaceWidth, workspaceHeight) {
  if (!workspaceWidth || !workspaceHeight || workspaceWidth <= 0 || workspaceHeight <= 0) {
    return {
      x: Math.max(0, Math.round(rect.x)),
      y: Math.max(0, Math.round(rect.y)),
      width: Math.max(MIN_FLOAT_WIDTH, Math.round(rect.width)),
      height: Math.max(MIN_FLOAT_HEIGHT, Math.round(rect.height)),
    };
  }
  const maxW = Math.max(MIN_FLOAT_WIDTH, workspaceWidth - 16);
  const maxH = Math.max(MIN_FLOAT_HEIGHT, workspaceHeight - 16);
  const width = Math.round(clamp(rect.width, MIN_FLOAT_WIDTH, maxW));
  const height = Math.round(clamp(rect.height, MIN_FLOAT_HEIGHT, maxH));
  const x = Math.round(clamp(rect.x, 0, Math.max(0, workspaceWidth - width)));
  const y = Math.round(clamp(rect.y, 0, Math.max(0, workspaceHeight - height)));
  return { x, y, width, height };
}

/**
 * Effective floating rectangle, accounting for expanded mode and workspace bounds.
 * @param {PanelLayout} layout
 * @param {number} workspaceWidth
 * @param {number} workspaceHeight
 * @returns {FloatRect}
 */
export function getEffectiveFloatRect(layout, workspaceWidth, workspaceHeight) {
  if (layout.expanded && workspaceWidth > 0 && workspaceHeight > 0) {
    const margin = 12;
    return {
      x: margin,
      y: margin,
      width: Math.max(MIN_FLOAT_WIDTH, Math.round(workspaceWidth - margin * 2)),
      height: Math.max(MIN_FLOAT_HEIGHT, Math.round(workspaceHeight - margin * 2)),
    };
  }
  return clampFloatRect(layout.floatRect, workspaceWidth, workspaceHeight);
}

/**
 * Clamp stacked (narrow viewport) panel height inside workspace bounds.
 * @param {number} height
 * @param {number} workspaceHeight
 * @returns {number}
 */
export function clampStackedHeight(height, workspaceHeight) {
  if (!workspaceHeight || workspaceHeight <= 0) {
    return Math.max(MIN_STACKED_HEIGHT, Math.round(height));
  }
  const maxH = Math.max(MIN_STACKED_HEIGHT, Math.floor(workspaceHeight - MIN_STACKED_TERMINAL_HEIGHT));
  return Math.round(clamp(height, MIN_STACKED_HEIGHT, maxH));
}

/**
 * Effective stacked height, accounting for expanded mode.
 * @param {PanelLayout} layout
 * @param {number} workspaceHeight
 * @returns {number}
 */
export function getEffectiveStackedHeight(layout, workspaceHeight) {
  if (layout.expanded && workspaceHeight > 0) {
    const target = Math.round(workspaceHeight * 0.72);
    return clampStackedHeight(Math.max(target, layout.stackedHeight), workspaceHeight);
  }
  return clampStackedHeight(layout.stackedHeight, workspaceHeight);
}

/**
 * Determine whether a pointer X coordinate inside the workspace is in a dock snap zone.
 * @param {number} relX
 * @param {number} workspaceWidth
 * @returns {'left' | 'right' | null}
 */
export function detectDockSnapZone(relX, workspaceWidth) {
  if (!workspaceWidth || workspaceWidth <= 0) return null;
  const snapWidth = Math.min(DOCK_SNAP_ZONE, Math.max(48, Math.floor(workspaceWidth * 0.14)));
  if (relX <= snapWidth) return 'left';
  if (relX >= workspaceWidth - snapWidth) return 'right';
  return null;
}
