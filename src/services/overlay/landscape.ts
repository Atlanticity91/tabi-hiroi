/**
 * Inline SVG strings for landscape band and sakura (AGENTS.md 4.3).
 * Drawn through an Image with a data URL so they scale with the photo.
 */

import { overlayLayout } from './layout';

/**
 * SVG for the landscape band scenery: sun, Mt. Fuji, torii, clouds.
 */
export function landscapeSVG(W: number, H: number): string {
  const layout = overlayLayout(W, H);
  const { sun, fujiBase, fujiPeak, torii, clouds } = layout;

  const sunEl = `<circle cx="${sun.cx}" cy="${sun.cy}" r="${sun.r}" fill="#F7C9D6"/>`;
  const fujiEl = `<path d="M ${fujiBase.x} ${fujiBase.y + fujiBase.h} L ${fujiPeak.x} ${fujiPeak.y} L ${fujiBase.x + fujiBase.w} ${fujiBase.y + fujiBase.h} Z" fill="#BFB2E6"/>`;
  const fujiCapEl = `<circle cx="${fujiPeak.x}" cy="${fujiPeak.y}" r="6" fill="#FFFFFF"/>`;
  const toriiEl = `<rect x="${torii.x}" y="${torii.y}" width="${torii.w}" height="${torii.h}" fill="#D9534F"/>`;
  const cloudsEl = clouds
    .map((c) => `<circle cx="${c.cx}" cy="${c.cy}" r="${c.r}" fill="#FFFFFF" opacity="0.9"/>`)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    ${sunEl}
    ${fujiEl}
    ${fujiCapEl}
    ${toriiEl}
    ${cloudsEl}
  </svg>`;
}
