/**
 * Photo overlay geometry (AGENTS.md 4.3).
 * All geometry is relative to photo width W and height H (portrait 3:4).
 * overlayLayout(W, H) returns rectangles for the drawing code to consume.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Circle {
  cx: number;
  cy: number;
  r: number;
}

export interface OverlayLayout {
  outerFrame: Rect;
  innerFrame: Rect;
  sakura: Array<{ cx: number; cy: number; r: number }>;
  landscapeBand: Rect;
  sun: Circle;
  fujiBase: Rect;
  fujiPeak: { x: number; y: number; w: number; h: number };
  torii: Rect;
  clouds: Array<{ cx: number; cy: number; r: number }>;
  labelChip: Rect;
  appMark: Rect;
  appMarkWordmark: Rect;
}

/**
 * Compute all overlay rectangles for a photo of size W x H.
 */
export function overlayLayout(W: number, H: number): OverlayLayout {
  // Outer frame: inset 3% W, stroke 1% W, radius 6% W
  const outerFrame: Rect = {
    x: 0.03 * W,
    y: 0.03 * H,
    w: 0.94 * W,
    h: 0.94 * H,
  };

  // Inner line: inset 5% W, stroke 0.5% W, radius 4.3% W
  const innerFrame: Rect = {
    x: 0.05 * W,
    y: 0.05 * H,
    w: 0.90 * W,
    h: 0.90 * H,
  };

  // Sakura (x4): centres 10%/90% W at 7.5% H and 92.5% H
  const sakura = [
    { cx: 0.10 * W, cy: 0.075 * H, r: 0.023 * W },
    { cx: 0.90 * W, cy: 0.075 * H, r: 0.023 * W },
    { cx: 0.10 * W, cy: 0.925 * H, r: 0.020 * W }, // bottom pair 2%
    { cx: 0.90 * W, cy: 0.925 * H, r: 0.020 * W },
  ];

  // Landscape band: x 5%-95% W, y 80.5%-96% H
  const landscapeBand: Rect = {
    x: 0.05 * W,
    y: 0.805 * H,
    w: 0.90 * W,
    h: 0.155 * H,
  };

  // Band scenery
  const sun: Circle = { cx: 0.29 * W, cy: 0.875 * H, r: 0.043 * W };
  const fujiBase: Rect = { x: 0.33 * W, y: 0.835 * H, w: 0.34 * W, h: 0.125 * H };
  const fujiPeak = { x: 0.50 * W, y: 0.835 * H, w: 0.0, h: 0.0 }; // peak at 50% W, 83.5% H
  const torii: Rect = { x: 0.11 * W, y: 0.805 * H, w: 0.12 * W, h: 0.155 * H };
  const clouds = [
    { cx: 0.15 * W, cy: 0.84 * H, r: 0.03 * W },
    { cx: 0.85 * W, cy: 0.84 * H, r: 0.03 * W },
  ];

  // Label chip: x 8.7% W, y 6.5% H, w 57% W, h 13.5% H, radius 4% W
  const labelChip: Rect = {
    x: 0.087 * W,
    y: 0.065 * H,
    w: 0.57 * W,
    h: 0.135 * H,
  };

  // App mark: logo square 6% W at x 70.7% W, y 89% H
  const appMark: Rect = {
    x: 0.707 * W,
    y: 0.89 * H,
    w: 0.06 * W,
    h: 0.06 * W,
  };
  const appMarkWordmark: Rect = {
    x: 0.767 * W,
    y: 0.89 * H,
    w: 0.20 * W,
    h: 0.032 * H,
  };

  return {
    outerFrame,
    innerFrame,
    sakura,
    landscapeBand,
    sun,
    fujiBase,
    fujiPeak,
    torii,
    clouds,
    labelChip,
    appMark,
    appMarkWordmark,
  };
}

export default overlayLayout;
