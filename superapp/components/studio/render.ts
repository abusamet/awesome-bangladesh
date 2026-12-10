/* Canvas renderer for the Viral Photo Card Studio. Pure drawing: no React, no network. */
import type { FormatKey, TemplateKey } from '@/lib/volunteer';

export type Crop = { zoom: number; dx: number; dy: number };
export type CardText = {
  topLabel: string; name: string; line: string; pledge: string; memberId: string; verified: boolean;
  footer: string; storyCta: string; sticker: string; route: string; locale: 'bn' | 'en';
};

const C = { emerald: '#006A4E', emerald700: '#004D38', crimson: '#F42A41', crimson700: '#C21830', terracotta: '#C45B3B', gold: '#D4A017', paper: '#F8F7F4', ink: '#0F172A' };
const FONT = `'Noto Sans Bengali', 'Inter Variable', system-ui, sans-serif`;
const LATIN = `'Inter Variable', 'Noto Sans Bengali', system-ui, sans-serif`;

export async function loadCardFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all([
    document.fonts.load(`700 64px 'Noto Sans Bengali'`, 'আমি ক্ষ ঞ্জ ন্দ্র'), document.fonts.load(`600 36px 'Noto Sans Bengali'`, 'আমি'),
    document.fonts.load(`400 36px 'Noto Sans Bengali'`, 'আমি'), document.fonts.load(`800 64px 'Inter Variable'`, 'Aa'), document.fonts.load(`500 30px 'Inter Variable'`, 'Aa'),
  ]).catch(() => undefined);
}

type L = { w: number; h: number; label: number; pc: [number, number]; ps: number; name: number; nameSize: number; line: number; lineSize: number; pledgeTop: number; pledgeBottom: number; pledgeSize: number; pledgeW: number; badgeY: number; qr: [number, number, number]; footer: number; footerSize: number };
const LAYOUT: Record<FormatKey, L> = {
  post_1x1: { w: 1080, h: 1080, label: 96, pc: [540, 400], ps: 420, name: 690, nameSize: 64, line: 748, lineSize: 34, pledgeTop: 800, pledgeBottom: 920, pledgeSize: 36, pledgeW: 640, badgeY: 960, qr: [878, 858, 130], footer: 1046, footerSize: 28 },
  story_9x16: { w: 1080, h: 1920, label: 300, pc: [540, 760], ps: 560, name: 1140, nameSize: 76, line: 1210, lineSize: 40, pledgeTop: 1290, pledgeBottom: 1470, pledgeSize: 44, pledgeW: 860, badgeY: 1560, qr: [848, 1500, 160], footer: 1690, footerSize: 34 },
};

function frame(ctx: CanvasRenderingContext2D, t: TemplateKey, cx: number, cy: number, s: number) {
  const r = s / 2;
  ctx.beginPath();
  if (t === 'crimson_viral') ctx.roundRect(cx - r, cy - r, s, s, s * 0.14);
  else if (t === 'golden_bengal') { ctx.moveTo(cx - r, cy + r); ctx.lineTo(cx - r, cy - r * 0.15); ctx.arc(cx, cy - r * 0.15, r, Math.PI, 0); ctx.lineTo(cx + r, cy + r); ctx.closePath(); }
  else ctx.arc(cx, cy, r, 0, Math.PI * 2);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number, family = FONT) {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${family}`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 20);
}

function background(ctx: CanvasRenderingContext2D, t: TemplateKey, l: L) {
  const { w, h } = l;
  if (t === 'emerald_pride') {
    const g = ctx.createRadialGradient(w / 2, h * 0.38, 40, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, C.emerald); g.addColorStop(1, C.emerald700);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.crimson; ctx.beginPath(); ctx.arc(l.pc[0] - l.ps * 0.06, l.pc[1] - l.ps * 0.04, l.ps * 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (t === 'crimson_viral') {
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, C.crimson); g.addColorStop(1, C.crimson700);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.globalAlpha = 0.08; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    const step = 90;
    for (let y = -step; y < h + step; y += step) for (let x = -step; x < w + step; x += step) {
      const ox = (Math.floor(y / step) % 2) * (step / 2);
      ctx.beginPath(); ctx.moveTo(x + ox, y - 30); ctx.lineTo(x + ox + 30, y); ctx.lineTo(x + ox, y + 30); ctx.lineTo(x + ox - 30, y); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + ox, y, 6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    }
    ctx.restore();
  } else if (t === 'golden_bengal') {
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, w, h);
    const base = h - 96;
    ctx.save(); ctx.strokeStyle = C.gold; ctx.globalAlpha = 0.25; ctx.lineWidth = 2;
    for (let y = base + 20; y < h; y += 16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(w * 0.3, y - 10, w * 0.7, y + 10, w, y); ctx.stroke(); }
    ctx.globalAlpha = 0.3; ctx.lineWidth = 3;
    for (let x = 40; x < w; x += 46) { const y = base + 30; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 8, y - 30, x - 16, y - 44); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6, y - 34, x + 14, y - 40); ctx.stroke(); }
    ctx.restore();
    // Boat on the river line, bottom-left.
    ctx.save(); ctx.strokeStyle = C.terracotta; ctx.lineWidth = 3; ctx.globalAlpha = 0.7; const bx = 150, by = h - 34;
    ctx.beginPath(); ctx.moveTo(bx - 50, by - 6); ctx.quadraticCurveTo(bx, by + 16, bx + 50, by - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 46); ctx.lineTo(bx + 30, by - 12); ctx.closePath(); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = C.gold; ctx.lineWidth = 6; ctx.strokeRect(28, 28, w - 56, h - 56);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, C.ink); g.addColorStop(1, '#1E293B');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (const [x, y, col] of [[w * 0.15, h * 0.2, 'rgba(0,106,78,.55)'], [w * 0.85, h * 0.55, 'rgba(244,42,65,.45)']] as const) {
      const r = ctx.createRadialGradient(x, y, 0, x, y, w * 0.55); r.addColorStop(0, col); r.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = r; ctx.fillRect(0, 0, w, h);
    }
  }
}

export function drawCard(canvas: HTMLCanvasElement, opts: { template: TemplateKey; format: FormatKey; text: CardText; photo: CanvasImageSource | null; photoSize?: [number, number]; crop: Crop; qr: CanvasImageSource | null }) {
  const l = LAYOUT[opts.format];
  canvas.width = l.w; canvas.height = l.h;
  const ctx = canvas.getContext('2d')!;
  const { template: t, text } = opts;
  const dark = t !== 'golden_bengal';
  const fg = dark ? '#fff' : C.ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  background(ctx, t, l);

  // Global Bridge: dotted arc from the volunteer's city to Bangladesh.
  if (t === 'global_bridge') {
    const y0 = l.label + 70, x0 = 150, x1 = l.w - 150;
    ctx.save(); ctx.setLineDash([4, 14]); ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.beginPath(); ctx.moveTo(x0, y0 + 60); ctx.quadraticCurveTo(l.w / 2, y0 - 40, x1, y0 + 60); ctx.stroke(); ctx.restore();
    for (const [x, col] of [[x0, C.emerald], [x1, C.crimson]] as const) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y0 + 60, 12, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.85)'; fitText(ctx, text.route, 600, 30, l.w - 200); ctx.fillText(text.route, l.w / 2, y0 + 110);
  }

  // Top label
  ctx.fillStyle = t === 'golden_bengal' ? C.terracotta : 'rgba(255,255,255,.92)';
  fitText(ctx, text.topLabel, 700, opts.format === 'story_9x16' ? 40 : 34, l.w - 160);
  ctx.fillText(text.topLabel, l.w / 2, l.label);

  // Portrait
  const [cx, cy] = l.pc, s = l.ps;
  ctx.save(); frame(ctx, t, cx, cy, s); ctx.clip();
  if (opts.photo && opts.photoSize) {
    const [iw, ih] = opts.photoSize;
    const sc = (s / Math.min(iw, ih)) * opts.crop.zoom;
    const dw = iw * sc, dh = ih * sc;
    ctx.drawImage(opts.photo, cx - dw / 2 + opts.crop.dx * s, cy - dh / 2 + opts.crop.dy * s, dw, dh);
  } else {
    ctx.fillStyle = t === 'golden_bengal' ? '#EFE6D2' : t === 'emerald_pride' ? C.emerald700 : 'rgba(255,255,255,.14)'; ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
    ctx.fillStyle = fg; ctx.font = `800 ${s * 0.36}px ${FONT}`; ctx.textBaseline = 'middle';
    ctx.fillText(Array.from(text.name.trim())[0]?.toUpperCase() ?? '★', cx, cy + s * 0.02); ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
  ctx.save(); frame(ctx, t, cx, cy, s);
  ctx.lineWidth = t === 'golden_bengal' ? 14 : t === 'crimson_viral' ? 10 : 8;
  ctx.strokeStyle = t === 'emerald_pride' ? C.gold : t === 'golden_bengal' ? C.terracotta : t === 'crimson_viral' ? '#fff' : C.emerald; ctx.stroke(); ctx.restore();

  if (t === 'crimson_viral') {
    ctx.save(); ctx.translate(cx + s * 0.42, cy - s * 0.38); ctx.rotate((-6 * Math.PI) / 180);
    ctx.font = `900 ${opts.format === 'story_9x16' ? 46 : 38}px ${FONT}`;
    const tw = ctx.measureText(text.sticker).width + 48, th = opts.format === 'story_9x16' ? 76 : 64;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-tw / 2, -th / 2, tw, th, 16); ctx.fill();
    ctx.fillStyle = C.crimson700; ctx.textBaseline = 'middle'; ctx.fillText(text.sticker, 0, 4); ctx.restore();
  }

  // Name, squad line, pledge
  ctx.fillStyle = fg; fitText(ctx, text.name, t === 'crimson_viral' ? 900 : 800, l.nameSize, l.w - 160); ctx.fillText(text.name, l.w / 2, l.name);
  ctx.fillStyle = t === 'golden_bengal' ? C.terracotta : 'rgba(255,255,255,.88)'; fitText(ctx, text.line, 600, l.lineSize, l.w - 160); ctx.fillText(text.line, l.w / 2, l.line);
  if (text.pledge) {
    let size = l.pledgeSize, lines: string[] = [];
    for (; size >= 26; size -= 2) {
      ctx.font = `italic 400 ${size}px ${FONT}`;
      lines = wrap(ctx, `“${text.pledge}”`, l.pledgeW);
      if (lines.length <= 3 && lines.length * size * 1.35 <= l.pledgeBottom - l.pledgeTop + size) break;
    }
    lines = lines.slice(0, 3);
    ctx.fillStyle = dark ? 'rgba(255,255,255,.92)' : C.ink;
    lines.forEach((ln, i) => ctx.fillText(ln, l.w / 2, l.pledgeTop + size + i * size * 1.35));
  }

  // Member ID pill
  ctx.font = `700 ${opts.format === 'story_9x16' ? 34 : 30}px ${LATIN}`;
  const id = `${text.verified ? '✓ ' : ''}${text.memberId}`;
  const pw = ctx.measureText(id).width + 48, ph = opts.format === 'story_9x16' ? 64 : 56;
  ctx.fillStyle = t === 'emerald_pride' ? C.gold : t === 'global_bridge' ? C.emerald : t === 'golden_bengal' ? C.ink : '#fff';
  ctx.beginPath(); ctx.roundRect(72, l.badgeY - ph / 2, pw, ph, ph / 2); ctx.fill();
  ctx.fillStyle = t === 'crimson_viral' ? C.crimson700 : t === 'emerald_pride' ? C.ink : '#fff';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(id, 96, l.badgeY + 2); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';

  // QR code on a white tile
  if (opts.qr) {
    const [qx, qy, qs] = l.qr;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(qx - 8, qy - 8, qs + 16, qs + 16, 14); ctx.fill();
    ctx.drawImage(opts.qr, qx, qy, qs, qs);
  }

  // Footer
  ctx.fillStyle = dark ? '#fff' : C.emerald; ctx.font = `800 ${l.footerSize}px ${LATIN}`; ctx.fillText(text.footer, l.w / 2, l.footer);
  if (opts.format === 'story_9x16') { ctx.fillStyle = dark ? 'rgba(255,255,255,.75)' : C.ink; fitText(ctx, text.storyCta, 500, 28, l.w - 160); ctx.fillText(text.storyCta, l.w / 2, l.footer + 60); }
}
