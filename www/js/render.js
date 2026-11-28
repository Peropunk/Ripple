// Ripple — canvas renderer. Static scenery is baked once per level; water, ripples and the boat animate per frame.
import { WORLD, POND, P, fishPos, pondSD, cannonAngle } from './sim.js';

// Koi colour patterns: [base, belly, [x, y, rx, ry, colour]...]
const KOI = [
  ['#ff8a33', '#ff6a1f', [[30, 2, 11, 8, '#fff6ea'], [-6, -5, 12, 7, '#fff6ea'], [-26, 3, 7, 4, '#fff6ea']]],
  ['#fff3e4', '#f3dcc6', [[26, -3, 13, 9, '#ff5a22'], [0, 5, 14, 8, '#ff7a2e'], [-24, -2, 8, 5, '#ff5a22']]],
  ['#ffa23f', '#ff7d24', [[38, 0, 9, 9, '#fff6ea'], [8, 6, 4, 3, '#2b2a33'], [-12, -5, 3.5, 2.6, '#2b2a33'], [-4, 3, 10, 6, '#ff5a1c']]],
];

export const THEMES = {
  calm:   { bank: '#b6e394', bank2: '#8fcd6c', bank3: '#d9f3bb', rim: '#fff0cf', w1: '#86eadf', w2: '#22b3c8', deep: '#0f86aa', rock: '#93a6b0' },
  stones: { bank: '#c2e49a', bank2: '#9ccf74', bank3: '#e3f5c4', rim: '#fbecc9', w1: '#8adff5', w2: '#2a98dc', deep: '#1670bd', rock: '#8e9db0' },
  lilies: { bank: '#a3dd84', bank2: '#7cc45c', bank3: '#cff0b0', rim: '#fbefca', w1: '#8af0cc', w2: '#20b596', deep: '#0b8b78', rock: '#90a39b' },
  whirls: { bank: '#b4dfa2', bank2: '#8cc87b', bank3: '#d8f0cc', rim: '#f6ead0', w1: '#86cff7', w2: '#327fd8', deep: '#1d55ad', rock: '#8a99ad' },
  breeze: { bank: '#f8d897', bank2: '#efbf6e', bank3: '#fcebc2', rim: '#fff2d6', w1: '#a2efe3', w2: '#2cbfcf', deep: '#1693b4', rock: '#a69c96' },
  koi:    { bank: '#a9db8c', bank2: '#82c466', bank3: '#d3f0b6', rim: '#fcefd0', w1: '#6fe0d6', w2: '#1597b6', deep: '#0a6e98', rock: '#8d9ca6' },
  net:    { bank: '#9fdcb6', bank2: '#74c493', bank3: '#cbf0d6', rim: '#fdf3d6', w1: '#9cf0ee', w2: '#3a9fe0', deep: '#1f68bf', rock: '#8e9fb0' },
  archer: { bank: '#f4c07a', bank2: '#e59a52', bank3: '#fbdca6', rim: '#fff1d8', w1: '#8fe6d2', w2: '#25a0b4', deep: '#147292', rock: '#a39a90', leaf: ['#b8502a', '#e0763a', '#f6b15a'] },
  pirate: { bank: '#f6dc9c', bank2: '#e8c274', bank3: '#fcedc6', rim: '#fff5dc', w1: '#7ff2e2', w2: '#12a6c4', deep: '#0a77a4', rock: '#a59b8c', leaf: ['#2f8a4a', '#4cae5c', '#86d47c'] },
  stream: { bank: '#a4dc96', bank2: '#79c27a', bank3: '#cdf1c2', rim: '#f1ecd9', w1: '#93f1ef', w2: '#27a6d6', deep: '#1176b2', rock: '#9aa6a2' },
  tide:   { bank: '#f4e2b2', bank2: '#e5c787', bank3: '#fbf1d4', rim: '#fff8e7', w1: '#97edf3', w2: '#2a9ed6', deep: '#186db6', rock: '#aaa395', leaf: ['#3e8f5a', '#5fb06c', '#9ad38a'] },
  rapids: { bank: '#8fd0a8', bank2: '#68b588', bank3: '#bfe9cd', rim: '#eef0e2', w1: '#7fe6f0', w2: '#1f8fd0', deep: '#0f5fa6', rock: '#8f9ca4' },
  storm:  { bank: '#6f8a86', bank2: '#58716e', bank3: '#8aa39e', rim: '#c9cfc8', w1: '#6fb0c4', w2: '#2e6684', deep: '#163e5c', rock: '#7c8790', rain: true, leaf: ['#3e6650', '#4f7d60', '#6a9a76'] },
  sunset: { bank: '#f6c79d', bank2: '#eaa676', bank3: '#fde0c4', rim: '#fff0dd', w1: '#ffc6b0', w2: '#8a86e0', deep: '#5a4fb8', rock: '#9d8c98' },
  moon:   { bank: '#233656', bank2: '#1b2c4a', bank3: '#2e4468', rim: '#34466a', w1: '#30558f', w2: '#203e72', deep: '#142a52', rock: '#6a7a96', night: true, dark: 0.6, leaf: ['#244a48', '#2f6158', '#447a6a'] },
  night:  { bank: '#1a2740', bank2: '#14203a', bank3: '#24324d', rim: '#2a3955', w1: '#25406a', w2: '#1a2f55', deep: '#0f1f3d', rock: '#56637a', night: true },
};

function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function pondPath(c, inset = 0) {
  const x = POND.x + inset, y = POND.y + inset, w = POND.w - inset * 2, h = POND.h - inset * 2, r = POND.r - inset;
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r);
  c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
  c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r);
  c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r); c.closePath();
}

function mix(hex, to, t) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = (sh) => Math.round((a >> sh & 255) * (1 - t) + (b >> sh & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.c = canvas.getContext('2d');
    this.stat = document.createElement('canvas');
    this.dark = document.createElement('canvas');
    this.theme = THEMES.calm;
    this.L = null;
    this.ripples = [];
    this.foam = [];
    this.parts = [];
    this.wake = [];
    this.padAng = [];
    this.wob = 0;
    this.lastWake = 0;
    this.blobs = [0, 1, 2, 3].map(i => ({ ph: i * 1.7, r: 280 + i * 40 }));
    const R = rng(7);
    this.sparkles = Array.from({ length: 34 }, () => ({ x: POND.x + 40 + R() * (POND.w - 80), y: POND.y + 40 + R() * (POND.h - 80), s: 0.6 + R() * 1.4, p: R() * 10, w: 6 + R() * 8 }));
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(1, window.innerWidth), H = Math.max(1, window.innerHeight); // never a zero-size canvas
    this.dpr = dpr; this.W = W; this.H = H;
    this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
    this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
    const s = Math.min(W / WORLD.w, H / WORLD.h);
    this.s = s; this.k = s * dpr;
    this.ox = (W - WORLD.w * s) / 2 * dpr; this.oy = (H - WORLD.h * s) / 2 * dpr;
    this.stat.width = this.cv.width; this.stat.height = this.cv.height;
    this.dark.width = Math.ceil(this.cv.width / 2); this.dark.height = Math.ceil(this.cv.height / 2);
    if (this.L) this.bake();
  }

  toWorld(cx, cy) { return { x: (cx * this.dpr - this.ox) / this.k, y: (cy * this.dpr - this.oy) / this.k }; }
  toScreen(x, y) { return { x: (x * this.k + this.ox) / this.dpr, y: (y * this.k + this.oy) / this.dpr }; }
  // Screen-space rect of the pond (CSS px) — used to lay out HUD.
  pondRect() { const a = this.toScreen(POND.x, POND.y), b = this.toScreen(POND.x + POND.w, POND.y + POND.h); return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }; }

  setLevel(L, themeName) {
    this.L = L; this.theme = THEMES[themeName] || THEMES.calm;
    this.ripples.length = 0; this.parts.length = 0; this.wake.length = 0; this.foam.length = 0; this.shake = 0; this.cv.style.transform = '';
    this.padAng = (L.pads || []).map((_, i) => i * 2.1);
    const R = rng(31 + (L.index ?? 0) * 13);
    this.windParts = (L.winds || []).map(w => Array.from({ length: Math.round(w.w * w.h / 9000) }, () => ({ u: R(), v: R(), l: 30 + R() * 50, sp: 0.7 + R() * 0.6 })));
    this.tideParts = (L.tides || []).map(() => Array.from({ length: 46 }, () => ({ u: R(), v: R(), l: 0.6 + R() * 0.8, p: R() * 6 })));
    this.lastBoatY = null;
    this.bake();
  }

  // ── static layer ──────────────────────────────────────────
  bake() {
    const c = this.stat.getContext('2d'), T = this.theme, L = this.L;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = T.bank; c.fillRect(0, 0, this.stat.width, this.stat.height);
    c.setTransform(this.k, 0, 0, this.k, this.ox, this.oy);
    const R = rng(99 + (L.index ?? 0));

    // bank: soft patches, tufts, flowers
    for (let i = 0; i < 26; i++) {
      const x = -500 + R() * 1900, y = -700 + R() * 3000, r = 60 + R() * 160;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hexA(R() < 0.5 ? T.bank3 : T.bank2, 0.55)); g.addColorStop(1, hexA(T.bank, 0));
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.lineCap = 'round';
    for (let i = 0; i < 420; i++) {
      const x = -500 + R() * 1900, y = -700 + R() * 3000;
      if (x > POND.x - 10 && x < POND.x + POND.w + 10 && y > POND.y - 10 && y < POND.y + POND.h + 10) continue;
      c.strokeStyle = hexA(T.bank2, 0.9); c.lineWidth = 2.2;
      const h = 7 + R() * 8;
      c.beginPath();
      for (let b = -1; b <= 1; b++) { c.moveTo(x, y); c.lineTo(x + b * 4 + (R() - 0.5) * 2, y - h * (b === 0 ? 1 : 0.75)); }
      c.stroke();
    }
    if (!T.night) {
      const fc = ['#ffffff', '#ff9fb4', '#ffd75e', '#c9a8ff', '#ff8f6b'];
      for (let i = 0; i < 90; i++) {
        const x = -500 + R() * 1900, y = -700 + R() * 3000;
        if (x > POND.x - 14 && x < POND.x + POND.w + 14 && y > POND.y - 14 && y < POND.y + POND.h + 14) continue;
        c.fillStyle = fc[(R() * fc.length) | 0];
        for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; c.beginPath(); c.arc(x + Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, 2.6, 0, 7); c.fill(); }
        c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(x, y, 1.8, 0, 7); c.fill();
      }
    } else {
      for (let i = 0; i < 120; i++) {
        const x = -500 + R() * 1900, y = -700 + R() * 3000;
        c.fillStyle = `rgba(200,220,255,${0.08 + R() * 0.12})`; c.beginPath(); c.arc(x, y, 1 + R() * 1.4, 0, 7); c.fill();
      }
    }

    // pond: outer shadow, rim, water
    c.save();
    c.shadowColor = T.night ? 'rgba(0,0,0,0.45)' : 'rgba(70,90,60,0.28)'; c.shadowBlur = 40 * this.k; c.shadowOffsetY = 6 * this.k;
    pondPath(c, -14); c.fillStyle = T.rim; c.fill();
    c.restore();
    pondPath(c, -14); c.fillStyle = T.rim; c.fill();
    // pebbles on the rim
    for (let i = 0; i < 160; i++) {
      const t = R();
      const p = this.rimPoint(t, -7 + (R() - 0.5) * 8);
      c.fillStyle = T.night ? `rgba(120,140,170,${0.25 + R() * 0.2})` : `rgba(${150 + R() * 50 | 0},${140 + R() * 40 | 0},${120 + R() * 30 | 0},${0.25 + R() * 0.25})`;
      c.beginPath(); c.ellipse(p.x, p.y, 2 + R() * 3.5, 1.6 + R() * 2.4, R() * 3, 0, 7); c.fill();
    }
    const g = c.createLinearGradient(0, POND.y, 0, POND.y + POND.h);
    g.addColorStop(0, T.w1); g.addColorStop(1, T.w2);
    pondPath(c); c.fillStyle = g; c.fill();
    c.save(); pondPath(c); c.clip();
    const rg = c.createRadialGradient(450, 900, 100, 450, 900, 800);
    rg.addColorStop(0, hexA(T.deep, 0.32)); rg.addColorStop(1, hexA(T.deep, 0));
    c.fillStyle = rg; c.fillRect(POND.x, POND.y, POND.w, POND.h);
    // shallows glow along the edge
    pondPath(c); c.lineWidth = 50; c.strokeStyle = T.night ? 'rgba(120,160,220,0.08)' : 'rgba(255,255,255,0.22)'; c.stroke();
    pondPath(c); c.lineWidth = 14; c.strokeStyle = T.night ? 'rgba(140,180,230,0.10)' : 'rgba(255,255,255,0.28)'; c.stroke();

    if (L.ledges?.length) this.tierWater(c);

    // rocks
    for (const k of L.rocks) this.drawRock(c, k, R);
    for (const l of L.lights) this.drawIsland(c, l, R);
    for (const a of L.archers) this.drawPlatform(c, a);
    for (const k of L.cannons) this.drawFort(c, k, R);
    c.restore();

    if (L.ledges?.length) this.drawLedges(c, R);
    this.drawBorder(c, R);
    if (!L.noDock) this.drawDock(c);
  }

  // Vertical extent of each pond tier (between ledges).
  tierBands() {
    const ys = (this.L.ledges || []).map(l => l.y), out = [];
    let top = POND.y - 20;
    for (const y of ys) { out.push([top, y - P.ledgeHalf]); top = y + P.ledgeHalf; }
    out.push([top, POND.y + POND.h + 20]);
    return out;
  }

  // Raised tiers read lighter and shallower; each ledge throws a shadow onto the pond below it.
  tierWater(c) {
    const T = this.theme, bands = this.tierBands(), n = bands.length;
    bands.forEach(([y0, y1], i) => {
      const lift = (n - 1 - i) / Math.max(1, n - 1);
      if (lift > 0) {
        c.fillStyle = T.night ? `rgba(150,190,255,${0.08 * lift})` : `rgba(255,255,255,${0.26 * lift})`;
        c.fillRect(POND.x - 20, y0, POND.w + 40, y1 - y0);
        // shallows brighten toward the lip
        const g = c.createLinearGradient(0, y1 - 70, 0, y1);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, T.night ? 'rgba(160,200,255,0.12)' : 'rgba(255,255,255,0.3)');
        c.fillStyle = g; c.fillRect(POND.x - 20, y1 - 70, POND.w + 40, 70);
      }
      if (i > 0) { // shadow of the step above
        const g = c.createLinearGradient(0, y0, 0, y0 + 130);
        g.addColorStop(0, T.night ? 'rgba(0,4,16,0.6)' : hexA(T.deep, 0.62)); g.addColorStop(0.35, T.night ? 'rgba(0,4,16,0.25)' : hexA(T.deep, 0.25)); g.addColorStop(1, hexA(T.deep, 0));
        c.fillStyle = g; c.fillRect(POND.x - 20, y0, POND.w + 40, 130);
      }
    });
  }

  // Stone ledges: a row of top-lit cobbles with a dark front face (the drop to the tier below).
  drawLedges(c, R) {
    const T = this.theme, L = this.L, h = P.ledgeHalf;
    const top = T.night ? mix(T.rock, '#9fb0cc', 0.35) : mix(T.rock, '#ffffff', 0.45);
    const face = T.night ? mix(T.rock, '#000000', 0.55) : mix(T.rock, '#3a3530', 0.55);
    c.save(); pondPath(c, -14); c.clip();
    for (const w of L._walls) {
      const x0 = Math.max(w.x0, POND.x - 16), x1 = Math.min(w.x1, POND.x + POND.w + 16), y0 = w.y0, y1 = w.y1;
      if (x1 <= x0) continue;
      const rnd = (rx) => { c.beginPath(); c.roundRect(rx[0], rx[1], rx[2], rx[3], rx[4]); };
      // drop shadow + front face
      c.fillStyle = T.night ? 'rgba(0,0,8,0.45)' : hexA(T.deep, 0.5); rnd([x0 - 2, y0 + 14, x1 - x0 + 4, h * 2 + 18, 14]); c.fill();
      const fg = c.createLinearGradient(0, y1 - 8, 0, y1 + 18);
      fg.addColorStop(0, face); fg.addColorStop(1, T.night ? '#0c1220' : mix(T.rock, '#1e2a2c', 0.75));
      c.fillStyle = fg; rnd([x0, y0 + 8, x1 - x0, h * 2 + 10, 12]); c.fill();
      // wet streaks running down the face
      c.strokeStyle = T.night ? 'rgba(150,190,240,0.12)' : 'rgba(255,255,255,0.16)'; c.lineWidth = 2;
      for (let x = x0 + 10 + R() * 20; x < x1 - 8; x += 18 + R() * 26) { c.beginPath(); c.moveTo(x, y1 - 2); c.lineTo(x, y1 + 8 + R() * 8); c.stroke(); }
      // cobbles across the top
      const span = x1 - x0, n = Math.max(1, Math.round(span / 50)), cw = span / n;
      for (let i = 0; i < n; i++) {
        const cx = x0 + i * cw, jy = (R() - 0.5) * 4, ww = cw - 3 + R() * 2;
        const g = c.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, top); g.addColorStop(1, T.rock);
        c.fillStyle = g; rnd([cx + 1, y0 + jy - 1, ww, h * 2 - 6, 12]); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.22)'; rnd([cx + 6, y0 + jy + 2, ww * 0.5, 5, 3]); c.fill();
        if (!T.night && R() < 0.55) { // moss
          c.fillStyle = `rgba(${110 + R() * 30 | 0},${160 + R() * 30 | 0},${90 + R() * 20 | 0},0.7)`;
          c.beginPath(); c.ellipse(cx + ww * (0.2 + R() * 0.6), y0 + jy + h * 1.3, 8 + R() * 8, 4 + R() * 2, 0, 0, 7); c.fill();
        }
      }
      // wet glint where the upper water meets the stone
      c.strokeStyle = T.night ? 'rgba(170,210,255,0.25)' : 'rgba(255,255,255,0.6)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(x0 + 8, y0 - 3); c.lineTo(x1 - 8, y0 - 3); c.stroke();
    }
    // boulders framing each stream
    for (const st of L._streams) for (const [bx, sgn] of [[st.x0, -1], [st.x1, 1]]) {
      if (bx < POND.x + 4 || bx > POND.x + POND.w - 4) continue;
      const k = { x: bx + sgn * 12, y: st.y + 2, r: 25 };
      this.drawRock(c, k, R);
    }
    c.restore();
  }

  // Streams pour from the upper tier: a falling sheet, foam at the bottom and a pull toward the lip.
  drawStreams(c, now) {
    const T = this.theme, L = this.L, h = P.ledgeHalf;
    c.lineCap = 'round';
    for (const st of L._streams) {
      const x0 = st.x0, x1 = st.x1, y0 = st.y - h, y1 = st.y + h, w = x1 - x0;
      // approach: water speeding up toward the lip
      for (let j = 0; j < 7; j++) {
        const ph = (now * 0.9 + j * 0.31) % 1, sx = st.x + (j / 6 - 0.5) * (w + 80) * (1 - ph * 0.7), sy = y0 - 110 + ph * 100;
        c.strokeStyle = T.night ? `rgba(170,210,255,${0.25 * Math.sin(ph * Math.PI)})` : `rgba(255,255,255,${0.55 * Math.sin(ph * Math.PI)})`;
        c.lineWidth = 2.4; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + (st.x - sx) * 0.08, sy + 12 + ph * 10); c.stroke();
      }
      // the falling sheet
      const g = c.createLinearGradient(0, y0 - 4, 0, y1 + 14);
      g.addColorStop(0, hexA(T.w1, 0.95)); g.addColorStop(0.55, T.night ? 'rgba(150,190,240,0.6)' : 'rgba(225,250,255,0.85)'); g.addColorStop(1, T.night ? 'rgba(190,220,255,0.55)' : 'rgba(255,255,255,0.95)');
      c.fillStyle = g; c.beginPath(); c.roundRect(x0 + 2, y0 - 4, w - 4, y1 - y0 + 24, 6); c.fill();
      const n = Math.max(5, Math.round(w / 16));
      for (let j = 0; j < n; j++) {
        const ph = (now * 1.7 + j * 0.618) % 1, sx = x0 + 6 + (j + 0.5) / n * (w - 12) + Math.sin(now * 3 + j) * 1.5;
        const sy = y0 - 6 + ph * (y1 - y0 + 20);
        c.strokeStyle = T.night ? `rgba(220,240,255,${0.5 * (1 - ph)})` : `rgba(255,255,255,${0.9 * (1 - ph * 0.6)})`; c.lineWidth = 2.2;
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx, sy + 12); c.stroke();
      }
      // plunge foam
      for (let j = 0; j < 9; j++) {
        const fx = x0 + (j + 0.5) / 9 * w + Math.sin(now * 2.3 + j * 1.9) * 6;
        const fy = y1 + 22 + Math.sin(now * 3.1 + j * 2.7) * 5 + (j % 3) * 7;
        const r = 9 + Math.sin(now * 4 + j) * 3 + (j % 2) * 4;
        c.fillStyle = T.night ? 'rgba(200,225,255,0.28)' : 'rgba(255,255,255,0.62)'; c.beginPath(); c.arc(fx, fy, r, 0, 7); c.fill();
      }
      // current carrying on downstream
      for (let j = 0; j < 6; j++) {
        const ph = (now * 0.8 + j * 0.37) % 1, sx = st.x + (j / 5 - 0.5) * w * (0.8 + ph * 0.8), sy = y1 + 40 + ph * 110;
        c.strokeStyle = T.night ? `rgba(170,210,255,${0.22 * (1 - ph)})` : `rgba(255,255,255,${0.5 * (1 - ph)})`;
        c.lineWidth = 2.2; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx, sy + 16); c.stroke();
      }
    }
  }

  // Tides: drifting streaks that swing with the current; brighter when it pulls hardest.
  drawTides(c, st) {
    const T = this.theme, L = this.L, bands = this.tierBands();
    c.lineCap = 'round';
    L.tides.forEach((td, ti) => {
      const om = 2 * Math.PI / td.period, ph = om * st.t + (td.phase ?? 0), f = Math.cos(ph);
      const disp = Math.sin(ph) * 46, dx = td.dx ?? 0, dy = td.dy ?? 0, sg = f >= 0 ? 1 : -1;
      const [y0, y1] = td.tier != null ? bands[td.tier] : [POND.y, POND.y + POND.h];
      for (const p of this.tideParts[ti]) {
        let x = POND.x + 40 + p.u * (POND.w - 80) + dx * disp, y = y0 + 30 + p.v * (y1 - y0 - 60) + dy * disp;
        x += Math.sin(st.t * 0.7 + p.p) * 8; y += Math.cos(st.t * 0.6 + p.p) * 8;
        const len = (10 + 26 * Math.abs(f)) * p.l, a = (0.1 + 0.45 * Math.abs(f)) * (T.night ? 0.5 : 1);
        const hx = x + dx * sg * len / 2, hy = y + dy * sg * len / 2, tx = x - dx * sg * len / 2, ty = y - dy * sg * len / 2;
        const gr = c.createLinearGradient(tx, ty, hx, hy);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, `rgba(255,255,255,${a})`);
        c.strokeStyle = gr; c.lineWidth = 2.6; c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx, hy); c.stroke();
        if (Math.abs(f) > 0.45 && p.l > 1.05) { // chevron on the strongest streaks
          const px = -dy, py = dx, k = 6;
          c.strokeStyle = `rgba(255,255,255,${a})`; c.beginPath();
          c.moveTo(hx - dx * sg * k + px * k, hy - dy * sg * k + py * k); c.lineTo(hx, hy); c.lineTo(hx - dx * sg * k - px * k, hy - dy * sg * k - py * k); c.stroke();
        }
      }
    });
  }

  // Bushes, flowers, reeds and grass along the pond's edge.
  drawBorder(c, R) {
    const T = this.theme, L = this.L, d = L.dock;
    const leaf = T.leaf || (T.night ? ['#1d3a34', '#2a5244', '#3b6c58'] : ['#4f9a48', '#6dbb5a', '#9ad97a']);
    const petals = T.night ? ['#c9a6d8', '#e8d9a8', '#a9c4e8', '#e7b3c6'] : ['#ff6f9f', '#ffd23f', '#ffffff', '#b78cff', '#ff9a4d', '#ff4f6d'];
    const nearDock = (x, y) => {
      if (L.noDock) return false;
      const ex = d.bx - d.tx, ey = d.by - d.ty; let t = ((x - d.tx) * ex + (y - d.ty) * ey) / (ex * ex + ey * ey);
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(x - d.tx - ex * t, y - d.ty - ey * t) < 70;
    };
    const N = 128;
    for (let i = 0; i < N; i++) {
      const t = (i + R() * 0.7) / N, off = -4 - R() * 14;
      const p = this.rimPoint(t, off);
      if (nearDock(p.x, p.y)) continue;
      const roll = R();
      c.save(); c.translate(p.x, p.y);
      if (roll < 0.34) this.bush(c, R, leaf, petals);
      else if (roll < 0.64) this.flowers(c, R, leaf, petals);
      else if (roll < 0.8) this.reeds(c, R, T);
      else this.tuft(c, R, leaf);
      c.restore();
    }
  }
  bush(c, R, leaf, petals) {
    const n = 5 + (R() * 3 | 0), blobs = [];
    for (let k = 0; k < n; k++) { const a = R() * 6.28, r = R() * 12; blobs.push([Math.cos(a) * r, Math.sin(a) * r, 9 + R() * 8]); }
    c.fillStyle = 'rgba(20,50,30,0.22)'; for (const [x, y, r] of blobs) { c.beginPath(); c.arc(x + 4, y + 6, r, 0, 7); c.fill(); }
    c.fillStyle = leaf[0]; for (const [x, y, r] of blobs) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.fillStyle = leaf[1]; for (const [x, y, r] of blobs) { c.beginPath(); c.arc(x - r * 0.15, y - r * 0.2, r * 0.75, 0, 7); c.fill(); }
    c.fillStyle = leaf[2]; for (const [x, y, r] of blobs) { c.beginPath(); c.arc(x - r * 0.35, y - r * 0.4, r * 0.35, 0, 7); c.fill(); }
    if (R() < 0.55) { c.fillStyle = petals[(R() * petals.length) | 0]; for (let k = 0; k < 4; k++) { const [x, y, r] = blobs[k % blobs.length]; c.beginPath(); c.arc(x + (R() - 0.5) * r, y + (R() - 0.5) * r, 2.4, 0, 7); c.fill(); } }
  }
  flowers(c, R, leaf, petals) {
    c.fillStyle = leaf[1];
    for (let k = 0; k < 5; k++) { const a = R() * 6.28; c.save(); c.rotate(a); c.beginPath(); c.ellipse(9, 0, 10, 4, 0, 0, 7); c.fill(); c.restore(); }
    const n = 3 + (R() * 4 | 0), col = petals[(R() * petals.length) | 0];
    for (let k = 0; k < n; k++) {
      const x = (R() - 0.5) * 24, y = (R() - 0.5) * 24, r = 3.4 + R() * 1.8, rot = R() * 6;
      c.fillStyle = R() < 0.75 ? col : petals[(R() * petals.length) | 0];
      for (let q = 0; q < 5; q++) { const a = rot + q / 5 * 6.283; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.8, 0, 7); c.fill(); }
      c.fillStyle = '#ffcf3a'; c.beginPath(); c.arc(x, y, r * 0.55, 0, 7); c.fill();
    }
  }
  reeds(c, R, T) {
    c.strokeStyle = T.night ? '#3b6250' : '#5f9e4a'; c.lineCap = 'round'; c.lineWidth = 2.4;
    const n = 6 + (R() * 5 | 0);
    c.beginPath();
    for (let k = 0; k < n; k++) { const a = R() * 6.28, l = 12 + R() * 14; c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5 - 4, Math.cos(a) * l, Math.sin(a) * l); }
    c.stroke();
    c.fillStyle = T.night ? '#4a3a2c' : '#8a5a34';
    for (let k = 0; k < 2 + (R() * 2 | 0); k++) { const a = R() * 6.28, l = 8 + R() * 10; c.beginPath(); c.ellipse(Math.cos(a) * l, Math.sin(a) * l, 3.2, 7, a, 0, 7); c.fill(); }
  }
  tuft(c, R, leaf) {
    c.strokeStyle = leaf[1]; c.lineCap = 'round'; c.lineWidth = 2.6;
    c.beginPath();
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28 + R() * 0.4, l = 9 + R() * 9; c.moveTo(0, 0); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); }
    c.stroke();
    c.strokeStyle = leaf[2]; c.lineWidth = 1.6; c.beginPath();
    for (let k = 0; k < 5; k++) { const a = R() * 6.28, l = 6 + R() * 6; c.moveTo(0, 0); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); }
    c.stroke();
  }

  rimPoint(t, off) {
    // walk the rounded rect perimeter by parameter t (0..1)
    const x0 = POND.x, y0 = POND.y, w = POND.w, h = POND.h, r = POND.r;
    const sw = w - 2 * r, sh = h - 2 * r, arc = Math.PI * r / 2;
    const per = 2 * sw + 2 * sh + 4 * arc;
    let d = t * per;
    const segs = [
      [sw, (u) => ({ x: x0 + r + u, y: y0, nx: 0, ny: -1 })],
      [arc, (u) => { const a = -Math.PI / 2 + u / r; return { x: x0 + w - r + Math.cos(a) * r, y: y0 + r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) }; }],
      [sh, (u) => ({ x: x0 + w, y: y0 + r + u, nx: 1, ny: 0 })],
      [arc, (u) => { const a = u / r; return { x: x0 + w - r + Math.cos(a) * r, y: y0 + h - r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) }; }],
      [sw, (u) => ({ x: x0 + w - r - u, y: y0 + h, nx: 0, ny: 1 })],
      [arc, (u) => { const a = Math.PI / 2 + u / r; return { x: x0 + r + Math.cos(a) * r, y: y0 + h - r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) }; }],
      [sh, (u) => ({ x: x0, y: y0 + h - r - u, nx: -1, ny: 0 })],
      [arc, (u) => { const a = Math.PI + u / r; return { x: x0 + r + Math.cos(a) * r, y: y0 + r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) }; }],
    ];
    for (const [len, f] of segs) { if (d <= len) { const p = f(d); return { x: p.x - p.nx * off, y: p.y - p.ny * off }; } d -= len; }
    return { x: x0 + r, y: y0 };
  }

  drawRock(c, k, R) {
    const T = this.theme, n = 16, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([a, k.r * (0.93 + R() * 0.12)]); }
    const path = (ox = 0, oy = 0, sc = 1) => {
      c.beginPath();
      pts.forEach(([a, r], i) => { const x = k.x + ox + Math.cos(a) * r * sc, y = k.y + oy + Math.sin(a) * r * sc; i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.closePath();
    };
    // shallow halo
    const hg = c.createRadialGradient(k.x, k.y, k.r * 0.8, k.x, k.y, k.r + 34);
    hg.addColorStop(0, T.night ? 'rgba(140,170,220,0.10)' : 'rgba(255,255,255,0.35)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hg; c.beginPath(); c.arc(k.x, k.y, k.r + 34, 0, 7); c.fill();
    path(8, 12); c.fillStyle = T.night ? 'rgba(0,0,10,0.35)' : hexA(T.deep, 0.35); c.fill();
    const g = c.createLinearGradient(k.x - k.r, k.y - k.r, k.x + k.r, k.y + k.r);
    g.addColorStop(0, T.night ? '#7a879d' : '#c3ccd1'); g.addColorStop(0.55, T.rock); g.addColorStop(1, T.night ? '#3a4558' : '#76858d');
    path(); c.fillStyle = g; c.fill();
    path(-k.r * 0.18, -k.r * 0.2, 0.55); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fill();
    if (!T.night && R() < 0.7) {
      c.fillStyle = 'rgba(132,170,110,0.55)';
      c.beginPath(); c.ellipse(k.x + k.r * 0.25, k.y + k.r * 0.35, k.r * 0.28, k.r * 0.16, 0.6, 0, 7); c.fill();
    }
  }

  drawDock(c) {
    const d = this.L.dock, T = this.theme;
    const len = Math.hypot(d.bx - d.tx, d.by - d.ty) + 40, hw = 29;
    c.save();
    c.translate(d.tx, d.ty); c.rotate(d.a);
    // shadow on water
    c.fillStyle = T.night ? 'rgba(0,0,0,0.35)' : 'rgba(30,70,80,0.2)';
    c.fillRect(6, -hw + 12, len, hw * 2);
    // beams
    c.fillStyle = T.night ? '#4a3f3a' : '#a8784f';
    c.fillRect(0, -hw, len, hw * 2);
    // planks
    for (let x = 0, i = 0; x < len; x += 13, i++) {
      c.fillStyle = T.night ? (i % 2 ? '#6d5b4d' : '#665446') : (i % 2 ? '#d7aa78' : '#cf9f6c');
      c.fillRect(x + 1, -hw + 2, 11, hw * 2 - 4);
      c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x + 1, -hw + 2, 11, 3);
    }
    // posts
    c.fillStyle = T.night ? '#3a302b' : '#8a5f3c';
    for (const [x, y] of [[4, -hw], [4, hw], [len * 0.5, -hw], [len * 0.5, hw]]) { c.beginPath(); c.arc(x, y, 6.5, 0, 7); c.fill(); }
    // lantern post at tip
    c.fillStyle = T.night ? '#2c2522' : '#7a5234';
    c.beginPath(); c.arc(10, -hw + 9, 6, 0, 7); c.fill();
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(10, -hw + 9, 3.4, 0, 7); c.fill();
    c.restore();
  }

  // ── effects API ───────────────────────────────────────────
  addRipple(x, y, now, small = false) {
    this.ripples.push({ x, y, t0: now, max: small ? 140 : P.rippleMax, sp: small ? 90 : P.rippleSpeed, small });
    if (this.ripples.length > 16) this.ripples.shift();
    if (small) return;
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 90;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: now, life: 0.45 + Math.random() * 0.2, kind: 'drop', r: 2 + Math.random() * 2.5 });
    }
  }
  burst(x, y, now, color = '255,229,140', n = 16) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 140;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: now, life: 0.6 + Math.random() * 0.5, kind: 'spark', color, r: 1.5 + Math.random() * 2.5 });
    }
  }
  bubbles(x, y, now, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 10 + Math.random() * 40;
      this.parts.push({ x: x + Math.cos(a) * 12, y: y + Math.sin(a) * 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: now + Math.random() * 0.25, life: 0.7 + Math.random() * 0.5, kind: 'bubble', r: 2 + Math.random() * 3.5 });
    }
  }
  splash(x, y, now, n = 18) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 120;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: now, life: 0.5 + Math.random() * 0.3, kind: 'drop', r: 2 + Math.random() * 3 });
    }
  }
  explode(x, y, now) {
    this.shake = 1;
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 240;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: now, life: 0.5 + Math.random() * 0.5, kind: 'drop', r: 3 + Math.random() * 4 });
    }
    this.addRipple(x, y, now, true);
    this.foam.push({ x, y, t0: now });
  }
  smoke(x, y, a, now) {
    for (let i = 0; i < 9; i++) {
      const s = a + (Math.random() - 0.5) * 0.9, v = 30 + Math.random() * 70;
      this.parts.push({ x: x + Math.cos(a) * 50, y: y + Math.sin(a) * 50, vx: Math.cos(s) * v, vy: Math.sin(s) * v, t0: now, life: 0.9 + Math.random() * 0.6, kind: 'smoke', r: 9 + Math.random() * 9 });
    }
  }
  hit(j) { this.wob = Math.min(1, this.wob + j / 500); }

  // ── frame ─────────────────────────────────────────────────
  draw(st, now, dt, opts = {}) {
    const c = this.c, T = this.theme, L = this.L, k = this.k;
    if (this.shake > 0.01) {
      this.shake *= Math.exp(-dt * 7);
      const m = this.shake * 9;
      this.cv.style.transform = `translate(${(Math.random() - 0.5) * m}px, ${(Math.random() - 0.5) * m}px)`;
    } else if (this.shake) { this.shake = 0; this.cv.style.transform = ''; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.stat, 0, 0);
    c.setTransform(k, 0, 0, k, this.ox, this.oy);

    c.save(); pondPath(c); c.clip();

    // moving light on the water
    if (!T.night) {
      c.globalCompositeOperation = 'soft-light';
      for (const b of this.blobs) {
        const x = 450 + Math.sin(now * 0.07 + b.ph) * 330, y = 870 + Math.cos(now * 0.05 + b.ph * 1.3) * 560;
        const g = c.createRadialGradient(x, y, 0, x, y, b.r);
        g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(x - b.r, y - b.r, b.r * 2, b.r * 2);
      }
      c.globalCompositeOperation = 'source-over';
      c.lineCap = 'round';
      for (const s of this.sparkles) {
        const a = Math.pow(Math.max(0, Math.sin(now * s.s + s.p)), 10);
        if (a < 0.02) continue;
        c.strokeStyle = `rgba(255,255,255,${a * 0.8})`; c.lineWidth = 2;
        c.beginPath(); c.moveTo(s.x - s.w / 2, s.y); c.lineTo(s.x + s.w / 2, s.y); c.stroke();
      }
    }

    // wind zones
    L.winds.forEach((w, wi) => {
      const zc = T.night ? '160,190,255' : '255,255,255', za = T.night ? 0.04 : 0.1;
      const zg = w.dx ? c.createLinearGradient(0, w.y, 0, w.y + w.h) : c.createLinearGradient(w.x, 0, w.x + w.w, 0);
      zg.addColorStop(0, `rgba(${zc},0)`); zg.addColorStop(0.18, `rgba(${zc},${za})`); zg.addColorStop(0.82, `rgba(${zc},${za})`); zg.addColorStop(1, `rgba(${zc},0)`);
      c.fillStyle = zg; c.fillRect(w.x, w.y, w.w, w.h);
      c.lineCap = 'round'; c.lineWidth = 2.4;
      for (const p of this.windParts[wi]) {
        const travel = (w.dx ? w.w : w.h) + 120;
        let along = ((p.u * travel + now * w.s * 1.3 * p.sp) % travel) - 60;
        const across = p.v * (w.dx ? w.h : w.w);
        let x, y;
        if (w.dx) { x = w.dx > 0 ? w.x + along : w.x + w.w - along; y = w.y + across + Math.sin(now * 2 + p.u * 9) * 6; }
        else { y = w.dy > 0 ? w.y + along : w.y + w.h - along; x = w.x + across + Math.sin(now * 2 + p.u * 9) * 6; }
        const edge = Math.min(1, Math.max(0, along) / 60, Math.max(0, travel - 120 - along) / 60);
        const gx = x - w.dx * p.l, gy = y - w.dy * p.l;
        const gr = c.createLinearGradient(gx, gy, x, y);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, `rgba(255,255,255,${(T.night ? 0.22 : 0.55) * edge})`);
        c.strokeStyle = gr; c.beginPath(); c.moveTo(gx, gy); c.lineTo(x, y); c.stroke();
      }
    });

    if (L.tides?.length) this.drawTides(c, st);
    if (L._streams?.length) this.drawStreams(c, now);

    // whirlpools
    for (const w of L.whirls) {
      const g = c.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.r);
      g.addColorStop(0, hexA(T.deep, T.night ? 0.9 : 0.75)); g.addColorStop(0.25, hexA(T.deep, 0.35)); g.addColorStop(1, hexA(T.deep, 0));
      c.fillStyle = g; c.beginPath(); c.arc(w.x, w.y, w.r, 0, 7); c.fill();
      const spin = w.spin ?? 1;
      c.lineCap = 'round';
      for (let arm = 0; arm < 5; arm++) {
        const base = arm / 5 * Math.PI * 2 - now * spin * 1.6;
        c.beginPath();
        for (let i = 0; i <= 28; i++) {
          const t = i / 28, r = w.core * 0.6 + (w.r * 0.92 - w.core * 0.6) * t;
          const a = base - spin * (1 - t) * 3.4 + spin * t * 0.2;
          const x = w.x + Math.cos(a) * r, y = w.y + Math.sin(a) * r;
          i ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.strokeStyle = T.night ? 'rgba(170,200,255,0.18)' : 'rgba(255,255,255,0.32)'; c.lineWidth = 3; c.stroke();
      }
      c.fillStyle = hexA(T.deep, 0.9); c.beginPath(); c.arc(w.x, w.y, w.core * 0.7, 0, 7); c.fill();
    }

    // rock foam
    c.lineWidth = 3;
    for (const r of L.rocks) {
      c.strokeStyle = T.night ? 'rgba(170,200,255,0.10)' : 'rgba(255,255,255,0.35)';
      c.beginPath(); c.arc(r.x, r.y, r.r + 7 + Math.sin(now * 1.4 + r.x) * 2.5, 0, 7); c.stroke();
    }

    // goal marker
    const d = L.dock;
    const pulse = (now * 0.6) % 1;
    const locked = L.catch.length && !st.caught.every(Boolean);
    if (!L.noDock && !locked) {
    c.strokeStyle = T.night ? `rgba(255,220,150,${0.5 * (1 - pulse)})` : `rgba(255,255,255,${0.7 * (1 - pulse)})`;
    c.lineWidth = 3; c.beginPath(); c.arc(d.gx, d.gy, 30 + pulse * 34, 0, 7); c.stroke();
    } else if (locked) this.drawLock(c, d.gx, d.gy);

    // ripples + explosion foam
    this.drawRipples(c, now, false);
    for (let i = this.foam.length - 1; i >= 0; i--) {
      const f = this.foam[i], age = now - f.t0; if (age > 1.2) { this.foam.splice(i, 1); continue; }
      const t = age / 1.2;
      c.fillStyle = `rgba(255,255,255,${0.55 * (1 - t)})`; c.beginPath(); c.arc(f.x, f.y, 20 + t * 60, 0, 7); c.fill();
      c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - t)})`; c.lineWidth = 6 * (1 - t) + 1; c.beginPath(); c.arc(f.x, f.y, 30 + t * 120, 0, 7); c.stroke();
    }

    // wake
    const b = st.boat, sp = Math.hypot(b.vx, b.vy);
    if (sp > 30 && now - this.lastWake > 0.045) { this.wake.push({ x: b.x - Math.cos(b.a) * 30, y: b.y - Math.sin(b.a) * 30, a: b.a, t0: now, s: Math.min(1, sp / 260) }); this.lastWake = now; }
    c.lineCap = 'round';
    for (let i = this.wake.length - 1; i >= 0; i--) {
      const w = this.wake[i], age = now - w.t0;
      if (age > 1.3) { this.wake.splice(i, 1); continue; }
      const sp2 = 8 + age * 34, al = (1 - age / 1.3) * 0.45 * w.s;
      const px = -Math.sin(w.a), py = Math.cos(w.a), fx = Math.cos(w.a), fy = Math.sin(w.a);
      c.strokeStyle = T.night ? `rgba(180,220,255,${al * 0.6})` : `rgba(255,255,255,${al})`; c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(w.x + px * sp2, w.y + py * sp2); c.lineTo(w.x + px * sp2 - fx * 9, w.y + py * sp2 - fy * 9);
      c.moveTo(w.x - px * sp2, w.y - py * sp2); c.lineTo(w.x - px * sp2 - fx * 9, w.y - py * sp2 - fy * 9);
      c.stroke();
    }

    // koi + silver fish
    L.fish.forEach((f, i) => this.drawKoi(c, f, i, st, now));
    L.catch.forEach((f, i) => { if (!st.caught[i]) this.drawSilver(c, f, i, st, now); });

    // lily pads
    st.pads.forEach((p, i) => {
      this.padAng[i] = (this.padAng[i] || 0) + (p.vx * 0.002 - p.vy * 0.001) * dt * 6 + dt * 0.03;
      this.drawPad(c, p, this.padAng[i], i);
    });

    // boat (with its net, on net levels)
    if (L.catch.length && (opts.boatAlpha ?? 1) > 0.5) this.drawNet(c, b, st, now);
    this.wob *= Math.exp(-dt * 3.5);
    this.drawBoat(c, b.x, b.y, b.a + Math.sin(now * 16) * this.wob * 0.12, now, opts.boatScale ?? 1, opts.boatAlpha ?? 1, opts.boatSpin ?? 0);

    // particles
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i], age = now - p.t0;
      if (age > p.life) { this.parts.splice(i, 1); continue; }
      if (age < 0) continue;
      const t = age / p.life;
      const x = p.x + p.vx * age * (1 - t * 0.5), y = p.y + p.vy * age * (1 - t * 0.5);
      if (p.kind === 'smoke') { c.fillStyle = `rgba(235,235,230,${0.55 * (1 - t)})`; c.beginPath(); c.arc(x, y, p.r * (1 + t * 1.6), 0, 7); c.fill(); continue; }
      if (p.kind === 'bubble') { c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - t)})`; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, p.r * (0.6 + t), 0, 7); c.stroke(); continue; }
      if (p.kind === 'drop') { c.fillStyle = `rgba(255,255,255,${0.85 * (1 - t)})`; c.beginPath(); c.arc(x, y, p.r * (1 - t * 0.6), 0, 7); c.fill(); }
    }
    c.restore();

    if (T.night) this.drawNight(c, st, now);
    else if (L.lights.length) { c.save(); pondPath(c); c.clip(); this.drawBeams(c, st, 0.10); c.restore(); }
    for (const l of L.lights) this.drawLamp(c, l, st, now);
    this.drawArchers(c, st, now);
    this.drawCannons(c, st, now);

    // fireflies & sparks (glow, drawn above darkness)
    c.globalCompositeOperation = 'lighter';
    L.flies.forEach((f, i) => {
      if (st.flies[i]) return;
      const x = f.x + Math.sin(now * 1.3 + i * 2) * 9, y = f.y + Math.cos(now * 1.7 + i) * 7;
      const pulse = 0.75 + Math.sin(now * 3.1 + i) * 0.25;
      const g = c.createRadialGradient(x, y, 0, x, y, 52);
      g.addColorStop(0, `rgba(255,236,150,${0.95 * pulse})`); g.addColorStop(0.18, `rgba(255,214,110,${0.45 * pulse})`); g.addColorStop(1, 'rgba(255,200,90,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 52, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,235,1)'; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill();
    });
    for (const p of this.parts) {
      if (p.kind !== 'spark') continue;
      const age = now - p.t0, t = age / p.life;
      const x = p.x + p.vx * age * (1 - t * 0.6), y = p.y + p.vy * age * (1 - t * 0.6) - age * 20;
      c.fillStyle = `rgba(${p.color},${1 - t})`; c.beginPath(); c.arc(x, y, p.r * (1 - t * 0.5), 0, 7); c.fill();
    }
    c.globalCompositeOperation = 'source-over';

    if (T.rain) this.drawRain(c, now);
    if (opts.hint) this.drawHint(c, opts.hint, now);
  }

  // Storm: slanted rain and drops ringing on the water.
  drawRain(c, now) {
    c.save(); c.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const sx = (i * 137.5) % 1300 - 200, sp = 900 + (i % 7) * 60, ph = ((now * sp + i * 211) % 2000) - 200;
      const x = sx + ph * 0.25, y = ph;
      c.strokeStyle = `rgba(225,240,255,${0.18 + (i % 3) * 0.08})`; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 7, y - 28); c.stroke();
    }
    c.save(); pondPath(c); c.clip();
    for (let i = 0; i < 26; i++) {
      const life = 0.7, t = ((now + i * 0.37) % life) / life, cyc = Math.floor((now + i * 0.37) / life);
      const x = POND.x + 40 + ((i * 97 + cyc * 263) % (POND.w - 80)), y = POND.y + 40 + ((i * 181 + cyc * 409) % (POND.h - 80));
      c.strokeStyle = `rgba(255,255,255,${0.45 * (1 - t)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 3 + t * 16, 0, 7); c.stroke();
    }
    c.restore(); c.restore();
  }

  drawRipples(c, now, glow) {
    const T = this.theme;
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i], age = now - r.t0, R = age * r.sp;
      if (R > r.max) { if (!glow) this.ripples.splice(i, 1); continue; }
      const kk = R / r.max, a = Math.pow(1 - kk, 1.5) * (r.small ? 0.5 : 1);
      const band = this.L?.ledges?.length ? this.tierBands().find(([y0, y1]) => r.y >= y0 - P.ledgeHalf && r.y <= y1 + P.ledgeHalf) : null;
      if (band) { c.save(); c.beginPath(); c.rect(POND.x - 30, band[0], POND.w + 60, band[1] - band[0]); c.clip(); }
      if (!glow && !T.night) {
        c.strokeStyle = hexA(T.deep, 0.16 * a); c.lineWidth = 7;
        c.beginPath(); c.arc(r.x, r.y, R + 6, 0, 7); c.stroke();
      }
      const rings = r.small ? [[0, 2, 0.6]] : [[0, 5, 0.85], [18, 3.4, 0.5], [38, 2.2, 0.28]];
      for (const [off, lw, al] of rings) {
        const rr = R - off; if (rr <= 0) continue;
        c.strokeStyle = T.night ? `rgba(170,225,255,${al * a})` : `rgba(255,255,255,${al * a})`;
        c.lineWidth = lw * (0.45 + 0.55 * (1 - kk));
        c.beginPath(); c.arc(r.x, r.y, rr, 0, 7); c.stroke();
      }
      if (band) c.restore();
    }
  }

  drawNight(c, st, now) {
    const dk = this.dark, dc = dk.getContext('2d'), k = this.k / 2;
    dc.setTransform(1, 0, 0, 1, 0, 0);
    dc.globalCompositeOperation = 'source-over';
    dc.clearRect(0, 0, dk.width, dk.height);
    dc.fillStyle = this.L.lights.length && !this.theme.dark ? 'rgba(3,7,20,0.86)' : `rgba(4,9,24,${this.theme.dark ?? 0.72})`; dc.fillRect(0, 0, dk.width, dk.height);
    dc.setTransform(k, 0, 0, k, this.ox / 2, this.oy / 2);
    dc.globalCompositeOperation = 'destination-out';
    const light = (x, y, r, a) => {
      const g = dc.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      dc.fillStyle = g; dc.beginPath(); dc.arc(x, y, r, 0, 7); dc.fill();
    };
    const b = st.boat, d = this.L.dock;
    light(720, 330, 520, 0.28); // moonlight on the water
    light(b.x, b.y, this.skin === 'diya' ? 300 : 170, 0.9);
    light(d.tx, d.ty, 190, 0.9);
    this.L.catch.forEach((f, i) => { if (!st.caught[i]) { const p = fishPos(f, st.t); light(p.x, p.y, 90, 0.5); } });
    for (const a of this.L.archers) light(a.x, a.y, 120, 0.6);
    for (const k of this.L.cannons) light(k.x, k.y, 130, 0.6);
    for (const sh of st.shells) light(sh.tx, sh.ty, 110, 0.7);
    for (const l of this.L.lights) {
      light(l.x, l.y, 200, 0.95);
      for (const ang of this.beamAngles(l, st)) for (const [hw, al] of [[0.24, 0.35], [0.15, 0.45], [0.07, 0.55]]) {
        const len = 1700, x2 = l.x + Math.cos(ang) * len, y2 = l.y + Math.sin(ang) * len;
        const g = dc.createLinearGradient(l.x, l.y, x2, y2);
        g.addColorStop(0, `rgba(0,0,0,${al})`); g.addColorStop(0.6, `rgba(0,0,0,${al * 0.6})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        dc.fillStyle = g; dc.beginPath(); dc.moveTo(l.x, l.y);
        dc.lineTo(l.x + Math.cos(ang - hw) * len, l.y + Math.sin(ang - hw) * len);
        dc.lineTo(l.x + Math.cos(ang + hw) * len, l.y + Math.sin(ang + hw) * len); dc.closePath(); dc.fill();
      }
    }
    this.L.flies.forEach((f, i) => { if (!st.flies[i]) light(f.x, f.y, 110, 0.6); });
    this.L.fish.forEach((f) => { const p = fishPos(f, st.t); light(p.x, p.y, 80, 0.4); });
    for (const r of this.ripples) {
      const age = now - r.t0, R = age * r.sp; if (R > r.max) continue;
      const a = Math.pow(1 - R / r.max, 1.2);
      for (const [lw, al] of [[90, 0.35], [46, 0.5], [16, 0.7]]) {
        dc.strokeStyle = `rgba(0,0,0,${al * a})`; dc.lineWidth = lw;
        dc.beginPath(); dc.arc(r.x, r.y, R, 0, 7); dc.stroke();
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(dk, 0, 0, this.cv.width, this.cv.height);
    c.setTransform(this.k, 0, 0, this.k, this.ox, this.oy);
    c.save(); pondPath(c); c.clip();
    c.globalCompositeOperation = 'lighter';
    this.drawRipples(c, now, true);
    // lantern glows
    const lg = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const ux = -Math.sin(d.a), uy = Math.cos(d.a);
    lg(d.tx + Math.cos(d.a) * 10 - ux * 20, d.ty + Math.sin(d.a) * 10 - uy * 20, 60, 'rgba(255,200,110,0.45)');
    lg(b.x, b.y, 46, 'rgba(255,220,150,0.18)');
    this.drawBeams(c, st, 0.16);
    c.restore();
    c.globalCompositeOperation = 'source-over';
  }

  drawKoi(c, f, i, st, now) {
    const T = this.theme, fp = fishPos(f, st.t), dv = st.dive[i] || 0;
    const depth = dv > 0 ? Math.max(0, Math.min(1, (P.diveTime - dv) / 0.3, dv / 0.45)) : 0;
    const [base, belly, spots] = KOI[(f.look ?? i) % KOI.length];
    const sway = Math.sin(now * 7.5 + i * 2.3);
    const pts = [[48, 0], [44, 8], [34, 13.5], [20, 15.5], [4, 14.5], [-12, 11], [-26, 7], [-38, 3.5], [-42, 0]];
    const off = (x) => (x < 20 ? sway * 4 * ((20 - x) / 62) ** 2 : 0);
    const body = () => {
      const top = pts.map(([x, w]) => [x, -w + off(x)]), bot = pts.slice().reverse().map(([x, w]) => [x, w + off(x)]);
      const all = top.concat(bot.slice(1));
      c.beginPath(); c.moveTo(all[0][0], all[0][1]);
      for (let k = 1; k < all.length - 1; k++) {
        const mx = (all[k][0] + all[k + 1][0]) / 2, my = (all[k][1] + all[k + 1][1]) / 2;
        c.quadraticCurveTo(all[k][0], all[k][1], mx, my);
      }
      c.closePath();
    };
    c.save();
    c.translate(fp.x, fp.y); c.rotate(fp.a);
    const sc = (f.size ?? 1.3) * (1 - depth * 0.2); c.scale(sc, sc);
    if (depth < 0.6) {
      c.save(); c.translate(8, 12); c.globalAlpha = 0.22 * (1 - depth / 0.6);
      body(); c.fillStyle = T.night ? '#000' : T.deep; c.fill(); c.restore();
    }
    c.globalAlpha = 1 - depth * 0.68;
    // tail fin
    c.save(); c.translate(-40, off(-40)); c.rotate(sway * 0.5);
    c.beginPath(); c.moveTo(2, 0); c.quadraticCurveTo(-14, -5, -30, -19); c.quadraticCurveTo(-21, 0, -30, 19); c.quadraticCurveTo(-14, 5, 2, 0);
    c.fillStyle = base === '#fff3e4' ? 'rgba(255,240,225,0.85)' : 'rgba(255,150,70,0.82)'; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-24, -10); c.moveTo(0, 0); c.lineTo(-24, 10); c.stroke();
    c.restore();
    // pectoral fins
    for (const sd of [-1, 1]) {
      c.save(); c.translate(20, sd * 13); c.rotate(sd * (1.0 + sway * 0.25));
      c.beginPath(); c.ellipse(-6, 0, 10, 4.5, 0, 0, 7); c.fillStyle = 'rgba(255,190,140,0.75)'; c.fill(); c.restore();
    }
    // body + pattern
    const g = c.createLinearGradient(0, -16, 0, 16);
    g.addColorStop(0, base); g.addColorStop(1, belly);
    body(); c.fillStyle = g; c.fill();
    c.save(); body(); c.clip();
    for (const [x, y, rx, ry, col] of spots) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y + off(x), rx, ry, 0.2, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.ellipse(14, -5, 26, 3.5, 0, 0, 7); c.fill();
    c.restore();
    c.fillStyle = '#2b2a33';
    c.beginPath(); c.arc(40, -6, 1.8, 0, 7); c.fill();
    c.beginPath(); c.arc(40, 6, 1.8, 0, 7); c.fill();
    c.restore();
  }

  beamAngles(l, st) { const a = (l.phase ?? 0) + (l.spin ?? 0.55) * st.t; return [a, a + Math.PI]; }

  drawBeams(c, st, alpha) {
    const prev = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
    for (const l of this.L.lights) for (const ang of this.beamAngles(l, st)) for (const [hw, k] of [[0.24, 0.25], [0.14, 0.35], [0.06, 0.45]]) {
      const len = 1700, x2 = l.x + Math.cos(ang) * len, y2 = l.y + Math.sin(ang) * len;
      const g = c.createLinearGradient(l.x, l.y, x2, y2);
      g.addColorStop(0, `rgba(255,236,170,${alpha * k * 1.6})`); g.addColorStop(0.5, `rgba(255,236,170,${alpha * k * 0.6})`); g.addColorStop(1, 'rgba(255,236,170,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(l.x, l.y);
      c.lineTo(l.x + Math.cos(ang - hw) * len, l.y + Math.sin(ang - hw) * len);
      c.lineTo(l.x + Math.cos(ang + hw) * len, l.y + Math.sin(ang + hw) * len); c.closePath(); c.fill();
    }
    c.globalCompositeOperation = prev;
  }

  drawIsland(c, l, R) {
    const T = this.theme, r = l.r ?? 58;
    const hg = c.createRadialGradient(l.x, l.y, r * 0.8, l.x, l.y, r + 36);
    hg.addColorStop(0, T.night ? 'rgba(140,170,220,0.12)' : 'rgba(255,255,255,0.35)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hg; c.beginPath(); c.arc(l.x, l.y, r + 36, 0, 7); c.fill();
    c.fillStyle = T.night ? 'rgba(0,0,10,0.35)' : hexA(T.deep, 0.35); c.beginPath(); c.arc(l.x + 8, l.y + 12, r, 0, 7); c.fill();
    c.fillStyle = T.night ? '#6f6a63' : '#e9d6a8'; c.beginPath(); c.arc(l.x, l.y, r, 0, 7); c.fill();
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + R() * 0.3, rr = r - 4;
      c.fillStyle = T.night ? '#4d5566' : '#9aa6ae';
      c.beginPath(); c.ellipse(l.x + Math.cos(a) * rr, l.y + Math.sin(a) * rr, 9 + R() * 6, 7 + R() * 4, a, 0, 7); c.fill();
    }
    c.fillStyle = T.night ? '#3d5a45' : '#8cc96e'; c.beginPath(); c.arc(l.x - 6, l.y + 4, r * 0.62, 0, 7); c.fill();
    // tower, seen from above: white with a red band, dark gallery, lamp room
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(l.x + 6, l.y + 8, 27, 0, 7); c.fill();
    c.fillStyle = '#f7f3ea'; c.beginPath(); c.arc(l.x, l.y, 27, 0, 7); c.fill();
    c.strokeStyle = '#d9483b'; c.lineWidth = 7; c.beginPath(); c.arc(l.x, l.y, 20, 0, 7); c.stroke();
    c.fillStyle = '#3b3f4a'; c.beginPath(); c.arc(l.x, l.y, 13, 0, 7); c.fill();
  }

  drawLamp(c, l, st, now) {
    const g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, 40);
    g.addColorStop(0, 'rgba(255,240,180,0.95)'); g.addColorStop(0.3, 'rgba(255,220,130,0.5)'); g.addColorStop(1, 'rgba(255,210,120,0)');
    c.fillStyle = g; c.beginPath(); c.arc(l.x, l.y, 40, 0, 7); c.fill();
    c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(l.x, l.y, 7, 0, 7); c.fill();
  }

  drawPlatform(c, a) {
    const T = this.theme, r = P.platR;
    c.fillStyle = T.night ? 'rgba(0,0,10,0.35)' : hexA(T.deep, 0.35); c.beginPath(); c.arc(a.x + 7, a.y + 10, r, 0, 7); c.fill();
    c.save(); c.beginPath(); c.arc(a.x, a.y, r, 0, 7); c.clip();
    for (let i = -3; i <= 3; i++) { c.fillStyle = i % 2 ? '#c99460' : '#bd8753'; c.fillRect(a.x - r, a.y + i * 10 - 5, r * 2, 10); }
    c.restore();
    c.strokeStyle = '#8a5d36'; c.lineWidth = 4; c.beginPath(); c.arc(a.x, a.y, r - 2, 0, 7); c.stroke();
  }

  drawArchers(c, st, now) {
    const L = this.L, b = st.boat;
    L.archers.forEach((a, k) => {
      const next = (a.phase ?? 1.6) + st.shot[k] * (a.period ?? 3.6);
      const tAim = next - P.aimT, aiming = st.t >= tAim && !st.failed && !st.won;
      const p = aiming ? Math.min(1, (st.t - tAim) / (P.aimT - 0.1)) : 0;
      const tgt = st.lock[k] || b, ang = Math.atan2(tgt.y - a.y, tgt.x - a.x);
      if (aiming) {
        const locked = !!st.lock[k], blink = locked ? 0.55 + 0.45 * Math.sin(now * 30) : 1;
        const d = Math.hypot(tgt.x - a.x, tgt.y - a.y);
        // the line stops where the arrow would stop (rocks, pads, islands, the bank)
        const ux = Math.cos(ang), uy = Math.sin(ang);
        let ext = P.platR + 10;
        for (; ext < 1900; ext += 8) {
          const x = a.x + ux * ext, y = a.y + uy * ext;
          if (pondSD(x, y) > -4) break;
          if (L._solids.some(k => k !== a && (x - k.x) ** 2 + (y - k.y) ** 2 < (k.r + 2) ** 2 && !(k.x === a.x && k.y === a.y))) break;
          if (st.pads.some(q => (x - q.x) ** 2 + (y - q.y) ** 2 < q.r * q.r * 0.8)) break;
        }
        const blocked = ext < d;
        c.save(); c.translate(a.x, a.y); c.rotate(ang);
        c.setLineDash(locked ? [] : [12, 10]); c.lineDashOffset = -now * 60;
        c.strokeStyle = `rgba(255,255,255,${0.35 * blink})`; c.lineWidth = locked ? 7 : 6;
        c.beginPath(); c.moveTo(P.platR + 10, 0); c.lineTo(ext, 0); c.stroke();
        c.strokeStyle = `rgba(232,48,40,${(locked ? 0.95 : 0.5 + p * 0.4) * blink})`; c.lineWidth = locked ? 3.5 : 3;
        c.beginPath(); c.moveTo(P.platR + 10, 0); c.lineTo(ext, 0); c.stroke(); c.setLineDash([]);
        if (blocked) { c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(ext, 0, 5, 0, 7); c.fill(); }
        if (locked && !blocked) {
          c.translate(d, 0); c.strokeStyle = `rgba(235,60,50,${0.9 * blink})`; c.lineWidth = 3;
          c.beginPath(); c.arc(0, 0, 20, 0, 7); c.moveTo(-28, 0); c.lineTo(-12, 0); c.moveTo(12, 0); c.lineTo(28, 0); c.moveTo(0, -28); c.lineTo(0, -12); c.moveTo(0, 12); c.lineTo(0, 28); c.stroke();
        }
        c.restore();
      }
      // the archer, top-down: tunic, straw hat, bow
      c.save(); c.translate(a.x, a.y); c.rotate(ang); c.scale(1.35, 1.35);
      if (this.theme.night) { const g = c.createRadialGradient(-12, 14, 0, -12, 14, 26); g.addColorStop(0, 'rgba(255,190,90,0.7)'); g.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(-12, 14, 26, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.ellipse(3, 4, 13, 19, 0, 0, 7); c.fill();
      c.fillStyle = a.color || '#c6453a'; c.beginPath(); c.ellipse(0, 0, 12, 18, 0, 0, 7); c.fill();
      c.strokeStyle = '#e2b088'; c.lineWidth = 5; c.lineCap = 'round';
      const pull = 20 - 16 * p;
      c.beginPath(); c.moveTo(2, -12); c.lineTo(20, -2); c.moveTo(2, 12); c.lineTo(pull, 1); c.stroke();
      c.strokeStyle = '#7a4a24'; c.lineWidth = 3.5; c.beginPath(); c.arc(4, 0, 24, -1.05, 1.05); c.stroke();
      const tx = 4 + 24 * Math.cos(1.05), ty = 24 * Math.sin(1.05);
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(tx, -ty); c.lineTo(pull, 0); c.lineTo(tx, ty); c.stroke();
      if (aiming) this.arrowShape(c, pull + 40, 0, 0, 1);
      c.fillStyle = '#e7c46a'; c.beginPath(); c.arc(-2, 0, 13, 0, 7); c.fill();
      c.strokeStyle = 'rgba(150,110,40,0.5)'; c.lineWidth = 1.2;
      c.beginPath(); for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2; c.moveTo(-2, 0); c.lineTo(-2 + Math.cos(q) * 12, Math.sin(q) * 12); } c.stroke();
      c.fillStyle = '#d4ab4f'; c.beginPath(); c.arc(-2, 0, 4, 0, 7); c.fill();
      c.restore();
    });
    for (const ar of st.arrows) {
      let x = ar.x, y = ar.y, alpha = 1;
      if (ar.pad >= 0 && st.pads[ar.pad]) { x = st.pads[ar.pad].x + ar.ox; y = st.pads[ar.pad].y + ar.oy; }
      if (ar.st >= 0) alpha = Math.max(0, Math.min(1, 3 - (st.t - ar.st)));
      const ang = Math.atan2(ar.vy, ar.vx);
      if (ar.st < 0) { c.save(); c.globalAlpha = 0.2; c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 8 - Math.cos(ang) * 44, y + 12 - Math.sin(ang) * 44); c.lineTo(x + 8, y + 12); c.stroke(); c.restore(); }
      this.arrowShape(c, x, y, ang, alpha);
    }
  }

  drawFort(c, k, R) {
    const T = this.theme, r = P.fortR;
    c.fillStyle = T.night ? 'rgba(0,0,10,0.35)' : hexA(T.deep, 0.35); c.beginPath(); c.arc(k.x + 8, k.y + 11, r, 0, 7); c.fill();
    c.fillStyle = T.night ? '#59606e' : '#a9a39a'; c.beginPath(); c.arc(k.x, k.y, r, 0, 7); c.fill();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      c.fillStyle = i % 2 ? (T.night ? '#6c7382' : '#c2bcb2') : (T.night ? '#4f5664' : '#958f86');
      c.beginPath(); c.ellipse(k.x + Math.cos(a) * (r - 7), k.y + Math.sin(a) * (r - 7), 10, 7, a + Math.PI / 2, 0, 7); c.fill();
    }
    c.fillStyle = T.night ? '#5a4636' : '#b98a5c'; c.beginPath(); c.arc(k.x, k.y, r - 15, 0, 7); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(k.x - 26, k.y + i * 9); c.lineTo(k.x + 26, k.y + i * 9); c.stroke(); }
  }

  laneEnd(x, y, ux, uy, start, st, skip) {
    let ext = start;
    for (; ext < 1900; ext += 8) {
      const px = x + ux * ext, py = y + uy * ext;
      if (pondSD(px, py) > -4) break;
      if (this.L._solids.some(k => k !== skip && !(k.x === x && k.y === y) && (px - k.x) ** 2 + (py - k.y) ** 2 < (k.r + 4) ** 2)) break;
      if (st.pads.some(q => (px - q.x) ** 2 + (py - q.y) ** 2 < q.r * q.r)) break;
    }
    return ext;
  }

  drawCannons(c, st, now) {
    const L = this.L, b = st.boat, T = this.theme;
    L.cannons.forEach((k, i) => {
      const mortar = k.type === 'mortar';
      const next = (k.phase ?? 1.6) + st.cshot[i] * (k.period ?? 4);
      const warn = Math.max(0, Math.min(1, 1 - (next - st.t) / P.warnT));
      const live = !st.failed && !st.won;
      const ang = mortar ? Math.atan2(b.y - k.y, b.x - k.x) : cannonAngle(k, st.t);
      if (!mortar) {
        // the lane a cannonball will travel
        const ux = Math.cos(ang), uy = Math.sin(ang), end = this.laneEnd(k.x, k.y, ux, uy, P.fortR + 12, st);
        c.save(); c.translate(k.x, k.y); c.rotate(ang);
        c.setLineDash([14, 12]); c.lineDashOffset = -now * 50;
        c.strokeStyle = warn > 0 && live ? `rgba(240,70,40,${0.35 + 0.55 * warn})` : (T.night ? 'rgba(255,200,150,0.22)' : 'rgba(255,255,255,0.4)');
        c.lineWidth = warn > 0 && live ? 4 : 3;
        c.beginPath(); c.moveTo(P.fortR + 12, 0); c.lineTo(end, 0); c.stroke(); c.setLineDash([]);
        c.restore();
      }
      c.save(); c.translate(k.x, k.y); c.rotate(ang);
      if (T.night) { const g = c.createRadialGradient(-16, 18, 0, -16, 18, 30); g.addColorStop(0, 'rgba(255,180,90,0.6)'); g.addColorStop(1, 'rgba(255,180,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(-16, 18, 30, 0, 7); c.fill(); }
      if (mortar) {
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(4, 5, 24, 0, 7); c.fill();
        c.fillStyle = '#3a3f48'; c.beginPath(); c.arc(0, 0, 23, 0, 7); c.fill();
        c.strokeStyle = '#5b626e'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.stroke();
        c.fillStyle = '#121418'; c.beginPath(); c.arc(5, 0, 12, 0, 7); c.fill();
      } else {
        c.fillStyle = '#7a5232'; c.fillRect(-22, -17, 34, 34);
        c.fillStyle = '#4a3220'; for (const sy of [-19, 15]) c.fillRect(-18, sy, 12, 4);
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.roundRect ? c.roundRect(-18, -7, 70, 18, 9) : c.rect(-18, -7, 70, 18); c.fill();
        const g = c.createLinearGradient(0, -11, 0, 11); g.addColorStop(0, '#6b7280'); g.addColorStop(0.5, '#3b4049'); g.addColorStop(1, '#22262d');
        c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(-22, -11, 72, 22, 10) : c.rect(-22, -11, 72, 22); c.fill();
        c.fillStyle = '#2a2e35'; c.fillRect(42, -13, 8, 26);
        c.fillStyle = '#0c0d10'; c.beginPath(); c.arc(50, 0, 7, 0, 7); c.fill();
      }
      if (warn > 0 && live) {
        const mx = mortar ? 5 : 52, gl = 0.5 + 0.5 * Math.sin(now * 26);
        const g = c.createRadialGradient(mx, 0, 0, mx, 0, 34);
        g.addColorStop(0, `rgba(255,170,60,${0.85 * warn * gl})`); g.addColorStop(1, 'rgba(255,120,40,0)');
        c.fillStyle = g; c.beginPath(); c.arc(mx, 0, 34, 0, 7); c.fill();
      }
      c.restore();
    });
    // mortar shells: target circle on the water, shadow, and the ball arcing in
    for (const sh of st.shells) {
      const p = Math.min(1, (st.t - sh.t0) / P.shellTime);
      const x = sh.x0 + (sh.tx - sh.x0) * p, y = sh.y0 + (sh.ty - sh.y0) * p, h = 4 * 300 * p * (1 - p);
      const blink = 0.6 + 0.4 * Math.sin(now * (10 + p * 30));
      c.fillStyle = `rgba(240,60,40,${(0.1 + 0.22 * p) * blink})`; c.beginPath(); c.arc(sh.tx, sh.ty, P.blastR, 0, 7); c.fill();
      c.strokeStyle = `rgba(240,60,40,${0.85 * blink})`; c.lineWidth = 3.5; c.setLineDash([10, 8]);
      c.beginPath(); c.arc(sh.tx, sh.ty, P.blastR, 0, 7); c.stroke(); c.setLineDash([]);
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.5; c.beginPath(); c.arc(sh.tx, sh.ty, Math.max(4, P.blastR * (1 - p)), 0, 7); c.stroke();
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x + 6, y + 8, 12 * (1 - h / 700), 8 * (1 - h / 700), 0, 0, 7); c.fill();
      this.ball(c, x, y - h, 13 * (1 + h / 420));
    }
    for (const bl of st.balls) {
      const a = Math.atan2(bl.vy, bl.vx);
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(bl.x - Math.cos(a) * 18 - Math.sin(a) * 14, bl.y - Math.sin(a) * 18 + Math.cos(a) * 14); c.lineTo(bl.x, bl.y);
      c.lineTo(bl.x - Math.cos(a) * 18 + Math.sin(a) * 14, bl.y - Math.sin(a) * 18 - Math.cos(a) * 14); c.stroke();
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(bl.x + 5, bl.y + 7, P.ballR, 0, 7); c.fill();
      this.ball(c, bl.x, bl.y, P.ballR);
    }
  }

  ball(c, x, y, r) {
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#7d8592'); g.addColorStop(0.45, '#3a3f48'); g.addColorStop(1, '#14161a');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }

  arrowShape(c, x, y, ang, alpha) {
    c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(ang);
    c.strokeStyle = '#6b4a2b'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-44, 0); c.lineTo(-4, 0); c.stroke();
    c.fillStyle = '#59636e'; c.beginPath(); c.moveTo(4, 0); c.lineTo(-7, -5); c.lineTo(-7, 5); c.closePath(); c.fill();
    c.fillStyle = '#f2ece0'; c.beginPath(); c.moveTo(-36, 0); c.lineTo(-46, -6); c.lineTo(-42, 0); c.lineTo(-46, 6); c.closePath(); c.fill();
    c.restore();
  }

  drawSilver(c, f, i, st, now) {
    const fp = fishPos(f, st.t), sway = Math.sin(now * 9 + i * 1.7);
    const ring = (now * 0.8 + i * 0.3) % 1;
    c.strokeStyle = `rgba(255,214,90,${0.8 * (1 - ring)})`; c.lineWidth = 2.5;
    c.beginPath(); c.arc(fp.x, fp.y, 26 + ring * 22, 0, 7); c.stroke();
    c.save(); c.translate(fp.x, fp.y); c.rotate(fp.a);
    c.fillStyle = 'rgba(0,30,60,0.18)'; c.beginPath(); c.ellipse(6, 9, 26, 9, 0, 0, 7); c.fill();
    c.save(); c.translate(-22, sway * 2); c.rotate(sway * 0.45);
    c.fillStyle = '#b8d2e6'; c.beginPath(); c.moveTo(2, 0); c.lineTo(-16, -11); c.quadraticCurveTo(-11, 0, -16, 11); c.closePath(); c.fill(); c.restore();
    const g = c.createLinearGradient(0, -9, 0, 9); g.addColorStop(0, '#f4fbff'); g.addColorStop(0.5, '#cfe4f4'); g.addColorStop(1, '#93b4cc');
    c.fillStyle = g; c.beginPath(); c.ellipse(2, 0, 26, 9, 0, 0, 7); c.fill();
    c.strokeStyle = '#5f9cc9'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-18, 0); c.lineTo(20, 0); c.stroke();
    c.fillStyle = '#20303c'; c.beginPath(); c.arc(19, -3, 1.8, 0, 7); c.fill(); c.beginPath(); c.arc(19, 3, 1.8, 0, 7); c.fill();
    c.restore();
  }

  drawNet(c, b, st, now) {
    const bx = b.x - Math.cos(b.a) * 54, by = b.y - Math.sin(b.a) * 54;
    const px = -Math.sin(b.a), py = Math.cos(b.a);
    c.strokeStyle = 'rgba(120,90,60,0.7)'; c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(b.x - Math.cos(b.a) * 30 + px * 12, b.y - Math.sin(b.a) * 30 + py * 12); c.lineTo(bx + px * 14, by + py * 14);
    c.moveTo(b.x - Math.cos(b.a) * 30 - px * 12, b.y - Math.sin(b.a) * 30 - py * 12); c.lineTo(bx - px * 14, by - py * 14);
    c.stroke();
    c.save(); c.translate(bx, by); c.rotate(b.a);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.ellipse(-6, 0, 18, 16, 0, 0, 7); c.fill();
    c.save(); c.beginPath(); c.ellipse(-6, 0, 18, 16, 0, 0, 7); c.clip();
    c.strokeStyle = 'rgba(110,80,55,0.6)'; c.lineWidth = 1;
    c.beginPath(); for (let k = -30; k <= 30; k += 7) { c.moveTo(k - 20, -20); c.lineTo(k + 20, 20); c.moveTo(k + 20, -20); c.lineTo(k - 20, 20); } c.stroke();
    c.restore();
    c.strokeStyle = '#8a5d36'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(-6, 0, 18, 16, 0, 0, 7); c.stroke();
    const got = st.caught.filter(Boolean).length;
    for (let k = 0; k < got; k++) { c.fillStyle = '#dcecf8'; c.beginPath(); c.ellipse(-8 + (k % 2) * 8, -5 + k * 5 - (got - 1) * 2, 7, 3, 0.4, 0, 7); c.fill(); }
    c.restore();
  }

  drawLock(c, x, y) {
    c.save(); c.setLineDash([8, 8]); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 3;
    c.beginPath(); c.arc(x, y, 34, 0, 7); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(44,74,82,0.55)'; c.beginPath(); c.arc(x, y, 20, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.fillRect(x - 8, y - 2, 16, 12);
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 3, 5.5, Math.PI, 0); c.stroke();
    c.restore();
  }

  drawPad(c, p, ang, i) {
    const T = this.theme;
    c.save(); c.translate(p.x, p.y); c.rotate(ang);
    c.fillStyle = T.night ? 'rgba(0,0,10,0.35)' : hexA(T.deep, 0.3);
    c.beginPath(); c.arc(6, 8, p.r, 0.35, Math.PI * 2 - 0.05); c.lineTo(6, 8); c.fill();
    const g = c.createRadialGradient(-p.r * 0.3, -p.r * 0.3, p.r * 0.1, 0, 0, p.r);
    g.addColorStop(0, T.night ? '#4f7a5a' : '#a8d68f'); g.addColorStop(1, T.night ? '#2f5240' : '#6fae6a');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, p.r, 0.32, Math.PI * 2 - 0.02); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(40,90,50,0.25)'; c.lineWidth = 1.6;
    c.beginPath();
    for (let v = 0; v < 7; v++) { const a = 0.6 + v / 7 * (Math.PI * 2 - 0.9); c.moveTo(0, 0); c.lineTo(Math.cos(a) * p.r * 0.85, Math.sin(a) * p.r * 0.85); }
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2;
    c.beginPath(); c.arc(0, 0, p.r - 2, 0.5, Math.PI * 2 - 0.2); c.stroke();
    if (i % 2 === 0) {
      const fx = -p.r * 0.35, fy = p.r * 0.1;
      c.fillStyle = T.night ? '#c79bb4' : '#f6b8c8';
      for (let k2 = 0; k2 < 6; k2++) { const a = k2 / 6 * Math.PI * 2; c.beginPath(); c.ellipse(fx + Math.cos(a) * 6, fy + Math.sin(a) * 6, 6, 3.5, a, 0, 7); c.fill(); }
      c.fillStyle = '#fbe08a'; c.beginPath(); c.arc(fx, fy, 3.5, 0, 7); c.fill();
    }
    c.restore();
  }

  drawBoat(c, x, y, a, now, scale = 1, alpha = 1, spin = 0) {
    const bob = 1 + Math.sin(now * 2.2) * 0.02 + this.wob * 0.05;
    c.save(); c.globalAlpha = alpha;
    c.translate(x, y); c.rotate(a + spin); c.scale(bob * scale * 1.12, bob * scale * 1.12);
    drawSkin(c, this.skin || 'paper', now, !!this.theme.night);
    drawPipTop(c, now); // Pip rides along
    c.restore();
  }

  drawHint(c, h, now) {
    const p = (now * 1.2) % 1;
    c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - p)})`; c.lineWidth = 4;
    c.beginPath(); c.arc(h.x, h.y, 12 + p * 40, 0, 7); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(h.x, h.y, 9, 0, 7); c.fill();
  }
}

// ── Boat skins ────────────────────────────────────────────────
// Every skin is drawn top-down facing +x inside roughly the paper boat's footprint (80 × 32).
export const SKINS = [
  { id: 'paper',  name: 'Paper Boat',    stars: 0 },
  { id: 'leaf',   name: 'Maple Leaf',    stars: 12 },
  { id: 'news',   name: 'Newspaper',     stars: 25 },
  { id: 'lotus',  name: 'Lotus',         stars: 40 },
  { id: 'crane',  name: 'Origami Crane', stars: 60 },
  { id: 'diya',   name: 'Diya',          stars: 80, note: 'Lights up the night' },
  { id: 'duck',   name: 'Rubber Duck',   stars: 105 },
  { id: 'gold',   name: 'Golden Boat',   stars: 140 },
];

function shadowOf(c, night, path) {
  c.save(); c.translate(6, 9); path(); c.fillStyle = night ? 'rgba(0,0,0,0.35)' : 'rgba(25,60,70,0.22)'; c.fill(); c.restore();
}

function paperBoat(c, night, pal) {
  const hull = () => { c.beginPath(); c.moveTo(40, 0); c.lineTo(22, 16); c.lineTo(-22, 16); c.lineTo(-40, 0); c.lineTo(-22, -16); c.lineTo(22, -16); c.closePath(); };
  shadowOf(c, night, hull);
  hull(); c.fillStyle = pal[0]; c.fill();
  c.strokeStyle = 'rgba(70,90,100,0.28)'; c.lineWidth = 1.4; c.stroke();
  c.fillStyle = pal[1]; c.beginPath(); c.moveTo(40, 0); c.lineTo(22, 16); c.lineTo(-22, 16); c.lineTo(-40, 0); c.closePath(); c.fill();
  c.fillStyle = pal[2]; c.beginPath(); c.moveTo(26, 0); c.lineTo(0, -10); c.lineTo(-26, 0); c.closePath(); c.fill();
  c.fillStyle = pal[3]; c.beginPath(); c.moveTo(26, 0); c.lineTo(0, 8); c.lineTo(-26, 0); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(70,90,100,0.22)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(26, 0); c.lineTo(-26, 0); c.moveTo(22, -16); c.lineTo(0, -10); c.lineTo(-22, -16); c.stroke();
}

// Pip, the little paper sailor, seen from above sitting in the boat: hat, head, scarf.
export function drawPipTop(c, now) {
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.15)'; c.beginPath(); c.ellipse(-1, 1.5, 7.5, 8.5, 0, 0, 7); c.fill();
  c.fillStyle = '#ff7a59'; c.beginPath(); c.ellipse(-3, 0, 5.5, 7.5, 0, 0, 7); c.fill();
  c.fillStyle = '#ffdcc0'; c.beginPath(); c.arc(0, 0, 5.2, 0, 7); c.fill();
  c.fillStyle = '#ffffff'; c.strokeStyle = '#c9c2ae'; c.lineWidth = 0.9;
  c.beginPath(); c.ellipse(0.5, 0, 2.6, 7.6, 0, 0, 7); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(150,140,120,0.6)'; c.beginPath(); c.moveTo(0.5, -7); c.lineTo(0.5, 7); c.stroke();
  c.restore();
}

export function drawSkin(c, id, now, night) {
  if (id === 'leaf') {
    const leaf = () => {
      c.beginPath(); c.moveTo(42, 0);
      c.bezierCurveTo(30, -10, 18, -22, 2, -19); c.bezierCurveTo(-14, -17, -30, -12, -38, -2);
      c.lineTo(-48, 0); c.lineTo(-38, 2);
      c.bezierCurveTo(-30, 12, -14, 17, 2, 19); c.bezierCurveTo(18, 22, 30, 10, 42, 0); c.closePath();
    };
    shadowOf(c, night, leaf);
    const g = c.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, '#ff8f3a'); g.addColorStop(0.5, '#f26a2c'); g.addColorStop(1, '#d9481f');
    leaf(); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(120,40,10,0.45)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-46, 0); c.lineTo(38, 0);
    for (const x of [-22, -6, 10, 24]) { c.moveTo(x, 0); c.lineTo(x + 12, -12); c.moveTo(x, 0); c.lineTo(x + 12, 12); }
    c.stroke();
    c.fillStyle = 'rgba(255,230,150,0.35)'; c.beginPath(); c.ellipse(8, -8, 16, 4, -0.2, 0, 7); c.fill();
    return;
  }
  if (id === 'news') {
    paperBoat(c, night, night ? ['#d9d6cc', '#bdb9ad', '#e4e1d6', '#aaa69a'] : ['#f1eee4', '#dcd8cb', '#f8f6ef', '#cfcabc']);
    c.strokeStyle = 'rgba(60,60,60,0.35)'; c.lineWidth = 1.3;
    c.beginPath();
    for (let k = 0; k < 4; k++) { c.moveTo(-18 + k * 3, 4 + k * 3); c.lineTo(18 - k * 3, 4 + k * 3); }
    c.moveTo(-16, -12); c.lineTo(-4, -12); c.moveTo(4, -13); c.lineTo(16, -13);
    c.stroke();
    c.fillStyle = 'rgba(40,40,40,0.55)'; c.fillRect(-6, -15, 8, 3);
    return;
  }
  if (id === 'gold') {
    paperBoat(c, night, ['#ffd86a', '#e9ac2f', '#fff1b8', '#d39a24']);
    const sh = (now * 0.8) % 2.4 - 1.2;
    c.save(); c.beginPath(); c.moveTo(40, 0); c.lineTo(22, 16); c.lineTo(-22, 16); c.lineTo(-40, 0); c.lineTo(-22, -16); c.lineTo(22, -16); c.closePath(); c.clip();
    const g = c.createLinearGradient(sh * 50 - 12, 0, sh * 50 + 12, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(-45, -20, 90, 40); c.restore();
    return;
  }
  if (id === 'lotus') {
    const ring = (n, r, w, col, rot) => {
      c.fillStyle = col;
      for (let k = 0; k < n; k++) { const a = rot + k / n * Math.PI * 2; c.save(); c.rotate(a); c.beginPath(); c.ellipse(r, 0, w * 1.6, w, 0, 0, 7); c.fill(); c.restore(); }
    };
    c.save(); c.translate(6, 9); c.fillStyle = night ? 'rgba(0,0,0,0.35)' : 'rgba(25,60,70,0.22)'; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.fill(); c.restore();
    c.fillStyle = '#6fae6a'; c.beginPath(); c.arc(0, 0, 33, 0.3, Math.PI * 2 - 0.1); c.lineTo(0, 0); c.fill();
    ring(8, 18, 10, '#f7a8c4', 0.2);
    ring(8, 12, 8, '#fbc6d8', 0.6);
    ring(6, 6, 6, '#fde0ea', 0.1);
    c.fillStyle = '#ffd45a'; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill();
    c.fillStyle = '#f2a93a'; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; c.beginPath(); c.arc(Math.cos(a) * 3, Math.sin(a) * 3, 1.2, 0, 7); c.fill(); }
    return;
  }
  if (id === 'crane') {
    const body = () => { c.beginPath(); c.moveTo(44, -4); c.lineTo(14, 0); c.lineTo(-34, 0); c.lineTo(-44, -6); c.lineTo(-30, 4); c.lineTo(14, 4); c.closePath(); };
    const wings = () => { c.beginPath(); c.moveTo(12, 0); c.lineTo(-6, -32); c.lineTo(-18, 0); c.lineTo(-6, 32); c.closePath(); };
    shadowOf(c, night, () => { wings(); c.moveTo(44, -4); c.lineTo(-44, -6); c.lineTo(-30, 4); });
    c.fillStyle = night ? '#d6c6d3' : '#ffd9e6'; wings(); c.fill();
    c.fillStyle = night ? '#bfaab9' : '#f3b6cb'; c.beginPath(); c.moveTo(12, 0); c.lineTo(-6, 32); c.lineTo(-18, 0); c.closePath(); c.fill();
    c.fillStyle = night ? '#bfaab9' : '#f3b6cb'; c.beginPath(); c.moveTo(12, 0); c.lineTo(-6, -32); c.lineTo(-2, 0); c.closePath(); c.fill();
    c.fillStyle = night ? '#e4d9e1' : '#fff0f5'; body(); c.fill();
    c.strokeStyle = 'rgba(150,80,110,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-6, -32); c.lineTo(-6, 32); c.moveTo(44, -4); c.lineTo(-34, 0); c.stroke();
    return;
  }
  if (id === 'diya') {
    const bowl = () => { c.beginPath(); c.moveTo(40, 0); c.quadraticCurveTo(26, -10, 14, -18); c.bezierCurveTo(-4, -26, -34, -22, -36, 0); c.bezierCurveTo(-34, 22, -4, 26, 14, 18); c.quadraticCurveTo(26, 10, 40, 0); c.closePath(); };
    shadowOf(c, night, bowl);
    const g = c.createRadialGradient(-6, -6, 4, 0, 0, 36); g.addColorStop(0, '#e9874a'); g.addColorStop(1, '#a84a22');
    bowl(); c.fillStyle = g; c.fill();
    c.strokeStyle = '#7d3416'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#5a2a12'; c.beginPath(); c.ellipse(-4, 0, 22, 14, 0, 0, 7); c.fill();
    c.fillStyle = '#e8b54a'; c.beginPath(); c.ellipse(-4, 0, 19, 11, 0, 0, 7); c.fill();
    c.strokeStyle = '#ffe2a1'; c.lineWidth = 1.4; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28; c.beginPath(); c.arc(-4 + Math.cos(a) * 26, Math.sin(a) * 17, 1.4, 0, 7); c.stroke(); }
    const fl = 1 + Math.sin(now * 23) * 0.12 + Math.sin(now * 37) * 0.08;
    const fg = c.createRadialGradient(30, 0, 0, 30, 0, 30 * fl); fg.addColorStop(0, 'rgba(255,240,170,0.95)'); fg.addColorStop(0.35, 'rgba(255,170,60,0.55)'); fg.addColorStop(1, 'rgba(255,120,30,0)');
    c.fillStyle = fg; c.beginPath(); c.arc(30, 0, 30 * fl, 0, 7); c.fill();
    c.fillStyle = '#fff6cf'; c.beginPath(); c.ellipse(32, 0, 7 * fl, 4, 0, 0, 7); c.fill();
    return;
  }
  if (id === 'duck') {
    c.save(); c.translate(6, 9); c.fillStyle = night ? 'rgba(0,0,0,0.35)' : 'rgba(25,60,70,0.22)'; c.beginPath(); c.ellipse(-4, 0, 34, 22, 0, 0, 7); c.fill(); c.restore();
    const g = c.createRadialGradient(-10, -8, 4, -4, 0, 36); g.addColorStop(0, '#fff07a'); g.addColorStop(1, '#f5c400');
    c.fillStyle = g; c.beginPath(); c.ellipse(-6, 0, 32, 21, 0, 0, 7); c.fill();
    c.fillStyle = '#f0b800'; c.beginPath(); c.moveTo(-34, -6); c.lineTo(-46, 0); c.lineTo(-34, 6); c.closePath(); c.fill();
    c.fillStyle = '#ffe866'; c.beginPath(); c.ellipse(-10, -12, 14, 6, -0.3, 0, 7); c.fill(); c.beginPath(); c.ellipse(-10, 12, 14, 6, 0.3, 0, 7); c.fill();
    c.fillStyle = '#ffd400'; c.beginPath(); c.arc(20, 0, 15, 0, 7); c.fill();
    c.fillStyle = '#ff8a1e'; c.beginPath(); c.ellipse(37, 0, 9, 6, 0, 0, 7); c.fill();
    c.fillStyle = '#1e1e24'; c.beginPath(); c.arc(24, -8, 2.6, 0, 7); c.fill(); c.beginPath(); c.arc(24, 8, 2.6, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(16, -5, 5, 2.4, -0.5, 0, 7); c.fill();
    return;
  }
  paperBoat(c, night, night ? ['#e9e6dc', '#cfcabd', '#f6f3ea', '#bdb8ab'] : ['#fffdf7', '#ece6da', '#ffffff', '#ddd6c8']);
}
