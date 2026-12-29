/**
 * Compose photo overlay on canvas (agent/overlay/overlay.md).
 *
 * The overlay is baked into fullBlob only. Thumbnails and detail photos stay clean.
 *
 * Two themes share one layout:
 *   - lid   (manhole): main #977dc4, plate #2f2640, text #ffffff, secondary #cbb8ea, badge 蓋
 *   - stamp (stamp):   main #977dc4, plate #f4effa, text #3d2f5c, secondary #6b5594, badge 印
 *
 * Draw order: photo (already on canvas), outer frame, inner line, bottom plate,
 * badge circle, badge ring, badge char, title, title-ja, meta, brand pill,
 * brand ring, brand wordmark.
 */

import { type OverlayLayout } from './layout';

export interface OverlayTheme {
  name: 'lid' | 'stamp';
  main: string;
  plate: string;
  text: string;
  secondary: string;
  badgeChar: string;
}

const THEMES: Record<'lid' | 'stamp', OverlayTheme> = {
  lid: {
    name: 'lid',
    main: '#977dc4',
    plate: '#2f2640',
    text: '#ffffff',
    secondary: '#cbb8ea',
    badgeChar: '蓋',
  },
  stamp: {
    name: 'stamp',
    main: '#977dc4',
    plate: '#f4effa',
    text: '#3d2f5c',
    secondary: '#6b5594',
    badgeChar: '印',
  },
};

/**
 * Fit text to maxWidth by reducing font size down to 70%, then truncating
 * with ellipsis. maxWidth is given in canvas pixels.
 */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string,
  maxWidth: number,
): string {
  ctx.font = font;
  if (ctx.measureText(text).width <= maxWidth) return text;

  const baseSize = parseFloat(font);
  const family = font.split(' ').slice(1).join(' ');
  const weight = font.split(' ')[0];

  // Reduce size down to 70%
  for (let size = baseSize; size >= baseSize * 0.7; size -= 0.5) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return text;
  }

  // Truncate with ellipsis
  let truncated = '';
  const ellipsis = '…';
  for (let i = 0; i < text.length; i++) {
    const test = truncated + text[i] + ellipsis;
    if (ctx.measureText(test).width > maxWidth) break;
    truncated += text[i];
  }
  return truncated + ellipsis;
}

export function composeOverlay(
  ctx: CanvasRenderingContext2D,
  layout: OverlayLayout,
  opts: {
    itemName: string;
    japaneseName?: string;
    prefectureCity: string;
    dateStr: string;
    kind: 'lid' | 'stamp';
  },
): void {
  const theme = THEMES[opts.kind];
  const {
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
  } = layout;
  const W = ctx.canvas.width;

  // Max width for titles (1030px at 1500px canvas = 0.687W)
  const titleMaxWidth = W * 0.687;

  // ---------- Inner line ----------
  ctx.strokeStyle = theme.main;
  ctx.lineWidth = innerFrame.w * 0.01; // ~14px at 1500px
  ctx.beginPath();
  ctx.roundRect(
    innerFrame.x,
    innerFrame.y,
    innerFrame.w,
    innerFrame.h,
    innerFrame.w * 0.026, // rx=36 at 1500px
  );
  ctx.stroke();

  // ---------- Bottom plate ----------
  ctx.fillStyle = theme.plate;
  ctx.beginPath();
  ctx.roundRect(
    bottomPlate.x,
    bottomPlate.y,
    bottomPlate.w,
    bottomPlate.h,
    bottomPlate.w * 0.097, // rx=130 at 1500px
  );
  ctx.fill();

  // ---------- Badge circle ----------
  ctx.fillStyle = theme.main;
  ctx.beginPath();
  ctx.arc(badgeCircle.cx, badgeCircle.cy, badgeCircle.r, 0, Math.PI * 2);
  ctx.fill();

  // ---------- Badge ring (white, dashed) ----------
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = badgeRing.r * 0.125; // ~10px at 1500px (r=80)
  ctx.setLineDash([14, 11]);
  ctx.beginPath();
  ctx.arc(badgeRing.cx, badgeRing.cy, badgeRing.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // ---------- Badge character (蓋 or 印) ----------
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${W * 0.0467}px 'Plus Jakarta Sans', sans-serif`;
  ctx.fillText(theme.badgeChar, badgeText.x, badgeText.y);

  // ---------- Title ----------
  const fitTitle = fitText(
    ctx,
    opts.itemName,
    `bold ${W * 0.0427}px 'Plus Jakarta Sans', sans-serif`,
    titleMaxWidth,
  );
  ctx.fillStyle = theme.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(fitTitle, title.x, title.y);

  // ---------- Japanese title ----------
  if (opts.japaneseName) {
    const fitJa = fitText(
      ctx,
      opts.japaneseName,
      `${W * 0.0293}px 'Plus Jakarta Sans', sans-serif`,
      titleMaxWidth,
    );
    ctx.fillStyle = theme.text;
    ctx.fillText(fitJa, titleJa.x, titleJa.y);
  }

  // ---------- Metadata ----------
  const metaText = `${opts.prefectureCity} · ${opts.dateStr}`;
  ctx.fillStyle = theme.secondary;
  ctx.font = `${W * 0.024}px 'Plus Jakarta Sans', sans-serif`;
  ctx.fillText(metaText, meta.x, meta.y);

  // ---------- Brand pill ----------
  ctx.fillStyle = theme.plate;
  ctx.beginPath();
  ctx.roundRect(
    brandPill.x,
    brandPill.y,
    brandPill.w,
    brandPill.h,
    brandPill.w * 0.137, // rx=48 at 1500px
  );
  ctx.fill();

  // ---------- Brand mark (app icon) inside brand ring ----------
  const logoSize = W * 0.028; // 36px at 1500px
  const logoRx = logoSize * 0.306; // 11px at 1500px
  const logoRingR = logoSize * 0.222; // 8px at 1500px
  const logoDotR = logoSize * 0.056; // 2px at 1500px

  // Pink rounded square
  ctx.fillStyle = theme.main;
  ctx.beginPath();
  ctx.roundRect(
    brandRing.cx - logoSize / 2,
    brandRing.cy - logoSize / 2,
    logoSize,
    logoSize,
    logoRx,
  );
  ctx.fill();

  // White ring
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = logoSize * 0.056; // ~2px at 1500px
  ctx.beginPath();
  ctx.arc(brandRing.cx, brandRing.cy, logoRingR, 0, Math.PI * 2);
  ctx.stroke();

  // White centre dot
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(brandRing.cx, brandRing.cy, logoDotR, 0, Math.PI * 2);
  ctx.fill();

  // ---------- Brand wordmark ----------
  ctx.fillStyle = theme.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold ${W * 0.032}px 'Plus Jakarta Sans', sans-serif`;
  ctx.fillText('TabiHiroi', brandText.x, brandText.y);
}

export default composeOverlay;
