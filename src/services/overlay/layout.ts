/**
 * Photo overlay geometry (agent/overlay/overlay.md).
 *
 * All geometry is relative to photo width W and height H (portrait 3:4),
 * derived from overlay-lid.svg / overlay-stamp.svg (viewBox 1500x2000).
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
  /** Outer rounded frame line */
  outerFrame: Rect;
  /** Inner rounded frame line */
  innerFrame: Rect;
  /** Pill-shaped bottom plate */
  bottomPlate: Rect;
  /** Colored badge circle (蓋 or 印) */
  badgeCircle: Circle;
  /** White ring around the badge */
  badgeRing: Circle;
  /** Badge character text position (baseline) */
  badgeText: Rect;
  /** Title text position (baseline) */
  title: Rect;
  /** Japanese title text position (baseline) */
  titleJa: Rect;
  /** Metadata text position (baseline) */
  meta: Rect;
  /** Brand pill top right */
  brandPill: Rect;
  /** Brand ring circle next to pill */
  brandRing: Circle;
  /** Brand wordmark text position (baseline) */
  brandText: Rect;
}

/**
 * Compute all overlay rectangles for a photo of size W x H.
 *
 * Geometry derived from overlay-lid.svg / overlay-stamp.svg viewBox 1500x2000:
 *   - Outer frame: x=24, y=24, w=1452, h=1952, rx=64
 *   - Inner frame: x=56, y=56, w=1388, h=1888, rx=36
 *   - Bottom plate: x=80, y=1660, w=1340, h=260, rx=130
 *   - Badge circle: cx=210, cy=1790, r=104
 *   - Badge ring: cx=210, cy=1790, r=80
 *   - Badge char: x=210, y=1814, font-size=70
 *   - Title: x=348, y=1760, font-size=64
 *   - Title-ja: x=348, y=1825, font-size=44
 *   - Meta: x=348, y=1882, font-size=36
 *   - Brand pill: x=1070, y=80, w=350, h=96, rx=48
 *   - Brand ring: cx=1128, cy=128, r=24
 *   - Brand wordmark: x=1170, y=145, font-size=48
 */
export function overlayLayout(W: number, H: number): OverlayLayout {
  // Outer frame: inset 1.6% W, stroke ~3.2% W, radius ~4.3% W
  const outerFrame: Rect = {
    x: 0.016 * W,
    y: 0.012 * H,
    w: 0.968 * W,
    h: 0.976 * H,
  };

  // Inner line: inset 3.7% W, stroke ~0.9% W, radius ~2.4% W
  const innerFrame: Rect = {
    x: 0.0373 * W,
    y: 0.028 * H,
    w: 0.925 * W,
    h: 0.944 * H,
  };

  // Bottom plate: x 5.3% W, y 83% H, w 89% W, h 13% H, radius 8.7% W
  const bottomPlate: Rect = {
    x: 0.0533 * W,
    y: 0.83 * H,
    w: 0.8933 * W,
    h: 0.13 * H,
  };

  // Badge circle: cx 14% W, cy 89.5% H, r 6.9% W
  const badgeCircle: Circle = {
    cx: 0.14 * W,
    cy: 0.895 * H,
    r: 0.0693 * W,
  };

  // Badge ring: cx 14% W, cy 89.5% H, r 5.3% W
  const badgeRing: Circle = {
    cx: 0.14 * W,
    cy: 0.895 * H,
    r: 0.0533 * W,
  };

  // Badge character position: x 14% W, y 89.5% H (baseline — centered on badge circle)
  const badgeText: Rect = {
    x: 0.14 * W,
    y: 0.895 * H,
    w: 0,
    h: 0,
  };

  // Title: x 23.2% W, y 88% H, font-size 4.3% W
  const title: Rect = {
    x: 0.232 * W,
    y: 0.88 * H,
    w: 0,
    h: 0,
  };

  // Title-ja: x 23.2% W, y 91.25% H, font-size 2.9% W
  const titleJa: Rect = {
    x: 0.232 * W,
    y: 0.9125 * H,
    w: 0,
    h: 0,
  };

  // Meta: x 23.2% W, y 94.1% H, font-size 2.4% W
  const meta: Rect = {
    x: 0.232 * W,
    y: 0.941 * H,
    w: 0,
    h: 0,
  };

  // Brand pill: x 71.3% W, y 4% H, w 23.3% W, h 4.8% H, radius 3.2% W
  const brandPill: Rect = {
    x: 0.7133 * W,
    y: 0.04 * H,
    w: 0.233 * W,
    h: 0.048 * H,
  };

  // Brand ring: cx 75.2% W, cy 6.4% H, r 1.6% W
  const brandRing: Circle = {
    cx: 0.752 * W,
    cy: 0.064 * H,
    r: 0.016 * W,
  };

  // Brand wordmark: x 78% W, y 7.25% H, font-size 3.2% W
  const brandText: Rect = {
    x: 0.78 * W,
    y: 0.0725 * H,
    w: 0,
    h: 0,
  };

  return {
    outerFrame,
    innerFrame,
    bottomPlate,
    badgeCircle,
    badgeRing,
    badgeText,
    title,
    titleJa,
    meta,
    brandPill,
    brandRing,
    brandText,
  };
}

export default overlayLayout;
