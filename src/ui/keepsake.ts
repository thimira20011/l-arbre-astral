/**
 * Editorial Keepsake Holiday Card compositor for "L'Arbre Astral".
 * Composites a captured 3D WebGL scene frame onto a high-resolution 1600×1000
 * Parisian luxury holiday keepsake card with double gilt borders and serif typography.
 */

export interface KeepsakeCardOptions {
  paletteName: string;
  wish?: string;
  from?: string;
}

const CARD_WIDTH = 1600;
const CARD_HEIGHT = 1000;
const FALLBACK_WISH = 'Wishing You Wonder & Light · Holiday 2026';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode scene snapshot image.'));
    img.src = src;
  });
}

async function waitForFonts(): Promise<void> {
  if (!document.fonts?.ready) {
    return;
  }
  await Promise.race([
    document.fonts.ready.catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
  ]);
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fillStyle: string,
): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  align: 'left' | 'center' | 'right' = 'left',
): void {
  const chars = Array.from(text);
  if (chars.length === 0) {
    return;
  }

  let totalWidth = 0;
  const widths = chars.map((ch) => {
    const w = ctx.measureText(ch).width;
    totalWidth += w;
    return w;
  });
  totalWidth += tracking * Math.max(0, chars.length - 1);

  let cursorX = x;
  if (align === 'center') {
    cursorX = x - totalWidth / 2;
  } else if (align === 'right') {
    cursorX = x - totalWidth;
  }

  ctx.save();
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursorX, y);
    cursorX += widths[i] + tracking;
  }
  ctx.restore();
}

function wrapSerifLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        current = rest;
        break;
      }
    }
  }
  lines.push(current);

  if (lines.length > maxLines) {
    lines.length = maxLines;
  }

  // Ellipsize last line cleanly only if it still overflows maxWidth
  const lastIdx = lines.length - 1;
  let last = lines[lastIdx];
  while (last.length > 4 && ctx.measureText(last).width > maxWidth) {
    last = `${last.slice(0, -2).trimEnd()}…`;
  }
  lines[lastIdx] = last;

  return lines;
}

export async function composeKeepsakeCard(
  sceneDataUrl: string,
  opts: KeepsakeCardOptions,
): Promise<string> {
  await waitForFonts();
  const sceneImg = await loadImage(sceneDataUrl);

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return sceneDataUrl;
  }

  // 1. Deep obsidian base
  ctx.fillStyle = '#05070e';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // 2. Draw captured 3D WebGL scene cleanly (landscape cover; portrait feathered showcase)
  const imgW = Math.max(1, sceneImg.naturalWidth || sceneImg.width);
  const imgH = Math.max(1, sceneImg.naturalHeight || sceneImg.height);
  const imgAspect = imgW / imgH;

  if (imgAspect >= 1.15) {
    const scale = Math.max(CARD_WIDTH / imgW, CARD_HEIGHT / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const dx = (CARD_WIDTH - drawW) / 2;
    const dy = (CARD_HEIGHT - drawH) / 2;
    ctx.drawImage(sceneImg, dx, dy, drawW, drawH);
  } else {
    // Portrait viewport capture: soft dark zoomed backdrop + sharp full-height centered tree
    ctx.save();
    ctx.filter = 'blur(26px) brightness(0.45)';
    const bgScale = Math.max(CARD_WIDTH / imgW, CARD_HEIGHT / imgH) * 1.06;
    const bgW = imgW * bgScale;
    const bgH = imgH * bgScale;
    ctx.drawImage(
      sceneImg,
      (CARD_WIDTH - bgW) / 2,
      (CARD_HEIGHT - bgH) / 2,
      bgW,
      bgH,
    );
    ctx.restore();

    const fgScale = CARD_HEIGHT / imgH;
    const fgW = imgW * fgScale;
    const fgH = imgH * fgScale;
    const fgX = (CARD_WIDTH - fgW) / 2;
    ctx.drawImage(sceneImg, fgX, 0, fgW, fgH);

    // Smooth horizontal edge feathering into obsidian margins
    const featherLeft = ctx.createLinearGradient(fgX - 10, 0, fgX + 110, 0);
    featherLeft.addColorStop(0, 'rgba(5, 7, 14, 0.92)');
    featherLeft.addColorStop(1, 'rgba(5, 7, 14, 0)');
    ctx.fillStyle = featherLeft;
    ctx.fillRect(fgX - 10, 0, 120, CARD_HEIGHT);

    const featherRight = ctx.createLinearGradient(
      fgX + fgW - 110,
      0,
      fgX + fgW + 10,
      0,
    );
    featherRight.addColorStop(0, 'rgba(5, 7, 14, 0)');
    featherRight.addColorStop(1, 'rgba(5, 7, 14, 0.92)');
    ctx.fillStyle = featherRight;
    ctx.fillRect(fgX + fgW - 110, 0, 120, CARD_HEIGHT);
  }

  // 3. Soft luxury editorial vignette & lower legibility veil
  const radialVignette = ctx.createRadialGradient(
    CARD_WIDTH * 0.5,
    CARD_HEIGHT * 0.45,
    CARD_HEIGHT * 0.34,
    CARD_WIDTH * 0.5,
    CARD_HEIGHT * 0.5,
    CARD_WIDTH * 0.66,
  );
  radialVignette.addColorStop(0, 'rgba(5, 7, 14, 0)');
  radialVignette.addColorStop(0.7, 'rgba(5, 7, 14, 0.22)');
  radialVignette.addColorStop(1, 'rgba(4, 6, 13, 0.68)');
  ctx.fillStyle = radialVignette;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const bottomVeil = ctx.createLinearGradient(0, CARD_HEIGHT * 0.64, 0, CARD_HEIGHT);
  bottomVeil.addColorStop(0, 'rgba(5, 7, 14, 0)');
  bottomVeil.addColorStop(0.55, 'rgba(5, 7, 14, 0.42)');
  bottomVeil.addColorStop(1, 'rgba(5, 7, 14, 0.84)');
  ctx.fillStyle = bottomVeil;
  ctx.fillRect(0, CARD_HEIGHT * 0.64, CARD_WIDTH, CARD_HEIGHT * 0.36);

  const topLeftVeil = ctx.createRadialGradient(140, 100, 20, 220, 120, 440);
  topLeftVeil.addColorStop(0, 'rgba(5, 7, 14, 0.54)');
  topLeftVeil.addColorStop(1, 'rgba(5, 7, 14, 0)');
  ctx.fillStyle = topLeftVeil;
  ctx.fillRect(0, 0, 680, 320);

  // 4. Double hairline champagne-gold border + delicate corner star ticks
  const outerInset = 28;
  const innerInset = 37;

  ctx.save();
  ctx.strokeStyle = 'rgba(235, 210, 156, 0.48)';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(
    outerInset + 0.5,
    outerInset + 0.5,
    CARD_WIDTH - outerInset * 2 - 1,
    CARD_HEIGHT - outerInset * 2 - 1,
  );

  ctx.strokeStyle = 'rgba(235, 210, 156, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    innerInset + 0.5,
    innerInset + 0.5,
    CARD_WIDTH - innerInset * 2 - 1,
    CARD_HEIGHT - innerInset * 2 - 1,
  );

  const cornerOffset = innerInset + 14;
  const corners: Array<[number, number]> = [
    [cornerOffset, cornerOffset],
    [CARD_WIDTH - cornerOffset, cornerOffset],
    [cornerOffset, CARD_HEIGHT - cornerOffset],
    [CARD_WIDTH - cornerOffset, CARD_HEIGHT - cornerOffset],
  ];
  for (const [cx, cy] of corners) {
    drawFourPointStar(ctx, cx, cy, 5.5, 1.5, 'rgba(243, 223, 174, 0.78)');
  }
  ctx.restore();

  // 5. Top-left Parisian Editorial Masthead
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.font = "500 13px 'Plus Jakarta Sans', -apple-system, sans-serif";
  ctx.fillStyle = 'rgba(235, 210, 156, 0.88)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 12;
  drawTrackedText(ctx, 'MAISON ASTRALE · NOËL 2026', 74, 92, 4.2, 'left');

  ctx.font = "italic 500 50px 'Cormorant Garamond', Georgia, serif";
  ctx.fillStyle = '#f8f3e9';
  ctx.shadowBlur = 22;
  ctx.fillText("L'Arbre Astral", 72, 146);
  ctx.restore();

  // 6. Bottom-center Holiday Wish Quote, Signature & Palette Colophon
  const rawWish = opts.wish?.trim();
  const rawFrom = opts.from?.trim();
  const displayQuote = rawWish ? `“${rawWish}”` : FALLBACK_WISH;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Delicate hairline gold ornament with centered 4-point star
  const ruleY = rawFrom ? 830 : 848;
  const ruleHalf = 132;
  const ruleGrad = ctx.createLinearGradient(
    CARD_WIDTH / 2 - ruleHalf,
    ruleY,
    CARD_WIDTH / 2 + ruleHalf,
    ruleY,
  );
  ruleGrad.addColorStop(0, 'rgba(235, 210, 156, 0)');
  ruleGrad.addColorStop(0.38, 'rgba(235, 210, 156, 0.5)');
  ruleGrad.addColorStop(0.5, 'rgba(235, 210, 156, 0.12)');
  ruleGrad.addColorStop(0.62, 'rgba(235, 210, 156, 0.5)');
  ruleGrad.addColorStop(1, 'rgba(235, 210, 156, 0)');
  ctx.strokeStyle = ruleGrad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(CARD_WIDTH / 2 - ruleHalf, ruleY);
  ctx.lineTo(CARD_WIDTH / 2 - 16, ruleY);
  ctx.moveTo(CARD_WIDTH / 2 + 16, ruleY);
  ctx.lineTo(CARD_WIDTH / 2 + ruleHalf, ruleY);
  ctx.stroke();
  drawFourPointStar(ctx, CARD_WIDTH / 2, ruleY, 6.2, 1.7, '#f3dfae');

  // Italic serif wish quote
  ctx.font = "italic 500 35px 'Cormorant Garamond', Georgia, serif";
  ctx.fillStyle = '#fcf8ef';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 18;
  const lines = wrapSerifLines(ctx, displayQuote, 1080, 2);
  const lineHeight = 42;
  let quoteY = ruleY + (lines.length === 1 ? 46 : 38);
  for (const line of lines) {
    ctx.fillText(line, CARD_WIDTH / 2, quoteY);
    quoteY += lineHeight;
  }

  // Optional sender attribution
  if (rawFrom) {
    ctx.font = "400 15px 'Plus Jakarta Sans', -apple-system, sans-serif";
    ctx.fillStyle = '#ebd29c';
    ctx.shadowBlur = 12;
    drawTrackedText(
      ctx,
      `— ${rawFrom.toUpperCase()}`,
      CARD_WIDTH / 2,
      quoteY - 4,
      3.1,
      'center',
    );
  }

  // Subtle palette colophon tucked cleanly along bottom hairline
  const paletteLabel = opts.paletteName.trim() || 'Royal Jewel Gala';
  ctx.font = "400 11px 'JetBrains Mono', ui-monospace, monospace";
  ctx.fillStyle = 'rgba(245, 240, 230, 0.54)';
  ctx.shadowBlur = 8;
  drawTrackedText(
    ctx,
    `${paletteLabel.toUpperCase()}  ·  EDITION MMXXVI`,
    CARD_WIDTH / 2,
    944,
    2.4,
    'center',
  );
  ctx.restore();

  return canvas.toDataURL('image/png');
}
