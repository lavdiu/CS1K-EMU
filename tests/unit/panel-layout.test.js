// @ts-check
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PANEL_WIDTH,
  MIN_FLOAT_HEIGHT,
  MIN_FLOAT_WIDTH,
  MIN_PANEL_WIDTH,
  PANEL_LAYOUT_KEY,
  clampDockedWidth,
  clampFloatRect,
  detectDockSnapZone,
  getEffectiveDockedWidth,
  getEffectiveFloatRect,
  loadPanelLayout,
  savePanelLayout,
} from '../../src/ui/panel-layout.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
  };
}

describe('panel layout persistence and bounds', () => {
  it('saves and reloads dock side, width, expanded state, and floating rect', () => {
    const storage = createMemoryStorage();
    savePanelLayout(
      {
        dock: 'left',
        width: 520,
        expanded: true,
        collapsed: false,
        floatRect: { x: 110, y: 40, width: 500, height: 480 },
        stackedHeight: 280,
      },
      storage,
    );

    const loaded = loadPanelLayout(storage);
    expect(loaded.dock).toBe('left');
    expect(loaded.width).toBe(520);
    expect(loaded.expanded).toBe(true);
    expect(loaded.collapsed).toBe(false);
    expect(loaded.floatRect).toEqual({ x: 110, y: 40, width: 500, height: 480 });
    expect(loaded.stackedHeight).toBe(280);
  });

  it('recovers cleanly from corrupt or partial localStorage entries', () => {
    const storage = createMemoryStorage();
    storage.setItem(PANEL_LAYOUT_KEY, '{bad json');
    expect(loadPanelLayout(storage).dock).toBe('right');
    expect(loadPanelLayout(storage).width).toBe(DEFAULT_PANEL_WIDTH);

    storage.setItem(PANEL_LAYOUT_KEY, JSON.stringify({ dock: 'invalid', width: 50, floatRect: { x: 'nope' } }));
    const sanitized = loadPanelLayout(storage);
    expect(sanitized.dock).toBe('right');
    expect(sanitized.width).toBe(MIN_PANEL_WIDTH);
    expect(sanitized.floatRect.width).toBeGreaterThanOrEqual(MIN_FLOAT_WIDTH);
  });

  it('clamps docked width and floating rects inside workspace bounds', () => {
    expect(clampDockedWidth(100, 1200)).toBe(MIN_PANEL_WIDTH);
    expect(clampDockedWidth(1100, 1200)).toBe(880);

    const expanded = getEffectiveDockedWidth(
      {
        dock: 'right',
        width: 400,
        expanded: true,
        collapsed: false,
        floatRect: { x: 0, y: 0, width: 460, height: 500 },
        stackedHeight: 300,
      },
      1200,
    );
    expect(expanded).toBe(780);

    const clampedFloat = clampFloatRect({ x: 1500, y: 900, width: 100, height: 100 }, 1000, 600);
    expect(clampedFloat.width).toBe(MIN_FLOAT_WIDTH);
    expect(clampedFloat.height).toBe(MIN_FLOAT_HEIGHT);
    expect(clampedFloat.x).toBe(1000 - MIN_FLOAT_WIDTH);
    expect(clampedFloat.y).toBe(600 - MIN_FLOAT_HEIGHT);

    const expandedFloat = getEffectiveFloatRect(
      {
        dock: 'float',
        width: 400,
        expanded: true,
        collapsed: false,
        floatRect: { x: 40, y: 40, width: 460, height: 500 },
        stackedHeight: 300,
      },
      1000,
      600,
    );
    expect(expandedFloat).toEqual({ x: 12, y: 12, width: 976, height: 576 });
  });

  it('detects left, right, and float snap zones cleanly', () => {
    expect(detectDockSnapZone(20, 1200)).toBe('left');
    expect(detectDockSnapZone(600, 1200)).toBeNull();
    expect(detectDockSnapZone(1180, 1200)).toBe('right');
  });
});
