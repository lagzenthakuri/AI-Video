// RAHAAR — "The Empty Panel". Manga Panels style. One file draws both 1920×1080 and 1080×1920 (layout from W, H).
// Timing comes from timeline.json (built from the voice by tools/timeline.py). People are Rahaar's own photos printed as
// screentone (tools/prep_all.sh); service diagrams are drawn here in ink; the R mark is Rahaar's logo printed flat in coral.
import {
  W, H, PAPER, INK, ACC, X, clamp, lerp, seg, eo, ei, eio, back, rng, boil, IMG, load, halo, tone, lineTone, makeGrain, grain,
  TX, reg, path, bbox, panel, frame, put, cover, focus, speed, rings, star, sfx, text, shout, HITS, cam, flash
} from './kit.js';

const V = H > W;                      // vertical reel
const TL = await (await fetch('timeline.json')).json();
const WD = await (await fetch('words.json')).json();
const C = TL.cut;
const L = id => TL.lines.find(l => l.id === id);
const wt = (lid, w) => { const e = WD[lid].find(x => x[0].toLowerCase().replace(/[^a-z']/g, '').startsWith(w)); return L(lid).t0 + (e ? Math.max(0, e[1]) : 0); };
const EV = [];
const ev = (t, type, o = {}) => EV.push({ t: +t.toFixed(3), type, ...o });
const hit = (t, a = 14) => HITS.push([t, a]);

// ── small ink helpers ──
const Q = (x0, y0, x1, y1, s = [0, 0, 0, 0]) => [[x0 + s[0], y0], [x1 + s[1], y0], [x1 + s[2], y1], [x0 + s[3], y1]];
const ctr = pts => { const b = bbox(pts); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, b[2] - b[0], b[3] - b[1]]; };
function rr(x, y, w, h, r) { X.beginPath(); X.roundRect(x, y, w, h, r); }
function sk(lw = 4, col = INK) { X.lineWidth = lw; X.strokeStyle = col; X.lineJoin = 'round'; X.lineCap = 'round'; X.stroke(); }
function fl(col = INK) { X.fillStyle = col; X.fill(); }
function line(pts, lw = 4, col = INK) { X.beginPath(); X.moveTo(...pts[0]); for (const p of pts.slice(1)) X.lineTo(...p); sk(lw, col); }
// partial stroke of a path built by fn: progress k (0..1) via dash trick
function draw(fn, k, lw = 4, col = INK, len = 4000) { if (k <= 0) return; X.save(); fn(); X.setLineDash([len * k, len]); sk(lw, col); X.restore(); }
function heart(x, y, s) { X.beginPath(); X.moveTo(x, y + s * .35); X.bezierCurveTo(x - s * .9, y - s * .3, x - s * .35, y - s * .95, x, y - s * .35); X.bezierCurveTo(x + s * .35, y - s * .95, x + s * .9, y - s * .3, x, y + s * .35); }
function toneBox(key, x, y, w, h, fn, cell = 8) { X.drawImage(tone(key + w.toFixed(0) + 'x' + h.toFixed(0), w, h, fn, cell), x, y); }
function bars(x, y, w, n, seed, lw = 6, gap = 16, col = INK) { const r = rng(seed); for (let i = 0; i < n; i++) line([[x, y + i * gap], [x + w * (.35 + r() * .65), y + i * gap]], lw, col); }
function warnTri(cx, cy, s, lw = 6) {
  X.beginPath(); X.moveTo(cx, cy - s); X.lineTo(cx + s * 1.1, cy + s * .8); X.lineTo(cx - s * 1.1, cy + s * .8); X.closePath(); fl(PAPER); sk(lw);
  line([[cx, cy - s * .45], [cx, cy + s * .25]], lw * 1.3); X.beginPath(); X.arc(cx, cy + s * .52, lw * .8, 0, 7); fl();
}
function browser(x, y, w, h, lw = 5) {
  rr(x, y, w, h, 10); fl(PAPER); sk(lw);
  line([[x, y + h * .12], [x + w, y + h * .12]], lw * .8);
  for (let i = 0; i < 3; i++) { X.beginPath(); X.arc(x + 18 + i * 20, y + h * .06, 5, 0, 7); sk(2.5); }
  rr(x + w * .25, y + h * .03, w * .5, h * .06, 6); sk(2.5);
}
function phoneF(x, y, w, h, lw = 5) { rr(x, y, w, h, w * .14); fl(PAPER); sk(lw); line([[x + w * .38, y + h * .04], [x + w * .62, y + h * .04]], lw * .8); }
const bgTone = (key, x, y, w, h, k = .35) => toneBox(key, x, y, w, h, (u, v) => k * (1 - Math.hypot(u - .5, v - .5) * 1.6), 8);

// ── hand-lettered shout for Latin text: measured advances, per-letter slam 1.6× → 1× with overshoot, small tilt, triple stroke, boil ──
function slamRow(t, id, parts, cx, y, size, o = {}) {
  // parts: [{s, t0}] laid out on one row centred at cx; each part's letters slam in from its t0
  X.save(); X.font = `900 ${size}px Sans`;
  const sp = size * .28, widths = parts.map(p => X.measureText(p.s).width), total = widths.reduce((a, b) => a + b, 0) + sp * (parts.length - 1);
  let x = o.align === 'left' ? cx : cx - total / 2; const xs = x;
  const jit = rng((o.frozen ? 0 : boil(t)) * 7 + (o.seed || 1));
  X.textAlign = 'left'; X.textBaseline = 'middle'; X.lineJoin = 'round';
  parts.forEach((p, pi) => {
    if (t >= p.t0 - .03 && t <= (p.t1 ?? 1e9)) {
      const r = rng((o.seed || 1) * 31 + pi); let lx = x;
      [...p.s].forEach((ch, i) => {
        const adv = X.measureText(ch).width, ti = p.t0 + i * (o.stag ?? .028);
        const rot = (r() - .5) * .14 + (o.rot || 0), oy = (r() - .5) * size * .08;
        if (t >= ti && ch !== ' ') {
          const k = seg(t, ti, ti + .13), s = lerp(1.6, 1, back(k, 1.6));
          X.save(); X.translate(lx + adv / 2 + (jit() - .5) * 2.4, y + oy + (jit() - .5) * 2.4); X.rotate(rot); X.scale(s, s);
          X.strokeStyle = INK; X.lineWidth = size * .3; X.strokeText(ch, -adv / 2, 0);
          X.strokeStyle = PAPER; X.lineWidth = size * .2; X.strokeText(ch, -adv / 2, 0);
          X.fillStyle = o.fill || INK; X.fillText(ch, -adv / 2, 0); X.restore();
        }
        lx += adv;
      });
      if (t >= p.t0 + p.s.length * (o.stag ?? .028)) reg(id + pi, p.s, x - 4, y - size * .62, x + widths[pi] + 4, y + size * .62);
    }
    x += widths[pi] + sp;
  });
  X.restore();
  return [xs, total];
}
// ── screen-space lettering ──
const TS = V ? 1 : 1;  // font scale
const TITLE_Y = V ? H * .085 : H * .105;
function title(t, id, lines, t0, t1, o = {}) {
  if (t < t0 - .03 || t > t1) return;
  const maxW = W * (V ? .9 : .88);
  lines.forEach((s, i) => {
    let size = o.size || (V ? 92 : 96);
    X.save(); X.font = `900 ${size}px Sans`; const w = X.measureText(s).width; X.restore();
    if (w > maxW) size *= maxW / w;
    slamRow(t, id + i, [{ s, t0: t0 + i * .2 }], W / 2, (o.y ?? TITLE_Y) + i * size * 1.12, size, { seed: (o.seed || 7) + i * 13, frozen: o.frozen, rot: o.rot ?? -.015 });
  });
}
function words(t, id, ws, ts, t1, size, o = {}) {      // a row (or two in the reel) of words, each slammed on its own time
  if (t > t1) return;
  const rows = V && ws.length > 2 ? [[0, 1], [2, 3]] : [ws.map((w, i) => i)];
  rows.forEach((r, ri) => slamRow(t, id + ri + '_', r.map(i => ({ s: ws[i], t0: ts[i] })), W / 2, TITLE_Y + (V ? -20 : 0) + ri * size * 1.12, size, { seed: (o.seed || 3) + ri, frozen: o.frozen }));
}
function tag(t, id, s, x, y, size, t0, o = {}) { text(t, s, x, y, size, t0, { f: o.f || 'Barlow', w: o.w || 800, col: o.col || INK, id, rim: o.rim ?? PAPER, rimW: size * .22, align: o.align || 'left', rot: o.rot || 0, ls: o.ls || 0 }); }

// ── subtitles: paper narration box, ink border, offset ink shadow, horizontal serif lines ──
function subs(t) {
  const c = TL.cues.find(c => t >= c.t0 - .02 && t < c.t1); if (!c) return;
  const size = V ? 46 : 42, maxW = V ? W * .84 : W * .66;
  X.save(); X.font = `900 ${size}px Serif`;
  const ws = c.text.split(' '), rows = [''];
  for (const w of ws) { const tr = rows[rows.length - 1] ? rows[rows.length - 1] + ' ' + w : w; if (X.measureText(tr).width > maxW && rows[rows.length - 1]) rows.push(w); else rows[rows.length - 1] = tr; }
  const tw = Math.max(...rows.map(r => X.measureText(r).width)), pad = size * .5, lh = size * 1.22;
  const bw = tw + pad * 2, bh = rows.length * lh + pad * 1.2;
  const by = V ? H - 330 - bh : H - 46 - bh, bx = W / 2 - bw / 2;
  const k = back(seg(t, c.t0 - .02, c.t0 + .1), 1.5);
  X.translate(W / 2, by + bh / 2); X.scale(lerp(.85, 1, k), lerp(.85, 1, k)); X.translate(-W / 2, -(by + bh / 2));
  X.fillStyle = INK; X.fillRect(bx + 8, by + 8, bw, bh);
  X.fillStyle = PAPER; X.fillRect(bx, by, bw, bh); X.lineWidth = 5; X.strokeStyle = INK; X.strokeRect(bx, by, bw, bh);
  X.fillStyle = INK; X.textAlign = 'center'; X.textBaseline = 'middle';
  rows.forEach((r, i) => X.fillText(r, W / 2, by + pad * .6 + lh * (i + .5)));
  X.restore();
}

// ════════ S1 · the empty panel ════════
const S1 = (() => {
  const M = V ? Q(W * .08, H * .2, W * .92, H * .56) : Q(W * .3, H * .19, W * .7, H * .77);
  const sm = V ? [Q(W * .06, H * .6, W * .34, H * .76, [0, 8, 0, 0]), Q(W * .36, H * .6, W * .64, H * .76, [8, 0, 0, 8]), Q(W * .66, H * .6, W * .94, H * .76, [0, 0, 0, 0])]
    : [Q(W * .05, H * .19, W * .28, H * .47, [0, 10, 0, 0]), Q(W * .05, H * .5, W * .28, H * .77, [0, 0, -10, 0]), Q(W * .72, H * .19, W * .95, H * .77, [10, 0, 0, -6])];
  const smT = [wt('l02', 'brand'), wt('l02', 'customers'), wt('l02', 'lasts')];
  return { M, sm, smT };
})();
function bulb(cx, cy, s, k, fillK, t) {
  // a light bulb drawn in ink, the idea, filled flat coral
  const body = () => { X.beginPath(); X.arc(cx, cy - s * .2, s * .62, Math.PI * .78, Math.PI * 2.22); X.lineTo(cx + s * .28, cy + s * .62); X.lineTo(cx - s * .28, cy + s * .62); X.closePath(); };
  if (fillK > 0) { X.save(); body(); X.clip(); X.fillStyle = ACC; const fh = s * 1.45 * fillK; X.fillRect(cx - s, cy + s * .62 - fh, s * 2, fh + 2); X.restore(); }
  draw(body, k, s * .07);
  const kb = seg(k, .55, 1);
  for (let i = 0; i < 3; i++) draw(() => { X.beginPath(); X.moveTo(cx - s * .3, cy + s * (.74 + i * .13)); X.lineTo(cx + s * .3, cy + s * (.74 + i * .13)); }, seg(kb, i * .2, i * .2 + .4), s * .06);
  draw(() => { X.beginPath(); X.moveTo(cx - s * .16, cy + s * .55); X.lineTo(cx - s * .16, cy + s * .05); X.lineTo(cx, cy - s * .15); X.lineTo(cx + s * .16, cy + s * .05); X.lineTo(cx + s * .16, cy + s * .55); }, seg(k, .3, .9), s * .045);
  if (fillK >= 1) {           // rays: boil
    const r = rng(boil(t) + 3);
    for (let i = 0; i < 9; i++) { const a = -Math.PI * .95 + i * Math.PI * .95 / 4.5 + (r() - .5) * .08, r0 = s * .95, r1 = s * (1.25 + r() * .15); line([[cx + Math.cos(a) * r0, cy - s * .2 + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy - s * .2 + Math.sin(a) * r1]], s * .05); }
  }
}
function S1draw(t) {
  const { M, sm, smT } = S1;
  const z = lerp(1, 1.05, eio(seg(t, 0, C.S2)));
  cam(t, W / 2, H / 2, z, 0, () => {
    panel(t, M, .15, 'D', (x, y, w, h, lt) => {
      bgTone('s1', x, y, w, h, .22);
      const cx = x + w / 2, cy = y + h * .5, s = Math.min(w, h) * .3;
      if (t > .55) star(cx, cy - s * .2, s * .25 * back(seg(t, .55, .8), 2) * (t < L('l01').t0 ? 1 : 1 - seg(t, L('l01').t0, L('l01').t0 + .3)), t * .5, ACC, INK);
      bulb(cx, cy, s, seg(t, L('l01').t0, L('l01').t0 + 1.4), eo(seg(t, wt('l01', 'idea'), wt('l01', 'idea') + .35)), t);
    }, { dash: t < wt('l01', 'idea') ? [26, 16] : null, dashOff: -t * 40, slam: 0 });
    sm.forEach((p, i) => panel(t, p, smT[i], i === 2 ? 'L' : 'R', (x, y, w, h, lt) => {
      lineTone('s1l' + i + Math.round(w), w, h, (u, v) => .25 * v, 9, -30) && X.drawImage(lineTone('s1l' + i + Math.round(w), w, h, (u, v) => .25 * v, 9, -30), x, y);
      const k = back(seg(lt, 0, .25), 2);
      text(t, '?', x + w / 2, y + h * .66, Math.min(w, h) * .62 * k, smT[i], { f: 'Sans', rim: PAPER, rimW: 18, align: 'center', noPop: true });
    }, { dash: [20, 14], dashOff: -t * 30 }));
  });
  title(t, 't1', V ? ['EVERYTHING STARTS', 'WITH AN IDEA.'] : ['EVERYTHING STARTS WITH AN IDEA.'], L('l01').t0 + .25, C.S2 - .05, { seed: 11 });
}
ev(.15, 'ink'); ev(.55, 'kiin', { g: .5 }); ev(L('l01').t0 - .1, 'pen', { d: 1.3 }); ev(wt('l01', 'idea'), 'pop');
S1.smT.forEach(s => { ev(s - .08, 'ink'); hit(s, 6); });

// ════════ S2 · the pressure ════════
const S2 = (() => {
  const x0 = W * .04, x1 = W * .96, y0 = V ? H * .17 : H * .2, y1 = V ? H * .78 : H * .855, g = V ? 22 : 26;
  const cols = V ? 2 : 3, rows = V ? 3 : 2, cw = (x1 - x0 - g * (cols - 1)) / cols, ch = (y1 - y0 - g * (rows - 1)) / rows;
  const P = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const sl = 14 * (((r + c) % 2) ? 1 : -1);
    const a = x0 + c * (cw + g), b = y0 + r * (ch + g);
    P.push(Q(a, b, a + cw, b + ch, [c ? sl : 0, c < cols - 1 ? sl : 0, c < cols - 1 ? -sl : 0, c ? -sl : 0]));
  }
  const T = [wt('l03', 'grow'), wt('l03', 'world'), wt('l03', 'technology'), wt('l03', 'strategy'), wt('l03', 'identity'), wt('l03', 'trust')];
  return { P, T };
})();
const PROB = [
  (x, y, w, h, lt, t) => {   // outdated website
    const bw = w * .7, bh = h * .7, bx = x + w * .15, by = y + h * .16;
    browser(bx, by, bw, bh);
    X.save(); X.translate(bx + bw * .08, by + bh * .22); X.rotate(-.06); X.strokeStyle = INK; X.lineWidth = 4; X.strokeRect(0, 0, bw * .35, bh * .4);
    line([[0, 0], [bw * .35, bh * .4]], 3); line([[bw * .35, 0], [0, bh * .4]], 3); X.restore();
    bars(bx + bw * .5, by + bh * .3, bw * .42, 4, 3, 7, 22);
    X.save(); X.translate(bx + bw * .15, by + bh * .78); X.rotate(.08); X.strokeRect(0, 0, bw * .3, bh * .12); X.restore();
    for (let i = 0; i < 5; i++) line([[bx + bw, by + bh * .12], [bx + bw - bw * .2 * Math.cos(i * .38), by + bh * .12 + bw * .2 * Math.sin(i * .38)]], 1.5);   // cobweb
    for (let j = 1; j < 4; j++) { X.beginPath(); for (let i = 0; i < 5; i++) { const a = i * .38; X.lineTo(bx + bw - bw * .05 * j * Math.cos(a), by + bh * .12 + bw * .05 * j * Math.sin(a)); } sk(1.5); }
  },
  (x, y, w, h, lt, t) => {   // inconsistent social media
    const pw = Math.min(w * .3, h * .45), ph = pw * 1.9, px = x + w / 2 - pw / 2, py = y + h / 2 - ph / 2;
    phoneF(px, py, pw, ph);
    const cards = [[.1, .1, .8, .22, 0], [.18, .38, .7, .18, .12], [.06, .6, .55, .3, -.1]];
    cards.forEach(([a, b, c, d, r], i) => { X.save(); X.translate(px + pw * a, py + ph * b); X.rotate(r); X.lineWidth = 3; X.strokeStyle = INK; if (i === 1) X.setLineDash([8, 6]); X.strokeRect(0, 0, pw * c, ph * d); X.restore(); });
    [[-1, .3], [1, .2], [1, .7]].forEach(([s, v], i) => { const hx = x + w / 2 + s * pw * (.9 + i * .1), hy = py + ph * v + Math.sin(t * 3 + i) * 4; heart(hx, hy, 24); sk(3); line([[hx - 26, hy - 26], [hx + 26, hy + 18]], 4); });
  },
  (x, y, w, h, lt, t) => {   // poor search visibility
    const bx = x + w * .12, bw = w * .76, by = y + h * .14;
    rr(bx, by, bw, h * .14, h * .07); fl(PAPER); sk(5);
    X.beginPath(); X.arc(bx + bw - h * .08, by + h * .07, h * .035, 0, 7); sk(4); line([[bx + bw - h * .055, by + h * .095], [bx + bw - h * .03, by + h * .12]], 4);
    for (let i = 0; i < 4; i++) bars(bx, by + h * .26 + i * h * .14, bw * .9, 2, 10 + i, 5, 18);
    text(t, '?', x + w * .82, y + h * .9, h * .3, -1, { f: 'Sans', rim: PAPER, rimW: 14, align: 'center', noPop: true, rot: .2 });
  },
  (x, y, w, h, lt, t) => {   // complicated software processes
    const r = rng(42), B = [];
    for (let i = 0; i < 7; i++) B.push([x + w * (.12 + r() * .66), y + h * (.12 + r() * .6), w * .12, h * .14]);
    const r2 = rng(9);
    for (let i = 0; i < 12; i++) { const a = B[Math.floor(r2() * 7)], b = B[Math.floor(r2() * 7)]; X.beginPath(); X.moveTo(a[0] + a[2] / 2, a[1] + a[3] / 2); X.bezierCurveTo(x + r2() * w, y + r2() * h, x + r2() * w, y + r2() * h, b[0] + b[2] / 2, b[1] + b[3] / 2); sk(2.5); }
    B.forEach(([a, b, c, d]) => { X.fillStyle = PAPER; X.fillRect(a, b, c, d); X.lineWidth = 4; X.strokeStyle = INK; X.strokeRect(a, b, c, d); });
  },
  (x, y, w, h, lt, t) => {   // security warnings
    const mw = w * .62, mh = h * .58, mx = x + w / 2 - mw / 2, my = y + h * .12;
    X.fillStyle = INK; X.fillRect(mx, my, mw, mh); line([[x + w / 2, my + mh], [x + w / 2, my + mh + h * .1]], 10); line([[x + w * .36, my + mh + h * .1], [x + w * .64, my + mh + h * .1]], 8);
    const blink = Math.floor(lt * 4) % 2;
    if (blink) rings(x + w / 2, my + mh / 2, mh * .3, 3, mh * .09, 5, PAPER, 4);
    warnTri(x + w / 2, my + mh * .5, mh * .25, 6);
  },
  (x, y, w, h, lt, t) => {   // the product not built yet
    X.save(); rr(x + w * .22, y + h * .16, w * .56, h * .62, 12); X.setLineDash([18, 12]); X.lineDashOffset = -t * 30; sk(5); X.restore();
    X.save(); X.translate(x + w * .5, y + h * .58); X.rotate(-.3); X.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 7, rr2 = h * (.07 + (i % 2) * .04); X.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } X.closePath(); fl(PAPER); sk(4); X.restore();
    text(t, '?', x + w * .5, y + h * .44, h * .26, -1, { f: 'Sans', rim: PAPER, rimW: 12, align: 'center', noPop: true });
  },
];
function S2draw(t) {
  const { P, T } = S2, l4 = L('l04');
  const shakeK = seg(t, l4.t0, l4.t0 + .3), rot = Math.sin(t * 2.2) * .006 * shakeK;
  const z = lerp(1, 1.04, eio(seg(t, C.S2, C.S3)));
  const frozen = t >= C.S3;
  cam(t, W / 2, H / 2, z, rot, () => {
    P.forEach((p, i) => panel(t, p, T[i], ['L', 'D', 'R', 'U', 'L', 'R'][i], (x, y, w, h, lt) => {
      toneBox('s2' + i, x, y, w, h, (u, v) => .12 + .18 * v, 8);
      PROB[i](x, y, w, h, lt, frozen ? C.S3 : t);
    }, { slam: 90 }));
    if (t > l4.t0 && !frozen) { X.save(); X.globalCompositeOperation = 'source-over'; focus(W / 2, H / 2, W * .42, H * .4, 140, boil(t) + 77, INK, 7, 2200); X.restore(); }
  });
  if (t > l4.t0 + .2) sfx(t, 'ゴゴゴ', V ? W * .14 : W * .08, V ? H * .76 : H * .74, V ? 92 : 110, l4.t0 + .2, { path: -Math.PI / 2 + .2, seed: 5, frozen, rot: 0 });
  words(t, 't2', ['TECHNOLOGY.', 'STRATEGY.', 'DESIGN.', 'GROWTH.'], [wt('l03', 'technology'), wt('l03', 'strategy'), wt('l03', 'identity'), wt('l03', 'trust')], C.S3 + 1.3, V ? 70 : 84, { seed: 31, frozen });
}
S2.T.forEach((s, i) => { ev(s - .08, 'ink'); hit(s, 12); ev(s, 'thud', { g: .5 }); });
ev(S2.T[4] + .3, 'pipi'); ev(L('l04').t0, 'rumble', { d: C.S3 - L('l04').t0 }); hit(L('l04').t0 + .05, 18);

// ════════ S3 · time stop → Rahaar breaks the frame ════════
const S3 = (() => {
  const l5 = L('l05'), l6 = L('l06');
  const logoP = V ? Q(W * .05, H * .15, W * .95, H * .45, [0, 0, -14, 0]) : Q(W * .04, H * .19, W * .38, H * .86, [0, 16, 0, 0]);
  const teamP = V ? Q(W * .05, H * .47, W * .95, H * .655, [0, 0, 0, 0]) : Q(W * .4 + 16, H * .19, W * .72, H * .86, [0, 0, -14, 0]);
  const duoP = V ? Q(W * .05, H * .675, W * .95, H * .8, [0, 0, 0, 0]) : Q(W * .74 - 14, H * .19, W * .96, H * .86);
  return { l5, l6, logoP, teamP, duoP, tTeam: wt('l06', 'technology'), tDuo: wt('l06', 'businesses') };
})();
let LOGO_H;
function S3draw(t) {
  const { l5, logoP, teamP, duoP, tTeam, tDuo } = S3;
  if (t < l5.t0) {           // time stop: the pressure page frozen, tone wiped away from the centre, silence
    S2draw(Math.min(t, C.S3));
    const k = eo(seg(t, C.S3, C.S3 + .55));
    X.save(); X.beginPath(); X.arc(W / 2, H * .47, Math.hypot(W, H) * .6 * k, 0, 7); X.fillStyle = PAPER; X.fill(); X.lineWidth = 6; X.strokeStyle = INK; if (k < 1) X.stroke(); X.restore();
    if (k >= 1) {
      const pw = V ? W * .56 : W * .22, ph = pw * .8, qp = Q(W / 2 - pw / 2, H * .47 - ph / 2, W / 2 + pw / 2, H * .47 + ph / 2);
      panel(t, qp, C.S3 + .55, 'D', (x, y, w, h) => { bgTone('q', x, y, w, h, .18); bulb(x + w / 2, y + h * .5, Math.min(w, h) * .3, 1, 1, C.S3); }, { slam: 0 });
    }
    if (t > C.S3 + .35) sfx(t, 'シーン', W / 2 + (V ? 80 : 190), H * (V ? .36 : .3), V ? 80 : 96, C.S3 + .35, { seed: 8, frozen: true, stag: .06, wob: .1 });
    return;
  }
  const lt = t - l5.t0;
  const z = lerp(1.08, 1, eo(seg(lt, 0, 1.2))) * lerp(1, 1.03, seg(t, l5.t0 + 1.2, C.S4));
  cam(t, W / 2, H / 2, z, 0, () => {
    panel(t, logoP, l5.t0, 'U', (x, y, w, h) => { X.fillStyle = INK; X.fillRect(x, y, w, h); focus(x + w / 2, y + h / 2, w * .3, h * .28, 160, boil(t) + 12, PAPER, 8, 2000); }, { bg: INK, slam: 0 });
    // the R mark breaks out of its panel (paper rim)
    const [cx, cy, pw, ph] = ctr(logoP), hgt = Math.min(pw * 1.05, ph * .95) * back(seg(lt, 0, .35), 1.8);
    if (!LOGO_H && IMG.logo) LOGO_H = halo(IMG.logo, 12);
    if (LOGO_H) put(LOGO_H, .5, .5, cx + (V ? 0 : pw * .06), cy - (V ? ph * .08 : ph * .04), hgt, -.04);
    if (lt > .25) star(cx + pw * .3, cy - ph * .32, 40 * back(seg(lt, .25, .45), 2), lt, PAPER, INK);
    panel(t, teamP, tTeam, 'R', (x, y, w, h) => cover('team', x, y, w, h, { fv: V ? .12 : .45, z: lerp(1.06, 1.12, seg(t, tTeam, C.S4)) }), { slam: 70 });
    panel(t, duoP, tDuo, 'R', (x, y, w, h) => cover('duo', x, y, w, h, { fv: V ? .2 : .45, z: 1.05 }), { slam: 70 });
  });
  sfx(t, 'ドンッ', V ? W * .62 : W * .27, V ? H * .43 : H * .8, V ? 100 : 120, l5.t0 + .05, { seed: 21, rot: -.12 });
  title(t, 't3', ['MEET RAHAAR.'], l5.t0 + .25, wt('l06', 'businesses') - .05, { seed: 41, size: V ? 110 : 110 });
  title(t, 't3b', V ? ['CRAFTING STRUCTURAL', 'DIGITAL SOLUTIONS.'] : ['CRAFTING STRUCTURAL DIGITAL SOLUTIONS.'], wt('l06', 'businesses'), C.S4 - .05, { seed: 43, size: V ? 76 : 80 });
  if (!V && t > wt('l06', 'businesses') + 1.2) { const k = eo(seg(t, wt('l06', 'businesses') + 1.2, wt('l06', 'businesses') + 1.5)); X.fillStyle = ACC; X.fillRect(W * .2, TITLE_Y + 26, W * .6 * k, 10); }
}
ev(C.S3, 'freeze'); ev(S3.l5.t0 - .02, 'impact'); hit(S3.l5.t0, 34); ev(S3.l5.t0 + .25, 'kiin');
ev(S3.tTeam - .08, 'ink'); ev(S3.tDuo - .08, 'ink'); hit(S3.tTeam, 8); hit(S3.tDuo, 8); ev(L('l07').t0, 'hit', { g: .6 });

// ════════ S4 · six services fill the page ════════
const SV = [
  { id: 'l08', n: '01', name: 'DIGITAL MARKETING', line: 'Reach the right audience.' },
  { id: 'l09', n: '02', name: 'SEO OPTIMIZATION', line: 'Get discovered. Grow organically.' },
  { id: 'l10', n: '03', name: 'SOFTWARE DEVELOPMENT', line: 'Technology built around your needs.' },
  { id: 'l11', n: '04', name: 'CYBERSECURITY & VAPT', line: 'Find vulnerabilities. Strengthen security.' },
  { id: 'l12', n: '05', name: 'GRAPHICS & BRANDING', line: 'Build a brand people remember.' },
  { id: 'l13', n: '06', name: 'PRODUCT DEVELOPMENT', line: 'From idea to launch.' },
];
const S4 = (() => {
  const x0 = W * .04, x1 = W * .96, y0 = V ? H * .2 : H * .2, y1 = V ? H * .78 : H * .86, g = V ? 22 : 26;
  const cols = V ? 2 : 3, rows = V ? 3 : 2, cw = (x1 - x0 - g * (cols - 1)) / cols, ch = (y1 - y0 - g * (rows - 1)) / rows;
  const P = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const sl = 12 * ((r + c) % 2 ? 1 : -1), a = x0 + c * (cw + g), b = y0 + r * (ch + g); P.push(Q(a, b, a + cw, b + ch, [c ? sl : 0, c < cols - 1 ? sl : 0, c < cols - 1 ? -sl : 0, c ? -sl : 0])); }
  const T = SV.map(s => L(s.id).t0 - .12);
  const end = L('l13').t1 + .2;
  return { P, T, end };
})();
// camera target for slot i: the slot fills the middle of the frame, clear of the title band and subtitles
function slotCam(i) {
  const [cx, cy, w, h] = ctr(S4.P[i]);
  const availW = W * .9, availH = V ? H * .5 : H * .56, z = Math.min(availW / w, availH / h);
  const sy = V ? H * .47 : H * .52;               // where the slot centre sits on screen
  return [cx, cy - (sy - H / 2) / z, z];
}
function S4cam(t) {
  const { T, end } = S4, ov = [W / 2, H / 2, 1];
  let from = ov, to = ov, k = 0;
  if (t < T[0]) { from = ov; to = slotCam(0); k = eio(seg(t, T[0] - .5, T[0])); }
  else if (t >= end) { from = slotCam(5); to = ov; k = eio(seg(t, end, end + .9)); }
  else { let i = T.findIndex((s, j) => t >= s && (j === 5 || t < T[j + 1])); const nx = i < 5 ? T[i + 1] : 1e9; from = slotCam(i); to = i < 5 ? slotCam(i + 1) : from; k = eio(seg(t, nx - .45, nx + .05)); }
  return [lerp(from[0], to[0], k), lerp(from[1], to[1], k), 1 / lerp(1 / from[2], 1 / to[2], k)];
}
const SVC = [
  (x, y, w, h, lt, t) => {   // marketing: phone, posts, hearts rising, chart climbing
    const pw = h * .36, ph = h * .7, px = x + w * .2, py = y + h * .14;
    phoneF(px, py, pw, ph, 5);
    for (let i = 0; i < 3; i++) { const k = eo(seg(lt, .2 + i * .25, .5 + i * .25)); if (k > 0) { X.fillStyle = INK; X.fillRect(px + pw * .1, py + ph * (.12 + i * .28), pw * .8 * k, ph * .06); X.strokeStyle = INK; X.lineWidth = 3; X.strokeRect(px + pw * .1, py + ph * (.2 + i * .28), pw * .8 * k, ph * .14); } }
    for (let i = 0; i < 6; i++) { const ph2 = ((lt * .45 + i / 6) % 1), hx = px + pw * (.9 + .15 * Math.sin(i * 2 + lt * 2)), hy = py + ph * (.9 - ph2 * .95); if (lt > .5) { heart(hx + i * 6, hy, 14 + i % 3 * 5); fl(i % 2 ? INK : PAPER); sk(3); } }
    const cx0 = x + w * .5, cy0 = y + h * .82, cw = w * .42, chh = h * .6, k = eo(seg(lt, .6, 2.2));
    line([[cx0, cy0 - chh], [cx0, cy0], [cx0 + cw, cy0]], 4);
    const n = 5; for (let i = 0; i < n; i++) { const bh = chh * (.18 + i * .17) * eo(seg(lt, .6 + i * .2, 1.1 + i * .2)); X.fillStyle = i === n - 1 ? INK : PAPER; X.fillRect(cx0 + 14 + i * cw / n, cy0 - bh, cw / n - 16, bh); X.strokeStyle = INK; X.lineWidth = 3.5; X.strokeRect(cx0 + 14 + i * cw / n, cy0 - bh, cw / n - 16, bh); }
    draw(() => { X.beginPath(); X.moveTo(cx0 + 10, cy0 - chh * .2); X.lineTo(cx0 + cw * .4, cy0 - chh * .45); X.lineTo(cx0 + cw * .6, cy0 - chh * .38); X.lineTo(cx0 + cw * .95, cy0 - chh * .95); }, k, 6, INK, 1200);
    if (k >= 1) { const ax = cx0 + cw * .95, ay = cy0 - chh * .95; line([[ax - 22, ay + 2], [ax, ay], [ax + 2, ay + 22]], 6); }
  },
  (x, y, w, h, lt, t) => {   // SEO: search bar, results; one result climbs to the top and shines
    const bx = x + w * .1, bw = w * .8, by = y + h * .1, bh = h * .13;
    rr(bx, by, bw, bh, bh / 2); fl(PAPER); sk(5);
    X.beginPath(); X.arc(bx + bw - bh * .6, by + bh / 2, bh * .22, 0, 7); sk(4); line([[bx + bw - bh * .44, by + bh * .66], [bx + bw - bh * .3, by + bh * .82]], 4);
    const typed = Math.floor(clamp((lt - .2) / .06, 0, 14)); for (let i = 0; i < typed; i++) { X.fillStyle = INK; X.fillRect(bx + bh * .5 + i * 16, by + bh * .42, 10, bh * .16); }
    const ry = i => by + bh + h * .08 + i * h * .14, climb = eio(seg(lt, 1.4, 2.6));
    for (let i = 0; i < 4; i++) { const slot = i === 3 ? lerp(3, 0, climb) : (i + (climb > i / 3 * .9 ? 1 : 0) * (i < 3 ? 1 : 0)); const yy = ry(Math.min(slot, 3.0)); if (i === 3) continue; bars(bx + 10, yy, bw * .8, 2, 20 + i, 5, 18); }
    const yy = ry(lerp(3, 0, climb)) - 10;
    if (climb >= 1) { const r = rng(boil(t)); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const rx = bw * .55, ry2 = h * .1; line([[x + w / 2 + Math.cos(a) * rx * .78, yy + 20 + Math.sin(a) * ry2 * .9], [x + w / 2 + Math.cos(a) * rx * (1 + r() * .08), yy + 20 + Math.sin(a) * ry2 * (1.5 + r() * .3)]], 3); } }
    rr(bx, yy - 8, bw, h * .1, 8); fl(climb >= 1 ? INK : PAPER); sk(4);
    X.fillStyle = climb >= 1 ? PAPER : INK; X.fillRect(bx + 18, yy + 6, bw * .45, 9); X.fillRect(bx + 18, yy + 26, bw * .7, 6);
    if (climb >= 1) star(bx + bw - 30, yy + 10, 30 * back(seg(lt, 2.6, 2.8), 2), lt, PAPER, INK);
  },
  (x, y, w, h, lt, t) => {   // software: a site builds itself, an app beside it, code, a payment tick
    const bx = x + w * .06, by = y + h * .1, bw = w * .6, bh = h * .76;
    browser(bx, by, bw, bh, 5);
    const blocks = [[.06, .2, .88, .2], [.06, .45, .4, .45], [.52, .45, .42, .2], [.52, .7, .42, .2]];
    blocks.forEach(([a, b, c, d], i) => { const k = eo(seg(lt, .2 + i * .3, .5 + i * .3)); if (k <= 0) return; X.save(); X.beginPath(); X.rect(bx + bw * a, by + bh * b, bw * c * k, bh * d); X.clip(); toneBox('sw' + i, bx + bw * a, by + bh * b, bw * c, bh * d, () => i ? .25 : .5, 6); X.restore(); X.strokeStyle = INK; X.lineWidth = 3; X.strokeRect(bx + bw * a, by + bh * b, bw * c * k, bh * d); });
    const pw = w * .2, ph = h * .62, px = x + w * .72, py = y + h * .2;
    phoneF(px, py, pw, ph, 5);
    for (let i = 0; i < 3; i++) if (lt > 1.2 + i * .25) { X.strokeStyle = INK; X.lineWidth = 3; X.strokeRect(px + pw * .12, py + ph * (.14 + i * .22), pw * .76, ph * .17); }
    if (lt > 2.2) { const k = back(seg(lt, 2.2, 2.45), 2); X.save(); X.translate(px + pw / 2, py + ph * .86); X.scale(k, k); X.beginPath(); X.arc(0, 0, pw * .2, 0, 7); fl(INK); line([[-pw * .09, 0], [-pw * .02, pw * .07], [pw * .1, -pw * .07]], 5, PAPER); X.restore(); }
    const typed = clamp((lt - .1) / 3, 0, 1), r = rng(77); X.save(); X.beginPath(); X.rect(x, y + h * .9 - 4, w * typed, 30); X.clip();
    for (let i = 0; i < 6; i++) { X.fillStyle = INK; X.fillRect(x + w * .06 + i * w * .11 + (i % 2) * 10, y + h * .9, w * (.05 + r() * .05), 7); } X.restore();
  },
  (x, y, w, h, lt, t) => {   // security: a shield, a scan line over a code wall, cracks found and sealed
    const gx = x + w * .06, gy = y + h * .1, gw = w * .5, gh = h * .78, n = 6, m = 5;
    const scan = (lt * .45) % 1.2;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const bx = gx + i * gw / n, by = gy + j * gh / m, crack = (i * 7 + j * 3) % 11 === 4;
      X.strokeStyle = INK; X.lineWidth = 2.5; X.strokeRect(bx + 3, by + 3, gw / n - 6, gh / m - 6);
      if (crack) { const found = scan > (j + .5) / m || lt > 2.6; const fixed = lt > 2.6 + i * .05; if (!fixed) { line([[bx + 8, by + 8], [bx + gw / n * .4, by + gh / m * .5], [bx + gw / n * .3, by + gh / m * .7], [bx + gw / n - 10, by + gh / m - 8]], found ? 4 : 2.5); if (found) { X.strokeStyle = INK; X.lineWidth = 4; X.strokeRect(bx - 2, by - 2, gw / n + 4, gh / m + 4); } } else { X.fillStyle = INK; X.fillRect(bx + 3, by + 3, gw / n - 6, gh / m - 6); line([[bx + gw / n * .3, by + gh / m * .5], [bx + gw / n * .45, by + gh / m * .68], [bx + gw / n * .72, by + gh / m * .3]], 4, PAPER); } }
    }
    const sy = gy + gh * clamp(scan, 0, 1); if (scan <= 1) { line([[gx - 10, sy], [gx + gw + 10, sy]], 5); toneBox('scan', gx, sy - 30, gw, 30, (u, v) => .5 * v, 5); }
    const cx = x + w * .78, cy = y + h * .46, s = h * .34, k = back(seg(lt, .1, .4), 1.6);
    X.save(); X.translate(cx, cy); X.scale(k, k);
    X.beginPath(); X.moveTo(0, -s); X.quadraticCurveTo(s * .7, -s * .85, s * .8, -s * .65); X.quadraticCurveTo(s * .8, s * .45, 0, s); X.quadraticCurveTo(-s * .8, s * .45, -s * .8, -s * .65); X.quadraticCurveTo(-s * .7, -s * .85, 0, -s); fl(INK); sk(6);
    rr(-s * .28, -s * .05, s * .56, s * .45, 6); fl(PAPER); X.beginPath(); X.arc(0, -s * .05, s * .18, Math.PI, 0); sk(s * .07, PAPER);
    X.beginPath(); X.arc(0, s * .14, s * .06, 0, 7); fl(INK); X.restore();
    if (Math.floor(lt * 3) % 2 && lt < 2.6) rings(cx, cy, s * 1.05, 2, 18, 7, INK, 3);
  },
  (x, y, w, h, lt, t) => {   // branding: a mark constructed on a grid, swatches, type specimen
    const cx = x + w * .3, cy = y + h * .47, s = h * .3;
    X.save(); X.setLineDash([6, 8]); X.lineWidth = 1.5; X.strokeStyle = INK;
    for (let i = -2; i <= 2; i++) { X.beginPath(); X.moveTo(cx + i * s * .5, cy - s * 1.2); X.lineTo(cx + i * s * .5, cy + s * 1.2); X.stroke(); X.beginPath(); X.moveTo(cx - s * 1.2, cy + i * s * .5); X.lineTo(cx + s * 1.2, cy + i * s * .5); X.stroke(); }
    X.restore();
    draw(() => { X.beginPath(); X.arc(cx, cy, s, 0, 7); }, eo(seg(lt, .1, .9)), 2.5, INK, 2000);
    draw(() => { X.beginPath(); X.arc(cx - s * .38, cy, s * .62, 0, 7); }, eo(seg(lt, .4, 1.1)), 2.5, INK, 2000);
    draw(() => { X.beginPath(); X.arc(cx + s * .38, cy, s * .62, 0, 7); }, eo(seg(lt, .6, 1.3)), 2.5, INK, 2000);
    if (lt > 1.4) { const k = eo(seg(lt, 1.4, 1.8)); X.save(); X.beginPath(); X.arc(cx - s * .38, cy, s * .62, 0, 7); X.clip(); X.beginPath(); X.arc(cx + s * .38, cy, s * .62, 0, 7); X.fillStyle = INK; X.globalAlpha = 1; X.save(); X.clip(); X.fillRect(cx - s, cy - s * k, s * 2, s * 2 * k); X.restore(); X.restore(); }
    const sx = x + w * .62, sy = y + h * .12;
    for (let i = 0; i < 5; i++) { const a = -.5 + i * .22 * eo(seg(lt, .8, 1.6)); X.save(); X.translate(sx + w * .05, sy + h * .5); X.rotate(a); X.fillStyle = PAPER; X.fillRect(-w * .03, -h * .45, w * .06, h * .45); X.drawImage(tone('sw5' + i + Math.round(w), w * .06, h * .3, () => .1 + i * .13, 6), -w * .03, -h * .45); X.strokeStyle = INK; X.lineWidth = 3; X.strokeRect(-w * .03, -h * .45, w * .06, h * .45); X.restore(); }
    if (lt > 1.9) text(t, 'Aa', x + w * .83, y + h * .8, h * .26, -1, { f: 'Serif', w: 900, rim: PAPER, rimW: 10, align: 'center', noPop: true });
  },
  (x, y, w, h, lt, t) => {   // product: sticky-note idea → wireframe → live app → launch
    const st = [x + w * .06, x + w * .37, x + w * .68], sw = w * .26, sy = y + h * .2, sh = h * .6;
    // 1 the idea: a sticky note with a coral spark (the idea keeps its colour)
    X.save(); X.translate(st[0] + sw / 2, sy + sh / 2); X.rotate(-.06); X.fillStyle = PAPER; X.fillRect(-sw * .45, -sw * .45, sw * .9, sw * .9); X.strokeStyle = INK; X.lineWidth = 4; X.strokeRect(-sw * .45, -sw * .45, sw * .9, sw * .9); star(0, 0, sw * .25, 0, ACC, INK); X.restore();
    // 2 wireframe (dashed)
    if (lt > .6) { X.save(); X.setLineDash([10, 8]); X.strokeStyle = INK; X.lineWidth = 3; rr(st[1] + sw * .2, sy, sw * .6, sh, 14); X.stroke(); for (let i = 0; i < 3; i++) X.strokeRect(st[1] + sw * .28, sy + sh * (.14 + i * .26), sw * .44, sh * .18); X.restore(); }
    // 3 the live app (solid)
    if (lt > 1.3) { const k = back(seg(lt, 1.3, 1.6), 1.6); X.save(); X.translate(st[2] + sw / 2, sy + sh / 2); X.scale(k, k); phoneF(-sw * .3, -sh / 2, sw * .6, sh, 5); for (let i = 0; i < 3; i++) { X.fillStyle = i === 0 ? INK : PAPER; X.fillRect(-sw * .22, -sh / 2 + sh * (.14 + i * .26), sw * .44, sh * .18); X.strokeStyle = INK; X.lineWidth = 3; X.strokeRect(-sw * .22, -sh / 2 + sh * (.14 + i * .26), sw * .44, sh * .18); } X.restore(); }
    // arrows between the stages, drawn in
    [0, 1].forEach(i => draw(() => { const ax = st[i] + sw * .95, bx = st[i + 1] + sw * .1, yy = sy + sh * .5; X.beginPath(); X.moveTo(ax, yy); X.lineTo(bx, yy); X.moveTo(bx - 16, yy - 14); X.lineTo(bx, yy); X.lineTo(bx - 16, yy + 14); }, eo(seg(lt, .3 + i * .7, .7 + i * .7)), 5, INK, 400));
    if (lt > 1.9) { speed(st[2], y, sw, h, -Math.PI / 2, 26, 5, t, 1400, INK, 2.5); star(st[2] + sw * .85, sy - 6, 26 * back(seg(lt, 1.9, 2.1), 2), lt, PAPER, INK); }
  },
];
function S4draw(t) {
  const { P, T, end } = S4;
  const [cx, cy, z] = S4cam(t);
  const band = V ? H * .175 : H * .175, ovK = t < T[0] ? 1 - eio(seg(t, T[0] - .5, T[0])) : t >= end ? eio(seg(t, end, end + .9)) : 0;
  X.save(); if (ovK < 1) { X.beginPath(); X.rect(0, band * (1 - ovK), W, H); X.clip(); }
  cam(t, cx, cy, z, 0, () => {
    P.forEach((p, i) => {
      if (t < T[i]) { panel(t, p, C.S4 - .3, 'D', (x, y, w, h) => { }, { dash: [18, 12], dashOff: -t * 30, slam: 0, lw: 5 }); return; }
      panel(t, p, T[i], ['R', 'D', 'L', 'U', 'R', 'L'][i], (x, y, w, h, lt) => {
        toneBox('s4' + i, x, y, w, h, (u, v) => .1 + .14 * (1 - Math.hypot(u - .5, v - .5) * 1.4), 8);
        SVC[i](x, y, w, h, lt, t);
        // the coral number tag inside the panel (speaks for Rahaar)
        X.fillStyle = ACC; X.beginPath(); X.moveTo(x, y); X.lineTo(x + 86, y); X.lineTo(x + 70, y + 54); X.lineTo(x, y + 54); X.closePath(); X.fill(); X.lineWidth = 3; X.strokeStyle = INK; X.stroke();
        text(t, SV[i].n, x + 12, y + 44, 42, T[i] + .05, { f: 'Barlow', w: 800, col: INK, noPop: true });
      }, { slam: 80 });
    });
  });
  X.restore();
  if (ovK < 1) { X.fillStyle = INK; X.fillRect(0, band * (1 - ovK) - 3, W, 6); }
  // title band in screen space: number + name (shout) + one line (serif)
  const i = T.findIndex((s, j) => t >= s && (j === 5 || t < T[j + 1]));
  if (i >= 0 && t < end + .9) {
    const t0 = T[i] + .05, t1 = i < 5 ? T[i + 1] - .05 : end + .9;
    const sz = V ? 74 : 80, ny = V ? H * .085 : H * .085;
    X.save(); X.font = `900 ${sz}px Sans`; const wd = Math.min(X.measureText(SV[i].name).width, W * .86); X.restore();
    const szz = sz * Math.min(1, W * .86 / wd), cx = V ? W / 2 : W / 2 + 55;
    const [x0] = slamRow(t, 'sv' + i, [{ s: SV[i].name, t0, t1 }], cx, ny, szz, { seed: 50 + i, rot: -.015 });
    if (V) text(t, SV[i].n, W / 2, ny - 92, 70, t0, { f: 'Barlow', w: 800, col: ACC, rim: INK, rimW: 10, id: 'n' + i, align: 'center' });
    else text(t, SV[i].n, x0 - 24, ny + 30, 88, t0, { f: 'Barlow', w: 800, col: ACC, rim: INK, rimW: 10, id: 'n' + i, align: 'right' });
    tag(t, 'svl' + i, SV[i].line, W / 2, ny + (V ? 96 : 92), V ? 46 : 46, t0 + .35, { f: 'Serif', w: 900, align: 'center' });
  }
}
S4.T.forEach((s, i) => { ev(s - .08, 'ink'); hit(s, 7); ev(s + .05, 'click'); if (i) ev(s - .45, 'paper'); });
ev(S4.end, 'paper');
ev(S4.T[1] + 2.6, 'kiin', { g: .4 }); ev(S4.T[3] + 2.6, 'click', { g: .6 }); ev(S4.T[3] + .6, 'pipi', { g: .35 });

// ════════ S5 · proof: gutter travel through real work ════════
const WORK = [
  { img: 'kripa', name: 'KRIPA THERAPY', line: 'Website for a therapy clinic' },
  { img: 'syf', name: 'SECYOURFLOW', line: 'Cyber-risk command centre' },
  { img: 'flag', name: 'FLAGFORGE', line: 'Cybersecurity CTF platform' },
  { img: 'thaun', name: 'THAUN', line: 'Café & workspace finder app' },
];
const S5 = (() => {
  const PW = V ? W * .86 : W * .58, PH = PW * .58, g = 40;
  const P = WORK.map((w, i) => V ? Q(W / 2 - PW / 2, i * (PH + 190 + g), W / 2 + PW / 2, i * (PH + 190 + g) + PH + 190) : Q(i * (PW + g), 0, i * (PW + g) + PW, PH + 150, [i ? 10 : 0, 10, -10, i ? -10 : 0]));
  const t0 = C.S5, t1 = C.S6 - 1.9, per = (t1 - t0) / 4;
  const T = [0, 3.7, 6.7, 9.7].map(d => t0 + d * (t1 - t0) / 12.7);
  return { P, T, per, pull: t1 };
})();
function S5draw(t) {
  const { P, T, per, pull } = S5;
  const cs = P.map(p => ctr(p));
  let i = 0; for (let j = 0; j < 4; j++) if (t >= T[j]) i = j; const lt = t - T[i];
  const zi = V ? W * .92 / cs[0][2] : Math.min(W * .82 / cs[0][2], H * .66 / cs[0][3]);
  let cx = cs[i][0], cy = cs[i][1];
  if (i < 3) { const k = eio(seg(t, T[i + 1] - .6, T[i + 1])); cx = lerp(cs[i][0], cs[i + 1][0], k); cy = lerp(cs[i][1], cs[i + 1][1], k); }
  const all = bbox(P.flat()), zAll = Math.min(W * .92 / (all[2] - all[0]), (V ? H * .58 : H * .62) / (all[3] - all[1]));
  const kp = eio(seg(t, pull, pull + 1.1));
  cx = lerp(cx, (all[0] + all[2]) / 2, kp); cy = lerp(cy, (all[1] + all[3]) / 2, kp);
  const z = 1 / lerp(1 / zi, 1 / zAll, kp);
  const sy = V ? H * .5 : H * .53, band = H * (V ? .17 : .175);
  const showBand = t >= L('l14').t0 + .7;
  X.save(); if (showBand) { X.beginPath(); X.rect(0, band, W, H); X.clip(); }
  cam(t, cx, cy - (sy - H / 2) / z, z, 0, () => {
    P.forEach((p, j) => panel(t, p, C.S5 + j * .12, j % 2 ? 'L' : 'R', (x, y, w, h, l) => {
      toneBox('s5' + j, x, y, w, h, (u, v) => .08 + .22 * v, 9);
      const sw = w * .86, sh = sw * (IMG[WORK[j].img] ? IMG[WORK[j].img].height / IMG[WORK[j].img].width : .5) , bx = x + (w - sw) / 2, by = y + 30;
      browser(bx - 8, by - 34, sw + 16, sh + 42, 5);
      X.save(); X.beginPath(); X.rect(bx, by, sw, sh); X.clip(); cover(WORK[j].img, bx, by, sw, sh); X.restore(); X.strokeStyle = INK; X.lineWidth = 3; X.strokeRect(bx, by, sw, sh);
      const ty = by + sh + (V ? 70 : 72);
      X.fillStyle = ACC; X.fillRect(bx, ty - 50, 16, 64);
      text(t, WORK[j].name, bx + 34, ty, V ? 58 : 56, C.S5 + .05, { f: 'Barlow', w: 800, rim: PAPER, rimW: 10, id: 'wn' + j });
      if (V) text(t, WORK[j].line, bx + 34, ty + 52, 40, C.S5 + .1, { f: 'Serif', w: 900, id: 'wl' + j, noPop: true });
      else text(t, WORK[j].line, bx + sw, ty, 38, C.S5 + .1, { f: 'Serif', w: 900, align: 'right', id: 'wl' + j, noPop: true });
    }, { slam: 60 }));
  });
  X.restore();
  if (showBand) { X.fillStyle = INK; X.fillRect(0, band - 3, W * eo(seg(t, L('l14').t0 + .7, L('l14').t0 + 1)), 6); }
  title(t, 't5a', V ? ['BUILT TO SOLVE', 'REAL PROBLEMS.'] : ['BUILT TO SOLVE REAL PROBLEMS.'], L('l14').t0 + 1.0, wt('l15', 'create') - .05, { seed: 61, size: V ? 84 : 84 });
  title(t, 't5b', V ? ['DESIGNED TO MOVE', 'BUSINESSES FORWARD.'] : ['DESIGNED TO MOVE BUSINESSES FORWARD.'], wt('l15', 'create'), C.S6 - .05, { seed: 63, size: V ? 80 : 84 });
}
S5.T.forEach((s, j) => { ev(C.S5 + j * .12 - .08, 'ink', { g: .6 }); if (j) ev(s - .6, 'paper'); }); ev(S5.pull, 'paper', { g: 1.2 });

// ════════ S6 · how we work ════════
const S6 = (() => {
  const big = V ? Q(W * .05, H * .2, W * .95, H * .52, [0, 0, -12, 0]) : Q(W * .04, H * .19, W * .62, H * .86, [0, 14, 0, 0]);
  const side = V ? Q(W * .05, H * .54, W * .95, H * .78, [-12, 0, 0, 0]) : Q(W * .64 + 14, H * .19, W * .96, H * .86);
  return { big, side, tSide: L('l18').t0 - .1 };
})();
function S6draw(t) {
  const { big, side, tSide } = S6;
  const z = lerp(1, 1.05, eio(seg(t, C.S6, C.S7)));
  cam(t, W / 2, H / 2, z, 0, () => {
    panel(t, big, C.S6, 'R', (x, y, w, h, lt) => {
      cover('table', x, y, w, h, { fv: .5, z: lerp(1.04, 1.12, seg(t, C.S6, C.S7)) });
      const r = rng(4); for (let i = 0; i < 6; i++) { const ph = (lt * .25 + r()) % 1; star(x + w * (.08 + r() * .84), y + h * (1 - ph), (10 + r() * 16) * Math.sin(ph * Math.PI), lt * .8 + i, PAPER, INK); }
    }, { slam: 60 });
    panel(t, side, tSide, 'L', (x, y, w, h) => cover('desk', x, y, w, h, { fv: .45, z: lerp(1.05, 1.1, seg(t, tSide, C.S7)) }), { slam: 70 });
  });
  words(t, 't6', ['THINK.', 'CREATE.', 'BUILD.', 'EVOLVE.'], [L('l17').t0 + .1, wt('l17', 'creativity'), wt('l18', 'build'), wt('l18', 'exists')], C.S7 - .05, V ? 84 : 96, { seed: 71 });
}
ev(C.S6 - .08, 'ink'); ev(S6.tSide - .08, 'ink');
[L('l17').t0 + .1, wt('l17', 'creativity'), wt('l18', 'build'), wt('l18', 'exists')].forEach(s => ev(s, 'click', { g: .7 }));

// ════════ S7 · the empty panel again → the end card ════════
const S7 = (() => {
  const M = V ? Q(W * .08, H * .2, W * .92, H * .62) : Q(W * .25, H * .2, W * .75, H * .82);
  const F = V ? Q(W * .03, H * .05, W * .97, H * .8) : Q(W * .02, H * .035, W * .98, H * .965);
  return { M, F, tFill: L('l20').t0 - .15 };
})();
let LOGO_H2;
function S7draw(t) {
  const { M, F, tFill } = S7;
  const kf = eio(seg(t, tFill, tFill + .5));
  const pts = M.map((p, i) => [lerp(p[0], F[i][0], kf), lerp(p[1], F[i][1], kf)]);
  if (t < tFill) {
    panel(t, M, C.S7, 'D', (x, y, w, h, lt) => {
      bgTone('s7', x, y, w, h, .2);
      if (Math.floor(lt * 2.2) % 2 === 0 || lt < .3) star(x + w / 2, y + h * .48, Math.min(w, h) * .09, lt * .4, ACC, INK);
      text(t, 'YOUR IDEA', x + w / 2, y + h * .7, V ? 54 : 50, C.S7 + .4, { f: 'Barlow', w: 800, align: 'center', id: 'yi', ls: 6 });
    }, { dash: [26, 16], dashOff: -t * 40, slam: 0 });
    title(t, 't7', ['HAVE AN IDEA?'], C.S7 + .1, tFill, { seed: 81, size: V ? 110 : 110 });
    return;
  }
  // the panel fills and opens into the last page
  panel(t, pts, tFill, 'D', (x, y, w, h, lt) => {
    X.fillStyle = PAPER; X.fillRect(x, y, w, h);
    toneBox('s7e' + V, x, y, w, h, (u, v) => .26 * Math.max(0, Math.hypot(u - .5, v - .42) - .18) * 2.4, 9);
  }, { slam: 0 });
  const [cx, cy, fw, fh] = ctr(pts), lt = t - tFill;
  const ka = seg(lt, .35, .4);
  if (ka <= 0) return;
  if (!LOGO_H2 && IMG.logo) LOGO_H2 = halo(IMG.logo, 10);
  const lh = (V ? H * .2 : H * .3) * back(seg(lt, .35, .65), 1.7);
  const ly = V ? H * .24 : H * .29;
  if (LOGO_H2) put(LOGO_H2, .5, .5, W / 2, ly, lh, 0);
  star(W / 2 + lh * .42, ly - lh * .42, 34 * back(seg(lt, .7, .9), 2), lt * .6, PAPER, INK);
  const by = V ? H * .43 : H * .6;
  text(t, 'RAHAAR', W / 2, by, V ? 150 : 150, tFill + .55, { f: 'Sans', align: 'center', id: 'brand', ls: V ? 10 : 16, rim: PAPER, rimW: 20 });
  X.fillStyle = ACC; const ul = eo(seg(t, tFill + .8, tFill + 1.2)) * (V ? 620 : 640); X.fillRect(W / 2 - ul / 2, by + 26, ul, 12);
  text(t, 'Crafting Structural Digital Solutions.', W / 2, by + (V ? 100 : 104), V ? 48 : 52, tFill + 1.0, { f: 'Serif', w: 900, align: 'center', id: 'tagline', noPop: true });
  slamRow(t, 'cta', [{ s: "LET'S BUILD WHAT'S NEXT.", t0: tFill + 1.6 }], W / 2, by + 205, V ? 66 : 70, { seed: 91 });
  text(t, 'www.rahaar.com', W / 2, by + (V ? 310 : 300), V ? 60 : 56, tFill + 2.0, { f: 'Barlow', w: 800, align: 'center', id: 'url', ls: 3, col: INK });
  // colophon box
  if (t > tFill + 2.3) {
    const k = eo(seg(t, tFill + 2.3, tFill + 2.5)), s = 'Kathmandu, Nepal  |  Working Beyond Borders', size = V ? 34 : 32;
    X.save(); X.font = `600 ${size}px Barlow`; const tw = X.measureText(s).width; X.restore();
    const bw = (tw + 60) * k, bh = size * 1.9, bx = W / 2 - bw / 2, byy = by + (V ? 370 : 345);
    X.fillStyle = INK; X.fillRect(bx + 6, byy + 6, bw, bh); X.fillStyle = PAPER; X.fillRect(bx, byy, bw, bh); X.lineWidth = 4; X.strokeStyle = INK; X.strokeRect(bx, byy, bw, bh);
    if (k >= 1) text(t, s, W / 2, byy + bh * .66, size, tFill + 2.5, { f: 'Barlow', w: 600, align: 'center', id: 'colo', noPop: true });
  }
}
ev(C.S7 - .08, 'ink'); ev(S7.tFill - .05, 'impact', { g: .7 }); hit(S7.tFill, 16); ev(S7.tFill + .4, 'kiin'); ev(S7.tFill + 1.6, 'hit', { g: .5 });

// ════════ render ════════
const SECT = [['S1', S1draw], ['S2', S2draw], ['S3', S3draw], ['S4', S4draw], ['S5', S5draw], ['S6', S6draw], ['S7', S7draw]];
const FLASH = [[L('l05').t0, true], [C.S4, false], [C.S5, true], [S7.tFill, false]];
function render(t) {
  TX.length = 0;
  X.setTransform(1, 0, 0, 1, 0, 0);
  X.fillStyle = PAPER; X.fillRect(0, 0, W, H);
  let k = 0; for (let i = 0; i < SECT.length; i++) if (t >= C[SECT[i][0]]) k = i;
  SECT[k][1](t);
  for (const [at, inv] of FLASH) if (flash(t, at, inv)) break;
  X.setTransform(1, 0, 0, 1, 0, 0);
  subs(t);
  grain();
}

await Promise.all(['logo', 'team', 'duo', 'table', 'desk', 'kripa', 'syf', 'flag', 'thaun'].map(load));
await document.fonts.load('900 40px Serif'); await document.fonts.load('900 40px Sans'); await document.fonts.load('40px Dela');
await document.fonts.load('800 40px Barlow'); await document.fonts.load('600 40px Barlow');
makeGrain();
EV.sort((a, b) => a.t - b.t);
window.DUR = TL.dur;
window.EV = EV;
window.TEXTS = () => TX.slice();
window.render = render;
window.READY = true;
