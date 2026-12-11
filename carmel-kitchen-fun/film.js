// Carmel Kitchen — 5-second outro in the Rhythm Game Show style. Pure function of t (seconds).
export const BPM = 144, B = 60 / BPM, BAR = 4 * B;
export const at = (bar, beat = 0) => (bar * 4 + beat) * B;
export const DUR = 5.0;

const W = 1920, H = 1080, CX = 960;
const INK = '#1d1a2b', WHITE = '#ffffff', CREAM = '#fff4de';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ei = t => t * t;
const eo = t => 1 - (1 - t) * (1 - t);
const back = (t, s = 2.2) => { t = clamp(t) - 1; return 1 + t * t * ((s + 1) * t + s); };
const wob = (dt, a = .3, k = 30, tau = .12) => dt < 0 ? 0 : a * Math.exp(-dt / tau) * Math.cos(k * dt);

// ---------- the grid (one table; the score reads it through events.json) ----------
export const T = {
  chefLand: at(0, 1),
  dip: at(0, 1.5),
  flips: [at(0, 2), at(0, 2.5), at(0, 3), at(0, 3.5)],
  cut: at(1, 0),
  glyph0: at(1, .25), glyphStep: B / 8,              // 32nd notes
  lands: [at(1, 1), at(1, 1.5), at(1, 2), at(1, 2.5)],
  tag: at(1, 2),
  groove: at(1, 3),
  photo: at(2, 2),
};
const NAME = 'CARMEL KITCHEN', TAG = 'Come Hungry!';

export function events() {
  const ev = [{ t: 0, type: 'kick' }, { t: 0, type: 'fall' }, { t: T.chefLand, type: 'land', pitch: 60 }, { t: T.dip, type: 'dip' }];
  T.flips.forEach((t, i) => ev.push({ t, type: 'flip', i, pitch: [84, 88, 91, 96][i] }));
  ev.push({ t: T.cut, type: 'cut' });
  [...NAME].forEach((ch, k) => { if (ch !== ' ') ev.push({ t: T.glyph0 + k * T.glyphStep, type: 'glyph', k }); });
  T.lands.forEach((t, i) => ev.push({ t, type: 'land', i, pitch: [72, 76, 79, 84][i] }));
  ev.push({ t: T.tag, type: 'tag' }, { t: T.groove, type: 'groove' }, { t: T.photo, type: 'photo' });
  return ev;
}

// ---------- drawing kit ----------
function ink(g, w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; }
function shape(g, path, fill, lw = 8, shadow = 0) {
  if (shadow) { g.save(); g.translate(shadow, shadow); g.fillStyle = INK; g.fill(path); ink(g, lw); g.stroke(path); g.restore(); }
  g.fillStyle = fill; g.fill(path); ink(g, lw); g.stroke(path);
}
function circle(x, y, r) { const p = new Path2D(); p.arc(x, y, r, 0, Math.PI * 2); return p; }
function ellipse(x, y, rx, ry, rot = 0) { const p = new Path2D(); p.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot, 0, Math.PI * 2); return p; }
function rrect(x, y, w, h, r) { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; }
function star(x, y, r, k = .38, n = 4, rot = 0) {
  const p = new Path2D();
  for (let i = 0; i < n * 2; i++) { const a = rot - Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * k : r; i ? p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  p.closePath(); return p;
}
function beanPath() {
  // a rounded bean, feet at (0,0), 120 wide, 150 tall (superellipse)
  const p = new Path2D(), a = 60, b = 75, n = 2.6;
  for (let i = 0; i <= 64; i++) {
    const th = i / 64 * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
    const x = a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), y = -b + b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    i ? p.lineTo(x, y) : p.moveTo(x, y);
  }
  p.closePath(); return p;
}
const BEAN = typeof Path2D !== 'undefined' ? beanPath() : null;
const mixHex = (h1, h2, k) => { const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16); const c = i => Math.round(lerp(a >> i & 255, b >> i & 255, k)); return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1); };

const CAST = {
  chef: { color: '#ffffff', acc: 'toque' },
  tomato: { color: '#ff4f4f', acc: 'leaf' },
  cheese: { color: '#ffd23f', acc: 'holes' },
  pepper: { color: '#3fd16b', acc: 'stem' },
  onion: { color: '#b07cff', acc: 'sprout' },
};
const ING = ['tomato', 'cheese', 'pepper', 'onion'];

// bean character. o: x, y (feet), s (scale), sx, sy (squash), rot, arms ('idle'|'up'|'pan'), mouth ('smile'|'open'), blink (0..1), pan (angle), inPan (fn)
function bean(g, name, o) {
  const c = CAST[name], s = o.s ?? 1;
  g.save();
  g.translate(o.x, o.y); g.rotate(o.rot || 0); g.scale(s * (o.sx ?? 1), s * (o.sy ?? 1));
  const lw = 8 / s;
  // arms behind for the 'up' pose look better in front: draw after body
  shape(g, BEAN, c.color, lw);
  // shade plane (flat, clipped)
  g.save(); g.clip(BEAN); g.fillStyle = mixHex(c.color, '#000000', .12); g.fill(ellipse(38, -70, 34, 80)); g.restore();
  g.save(); g.clip(BEAN); g.fillStyle = mixHex(c.color, '#ffffff', .45); g.fill(ellipse(0, -34, 34, 24)); g.restore();
  ink(g, lw); g.stroke(BEAN);
  // accessories on the body
  if (c.acc === 'holes') { g.fillStyle = '#e8a91a'; for (const [hx, hy, hr] of [[-30, -40, 9], [26, -26, 7], [34, -120, 6], [-38, -112, 5]]) g.fill(circle(hx, hy, hr)); }
  if (name === 'chef') { // red neckerchief
    const k = new Path2D(); k.moveTo(-34, -58); k.lineTo(34, -58); k.lineTo(0, -24); k.closePath();
    shape(g, k, '#ff4f4f', lw * .7); shape(g, circle(0, -56, 8), '#ff4f4f', lw * .6);
  }
  // face
  const eyY = -104, bl = 1 - (o.blink || 0) * .9;
  for (const ex of [-20, 20]) { g.fillStyle = INK; g.fill(ellipse(ex, eyY, 8.5, 12.5 * bl)); if (bl > .5) { g.fillStyle = WHITE; g.fill(circle(ex - 2.5, eyY - 4.5, 3)); } }
  g.fillStyle = 'rgba(255,120,140,.55)'; g.fill(ellipse(-34, -86, 9, 5)); g.fill(ellipse(34, -86, 9, 5));
  if (o.mouth === 'open') {
    const m = new Path2D(); m.moveTo(-15, -84); m.quadraticCurveTo(0, -84, 15, -84); m.quadraticCurveTo(14, -58, 0, -58); m.quadraticCurveTo(-14, -58, -15, -84); m.closePath();
    g.fillStyle = INK; g.fill(m); g.save(); g.clip(m); g.fillStyle = '#ff6b81'; g.fill(ellipse(0, -60, 10, 7)); g.restore();
  } else { ink(g, lw * .75); g.beginPath(); g.arc(0, -86, 13, .25 * Math.PI, .75 * Math.PI); g.stroke(); }
  // head accessories
  if (c.acc === 'toque') {
    const tq = new Path2D(); tq.rect(-36, -176, 72, 30);
    shape(g, tq, WHITE, lw * .8);
    for (const [px, py, pr] of [[-34, -196, 24], [34, -196, 24], [0, -214, 30]]) shape(g, circle(px, py, pr), WHITE, lw * .8);
    g.fillStyle = WHITE; g.fillRect(-32, -200, 64, 46);
    ink(g, lw * .55); g.beginPath(); g.moveTo(-14, -178); g.lineTo(-14, -158); g.moveTo(14, -178); g.lineTo(14, -158); g.stroke();
    ink(g, lw * .8); g.strokeRect(-36, -176, 72, 30);
  }
  if (c.acc === 'leaf') shape(g, star(0, -150, 30, .35, 5), '#2fb85a', lw * .7);
  if (c.acc === 'stem') { ink(g, lw * 1.9); g.strokeStyle = INK; g.beginPath(); g.moveTo(0, -148); g.bezierCurveTo(0, -175, 22, -178, 24, -160); g.stroke(); g.lineWidth = lw * 1.1; g.strokeStyle = '#1e8f44'; g.stroke(); }
  if (c.acc === 'sprout') for (const a of [-.45, 0, .45]) { const q = new Path2D(); q.moveTo(-5, -146); q.quadraticCurveTo(Math.sin(a) * 30 - 4, -175, Math.sin(a) * 34, -196); q.quadraticCurveTo(Math.sin(a) * 30 + 6, -172, 5, -146); q.closePath(); shape(g, q, '#58d36f', lw * .55); }
  // arms with mitten hands
  const arms = o.arms || 'idle';
  for (const sd of [-1, 1]) {
    let ang = arms === 'up' ? sd * 2.55 : sd * .55;     // 0 = straight down
    if (arms === 'pan' && sd > 0) ang = 1.35 + (o.armLift || 0);
    ang += sd * (o.armWave || 0);
    const sxp = sd * 52, syp = -78, L = 46;
    const hx = sxp + Math.sin(ang) * L, hy = syp + Math.cos(ang) * L;
    ink(g, lw * 2.3); g.beginPath(); g.moveTo(sxp, syp); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = c.color; g.lineWidth = lw * 1.1; g.stroke();
    shape(g, circle(hx, hy, 15), WHITE, lw * .8);
    if (arms === 'pan' && sd > 0) { g.save(); g.translate(hx, hy); g.rotate(o.pan || 0); panAt(g, lw, o.inPan); g.restore(); }
  }
  g.restore();
}
function panAt(g, lw, inPan) {
  // handle goes right from the mitten, pan bowl further out
  ink(g, lw * 2.6); g.beginPath(); g.moveTo(-6, 0); g.lineTo(52, 0); g.stroke(); g.strokeStyle = '#3b3346'; g.lineWidth = lw * 1.3; g.stroke();
  if (inPan) inPan(g, 128, -14);
  const pan = new Path2D(); pan.moveTo(52, -14); pan.lineTo(204, -14); pan.quadraticCurveTo(200, 18, 128, 20); pan.quadraticCurveTo(56, 18, 52, -14); pan.closePath();
  shape(g, pan, '#4a4458', lw);
  g.fillStyle = '#6b6480'; g.fillRect(64, -11, 128, 6);
}

// hop on the beat from tStart (frozen at the photo); returns { dy, sx, sy }
function hop(t, tStart, off, h = 28) {
  t = Math.min(t, T.photo + B * .3);   // freeze mid-hop
  if (t < tStart) return { dy: 0, sx: 1, sy: 1 };
  const p = ((t - tStart) / B + off) % 1;
  const dy = -h * 4 * p * (1 - p);
  const sq = .12 * Math.exp(-p * B / .05) + .12 * Math.exp(-(1 - p) * B / .04);
  return { dy, sx: 1 + sq * .8, sy: 1 - sq + .06 * Math.sin(Math.PI * p) };
}

// ---------- sets ----------
function stripes(g, t, bg, fg, floorY, floorC) {
  g.fillStyle = bg; g.fillRect(-100, -100, W + 200, H + 200);
  g.fillStyle = fg;
  const off = (t * 90) % 140;
  for (let x = -1400 + off; x < W + 200; x += 140) { g.beginPath(); g.moveTo(x, -100); g.lineTo(x + 70, -100); g.lineTo(x + 70 + 1300, H + 100); g.lineTo(x + 1300, H + 100); g.closePath(); g.fill(); }
  floor(g, floorY, floorC);
}
function sunburstSet(g, t, cx, cy, bg, fg, floorY, floorC) {
  g.fillStyle = bg; g.fillRect(-100, -100, W + 200, H + 200);
  g.fillStyle = fg; const n = 24, rot = t * .25;
  for (let i = 0; i < n; i += 2) { const a = rot + i * Math.PI * 2 / n, b = a + Math.PI * 2 / n; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 3000, cy + Math.sin(a) * 3000); g.lineTo(cx + Math.cos(b) * 3000, cy + Math.sin(b) * 3000); g.closePath(); g.fill(); }
  floor(g, floorY, floorC);
}
function floor(g, y, c) { g.fillStyle = c; g.fillRect(-100, y, W + 200, H - y + 100); ink(g, 8); g.beginPath(); g.moveTo(-100, y); g.lineTo(W + 100, y); g.stroke(); }
function floorShadow(g, x, y, w, k = 1) { g.fillStyle = 'rgba(15,12,40,.35)'; g.fill(ellipse(x, y + 4, w * k, 12 * k)); }

// ---------- logo ----------
const BADGE = { x: CX, y: 225, r: 150 };
function badge(g, t) {
  const dt = t - T.cut; if (dt < 0) return;
  const k = back(seg(dt, 0, .28), 2.6), rot = -.4 * Math.exp(-dt / .16) * Math.cos(18 * dt);
  g.save(); g.translate(BADGE.x, BADGE.y); g.rotate(rot); g.scale(k, k);
  shape(g, circle(0, 0, BADGE.r), CREAM, 9, 12);
  ink(g, 0); g.fillStyle = '#ff4f4f'; g.fill(circle(0, 0, BADGE.r - 16)); g.fillStyle = CREAM; g.fill(circle(0, 0, BADGE.r - 34));
  ink(g, 5); g.stroke(circle(0, 0, BADGE.r - 16)); g.stroke(circle(0, 0, BADGE.r - 34));
  // dots around the ring
  g.fillStyle = WHITE; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 + t * .4; g.fill(circle(Math.cos(a) * (BADGE.r - 25), Math.sin(a) * (BADGE.r - 25), 3.2)); }
  pot(g, t);
  g.restore();
}
function pot(g, t) {
  const tt = Math.min(t, T.photo + .3);
  const beatP = ((tt - T.cut) / B) % 1, lidHop = -10 * Math.max(0, Math.sin(Math.PI * beatP)) ** 2;
  // steam: three wavy curls, the middle one ends in a heart (keeps flowing after the photo)
  for (const [sx, ph, hgt] of [[-34, 0, 70], [0, 1.7, 92], [34, 3.1, 70]]) {
    const pts = [];
    for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push([sx + Math.sin(u * 7 + t * 6 + ph) * 9 * (0.4 + u), -46 - u * hgt]); }
    ink(g, 13); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    g.strokeStyle = WHITE; g.lineWidth = 6; g.stroke();
    if (sx === 0) { const [hx, hy] = pts[24]; const h = new Path2D(); h.moveTo(hx, hy + 10); h.bezierCurveTo(hx - 22, hy - 4, hx - 12, hy - 22, hx, hy - 10); h.bezierCurveTo(hx + 12, hy - 22, hx + 22, hy - 4, hx, hy + 10); shape(g, h, '#ff5fa2', 4); }
  }
  // body
  const body = new Path2D(); body.moveTo(-74, -34); body.lineTo(74, -34); body.lineTo(66, 52); body.quadraticCurveTo(64, 70, 44, 70); body.lineTo(-44, 70); body.quadraticCurveTo(-64, 70, -66, 52); body.closePath();
  for (const sd of [-1, 1]) shape(g, rrect(sd > 0 ? 66 : -96, -18, 30, 18, 9), '#ff4f4f', 6);
  shape(g, body, '#ff4f4f', 7);
  g.save(); g.clip(body); g.fillStyle = WHITE; for (const [dx, dy] of [[-48, 50], [52, -14], [-56, -12], [50, 52], [0, 58]]) g.fill(circle(dx, dy, 7)); g.fillStyle = '#e03a3a'; g.fill(ellipse(60, 20, 18, 70)); g.restore();
  ink(g, 7); g.stroke(body);
  // face
  const bl = (t > 3.9 && t < 4.0) ? .1 : 1;
  g.fillStyle = INK; g.fill(ellipse(-22, 4, 7, 10 * bl)); g.fill(ellipse(22, 4, 7, 10 * bl));
  g.fillStyle = WHITE; if (bl > .5) { g.fill(circle(-24, 0, 2.5)); g.fill(circle(20, 0, 2.5)); }
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fill(ellipse(-38, 20, 8, 5)); g.fill(ellipse(38, 20, 8, 5));
  ink(g, 5); g.beginPath(); g.arc(0, 18, 14, .15 * Math.PI, .85 * Math.PI); g.stroke();
  // lid hops on the beat
  g.save(); g.translate(0, lidHop);
  shape(g, rrect(-82, -50, 164, 18, 9), '#ff4f4f', 6);
  shape(g, rrect(-14, -66, 28, 18, 8), '#ffd23f', 5);
  g.restore();
}

function titleGlyphs(g, t) {
  const size = 132, y = 498;
  g.save(); g.font = `700 ${size}px Fredoka`; g.textBaseline = 'alphabetic';
  const ws = [...NAME].map(ch => g.measureText(ch).width + 4), tw = ws.reduce((a, b) => a + b, 0) - 4;
  let x = CX - tw / 2;
  [...NAME].forEach((ch, k) => {
    const t0 = T.glyph0 + k * T.glyphStep, p = seg(t, t0, t0 + .14);
    if (ch !== ' ' && p > 0) {
      const sc = back(p, 3.2), cx = x + ws[k] / 2 - 2, cy = y - size * .35;
      const hopy = t > T.groove ? -6 * Math.max(0, Math.sin(Math.PI * (((Math.min(t, T.photo + .3) - T.groove) / B + k * .08) % 1))) : 0;
      g.save(); g.translate(cx, cy + hopy); g.scale(sc, sc); g.rotate((1 - p) * .5 * (k % 2 ? 1 : -1)); g.translate(-cx, -cy);
      const fill = k < 6 ? '#ffd23f' : WHITE;
      g.lineJoin = 'round';
      g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = size * .2; g.strokeText(ch, x + 9, y + 9); g.fillText(ch, x + 9, y + 9);
      g.lineWidth = size * .14; g.strokeText(ch, x, y); g.fillStyle = fill; g.fillText(ch, x, y);
      g.restore();
    }
    x += ws[k];
  });
  g.restore();
  return { x0: CX - tw / 2, x1: CX + tw / 2, y0: y - size * .8, y1: y + 20 };
}
function tagSticker(g, t) {
  const dt = t - T.tag; if (dt < 0) return;
  const k = back(seg(dt, 0, .2), 2.8), rot = -.105 + .3 * Math.exp(-dt / .14) * Math.cos(22 * dt);
  g.save(); g.translate(CX, 612); g.rotate(rot); g.scale(k, k);
  g.font = '700 70px Fredoka'; const tw = g.measureText(TAG).width;
  shape(g, rrect(-tw / 2 - 44, -56, tw + 88, 100, 50), '#ff5fa2', 8, 11);
  for (const sd of [-1, 1]) shape(g, star(sd * (tw / 2 + 18), -6, 14, .4, 4, t * 3), '#ffd23f', 4);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = 11; g.strokeStyle = INK; g.strokeText(TAG, 0, 0); g.fillStyle = WHITE; g.fillText(TAG, 0, 0);
  g.restore();
}

// ---------- scenes ----------
const FLOOR0 = 1000, FLOOR1 = 985;
function sceneKitchen(g, t) {
  stripes(g, t, '#46b8f0', '#6bcaf6', FLOOR0, '#2b8fc9');
  // chef falls in, lands on beat 1, dips, flips four times
  const fp = seg(t, -.22, T.chefLand);
  const y = lerp(-40, FLOOR0, ei(fp));
  const dl = t - T.chefLand;
  const w = wob(dl, .3);
  const falling = t < T.chefLand;
  let pan = 0, lift = 0;
  if (!falling) {
    pan = .18 * Math.sin(Math.PI * seg(t, T.dip - .1, T.flips[0])) ;                     // anticipation dip
    for (const tf of T.flips) { const d = t - tf; if (d >= -.08 && d < .3) { pan += d < 0 ? .25 * (1 + d / .08) : -.55 * Math.exp(-d / .07); lift += d < 0 ? .15 : -.35 * Math.exp(-d / .08); } }
  }
  const S = 2.9;
  floorShadow(g, CX - 120, FLOOR0, 70 * S, falling ? .4 + .6 * fp : 1);
  const up = t > T.flips[3] - .02;
  bean(g, 'chef', {
    x: CX - 160, y: y, s: S, sx: falling ? .9 : 1 + w * .8, sy: falling ? 1.12 : 1 - w, arms: up ? 'up' : 'pan', mouth: up || falling ? 'open' : 'smile',
    pan, armLift: lift,
    inPan: (gg, px, py) => { ING.forEach((n, i) => { if (t < T.flips[i]) bean(gg, n, { x: px + (i - 1.5) * 30, y: py + 4, s: .32, rot: (i - 1.5) * .2 }); }); },
  });
  // the pan, dropped when the chef throws his arms up
  // ingredients in flight: up and out of the top of the frame, spinning and stretched
  ING.forEach((n, i) => {
    const d = t - T.flips[i]; if (d < 0) return;
    const sx0 = CX - 160 + 380, sy0 = FLOOR0 - 290;
    const x = sx0 + (i % 2 ? 1 : -1) * (140 + 120 * i) * d - 120 * d;
    const yy = sy0 - 2600 * d + 900 * d * d;
    const st = 1 + .35 * Math.exp(-d / .2);
    bean(g, n, { x, y: yy, s: lerp(.7, 1.6, clamp(d / .3)), sx: 1 / st, sy: st, rot: (i % 2 ? 1 : -1) * d * 9, mouth: 'open' });
  });
}

const SPOTS = [{ x: 470, off: .5 }, { x: 1450, off: 0 }, { x: 250, off: 0 }, { x: 1670, off: .5 }];
function sceneFinale(g, t) {
  sunburstSet(g, t, BADGE.x, BADGE.y, '#2b2c78', '#363891', FLOOR1, '#1d1d57');
  // twinkling sparkles in the sky
  for (let i = 0; i < 10; i++) {
    const sx = [180, 420, 640, 1280, 1500, 1740, 320, 1600, 120, 1820][i], sy = [140, 320, 120, 110, 300, 160, 560, 560, 380, 400][i];
    const tw = .5 + .5 * Math.sin(t * 7 + i * 1.9), k = back(seg(t, T.cut + i * .04, T.cut + i * .04 + .25));
    shape(g, star(sx, sy, (12 + 10 * tw) * k, .34, 4, t * .8 + i), '#ffd23f', 4);
  }
  badge(g, t);
  titleGlyphs(g, t);
  tagSticker(g, t);
  // chef centre, already standing; shouts on the tagline, then hops with the crowd
  const cw = wob(t - T.cut, .22), sh = hop(t, T.groove, 0, 16);
  const shout = (t > T.tag - .05 && t < T.tag + B * .6) || t > T.photo - .05;
  floorShadow(g, CX, FLOOR1, 72);
  bean(g, 'chef', { x: CX, y: FLOOR1 + sh.dy, s: 1.0, sx: sh.sx * (1 + cw * .8), sy: sh.sy * (1 - cw), arms: shout ? 'up' : 'idle', mouth: shout ? 'open' : 'smile', blink: t > 3.55 && t < 3.62 ? 1 : 0 });
  // ingredients rain down and land on the grid, then hop in a ripple
  ING.forEach((n, i) => {
    const tl = T.lands[i], sp = SPOTS[i];
    const fp = seg(t, tl - .42, tl); if (fp <= 0) return;
    const falling = t < tl;
    const yy = falling ? lerp(-260, FLOOR1, ei(fp)) : FLOOR1;
    const w = wob(t - tl, .32), hp = hop(t, T.groove, sp.off, 30);
    floorShadow(g, sp.x, FLOOR1, 60, falling ? fp : 1);
    bean(g, n, {
      x: sp.x, y: yy + (falling ? 0 : hp.dy), s: 1.05, sx: falling ? .86 : hp.sx * (1 + w * .8), sy: falling ? 1.2 : hp.sy * (1 - w),
      rot: falling ? (1 - fp) * (i % 2 ? -2.2 : 2.2) : 0, arms: falling || t > T.photo - .05 ? 'up' : 'idle',
      armWave: !falling && t > T.groove ? .25 * Math.sin((Math.min(t, T.photo + .3) - T.groove) / B * Math.PI + i) : 0,
      mouth: falling || t > T.photo - .05 ? 'open' : 'smile',
    });
  });
}

function punch(t) {
  let s = 0;
  for (const [ti, a] of [[T.chefLand, .035], [T.flips[0], .012], [T.flips[2], .012], [T.cut, .05], [T.lands[1], .012], [T.tag, .035], [at(2, 0), .03], [at(2, 1), .015]]) if (t >= ti) s += a * Math.exp(-(t - ti) / .08);
  return 1 + Math.min(.06, s);
}

// ---------- frame ----------
export function renderFilm(g, t) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const pd = t - T.photo, photo = pd >= 0;
  // the table under the polaroid
  if (photo) {
    g.fillStyle = '#ffd23f'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffe36e'; for (let y = 0; y < H + 60; y += 60) for (let x = (y / 60 % 2) * 30; x < W + 60; x += 60) g.fill(circle(x, y, 9));
  }
  const pk = photo ? back(seg(pd, 0, .32), 1.8) : 0;
  const ps = lerp(1, .76, pk), prot = lerp(0, -.03, pk);
  g.save();
  g.translate(CX, 540 - 46 * pk); g.rotate(prot); g.scale(ps, ps); g.translate(-CX, -540);
  if (photo) { // polaroid card: white border, bottom margin, hard shadow
    const m = 34, mb = 120;
    g.save(); g.translate(16 / ps, 16 / ps); g.fillStyle = INK; g.fillRect(-m, -m, W + 2 * m, H + m + mb); g.restore();
    g.fillStyle = WHITE; g.fillRect(-m, -m, W + 2 * m, H + m + mb); ink(g, 8 / ps); g.strokeRect(-m, -m, W + 2 * m, H + m + mb);
    g.save(); g.font = '700 64px Fredoka'; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.globalAlpha = seg(pd, .25, .45); g.fillText('★  the whole gang  ★', CX, H + mb / 2 - 4); g.restore();
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  }
  const s = punch(t);
  g.save(); g.translate(CX, 540); g.scale(s, s); g.translate(-CX, -540);
  if (t < T.cut) sceneKitchen(g, t); else sceneFinale(g, t);
  g.restore();
  if (photo) { g.restore(); ink(g, 8 / ps); g.strokeRect(0, 0, W, H); }
  g.restore();
  // sparkles around the polaroid
  if (photo) for (let i = 0; i < 6; i++) {
    const p = back(seg(pd, .2 + i * .05, .4 + i * .05), 3), tw = .7 + .3 * Math.sin(t * 9 + i);
    const [x, y] = [[120, 110], [1800, 140], [90, 900], [1830, 960], [1500, 60], [420, 1020]][i];
    shape(g, star(x, y, 34 * p * tw, .32, 4, t + i), i % 2 ? WHITE : '#ff5fa2', 5);
  }
  // flashes: the cut, and the camera
  const fl = Math.max(t >= T.cut ? .9 * Math.exp(-(t - T.cut) / .05) : 0, photo ? Math.exp(-pd / .11) : 0);
  if (fl > .01) { g.fillStyle = `rgba(255,255,255,${fl})`; g.fillRect(0, 0, W, H); }
}

export function texts(t) {
  const out = [];
  const last = T.glyph0 + (NAME.length - 1) * T.glyphStep + .14;
  if (t >= last) out.push({ id: 'name', text: NAME, x0: 400, y0: 380, x1: 1520, y1: 540 });
  if (t >= T.tag + .2) out.push({ id: 'tag', text: TAG, x0: 640, y0: 545, x1: 1280, y1: 680 });
  if (t >= T.photo) { // inside the polaroid, scaled toward the centre
    const pk = back(seg(t - T.photo, 0, .32), 1.8), ps = lerp(1, .76, pk);
    for (const o of out) { o.x0 = CX + (o.x0 - CX) * ps; o.x1 = CX + (o.x1 - CX) * ps; o.y0 = 540 - 46 * pk + (o.y0 - 540) * ps; o.y1 = 540 - 46 * pk + (o.y1 - 540) * ps; }
  }
  return out;
}

// the logo alone (badge, name, tagline) on a transparent canvas, for menus and signs
export function renderLogo(g) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  badge(g, T.cut + 1); titleGlyphs(g, T.groove - .01); tagSticker(g, T.tag + 1);
}
