/**
 * Compose photo overlay on canvas (AGENTS.md 4.3).
 * The overlay is baked into fullBlob only. Thumbnails and detail photos stay clean.
 */

import { type OverlayLayout } from './layout';

/**
 * Compose the overlay onto a canvas that already contains the photo.
 * ctx: 2D context of a canvas sized W x H containing the photo.
 * layout: precomputed overlayLayout(W, H).
 * itemName: label text for the chip (UI language).
 * japaneseName: optional Japanese name.
 * prefectureCity: "Prefecture, City" string.
 * dateStr: formatted date string.
 */
export function composeOverlay(
  ctx: CanvasRenderingContext2D,
  layout: OverlayLayout,
  opts: {
    itemName: string;
    japaneseName?: string;
    prefectureCity: string;
    dateStr: string;
  },
): void {
  const {
    outerFrame,
    innerFrame,
    sakura,
    landscapeBand,
    labelChip,
    appMark,
    appMarkWordmark,
  } = layout;
  const H = ctx.canvas.height;

  // Outer frame --ov-frame-outer (#C9306A)
  ctx.strokeStyle = '#C9306A';
  ctx.lineWidth = outerFrame.w * 0.01; // 1% W
  ctx.beginPath();
  ctx.roundRect(
    outerFrame.x,
    outerFrame.y,
    outerFrame.w,
    outerFrame.h,
    outerFrame.w * 0.06, // radius 6% W
  );
  ctx.stroke();

  // Inner line --ov-frame-inner (#FFFFFF)
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = innerFrame.w * 0.005; // 0.5% W
  ctx.beginPath();
  ctx.roundRect(
    innerFrame.x,
    innerFrame.y,
    innerFrame.w,
    innerFrame.h,
    innerFrame.w * 0.043, // radius 4.3% W
  );
  ctx.stroke();

  // Landscape band --ov-band (#FDF8F8) at 86% opacity, ground strip --ov-band-ground (#F1D7E2)
  ctx.fillStyle = 'rgba(253, 248, 248, 0.86)';
  ctx.fillRect(
    landscapeBand.x,
    landscapeBand.y,
    landscapeBand.w,
    landscapeBand.h,
  );
  // Ground strip at bottom of band
  const groundH = landscapeBand.h * 0.35;
  ctx.fillStyle = '#F1D7E2'; // --ov-band-ground
  ctx.fillRect(
    landscapeBand.x,
    landscapeBand.y + landscapeBand.h - groundH,
    landscapeBand.w,
    groundH,
  );

  // Sakura (x4) --ov-sakura (#F7C9D6), --ov-sakura-edge (#E985A5), centre --pink (#C9306A)
  for (const s of sakura) {
    const isBottom = s.cy > H * 0.8;
    const r = s.r;
    ctx.fillStyle = '#F7C9D6';
    ctx.beginPath();
    ctx.arc(s.cx, s.cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#E985A5';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (!isBottom) {
      ctx.fillStyle = '#C9306A';
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Label chip --ov-chip (rgba(255,255,255,0.9))
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.roundRect(
    labelChip.x,
    labelChip.y,
    labelChip.w,
    labelChip.h,
    labelChip.w * 0.04, // radius 4% W
  );
  ctx.fill();

  // Chip text: name 4.2% W bold --pink (#C9306A)
  const nameSize = labelChip.w * 0.074; // approx 4.2% W relative to chip
  ctx.fillStyle = '#C9306A';
  ctx.font = `bold ${nameSize}px 'Plus Jakarta Sans', sans-serif`;
  ctx.fillText(opts.itemName, labelChip.x + labelChip.w * 0.04, labelChip.y + labelChip.h * 0.4);

  // Japanese name 3.3% W --text (#2A2230)
  if (opts.japaneseName) {
    const jaSize = labelChip.w * 0.058;
    ctx.fillStyle = '#2A2230';
    ctx.font = `${jaSize}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText(
      opts.japaneseName,
      labelChip.x + labelChip.w * 0.04,
      labelChip.y + labelChip.h * 0.75,
    );
  }

  // "Prefecture, City · date" 2.8% W --muted (#6B6270)
  const metaSize = labelChip.w * 0.049;
  ctx.fillStyle = '#6B6270';
  ctx.font = `${metaSize}px 'Plus Jakarta Sans', sans-serif`;
  ctx.fillText(
    `${opts.prefectureCity} · ${opts.dateStr}`,
    labelChip.x + labelChip.w * 0.04,
    labelChip.y + labelChip.h * 0.92,
  );

  // App mark: logo square 6% W --pink (#C9306A)
  ctx.fillStyle = '#C9306A';
  ctx.fillRect(appMark.x, appMark.y, appMark.w, appMark.h);
  // White ring with white centre dot
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(
    appMark.x + appMark.w / 2,
    appMark.y + appMark.h / 2,
    appMark.w * 0.22,
    0,
    Math.PI * 2,
  );
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(
    appMark.x + appMark.w / 2,
    appMark.y + appMark.h / 2,
    appMark.w * 0.11,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  // Wordmark "TabiHiroi" 3.2% W bold --pink
  ctx.fillStyle = '#C9306A';
  ctx.font = `bold ${appMarkWordmark.h * 0.9}px 'Plus Jakarta Sans', sans-serif`;
  ctx.fillText(
    'TabiHiroi',
    appMarkWordmark.x,
    appMarkWordmark.y + appMarkWordmark.h * 0.75,
  );
}

export default composeOverlay;
