// "One Link" — Teardown AI launch film in the mid-century cartoon style.
// 120 BPM (beat 0.5 s, bar 2 s), 30 bars = 60 s. One page renders both 1920×1080 and 1080×1920 (V).
// Every timed thing in the picture is also pushed to EV (sound events), so picture and sound share one clock.
import { PAL, setClock, shape, plane, ink, rays, ellipse, rect, rrect, spline, move, xform, star, sparkle, text, fit, measure, arrow, dashed,
  paperFinish, kidney, subpath, plen, clamp, lerp, seg, ss, eo, eio, back, twos, TAU, hash, REG } from './engine/toon.js';
import { drawOwner, drawHand, armJoints, TOP } from './engine/chars.js';
import { icon } from './engine/icons.js';

export const BPM = 120, BEAT = 0.5, BAR = 2, DUR = 60;
let W = 1920, H = 1080, V = false, D = {}, WD = {}, EVS = [];

// ------------------------------------------------------------------ palette
const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mixc = (a, b, k) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const tint = (c, k) => mixc(c, '#FFFFFF', k), shade = (c, k) => mixc(c, '#2B2420', k);
const PROD = '#D2521F', PRODD = '#A63D12', DARK = '#262A3F', NIGHT = '#23263A';
const COL = { paper: PAL.paper, ink: PAL.ink, accent: PAL.mustard };
const ROT = [PAL.blue, PAL.pink, PAL.avocado, PAL.mustard, PAL.plum, PAL.teal, PAL.coral, PAL.blueD];

// ------------------------------------------------------------------ narration
const VO = { V1: 0.25, V2: 2.0, V3: 11.0, V4: 14.5, V5: 16.75, V6: 24.1, V7: 30.25, V8: 37.0, V9: 40.75, V10: 48.0, V11: 50.75, V12: 54.25 };
const TXT = {
  V1: ['Want to understand a business?'],
  V2: ['Now imagine opening twenty tabs, reading dozens of pages,', 'comparing competitors, and still missing something important.'],
  V3: ['What if all you needed was one link?'],
  V4: ['Meet Teardown AI, by Rahaar.'],
  V5: ['An AI research team that investigates any company’s digital presence,', 'and turns it into business intelligence.'],
  V6: ['Discover what a company sells, who its customers are,', 'how it makes money, and who it’s competing against.'],
  V7: ['Find potential customers, identify decision-makers,', 'and uncover opportunities you might have overlooked.'],
  V8: ['All organized into one clear report, with sources.'],
  V9: ['Whether you’re building a startup, finding your next client,', 'researching competitors, or exploring your next investment.'],
  V10: ['Stop guessing. Start understanding.'],
  V11: ['Your next business insight could be just one link away.'],
  V12: ['Try Teardown AI today.'],
};
// where the second chunk starts inside its line (s, from the word timings)
const SPLIT = { V2: 4.30, V5: 4.12, V6: 3.12, V7: 3.92, V9: 3.26 };
const dur = k => D[k] ?? 2;
let CUES = [];
function buildCues() {
  CUES = [];
  const ids = Object.keys(VO);
  ids.forEach((k, n) => {
    const t0 = VO[k], end = t0 + dur(k), next = n + 1 < ids.length ? VO[ids[n + 1]] : DUR;
    const chunks = TXT[k];
    if (chunks.length === 1) CUES.push({ t0, t1: Math.min(next - 0.05, Math.max(t0 + 1.8, end + 0.6)), text: chunks[0] });
    else {
      const m = t0 + SPLIT[k];
      CUES.push({ t0, t1: m - 0.04, text: chunks[0] });
      CUES.push({ t0: m, t1: Math.min(next - 0.05, Math.max(m + 1.8, end + 0.6)), text: chunks[1] });
    }
  });
  const last = CUES[CUES.length - 1]; last.t1 = Math.min(last.t1, 56.05);
}
export const srtCues = () => CUES.map(c => ({ t0: c.t0, t1: c.t1, text: c.text }));
export const events = () => EVS;
const ev = (t, type, o = {}) => EVS.push({ t: +t.toFixed(4), type, ...o });

// ------------------------------------------------------------------ sections
const S = [
  { kind: 'problem', t0: 0, t1: 10 },
  { kind: 'hook', t0: 10, t1: 14 },
  { kind: 'intro', t0: 14, t1: 24 },
  { kind: 'magic', t0: 24, t1: 40 },
  { kind: 'split', t0: 40, t1: 50 },
  { kind: 'brand', t0: 50, t1: 60 },
];
const sec = k => S.find(s => s.kind === k);
export function setup(durs, words, size) {
  D = durs || {}; WD = words || {};
  if (size) { W = size[0]; H = size[1]; V = H > W; }
  buildCues(); buildEvents();
}

// ------------------------------------------------------------------ helpers
const pop = (t, t0, d = 0.28) => back(seg(t, t0, t0 + d), 1.9);
const Lh = (h, v) => V ? v : h;            // layout pick
function bg(ctx, col) { ctx.fillStyle = col; ctx.fillRect(-6000, -6000, 14000, 14000); }
function cam(ctx, c) { ctx.translate(W / 2, H / 2); ctx.scale(c.z, c.z); ctx.rotate(c.r || 0); ctx.translate(-c.cx, -c.cy); }
const w2s = (x, y, c) => { const dx = x - c.cx, dy = y - c.cy, co = Math.cos(c.r || 0), si = Math.sin(c.r || 0); return [W / 2 + c.z * (co * dx - si * dy), H / 2 + c.z * (si * dx + co * dy)]; };
function ik(sh, tg, bend = 1, L1 = 100, L2 = 92) {
  const dx = tg[0] - sh[0], dy = tg[1] - sh[1], d = Math.min(Math.hypot(dx, dy), L1 + L2 - 1), a = Math.atan2(dy, dx);
  const c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), a1 = a - bend * Math.acos(c);
  const el = [sh[0] + Math.cos(a1) * L1, sh[1] + Math.sin(a1) * L1];
  return { a1, a2: Math.atan2(tg[1] - el[1], tg[0] - el[0]) };
}
// screen point → pose-local point
const toLocal = (pose, p) => [(p[0] - pose.x) / (pose.s * (pose.dir ?? 1)), (p[1] - pose.y) / pose.s];
function shoulder(pose, which) { return armJoints({ view: pose.view || 'q', armF: { a1: 0, a2: 0 }, armB: { a1: 0, a2: 0 } }, which).sh; }
function reach(pose, which, screenPt, bend = 1) { return ik(shoulder(pose, which), toLocal(pose, screenPt), bend); }
function floorBand(ctx, col, fy) {
  plane(ctx, rect(-6000, fy, 14000, 6000), shade(col, 0.16));
  ink(ctx, [[-200, fy], [W + 200, fy]], 4, { seed: 31, breaks: 0.3, taper: false, color: shade(col, 0.5) });
}
function slab(ctx, str, x, y, px, o = {}) {
  text(ctx, str, x, y, { font: `${px}px Slab`, fill: o.fill || COL.ink, plate: o.plate ?? PAL.white, off: o.off || [Math.round(px * 0.06), Math.round(px * 0.06)], align: o.align || 'center', maxW: o.maxW || 0, alpha: o.alpha ?? 1 });
}
function popAt(ctx, k, x, y, f) { if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); f(); ctx.restore(); }

// The Teardown mark, redrawn as two printed pieces: the ink half and the orange half, torn apart.
function logoMark(ctx, cx, cy, size, o = {}) {
  const k = size / 64; ctx.save(); ctx.translate(cx - 32 * k, cy - 35 * k); ctx.scale(k, k);
  const clip = rrect(5, 11, 48, 48, 11);
  const left = [[5, 11], [34, 11], [25, 59], [5, 59]], right = [[37, 11], [53, 11], [53, 59], [28, 59]];
  ctx.save(); ctx.beginPath(); clip.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip();
  shape(ctx, left, { fill: o.inkCol || PAL.ink, line: 0, grain: 0.2, off: [0, 0] });
  ctx.restore();
  ctx.save(); ctx.translate(6, -6); ctx.beginPath(); clip.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip();
  shape(ctx, right, { fill: PROD, line: 0, grain: 0.2, off: [0.6, 0.5] });
  ctx.restore();
  ctx.restore();
}
function koaMark(ctx, cx, cy, size) {
  const r = size / 2;
  shape(ctx, rrect(cx - r, cy - r, size, size, size * 0.2), { fill: '#1d5c58', line: 3.5, seed: 520 });
  [0.62, 0.44, 0.26].forEach((q, i) => ink(ctx, ellipse(cx, cy, r * q, r * q, 36), i === 2 ? 4.5 : 3.4, { closed: true, color: PAL.white, seed: 521 + i, breaks: 0.1 }));
}

// ------------------------------------------------------------------ the paper browser tab (problem + sources)
const TABS = ['COMPETITORS', 'PRICING', 'PROFILES', 'SPREADSHEET', 'REVIEWS', 'NEWS', 'ABOUT US', 'NOTES', 'CAREERS', 'SOCIAL'];
function tabCard(ctx, x, y, s, rot, i, k = 1) {
  if (k <= 0) return;
  const w = 230, h = 160, col = ROT[i % ROT.length];
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * k, s * k);
  shape(ctx, rrect(-w / 2 + 10, -h / 2 + 12, w, h, 10), { fill: 'rgba(43,36,32,0.18)', line: 0, grain: 0, off: [0, 0] });
  shape(ctx, rrect(-w / 2, -h / 2 - 22, 110, 34, 8), { fill: col, line: 3, seed: 400 + i, grain: 0.2 });
  shape(ctx, rrect(-w / 2, -h / 2, w, h, 10), { fill: PAL.white, line: 3.5, seed: 420 + i, grain: 0.2 });
  text(ctx, TABS[i % TABS.length], -w / 2 + 12, -h / 2 - 2, { font: '600 13px Jost', fill: PAL.ink, track: 1.5, maxW: 90, off: [0, 0] });
  shape(ctx, rect(-w / 2 + 3, -h / 2 + 3, w - 6, 18), { fill: tint(col, 0.5), line: 0, grain: 0.1, off: [0, 0] });
  const kind = i % 5, x0 = -w / 2 + 18, y0 = -h / 2 + 38;
  if (kind === 0) for (let j = 0; j < 5; j++) ink(ctx, [[x0, y0 + j * 20], [x0 + (j === 4 ? 100 : 180 - (j % 2) * 30), y0 + j * 20]], 4, { seed: 440 + j + i, color: j ? PAL.inkSoft : PAL.ink, taper: false });
  else if (kind === 1) { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) ink(ctx, rect(x0 + c * 48, y0 - 6 + r * 26, 48, 26), 1.8, { closed: true, seed: 450 + r * 4 + c, color: PAL.inkSoft, taper: false }); }
  else if (kind === 2) { shape(ctx, ellipse(x0 + 30, y0 + 30, 26, 26, 20), { fill: PAL.skin, line: 3, seed: 460 + i }); for (let j = 0; j < 3; j++) ink(ctx, [[x0 + 72, y0 + 10 + j * 22], [x0 + 190 - j * 30, y0 + 10 + j * 22]], 4, { seed: 462 + j, color: PAL.inkSoft, taper: false }); }
  else if (kind === 3) { [50, 80, 36, 96, 64].forEach((v, j) => shape(ctx, rect(x0 + j * 38, y0 + 100 - v, 26, v), { fill: j === 3 ? col : PAL.paperD, line: 2.5, seed: 470 + j })); }
  else { shape(ctx, rrect(x0, y0, 80, 44, 8), { fill: PAL.mustardL, line: 2.5, seed: 480 }); text(ctx, '$$$', x0 + 40, y0 + 31, { font: '26px Slab', fill: PAL.ink, align: 'center', off: [0, 0] }); for (let j = 0; j < 3; j++) ink(ctx, [[x0, y0 + 64 + j * 18], [x0 + 190 - j * 40, y0 + 64 + j * 18]], 4, { seed: 482 + j, color: PAL.inkSoft, taper: false }); }
  ctx.restore();
}

// ------------------------------------------------------------------ the researcher's desk + monitor
function desk(ctx, x0, x1, y, fy) {
  [[x0 + 30, x0 + 10], [x1 - 30, x1 - 10]].forEach(([a, b], i) => ink(ctx, [[a, y + 20], [b, fy]], 9, { seed: 600 + i, taper: false, color: PAL.brown }));
  shape(ctx, rrect(x0, y, x1 - x0, 26, 8), { fill: PAL.brownL, line: 4, seed: 602, shade: [{ pts: rect(x0, y + 15, x1 - x0, 14), color: PAL.brown, alpha: 0.6 }] });
}
function monitor(ctx, cx, cy, t, nTabs) {
  const w = 360, h = 270;
  ink(ctx, [[cx, cy + h / 2], [cx, cy + h / 2 + 50]], 14, { seed: 610, taper: false, color: PAL.chromeD });
  shape(ctx, ellipse(cx, cy + h / 2 + 56, 70, 12, 24), { fill: PAL.chrome, line: 3.5, seed: 611 });
  shape(ctx, rrect(cx - w / 2, cy - h / 2, w, h, 40), { fill: PAL.white, line: 4.5, seed: 612, shade: [{ pts: rect(cx + w / 2 - 40, cy - h, 80, 2 * h), color: PAL.paperD }] });
  shape(ctx, rrect(cx - w / 2 + 26, cy - h / 2 + 24, w - 52, h - 64, 22), { fill: DARK, line: 3.5, seed: 613 });
  // the browser in the screen: tabs squeeze as they multiply
  const sx = cx - w / 2 + 40, sw = w - 80, sy = cy - h / 2 + 40;
  shape(ctx, rrect(sx, sy + 20, sw, h - 110, 8), { fill: PAL.paper, line: 0, grain: 0.1, off: [0, 0] });
  const n = Math.max(1, nTabs), tw = Math.min(70, sw / n);
  for (let i = 0; i < n; i++) shape(ctx, rrect(sx + i * tw, sy + 4, tw - 2, 18, 4), { fill: i === n - 1 ? PAL.paper : ROT[i % ROT.length], line: 0, grain: 0, off: [0, 0] });
  for (let j = 0; j < 4; j++) ink(ctx, [[sx + 14, sy + 46 + j * 22], [sx + sw - 30 - (j % 2) * 60, sy + 46 + j * 22]], 4, { seed: 620 + j, color: PAL.inkSoft, taper: false });
  shape(ctx, ellipse(cx + w / 2 - 50, cy + h / 2 - 22, 7, 7, 10), { fill: PROD, line: 2, seed: 625 });
  // keyboard on the desk
  shape(ctx, rrect(cx - 150, cy + h / 2 + 64, 300, 22, 6), { fill: PAL.chrome, line: 3.2, seed: 626 });
}

// ------------------------------------------------------------------ scene 1: the problem (mustard)
const P1 = () => Lh({ mon: [760, 470], deskY: 668, deskX: [500, 1020], fy: 900, pres: [1190, 900, 0.95], push: [900, 520] },
  { mon: [420, 1000], deskY: 1198, deskX: [160, 680], fy: 1430, pres: [840, 1430, 0.92], push: [540, 900] });
// 20 tabs: beats, then half beats, then eighths (the overload accelerates)
const TAB_T = (() => { const a = []; for (let i = 0; i < 6; i++) a.push(2.5 + i * 0.5); for (let i = 0; i < 8; i++) a.push(5.25 + i * 0.25); for (let i = 0; i < 6; i++) a.push(7.125 + i * 0.125); return a; })();
function tabSpot(i) {
  const R = hash(i, 3, 9), R2 = hash(i, 7, 2), R3 = hash(i, 1, 5);
  if (!V) {
    // ring the desk and climb over the frame; later tabs land closer to the middle
    const spots = [[260, 230], [470, 150], [1520, 190], [1750, 360], [250, 520], [1600, 600], [700, 170], [1000, 110], [1300, 120], [360, 760],
      [140, 380], [1780, 700], [880, 300], [560, 380], [1450, 380], [1100, 280], [640, 620], [980, 560], [1700, 130], [180, 160]];
    const p = spots[i]; return [p[0] + (R - 0.5) * 40, p[1] + (R2 - 0.5) * 30, (R3 - 0.5) * 0.5];
  }
  const spots = [[200, 280], [560, 220], [880, 300], [180, 560], [900, 620], [540, 470], [300, 820], [820, 860], [140, 1060], [940, 1040],
    [560, 700], [380, 320], [760, 450], [200, 1300], [960, 1250], [520, 140], [880, 120], [160, 140], [640, 900], [420, 600]];
  const p = spots[i]; return [p[0] + (R - 0.5) * 40, p[1] + (R2 - 0.5) * 30, (R3 - 0.5) * 0.5];
}
function problemCam(t) { const L = P1(); return { cx: L.push[0], cy: L.push[1], z: lerp(1.0, 1.1, ss(t / 10)), r: 0 }; }
function sceneProblem(ctx, t, o = {}) {
  const L = P1(), c = problemCam(Math.min(t, 10));
  bg(ctx, PAL.mustard); ctx.save(); cam(ctx, c);
  rays(ctx, L.mon[0], L.mon[1], 30, 2600, PAL.mustardL, { alpha: 0.4, rot: twos(t) * 0.03 });
  floorBand(ctx, PAL.mustard, L.fy);
  const tu = twos(t);
  const n = TAB_T.filter(x => t >= x).length;
  desk(ctx, L.deskX[0], L.deskX[1], L.deskY, L.fy);
  monitor(ctx, L.mon[0], L.mon[1], t, n);
  // researcher: types on beats, looks between screen and tabs, gets worried
  const pose = { x: L.pres[0], y: L.pres[1], s: L.pres[2], dir: -1, view: 'q', face: t < 3 ? 'neutral' : t < 5.4 ? 'focus' : 'worried', shadow: true };
  const kb = [L.mon[0] + 70, L.mon[1] + 135 + 64];
  const typing = t > 1.2 && t < 9.6, bob = typing ? Math.abs(Math.sin(tu * Math.PI * 4)) * 14 : 0;
  pose.armF = reach(pose, 'F', [kb[0] + 40, kb[1] - 6 - bob], 1); pose.handF = 'flat';
  const lift = t > 5.4 ? ss(seg(tu, 5.4, 5.8)) : 0;
  pose.armB = lift > 0 ? { a1: lerp(1.86, -0.6, lift), a2: lerp(1.7, -1.9, lift) } : { a1: 1.86, a2: 1.7 }; pose.handB = lift > 0.5 ? 'open' : 'open';
  pose.look = t < 3 ? [4, 0] : [Math.sin(tu * 3) * 3, -2];
  pose.blink = [1.6, 4.4, 7.3].some(b => t > b && t < b + 0.13) ? 1 : 0;
  drawOwner(ctx, pose, t);
  // the first question: a shop sign pops over the screen
  const q = pop(t, 0.35) * (1 - ss(seg(t, 2.3, 2.6)));
  popAt(ctx, q, L.mon[0], L.mon[1] - 230, () => {
    star(ctx, L.mon[0], L.mon[1] - 230, 92, { n: 12, inner: 0.78, fill: PAL.white, off: [0, 0] });
    icon(ctx, 'magnifier', L.mon[0] - 4, L.mon[1] - 234, 110, { main: PROD });
  });
  // tabs fly out of the screen and land
  const hide = o.hideK ?? 0;
  for (let i = 0; i < 20; i++) {
    const t0 = TAB_T[i]; if (t < t0) continue;
    const [x, y, r] = tabSpot(i), u = eo(seg(t, t0, t0 + 0.22));
    const X = lerp(L.mon[0], x, u), Y = lerp(L.mon[1], y, u) - Math.sin(u * Math.PI) * 60;
    const gone = hide > 0 ? ss(seg(hide, (19 - i) / 24, (19 - i) / 24 + 0.2)) : 0;
    tabCard(ctx, X, Y, Lh(0.95, 0.9), r * u, i, lerp(0.3, 1, u) * (1 - gone));
  }
  ctx.restore();
  // HUD: tab counter + clock + the title
  if (n > 0) {
    const k = pop(t, TAB_T[0]), bx = Lh(150, 140), by = Lh(130, 210);
    popAt(ctx, k, bx, by, () => {
      shape(ctx, rrect(bx - 100, by - 50, 260, 100, 18), { fill: PAL.paper, line: 4, seed: 640 });
      text(ctx, 'TABS OPEN', bx + 30, by - 12, { font: '600 22px Jost', fill: PAL.ink, track: 4, align: 'center', off: [0, 0] });
      const pk = TAB_T[n - 1] && t - TAB_T[n - 1] < 0.12 ? 1.12 : 1;
      text(ctx, String(n), bx + 30, by + 38, { font: `${Math.round(48 * pk)}px Slab`, fill: PROD, plate: PAL.ink, off: [3, 3], align: 'center' });
    });
  }
  const ck = pop(t, 2.5), cxk = Lh(W - 150, W - 150), cyk = Lh(140, 220);
  popAt(ctx, ck, cxk, cyk, () => {
    shape(ctx, ellipse(cxk, cyk, 78, 78, 48), { fill: PAL.white, line: 5, seed: 650 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ink(ctx, [[cxk + Math.cos(a) * 60, cyk + Math.sin(a) * 60], [cxk + Math.cos(a) * 68, cyk + Math.sin(a) * 68]], 3, { seed: 651 + i, taper: false }); }
    const spin = Math.pow(seg(t, 2.5, 10), 2) * 70 + seg(t, 2.5, 10) * 4;     // the hours fly by
    ink(ctx, [[cxk, cyk], [cxk + Math.cos(spin / 12 * TAU - 1.57) * 34, cyk + Math.sin(spin / 12 * TAU - 1.57) * 34]], 8, { seed: 664 });
    ink(ctx, [[cxk, cyk], [cxk + Math.cos(spin * TAU - 1.57) * 54, cyk + Math.sin(spin * TAU - 1.57) * 54]], 5, { seed: 665 });
    shape(ctx, ellipse(cxk, cyk, 9, 9, 12), { fill: PROD, line: 0, off: [0, 0] });
  });
  const tk = pop(t, 8.0, 0.3);
  if (tk > 0) popAt(ctx, tk, W / 2, Lh(H * 0.47, H * 0.42), () => {
    const y = Lh(H * 0.47, H * 0.42), px = Lh(104, 88);
    if (V) { shape(ctx, rrect(70, y - 150, W - 140, 250, 24), { fill: PAL.ink, line: 0, off: [8, 8], grain: 0.2 }); slab(ctx, 'RESEARCH', W / 2, y - 30, px, { fill: PAL.paper, plate: PROD }); slab(ctx, 'TAKES HOURS.', W / 2, y + 70, px, { fill: PAL.paper, plate: PROD }); }
    else { shape(ctx, rrect(W / 2 - 720, y - 100, 1440, 150, 24), { fill: PAL.ink, line: 0, off: [8, 8], grain: 0.2 }); slab(ctx, 'RESEARCH TAKES HOURS.', W / 2, y + 12, px, { fill: PAL.paper, plate: PROD, maxW: 1340 }); }
  });
  return { };
}

// ------------------------------------------------------------------ the URL field + glove hand (hook and brand)
function fieldGeo(y) { const w = Lh(1120, 830), h = Lh(124, 108); return { x: W / 2 - w / 2, y: y - h / 2, w, h, btn: [W / 2 + w / 2 - h / 2 + 4, y], br: h / 2 + 4 }; }
function urlField(ctx, t, F, typed, o = {}) {
  shape(ctx, rrect(F.x, F.y, F.w, F.h, F.h / 2), { fill: PAL.paper, line: 5, seed: 700, grain: 0.2, off: [8, 7] });
  text(ctx, 'https://', F.x + 50, F.y + F.h / 2 + 15, { font: `500 ${Lh(40, 36)}px Jost`, fill: PAL.inkSoft, off: [0, 0] });
  const tx = F.x + 50 + measure(ctx, 'https://', `500 ${Lh(40, 36)}px Jost`) + 6;
  if (typed) text(ctx, typed, tx, F.y + F.h / 2 + 17, { font: `600 ${Lh(50, 44)}px Jost`, fill: PAL.ink, off: [2, 2], plate: o.flash ? PAL.mustardL : null });
  if (o.caret && Math.floor(t * 2.4) % 2 === 0) { const cx = tx + measure(ctx, typed || '', `600 ${Lh(50, 44)}px Jost`) + 6; ink(ctx, [[cx, F.y + 30], [cx, F.y + F.h - 30]], 4, { seed: 701, taper: false }); }
  const pk = o.press || 0, [bx, by] = F.btn, r = F.br * (1 - pk * 0.08);
  shape(ctx, ellipse(bx, by + pk * 4, r, r, 48), { fill: o.btnCol || PROD, line: 4.5, seed: 702, grain: 0.25, shade: [{ pts: ellipse(bx + 10, by + 14, r, r, 30), color: PRODD, alpha: 0.4 }] });
  text(ctx, o.btnLabel || 'Analyze', bx, by + 9 + pk * 4, { font: `600 ${Lh(24, 22)}px Jost`, fill: PAL.white, align: 'center', off: [0, 0] });
}
// the presenter's glove hand used as the cursor: tip at (x,y), coming in from the lower right
function gloveCursor(ctx, x, y, k = 1, kind = 'point') {
  const a = -2.25, L = 57 * k * 1.9, wx = x - Math.cos(a) * L, wy = y - Math.sin(a) * L;
  const far = [wx + 900, wy + 760];
  ink(ctx, [far, [wx + 8, wy + 6]], 34 * k, { seed: 720, taper: false, wob: 0.06 });
  ink(ctx, [[far[0] + 6, far[1] + 4], [wx + 12, wy + 10]], 24 * k, { seed: 721, taper: false, wob: 0.05, color: TOP.c });
  drawHand(ctx, wx, wy, a, kind, -1, 1.9 * k);
}
function sceneHook(ctx, t) {
  const fy = Lh(H * 0.56, H * 0.5), F = fieldGeo(fy);
  const z = lerp(1.0, 1.06, ss(seg(t, 11, 14)));
  bg(ctx, DARK); ctx.save(); cam(ctx, { cx: W / 2, cy: fy, z, r: 0 });
  rays(ctx, W / 2, fy, 30, 2600, '#2F3550', { alpha: 0.7, rot: twos(t) * 0.02 });
  for (let i = 0; i < 9; i++) sparkle(ctx, hash(i, 4) * W, hash(i, 8) * H, 10 + hash(i, 2) * 14, { fill: PAL.paper, alpha: 0.35 + 0.3 * Math.sin(twos(t) * 3 + i) ** 2, rot: 0 });
  const fk = pop(t, 11.0, 0.3);
  const STR = 'stripe.com', T0 = 11.25, STEP = 0.125;
  const nT = clamp(Math.floor((t - T0) / STEP) + 1, 0, STR.length);
  const typed = t >= T0 ? STR.slice(0, nT) : '';
  // hand path: enters 11.0 → over the letters while typing → to the button, lifts in the silence, presses at 14.0
  const tx0 = F.x + 50 + measure(ctx, 'https://', `500 ${Lh(40, 36)}px Jost`) + 6, tw = measure(ctx, typed, `600 ${Lh(50, 44)}px Jost`);
  let hx = tx0 + tw + 10, hy = F.y + F.h - 6;
  const tapB = t >= T0 && t < T0 + STR.length * STEP ? Math.abs(Math.sin((t - T0) / STEP * Math.PI)) : 0;
  hy += -tapB * 18 + 18;
  const toBtn = ss(seg(twos(t), 12.75, 13.35));
  const lift = ss(seg(t, 13.5, 13.9)) * 34, press = seg(t, 13.92, 14.0);
  hx = lerp(hx, F.btn[0] + 6, toBtn); hy = lerp(hy, F.btn[1] + 8, toBtn) - lift + press * (lift + 6);
  const enter = eo(seg(t, 10.9, 11.25));
  popAt(ctx, fk, W / 2, fy, () => urlField(ctx, t, F, typed, { caret: t < 12.6, press: t > 13.98 ? 1 : 0 }));
  ctx.restore();
  const hc = w2s(hx, hy, { cx: W / 2, cy: fy, z, r: 0 });
  if (enter > 0) gloveCursor(ctx, lerp(hc[0] + 500, hc[0], enter), lerp(hc[1] + 400, hc[1], enter), Lh(1, 0.9));
  const tk = pop(t, 12.5, 0.3), ty = Lh(fy - 230, fy - 300);
  popAt(ctx, tk, W / 2, ty, () => {
    if (V) { slab(ctx, 'ONE LINK.', W / 2, ty - 40, 100, { fill: PAL.paper, plate: PROD }); slab(ctx, 'THAT’S IT.', W / 2, ty + 70, 100, { fill: PAL.paper, plate: PROD }); }
    else slab(ctx, 'ONE LINK. THAT’S IT.', W / 2, ty, 104, { fill: PAL.paper, plate: PROD });
  });
  return { btn: w2s(F.btn[0], F.btn[1], { cx: W / 2, cy: fy, z, r: 0 }), br: F.br * z };
}

// ------------------------------------------------------------------ scene 3: Teardown AI + the ten agents (teal)
const AGENTS = [
  ['page', 'Reads the site'], ['box', 'The product'], ['people', 'Customers'], ['coin', 'Business model'], ['megaphone', 'Growth channels'],
  ['binoculars', 'Competitors'], ['spark', 'The edge'], ['target', 'Who to pitch'], ['tie', 'Decision makers'], ['bulb', 'Opportunities'],
];
const AG_T = i => 17.0 + i * 0.5;
function agentSpot(i) {
  if (!V) { const row = i < 5 ? 0 : 1, j = i % 5; return [W / 2 + (j - 2) * 330 + (row ? 60 : -60), row ? 890 : 630]; }
  const rows = [[0, 3], [3, 7], [7, 10]], ys = [930, 1230, 1530];
  for (let r = 0; r < 3; r++) if (i < rows[r][1]) { const n = rows[r][1] - rows[r][0], j = i - rows[r][0]; return [W / 2 + (j - (n - 1) / 2) * 250, ys[r]]; }
}
function agent(ctx, x, fy, s, i, t, k) {
  if (k <= 0) return;
  const col = [PAL.mustard, PAL.coral, PAL.blue, PAL.avocado, PAL.pink, PAL.plum, PAL.mustard, PAL.coral, PAL.blue, PAL.avocado][i];
  const tu = twos(t), bob = Math.abs(Math.sin((tu - AG_T(i)) * Math.PI * 2)) * 6;
  ctx.save(); ctx.translate(x, fy); ctx.scale(s * k, s * k); ctx.translate(0, -bob);
  ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.ellipse(4, bob, 64, 9, 0, 0, TAU); ctx.fill(); ctx.restore();
  [-22, 22].forEach((lx, j) => { ink(ctx, [[lx, -70], [lx * 1.2, -6]], 7, { seed: 800 + j, taper: false }); shape(ctx, ellipse(lx * 1.2 + 6, -4, 18, 7, 12), { fill: PAL.ink, line: 0, off: [0, 0] }); });
  shape(ctx, spline([[-54, -150], [54, -150], [60, -76], [40, -60], [-40, -60], [-60, -76]], true, 6), { fill: col, line: 4.2, seed: 810 + i, shade: [{ pts: rect(20, -160, 60, 120), color: shade(col, 0.25), alpha: 0.5 }] });
  ink(ctx, [[0, -230], [0, -268]], 5, { seed: 820 + i, taper: false });
  shape(ctx, ellipse(0, -274, 12, 12, 14), { fill: PAL.mustard, line: 3, seed: 830 + i });
  shape(ctx, rrect(-62, -236, 124, 86, 22), { fill: PAL.white, line: 4.2, seed: 840 + i, shade: [{ pts: rect(36, -240, 40, 100), color: PAL.paperD }] });
  shape(ctx, rrect(-46, -222, 92, 58, 14), { fill: PAL.tealDD, line: 3, seed: 850 + i });
  const blink = hash(Math.floor(tu * 2), i) > 0.93;
  [-18, 18].forEach(ex => blink ? ink(ctx, [[ex - 8, -194], [ex + 8, -194]], 4, { seed: 860, color: PAL.tealL, taper: false }) : shape(ctx, ellipse(ex, -194, 7, 9, 12), { fill: PAL.tealL, line: 0, off: [0, 0], grain: 0 }));
  // arms holding the tool disc in front
  ink(ctx, [[-54, -130], [-70, -100], [-40, -84]], 7, { seed: 870, taper: false }); ink(ctx, [[54, -130], [70, -100], [40, -84]], 7, { seed: 871, taper: false });
  shape(ctx, ellipse(0, -104, 46, 46, 32), { fill: PAL.paper, line: 4, seed: 880 + i });
  icon(ctx, AGENTS[i][0], 0, -104, 70, { main: i % 2 ? PROD : PAL.teal, dark: i % 2 ? PRODD : PAL.tealD, light: PAL.white });
  // number badge
  shape(ctx, ellipse(58, -236, 22, 22, 20), { fill: PAL.ink, line: 0, off: [0, 0], grain: 0.1 });
  text(ctx, String(i + 1), 58, -227, { font: '24px Slab', fill: PAL.paper, align: 'center', off: [0, 0] });
  ctx.restore();
}
function sceneIntro(ctx, t) {
  bg(ctx, PAL.teal);
  const cxr = W / 2, cyr = Lh(H * 0.42, H * 0.36);
  rays(ctx, cxr, cyr, 30, 2600, PAL.tealL, { alpha: 0.45, rot: twos(t) * 0.025 });
  const fy = Lh(H - 40, H - 260);
  floorBand(ctx, PAL.teal, Lh(1000, 1640));
  // logo: big in the middle (14.5), then up to the corner when the team arrives (16.75)
  const up = eio(seg(t, 16.6, 17.1));
  const big = { x: W / 2, y: Lh(380, 640), s: 1 }, small = { x: Lh(150, 150), y: Lh(140, 210), s: Lh(0.38, 0.42) };
  const L = { x: lerp(big.x, small.x, up), y: lerp(big.y, small.y, up), s: lerp(big.s, small.s, up) };
  const lk = pop(t, 14.5, 0.3);
  popAt(ctx, lk * L.s, L.x, L.y, () => {
    star(ctx, L.x, L.y, 210, { n: 18, inner: 0.84, fill: PAL.white, off: [0, 0], rot: twos(t) * 0.1 });
    shape(ctx, ellipse(L.x, L.y, 168, 168, 64), { fill: PAL.paper, line: 6, seed: 900 });
    logoMark(ctx, L.x, L.y, 210);
  });
  const nk = pop(t, 15.0, 0.3);
  if (up < 1) popAt(ctx, nk * (1 - up), W / 2, Lh(690, 950), () => {
    slab(ctx, 'Teardown AI', W / 2, Lh(700, 960), Lh(118, 112), { fill: PAL.ink, plate: PAL.white });
    const wk = seg(t, 15.3, 15.8);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W / 2 - 170 + 340 * wk, H); ctx.clip();
    text(ctx, 'by Rahaar', W / 2, Lh(800, 1070), { font: `700 ${Lh(76, 72)}px Oleo`, fill: PROD, plate: PAL.ink, off: [4, 4], align: 'center' });
    ctx.restore();
  });
  // small name next to the corner logo
  if (up > 0) { ctx.save(); ctx.globalAlpha = up; text(ctx, 'Teardown AI', small.x + 90, small.y + 18, { font: `${Lh(50, 46)}px Slab`, fill: PAL.ink, plate: PAL.white, off: [3, 3] }); ctx.restore(); }
  // the agents
  for (let i = 0; i < 10; i++) { const [x, y] = agentSpot(i); agent(ctx, x, y, Lh(0.84, 0.88), i, t, pop(t, AG_T(i), 0.26)); }
  // the mission card
  const mk = pop(t, 21.5, 0.3), my = Lh(272, 480);
  popAt(ctx, mk, W / 2, my, () => {
    const w = Lh(1320, 960), h = Lh(150, 200);
    shape(ctx, rrect(W / 2 - w / 2, my - h / 2, w, h, 22), { fill: PAL.paper, line: 5, seed: 910, off: [8, 7] });
    star(ctx, W / 2 - w / 2 + 50, my, 26, { n: 8, inner: 0.42, fill: PROD, off: [0, 0], rot: t });
    star(ctx, W / 2 + w / 2 - 50, my, 26, { n: 8, inner: 0.42, fill: PROD, off: [0, 0], rot: -t });
    if (V) { slab(ctx, '10 AI AGENTS.', W / 2, my - 18, 66, { plate: PAL.mustardL }); slab(ctx, 'ONE MISSION.', W / 2, my + 62, 66, { plate: PAL.mustardL }); }
    else slab(ctx, '10 AI AGENTS. ONE MISSION.', W / 2, my + 4, 70, { plate: PAL.mustardL });
    const uk = pop(t, 22.5, 0.26);
    popAt(ctx, uk, W / 2, my + h / 2, () => {
      const lw = Lh(620, 640);
      shape(ctx, rrect(W / 2 - lw / 2, my + h / 2 - 26, lw, 56, 28), { fill: PAL.ink, line: 0, seed: 911, off: [0, 0] });
      text(ctx, 'UNDERSTAND THE BUSINESS.', W / 2, my + h / 2 + 12, { font: '600 28px Jost', fill: PAL.paper, align: 'center', track: 5, off: [0, 0] });
    });
  });
  return {};
}

// ------------------------------------------------------------------ scene 4: the report (blue), sections light on the words
const ROWS = [
  { t: 25.0, ic: 'shirt', title: 'What it sells', line: 'Sportswear, gym wear, streetwear', big: null, lab: 'SELLS' },
  { t: 26.0, ic: 'people', title: 'Who buys', line: '4 customer segments', big: '4', lab: 'SEGMENTS' },
  { t: 27.75, ic: 'coin', title: 'How it makes money', line: 'One-time purchase per product', big: null, lab: 'PER ITEM' },
  { t: 28.75, ic: 'binoculars', title: 'Competitors', line: 'Gorkha Athletic, Gymwolf, Fitwell…', big: '10', lab: 'RIVALS' },
  { t: 30.75, ic: 'target', title: 'Potential customers', line: '6 outreach campaigns', big: '6', lab: 'CAMPAIGNS' },
  { t: 32.5, ic: 'tie', title: 'Decision makers', line: 'Who to pitch, by role', big: null, lab: 'WHO TO ASK' },
  { t: 34.75, ic: 'bulb', title: 'Opportunities', line: 'Only Instagram listed for contact', big: '6', lab: 'FOUND' },
  { t: 36.0, ic: 'envelope', title: 'Outreach email', line: 'Draft: “Two checkout and contact gaps”', big: null, lab: 'DRAFTED' },
];
const CHECK = [[25.0, 'Understand businesses'], [28.75, 'Discover competitors'], [32.5, 'Identify decision-makers'], [34.75, 'Find opportunities']];
const RP = { x: 0, y: 0, w: 900, head: 330, rowH: 136 };
const rowY = i => RP.head + 30 + i * RP.rowH;
const RH = () => rowY(ROWS.length) + 40;
function reportCard(ctx, t) {
  const h = RH();
  shape(ctx, rrect(RP.x + 16, RP.y + 18, RP.w, h, 26), { fill: shade(PAL.blue, 0.25), line: 0, off: [0, 0], grain: 0, alpha: 0.5 });
  shape(ctx, rrect(RP.x, RP.y, RP.w, h, 26), { fill: PAL.white, line: 5, seed: 1000, grain: 0.2 });
  shape(ctx, rrect(RP.x, RP.y, RP.w, 64, 26).map(([x, y]) => [x, Math.min(y, 64)]), { fill: PROD, line: 4, seed: 1001 });
  logoMark(ctx, RP.x + 50, RP.y + 34, 40, { inkCol: PAL.ink });
  text(ctx, 'TEARDOWN  /  koanepal.com', RP.x + 86, RP.y + 42, { font: '600 24px Jost', fill: PAL.white, track: 2, off: [0, 0] });
  koaMark(ctx, RP.x + 90, RP.y + 150, 104);
  slab(ctx, 'KOA', RP.x + 168, RP.y + 178, 84, { align: 'left', plate: PAL.mustardL });
  text(ctx, 'Premium sportswear from Nepal', RP.x + 40, RP.y + 248, { font: '500 32px Jost', fill: PAL.inkSoft, off: [0, 0] });
  [['6 pages read', PAL.paperD], ['17 sources cited', PAL.mustardL], ['High confidence', '#DCEFE2']].forEach(([s, c], i) => {
    const x = RP.x + 40 + [0, 200, 440][i];
    shape(ctx, rrect(x, RP.y + 270, measure(ctx, s, '500 22px Jost') + 30, 38, 19), { fill: c, line: 2.5, seed: 1010 + i });
    text(ctx, s, x + 15, RP.y + 296, { font: '500 22px Jost', fill: PAL.ink, off: [0, 0] });
  });
  ROWS.forEach((r, i) => {
    const y = rowY(i), on = ss(seg(t, r.t - 0.1, r.t + 0.15)), col = ROT[i % ROT.length];
    ink(ctx, [[RP.x + 24, y], [RP.x + RP.w - 24, y]], 2.5, { seed: 1020 + i, color: PAL.paperDD, taper: false, breaks: 0.2 });
    if (on > 0) shape(ctx, rrect(RP.x + 14, y + 8, (RP.w - 28) * on, RP.rowH - 16, 18), { fill: tint(col, 0.6), line: 0, grain: 0.15 });
    const ik = on > 0 ? pop(t, r.t, 0.26) : 0.0001;
    popAt(ctx, Math.max(0.6, ik), RP.x + 80, y + RP.rowH / 2, () => {
      shape(ctx, ellipse(RP.x + 80, y + RP.rowH / 2, 46, 46, 32), { fill: on > 0 ? PAL.white : PAL.paper, line: 4, seed: 1030 + i });
      icon(ctx, r.ic, RP.x + 80, y + RP.rowH / 2, 62, { main: i % 2 ? PROD : PAL.teal, dark: i % 2 ? PRODD : PAL.tealD });
    });
    text(ctx, r.title, RP.x + 150, y + 58, { font: '600 36px Jost', fill: on > 0 ? PAL.ink : PAL.inkSoft, off: [0, 0] });
    const lw = seg(t, r.t + 0.05, r.t + 0.55);
    if (lw > 0) { ctx.save(); ctx.beginPath(); ctx.rect(RP.x + 150, y, 690 * lw, RP.rowH); ctx.clip();
      text(ctx, r.line, RP.x + 150, y + 104, { font: '500 29px Jost', fill: PAL.inkSoft, off: [0, 0], maxW: 660 }); ctx.restore(); }
    else ink(ctx, [[RP.x + 150, y + 96], [RP.x + 150 + 300 + (i % 3) * 60, y + 96]], 10, { seed: 1040 + i, color: PAL.paperD, taper: false });
    const ck = pop(t, r.t + 0.35, 0.24);
    popAt(ctx, ck, RP.x + RP.w - 60, y + RP.rowH / 2, () => icon(ctx, 'check', RP.x + RP.w - 60, y + RP.rowH / 2, 54, { main: PAL.avocadoD }));
  });
}
// sources: the scene-1 tabs return in a ring, dashed lines to the findings
const NSRC = 17;
function srcSpot(i) { const a = -Math.PI / 2 + (i + 0.5) / NSRC * TAU, cx = RP.w / 2, cy = RH() / 2; return [cx + Math.cos(a) * Lh(1260, 840), cy + Math.sin(a) * Lh(920, 1260), a]; }
function magicCam(t) {
  // follow the active row with a continuous tilt; frame the report on the right in H
  let fy = 200;
  for (let i = 0; i < ROWS.length; i++) if (t >= ROWS[i].t - 0.4) fy = rowY(i) + RP.rowH / 2;
  // ease between rows: blend with previous target using the time since the row started
  let prev = 200, cur = 200, tt = 0;
  for (let i = 0; i < ROWS.length; i++) if (t >= ROWS[i].t - 0.4) { prev = cur; cur = rowY(i) + RP.rowH / 2; tt = ROWS[i].t - 0.4; }
  fy = lerp(prev, cur, eio(seg(t, tt, tt + 0.5)));
  if (t < 24.6) fy = lerp(200, fy, ss(seg(t, 24, 24.6)));
  const zf = Lh(1.12, 1.0);
  const base = { cx: RP.w / 2 - Lh(120, 0) / zf, cy: fy + Lh(0, -40), z: zf, r: 0 };
  const u = eio(seg(t, 37.0, 39.2));
  const far = { cx: RP.w / 2, cy: RH() / 2, z: Lh(0.4, 0.4), r: 0 };
  return { cx: lerp(base.cx, far.cx, u), cy: lerp(base.cy, far.cy, u), z: base.z * Math.pow(far.z / base.z, u), r: lerp(-0.105, 0, u) * (u > 0 ? 1 : 0) };
}
function sceneMagic(ctx, t) {
  bg(ctx, PAL.blue);
  const c = magicCam(t);
  ctx.save(); cam(ctx, c);
  rays(ctx, RP.w / 2, RH() / 2, 30, 4000, PAL.blueL, { alpha: 0.35 * seg(t, 36.8, 38), rot: twos(t) * 0.02 });
  // source ring (only appears with the pull-back)
  const sk = seg(t, 37.2, 39.0);
  if (sk > 0) for (let i = 0; i < NSRC; i++) {
    const [x, y, a] = srcSpot(i), k = pop(t, 37.3 + i * 0.07, 0.26), row = i % ROWS.length;
    const tx = RP.x + (Math.cos(a) > 0 ? RP.w - 10 : 10), ty = rowY(row) + RP.rowH / 2;
    const lu = seg(t, 37.9 + i * 0.05, 38.6 + i * 0.05);
    if (lu > 0) { dashed(ctx, [[x, y], [tx, ty]], 7, 22, 14, -t * 60, PAL.ink, lu); shape(ctx, ellipse(tx, ty, 11, 11, 12), { fill: PAL.mustard, line: 3, seed: 1100 + i }); }
    tabCard(ctx, x, y, 1.5, (hash(i, 2) - 0.5) * 0.3, i, k);
  }
  reportCard(ctx, t);
  ctx.restore();
  // round call-out: the current row's figure, magnified
  const act = ROWS.reduce((a, r, i) => (t >= r.t ? i : a), -1);
  if (act >= 0 && t < 37.0) {
    const r = ROWS[act], [rx, ry] = w2s(RP.x + RP.w - 60, rowY(act) + RP.rowH / 2, c);
    const cx = Lh(1745, W - 170), cy = Lh(ry, ry - 250), R = Lh(140, 120);
    const k = back(seg(t, r.t, r.t + 0.3), 1.5) * (1 - ss(seg(t, 36.8, 37.0)));
    if (k > 0) {
      const lead = V ? [rx - 40, ry - 40] : [rx + 30, ry];
      const a = Math.atan2(lead[1] - cy, lead[0] - cx);
      dashed(ctx, [[cx + Math.cos(a) * (R * k + 16), cy + Math.sin(a) * (R * k + 16)], lead], 4, 14, 10, -t * 40, PAL.ink, clamp(k));
      shape(ctx, ellipse(cx, cy, R * k + 16, R * k + 16, 72), { fill: PAL.paper, line: 5, seed: 1200, off: [7, 6] });
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * k, 0, TAU); ctx.clip();
      ctx.fillStyle = tint(ROT[act % ROT.length], 0.25); ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      rays(ctx, cx, cy, 20, R * 1.4, PAL.white, { alpha: 0.3, rot: t * 0.2 });
      ctx.translate(cx, cy); ctx.scale(k, k);
      if (r.big) slab(ctx, r.big, 0, R * 0.22, R * 0.9, { plate: PAL.white, fill: PAL.ink });
      else icon(ctx, r.ic, 0, -R * 0.12, R * 1.05, { main: act % 2 ? PROD : PAL.teal, dark: act % 2 ? PRODD : PAL.tealD });
      text(ctx, r.lab, 0, R * 0.68, { font: `600 ${Math.round(R * 0.17)}px Jost`, fill: PAL.ink, align: 'center', track: 3, off: [0, 0] });
      ctx.restore();
      ink(ctx, ellipse(cx, cy, R * k, R * k, 72), 4, { closed: true, seed: 1201, breaks: 0.1 });
    }
  }
  // the checklist of claims (fades for the pull-back)
  const ca = 1 - ss(seg(t, 36.8, 37.2));
  if (V && ca > 0 && t >= 25.0) { const bk = eo(seg(t, 24.8, 25.1)); ctx.save(); ctx.globalAlpha = ca; const nC = CHECK.filter(c => t >= c[0]).length; shape(ctx, rrect(24, 90 - (1 - bk) * 300, W - 48, nC > 2 ? 228 : 134, 26), { fill: shade(PAL.blue, 0.12), line: 4, seed: 1290, off: [6, 5] }); ctx.restore(); }
  if (ca > 0) CHECK.forEach(([tc, s], i) => {
    const k = pop(t, tc, 0.26); if (k <= 0) return;
    const x = Lh(60, 50 + (i % 2) * 495), y = Lh(330 + i * 120, 158 + Math.floor(i / 2) * 96);
    ctx.save(); ctx.globalAlpha = ca;
    popAt(ctx, k, x + 30, y, () => {
      const w = measure(ctx, s, `600 ${Lh(32, 28)}px Jost`) + 110;
      shape(ctx, rrect(x, y - 38, w, 76, 38), { fill: PAL.paper, line: 4, seed: 1300 + i, off: [6, 5] });
      icon(ctx, 'check', x + 38, y, 46, { main: PROD });
      text(ctx, s, x + 74, y + 11, { font: `600 ${Lh(32, 28)}px Jost`, fill: PAL.ink, off: [0, 0] });
    });
    ctx.restore();
  });
  // "17 sources cited" stamp at the end of the pull-back
  const stk = pop(t, 38.9, 0.3);
  popAt(ctx, stk, W / 2, Lh(120, 230), () => {
    const y = Lh(120, 230);
    shape(ctx, rrect(W / 2 - 330, y - 56, 660, 112, 56), { fill: PAL.ink, line: 0, off: [8, 8], grain: 0.2 });
    slab(ctx, '17 SOURCES CITED', W / 2, y + 22, 60, { fill: PAL.paper, plate: PROD });
  });
  return {};
}

// ------------------------------------------------------------------ scene 5: before / after split
const USES = [[41.5, 'rocket', 'Startups'], [43.25, 'handshake', 'Clients'], [44.25, 'binoculars', 'Competitors'], [46.75, 'coin', 'Investing']];
function sceneSplit(ctx, t) {
  const wipe = eio(seg(t, 48.0, 48.6));            // the "before" block leaves
  const open = eio(seg(t, 40.0, 40.4));             // the split opens from the middle
  const div = V ? H / 2 : W / 2;
  const cut = lerp(div, 0, wipe);                   // left/top block ends at `cut`
  const slideIn = (1 - open) * (V ? H / 2 : W / 2);
  // AFTER block (avocado)
  bg(ctx, PAL.avocado);
  ctx.save();
  if (V) ctx.translate(0, slideIn * 0); else ctx.translate(0, 0);
  rays(ctx, V ? W / 2 : lerp(W * 0.75, W / 2, wipe), V ? lerp(H * 0.75, H / 2, wipe) : H * 0.55, 30, 3000, PAL.avocadoL, { alpha: 0.45, rot: twos(t) * 0.03 });
  const aX = V ? lerp(780, W / 2 + 140, wipe) : lerp(1460, W / 2, wipe), aFy = V ? lerp(1500, 1500, wipe) : 960;
  floorBand(ctx, PAL.avocado, aFy);
  const s = V ? lerp(0.72, 0.9, wipe) : lerp(0.78, 0.92, wipe);
  const pose = { x: aX, y: aFy, s, dir: -1, view: 'q', face: t > 48.6 ? 'happy' : 'neutral', shadow: true, look: [2, -1] };
  const raise = ss(seg(twos(t), 48.9, 49.3));
  pose.armF = { a1: lerp(1.0, -0.9, raise), a2: lerp(-0.4, -1.4, raise) }; pose.handF = raise > 0.5 ? 'point' : 'open';
  pose.armB = { a1: 1.3, a2: 0.2 }; pose.handB = 'grip';
  pose.prop = null;
  drawOwner(ctx, pose, t);
  // the report sheet held calmly
  const J = armJoints(pose, 'B'), hp = [pose.x + J.ha[0] * s * -1, pose.y + J.ha[1] * s];
  ctx.save(); ctx.translate(hp[0] - 60 * s, hp[1] - 150 * s); ctx.rotate(-0.08); ctx.scale(s * 0.42, s * 0.42); reportMini(ctx); ctx.restore();
  // the uses: four medallions on their words
  USES.forEach(([tu, ic, lab], i) => {
    const k = pop(t, tu, 0.28); if (k <= 0) return;
    let x, y;
    if (V) { x = 120 + i * 170; y = lerp(1190, 1010, wipe); }
    else { x = lerp(1080 + i * 250, [330, 640, 1280, 1590][i], wipe); y = 370; }
    popAt(ctx, k * (V ? 0.68 : 1), x, y, () => {
      star(ctx, x, y, 92, { n: 14, inner: 0.82, fill: PAL.white, off: [0, 0], rot: i });
      shape(ctx, ellipse(x, y, 74, 74, 48), { fill: [PAL.mustard, PAL.pink, PAL.blueL, PAL.paper][i], line: 4.5, seed: 1400 + i });
      icon(ctx, ic, x, y - 6, 92, { main: i % 2 ? PROD : PAL.teal, dark: i % 2 ? PRODD : PAL.tealD });
      text(ctx, lab, x, y + 122, { font: '600 30px Jost', fill: PAL.ink, align: 'center', off: [0, 0] });
    });
  });
  const mk = pop(t, 41.0, 0.28), mx = V ? W / 2 : lerp(W * 0.75, W / 2, wipe), my = V ? lerp(H / 2 + 80, 300, wipe) : lerp(150, 170, wipe);
  popAt(ctx, mk, mx, my, () => slab(ctx, 'MORE INFORMED DECISIONS.', mx, my + 20, V ? 64 : lerp(62, 92, wipe), { plate: PAL.white, maxW: V ? 980 : lerp(900, 1700, wipe) }));
  ctx.restore();
  // BEFORE block (coral), clipped to [0, cut]
  if (cut > 1) {
    ctx.save(); ctx.beginPath(); if (V) ctx.rect(0, 0, W, cut); else ctx.rect(0, 0, cut, H); ctx.clip();
    const sh = V ? -(div - cut) : -(div - cut);     // the block slides off as it shrinks
    if (V) ctx.translate(0, sh); else ctx.translate(sh, 0);
    bg(ctx, PAL.coral);
    const bx = V ? W / 2 + 160 : W / 4 + 60, bFy = V ? 900 : 960;
    rays(ctx, bx, bFy - 300, 30, 2400, PAL.coralL, { alpha: 0.4, rot: -twos(t) * 0.04 });
    floorBand(ctx, PAL.coral, bFy);
    const bs = V ? 0.66 : 0.78;
    const bp = { x: bx, y: bFy, s: bs, dir: 1, view: 'q', face: 'worried', shadow: true, look: [Math.sin(twos(t) * 5) * 4, -2] };
    const ft = twos(t);
    bp.armF = { a1: -0.9 + Math.sin(ft * 9) * 0.15, a2: -2.2 }; bp.handF = 'open';
    bp.armB = { a1: -2.0, a2: -1.2 + Math.sin(ft * 7) * 0.2 }; bp.handB = 'open';
    // tabs swirling around the head
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + ft * 0.6, rr = V ? 300 : 330;
      const x = bx + Math.cos(a) * rr, y = bFy - 330 * bs - 80 + Math.sin(a) * rr * 0.55;
      if (Math.sin(a) < 0) tabCard(ctx, x, y, V ? 0.62 : 0.72, Math.sin(a + ft) * 0.3, i + 3, 1);
    }
    drawOwner(ctx, bp, t);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + ft * 0.6, rr = V ? 300 : 330;
      const x = bx + Math.cos(a) * rr, y = bFy - 330 * bs - 80 + Math.sin(a) * rr * 0.55;
      if (Math.sin(a) >= 0) tabCard(ctx, x, y, V ? 0.62 : 0.72, Math.sin(a + ft) * 0.3, i + 3, 1);
    }
    const lk = pop(t, 40.5, 0.28), lx = V ? W / 2 : W / 4, ly = V ? 170 : 150;
    popAt(ctx, lk, lx, ly, () => slab(ctx, 'LESS MANUAL RESEARCH.', lx, ly + 20, V ? 64 : 62, { plate: PAL.white, fill: PAL.ink, maxW: V ? 980 : 880 }));
    ctx.restore();
    // the divider
    if (V) ink(ctx, [[-10, cut], [W + 10, cut]], 7, { seed: 1450, taper: false }); else ink(ctx, [[cut, -10], [cut, H + 10]], 7, { seed: 1450, taper: false });
  }
  // opening: the whole split slides in from a single line
  return {};
}
function reportMini(ctx) {
  shape(ctx, rrect(0, 0, 340, 440, 22), { fill: PAL.white, line: 6, seed: 1500 });
  shape(ctx, rrect(0, 0, 340, 60, 22).map(([x, y]) => [x, Math.min(y, 60)]), { fill: PROD, line: 5, seed: 1501 });
  logoMark(ctx, 40, 30, 36);
  for (let i = 0; i < 5; i++) { shape(ctx, ellipse(44, 110 + i * 68, 20, 20, 16), { fill: ROT[i], line: 4, seed: 1502 + i }); ink(ctx, [[80, 104 + i * 68], [300 - (i % 2) * 50, 104 + i * 68]], 9, { seed: 1510 + i, color: PAL.inkSoft, taper: false }); icon(ctx, 'check', 300, 116 + i * 68, 30, { main: PAL.avocadoD }); }
}

// ------------------------------------------------------------------ scene 6: brand reveal + end card (night)
const PASTE = 'yournextclient.com';
function sceneBrand(ctx, t) {
  bg(ctx, NIGHT);
  const cx = W / 2, cyR = Lh(H * 0.42, H * 0.38);
  rays(ctx, cx, cyR, 30, 3000, PAL.blueD, { alpha: 0.35, rot: twos(t) * 0.015 });
  rays(ctx, cx, cyR, 30, 3000, PAL.plum, { alpha: 0.35, rot: twos(t) * 0.015 + TAU / 60 });
  for (let i = 0; i < 12; i++) sparkle(ctx, hash(i, 14) * W, hash(i, 18) * H, 10 + hash(i, 12) * 16, { fill: i % 3 ? PAL.paper : PAL.mustardL, alpha: 0.3 + 0.35 * Math.sin(twos(t) * 2 + i) ** 2 });
  const Y = V ? { logo: 290, name: 530, tag: 690, field: 900, cta: 1060, l1: 1195, l2: 1255, url: 1365, pow: 1420 }
    : { logo: 150, name: 175, tag: 290, field: 420, cta: 560, l1: 690, l2: 745, url: 850, pow: 900 };
  // logo + name
  const lk = pop(t, 50.5, 0.3);
  const nx = V ? cx : cx + 80, tw = measure(ctx, 'TEARDOWN AI', '100px Slab'), lx = V ? cx : nx - tw / 2 - 110;
  popAt(ctx, lk, lx, Y.logo, () => {
    star(ctx, lx, Y.logo, Lh(96, 150), { n: 18, inner: 0.84, fill: PAL.paper, off: [0, 0], rot: twos(t) * 0.1 });
    shape(ctx, ellipse(lx, Y.logo, Lh(78, 120), Lh(78, 120), 48), { fill: PAL.white, line: 5, seed: 1600 });
    logoMark(ctx, lx, Y.logo, Lh(96, 150));
  });
  const nk = pop(t, 50.9, 0.3);
  popAt(ctx, nk, nx, Y.name, () => slab(ctx, 'TEARDOWN AI', nx, Y.name + Lh(30, 40), Lh(100, 112), { fill: PAL.paper, plate: PROD }));
  // tagline writes on
  const wk = seg(t, 51.5, 52.4);
  if (wk > 0) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W * (0.12 + 0.88 * wk), H); ctx.clip();
    if (V) { text(ctx, 'One link.', cx, Y.tag, { font: '700 62px Oleo', fill: PAL.mustardL, plate: PROD, off: [3, 3], align: 'center' }); text(ctx, 'A whole business uncovered.', cx, Y.tag + 70, { font: '700 58px Oleo', fill: PAL.mustardL, plate: PROD, off: [3, 3], align: 'center' }); }
    else text(ctx, 'One link. A whole business uncovered.', cx, Y.tag, { font: '700 62px Oleo', fill: PAL.mustardL, plate: PROD, off: [3, 3], align: 'center' });
    ctx.restore();
  }
  // the field, the paste
  const F = fieldGeo(Y.field), fk = pop(t, 52.4, 0.28);
  const pasted = t >= 53.0, flash = t >= 53.0 && t < 53.25;
  popAt(ctx, fk, cx, Y.field, () => urlField(ctx, t, F, pasted ? PASTE : '', { caret: t < 54.0, flash, press: 0 }));
  // CTA pill
  const ck = pop(t, 54.5, 0.3), cw = Lh(440, 460), chh = Lh(90, 96);
  const tap = t > 54.75 && t < 54.9 ? 1 : 0;
  popAt(ctx, ck, cx, Y.cta, () => {
    shape(ctx, rrect(cx - cw / 2, Y.cta - chh / 2 + tap * 4, cw, chh, chh / 2), { fill: PROD, line: 5, seed: 1610, off: [7, 6], shade: [{ pts: rect(cx - cw / 2, Y.cta + 14, cw, 40), color: PRODD, alpha: 0.4 }] });
    text(ctx, 'TRY IT FREE', cx, Y.cta + 18 + tap * 4, { font: `${Lh(46, 48)}px Slab`, fill: PAL.white, plate: PAL.ink, off: [3, 3], align: 'center' });
    sparkle(ctx, cx + cw / 2 + 30, Y.cta - 40, 22, { fill: PAL.mustardL, rot: 0 });
    sparkle(ctx, cx - cw / 2 - 26, Y.cta + 30, 16, { fill: PAL.paper, rot: 0 });
  });
  const k1 = pop(t, 55.0, 0.28);
  popAt(ctx, k1, cx, Y.l1, () => {
    text(ctx, 'Understand any company in about 3 minutes.', cx, Y.l1, { font: `500 ${Lh(40, 40)}px Jost`, fill: PAL.paper, align: 'center', off: [0, 0], maxW: W - 120 });
    text(ctx, 'Paste a link. Discover the business.', cx, Y.l2, { font: `600 ${Lh(40, 40)}px Jost`, fill: PAL.mustardL, align: 'center', off: [0, 0], maxW: W - 120 });
  });
  const k2 = pop(t, 56.1, 0.28);
  popAt(ctx, k2, cx, Y.url, () => {
    slab(ctx, 'teardown.rahaar.com', cx, Y.url, Lh(54, 60), { fill: PAL.paper, plate: PROD });
    text(ctx, 'POWERED BY RAHAAR', cx, Y.pow, { font: '600 24px Jost', fill: PAL.blueL, align: 'center', track: 6, off: [0, 0] });
  });
  // the glove hand pastes, then taps the CTA, then leaves
  const enter = eo(seg(t, 52.6, 52.95)), leave = ss(seg(t, 55.2, 55.7));
  if (enter > 0 && leave < 1) {
    const tx0 = F.x + 50 + measure(ctx, 'https://', `500 ${Lh(40, 36)}px Jost`) + 6;
    let hx = tx0 + 60, hy = F.y + F.h - 10;
    const press = t > 52.9 && t < 53.1 ? 14 : 0;
    const toCta = ss(seg(twos(t), 54.3, 54.7));
    hx = lerp(hx, cx + cw / 2 - 40, toCta); hy = lerp(hy + press, Y.cta + 20 + tap * 8, toCta);
    gloveCursor(ctx, lerp(hx + 500, hx, enter) + leave * 600, lerp(hy + 400, hy, enter) + leave * 500, Lh(1, 0.9), 'point');
  }
  return { logo: [lx, Y.logo] };
}

// ------------------------------------------------------------------ captions (1950s caption card)
function subtitle(ctx, t) {
  const cue = CUES.find(s => t >= s.t0 && t < s.t1); if (!cue) return;
  const a = Math.min(ss(seg(t, cue.t0, cue.t0 + 0.16)), 1 - ss(seg(t, cue.t1 - 0.16, cue.t1)));
  const f = fit(ctx, cue.text, '500 {px}px Jost', Lh(42, 44), Lh(1400, 900), Lh(1, 2), Lh(30, 34));
  const lh = f.px * 1.25, w = Math.max(...f.lines.map(l => measure(ctx, l, f.font))) + 130, h = 40 + f.lines.length * lh;
  const x = W / 2 - w / 2, y = Lh(H - 60 - h, H - 330 - h);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 10);
  shape(ctx, rrect(x, y, w, h, 14), { fill: PAL.paper, line: 3.2, seed: 1901, grain: 0.15, breaks: 0.08, off: [5, 5] });
  star(ctx, x + 32, y + h / 2, 14, { n: 8, inner: 0.4, fill: PAL.mustard, off: [0, 0], rot: t * 0.8 });
  star(ctx, x + w - 32, y + h / 2, 14, { n: 8, inner: 0.4, fill: PAL.mustard, off: [0, 0], rot: -t * 0.8 });
  f.lines.forEach((l, i) => text(ctx, l, W / 2, y + 20 + lh * (i + 0.5) + f.px * 0.34, { font: f.font, fill: PAL.ink, align: 'center' }));
  ctx.restore();
}

// ------------------------------------------------------------------ render + transitions
function drawSection(ctx, t, s, o = {}) {
  ctx.save(); let r = {};
  if (s.kind === 'problem') r = sceneProblem(ctx, t, o);
  else if (s.kind === 'hook') r = sceneHook(ctx, t);
  else if (s.kind === 'intro') r = sceneIntro(ctx, t);
  else if (s.kind === 'magic') r = sceneMagic(ctx, t);
  else if (s.kind === 'split') r = sceneSplit(ctx, t);
  else r = sceneBrand(ctx, t);
  ctx.restore(); return r || {};
}
export function renderFilm(ctx, t, Q) {
  t = clamp(t, 0, DUR - 1e-3);
  const s = S.find(x => t >= x.t0 && t < x.t1) || S[S.length - 1];
  // the freeze: 10.0–10.5 nothing moves (the cel jitter stops too)
  setClock(t >= 10 && t < 10.5 ? 9.99 : t);
  ctx.save();
  if (s.kind === 'hook' && t < 11.0) {
    // frozen frame, then the tabs vanish (10.5–10.85), then the dark block wipes up (10.75–11.0)
    const hide = seg(t, 10.5, 10.85);
    drawSection(ctx, 9.999, sec('problem'), { hideK: hide });
    const k = eio(seg(t, 10.75, 11.0));
    if (k > 0) { ctx.save(); ctx.beginPath(); ctx.rect(0, H * (1 - k), W, H); ctx.clip(); drawSection(ctx, 11.0, s); ctx.restore(); ink(ctx, [[-10, H * (1 - k)], [W + 10, H * (1 - k)]], 6, { seed: 1960 }); }
  } else if (s.kind === 'intro' && t < 14.32) {
    // iris out of the Analyze button
    const f = drawSection(ctx, 13.999, sec('hook')), k = eio(seg(t, 14.0, 14.32));
    const cx = lerp(f.btn[0], W / 2, k), cy = lerp(f.btn[1], H / 2, k), r = lerp(f.br, Math.hypot(W, H) * 0.62, k * k);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip(); drawSection(ctx, t, s); ctx.restore();
    ink(ctx, ellipse(cx, cy, r, r, 90), 7, { closed: true, seed: 1961 });
  } else if (s.kind === 'magic' && t < 24.35) {
    // colour block from the right: a new page of the manual
    const k = eio(seg(t, 24.0, 24.35));
    drawSection(ctx, 23.999, sec('intro'));
    const x = W * (1 - k);
    ctx.save(); ctx.beginPath(); ctx.rect(x, 0, W, H); ctx.clip(); drawSection(ctx, t, s); ctx.restore();
    ink(ctx, [[x, -10], [x, H + 10]], 6, { seed: 1962 });
  } else if (s.kind === 'split' && t < 40.4) {
    // the split opens from a line in the middle of the report frame
    const k = eio(seg(t, 40.0, 40.4)), half = (V ? H : W) / 2 * k;
    drawSection(ctx, 39.999, sec('magic'));
    ctx.save(); ctx.beginPath(); if (V) ctx.rect(0, H / 2 - half, W, half * 2); else ctx.rect(W / 2 - half, 0, half * 2, H); ctx.clip(); drawSection(ctx, t, s); ctx.restore();
    if (V) { ink(ctx, [[-10, H / 2 - half], [W + 10, H / 2 - half]], 6, { seed: 1963 }); ink(ctx, [[-10, H / 2 + half], [W + 10, H / 2 + half]], 6, { seed: 1964 }); }
    else { ink(ctx, [[W / 2 - half, -10], [W / 2 - half, H + 10]], 6, { seed: 1963 }); ink(ctx, [[W / 2 + half, -10], [W / 2 + half, H + 10]], 6, { seed: 1964 }); }
  } else if (s.kind === 'brand' && t < 50.3) {
    const k = eio(seg(t, 50.0, 50.3));
    drawSection(ctx, 49.999, sec('split'));
    ctx.save(); ctx.beginPath(); ctx.rect(0, H * (1 - k), W, H); ctx.clip(); drawSection(ctx, t, s); ctx.restore();
    ink(ctx, [[-10, H * (1 - k)], [W + 10, H * (1 - k)]], 6, { seed: 1965 });
  } else if (s.kind === 'brand' && t >= 59.3) {
    // iris-out onto the logo: the last circle
    const f = drawSection(ctx, t, s), k = eio(seg(t, 59.3, 59.85));
    const r = lerp(Math.hypot(W, H) * 0.62, Lh(150, 170), k);
    ctx.save(); ctx.fillStyle = '#16131A'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(f.logo[0], f.logo[1], r, 0, TAU, true); ctx.fill('evenodd'); ctx.restore();
    ink(ctx, ellipse(f.logo[0], f.logo[1], r, r, 90), 7, { closed: true, seed: 1966, color: PAL.paper });
  } else drawSection(ctx, t, s);
  ctx.restore();
  paperFinish(ctx, W, H, 1);
  if (!(Q && (Q.has('nosubs') || Q.has('nosub')))) subtitle(ctx, t);
}

// ------------------------------------------------------------------ sound events
function buildEvents() {
  EVS = [];
  Object.keys(VO).forEach(k => ev(VO[k], 'vo', { id: k }));
  // problem
  ev(0.35, 'pop', { gain: 0.6 }); TAB_T.forEach((x, i) => ev(x, 'tab', { n: i })); ev(2.5, 'clock', { dur: 7.5 });
  ev(8.0, 'stamp', { gain: 1 }); ev(1.2, 'typing', { dur: 8.4 });
  // hook
  ev(10.0, 'silence', { dur: 0.5 }); for (let i = 0; i < 20; i++) ev(10.5 + (19 - i) / 24 * 0.35, 'flick', { n: i, gain: 0.35 });
  ev(10.75, 'swish', {}); ev(11.0, 'thock', {}); for (let i = 0; i < 10; i++) ev(11.25 + i * 0.125, 'key', { n: i });
  ev(12.5, 'stamp', { gain: 0.7 }); ev(13.5, 'silence', { dur: 0.5 }); ev(14.0, 'click_big', {}); ev(14.0, 'iris', { dur: 0.32 });
  // intro
  ev(14.5, 'stamp', {}); ev(15.0, 'pop', {}); ev(15.6, 'pen', { dur: 0.7 }); ev(16.6, 'swish', { gain: 0.4 });
  for (let i = 0; i < 10; i++) ev(AG_T(i), 'agent', { n: i });
  ev(21.5, 'stamp', {}); ev(22.5, 'pop', {});
  // magic
  ev(24.0, 'swish', {}); ROWS.forEach((r, i) => { ev(r.t, 'pen', { dur: 0.45, gain: 0.6 }); ev(r.t, 'pop', { gain: 0.5 }); ev(r.t + 0.35, 'tick', { n: i }); });
  CHECK.forEach(([tc]) => ev(tc, 'stamp', { gain: 0.5 }));
  ev(37.0, 'whistle', { dur: 2.2 }); for (let i = 0; i < NSRC; i++) ev(37.9 + i * 0.05, 'pip', { n: i }); ev(38.9, 'stamp', {});
  // split
  ev(40.0, 'swish', {}); ev(40.5, 'stamp', { gain: 0.6 }); ev(41.0, 'stamp', { gain: 0.6 }); ev(40.4, 'rustle', { dur: 7.6 });
  USES.forEach(([tu], i) => ev(tu, 'pop', { n: i })); ev(48.0, 'swish', {}); ev(48.9, 'ding', {});
  // brand
  ev(50.0, 'swish', {}); ev(50.5, 'stamp', {}); ev(50.9, 'pop', {}); ev(51.5, 'pen', { dur: 0.9 }); ev(52.4, 'thock', {}); ev(53.0, 'paste', {});
  ev(54.5, 'pop', {}); ev(54.75, 'tap', {}); ev(55.0, 'pop', { gain: 0.5 }); ev(56.1, 'pop', { gain: 0.6 }); ev(59.3, 'iris', { dur: 0.55 });
  EVS.sort((a, b) => a.t - b.t);
}
