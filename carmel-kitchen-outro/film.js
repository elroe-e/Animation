// Carmel Kitchen — 3-second Art Deco outro. Deterministic in t (seconds).
import * as D from './engine/deco.js';
import { titleBar, goldText, measure, FONTS } from './engine/type.js';
const { C, TAU, clamp, lerp, seg, ss, eio, eo, back, mix, rgba } = D;

export const DUR = 3.0;
const W = 1920, H = 1080, CX = 960;

// ---- the single timeline (seconds); mix.py reads the same numbers through events.json ----
export const T = {
  seam: 0.00,                 // gold seam ignites
  doors: [0.04, 0.50],        // leaves swing open
  arch: [0.12, 0.60],         // arch keylines engrave
  cloche: [0.40, 0.66],       // dome rises into place
  hit: 0.50,                  // brass + chime: the name arrives
  title: [0.42, 0.98],        // titleBar p 0→1 (letters rise ≈ 0.66–0.90)
  tag: [1.00, 1.30],          // tagline
  chase: [1.40, 2.20],        // bulbs run up both sides of the arch
  sheen: [1.95, 2.55],        // light sweeps the gold
  lid: [2.30, 2.80],          // the lid tips up, then settles shut
  ding: 2.42,                 // service bell
};

export function events() {
  return [
    { t: T.seam, type: 'switch' },
    { t: T.doors[0], type: 'doors', dur: T.doors[1] - T.doors[0] },
    { t: 0.0, type: 'harp_gliss', dur: T.hit },
    { t: T.hit, type: 'hit' },
    { t: T.tag[0], type: 'tag' },
    ...Array.from({ length: 8 }, (_, i) => ({ t: T.chase[0] + i * (T.chase[1] - T.chase[0]) / 8, type: 'relay', i })),
    { t: T.sheen[0] + .05, type: 'sparkle_run' },
    { t: T.lid[0], type: 'lid' },
    { t: T.ding, type: 'ding' },
    { t: T.lid[1] - .04, type: 'lid_close' },
  ];
}

const NAME = 'CARMEL KITCHEN', TAG = 'WHERE EVERY MEAL SHINES';
const BURG = '#8a1a33';

// ---- layout (world = screen at camera scale 1) ----
const ARCH = { base: 548, w: 400, h: 420 };
const TITLE_Y = 690, TAG_Y = 818, TITLE_SIZE = 92;

function camScale(t) {
  return lerp(1.10, 1.0, eio(seg(t, 0, .75))) + .035 * ss(seg(t, 1.2, 3.0));
}

// ---------- background ----------
function background(g, t) {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#0e0a08'); gr.addColorStop(.62, '#120d0a'); gr.addColorStop(1, '#0b231d');
  g.fillStyle = gr; g.fillRect(-200, -200, W + 400, H + 400);
  const k = eo(seg(t, .06, .7));
  // wedge sunburst behind everything, from the arch's heart
  D.sunburst(g, CX, ARCH.base - 120, { rays: 64, r0: 0, r1: 1500 * k + 1, mode: 'wedges', colorA: 'rgba(201,162,75,.055)', rot: t * .02 });
  D.sunburst(g, CX, ARCH.base - 120, { rays: 64, r0: 300, r1: lerp(300, 1400, k), mode: 'lines', w: 1.2, alpha: .22 * k, rot: t * .02, sheen: .5 });
  D.glow(g, CX, ARCH.base - 160, 620, '#ffcf7a', .12 * k);
  D.glow(g, CX, H + 120, 900, '#1d6b57', .35 * k, .45);
}

// ---------- emblem: stepped arch + cloche ----------
function archPts(dw = 0, dh = 0) { return D.stepArchPts(CX, ARCH.base, ARCH.w + dw, ARCH.h + dh, { steps: 3, crown: 'round' }); }

function resample(pts, n) {
  const L = D.polyLen(pts), out = [];
  for (let i = 0; i < n; i++) { const q = D.polyPart(pts, (i + .5) / n); out.push(q[q.length - 1]); }
  return out;
}
const BULB_N = 30;
let BULBS = null;

function bulbs(g, t) {
  if (!BULBS) BULBS = resample(archPts(64, 34), BULB_N);
  const on = seg(t, T.hit - .02, T.hit + .02);
  if (on <= 0) return;
  // ignition overshoot ≈1.6× settling in 0.18 s
  const ig = t < T.hit ? 0 : 1 + .6 * Math.exp(-(t - T.hit) / .06) * (t - T.hit < .18 ? 1 : 0);
  const ch = seg(t, T.chase[0], T.chase[1]);
  for (let i = 0; i < BULB_N; i++) {
    // position along each side from the base (0) to the crown (1): symmetric chase
    const side = i < BULB_N / 2 ? i / (BULB_N / 2 - 1) : (BULB_N - 1 - i) / (BULB_N / 2 - 1);
    let lvl = .55 * ig;
    if (ch > 0 && ch < 1) { const d = Math.abs(side - lerp(-.15, 1.15, ch)); lvl += .9 * Math.exp(-d * d / .012); }
    const [x, y] = BULBS[i];
    D.glow(g, x, y, 26 * (.6 + lvl), '#ffc45c', .5 * Math.min(1.4, lvl));
    g.beginPath(); g.arc(x, y, 5.2, 0, TAU); g.fillStyle = mix('#6f5220', '#fffaf0', clamp(lvl)); g.fill();
    g.beginPath(); g.arc(x, y, 6.6, 0, TAU); g.strokeStyle = C.gold0; g.lineWidth = 1.4; g.stroke();
  }
}

function emblem(g, t, sheen) {
  const pa = eio(seg(t, T.arch[0], T.arch[1]));
  if (pa <= 0) return;
  const inner = archPts(-2 * 3 * 14, -3 * 14);
  // lacquer window with an emerald heart
  g.save();
  g.globalAlpha = ss(seg(t, T.arch[0] + .1, T.arch[1]));
  const rg = g.createRadialGradient(CX, ARCH.base - 60, 10, CX, ARCH.base - 160, 380);
  rg.addColorStop(0, '#1b4b3e'); rg.addColorStop(.55, '#0c2a22'); rg.addColorStop(1, '#070605');
  g.fillStyle = rg; g.fill(D.toPath(inner, true));
  g.restore();
  // fan of rays inside the window, and the gold rings
  archRings(g, pa, sheen);
  // plinth: stepped base with chevron wings
  const pl = eio(seg(t, T.arch[0] + .1, T.arch[1] + .05));
  if (pl > 0) {
    const half = (ARCH.w / 2 + 70) * pl;
    D.gline(g, [[CX - half, ARCH.base + 10], [CX + half, ARCH.base + 10]], { w: 3, double: 6, sheen });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x0 = CX + s * (ARCH.w / 2 + 30 + i * 22) * pl, y = ARCH.base - 6;
        D.gline(g, [[x0, y + 16], [x0 + s * 14, y], [x0 + s * 28, y + 16]], { w: 2, sheen, alpha: pl });
      }
    }
  }
  cloche(g, t, inner, sheen);
}

// the arch engraves itself up both sides at once, meeting at the crown (everything unfolds from the axis)
function archRings(g, pa, sheen) {
  const rings = 3, gap = 14;
  const inner = archPts(-2 * rings * gap, -rings * gap);
  g.save(); g.clip(D.toPath(inner, true));
  const top = Math.min(...inner.map(p => p[1]));
  D.sunburst(g, CX, ARCH.base, { rays: 36, r0: 0, r1: (ARCH.base - top) * 1.2 * pa, a0: Math.PI, a1: TAU, mode: 'lines', w: 1.4, alpha: .5 * pa, sheen });
  g.restore();
  for (let i = 0; i <= rings; i++) {
    const pts = archPts(-2 * i * gap, -i * gap), n = pts.length, half = Math.floor(n / 2);
    const L = pts.slice(0, half + 1), R = pts.slice(half).reverse();
    const part = clamp(pa * 1.25 - i * .08);
    for (const side of [L, R]) D.gline(g, side, { w: i === 0 ? 3.1 : 1.9, part, glow: i === 0 ? .5 * (1 - pa) + .25 : 0, sheen: sheen + i * .05 });
  }
}

function domePts(cx, base, rw, rh) {
  const o = [];
  for (let i = 0; i <= 40; i++) { const a = Math.PI + Math.PI * i / 40; o.push([cx + Math.cos(a) * rw, base + Math.sin(a) * rh]); }
  return o;
}

function cloche(g, t, inner, sheen) {
  const k = eo(seg(t, T.cloche[0], T.cloche[1]));
  if (k <= 0) return;
  const base = ARCH.base - 14, rw = 118, rh = 112;
  g.save();
  g.clip(D.toPath(inner, true));
  g.translate(0, (1 - k) * 60);
  g.globalAlpha = k;
  // platter
  const plat = [[CX - 150, base + 4], [CX + 150, base + 4], [CX + 132, base + 16], [CX - 132, base + 16]];
  g.fillStyle = D.goldGrad(g, CX - 150, base, CX + 150, base + 16, { sheen: .3 + sheen * .4 });
  g.fill(D.toPath(plat, true));
  D.gline(g, plat, { w: 1.6, closed: true, sheen });

  // the lid: tips up around its right foot, then settles shut
  const lt = t > T.lid[0] && t < T.lid[1] ? 1 : 0;
  // up with a little overshoot, hold for the gleam, then settle shut (a tiny bounce) so the last frame is the clean mark
  const down = seg(t, T.lid[1] - .26, T.lid[1]);
  const ang = -0.30 * back(seg(t, T.lid[0], T.lid[0] + .16), 2.2) * (1 - ss(down)) + (down > .85 ? -.015 * Math.sin(Math.PI * seg(down, .85, 1)) : 0);
  const px = CX + rw, py = base;
  // light escaping from under the lid
  if (lt > 0) {
    const a = clamp(-ang / .3);
    D.glow(g, CX - 20, base - 6, 240, '#ffd98a', .75 * a, .45);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const aa = Math.PI + .25 + i * .07 - .02 * i;
      D.beam(g, CX - 30, base - 2, aa - .3, 380 * a, 18, .08 * a, '#ffe6a3');
    }
    g.restore();
  }
  g.save();
  g.translate(px, py); g.rotate(ang); g.translate(-px, -py);
  const dome = domePts(CX, base, rw, rh);
  D.airbrush(g, dome, { base: BURG, dir: -2.3, rim: 4, rimColor: C.gold2 });
  D.gline(g, [...dome, dome[0]], { w: 2.4, sheen });
  // deco banding on the dome: three thin gold meridians + one latitude band
  for (const f of [-.5, 0, .5]) {
    const pts = [];
    for (let i = 0; i <= 20; i++) { const a = Math.PI + Math.PI * i / 20; const yy = base + Math.sin(a) * rh; const xx = CX + f * rw * Math.sqrt(Math.max(0, 1 - Math.pow((yy - base) / rh, 2))); pts.push([xx, yy]); }
    D.gline(g, pts.slice(0, 11), { w: 1.1, sheen, alpha: .75 });
  }
  const bandY = base - rh * .28, bx = rw * Math.sqrt(1 - .28 * .28);
  D.gline(g, [[CX - bx, bandY], [CX + bx, bandY]], { w: 1.6, double: 3.5, sheen });
  // rim band and knob
  D.gline(g, [[CX - rw - 6, base], [CX + rw + 6, base]], { w: 4, sheen });
  const kn = [[CX - 10, base - rh - 2], [CX - 18, base - rh - 14], [CX, base - rh - 30], [CX + 18, base - rh - 14], [CX + 10, base - rh - 2]];
  g.fillStyle = D.goldGrad(g, CX - 18, base - rh - 30, CX + 18, base - rh, { sheen: .2 + sheen * .5 }); g.fill(D.toPath(kn, true));
  D.gline(g, kn, { w: 1.4, closed: true, sheen });
  g.restore();
  g.restore();
  // sparkle from the gap (outside the clip so it can flare)
  const sp = seg(t, T.ding - .06, T.ding + .34);
  if (sp > 0 && sp < 1) {
    const e = Math.sin(Math.PI * sp);
    D.sparkle(g, CX - rw + 30, base - 34, 46 * e, { rot: sp * .6, alpha: e });
    D.sparkle(g, CX - 40, base - 24, 22 * e, { rot: -sp * .4, alpha: e * .8 });
  }
}

// ---------- tagline ----------
function tagline(g, t) {
  const k = seg(t, T.tag[0], T.tag[1]);
  if (k <= 0) return;
  const size = 36, track = 13;
  const tw = measure(g, TAG, size, FONTS.sans, track, 600);
  const wing = eio(seg(k, 0, .75)), txt = ss(seg(k, .15, .85));
  // chevron wings unfold from the centre outwards
  const gap = tw / 2 + 34;
  for (const s of [-1, 1]) {
    const L = 150 * wing;
    if (L > 1) {
      D.gline(g, [[CX + s * gap, TAG_Y - 12], [CX + s * (gap + L), TAG_Y - 12]], { w: 2, sheen: .5 });
      D.gline(g, [[CX + s * (gap + 14), TAG_Y - 4], [CX + s * (gap + L * .7), TAG_Y - 4]], { w: 1.1, sheen: .5 });
      D.gline(g, [[CX + s * (gap + 14), TAG_Y - 20], [CX + s * (gap + L * .7), TAG_Y - 20]], { w: 1.1, sheen: .5 });
      const dx = CX + s * (gap + L + 12), dy = TAG_Y - 12;
      g.save(); g.globalAlpha = wing;
      g.beginPath(); g.moveTo(dx - 8, dy); g.lineTo(dx, dy - 8); g.lineTo(dx + 8, dy); g.lineTo(dx, dy + 8); g.closePath();
      g.fillStyle = D.goldGrad(g, dx - 8, dy - 8, dx + 8, dy + 8, { sheen: .5 }); g.fill(); g.restore();
    }
  }
  g.save();
  g.beginPath(); g.rect(0, TAG_Y - 60, W, 72); g.clip();
  g.globalAlpha = txt;
  g.font = `600 ${size}px Josefin`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if ('letterSpacing' in g) g.letterSpacing = `${track}px`;
  const y = TAG_Y + (1 - txt) * 26;
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(TAG, CX + track / 2 + 1.5, y + 2);
  g.fillStyle = C.ivory; g.fillText(TAG, CX + track / 2, y);
  g.restore();
}

// ---------- the doors ----------
let LEAF = null;
function leafCanvas() {
  // one leaf (left), drawn once: lacquer, gold border, chevron inlay, half a sunburst medallion at the seam
  const c = new OffscreenCanvas(960, 1080), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 960, 0);
  gr.addColorStop(0, '#060504'); gr.addColorStop(.7, '#15100c'); gr.addColorStop(1, '#0c0907');
  g.fillStyle = gr; g.fillRect(0, 0, 960, 1080);
  D.gline(g, D.rectPts(44, 44, 960 - 44 - 18, 1080 - 88), { w: 2.6, double: 7, bb: [0, 0, 960, 1080] });
  // chevron columns
  for (let i = 0; i < 9; i++) D.gline(g, [[120, 140 + i * 96], [230, 100 + i * 96], [340, 140 + i * 96]], { w: 1.6, sheen: .45, bb: [0, 0, 960, 1080], alpha: .8 });
  for (let i = 0; i < 9; i++) D.gline(g, [[120, 160 + i * 96], [230, 120 + i * 96], [340, 160 + i * 96]], { w: 1, sheen: .45, bb: [0, 0, 960, 1080], alpha: .45 });
  D.gline(g, [[440, 90], [440, 990]], { w: 1.4, double: 5, bb: [0, 0, 960, 1080] });
  // half medallion at the seam
  g.save(); g.beginPath(); g.rect(0, 0, 960, 1080); g.clip();
  D.sunburst(g, 960, 540, { rays: 40, r0: 40, r1: 250, mode: 'lines', w: 2, a0: Math.PI / 2, a1: Math.PI * 1.5, sheen: .5 });
  D.gline(g, D.arcPts(960, 540, 260, Math.PI / 2, Math.PI * 1.5, 48), { w: 3, double: 7, bb: [700, 280, 960, 800] });
  D.gline(g, D.arcPts(960, 540, 120, Math.PI / 2, Math.PI * 1.5, 32), { w: 2, bb: [700, 280, 960, 800] });
  g.restore();
  // initial plate: CK in Limelight, split across the seam
  g.save(); g.font = '120px Limelight'; g.textAlign = 'right'; g.textBaseline = 'middle';
  g.fillStyle = D.goldGrad(g, 840, 480, 960, 600, { sheen: .55 }); g.fillText('C', 952, 548); g.restore();
  return c;
}
let LEAF_R = null;
function leafRight() {
  const c = new OffscreenCanvas(960, 1080), g = c.getContext('2d');
  g.translate(960, 0); g.scale(-1, 1); g.drawImage(LEAF, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // the right leaf carries the K (not mirrored)
  g.fillStyle = 'rgba(0,0,0,0)';
  g.save(); g.font = '120px Limelight'; g.textAlign = 'left'; g.textBaseline = 'middle';
  // cover the mirrored C with lacquer before writing K
  const rg = g.createRadialGradient(0, 540, 0, 0, 540, 118); rg.addColorStop(0, '#0d0a08'); rg.addColorStop(1, '#0d0a08');
  g.fillStyle = rg; g.beginPath(); g.arc(0, 540, 116, -Math.PI / 2, Math.PI / 2); g.fill();
  g.fillStyle = D.goldGrad(g, 0, 480, 120, 600, { sheen: .55 }); g.fillText('K', 8, 548); g.restore();
  return c;
}

function doors(g, t) {
  const k = eio(seg(t, T.doors[0], T.doors[1]));
  if (k >= 1) return;
  if (!LEAF) { LEAF = leafCanvas(); LEAF_R = leafRight(); }
  const th = k * Math.PI * .49;           // leaf angle (0 = closed)
  const N = 60, sw = 960 / N;
  for (const side of [-1, 1]) {
    const img = side < 0 ? LEAF : LEAF_R;
    for (let i = 0; i < N; i++) {
      // u: 0 at the hinge (screen edge) → 1 at the seam
      const u0 = i / N, u1 = (i + 1) / N;
      // true pinhole projection: the hinge stays on the frame edge, the free edge swings toward the camera
      const proj = u => { const z = 1 - 960 * u * Math.sin(th) / 1700; return { x: 960 + (-960 + 960 * u * Math.cos(th)) / z, s: 1 / z }; };
      const a = proj(u0), b = proj(u1);
      const sx = side < 0 ? i * sw : 960 - (i + 1) * sw;
      const xa = side < 0 ? a.x : W - a.x, xb = side < 0 ? b.x : W - b.x;
      const x = Math.min(xa, xb), w = Math.abs(xb - xa) + .8, hs = (a.s + b.s) / 2;
      const hh = 1080 * hs;
      g.drawImage(img, sx, 0, sw, 1080, x, 540 - hh / 2, w, hh);
    }
    // shade the leaf as it turns away from the light
    const ez = 1 - 960 * Math.sin(th) / 1700, ex = 960 + (-960 + 960 * Math.cos(th)) / ez, es = 1 / ez;
    g.save();
    g.beginPath();
    if (side < 0) { g.moveTo(0, 0); g.lineTo(ex, 540 - 540 * es); g.lineTo(ex, 540 + 540 * es); g.lineTo(0, 1080); }
    else { g.moveTo(W, 0); g.lineTo(W - ex, 540 - 540 * es); g.lineTo(W - ex, 540 + 540 * es); g.lineTo(W, 1080); }
    g.closePath(); g.fillStyle = `rgba(0,0,0,${.55 * k})`; g.fill();
    g.restore();
  }
  // the seam: a gold point ignites, becomes a line of light, then follows the gap
  const ig = seg(t, T.seam, T.seam + .1);
  const flash = 1 + .6 * Math.exp(-t / .05);
  const glowA = (1 - k) * flash;
  D.glow(g, CX, 540, 140 + 500 * ig, '#ffcf7a', .55 * glowA, 1.6);
  if (k < .15) {
    const L = 540 * eo(ig);
    D.gline(g, [[CX, 540 - L], [CX, 540 + L]], { w: 3, glow: 1, alpha: 1 - k / .15 });
  }
}

// ---------- frame ----------
export function renderLogo(g) { renderFilm(g, 1.9, { still: true }); }
export function renderFilm(g, t, { still = false } = {}) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const s = still ? 1 : camScale(t);
  g.save();
  g.translate(CX, 540); g.scale(s, s); g.translate(-CX, -540);
  background(g, t);
  const sheen = lerp(-.45, 1.45, ss(seg(t, T.sheen[0], T.sheen[1])));
  emblem(g, t, t < T.sheen[0] ? .4 : sheen);
  bulbs(g, t);
  const p = seg(t, T.title[0], T.title[1]);
  const tsheen = t < T.title[1] ? lerp(-.45, 1.45, seg(t, .62, T.title[1])) : t < T.sheen[0] ? 1.45 : sheen;
  titleBar(g, NAME, CX, TITLE_Y, { p, size: TITLE_SIZE, track: 10, wings: true, sheen: tsheen });
  tagline(g, t);
  g.restore();
  D.vignette(g, W, H, .5);
  doors(g, t);
}

// every text on screen, for readcheck
export function texts(t) {
  const out = [];
  const s = camScale(t), m = (x, y) => [CX + (x - CX) * s, 540 + (y - 540) * s];
  if (t >= .9) { const tw = 980; const [x0, y0] = m(CX - tw / 2, TITLE_Y - 60), [x1, y1] = m(CX + tw / 2, TITLE_Y + 50); out.push({ id: 'name', text: NAME, x0, y0, x1, y1 }); }
  if (t >= T.tag[1]) { const tw = 760; const [x0, y0] = m(CX - tw / 2, TAG_Y - 34), [x1, y1] = m(CX + tw / 2, TAG_Y + 8); out.push({ id: 'tag', text: TAG, x0, y0, x1, y1 }); }
  return out;
}
