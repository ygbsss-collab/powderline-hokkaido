// MY RIDE SNS share card (2026-12-07): one 1080 x 1920 (9:16) PNG drawn on the device with Canvas 2D.
// Background = the activity's own photo (edit Blob), else a drawn mountain silhouette. Only stored values are shown:
// a missing value is left out (or shown as "—"), never made up. The GPS track is drawn from recorded coordinates
// directly (no map capture), turned so the higher ground is at the top (map-auto-bearing.js). Gaps are joined only
// in this card's drawing; stored tracks and analysis stay untouched. The profile uses the detail charts' series.
import * as V from '../dist/ride-activity-view.mjs';

export const CARD_W = 1080, CARD_H = 1920;
const PAD = 64;
const FONT = "Inter, 'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', system-ui, sans-serif";
const ICON = "'Material Symbols Outlined'";
const CYAN = '#38BDF8', INK = '#F8FAFC', MUTED = 'rgba(226, 232, 240, 0.78)', LINE = 'rgba(148, 163, 184, 0.28)';
const LOGO_URL = './assets/powderline-logo.png';

const font = (size, weight = 400, style = '') => `${style ? `${style} ` : ''}${weight} ${size}px ${FONT}`;
// Canvas text is not in the DOM, so the shared i18n module (dist/i18n.js) translates it here; Korean mode = unchanged.
const tr = text => globalThis.PowderlineI18n?.tr ? globalThis.PowderlineI18n.tr(text) : text;
const trIn = (context, text) => globalThis.PowderlineI18n?.trIn ? globalThis.PowderlineI18n.trIn(context, text) : text; // card labels / units

// Fonts and the logo are loaded once and reused (MY RIDE preloads them when it opens). A card never waits for a font
// longer than FONT_WAIT_MS: if one is still loading (slow / offline network) the card is drawn with the fallback font.
const FONT_WAIT_MS = 1500;
let fontsPromise = null, logoPromise = null;
function loadFonts() {
  if (typeof document === 'undefined' || !document.fonts?.load) return Promise.resolve();
  const wanted = [font(40, 400), font(40, 600), font(40, 700), font(120, 700, 'italic'), `48px ${ICON}`];
  fontsPromise ||= Promise.all(wanted.map(f => document.fonts.load(f, 'POWDERLINE 0123 가나').catch(() => null)));
  return fontsPromise;
}
const within = (promise, ms) => Promise.race([promise, new Promise(resolve => setTimeout(resolve, ms))]);
function loadLogo() {
  logoPromise ||= loadImage(LOGO_URL).then(bitmap => { if (!bitmap) logoPromise = null; return bitmap; }); // a failed load is tried again next time
  return logoPromise;
}
export function preloadShareCardAssets() { void loadFonts(); void loadLogo(); }

async function loadImage(source) {
  try {
    if (source instanceof Blob) return await createImageBitmap(source);
    const response = await fetch(source);
    if (!response.ok) return null;
    return await createImageBitmap(await response.blob());
  } catch { return null; }
}

// ---- text helpers ----
function ellipsize(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}
// Word wrap with a per-character fallback (Korean words / long tokens); the last allowed line is ellipsized.
function wrap(ctx, text, maxWidth, maxLines) {
  const out = [];
  for (const paragraph of String(text).split('\n')) {
    let line = '';
    for (const token of paragraph.split(/(\s+)/)) {
      const next = line + token;
      if (ctx.measureText(next).width <= maxWidth) { line = next; continue; }
      if (line.trim()) out.push(line.trim());
      line = token.trimStart();
      while (ctx.measureText(line).width > maxWidth) { // a token longer than the line: break by characters
        let cut = line.length;
        while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) cut--;
        out.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    if (line.trim()) out.push(line.trim());
  }
  if (out.length > maxLines) { // more text than fits: the last shown line ends with an ellipsis
    let last = out[maxLines - 1];
    out.length = maxLines;
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    out[maxLines - 1] = `${last.trimEnd()}…`;
  }
  return out;
}
// Largest font size (down to min) at which text fits maxWidth.
function fitSize(ctx, text, maxWidth, size, min, weight, style) {
  for (let s = size; s >= min; s -= 2) { ctx.font = font(s, weight, style); if (ctx.measureText(text).width <= maxWidth) return s; }
  return min;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function icon(ctx, name, x, y, size, color) {
  ctx.save(); ctx.font = `${size}px ${ICON}`; ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(name, x, y); ctx.restore();
}

// ---- values (stored only) ----
const n0 = v => (v == null || !Number.isFinite(Number(v)) ? null : v);
function hm(ms) {
  if (n0(ms) == null) return null;
  const m = Math.round(ms / 60000);
  return m >= 60 ? [[String(Math.floor(m / 60)), 'h'], [String(m % 60).padStart(2, '0'), 'min']] : [[String(m), 'min']];
}
// ---- backgrounds ----
function seeded(seedText) {
  let h = 2166136261;
  for (const c of String(seedText)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}
function ridge(ctx, rand, base, amp, step, fill, snow) {
  const pts = [];
  let y = base - amp * rand();
  for (let x = -40; x <= CARD_W + 40; x += step) { y = Math.min(base, Math.max(base - amp, y + (rand() - 0.5) * amp * 0.9)); pts.push([x, y]); }
  ctx.beginPath(); ctx.moveTo(-40, CARD_H);
  for (const [x, py] of pts) ctx.lineTo(x, py);
  ctx.lineTo(CARD_W + 40, CARD_H); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (snow) { // light snow caps along the crest
    ctx.save(); ctx.clip();
    const g = ctx.createLinearGradient(0, base - amp, 0, base - amp * 0.35);
    g.addColorStop(0, 'rgba(226, 238, 250, 0.55)'); g.addColorStop(1, 'rgba(226, 238, 250, 0)');
    ctx.fillStyle = g; ctx.fillRect(0, base - amp, CARD_W, amp); ctx.restore();
  }
}
function defaultBackground(ctx, seed) {
  const sky = ctx.createLinearGradient(0, 0, 0, CARD_H);
  sky.addColorStop(0, '#0B1626'); sky.addColorStop(0.35, '#16324F'); sky.addColorStop(0.62, '#21486D'); sky.addColorStop(1, '#0A1422');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, CARD_W, CARD_H);
  const rand = seeded(seed);
  ridge(ctx, rand, 880, 330, 90, '#2C5277', true);
  ridge(ctx, rand, 1000, 260, 70, '#1E3B58', true);
  ridge(ctx, rand, 1120, 200, 55, '#132A42', false);
}
function photoBackground(ctx, img) {
  const k = Math.max(CARD_W / img.width, CARD_H / img.height);
  const w = img.width * k, h = img.height * k;
  ctx.drawImage(img, (CARD_W - w) / 2, (CARD_H - h) * 0.4, w, h); // slightly above centre: faces / horizon stay visible
}
function overlays(ctx) {
  const top = ctx.createLinearGradient(0, 0, 0, 410);
  top.addColorStop(0, 'rgba(6, 14, 26, 0.68)'); top.addColorStop(0.65, 'rgba(6, 14, 26, 0.18)'); top.addColorStop(1, 'rgba(6, 14, 26, 0)');
  ctx.fillStyle = top; ctx.fillRect(0, 0, CARD_W, 410);
  // bottom: clear above the stats (photo stays visible), dark behind the stats and panels
  const bottom = ctx.createLinearGradient(0, 1080, 0, CARD_H);
  bottom.addColorStop(0, 'rgba(6, 14, 26, 0)'); bottom.addColorStop(0.22, 'rgba(6, 14, 26, 0.62)'); bottom.addColorStop(0.5, 'rgba(6, 14, 26, 0.84)'); bottom.addColorStop(1, 'rgba(6, 14, 26, 0.92)');
  ctx.fillStyle = bottom; ctx.fillRect(0, 1080, CARD_W, CARD_H - 1080);
}
// low ridge strip under the panels only (peaks below FOOTER_TOP, never into the data area)
function footerMountains(ctx) {
  ctx.save();
  ctx.globalAlpha = 0.9;
  const rand = seeded('powderline-footer');
  ridge(ctx, rand, CARD_H, 44, 46, 'rgba(30, 58, 86, 0.75)', true);
  ridge(ctx, rand, CARD_H, 24, 34, 'rgba(10, 20, 34, 0.95)', false);
  ctx.restore();
}

// ---- GPS track (one display-only line through recorded fixes; higher ground up) ----
// Douglas-Peucker on screen coordinates: drops only points closer than `tolerance` px to the simplified line, so the
// drawn shape (and every visible turn) stays the same at the card's resolution. Iterative: no recursion depth limit.
function simplify(points, tolerance) {
  if (points.length <= 2) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  const t2 = tolerance * tolerance;
  while (stack.length) {
    const [first, last] = stack.pop();
    const [ax, ay] = points[first], [bx, by] = points[last];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let worst = -1, worstD = t2;
    for (let i = first + 1; i < last; i++) {
      const [px, py] = points[i];
      let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ax + t * dx - px, ey = ay + t * dy - py, d = ex * ex + ey * ey;
      if (d > worstD) { worstD = d; worst = i; }
    }
    if (worst > 0) { keep[worst] = 1; stack.push([first, worst], [worst, last]); }
  }
  return points.filter((_, i) => keep[i]);
}
const TRACK_TOLERANCE_PX = 0.6;
const SPLIT_KINDS_IGNORED = new Set(['LAP']); // laps are not gaps (same rule as the GPX export)

function drawTrack(ctx, box, activity, bearing) {
  // one sub-path per stored track and per recording break: a gap is never drawn as a line across it
  const runs = [];
  for (const track of activity.tracks || []) {
    const after = new Set((track.breaks || []).filter(b => !SPLIT_KINDS_IGNORED.has(b?.kind) && Number.isInteger(b?.afterPointIndex)).map(b => b.afterPointIndex));
    let run = [];
    (track.points || []).forEach((p, i) => {
      if (Number.isFinite(p?.lng) && Number.isFinite(p?.lat)) run.push(p);
      if (after.has(i) && run.length) { runs.push(run); run = []; }
    });
    if (run.length) runs.push(run);
  }
  const fixes = runs.flat();
  if (fixes.length < 2) return false;
  const elevated = fixes.filter(p => Number.isFinite(p.elevationM));
  const high = elevated.length ? elevated.reduce((best, p) => p.elevationM > best.elevationM ? p : best) : null;
  const low = elevated.length ? elevated.reduce((best, p) => p.elevationM < best.elevationM ? p : best) : null;
  let lat0 = 0, lng0 = 0;
  for (const p of fixes) { lat0 += p.lat; lng0 += p.lng; }
  lat0 /= fixes.length; lng0 /= fixes.length;
  const cos = Math.cos(lat0 * Math.PI / 180), b = (bearing || 0) * Math.PI / 180;
  // metres east / north from the centre, then turned so `bearing` (low -> high) points up the card
  const local = p => {
    const x = (p.lng - lng0) * 111320 * cos, y = (p.lat - lat0) * 110540;
    return [x * Math.cos(b) - y * Math.sin(b), x * Math.sin(b) + y * Math.cos(b)];
  };
  const projectedRuns = runs.map(run => run.map(local));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const run of projectedRuns) for (const [x, y] of run) {
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const k = Math.min(box.w / Math.max(maxX - minX, 1), box.h / Math.max(maxY - minY, 1));
  const ox = box.x + (box.w - (maxX - minX) * k) / 2, oy = box.y + (box.h - (maxY - minY) * k) / 2;
  const screenOf = ([x, y]) => [ox + (x - minX) * k, oy + (maxY - y) * k];
  const toScreen = p => screenOf(local(p));
  const paths = projectedRuns.map(run => simplify(run.map(screenOf), TRACK_TOLERANCE_PX));
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const path of paths) {
    path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (path.length === 1) ctx.lineTo(path[0][0] + 0.01, path[0][1]); // a lone fix still shows as a dot
  }
  // glow: translucent strokes widening outwards (same look as the former 18 px shadow, without the costly blur)
  for (const [width, alpha] of [[32, 0.05], [24, 0.09], [16, 0.2]]) { ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`; ctx.lineWidth = width; ctx.stroke(); }
  ctx.strokeStyle = CYAN; ctx.lineWidth = 5; ctx.stroke();
  if (high && low) {
    const marker = (p, fill) => { const [x, y] = toScreen(p); ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0B1626'; ctx.stroke(); };
    marker(low, 'rgba(248, 250, 252, 0.85)');
    if (high !== low) marker(high, CYAN);
  }
  ctx.restore();
  return true;
}

// ---- elevation profile (stored samples joined only in the share card) ----
function profilePieces(series, timeline) {
  const value = (t, inferred) => V.displayValueAt(series, 'elevation', t, {interpolate: inferred});
  return timeline.map(e => {
    const inferred = Boolean(e.gap || e.estimated || !e.measured);
    const samples = inferred ? [] : series.filter(p => p.x > e.t0 && p.x < e.t1 && Number.isFinite(p.elevation));
    const points = [{x: e.t0, y: value(e.t0, inferred)}, ...samples.map(p => ({x: p.x, y: p.elevation})), {x: e.t1, y: value(e.t1, inferred)}]
      .filter(p => Number.isFinite(p.y));
    return {type: e.type, inferred, points};
  }).filter(p => p.points.length > 1);
}
function drawProfile(ctx, box, series, timeline) {
  const pieces = series?.length && timeline?.length ? profilePieces(series, timeline) : [];
  const points = pieces.flatMap(p => p.points).sort((a, b) => a.x - b.x);
  if (points.length < 2) return false;
  const x0 = points[0].x, x1 = points.at(-1).x;
  const ys = points.map(p => p.y);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const step = [50, 100, 200, 250, 500].find(s => (y1 - y0) / s <= 4) || 1000;
  y0 = Math.floor(y0 / step) * step; y1 = Math.ceil(y1 / step) * step;
  if (y1 - y0 < step) y1 = y0 + step;
  const plot = box;
  const X = x => plot.x + (x - x0) / Math.max(x1 - x0, 1) * plot.w, Y = y => plot.y + plot.h - (y - y0) / (y1 - y0) * plot.h;
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)'; ctx.lineWidth = 1;
  for (let v = y0; v <= y1 + 0.1; v += step) {
    const y = Y(v);
    ctx.beginPath(); ctx.moveTo(plot.x, y); ctx.lineTo(plot.x + plot.w, y); ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, plot.y, 0, plot.y + plot.h);
  g.addColorStop(0, 'rgba(56, 189, 248, 0.26)'); g.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
  ctx.beginPath(); ctx.moveTo(X(points[0].x), plot.y + plot.h);
  for (const q of points) ctx.lineTo(X(q.x), Y(q.y));
  ctx.lineTo(X(points.at(-1).x), plot.y + plot.h); ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach((q, i) => (i ? ctx.lineTo(X(q.x), Y(q.y)) : ctx.moveTo(X(q.x), Y(q.y))));
  ctx.strokeStyle = CYAN; ctx.lineWidth = 5; ctx.stroke();
  ctx.restore();
  return true;
}

// ---- card ----
// data: {activity, title, memo, photo (Blob|null), resort ({id, name}|null), series, timeline, extras, bearing}
// timing (optional): filled with the duration in ms of each step (fonts, track, profile, compose); numbers only.
export async function renderShareCard(data, canvas = (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(CARD_W, CARD_H) : Object.assign(document.createElement('canvas'), {width: CARD_W, height: CARD_H})), timing = null) {
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  let mark = now();
  const lap = key => { const t = now(); if (timing) timing[key] = Math.round(t - mark); mark = t; };
  await within(loadFonts(), FONT_WAIT_MS);
  lap('fonts');
  const composeStart = now();
  let trackMs = 0, profileMs = 0;
  const {activity: a, resort} = data;
  const s = a.summary || {};
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'alphabetic';
  const [photo, logo] = await Promise.all([data.photo ? loadImage(data.photo) : null, loadLogo()]);
  if (photo) photoBackground(ctx, photo); else defaultBackground(ctx, a.id);
  overlays(ctx);

  // top: title where the logo was (left), logo top-right; then date + region, memo
  const TOP = 56;
  const LOGO_H = 88;
  let logoW;
  if (logo) { logoW = logo.width / logo.height * LOGO_H; ctx.drawImage(logo, CARD_W - PAD - logoW, TOP, logoW, LOGO_H); }
  else { ctx.font = font(60, 700, 'italic'); logoW = ctx.measureText('POWDERLINE').width; ctx.fillStyle = INK; ctx.fillText('POWDERLINE', CARD_W - PAD - logoW, TOP + 68); }
  ctx.font = font(54, 700);
  const titleLines = wrap(ctx, data.title, CARD_W - PAD * 2 - logoW - 32, 2); // never runs under the logo
  const titleY = TOP + 44;
  ctx.fillStyle = INK; ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'; ctx.shadowBlur = 12;
  titleLines.forEach((line, i) => ctx.fillText(line, PAD, titleY + i * 62));
  ctx.shadowBlur = 0;
  const date = tr(V.dateLabel(a, {weekday: true}));
  const dateY = titleY + (titleLines.length - 1) * 62 + 52;
  ctx.font = font(32, 500); ctx.fillStyle = INK; ctx.fillText(date, PAD, dateY);
  if (resort?.name) {
    const pinX = PAD + ctx.measureText(date).width + 22;
    icon(ctx, 'location_on', pinX, dateY - 11, 33, CYAN);
    ctx.font = font(32, 500); ctx.fillStyle = INK;
    const right = dateY - 36 < TOP + LOGO_H ? CARD_W - PAD - logoW - 32 : CARD_W - PAD; // beside the logo: stop before it
    ctx.fillText(ellipsize(ctx, tr(resort.name), right - pinX - 44), pinX + 41, dateY);
  }
  if (data.memo?.trim()) {
    // memo in blue quotes: “ hangs left of every line, ” follows the last line
    ctx.font = font(32, 400);
    const open = '“', close = '”';
    const qo = ctx.measureText(open).width + 6, qc = ctx.measureText(close).width + 6;
    const lines = wrap(ctx, data.memo.trim(), CARD_W - PAD * 2 - qo - qc, 2);
    const memoY = dateY + 50;
    ctx.fillStyle = CYAN; ctx.fillText(open, PAD, memoY);
    ctx.fillStyle = MUTED;
    lines.forEach((line, i) => ctx.fillText(line, PAD + qo, memoY + i * 42));
    const last = lines.length - 1;
    ctx.fillStyle = CYAN; ctx.fillText(close, PAD + qo + ctx.measureText(lines[last]).width + 6, memoY + last * 42);
  }

  // middle: stats (bottom logo removed: that height goes to the stats and panels)
  const ROW1_H = 134, ROW2_H = 112;
  const panelH = 300, panelBottom = 1862; // ridge strip below stays under ~1876
  const panelY = panelBottom - panelH;
  const row2Y = panelY - 20 - ROW2_H, row1Y = row2Y - 24 - ROW1_H;
  // sizes: icon, label, value (number; unit = 0.46 x), label baseline, icon centre, value baseline (from the row top)
  const BIG = {icon: 48, label: 28, value: 66, labelY: 38, iconY: 66, valueY: 108};
  const SMALL = {icon: 40, label: 25, value: 50, labelY: 33, iconY: 58, valueY: 90};
  const stat = (x, w, top, iconName, label, value, unit, opts = {}) => {
    label = trIn('card', label); unit = unit ? trIn('unit', unit) : unit; if (opts.note) opts = {...opts, note: tr(opts.note)};
    const S = opts.small ? SMALL : BIG;
    const iconSize = S.icon;
    icon(ctx, iconName, x, top + S.iconY, iconSize, INK);
    const tx = x + iconSize + 8;
    ctx.font = font(S.label, 400); ctx.fillStyle = MUTED; ctx.fillText(ellipsize(ctx, label, x + w - tx - 8), tx, top + S.labelY);
    const vy = top + S.valueY;
    const parts = Array.isArray(value) ? value : [[value ?? '—', value == null ? '' : unit]];
    // one size for the whole value (number + unit) that fits this cell: numbers are never cut or run into the next cell
    const room = x + w - tx - 8;
    const widthAt = size => parts.reduce((sum, [v, u]) => {
      ctx.font = font(size, 700, 'italic'); let wv = ctx.measureText(String(v)).width + 8;
      if (u) { ctx.font = font(Math.round(size * 0.46), 400, 'italic'); wv += ctx.measureText(u).width + 12; }
      return sum + wv;
    }, 0);
    let size = S.value;
    while (size > 22 && widthAt(size) > room) size -= 2;
    let vx = tx;
    for (const [v, u] of parts) {
      ctx.font = font(size, 700, 'italic'); ctx.fillStyle = opts.color && v !== '—' ? opts.color : INK;
      ctx.fillText(String(v), vx, vy); vx += ctx.measureText(String(v)).width + 8;
      if (u) { ctx.font = font(Math.round(size * 0.46), 400, 'italic'); ctx.fillStyle = INK; ctx.fillText(u, vx, vy); vx += ctx.measureText(u).width + 12; }
    }
    if (opts.note) { ctx.font = font(19, 600); ctx.fillStyle = '#F59E0B'; ctx.fillText(ellipsize(ctx, opts.note, x + w - tx - 8), tx, vy + 24); }
  };
  // Stats by activity kind: winter = ski analysis; general = distance / time / speed / elevation (no lift values);
  // no GPS = Garmin-provided values only and no map. Garmin values come first where they exist.
  const g = a.garminStats || {};
  const route = V.hasRoute(a), general = V.isGeneralSport(a);
  const sMs = seconds => (seconds == null ? null : seconds * 1000);
  const colW = (CARD_W - PAD * 2) / 3;
  if (!route) {
    stat(PAD, colW, row1Y, 'timer', '운동 시간', hm(sMs(g.durationS)), '', {color: CYAN});
    stat(PAD + colW, colW, row1Y, 'local_fire_department', '소모 칼로리', V.whole(g.calories), 'kcal');
    stat(PAD + colW * 2, colW, row1Y, 'favorite', '평균 심박수', V.whole(g.avgHeartRateBpm), 'bpm');
  } else if (general) {
    stat(PAD, colW, row1Y, 'conversion_path', '이동 거리', V.km(g.distanceM ?? s.totalDistanceM), 'km', {color: CYAN});
    stat(PAD + colW, colW, row1Y, 'speed', '평균 속도', V.kmh(g.avgSpeedMps ?? s.averageSpeedMps), 'km/h');
    stat(PAD + colW * 2, colW, row1Y, 'landscape', '최고 고도', V.whole(s.highestElevationM), 'm');
  } else {
    stat(PAD, colW, row1Y, 'conversion_path', '활주 거리', V.km(s.runDistanceM), 'km', {color: CYAN});
    stat(PAD + colW, colW, row1Y, 'speed', '최고 속도', V.kmh(s.maxSpeedMps), 'km/h');
    stat(PAD + colW * 2, colW, row1Y, 'landscape', '최고 고도', V.whole(s.highestElevationM), 'm');
  }
  ctx.strokeStyle = LINE; ctx.lineWidth = 2;
  for (const i of [1, 2]) { ctx.beginPath(); ctx.moveTo(PAD + colW * i - 9, row1Y + 18); ctx.lineTo(PAD + colW * i - 9, row1Y + ROW1_H - 10); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(PAD, row2Y - 12); ctx.lineTo(CARD_W - PAD, row2Y - 12); ctx.stroke();
  const col4 = (CARD_W - PAD * 2) / 4;
  if (!route) {
    stat(PAD, col4, row2Y, 'conversion_path', '거리', V.km(g.distanceM), 'km', {small: true});
    stat(PAD + col4, col4, row2Y, 'monitor_heart', '최대 심박수', V.whole(g.maxHeartRateBpm), 'bpm', {small: true});
    stat(PAD + col4 * 2, col4, row2Y, 'speed', '평균 속도', V.kmh(g.avgSpeedMps), 'km/h', {small: true});
    stat(PAD + col4 * 3, col4, row2Y, 'flag', '랩', g.laps?.length ? g.laps.length : null, '회', {small: true});
  } else if (general) {
    stat(PAD, col4, row2Y, 'timer', '이동 시간', hm(sMs(g.movingDurationS) ?? s.movingMs), '', {small: true});
    stat(PAD + col4, col4, row2Y, 'bolt', '최고 속도', V.kmh(g.maxSpeedMps ?? s.totalMaxSpeedMps), 'km/h', {small: true});
    stat(PAD + col4 * 2, col4, row2Y, 'trending_up', '누적 상승', V.whole(g.ascentM ?? s.totalAscentM), 'm', {small: true});
    stat(PAD + col4 * 3, col4, row2Y, 'schedule', '총 시간', hm(sMs(g.durationS) ?? s.totalElapsedMs), '', {small: true});
  } else {
    stat(PAD, col4, row2Y, 'downhill_skiing', '라이딩', n0(s.rideCount), '회', {small: true});
    stat(PAD + col4, col4, row2Y, 'gondola_lift', '리프트', n0(s.liftCount), '회', {small: true, note: s.liftCountEstimated ? `추정 ${s.liftCountEstimated}회 포함` : ''});
    stat(PAD + col4 * 2, col4, row2Y, 'hiking', '하이크업', hm(s.ascentDurationMs), '', {small: true});
    stat(PAD + col4 * 3, col4, row2Y, 'schedule', '총 시간', hm(s.totalElapsedMs), '', {small: true});
  }
  for (const i of [1, 2, 3]) { ctx.beginPath(); ctx.moveTo(PAD + col4 * i - 8, row2Y + 12); ctx.lineTo(PAD + col4 * i - 8, row2Y + ROW2_H - 10); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(PAD, row2Y + ROW2_H + 6); ctx.lineTo(CARD_W - PAD, row2Y + ROW2_H + 6); ctx.stroke();

  // bottom panels: GPS track + elevation profile; without GPS one panel with the activity type instead of a map
  if (!route) {
    const px = PAD - 20, pwFull = CARD_W - PAD * 2 + 40;
    roundRect(ctx, px, panelY, pwFull, panelH, 24); ctx.fillStyle = 'rgba(8, 16, 29, 0.68)'; ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)'; ctx.lineWidth = 1; ctx.stroke();
    const typeKey = V.activityTypeKey(a);
    icon(ctx, V.activityTypeIcon(typeKey), px + 110, panelY + panelH / 2, 120, CYAN);
    ctx.font = font(48, 700); ctx.fillStyle = INK;
    ctx.fillText(ellipsize(ctx, tr(V.activityTypeLabel(typeKey)), pwFull - 260), px + 210, panelY + panelH / 2 - 6);
    ctx.font = font(28, 500); ctx.fillStyle = MUTED;
    ctx.fillText(ellipsize(ctx, tr('Garmin 기록 · GPS 경로 없음'), pwFull - 260), px + 210, panelY + panelH / 2 + 44);
    footerMountains(ctx);
    photo?.close?.();
    if (timing) Object.assign(timing, {track: 0, profile: 0, compose: Math.round(now() - composeStart)});
    return canvas;
  }
  const gap = 24, pw = (CARD_W - PAD * 2 + 40 - gap) / 2, px0 = PAD - 20;
  for (const px of [px0, px0 + pw + gap]) {
    roundRect(ctx, px, panelY, pw, panelH, 24); ctx.fillStyle = 'rgba(8, 16, 29, 0.68)'; ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // panel titles: same place / size / colour in both panels; plots start below the title band (bottoms unchanged)
  const TITLE_BAND = 72;
  const panelTitle = (text, x) => {
    ctx.save(); ctx.font = font(30, 600); ctx.fillStyle = '#CBD5E1'; ctx.textBaseline = 'alphabetic';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText(ellipsize(ctx, text, pw - 48), x + 24, panelY + 50); ctx.restore();
  };
  panelTitle('GPS ROUTE', px0);
  panelTitle('ELEVATION PROFILE', px0 + pw + gap);
  let t0 = now();
  const drewTrack = drawTrack(ctx, {x: px0 + 32, y: panelY + TITLE_BAND, w: pw - 64, h: panelH - TITLE_BAND - 28}, a, data.bearing);
  trackMs = now() - t0;
  if (!drewTrack) { ctx.font = font(23, 400); ctx.fillStyle = MUTED; ctx.fillText(tr('표시할 GPS 좌표가 없습니다'), px0 + 24, panelY + 140); }
  const qx = px0 + pw + gap;
  t0 = now();
  const drewProfile = drawProfile(ctx, {x: qx + 24, y: panelY + TITLE_BAND, w: pw - 48, h: panelH - TITLE_BAND - 70}, data.series, data.timeline);
  profileMs = now() - t0;
  if (!drewProfile) { ctx.font = font(23, 400); ctx.fillStyle = MUTED; ctx.fillText(tr('고도 기록이 없습니다'), qx + 24, panelY + 140); }
  if (n0(s.totalAscentM) != null) {
    const ay = panelY + panelH - 24;
    const label = tr('↗ 상승고도');
    ctx.font = font(24, 500); ctx.fillStyle = MUTED; ctx.fillText(label, qx + 24, ay);
    const vx = qx + 24 + ctx.measureText(label).width + 14;
    ctx.font = font(32, 700, 'italic'); ctx.fillStyle = CYAN; const num = String(V.whole(s.totalAscentM)); ctx.fillText(num, vx, ay);
    const ux = vx + ctx.measureText(num).width + 6;
    ctx.font = font(18, 400, 'italic'); ctx.fillStyle = INK; ctx.fillText(trIn('unit', 'm'), ux, ay);
  }

  // footer: low ridge strip only (no logo)
  footerMountains(ctx);
  photo?.close?.(); // the logo bitmap stays cached for the next card
  if (timing) Object.assign(timing, {track: Math.round(trackMs), profile: Math.round(profileMs),
    compose: Math.round(now() - composeStart - trackMs - profileMs)});
  return canvas;
}

export async function shareCardBlob(canvas) {
  if (canvas.convertToBlob) return canvas.convertToBlob({type: 'image/png'});
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png'));
}
