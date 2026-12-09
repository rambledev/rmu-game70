import { GAMES_NAME, scoreText, type ResultSnapshot } from "@/lib/competition/result-snapshot";
import { formatThaiDate } from "@/lib/labels";

/**
 * Draws the Match Result poster on a canvas (browser only). The browser does the
 * Thai text shaping, and the same drawing is both the preview and the saved file.
 */

const NAVY = "#0a1a3f";
const NAVY_2 = "#14306b";
const GREEN = "#1f8a4c";
const GOLD = "#f2c14e";
const WHITE = "#ffffff";
const MUTED = "rgba(255,255,255,0.75)";

export interface GraphicInput {
  snapshot: ResultSnapshot;
  headline: string | null;
  photo: HTMLImageElement | null;
  logo: HTMLImageElement | null;
  fontFamily: string;
}

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      if (process.env.NODE_ENV === "development") console.warn("[drawResultGraphic][loadImage] failed", { src });
      resolve(null);
    };
    img.src = src;
  });
}

function font(ctx: CanvasRenderingContext2D, family: string, weight: number, px: number, italic = false) {
  ctx.font = `${italic ? "italic " : ""}${weight} ${Math.round(px)}px ${family}`;
}

/** Shrinks the font until the text fits maxWidth, then draws it. */
function fitText(ctx: CanvasRenderingContext2D, family: string, text: string, x: number, y: number, maxWidth: number, weight: number, px: number, italic = false) {
  let size = px;
  font(ctx, family, weight, size, italic);
  while (size > 10 && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    font(ctx, family, weight, size, italic);
  }
  ctx.fillText(text, x, y);
  return size;
}

/** Word-wraps Thai/English (Thai has no spaces, so break by measured characters when needed). */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of Array.from(text)) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line);
      line = ch.trimStart();
      if (lines.length === maxLines) break;
    } else line += ch;
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && lines.join("").length < text.length) lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  return lines;
}

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const r = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / r;
  const sh = h / r;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 3, sw, sh, x, y, w, h);
}

/** Default artwork when no photo was uploaded: event colours and a faded logo. */
function defaultArt(ctx: CanvasRenderingContext2D, logo: HTMLImageElement | null, x: number, y: number, w: number, h: number) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, GREEN);
  g.addColorStop(1, NAVY_2);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = "rgba(242,193,78,0.18)";
  ctx.lineWidth = Math.max(w, h) * 0.03;
  for (let i = -4; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * w * 0.18, y + h);
    ctx.lineTo(x + i * w * 0.18 + h, y);
    ctx.stroke();
  }
  if (logo) {
    const s = Math.min(w, h) * 0.75;
    ctx.globalAlpha = 0.16;
    ctx.drawImage(logo, x + (w - s) / 2, y + (h - s) / 2, s, s);
  }
  ctx.restore();
}

function monogram(ctx: CanvasRenderingContext2D, family: string, label: string, cx: number, cy: number, r: number, winner: boolean) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.lineWidth = r * (winner ? 0.14 : 0.06);
  ctx.strokeStyle = winner ? GOLD : "rgba(255,255,255,0.5)";
  ctx.stroke();
  ctx.fillStyle = NAVY;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fitText(ctx, family, label, cx, cy, r * 1.6, 800, r * 0.62);
}

export function drawResultGraphic(canvas: HTMLCanvasElement, w: number, h: number, input: GraphicInput) {
  const { snapshot: s, photo, logo, fontFamily: ff, headline } = input;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const k = Math.min(w, h) / 1080; // type scale
  const landscape = w > h;
  ctx.textBaseline = "alphabetic";

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, NAVY_2);
  bg.addColorStop(1, NAVY);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Main photo area + fade into the navy panel
  const photoBox = landscape ? { x: 0, y: 0, w: w * 0.56, h } : { x: 0, y: 0, w, h: h * (h > w ? 0.52 : 0.42) };
  if (photo) cover(ctx, photo, photoBox.x, photoBox.y, photoBox.w, photoBox.h);
  else defaultArt(ctx, logo, photoBox.x, photoBox.y, photoBox.w, photoBox.h);
  const fade = landscape
    ? ctx.createLinearGradient(photoBox.w * 0.7, 0, photoBox.w, 0)
    : ctx.createLinearGradient(0, photoBox.h * 0.6, 0, photoBox.h);
  fade.addColorStop(0, "rgba(10,26,63,0)");
  fade.addColorStop(1, landscape ? NAVY_2 : "rgba(13,35,80,1)");
  ctx.fillStyle = fade;
  ctx.fillRect(photoBox.x, photoBox.y, photoBox.w, photoBox.h);

  // Header on the photo: event logo + games name
  const pad = 44 * k;
  const logoSize = 92 * k;
  ctx.save();
  ctx.fillStyle = "rgba(10,26,63,0.55)";
  ctx.beginPath();
  ctx.roundRect(pad - 10 * k, pad - 10 * k, logoSize + 400 * k, logoSize + 20 * k, 20 * k);
  ctx.fill();
  ctx.restore();
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(pad + logoSize / 2, pad + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
    ctx.fillStyle = WHITE;
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logo, pad, pad, logoSize, logoSize);
    ctx.restore();
  }
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  font(ctx, ff, 800, 34 * k);
  ctx.fillText(GAMES_NAME, pad + logoSize + 18 * k, pad + logoSize * 0.48);
  ctx.fillStyle = WHITE;
  font(ctx, ff, 500, 22 * k);
  ctx.fillText("ตักสิลาเกมส์ ครั้งที่ 70", pad + logoSize + 18 * k, pad + logoSize * 0.86);

  // Result panel
  const panel = landscape ? { x: w * 0.53, y: 0, w: w * 0.47, h } : { x: 0, y: photoBox.h * 0.9, w, h: h - photoBox.h * 0.9 };
  const cx = panel.x + panel.w / 2;
  const inner = panel.w - pad * 2;
  let y = panel.y + (landscape ? 150 * k : 70 * k);
  ctx.textAlign = "center";

  ctx.fillStyle = WHITE;
  fitText(ctx, ff, "MATCH RESULT", cx, y, inner, 900, 92 * k, true);
  y += 54 * k;
  ctx.fillStyle = GOLD;
  fitText(ctx, ff, `${s.sport} · ${s.event}`, cx, y, inner, 700, 40 * k);
  y += 40 * k;
  ctx.fillStyle = MUTED;
  fitText(ctx, ff, [s.stage, s.round, s.matchNo ? `คู่ที่ ${s.matchNo}` : null].filter(Boolean).join(" · "), cx, y, inner, 500, 28 * k);
  y += 30 * k;

  const t = scoreText(s);
  if (s.kind === "MATCH" && s.home && s.away) {
    const r = 70 * k;
    const sideX = Math.min(inner * 0.36, 300 * k);
    const cy = y + r + 12 * k;
    monogram(ctx, ff, s.home.shortName, cx - sideX, cy, r, s.winner === "HOME");
    monogram(ctx, ff, s.away.shortName, cx + sideX, cy, r, s.winner === "AWAY");
    ctx.textBaseline = "alphabetic";
    // big score
    ctx.fillStyle = WHITE;
    fitText(ctx, ff, t.main ?? "", cx, cy + 50 * k, sideX * 2 - r * 2.4, 800, 140 * k);
    if (t.mainCaption) {
      ctx.fillStyle = MUTED;
      fitText(ctx, ff, t.mainCaption, cx, cy + 84 * k, sideX * 2 - r * 2.2, 500, 22 * k);
    }
    // names (+ athletes for singles/doubles)
    let ny = cy + r + 40 * k;
    for (const [sd, x] of [[s.home, cx - sideX], [s.away, cx + sideX]] as const) {
      ctx.fillStyle = WHITE;
      font(ctx, ff, 700, 26 * k);
      const lines = wrap(ctx, sd.nameTh, sideX * 1.15, 2);
      lines.forEach((l, i) => ctx.fillText(l, x, ny + i * 30 * k));
      if (sd.athletes.length) {
        ctx.fillStyle = MUTED;
        font(ctx, ff, 400, 20 * k);
        sd.athletes.forEach((a, i) => fitText(ctx, ff, a, x, ny + lines.length * 30 * k + i * 24 * k, sideX * 1.15, 400, 20 * k));
      }
    }
    ny += 30 * k * 2 + (s.home.athletes.length || s.away.athletes.length ? 50 * k : 0);
    y = ny + 16 * k;

    // set / game / frame scores or penalties
    if (t.details.length) {
      font(ctx, ff, 600, 24 * k);
      const chips = t.details.map((d) => `${d.label}  ${d.value}`);
      const gap = 12 * k;
      const widths = chips.map((c) => ctx.measureText(c).width + 32 * k);
      const rows: number[][] = [[]];
      let rowW = 0;
      widths.forEach((cw, i) => {
        if (rowW + cw > inner && rows[rows.length - 1].length) {
          rows.push([]);
          rowW = 0;
        }
        rows[rows.length - 1].push(i);
        rowW += cw + gap;
      });
      for (const row of rows) {
        const total = row.reduce((a, i) => a + widths[i], 0) + gap * (row.length - 1);
        let x = cx - total / 2;
        for (const i of row) {
          ctx.fillStyle = "rgba(255,255,255,0.12)";
          ctx.beginPath();
          ctx.roundRect(x, y - 30 * k, widths[i], 42 * k, 21 * k);
          ctx.fill();
          ctx.fillStyle = WHITE;
          ctx.textAlign = "center";
          ctx.fillText(chips[i], x + widths[i] / 2, y);
          x += widths[i] + gap;
        }
        y += 52 * k;
      }
    }
  } else if (s.kind === "RANKING") {
    const rows = (s.ranking ?? []).filter((x) => x.rank !== null).slice(0, landscape ? 8 : 5);
    y += 30 * k;
    for (const row of rows) {
      const top = row.rank === 1;
      ctx.fillStyle = top ? "rgba(242,193,78,0.22)" : "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.roundRect(panel.x + pad, y - 34 * k, inner, 50 * k, 12 * k);
      ctx.fill();
      ctx.textAlign = "left";
      ctx.fillStyle = top ? GOLD : WHITE;
      font(ctx, ff, 800, 30 * k);
      ctx.fillText(String(row.rank), panel.x + pad + 18 * k, y);
      fitText(ctx, ff, `${row.shortName}  ${row.nameTh}`, panel.x + pad + 80 * k, y, inner - 260 * k, 600, 28 * k);
      ctx.textAlign = "right";
      font(ctx, ff, 800, 30 * k);
      ctx.fillText(row.score ?? "-", panel.x + pad + inner - 18 * k, y);
      y += 60 * k;
    }
    ctx.textAlign = "center";
    y += 6 * k;
  }

  ctx.fillStyle = GOLD;
  fitText(ctx, ff, t.outcome, cx, y + 8 * k, inner, 800, 36 * k);
  y += 46 * k;
  if (headline) {
    ctx.fillStyle = WHITE;
    fitText(ctx, ff, headline, cx, y, inner, 500, 26 * k, true);
  }

  // Footer: date / venue + colour bar
  const footY = h - 40 * k;
  ctx.fillStyle = MUTED;
  ctx.textAlign = "center";
  const when = s.scheduledAt ? formatThaiDate(s.scheduledAt, true) : null;
  fitText(ctx, ff, [when, s.venue].filter(Boolean).join(" · ") || "ผลการแข่งขันอย่างเป็นทางการ", cx, footY - 12 * k, inner, 500, 22 * k);
  const bar = ctx.createLinearGradient(0, 0, w, 0);
  bar.addColorStop(0, GREEN);
  bar.addColorStop(0.6, GOLD);
  bar.addColorStop(1, GREEN);
  ctx.fillStyle = bar;
  ctx.fillRect(0, h - 14 * k, w, 14 * k);
}
