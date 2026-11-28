// Ripple — "The First Fold": the opening story (about 50 seconds).
// A hand-animated canvas cartoon: Mira learns patience from Nani while folding her first paper boat.
// Everything is drawn in a 720 × 1280 stage that is scaled to fit the screen; backgrounds bleed past
// the stage edges so any phone shape looks full. Music and voices live in storysound.js.
import { createStoryAudio, TYPE } from './storysound.js';

const SW = 720, SH = 1280;
let film = { lines: [], caps: [] }; // the film currently playing

// ── palette ───────────────────────────────────────────────────
const C = {
  ink: '#2c2433', skin: '#c98b5e', skinShade: '#b47750', cheek: 'rgba(255,120,120,0.35)',
  hair: '#2b1f2d', coat: '#ffc83d', coatShade: '#f1ab1c', coatLine: '#d98f0f', shorts: '#2aa7a5', shoe: '#ff5a6e',
  naniSkin: '#c9946a', naniShade: '#b57f58', naniHair: '#ddd7d2', naniHairShade: '#bdb5ae',
  saree: '#2f8f8a', sareeShade: '#23736f', sareeLine: '#1d5f5b', border: '#f2c14e', shawl: '#b2475f',
  paper: '#fffaf0', paperBack: '#f1e2c4', paperLine: 'rgba(120,100,70,0.35)',
  wood: '#d39b63', woodDark: '#b97f48',
  stone: '#e6cc9f', stoneTop: '#f3e1bd', stoneFace: '#cfb084', stoneLine: 'rgba(120,90,50,0.25)',
};

// ── the script ────────────────────────────────────────────────
// Speech bubbles (world positions) — also drive the talking mouths and the voices.
const FIRST_LINES = [
  { who: 'mira', t0: 2.0, t1: 4.6, text: 'Come on… come ON!', mood: 'hurry', x: 190, y: 640, tx: 262, ty: 770 },
  { who: 'mira', t0: 5.5, t1: 6.9, text: 'Ugh! It never works!', mood: 'angry', x: 180, y: 640, tx: 255, ty: 770 },
  { who: 'nani', t0: 7.0, t1: 9.3, text: 'Slowly, little one. One fold at a time.', mood: 'calm', x: 470, y: 600, tx: 590, ty: 790 },
  { who: 'mira', t0: 22.3, t1: 25.4, text: 'I made a boat!!', mood: 'joy', x: 250, y: 470, tx: 290, ty: 620 },
  { who: 'mira', t0: 30.1, t1: 32.5, text: 'Go, boat! GO!', mood: 'angry', x: 420, y: 590, tx: 400, ty: 705 },
  { who: 'nani', t0: 33.9, t1: 36.3, text: "The water can't be rushed. Watch.", mood: 'calm', x: 290, y: 500, tx: 315, ty: 575 },
  { who: 'mira', t0: 44.6, t1: 46.8, text: 'It listened!', mood: 'joy', x: 440, y: 600, tx: 400, ty: 705 },
];
const FIRST_CAPS = [
  [0.4, 3.3, 'One quiet afternoon by the pond…', 400],
  [10.0, 11.9, 'Breathe in…', 1150], [12.0, 13.6, 'and fold.', 1150], [13.8, 15.4, 'Breathe out…', 1150],
  [15.5, 17.2, 'and fold.', 1150], [17.4, 19.2, 'Gently… gently…', 1150],
  [45.8, 49.4, 'Patience moves the water,', 470], [47.0, 49.4, 'and the water carries the boat.', 540],
];
function talkAmt(who, t) {
  for (const L of film.lines) {
    if (L.who !== who || t < L.t0 + 0.05) continue;
    const end = L.t0 + 0.05 + L.text.length / TYPE;
    if (t < end) return 0.3 + 0.7 * Math.abs(Math.sin((t - L.t0) * Math.PI * 6.5));
  }
  return 0;
}

// ── tiny animation toolkit ────────────────────────────────────
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const out = (t) => 1 - Math.pow(1 - t, 3);
const back = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const ease = (t, a, b, f = io) => f(seg(t, a, b));
const P = (x, y) => ({ x, y });
const mix = (p, q, t) => P(lerp(p.x, q.x, t), lerp(p.y, q.y, t));
function keys(t, ks, f = io) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      const [t0, v0] = ks[i - 1], [t1, v1] = ks[i], k = f(seg(t, t0, t1));
      return typeof v0 === 'number' ? lerp(v0, v1, k) : mix(v0, v1, k);
    }
  }
  return ks[ks.length - 1][1];
}
function blinkAt(t, seed) { const ph = (t + seed) % 3.4; return ph < 0.14 ? Math.sin(ph / 0.14 * Math.PI) : 0; }
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function poly(c, pts) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); }
function shadow(c, x, y, rx, a = 0.22) { c.fillStyle = `rgba(60,40,20,${a})`; c.beginPath(); c.ellipse(x, y, rx, rx * 0.16, 0, 0, 7); c.fill(); }
// world point → a character's local frame (undoing position, scale and lean)
function toLocal(o, w) {
  const s = o.s || 1, l = o.lean || 0, dx = (w.x - o.x) / s, dy = (w.y - o.y) / s;
  return P(dx * Math.cos(-l) - dy * Math.sin(-l), dx * Math.sin(-l) + dy * Math.cos(-l));
}
function toWorld(o, h) {
  const s = o.s || 1, l = o.lean || 0;
  return P(o.x + s * (h.x * Math.cos(l) - h.y * Math.sin(l)), o.y + s * (h.x * Math.sin(l) + h.y * Math.cos(l)));
}

// ── faces ─────────────────────────────────────────────────────
function eye(c, x, y, kind, look, blink, sz = 1) {
  c.lineCap = 'round';
  if (kind === 'happy') { c.strokeStyle = C.ink; c.lineWidth = 5.5; c.beginPath(); c.arc(x, y + 7, 11 * sz, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); return; }
  if (kind === 'closed' || blink > 0.85) { c.strokeStyle = C.ink; c.lineWidth = 5; c.beginPath(); c.arc(x, y - 3, 10 * sz, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); return; }
  const big = kind === 'wide' ? 1.22 : 1, rx = 13 * sz * big, ry = 16 * sz * big * (1 - blink * 0.85);
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill();
  c.save(); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.clip();
  const pr = (kind === 'wide' ? 7 : 9) * sz;
  c.fillStyle = C.ink; c.beginPath(); c.arc(x + look.x * 4.5 * sz, y + look.y * 4.5 * sz, pr, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x + look.x * 4.5 * sz - 3, y + look.y * 4.5 * sz - 4, 3 * sz, 0, 7); c.fill();
  c.restore();
}
function brow(c, x, y, side, kind) {
  c.strokeStyle = C.ink; c.lineWidth = 5; c.lineCap = 'round';
  const inX = x - side * 9, outX = x + side * 9;
  let inY = y, outY = y - 2;
  if (kind === 'angry') { inY = y + 6; outY = y - 4; }
  if (kind === 'worried') { inY = y - 7; outY = y + 2; }
  if (kind === 'up') { inY = y - 8; outY = y - 8; }
  c.beginPath(); c.moveTo(inX, inY); c.quadraticCurveTo(x, Math.min(inY, outY) - 4, outX, outY); c.stroke();
}
function mouth(c, x, y, kind, open = 0) {
  c.strokeStyle = C.ink; c.lineWidth = 5; c.lineCap = 'round';
  if (kind === 'talk') {
    const h = 3 + open * 12, w = 10 + open * 4;
    c.fillStyle = '#5a2232'; c.beginPath(); c.ellipse(x, y, w, h, 0, 0, 7); c.fill();
    if (open > 0.5) { c.fillStyle = '#ff8fa0'; c.beginPath(); c.ellipse(x, y + h * 0.5, w * 0.6, h * 0.35, 0, 0, 7); c.fill(); }
    return;
  }
  if (kind === 'smile') { c.beginPath(); c.arc(x, y - 6, 13, Math.PI * 0.18, Math.PI * 0.82); c.stroke(); }
  else if (kind === 'grin') {
    c.fillStyle = '#5a2232'; c.beginPath(); c.arc(x, y - 4, 17, 0, Math.PI); c.closePath(); c.fill();
    c.fillStyle = '#ff8fa0'; c.beginPath(); c.ellipse(x, y + 7, 9, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.fillRect(x - 11, y - 4, 22, 4);
  } else if (kind === 'frown') { c.beginPath(); c.arc(x, y + 10, 12, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
  else if (kind === 'o') { c.fillStyle = '#5a2232'; c.beginPath(); c.ellipse(x, y, 7, 9, 0, 0, 7); c.fill(); }
  else if (kind === 'puff') { c.fillStyle = '#5a2232'; c.beginPath(); c.ellipse(x, y, 5, 4, 0, 0, 7); c.fill(); }
  else if (kind === 'grit') {
    c.fillStyle = '#fff'; rr(c, x - 14, y - 6, 28, 12, 5); c.fill(); c.lineWidth = 3.5; c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x + 14, y); c.stroke();
  } else if (kind === 'tongue') {
    c.beginPath(); c.arc(x, y - 8, 11, Math.PI * 0.2, Math.PI * 0.8); c.stroke();
    c.fillStyle = '#ff7f95'; c.beginPath(); c.ellipse(x + 8, y + 3, 5, 6, 0.4, 0, 7); c.fill();
  } else { c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.stroke(); }
}

// ── Mira ──────────────────────────────────────────────────────
// o: x, y (hip), s, lean, tilt, hands [L, R] (local), face, legs ('kneel' | 'stand'), jump, sx, sy, part ('body' | 'arms'), hold
function drawMira(c, o, t) {
  const f = o.face || {}, look = f.look || P(0, 0), bl = blinkAt(t, 0.7), talk = talkAmt('mira', t);
  const body = o.part !== 'arms', armsOn = o.part !== 'body';
  c.save(); c.translate(o.x, o.y - (o.jump || 0)); c.rotate(o.lean || 0); c.scale((o.s || 1) * (o.sx || 1), (o.s || 1) * (o.sy || 1));
  if (body) {
    if (o.legs === 'kneel') {
      c.fillStyle = C.shoe; c.beginPath(); c.ellipse(-50, 20, 17, 10, 0.25, 0, 7); c.ellipse(50, 20, 17, 10, -0.25, 0, 7); c.fill();
      c.fillStyle = C.shorts; rr(c, -54, -28, 108, 44, 20); c.fill();
      c.fillStyle = C.skin; c.beginPath(); c.ellipse(-28, 14, 20, 14, 0, 0, 7); c.ellipse(28, 14, 20, 14, 0, 0, 7); c.fill();
    } else if (o.legs === 'stand') {
      c.fillStyle = C.skin; rr(c, -30, -8, 22, 74, 10); c.fill(); rr(c, 8, -8, 22, 74, 10); c.fill();
      c.fillStyle = C.shoe; rr(c, -36, 58, 34, 18, 9); c.fill(); rr(c, 4, 58, 34, 18, 9); c.fill();
      c.fillStyle = C.shorts; rr(c, -40, -26, 80, 34, 14); c.fill();
    }
    c.fillStyle = C.coat;
    c.beginPath(); c.moveTo(-36, -128); c.quadraticCurveTo(0, -138, 36, -128); c.lineTo(50, -18); c.quadraticCurveTo(0, -4, -50, -18); c.closePath(); c.fill();
    c.fillStyle = C.coatShade; c.beginPath(); c.moveTo(14, -132); c.quadraticCurveTo(30, -131, 36, -128); c.lineTo(50, -18); c.quadraticCurveTo(34, -13, 20, -11); c.closePath(); c.fill();
    c.fillStyle = '#fff3c4'; c.beginPath(); c.moveTo(-20, -130); c.lineTo(0, -108); c.lineTo(20, -130); c.closePath(); c.fill();
    c.fillStyle = C.coatShade; for (const by of [-92, -66, -40]) { c.beginPath(); c.arc(0, by, 4, 0, 7); c.fill(); }
  }
  const arms = () => {
    [[-36, -112], [36, -112]].forEach(([sx, sy], i) => {
      const h = o.hands[i], mx = (sx + h.x) / 2 + (i ? 14 : -14), my = (sy + h.y) / 2 + 6;
      c.lineCap = 'round';
      c.strokeStyle = C.coatLine; c.lineWidth = 29; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(mx, my, h.x, h.y); c.stroke();
      c.strokeStyle = C.coat; c.lineWidth = 22; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(mx, my, h.x, h.y); c.stroke();
      c.fillStyle = C.skin; c.beginPath(); c.arc(h.x, h.y, 13, 0, 7); c.fill();
      c.strokeStyle = C.skinShade; c.lineWidth = 2.5; c.beginPath(); c.arc(h.x, h.y + 2, 8, Math.PI * 0.2, Math.PI * 0.8); c.stroke();
    });
  };
  if (armsOn && !o.armsUp && !body) arms();
  if (body && !o.armsUp && armsOn) arms();
  if (body) {
    c.save(); c.translate(0, -122); c.rotate(o.tilt || 0);
    const sway = Math.sin(t * 2.4) * 0.12 + (o.hairKick || 0);
    for (const sd of [-1, 1]) {
      c.save(); c.translate(sd * 70, -92); c.rotate(sd * (0.9 + sway * sd));
      c.fillStyle = C.hair; c.beginPath(); c.ellipse(sd * 4, 30, 19, 34, 0, 0, 7); c.fill();
      c.fillStyle = '#3a2b3d'; c.beginPath(); c.ellipse(sd * 8, 36, 8, 20, 0, 0, 7); c.fill();
      c.fillStyle = '#ff5a6e'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(-3, -3, 3.5, 0, 7); c.fill();
      c.restore();
    }
    c.fillStyle = C.hair; c.beginPath(); c.arc(0, -74, 74, 0, 7); c.fill();
    c.fillStyle = C.skinShade; c.beginPath(); c.arc(-64, -62, 13, 0, 7); c.arc(64, -62, 13, 0, 7); c.fill();
    c.fillStyle = C.skin; c.beginPath(); c.arc(0, -66, 66, 0, 7); c.fill();
    c.fillStyle = C.hair; c.beginPath(); c.arc(0, -74, 74, Math.PI * 1.04, Math.PI * 1.96);
    [56, 34, 12, -12, -34, -56].forEach((x, i) => c.quadraticCurveTo(x + 11, -92 + (i % 2) * 6, x, -100 + (i % 2 ? 4 : 0)));
    c.closePath(); c.fill();
    c.fillStyle = C.cheek; c.beginPath(); c.ellipse(-40, -40, 12, 8, 0, 0, 7); c.ellipse(40, -40, 12, 8, 0, 0, 7); c.fill();
    eye(c, -24, -64, f.eyes || 'open', look, bl); eye(c, 24, -64, f.eyes || 'open', look, bl);
    brow(c, -24, -90, -1, f.brows); brow(c, 24, -90, 1, f.brows);
    c.strokeStyle = C.skinShade; c.lineWidth = 3.5; c.beginPath(); c.arc(0, -48, 5, Math.PI * 0.1, Math.PI * 0.9); c.stroke();
    if (talk > 0) mouth(c, 0, -30, 'talk', talk); else mouth(c, 0, -32, f.mouth || 'smile');
    if (o.sweat) { c.fillStyle = '#9fe0ff'; c.beginPath(); c.moveTo(70, -104); c.quadraticCurveTo(80, -88, 70, -82); c.quadraticCurveTo(60, -88, 70, -104); c.fill(); }
    c.restore();
  }
  if (armsOn && o.armsUp) arms();
  if (o.hold) o.hold(c);
  c.restore();
}

// ── Nani ──────────────────────────────────────────────────────
function drawNani(c, o, t) {
  const f = o.face || {}, look = f.look || P(0, 0), bl = blinkAt(t, 1.9), talk = talkAmt('nani', t);
  c.save(); c.translate(o.x, o.y); c.rotate(o.lean || 0); c.scale(o.s || 1, o.s || 1);
  if (o.stand) { // full-length saree with pleats
    c.fillStyle = C.saree; c.beginPath(); c.moveTo(-58, -24); c.lineTo(-74, 160); c.quadraticCurveTo(0, 172, 76, 160); c.lineTo(60, -24); c.closePath(); c.fill();
    c.strokeStyle = C.sareeShade; c.lineWidth = 3;
    for (const px of [-8, 8, 24]) { c.beginPath(); c.moveTo(px, 30); c.lineTo(px * 1.3, 160); c.stroke(); }
    c.fillStyle = C.border; c.beginPath(); c.moveTo(-74, 148); c.quadraticCurveTo(0, 160, 76, 148); c.lineTo(76, 160); c.quadraticCurveTo(0, 172, -74, 160); c.closePath(); c.fill();
    const step = o.walk ? Math.sin(o.walk) * 8 : 0;
    c.fillStyle = C.naniSkin; c.beginPath(); c.ellipse(-24 + step, 170, 17, 8, 0, 0, 7); c.ellipse(26 - step, 170, 17, 8, 0, 0, 7); c.fill();
  } else if (o.lap) {
    c.fillStyle = C.saree; c.beginPath(); c.moveTo(-58, -30); c.quadraticCurveTo(-90, 70, -70, 92); c.lineTo(78, 92); c.quadraticCurveTo(92, 60, 58, -30); c.closePath(); c.fill();
    c.fillStyle = C.border; c.fillRect(-72, 82, 150, 10);
    c.fillStyle = C.naniSkin; c.beginPath(); c.ellipse(-36, 100, 16, 8, 0, 0, 7); c.ellipse(36, 100, 16, 8, 0, 0, 7); c.fill();
  }
  c.fillStyle = C.saree; c.beginPath(); c.moveTo(-40, -120); c.quadraticCurveTo(0, -132, 40, -120); c.lineTo(60, -14); c.quadraticCurveTo(0, 0, -60, -14); c.closePath(); c.fill();
  c.fillStyle = C.sareeShade; c.beginPath(); c.moveTo(18, -126); c.lineTo(40, -120); c.lineTo(60, -14); c.lineTo(28, -8); c.closePath(); c.fill();
  c.fillStyle = C.shawl; c.beginPath(); c.moveTo(-42, -122); c.quadraticCurveTo(-10, -128, 10, -126); c.lineTo(58, -30); c.lineTo(38, -16); c.lineTo(-14, -100); c.closePath(); c.fill();
  c.strokeStyle = C.border; c.lineWidth = 4; c.beginPath(); c.moveTo(10, -126); c.lineTo(58, -30); c.stroke();
  [[-38, -108], [38, -108]].forEach(([sx, sy], i) => {
    const h = o.hands[i], mx = (sx + h.x) / 2 + (i ? 12 : -12), my = (sy + h.y) / 2 + 8;
    c.lineCap = 'round';
    c.strokeStyle = C.sareeLine; c.lineWidth = 27; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(mx, my, h.x, h.y); c.stroke();
    c.strokeStyle = i ? C.sareeShade : C.saree; c.lineWidth = 20; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(mx, my, h.x, h.y); c.stroke();
    c.fillStyle = C.naniSkin; c.beginPath(); c.arc(h.x, h.y, 12, 0, 7); c.fill();
    c.fillStyle = '#f2c14e'; c.fillRect(h.x - 9, h.y - 17, 18, 4);
  });
  if (o.hold) o.hold(c);
  c.save(); c.translate(0, -116); c.rotate(o.tilt || 0);
  c.fillStyle = C.naniHair; c.beginPath(); c.arc(0, -132, 28, 0, 7); c.fill();
  c.fillStyle = C.naniHairShade; c.beginPath(); c.arc(6, -128, 16, 0, 7); c.fill();
  c.fillStyle = C.naniHair; c.beginPath(); c.arc(0, -70, 66, 0, 7); c.fill();
  c.fillStyle = C.naniShade; c.beginPath(); c.arc(-58, -58, 12, 0, 7); c.arc(58, -58, 12, 0, 7); c.fill();
  c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(-60, -44, 5, 0, 7); c.arc(60, -44, 5, 0, 7); c.fill();
  c.fillStyle = C.naniSkin; c.beginPath(); c.arc(0, -62, 58, 0, 7); c.fill();
  c.fillStyle = C.naniHair; c.beginPath(); c.arc(0, -70, 66, Math.PI * 1.08, Math.PI * 1.92); c.quadraticCurveTo(10, -104, 0, -98); c.quadraticCurveTo(-10, -104, -62, -92); c.closePath(); c.fill();
  c.strokeStyle = C.naniHairShade; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -132); c.quadraticCurveTo(-4, -116, 0, -100); c.stroke();
  c.fillStyle = C.cheek; c.beginPath(); c.ellipse(-36, -34, 11, 7, 0, 0, 7); c.ellipse(36, -34, 11, 7, 0, 0, 7); c.fill();
  const ek = f.eyes || 'happy';
  if (ek === 'open') { eye(c, -21, -58, 'open', look, bl, 0.8); eye(c, 21, -58, 'open', look, bl, 0.8); }
  else { eye(c, -21, -58, ek, look, 0, 0.85); eye(c, 21, -58, ek, look, 0, 0.85); }
  c.strokeStyle = '#6b4a3a'; c.lineWidth = 3.5;
  c.beginPath(); c.arc(-21, -58, 17, 0, 7); c.moveTo(21 + 17, -58); c.arc(21, -58, 17, 0, 7); c.moveTo(-4, -58); c.lineTo(4, -58); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-26, -64, 5, 3, -0.6, 0, 7); c.ellipse(16, -64, 5, 3, -0.6, 0, 7); c.fill();
  c.strokeStyle = C.naniHairShade; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-30, -82); c.lineTo(-13, -84); c.moveTo(13, -84); c.lineTo(30, -82); c.stroke();
  c.fillStyle = '#d9344c'; c.beginPath(); c.arc(0, -92, 4, 0, 7); c.fill();
  c.strokeStyle = C.naniShade; c.lineWidth = 3; c.beginPath(); c.arc(0, -40, 4, Math.PI * 0.1, Math.PI * 0.9); c.stroke();
  if (talk > 0) mouth(c, 0, -22, 'talk', talk * 0.8); else mouth(c, 0, -24, f.mouth || 'smile');
  c.restore();
  c.restore();
}

// ── props ─────────────────────────────────────────────────────
function sideBoat(c, x, y, s, rot = 0, alpha = 1) {
  c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(rot); c.scale(s, s);
  c.fillStyle = 'rgba(0,40,60,0.12)'; c.beginPath(); c.ellipse(0, 70, 140, 14, 0, 0, 7); c.fill();
  c.fillStyle = '#fff'; poly(c, [P(0, -110), P(70, 0), P(-70, 0)]); c.fill();
  c.fillStyle = '#efe6d4'; poly(c, [P(0, -110), P(70, 0), P(0, 0)]); c.fill();
  c.fillStyle = '#f6eedd'; poly(c, [P(-160, 0), P(160, 0), P(105, 66), P(-105, 66)]); c.fill();
  c.fillStyle = '#e6d8bd'; poly(c, [P(0, 0), P(160, 0), P(105, 66), P(0, 66)]); c.fill();
  c.strokeStyle = C.paperLine; c.lineWidth = 3; c.beginPath(); c.moveTo(-160, 0); c.lineTo(160, 0); c.moveTo(0, -110); c.lineTo(0, 66); c.stroke();
  c.restore();
}
function teaCup(c, x, y, steamT) {
  c.fillStyle = '#fff'; rr(c, x - 15, y - 14, 30, 24, 8); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.arc(x + 17, y - 2, 7, -1.2, 1.2); c.stroke();
  c.fillStyle = '#e45d6f'; c.fillRect(x - 15, y - 6, 30, 5);
  if (steamT != null) {
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3.5; c.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      const ph = (steamT * 0.6 + k * 0.5) % 1;
      c.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
      c.beginPath(); c.moveTo(x - 5 + k * 10, y - 18 - ph * 40);
      c.bezierCurveTo(x + 6 + k * 10, y - 28 - ph * 40, x - 12 + k * 10, y - 40 - ph * 40, x - 2 + k * 10, y - 52 - ph * 40); c.stroke();
    }
    c.globalAlpha = 1;
  }
}
function sheet(c, x, y, s, rot, color = C.paper) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(-26, -20, 56, 46);
  c.fillStyle = color; c.fillRect(-28, -24, 56, 46);
  c.restore();
}
function crumpled(c, x, y, r, rot) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = '#7fbcff'; c.beginPath();
  for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2, rad = k % 2 ? r * 0.74 : r; c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  c.closePath(); c.fill(); c.strokeStyle = 'rgba(40,90,160,0.45)'; c.lineWidth = 2; c.stroke();
  c.restore();
}
function star4(c, x, y, r, rot) {
  c.save(); c.translate(x, y); c.rotate(rot); c.beginPath();
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r2 = i % 2 ? r * 0.35 : r; c.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); }
  c.closePath(); c.fill(); c.restore();
}

// ── speech bubbles & captions (screen space, always fully visible) ──
const FONT_B = '800 30px Nunito, Quicksand, sans-serif', FONT_C = '900 33px Nunito, Quicksand, sans-serif', FONT_N = '900 17px Nunito, sans-serif';
const SPEAKERS = { mira: { name: 'MIRA', col: '#e89a10' }, nani: { name: 'NANI', col: '#2f8f8a' }, tiku: { name: 'TIKU', col: '#4ea64a' } };
function wrap(c, text, maxW) {
  const words = text.split(' '), lines = []; let line = '';
  for (const w of words) { const tryL = line ? line + ' ' + w : w; if (c.measureText(tryL).width > maxW && line) { lines.push(line); line = w; } else line = tryL; }
  lines.push(line); return lines;
}
function drawUI(c, t, cam, vis) {
  for (const [t0, t1, text, wy] of film.caps) {
    if (t < t0 || t > t1) continue;
    const a = Math.min(seg(t, t0, t0 + 0.5), 1 - seg(t, t1 - 0.5, t1));
    c.save(); c.globalAlpha = a; c.font = FONT_C; c.textAlign = 'center'; c.textBaseline = 'middle';
    const lines = wrap(c, text, vis.w - 110), lh = 42;
    const w = Math.max(...lines.map(l => c.measureText(l).width)) + 56, h = lines.length * lh + 30;
    const y = clamp(cam(P(0, wy)).y, vis.y + h / 2 + 100, vis.y + vis.h - h / 2 - 30) + (1 - out(seg(t, t0, t0 + 0.5))) * 12, x = vis.x + vis.w / 2;
    c.fillStyle = 'rgba(60,40,30,0.18)'; rr(c, x - w / 2 + 3, y - h / 2 + 6, w, h, h / 2 > 40 ? 30 : h / 2); c.fill();
    c.fillStyle = 'rgba(255,251,242,0.96)'; rr(c, x - w / 2, y - h / 2, w, h, h / 2 > 40 ? 30 : h / 2); c.fill();
    c.fillStyle = '#3a2e3d'; lines.forEach((l, i) => c.fillText(l, x, y - (lines.length - 1) * lh / 2 + i * lh + 1));
    c.restore();
  }
  for (const L of film.lines) {
    if (t < L.t0 || t > L.t1 + 0.25) continue;
    const k = t < L.t0 + 0.32 ? back(seg(t, L.t0, L.t0 + 0.32)) : 1, fade = 1 - seg(t, L.t1, L.t1 + 0.25);
    c.save(); c.globalAlpha = fade; c.font = FONT_B;
    const lines = wrap(c, L.text, Math.min(370, vis.w - 100)), lh = 38;
    const w = Math.max(...lines.map(l => c.measureText(l).width)) + 48, h = lines.length * lh + 30;
    const tip = cam(P(L.tx, L.ty)), want = cam(P(L.x, L.y));
    const x = clamp(want.x, vis.x + w / 2 + 14, vis.x + vis.w - w / 2 - 14), y = clamp(want.y, vis.y + h / 2 + 110, vis.y + vis.h - h / 2 - 20);
    c.translate(x, y); c.scale(k, k);
    const col = SPEAKERS[L.who].col;
    c.fillStyle = 'rgba(40,40,60,0.2)'; rr(c, -w / 2 + 3, -h / 2 + 7, w, h, 24); c.fill();
    const dir = tip.y > y ? 1 : -1, ax = clamp(tip.x - x, -w / 2 + 34, w / 2 - 34), tx = clamp(tip.x - x, -w / 2 - 10, w / 2 + 10), ty = clamp(tip.y - y, -h / 2 - 60, h / 2 + 60);
    c.fillStyle = col; rr(c, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 27); c.fill();
    c.beginPath(); c.moveTo(ax - 17, dir * (h / 2)); c.lineTo(tx, ty + dir * 4); c.lineTo(ax + 17, dir * (h / 2)); c.closePath(); c.fill();
    c.fillStyle = '#fff'; rr(c, -w / 2, -h / 2, w, h, 24); c.fill();
    c.beginPath(); c.moveTo(ax - 13, dir * (h / 2 - 1)); c.lineTo(tx, ty); c.lineTo(ax + 13, dir * (h / 2 - 1)); c.closePath(); c.fill();
    // name tag
    c.font = FONT_N; const nm = SPEAKERS[L.who].name, nw = c.measureText(nm).width + 22;
    c.fillStyle = col; rr(c, -w / 2 + 16, -h / 2 - 14, nw, 26, 13); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nm, -w / 2 + 16 + nw / 2, -h / 2 - 0.5);
    c.font = FONT_B; c.fillStyle = C.ink;
    let left = Math.floor((t - L.t0) * TYPE);
    lines.forEach((l, i) => { c.fillText(l.slice(0, Math.max(0, left)).padEnd(l.length, ' '), 0, -h / 2 + 17 + lh / 2 + i * lh); left -= l.length + 1; });
    c.restore();
  }
}

// ── backgrounds ───────────────────────────────────────────────
function sky(c, t, sunX, sunY) {
  const g = c.createLinearGradient(0, -600, 0, 640); g.addColorStop(0, '#ffc79a'); g.addColorStop(0.55, '#ffe2bd'); g.addColorStop(1, '#fff1d6');
  c.fillStyle = g; c.fillRect(-500, -700, 1720, 1400);
  const sg = c.createRadialGradient(sunX, sunY, 10, sunX, sunY, 300); sg.addColorStop(0, 'rgba(255,248,210,0.95)'); sg.addColorStop(1, 'rgba(255,240,200,0)');
  c.fillStyle = sg; c.beginPath(); c.arc(sunX, sunY, 300, 0, 7); c.fill();
  c.fillStyle = '#fff6d6'; c.beginPath(); c.arc(sunX, sunY, 62, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [cx, cy, s] of [[140, 230, 1], [430, 150, 0.8], [700, 260, 0.9], [300, 420, 0.7]]) {
    const x = cx + Math.sin(t * 0.08 + cx) * 20;
    c.beginPath(); c.ellipse(x, cy, 70 * s, 26 * s, 0, 0, 7); c.ellipse(x + 40 * s, cy - 16 * s, 46 * s, 28 * s, 0, 0, 7); c.ellipse(x - 42 * s, cy - 8 * s, 36 * s, 20 * s, 0, 0, 7); c.fill();
  }
  // a pair of birds gliding
  c.strokeStyle = 'rgba(90,70,80,0.55)'; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const bx = ((t * 22 + i * 90) % 1100) - 200, by = 300 + i * 30 + Math.sin(t * 2 + i) * 6, fl = Math.sin(t * 6 + i) * 6;
    c.beginPath(); c.moveTo(bx - 12, by - fl); c.quadraticCurveTo(bx - 5, by - 8, bx, by); c.quadraticCurveTo(bx + 5, by - 8, bx + 12, by - fl); c.stroke();
  }
}
function skyMorning(c, t) {
  const g = c.createLinearGradient(0, -600, 0, 760); g.addColorStop(0, '#9fd8ff'); g.addColorStop(0.6, '#d9f1ff'); g.addColorStop(1, '#fff3da');
  c.fillStyle = g; c.fillRect(-500, -700, 1720, 1500);
  const sg = c.createRadialGradient(170, 470, 10, 170, 470, 260); sg.addColorStop(0, 'rgba(255,250,225,0.95)'); sg.addColorStop(1, 'rgba(255,245,220,0)');
  c.fillStyle = sg; c.beginPath(); c.arc(170, 470, 260, 0, 7); c.fill();
  c.fillStyle = '#fffbea'; c.beginPath(); c.arc(170, 470, 54, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, sc] of [[420, 250, 1], [660, 380, 0.8], [90, 230, 0.7], [520, 520, 0.6]]) {
    const x = cx + Math.sin(t * 0.08 + cx) * 20;
    c.beginPath(); c.ellipse(x, cy, 70 * sc, 26 * sc, 0, 0, 7); c.ellipse(x + 40 * sc, cy - 16 * sc, 46 * sc, 28 * sc, 0, 0, 7); c.ellipse(x - 42 * sc, cy - 8 * sc, 36 * sc, 20 * sc, 0, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(70,80,100,0.5)'; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const bx = ((t * 26 + i * 70) % 1100) - 200, by = 320 + i * 24 + Math.sin(t * 2 + i) * 6, fl = Math.sin(t * 6 + i) * 6;
    c.beginPath(); c.moveTo(bx - 12, by - fl); c.quadraticCurveTo(bx - 5, by - 8, bx, by); c.quadraticCurveTo(bx + 5, by - 8, bx + 12, by - fl); c.stroke();
  }
}
function hills(c, y) {
  c.fillStyle = '#a9db8d';
  c.beginPath(); c.moveTo(-500, y + 40); for (let x = -500; x <= 1220; x += 60) c.lineTo(x, y + Math.sin(x * 0.012) * 26 - 10); c.lineTo(1220, y + 120); c.lineTo(-500, y + 120); c.fill();
  c.fillStyle = '#7fc26c';
  for (let x = -460; x < 1220; x += 70) { const h = 40 + ((x * 37) % 30); c.beginPath(); c.ellipse(x, y + 26, 46, h, 0, Math.PI, 0); c.fill(); }
}
function waterBand(c, t, y0, y1) {
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#8ee9de'); g.addColorStop(1, '#22aec6');
  c.fillStyle = g; c.fillRect(-500, y0, 1720, y1 - y0 + 900);
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = ((i * 157 + t * (18 + (i % 4) * 6)) % 1300) - 300, y = y0 + 18 + ((i * 53) % (y1 - y0 - 20));
    c.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t * 1.3 + i));
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 18 + (i % 3) * 10, y); c.stroke();
  }
  c.globalAlpha = 1;
}
function leafBranch(c, t, x, y) {
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 0.9) * 0.03);
  c.strokeStyle = '#6b4a2e'; c.lineWidth = 12; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-60, -40); c.quadraticCurveTo(120, 20, 280, 70); c.stroke();
  [[40, 0], [90, 20], [140, 30], [190, 48], [240, 60], [70, -16], [160, 8], [220, 30], [110, 50], [200, 84]].forEach(([lx, ly], i) => {
    c.save(); c.translate(lx, ly); c.rotate(0.6 + (i % 3) * 0.5 + Math.sin(t * 1.6 + i) * 0.08);
    c.fillStyle = i % 2 ? '#5fae55' : '#79c466'; c.beginPath(); c.ellipse(26, 0, 30, 13, 0, 0, 7); c.fill();
    c.restore();
  });
  c.restore();
}
function lantern(c, t, x, y) {
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.4) * 0.08);
  c.strokeStyle = '#5c4033'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -200); c.lineTo(0, 0); c.stroke();
  c.fillStyle = '#ff7a4d'; c.beginPath(); c.ellipse(0, 46, 40, 50, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(160,50,20,0.5)'; c.lineWidth = 3;
  for (const k of [-24, 0, 24]) { c.beginPath(); c.ellipse(k * 0.4, 46, Math.abs(k) * 0.9 + 6, 50, 0, 0, 7); c.stroke(); }
  c.fillStyle = '#5c4033'; c.fillRect(-18, -4, 36, 8); c.fillRect(-14, 92, 28, 8);
  c.fillStyle = '#ffcf4a'; c.fillRect(-3, 100, 6, 22);
  c.restore();
}
function plant(c, t, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.32 + Math.sin(t * 1.2 + i) * 0.04;
    c.save(); c.rotate(a + Math.PI / 2); c.fillStyle = i % 2 ? '#4fa24c' : '#6cc25e';
    c.beginPath(); c.ellipse(0, -70, 18, 66, 0, 0, 7); c.fill(); c.restore();
  }
  c.fillStyle = '#d0703f'; c.beginPath(); c.moveTo(-48, -6); c.lineTo(48, -6); c.lineTo(36, 70); c.lineTo(-36, 70); c.closePath(); c.fill();
  c.fillStyle = '#b85c33'; c.fillRect(-52, -14, 104, 16);
  c.restore();
}
function porch(c, t) {
  sky(c, t, 560, 300);
  hills(c, 560);
  waterBand(c, t, 600, 900);
  c.fillStyle = '#a7774c'; c.fillRect(600, 640, 160, 14); for (const px of [612, 660, 708, 748]) c.fillRect(px, 650, 7, 26);
  c.fillStyle = '#6fb45f'; for (const [lx, ly, r] of [[120, 700, 26], [190, 760, 18], [470, 690, 20], [560, 800, 28]]) { c.beginPath(); c.ellipse(lx, ly, r, r * 0.42, 0, 0.3, Math.PI * 2 - 0.1); c.lineTo(lx, ly); c.fill(); }
  c.fillStyle = '#f7a8c4'; c.beginPath(); c.arc(560, 798, 7, 0, 7); c.fill();
  c.fillStyle = C.woodDark; c.fillRect(-500, 880, 1720, 30);
  const bands = [910, 960, 1020, 1090, 1170, 1260, 1360, 1470, 1600, 1760, 1950];
  for (let i = 0; i < bands.length - 1; i++) {
    c.fillStyle = i % 2 ? C.wood : '#cd955d'; c.fillRect(-500, bands[i], 1720, bands[i + 1] - bands[i]);
    c.fillStyle = 'rgba(120,70,30,0.25)'; c.fillRect(-500, bands[i], 1720, 3);
  }
  c.fillStyle = 'rgba(255,240,200,0.18)'; c.fillRect(-500, 910, 1720, 8);
}
function table(c) {
  shadow(c, 300, 1150, 250, 0.25);
  c.fillStyle = '#8f5a2f'; c.fillRect(108, 1036, 20, 112); c.fillRect(472, 1036, 20, 112);
  c.fillStyle = '#c4834a'; poly(c, [P(110, 966), P(490, 966), P(512, 1010), P(88, 1010)]); c.fill();
  c.fillStyle = '#d69a5e'; poly(c, [P(110, 966), P(490, 966), P(496, 976), P(104, 976)]); c.fill();
  c.fillStyle = '#a76a37'; c.fillRect(88, 1010, 424, 30);
}
function stool(c, x, y) {
  shadow(c, x, y + 92, 80, 0.22);
  c.fillStyle = '#8f5a2f'; c.fillRect(x - 46, y, 12, 90); c.fillRect(x + 34, y, 12, 90);
  c.fillStyle = '#b07040'; c.beginPath(); c.ellipse(x, y, 64, 16, 0, 0, 7); c.fill();
}

// pond (side view) with stone steps — a small ghat — leading down to the water
const WL = 985; // water level
function surfaceY(x, t, A) { return WL + A * Math.sin(x * 0.045 - t * 7) + 2.5 * Math.sin(x * 0.02 + t * 1.6); }
function pondSide(c, t, A, morning = false) {
  if (morning) skyMorning(c, t); else sky(c, t, 600, 360);
  c.fillStyle = '#7cc66a'; c.beginPath(); c.moveTo(-500, 760);
  for (let x = -500; x <= 1220; x += 40) c.lineTo(x, 720 - Math.abs(Math.sin(x * 0.02)) * 40 - (x % 80 === 0 ? 14 : 0));
  c.lineTo(1220, 780); c.lineTo(-500, 780); c.fill();
  c.fillStyle = '#4e9e4d'; for (let x = -480; x < 1220; x += 56) { c.beginPath(); c.ellipse(x, 752, 38, 34 + (x % 3) * 6, 0, Math.PI, 0); c.fill(); }
  // a little temple roof peeking through the trees, far away
  c.fillStyle = '#f2b36b'; poly(c, [P(130, 702), P(160, 650), P(190, 702)]); c.fill(); c.fillStyle = '#fff4dc'; c.fillRect(140, 702, 40, 30);
  const g = c.createLinearGradient(0, 760, 0, 1400); g.addColorStop(0, '#a4f0e4'); g.addColorStop(0.35, '#4ccad3'); g.addColorStop(1, '#168fb4');
  c.fillStyle = g; c.fillRect(-500, 760, 1720, 1400);
  c.fillStyle = 'rgba(255,250,220,0.8)';
  for (let i = 0; i < 16; i++) { const y = 780 + i * 13, w = 50 - i * 2.4 + Math.sin(t * 4 + i) * 10; c.globalAlpha = 0.65 - i * 0.035; c.fillRect(600 - w / 2 + Math.sin(t * 3 + i * 2) * 6, y, w, 4); }
  c.globalAlpha = 1;
  c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < 22; i++) { const x = ((i * 211 + t * 22) % 1500) - 400, y = 790 + ((i * 97) % 520); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26, y); c.stroke(); }
  // the little dock the boat sails to
  c.fillStyle = '#8f5a2f'; for (const px of [770, 830, 890]) c.fillRect(px, 960, 12, 120);
  c.fillStyle = 'rgba(143,90,47,0.3)'; for (const px of [770, 830, 890]) c.fillRect(px, 1080, 12, 50);
  c.fillStyle = '#c4834a'; c.fillRect(750, 936, 400, 26); c.fillStyle = '#d69a5e'; c.fillRect(750, 936, 400, 7);
  c.fillStyle = '#6fb45f'; for (const [lx, ly, r] of [[620, 1130, 40], [520, 1230, 30], [760, 1080, 24]]) { c.beginPath(); c.ellipse(lx, ly, r, r * 0.36, 0, 0.3, Math.PI * 2 - 0.1); c.lineTo(lx, ly); c.fill(); }
  c.fillStyle = '#f7a8c4'; c.beginPath(); c.arc(620, 1126, 9, 0, 7); c.fill();
}
function waterFront(c, t, A) {
  c.fillStyle = 'rgba(76,202,211,0.5)'; c.beginPath(); c.moveTo(430, 2000);
  for (let x = 430; x <= 1220; x += 12) c.lineTo(x, surfaceY(x, t, A)); c.lineTo(1220, 2000); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 4; c.beginPath();
  for (let x = 440; x <= 1220; x += 12) { const y = surfaceY(x, t, A); x === 440 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
}
function steps(c, t) {
  const step = (x1, top, face) => {
    c.fillStyle = C.stoneFace; c.fillRect(-500, top, x1 + 500, 1500);
    c.fillStyle = C.stoneTop; c.fillRect(-500, top, x1 + 500, 12);
    c.fillStyle = C.stone; c.fillRect(-500, top + 12, x1 + 500, face);
    c.strokeStyle = C.stoneLine; c.lineWidth = 2;
    for (let x = x1 - 90; x > -500; x -= 110) { c.beginPath(); c.moveTo(x, top + 12); c.lineTo(x, top + 12 + face); c.stroke(); }
    c.fillStyle = 'rgba(120,90,50,0.18)'; c.fillRect(x1 - 6, top, 6, face + 12);
  };
  step(160, 860, 40); step(300, 915, 40); step(440, 970, 1100);
  // moss where the stone meets the water
  c.fillStyle = 'rgba(110,170,90,0.55)'; c.beginPath(); c.ellipse(430, 986, 22, 7, 0, 0, 7); c.fill();
  // offerings and a plant on the upper steps
  plant(c, t, 70, 846, 0.5);
  c.fillStyle = '#c9822a'; c.beginPath(); c.ellipse(230, 904, 20, 10, 0, 0, 7); c.fill();
  const fl = 1 + Math.sin(t * 20) * 0.1;
  const fg = c.createRadialGradient(240, 893, 0, 240, 893, 30); fg.addColorStop(0, 'rgba(255,220,120,0.85)'); fg.addColorStop(1, 'rgba(255,180,80,0)');
  c.fillStyle = fg; c.beginPath(); c.arc(240, 893, 30, 0, 7); c.fill();
  c.fillStyle = '#fff2b0'; c.beginPath(); c.ellipse(240, 895, 4 * fl, 8 * fl, 0, 0, 7); c.fill();
  c.fillStyle = '#d9a03a'; c.beginPath(); c.arc(130, 898, 15, 0, 7); c.fill(); c.fillRect(124, 880, 12, 8);
  for (const [fx, fy] of [[40, 958], [90, 962], [270, 960]]) { c.fillStyle = '#ff9a2e'; c.beginPath(); c.arc(fx, fy, 9, 0, 7); c.fill(); c.fillStyle = '#ffc94d'; c.beginPath(); c.arc(fx, fy, 4, 0, 7); c.fill(); }
}

// ── the paper fold (top-down close-up) ────────────────────────
const FRONT = C.paper, BACKC = C.paperBack;
const reflectBy = (pts, p, fn) => pts.map(q => fn(q, p));
const F1 = (q, p) => P(q.x, q.y * (1 - 2 * p));
const F2L = (q, p) => P(q.x - p * (q.x + q.y), q.y - p * (q.x + q.y));
const F2R = (q, p) => P(q.x - p * (q.x - q.y), q.y + p * (q.x - q.y));
const F3 = (q, p) => P(q.x, q.y - 2 * p * (q.y - 150));
const PS = 0.88, PC = P(360, 790);       // paper scale + centre in the close-up
const FM = { x: 360, y: 760, s: 2.4 };    // Mira, sitting across the table
const HAT = [P(0, 0), P(110, 110), P(150, 110), P(150, 150), P(-150, 150), P(-150, 110), P(-110, 110)];
const BOAT = [P(0, -50), P(75, 70), P(175, 70), P(115, 140), P(-115, 140), P(-175, 70), P(-75, 70)];
const paperRot = (t) => Math.PI * ease(t, 15.25, 15.6) + Math.PI * ease(t, 17.4, 19.1, out);

function flap(c, pts, p, from = FRONT, to = BACKC) {
  c.save(); c.fillStyle = `rgba(80,50,20,${0.16 * Math.sin(p * Math.PI)})`;
  poly(c, pts.map(q => P(q.x + 6, q.y + 8))); c.fill(); c.restore();
  poly(c, pts); c.fillStyle = p < 0.5 ? from : to; c.fill();
  c.strokeStyle = C.paperLine; c.lineWidth = 2; c.stroke();
}
function paperFold(c, t) {
  const f1 = ease(t, 10.6, 12.0), f2l = ease(t, 12.5, 13.7), f2r = ease(t, 14.0, 15.2), f3 = ease(t, 15.65, 16.9), m = ease(t, 17.4, 19.1, out);
  c.save(); c.translate(PC.x, PC.y);
  const pop = t > 19.1 ? 1 + Math.sin(seg(t, 19.1, 19.6) * Math.PI) * 0.1 : 1;
  c.rotate(paperRot(t)); c.scale(pop * PS, pop * PS);
  c.fillStyle = 'rgba(80,50,20,0.15)';
  if (m > 0) {
    const V = HAT.map((h, i) => mix(h, BOAT[i], m));
    c.save(); poly(c, V.map(q => P(q.x + 8, q.y + 10))); c.fill(); c.restore();
    const sail = [V[0], V[1], V[6]], hull = [V[5], V[2], V[3], V[4]];
    poly(c, sail); c.fillStyle = '#ffffff'; c.fill();
    poly(c, [V[0], V[1], P(0, V[1].y)]); c.fillStyle = 'rgba(120,90,50,0.12)'; c.fill();
    poly(c, hull); c.fillStyle = m > 0.5 ? '#f6eedd' : FRONT; c.fill();
    poly(c, [P(0, V[2].y), V[2], V[3], P(0, V[3].y)]); c.fillStyle = 'rgba(120,90,50,0.12)'; c.fill();
    c.strokeStyle = C.paperLine; c.lineWidth = 2.5; c.beginPath(); c.moveTo(V[5].x, V[5].y); c.lineTo(V[2].x, V[2].y); c.moveTo(V[0].x, V[0].y); c.lineTo(0, V[3].y); c.stroke();
    c.restore(); return;
  }
  const base = [P(-150, 0), P(150, 0), P(150, 190), P(-150, 190)];
  if (f1 < 1) {
    poly(c, (f1 === 0 ? [P(-150, -190), P(150, -190), P(150, 190), P(-150, 190)] : base).map(q => P(q.x + 7, q.y + 9))); c.fill();
    poly(c, base); c.fillStyle = FRONT; c.fill();
    if (f1 === 0) { poly(c, [P(-150, -190), P(150, -190), P(150, 190), P(-150, 190)]); c.fill(); c.strokeStyle = C.paperLine; c.lineWidth = 2; c.stroke(); }
    else flap(c, reflectBy([P(-150, -190), P(150, -190), P(150, 0), P(-150, 0)], f1, F1), f1);
    c.restore(); return;
  }
  poly(c, base.map(q => P(q.x + 7, q.y + 9))); c.fill();
  poly(c, base); c.fillStyle = BACKC; c.fill(); c.strokeStyle = C.paperLine; c.lineWidth = 2; c.stroke();
  if (f3 < 1) {
    if (f2l > 0) { poly(c, [P(-150, 0), P(0, 0), P(-150, 150)]); c.fillStyle = 'rgba(120,90,50,0.14)'; c.fill(); }
    if (f2r > 0) { poly(c, [P(150, 0), P(0, 0), P(150, 150)]); c.fillStyle = 'rgba(120,90,50,0.14)'; c.fill(); }
    if (f2l > 0) flap(c, reflectBy([P(-150, 0), P(0, 0), P(-150, 150)], f2l, F2L), f2l, BACKC, FRONT);
    if (f2r > 0) flap(c, reflectBy([P(150, 0), P(0, 0), P(150, 150)], f2r, F2R), f2r, BACKC, FRONT);
    if (f3 > 0) { poly(c, [P(-150, 150), P(150, 150), P(150, 190), P(-150, 190)]); c.fillStyle = 'rgba(120,90,50,0.12)'; c.fill(); flap(c, reflectBy([P(-150, 150), P(150, 150), P(150, 190), P(-150, 190)], f3, F3), f3, BACKC, FRONT); }
  } else {
    poly(c, HAT); c.fillStyle = FRONT; c.fill(); c.strokeStyle = C.paperLine; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 110); c.moveTo(-150, 110); c.lineTo(150, 110); c.stroke();
  }
  c.restore();
}
// Mira's hands in the close-up, in paper units relative to the paper centre (screen orientation)
function foldHands(t) {
  const rest = [P(-150, -238), P(150, -238)];
  const L = keys(t, [[9.8, rest[0]], [10.4, P(-150, -190)], [10.6, P(-150, -190)], [11.3, P(-150, -10)], [11.55, P(-130, -24)], [12.0, P(-40, -10)], [12.3, P(-150, -30)],
    [12.5, P(-150, -4)], [13.1, P(-95, 48)], [13.35, P(-70, 40)], [13.7, P(-30, 18)], [14.1, rest[0]], [15.45, rest[0]], [15.6, P(-130, -195)], [16.9, P(-130, -110)],
    [17.2, P(-120, -150)], [17.6, rest[0]], [19.2, rest[0]], [19.45, P(-22, -215)], [19.7, P(-60, -230)], [19.95, P(-22, -215)], [20.4, rest[0]]]);
  const R = keys(t, [[9.8, rest[1]], [10.4, P(150, -190)], [10.6, P(150, -190)], [11.3, P(150, -10)], [11.55, P(130, -24)], [12.0, P(40, -10)], [12.35, rest[1]],
    [13.8, rest[1]], [14.0, P(150, -4)], [14.6, P(95, 48)], [14.85, P(70, 40)], [15.2, P(10, -30)], [15.55, P(10, -30)], [15.65, P(130, -195)], [16.9, P(130, -110)],
    [17.2, P(120, -150)], [17.6, rest[1]], [19.2, rest[1]], [19.45, P(22, -215)], [19.7, P(60, -230)], [19.95, P(22, -215)], [20.4, rest[1]]]);
  return [L, R].map(h => toLocal(FM, P(PC.x + h.x * PS, PC.y + h.y * PS)));
}
function foldBackdrop(c, t) {
  const g = c.createLinearGradient(0, -600, 0, 600); g.addColorStop(0, '#ffd7ad'); g.addColorStop(0.7, '#ffe9cf'); g.addColorStop(1, '#bfe9df');
  c.fillStyle = g; c.fillRect(-500, -700, 1720, 1300);
  for (let i = 0; i < 12; i++) { // soft out-of-focus bokeh behind her
    const x = (i * 137) % 900 - 90 + Math.sin(t * 0.3 + i) * 10, y = 60 + (i * 89) % 480, r = 30 + (i * 23) % 50;
    c.fillStyle = `rgba(255,255,255,${0.18 + (i % 3) * 0.06})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
}
function foldTable(c) {
  c.fillStyle = '#cf9258'; c.fillRect(-500, 580, 1720, 1800);
  for (let i = 0; i < 18; i++) {
    const y = 600 + i * 84;
    c.fillStyle = i % 2 ? 'rgba(120,70,30,0.08)' : 'rgba(255,230,190,0.06)'; c.fillRect(-500, y, 1720, 84);
    c.fillStyle = 'rgba(110,60,25,0.2)'; c.fillRect(-500, y, 1720, 3);
  }
  c.fillStyle = '#e2ac72'; c.fillRect(-500, 576, 1720, 12);
  c.fillStyle = 'rgba(80,40,10,0.25)'; c.fillRect(-500, 588, 1720, 10);
  const v = c.createRadialGradient(360, 800, 300, 360, 800, 900); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(60,30,10,0.3)');
  c.fillStyle = v; c.fillRect(-500, 580, 1720, 1800);
}

// ── the film ──────────────────────────────────────────────────
function scenePorch(c, t) {
  porch(c, t);
  leafBranch(c, t, -60, 330);
  lantern(c, t, 600, 360);
  plant(c, t, 40, 880);
  stool(c, 590, 1070);
  const sip = ease(t, 2.0, 2.7) - ease(t, 3.4, 4.1);
  const offer = ease(t, 6.8, 7.8) - ease(t, 8.5, 9.4);
  const clap = t > 22.2 && t < 24.8 ? Math.abs(Math.sin((t - 22.2) * 9)) : 0;
  const cupHand = mix(P(26, -70), P(6, -142), sip);
  let naniL = mix(P(-26, -64), P(-170, -100), offer), naniR = cupHand;
  if (t > 21) { naniL = P(-18 - clap * 34, -118); naniR = P(18 + clap * 34, -118); }
  drawNani(c, {
    x: 600, y: 1052, s: 0.95, lap: true, tilt: t > 21 ? Math.sin(t * 3) * 0.04 : -0.05 * offer + Math.sin(t * 0.9) * 0.02,
    hands: [naniL, naniR],
    face: { eyes: sip > 0.3 ? 'closed' : t > 7 && t < 9.4 ? 'open' : 'happy', mouth: t > 21 && t < 25 ? 'grin' : 'smile', look: P(-1, 0) },
    hold: (cc) => {
      if (t < 21) teaCup(cc, cupHand.x, cupHand.y - 8, sip < 0.2 ? t : null);
      if (t > 6.8 && t < 8.6) sheet(cc, naniL.x - 10, naniL.y - 26, 0.9, -0.2);
    },
  }, t);
  let m;
  if (t < 21) {
    const frantic = t > 1.5 && t < 5.0, crossed = t >= 5.4 && t < 6.9, toNani = t >= 6.9;
    const j = (a) => Math.sin(t * a);
    const hands = frantic ? [P(-46 + j(23) * 16, -70 + j(19) * 12), P(46 + j(27) * 16, -72 + j(21) * 12)]
      : t >= 5.0 && t < 5.4 ? [P(-12, -84), P(12, -84)]
      : crossed ? [P(28, -78), P(-28, -86)]
      : toNani ? [P(-40, -64), mix(P(40, -66), P(118, -96), ease(t, 7.9, 8.5) - ease(t, 8.7, 9.3))] : [P(-44, -60), P(44, -60)];
    m = {
      x: 290, y: 1032, hands, tilt: crossed ? -0.1 : toNani ? 0.06 * ease(t, 6.9, 7.4) : frantic ? j(9) * 0.04 : 0,
      sweat: frantic && t > 3,
      face: frantic ? { eyes: 'wide', brows: 'angry', mouth: t > 3.2 ? 'grit' : 'tongue', look: P(0, 1) }
        : t < 5.4 && t >= 5.0 ? { eyes: 'closed', brows: 'angry', mouth: 'grit' }
        : crossed ? { eyes: 'open', brows: 'angry', mouth: 'frown', look: P(-1, 0) }
        : toNani ? { eyes: 'open', brows: t > 8.6 ? 'neutral' : 'up', mouth: t > 8.6 ? 'smile' : 'o', look: P(1, -0.2) }
        : { eyes: 'open', mouth: 'smile', look: P(0, 1) },
      hold: (cc) => { if (t > 8.6 && t < 10) sheet(cc, 110, -110, 0.9, 0.1); },
    };
  } else {
    const lift = ease(t, 21.5, 22.3, back);
    const hop = t > 22.4 && t < 24.0 ? Math.abs(Math.sin((t - 22.4) / 0.8 * Math.PI)) * 70 : 0;
    const land = t > 22.4 && t < 24.2 ? Math.max(0, 1 - Math.abs(Math.sin((t - 22.4) / 0.8 * Math.PI)) * 6) : 0;
    const up = lift * (1 - ease(t, 25.6, 26.6));
    m = {
      x: 290, y: 1032 - up * 40, jump: hop, legs: 'stand', sy: 1 - land * 0.06 + (hop > 30 ? 0.04 : 0), sx: 1 + land * 0.05,
      armsUp: up > 0.4, hairKick: hop / 120,
      hands: [mix(P(-44, -60), P(-46, -300), up), mix(P(44, -60), P(46, -300), up)],
      face: { eyes: 'happy', brows: 'up', mouth: 'grin' },
      hold: (cc) => sideBoat(cc, 0, lerp(-90, -320, up), 0.42, Math.sin(t * 5) * 0.06 * up),
    };
  }
  drawMira(c, m, t);
  table(c);
  if (t < 5.0) {
    if (t > 1.5) {
      const j = (a, b) => Math.sin(t * a + b) * 10;
      c.fillStyle = '#7fbcff'; poly(c, [P(250 + j(31, 0), 960 + j(23, 1) * 0.4), P(340 + j(27, 2), 952 + j(29, 3) * 0.4), P(352 + j(25, 4), 984), P(240 + j(33, 5), 990)]); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 4; c.lineCap = 'round';
      for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; c.beginPath(); c.arc(296, 960, 90 + k * 12, a, a + 0.5); c.stroke(); }
    } else { c.fillStyle = '#7fbcff'; poly(c, [P(250, 962), P(340, 956), P(350, 984), P(242, 988)]); c.fill(); }
  } else if (t < 21) {
    const roll = ease(t, 5.4, 6.4, out), bounce = Math.abs(Math.sin(seg(t, 5.0, 6.0) * Math.PI * 2)) * 34 * (1 - seg(t, 5.0, 6.0));
    crumpled(c, lerp(296, 190, roll), 958 - bounce, 30, -roll * 4);
  }
  if (t > 5.0 && t < 5.8) {
    const k = seg(t, 5.0, 5.8);
    c.fillStyle = `rgba(250,246,236,${0.9 * (1 - k)})`;
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; c.beginPath(); c.arc(296 + Math.cos(a) * 60 * out(k), 950 + Math.sin(a) * 30 * out(k), 26 * (1 - k * 0.5), 0, 7); c.fill(); }
  }
  if (t > 5.4 && t < 6.9) {
    c.strokeStyle = C.ink; c.lineWidth = 4; c.lineCap = 'round'; c.globalAlpha = Math.min(1, seg(t, 5.4, 5.6), 1 - seg(t, 6.6, 6.9));
    c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i * 0.9 + t * 8, r = 16 + (i % 5) * 3; const x = 240 + Math.cos(a) * r + i * 1.6, y = 760 + Math.sin(a) * r * 0.6; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    c.globalAlpha = 1;
  }
}

function sceneFold(c, t) {
  foldBackdrop(c, t);
  // Mira, across the table: calm breaths, focus, then wonder
  const breathe = Math.sin(t * 1.6) * 0.012;
  const face = t < 10.6 ? (t > 10.0 ? { eyes: 'closed', mouth: 'puff', brows: 'neutral' } : { eyes: 'open', mouth: 'smile', look: P(0, 1) })
    : t < 13.8 ? { eyes: 'open', mouth: 'tongue', look: P(0, 1) }
    : t < 14.05 ? { eyes: 'closed', mouth: 'smile' }
    : t < 15.25 ? { eyes: 'open', mouth: 'tongue', look: P(0.3, 1) }
    : t < 15.6 ? { eyes: 'wide', mouth: 'smile', brows: 'up', look: P(0, 1) }
    : t < 17.0 ? { eyes: 'open', mouth: 'tongue', look: P(0, 1) }
    : t < 17.4 ? { eyes: 'open', mouth: 'smile', look: P(0, 1) }
    : t < 19.1 ? { eyes: 'wide', mouth: 'o', brows: 'up', look: P(0, 1) }
    : { eyes: 'happy', mouth: 'grin', brows: 'up' };
  const mira = { ...FM, sy: 1 + breathe, sx: 1 - breathe * 0.5, hands: foldHands(t), face, tilt: Math.sin(t * 0.7) * 0.03 };
  drawMira(c, { ...mira, part: 'body' }, t);
  foldTable(c);
  crumpled(c, 625, 1080, 46, 0.4);
  paperFold(c, t);
  for (const [t0, a, b] of [[12.0, P(-150, 0), P(150, 0)], [13.7, P(0, 0), P(-150, 150)], [15.2, P(0, 0), P(150, 150)], [16.9, P(-150, 150), P(150, 150)]]) {
    const k = seg(t, t0, t0 + 0.45); if (k <= 0 || k >= 1) continue;
    const r = paperRot(t), p = mix(a, b, k), q = P(p.x * Math.cos(r) - p.y * Math.sin(r), p.x * Math.sin(r) + p.y * Math.cos(r));
    const x = PC.x + q.x * PS, y = PC.y + q.y * PS;
    const g = c.createRadialGradient(x, y, 0, x, y, 46); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 46, 0, 7); c.fill();
  }
  drawMira(c, { ...mira, part: 'arms' }, t);
}

function scenePond(c, t, S) {
  const chaos = t > 30.7 && t < 34 ? seg(t, 30.7, 31.0) * (1 - seg(t, 32.8, 34)) : 0;
  const A = 3 + chaos * 20;
  pondSide(c, t, A);
  for (const r of S.ripples) {
    const age = t - r.t0; if (age < 0 || age > (r.big ? 1.4 : 2.6)) continue;
    const life = r.big ? 1.4 : 2.6, sp = r.big ? 230 : 150;
    for (let k = 0; k < 3; k++) {
      const rad = age * sp - k * 22; if (rad <= 0) continue;
      c.strokeStyle = `rgba(255,255,255,${(1 - age / life) * (0.9 - k * 0.25)})`; c.lineWidth = 4 - k;
      c.beginPath(); c.ellipse(r.x, WL + 3, rad, rad * 0.24, 0, 0, 7); c.stroke();
    }
  }
  // the boat
  const bx = keys(t, [[29.0, 472], [29.6, 495], [30.0, 505], [30.9, 492], [31.6, 518], [32.4, 490], [33.5, 505], [37.2, 507], [38.9, 615], [41.0, 615], [42.0, 650], [43.3, 650], [44.4, 672], [44.6, 666], [45.0, 670]]);
  const boatTilt = t > 30.7 && t < 34.4 ? Math.sin(t * 9) * 0.3 * chaos + (t > 32.4 ? Math.sin(seg(t, 32.4, 34.4) * Math.PI) * 0.5 * Math.exp(-seg(t, 32.6, 34.4) * 2.6) : 0)
    : Math.sin(t * 2.2) * 0.04 + (t > 37.2 && t < 38.9 ? -0.08 * Math.sin(seg(t, 37.2, 38.9) * Math.PI) : 0);
  if (t >= 28.9) sideBoat(c, bx, surfaceY(bx, t, A) - 15, 0.45, boatTilt);
  waterFront(c, t, A);
  steps(c, t);
  // ── Nani walks down to the water's edge and stands beside Mira
  const nIn = ease(t, 33.0, 34.3, (x) => x);
  const NX = lerp(-200, 315, nIn), NY = 970 - 0.9 * 172;
  const naniO = { x: NX, y: NY - (nIn > 0 && nIn < 1 ? Math.abs(Math.sin(nIn * Math.PI * 5)) * 6 : 0), s: 0.9, stand: true, walk: nIn < 1 ? nIn * Math.PI * 5 : 0 };
  const lift = ease(t, 35.9, 36.3) - ease(t, 37.0, 37.7), comfort = ease(t, 45.0, 45.8);
  if (nIn > 0) {
    shadow(c, NX, 972, 62);
    drawNani(c, {
      ...naniO, tilt: (t > 38.6 && t < 39.4 ? Math.sin((t - 38.6) * 9) * 0.06 : 0) + comfort * 0.06,
      hands: [P(-34, -60), comfort > 0 ? mix(P(34, -60), P(56, 34), comfort) : mix(P(34, -60), P(178, -150), lift)],
      face: { eyes: t > 36.2 && t < 37.6 ? 'closed' : 'happy', mouth: 'smile' },
    }, t);
  }
  // ── Mira kneels on the lowest step
  const MO = { x: 395, y: 944, s: 0.9 };
  const place = ease(t, 28.1, 28.9), tapA = ease(t, 39.4, 39.8) - ease(t, 40.3, 40.8), tapB = ease(t, 41.4, 41.8) - ease(t, 42.3, 42.8);
  const thr = (t0) => { const w = ease(t, t0 - 0.35, t0 - 0.05), f = ease(t, t0 - 0.05, t0 + 0.12, out), r = ease(t, t0 + 0.2, t0 + 0.5); return { w, f, r }; };
  let hands, face, lean = 0, tilt = 0, holdPebble = false;
  if (t < 28.0) { hands = [P(40, -150), P(70, -146)]; face = { eyes: 'wide', brows: 'up', mouth: 'smile', look: P(1, -0.5) }; }
  else if (t < 29.2) { lean = 0.38 * place; const w = toLocal({ ...MO, lean }, P(468, 958)); hands = [mix(P(40, -150), P(w.x - 30, w.y - 6), place), mix(P(70, -146), w, place)]; face = { eyes: 'open', brows: 'up', mouth: 'tongue', look: P(1, 0.6) }; lean = 0.38 * (place - ease(t, 28.95, 29.3)); }
  else if (t < 30.0) { hands = [P(-40, -60), P(46, -60)]; face = { eyes: 'open', brows: t > 29.6 ? 'angry' : 'neutral', mouth: 'flat', look: P(1, 0.5) }; }
  else if (t < 32.4) {
    const ts = [30.3, 31.1, 31.9].map(thr), cur = ts.find(x => x.w > 0 && x.r < 1) || ts[2];
    const wind = P(-34, -205), fling = P(96, -160), rest = P(46, -60);
    const R = cur.f > 0 ? mix(fling, rest, cur.r) : mix(rest, wind, cur.w);
    hands = [P(-46, -66), R]; tilt = (cur.f > 0 ? 0.08 : -0.06) * (1 - cur.r); holdPebble = cur.w > 0 && cur.f === 0;
    face = { eyes: 'wide', brows: 'angry', mouth: 'grit', look: P(1, 0.3) };
  } else if (t < 33.6) { hands = [P(-30, -150), P(30, -150)]; face = { eyes: 'wide', brows: 'worried', mouth: 'o', look: P(1, 0.4) }; }
  else if (t < 38.6) { hands = [P(-40, -60), P(46, -60)]; face = { eyes: 'open', brows: t > 37.2 ? 'up' : 'worried', mouth: t > 37.2 ? 'o' : 'frown', look: t < 36.6 ? P(-1, -0.6) : P(1, 0.5) }; }
  else {
    hands = [P(-40, -60), mix(P(46, -60), P(115, -70), Math.max(tapA, tapB))];
    face = t < 39.3 ? { eyes: 'open', brows: 'up', mouth: 'smile', look: P(-1, -0.5) }
      : t < 44.4 ? { eyes: 'open', brows: 'neutral', mouth: 'tongue', look: P(1, 0.5) }
      : { eyes: 'happy', brows: 'up', mouth: 'grin' };
    tilt = -0.1 * comfort;
  }
  shadow(c, MO.x, 973, 64);
  drawMira(c, { ...MO, lean, legs: 'kneel', tilt, hands, face, sweat: t > 30 && t < 32.4,
    hold: (cc) => { if (t < 28.9) sideBoat(cc, hands[1].x, hands[1].y + 12, 0.5, 0); if (holdPebble) { const R = hands[1]; cc.fillStyle = '#9a9086'; cc.beginPath(); cc.ellipse(R.x, R.y - 12, 11, 9, 0, 0, 7); cc.fill(); } },
  }, t);
  // pebbles in flight, falling drops
  for (const pb of S.pebbles) {
    const k = (t - pb.t0) / 0.45; if (k < 0 || k > 1) continue;
    const x = lerp(pb.x0, pb.x1, k), y = lerp(pb.y0, WL, k) - Math.sin(k * Math.PI) * 90;
    c.fillStyle = '#9a9086'; c.beginPath(); c.ellipse(x, y, 11, 9, k * 6, 0, 7); c.fill();
  }
  for (const d of S.drops) {
    const dt = t - d.t0; if (dt < 0) continue; const y = d.y + 650 * dt * dt; if (y > WL) continue;
    c.fillStyle = '#d8f6ff'; c.beginPath(); c.moveTo(d.x, y - 12); c.quadraticCurveTo(d.x + 7, y + 2, d.x, y + 6); c.quadraticCurveTo(d.x - 7, y + 2, d.x, y - 12); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(d.x - 2, y - 1, 2, 0, 7); c.fill();
  }
}
const naniHandWorld = () => toWorld({ x: 315, y: 970 - 0.9 * 172, s: 0.9 }, P(178, -150));
const miraHandWorld = () => toWorld({ x: 395, y: 944, s: 0.9 }, P(115, -70));
const dropLand = (y0) => Math.sqrt((WL - y0) / 650);

// ── particles & sound effect cues ─────────────────────────────
function makeFX() { return { parts: [], fired: new Set(), ripples: [], pebbles: [], drops: [], topRipples: [], topA: -Math.PI / 2 }; }
function spawn(S, n, f) { for (let i = 0; i < n; i++) S.parts.push(f(i)); }
function cue(S, id, t, at, fn) { if (t >= at && !S.fired.has(id)) { S.fired.add(id); fn(); } }
function sparkBurst(S, x, y, n, t) {
  spawn(S, n, () => { const a = Math.random() * 6.28, v = 120 + Math.random() * 260; return { k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, t0: t, life: 0.9 + Math.random() * 0.6, r: 8 + Math.random() * 10, col: ['#ffd23f', '#ff7aa8', '#7fd6ff', '#ffffff'][(Math.random() * 4) | 0] }; });
}
function splash(S, x, y, n, t, power = 1) {
  spawn(S, n, () => { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = (220 + Math.random() * 320) * power; return { k: 'drop', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: t, life: 0.8, r: 5 + Math.random() * 7 }; });
}
function runCues(S, t, au) {
  const A = au && au.ctx && au.sfxOn ? au : null;
  const note = (m, v = 0.12, d = 1.6) => A && A.bell(440 * Math.pow(2, (m - 69) / 12), 0, v, null, d);
  for (let i = 0; i < 12; i++) cue(S, 'rustle' + i, t, 1.6 + i * 0.28, () => crinkle(A, 0.05));
  cue(S, 'crumple', t, 5.0, () => { crinkle(A, 0.22, 0.35); A && A.bump(160); });
  [[11.3, 72], [13.1, 74], [14.6, 76], [16.3, 79]].forEach(([at, m], i) => cue(S, 'fold' + i, t, at, () => { note(m, 0.1); crinkle(A, 0.04, 0.12); }));
  cue(S, 'spin', t, 15.3, () => crinkle(A, 0.05, 0.25));
  cue(S, 'pop', t, 19.1, () => sparkBurst(S, PC.x, PC.y + 40, 28, t));
  cue(S, 'joy1', t, 22.3, () => sparkBurst(S, 290, 700, 18, t));
  cue(S, 'joy2', t, 23.1, () => sparkBurst(S, 290, 650, 14, t));
  cue(S, 'place', t, 28.9, () => { splash(S, 470, WL, 6, t, 0.4); A && A.drop(0.1, 0.5); });
  [[30.3, 590], [31.1, 645], [31.9, 575]].forEach(([at, x1], i) => {
    cue(S, 'throw' + i, t, at, () => { const h = toWorld({ x: 395, y: 944, s: 0.9 }, P(96, -160)); S.pebbles.push({ t0: t, x0: h.x, y0: h.y, x1 }); A && A.bell(900, 0, 0.02, null, 0.15); });
    cue(S, 'plop' + i, t, at + 0.45, () => { splash(S, x1, WL, 18, t, 1.1); S.ripples.push({ x: x1, t0: t, big: true }); A && A.drop(0.4, 1.4); A && A.bump(120); });
  });
  const nh = naniHandWorld(), mh = miraHandWorld();
  cue(S, 'naniDrop', t, 36.3, () => { S.drops.push({ x: nh.x + 4, y: nh.y + 6, t0: t }); note(93, 0.03, 0.5); });
  cue(S, 'naniLand', t, 36.3 + dropLand(nh.y + 6), () => { S.ripples.push({ x: nh.x + 4, t0: t }); splash(S, nh.x + 4, WL, 5, t, 0.35); A && A.drop(0, 0.5); });
  [[39.9, 'a'], [41.9, 'b']].forEach(([at, id]) => {
    cue(S, 'mDrop' + id, t, at, () => { S.drops.push({ x: mh.x + 4, y: mh.y + 6, t0: t }); note(91, 0.03, 0.5); });
    cue(S, 'mLand' + id, t, at + dropLand(mh.y + 6), () => { S.ripples.push({ x: mh.x + 4, t0: t }); splash(S, mh.x + 4, WL, 5, t, 0.35); A && A.drop(0.2, 0.5); });
  });
  cue(S, 'dock', t, 44.4, () => { sparkBurst(S, 744, 930, 16, t); A && A.bump(70); });
}
function crinkle(A, vol = 0.06, dur = 0.12) {
  if (!A) return;
  const c = A.ctx, t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  n.buffer = A.noise; f.type = 'highpass'; f.frequency.value = 2400;
  g.gain.setValueAtTime(0.0001, t);
  for (let k = 0; k < 4; k++) { const s = t + k * dur / 4; g.gain.setValueAtTime(vol * (0.5 + Math.random()), s); g.gain.exponentialRampToValueAtTime(0.0001, s + dur / 5); }
  n.connect(f); f.connect(g); g.connect(A.sfx); n.start(t, Math.random()); n.stop(t + dur + 0.05);
}
function drawParts(c, S, t, dt) {
  for (let i = S.parts.length - 1; i >= 0; i--) {
    const p = S.parts[i], age = t - p.t0; if (age > p.life) { S.parts.splice(i, 1); continue; }
    const k = age / p.life;
    if (p.k === 'drop') { p.vy += 1300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.fillStyle = `rgba(235,250,255,${1 - k})`; c.beginPath(); c.arc(p.x, p.y, p.r * (1 - k * 0.4), 0, 7); c.fill(); }
    else { p.vx *= 0.96; p.vy = p.vy * 0.96 + 30 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.fillStyle = p.col; c.globalAlpha = 1 - k; star4(c, p.x, p.y, p.r * (1 - k * 0.5), age * 3); c.globalAlpha = 1; }
  }
}
function petals(c, t) {
  for (let i = 0; i < 9; i++) {
    const ph = (t * 0.06 + i * 0.137) % 1, x = ((i * 271) % 900) - 90 + Math.sin(t * 0.8 + i) * 40 + ph * 160, y = -60 + ph * 1400;
    c.save(); c.translate(x, y); c.rotate(t * (0.6 + i * 0.1) + i);
    c.fillStyle = i % 3 ? 'rgba(255,170,195,0.85)' : 'rgba(255,255,255,0.85)'; c.beginPath(); c.ellipse(0, 0, 9, 5, 0, 0, 7); c.fill(); c.restore();
  }
}


// ══ Film 1: "The First Fold" (opening) ══════════════════════════
function firstScore(at, I) {
  at(0.3, (w) => I.pad([60, 64, 67, 71], w, 1.6, 0.03, 0.4));
  [76, 79, 81].forEach((m, i) => at(0.5 + i * 0.3, (w) => I.box(m, w, 0.04)));
  const hurry = [72, 74, 76, 79, 76, 74, 72, 74];
  for (let i = 0, x = 1.5; x < 4.95; i++, x += 0.15) { const st = x > 3.3 ? 2 : 0, m = hurry[i % 8] + st; at(x, (w) => I.marimba(m, w, 0.045)); }
  for (let i = 0, x = 1.5; x < 4.95; i++, x += 0.6) { const m = i % 2 ? 43 : 48; at(x, (w) => I.pluck(m, w)); }
  for (let x = 1.65; x < 4.95; x += 0.3) at(x, (w) => I.wood(w));
  at(5.0, (w) => I.pluck(36, w, 0.1));
  [[62, 0.24], [61, 0.24], [60, 0.24], [59, 0.8]].forEach(([m, d], i) => at(5.12 + i * 0.26, (w) => I.wah(m, w, d)));
  at(6.2, (w) => I.pluck(45, w, 0.05)); at(6.6, (w) => I.pluck(44, w, 0.05));
  at(7.0, (w) => I.pad([53, 57, 60, 64], w, 2.8, 0.035));
  [72, 69, 67, 69, 72].forEach((m, i) => at(7.4 + i * 0.42, (w) => I.box(m, w, 0.035)));
  at(9.9, (w) => I.pad([48, 55, 62, 64], w, 3.9, 0.04, 1.6));
  at(13.8, (w) => I.pad([45, 52, 60, 64], w, 3.6, 0.04, 1.4));
  [10.5, 12.3, 14.1, 15.9].forEach((x, i) => at(x, (w) => I.box([79, 81, 84, 81][i], w, 0.025)));
  at(17.4, (w) => I.pad([41, 48, 57, 64], w, 2.0, 0.04, 0.6));
  for (let i = 0; i < 14; i++) { const m = [72, 76, 79, 83][i % 4] + (i > 7 ? 12 : 0), v = 0.025 + i * 0.0015; at(17.4 + i * (1.6 / 14) * (1 - i * 0.03), (w) => I.box(m, w, v)); }
  at(19.1, (w) => { I.shimmer(w, 79, 9, 0.5, 0.035); I.pad([48, 55, 64, 67], w, 2.2, 0.04, 0.05); });
  [72, 76, 79, 76, 77, 81, 84, 81, 79, 83, 86, 83, 84, 79, 76, 72].forEach((m, i) => at(21.7 + i * 0.25, (w) => I.marimba(m, w, 0.055)));
  [48, 53, 55, 48].forEach((m, i) => at(21.7 + i, (w) => I.pluck(m, w, 0.08)));
  for (let k = 0; 22.2 + k * Math.PI / 9 < 24.8; k++) at(22.2 + k * Math.PI / 9, (w) => I.clap(w));
  [79, 76, 72].forEach((m, i) => at(25.9 + i * 0.4, (w) => I.box(m, w, 0.035)));
  at(27.6, (w) => I.pad([53, 60, 64, 69], w, 2.4, 0.035));
  at(28.0, (w) => I.box(76, w)); at(28.4, (w) => I.box(81, w));
  for (let x = 29.3; x < 30.0; x += 0.18) at(x, (w) => I.wood(w, 0.035));
  at(30.0, (w) => I.trem(45, w, 1.3)); at(31.3, (w) => I.trem(46, w, 1.3));
  [30.3, 31.1, 31.9].forEach((x) => at(x, (w) => I.pluck(41, w, 0.08)));
  at(32.5, (w) => I.pad([59, 60], w, 1.4, 0.03, 0.2));
  at(32.6, (w) => I.box(71, w, 0.04)); at(32.9, (w) => I.box(70, w, 0.04));
  at(33.9, (w) => I.pad([57, 60, 64], w, 2.6, 0.035, 0.8));
  [72, 69, 67].forEach((m, i) => at(34.3 + i * 0.45, (w) => I.box(m, w, 0.03)));
  at(36.95, (w) => { I.shimmer(w, 84, 9, 1.0, 0.03); I.pad([53, 57, 60, 65], w, 2.2, 0.035, 0.5); });
  [69, 72, 74, 76, 79, 76, 74, 72, 74, 76, 79, 81, 79, 76, 79, 84].forEach((m, i) => at(39.0 + i * 0.55, (w) => I.box(m, w, 0.035)));
  [[39.0, [53, 57, 60]], [41.2, [48, 55, 64]], [43.4, [43, 55, 62]]].forEach(([x, ms]) => at(x, (w) => I.pad(ms, w, 2.2, 0.03, 0.7)));
  at(44.4, (w) => I.shimmer(w, 88, 7, 0.7, 0.025));
  at(45.8, (w) => { I.pad([48, 55, 64, 67, 72], w, 3.8, 0.04, 0.9); I.box(72, w + 0.2, 0.04); I.box(79, w + 0.5, 0.035); I.box(84, w + 0.9, 0.03); });
}
const tri = (x, a, m, b) => (x < a || x > b ? 0 : x < m ? seg(x, a, m) : 1 - seg(x, m, b));

// ══ Film 2: "The Stone in the Way" (before Chapter 2: Stones) ═════
// Mira keeps pushing her boat into a rock. Nani shows her a leaf that simply flows around it.
const STONE_TAPS = [1.2, 2.0, 2.6, 3.1];
const STONES_LINES = [
  { who: 'mira', t0: 3.4, t1: 5.5, text: 'Move, rock! MOVE!', mood: 'angry', x: 470, y: 600, tx: 410, ty: 705 },
  { who: 'nani', t0: 6.4, t1: 8.9, text: 'The water never fights the stone, Mira.', mood: 'calm', x: 270, y: 545, tx: 232, ty: 585 },
  { who: 'mira', t0: 19.6, t1: 21.5, text: 'Around, not through!', mood: 'joy', x: 360, y: 1110, tx: 360, ty: 1260 },
  { who: 'nani', t0: 22.4, t1: 24.9, text: 'Every stone has a way around.', mood: 'calm', x: 260, y: 545, tx: 232, ty: 585 },
];
const STONES_CAPS = [
  [0.4, 2.8, 'The next morning…', 420],
  [9.8, 12.6, 'Watch the leaf…', 1140], [12.8, 16.0, "It doesn't push. It goes around.", 1140],
  [16.3, 19.2, 'Tap beside the boat, not behind it.', 1140],
  [24.9, 26.7, 'Chapter 2 · Stones', 430],
];
// side-view boat: each impatient drop shoves it into the rock, and it bounces back
const stoneBoatX = (() => {
  const ks = [[0, 548]];
  for (const tk of STONE_TAPS) { const L = tk + 0.39; ks.push([L + 0.02, 548], [L + 0.25, 566], [L + 0.6, 548]); }
  return (t) => keys(t, ks);
})();
function sideRock(c, x, t) {
  const y = WL;
  c.fillStyle = 'rgba(20,60,80,0.18)'; c.beginPath(); c.ellipse(x + 6, y + 6, 92, 14, 0, 0, 7); c.fill();
  const blob = () => { c.beginPath(); c.moveTo(x - 84, y + 14); c.quadraticCurveTo(x - 92, y - 46, x - 36, y - 72); c.quadraticCurveTo(x + 16, y - 96, x + 60, y - 56); c.quadraticCurveTo(x + 94, y - 22, x + 84, y + 14); c.closePath(); };
  blob(); c.fillStyle = '#97a3ad'; c.fill();
  c.save(); blob(); c.clip();
  c.fillStyle = '#7d8a95'; c.fillRect(x + 20, y - 100, 90, 130);
  c.fillStyle = '#bcc6cd'; c.beginPath(); c.ellipse(x - 30, y - 48, 34, 18, -0.4, 0, 7); c.fill();
  c.fillStyle = '#7fb069'; c.beginPath(); c.ellipse(x + 10, y - 74, 30, 10, 0.2, 0, 7); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3; c.lineCap = 'round';
  for (const sd of [-1, 1]) { const w = 8 + Math.sin(t * 3 + sd) * 3; c.beginPath(); c.moveTo(x + sd * 82, y + 4); c.quadraticCurveTo(x + sd * (90 + w), y - 2, x + sd * (100 + w), y + 4); c.stroke(); }
}
function sideLeaf(c, x, y, a) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = '#6fbf5a'; c.beginPath(); c.moveTo(-16, 0); c.quadraticCurveTo(0, -12, 18, 0); c.quadraticCurveTo(0, 12, -16, 0); c.fill();
  c.strokeStyle = '#4e9a43'; c.lineWidth = 2; c.beginPath(); c.moveTo(-14, 0); c.lineTo(16, 0); c.stroke();
  c.restore();
}
function sceneStoneSide(c, t, S) {
  pondSide(c, t, 3, true);
  // drop ripples on the side view
  for (const r of S.ripples) {
    const age = t - r.t0; if (age < 0 || age > 1.8) continue;
    for (let k = 0; k < 3; k++) { const rad = age * 150 - k * 22; if (rad <= 0) continue; c.strokeStyle = `rgba(255,255,255,${(1 - age / 1.8) * (0.9 - k * 0.25)})`; c.lineWidth = 4 - k; c.beginPath(); c.ellipse(r.x, WL + 3, rad, rad * 0.24, 0, 0, 7); c.stroke(); }
  }
  const after = t > 21.6;
  if (!after) {
    const bx = stoneBoatX(t), bonk = STONE_TAPS.some(tk => Math.abs(t - (tk + 0.64)) < 0.12);
    sideBoat(c, bx, surfaceY(bx, t, 3) - 15, 0.45, Math.sin(t * 2.2) * 0.04 + (bonk ? -0.12 : 0));
  }
  sideRock(c, 715, t);
  // the leaf Nani tosses
  if (t > 8.3 && t < 9.4) {
    const k = seg(t, 8.3, 9.0), lx = lerp(322, 470, k), ly = lerp(726, WL - 4, k * k) - Math.sin(k * Math.PI) * 40;
    sideLeaf(c, lx + Math.sin(t * 9) * 6, ly, Math.sin(t * 7) * 0.6);
  }
  waterFront(c, t, 3);
  steps(c, t);
  // Nani sits on the step above, with her tea
  const NO = { x: 230, y: 915 - 0.9 * 100, s: 0.9 };
  const sip = after ? 0 : ease(t, 0.8, 1.3) - ease(t, 1.7, 2.2) + ease(t, 4.2, 4.6) - ease(t, 5.0, 5.4);
  const toss = ease(t, 7.9, 8.3) - ease(t, 8.6, 9.0);
  const cupH = mix(P(26, -70), P(6, -142), sip);
  shadow(c, NO.x, 917, 64);
  const MOa = { x: 330, y: 890, s: 0.9 }; // Mira's place beside Nani at the end
  const pat = after ? toLocal(NO, toWorld(MOa, P(-36, -112))) : null;
  drawNani(c, {
    ...NO, lap: true, tilt: after ? 0.06 : -0.04 * toss,
    hands: after ? [P(-26, -64), pat] : [mix(P(-26, -64), P(100, -110), toss), cupH],
    face: { eyes: sip > 0.3 ? 'closed' : t > 6.3 && t < 7.9 ? 'open' : 'happy', mouth: 'smile', look: P(1, 0.3) },
    hold: (cc) => { if (!after) teaCup(cc, cupH.x, cupH.y - 8, sip < 0.2 ? t : null); if (t > 7.6 && t < 8.3) sideLeaf(cc, -26 + toss * 126, -76 - toss * 46, 0.3); },
  }, t);
  // Mira: impatient drops, the shout, the pout, then listening
  if (!after) {
    const MO = { x: 395, y: 944, s: 0.9 };
    const tapK = Math.max(...STONE_TAPS.map(tk => ease(t, tk - 0.14, tk) - ease(t, tk + 0.05, tk + 0.3)));
    let hands = [P(-40, -60), mix(P(46, -60), P(80, -70), tapK)], face, tilt = 0;
    if (t < 1.1) face = { eyes: 'open', brows: 'neutral', mouth: 'tongue', look: P(1, 0.4) };
    else if (t < 3.4) face = { eyes: t > 2.5 ? 'wide' : 'open', brows: 'angry', mouth: t > 2.5 ? 'grit' : 'frown', look: P(1, 0.4) };
    else if (t < 5.6) face = { eyes: 'wide', brows: 'angry', mouth: 'grit', look: P(1, 0.2) };
    else if (t < 6.5) { hands = [P(28, -78), P(-28, -86)]; face = { eyes: 'open', brows: 'angry', mouth: 'frown', look: P(-1, 0) }; tilt = -0.1; }
    else if (t < 7.9) { hands = [P(-40, -60), P(46, -60)]; face = { eyes: 'open', brows: 'worried', mouth: 'frown', look: P(-1, -0.5) }; tilt = -0.05; }
    else { hands = [P(-40, -60), P(46, -60)]; face = { eyes: 'wide', brows: 'up', mouth: 'o', look: P(1, 0.5) }; }
    shadow(c, MO.x, 973, 64);
    drawMira(c, { ...MO, legs: 'kneel', tilt, hands, face, sweat: t > 2.4 && t < 5.6 }, t);
  } else {
    shadow(c, MOa.x, 919, 62);
    drawMira(c, { ...MOa, legs: 'kneel', tilt: -0.1, hands: [P(-40, -60), P(46, -60)], face: { eyes: 'happy', brows: 'up', mouth: 'grin' } }, t);
  }
  for (const d of S.drops) {
    const dt = t - d.t0; if (dt < 0) continue; const y = d.y + 650 * dt * dt; if (y > WL) continue;
    c.fillStyle = '#d8f6ff'; c.beginPath(); c.moveTo(d.x, y - 12); c.quadraticCurveTo(d.x + 7, y + 2, d.x, y + 6); c.quadraticCurveTo(d.x - 7, y + 2, d.x, y - 12); c.fill();
  }
}

// top-down view of the same pond, the way the game sees it
const TD = { rock: P(360, 640), rockR: 105, boat0: P(360, 880) };
const LEAF_PATH = [P(230, 1260), P(270, 1060), P(330, 860), P(452, 760), P(500, 640), P(450, 500), P(390, 400), P(360, 230), P(350, 0)];
function catmull(pts, u) {
  const n = pts.length - 1, f = clamp(u) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  const q = (a, b, c2, d) => 0.5 * ((2 * b) + (-a + c2) * k + (2 * a - 5 * b + 4 * c2 - d) * k * k + (-a + 3 * b - 3 * c2 + d) * k * k * k);
  return P(q(p0.x, p1.x, p2.x, p3.x), q(p0.y, p1.y, p2.y, p3.y));
}
const topBoatPos = (t) => keys(t, [[17.5, TD.boat0], [18.8, P(545, 690)], [19.45, P(545, 690)], [21.0, P(372, 362)], [21.15, P(378, 378)], [21.4, P(374, 370)]], out);
function topWater(c, t) {
  const g = c.createLinearGradient(0, -300, 0, 1500); g.addColorStop(0, '#8ee9de'); g.addColorStop(1, '#2bb2c8');
  c.fillStyle = g; c.fillRect(-500, -700, 1720, 2600);
  c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 3;
  for (let i = 0; i < 14; i++) { const y = -100 + i * 110 + Math.sin(t * 0.6 + i) * 14; c.beginPath(); for (let x = -500; x <= 1220; x += 40) { const yy = y + Math.sin(x * 0.012 + t * 0.9 + i) * 12; x === -500 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.stroke(); }
  for (const [lx, ly, r, fl] of [[110, 300, 46, true], [620, 980, 40, false], [130, 1080, 34, false], [640, 420, 30, true]]) {
    c.fillStyle = 'rgba(20,90,110,0.25)'; c.beginPath(); c.arc(lx + 6, ly + 8, r, 0, 7); c.fill();
    c.fillStyle = '#76b866'; c.beginPath(); c.moveTo(lx, ly); c.arc(lx, ly, r, 0.35, Math.PI * 2 - 0.05); c.closePath(); c.fill();
    if (fl) { c.fillStyle = '#f7a8c4'; for (let q = 0; q < 6; q++) { const a = q / 6 * 6.28; c.beginPath(); c.ellipse(lx - 12 + Math.cos(a) * 7, ly + Math.sin(a) * 7, 7, 4, a, 0, 7); c.fill(); } c.fillStyle = '#ffd45a'; c.beginPath(); c.arc(lx - 12, ly, 4, 0, 7); c.fill(); }
  }
  // the dock at the top, like the game's goal
  c.fillStyle = 'rgba(20,70,90,0.22)'; c.fillRect(310, -300, 116, 612);
  c.fillStyle = '#a8784f'; c.fillRect(300, -300, 120, 600);
  for (let y = -300, i = 0; y < 300; y += 15, i++) { c.fillStyle = i % 2 ? '#d7aa78' : '#cf9f6c'; c.fillRect(302, y + 1, 116, 13); }
  c.fillStyle = '#8a5f3c'; for (const [x, y] of [[304, 296], [416, 296]]) { c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }
  const pu = (t * 0.6) % 1; c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - pu)})`; c.lineWidth = 3; c.beginPath(); c.arc(360, 340, 30 + pu * 36, 0, 7); c.stroke();
}
function topRock(c, t) {
  const { x, y } = TD.rock, r = TD.rockR;
  const hg = c.createRadialGradient(x, y, r * 0.8, x, y, r + 40); hg.addColorStop(0, 'rgba(255,255,255,0.4)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = hg; c.beginPath(); c.arc(x, y, r + 40, 0, 7); c.fill();
  const blob = (ox = 0, oy = 0) => { c.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, rr2 = r * (0.94 + 0.06 * Math.sin(i * 2.3)); c.lineTo(x + ox + Math.cos(a) * rr2, y + oy + Math.sin(a) * rr2); } c.closePath(); };
  blob(10, 14); c.fillStyle = 'rgba(20,80,100,0.3)'; c.fill();
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#c7d0d6'); g.addColorStop(0.55, '#97a3ad'); g.addColorStop(1, '#6f7c87');
  blob(); c.fillStyle = g; c.fill();
  c.fillStyle = 'rgba(132,176,110,0.7)'; c.beginPath(); c.ellipse(x + 24, y + 40, 34, 18, 0.5, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r + 9 + Math.sin(t * 1.4) * 3, 0, 7); c.stroke();
}
function topBoat(c, x, y, a, t) {
  c.save(); c.translate(x, y); c.rotate(a); const b = 1.5 * (1 + Math.sin(t * 2.2) * 0.02); c.scale(b, b);
  const hull = () => { c.beginPath(); c.moveTo(40, 0); c.lineTo(22, 16); c.lineTo(-22, 16); c.lineTo(-40, 0); c.lineTo(-22, -16); c.lineTo(22, -16); c.closePath(); };
  c.save(); c.translate(6, 9); hull(); c.fillStyle = 'rgba(25,60,70,0.22)'; c.fill(); c.restore();
  hull(); c.fillStyle = '#fffdf7'; c.fill(); c.strokeStyle = 'rgba(70,90,100,0.28)'; c.lineWidth = 1.4; c.stroke();
  c.fillStyle = '#ece6da'; c.beginPath(); c.moveTo(40, 0); c.lineTo(22, 16); c.lineTo(-22, 16); c.lineTo(-40, 0); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(26, 0); c.lineTo(0, -10); c.lineTo(-26, 0); c.closePath(); c.fill();
  c.fillStyle = '#ddd6c8'; c.beginPath(); c.moveTo(26, 0); c.lineTo(0, 8); c.lineTo(-26, 0); c.closePath(); c.fill();
  c.restore();
}
function topLeaf(c, x, y, a) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = 'rgba(20,80,90,0.25)'; c.beginPath(); c.ellipse(5, 7, 28, 18, 0, 0, 7); c.fill();
  c.fillStyle = '#74c25e'; c.beginPath(); c.moveTo(-28, 0); c.bezierCurveTo(-20, -24, 14, -24, 32, 0); c.bezierCurveTo(14, 24, -20, 24, -28, 0); c.fill();
  c.strokeStyle = '#4e9a43'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-30, 0); c.lineTo(30, 0);
  for (const vx of [-12, 0, 12]) { c.moveTo(vx, 0); c.lineTo(vx + 8, -11); c.moveTo(vx, 0); c.lineTo(vx + 8, 11); } c.stroke();
  c.restore();
}
function sceneStoneTop(c, t, S) {
  topWater(c, t);
  for (const r of S.topRipples) {
    const age = t - r.t0; if (age < 0 || age > 1.7) continue;
    for (let k = 0; k < 3; k++) { const rad = age * 260 - k * 20; if (rad <= 0) continue; c.strokeStyle = `rgba(255,255,255,${(1 - age / 1.7) * (0.9 - k * 0.25)})`; c.lineWidth = 5 - k * 1.4; c.beginPath(); c.arc(r.x, r.y, rad, 0, 7); c.stroke(); }
  }
  // the tap marker: a soft finger-press glow just before each tap
  for (const [t0, x, y] of [[16.9, 250, 990], [18.9, 610, 820]]) {
    const k = seg(t, t0 - 0.45, t0); if (k <= 0 || t > t0 + 0.2) continue;
    c.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * k})`; c.beginPath(); c.arc(x, y, 34 - k * 18, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 48 - k * 20, 0, 7); c.stroke();
  }
  topRock(c, t);
  // the leaf drifts up, meets the rock and slips around it
  if (t > 9.2 && t < 16.6) {
    const u = seg(t, 9.4, 16.3), p = catmull(LEAF_PATH, u), q = catmull(LEAF_PATH, Math.min(1, u + 0.01));
    topLeaf(c, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x) + Math.sin(t * 2) * 0.25);
  }
  const b = topBoatPos(t), b2 = topBoatPos(t + 0.06);
  const moving = Math.hypot(b2.x - b.x, b2.y - b.y) > 0.5;
  S.topA = moving ? S.topA + Math.atan2(Math.sin(Math.atan2(b2.y - b.y, b2.x - b.x) - S.topA), Math.cos(Math.atan2(b2.y - b.y, b2.x - b.x) - S.topA)) * 0.18 : S.topA;
  topBoat(c, b.x, b.y, S.topA, t);
}

function stonesScore(at, I) {
  at(0.3, (w) => I.pad([55, 59, 62, 67], w, 2.4, 0.03, 0.5));
  [79, 83, 86, 83].forEach((m, i) => at(0.5 + i * 0.35, (w) => I.box(m, w, 0.035)));
  STONE_TAPS.forEach((x) => at(x, (w) => I.wood(w, 0.04)));
  STONE_TAPS.forEach((x, i) => at(x + 0.64, (w) => I.pluck(40 - (i % 2), w, 0.09)));
  at(3.4, (w) => I.trem(43, w, 1.6));
  [[60, 0.22], [58, 0.6]].forEach(([m, d], i) => at(5.65 + i * 0.25, (w) => I.wah(m, w, d, 0.06)));
  at(6.4, (w) => I.pad([52, 55, 59, 64], w, 2.6, 0.035, 0.8));
  [76, 74, 71, 74, 76].forEach((m, i) => at(6.8 + i * 0.4, (w) => I.box(m, w, 0.03)));
  at(8.3, (w) => I.box(88, w, 0.03));
  at(9.0, (w) => I.shimmer(w, 79, 7, 0.6, 0.03));
  const flow = [67, 69, 71, 74, 76, 74, 71, 69];
  for (let i = 0, x = 9.6; x < 16.0; i++, x += 0.32) { const m = flow[i % 8] + (x > 12.8 ? 2 : 0); at(x, (w) => I.marimba(m, w, 0.035)); }
  at(9.6, (w) => I.pad([48, 55, 64], w, 3.2, 0.03, 1.2)); at(12.8, (w) => I.pad([50, 57, 66], w, 3.2, 0.03, 1.2));
  at(16.3, (w) => I.box(91, w, 0.04));
  [74, 79, 83, 79, 81, 84, 88, 84, 83, 86, 91, 86].forEach((m, i) => at(17.0 + i * 0.3, (w) => I.marimba(m, w, 0.05)));
  [43, 48, 50, 43].forEach((m, i) => at(17.0 + i * 1.2, (w) => I.pluck(m, w, 0.08)));
  at(21.0, (w) => I.shimmer(w, 86, 7, 0.6, 0.03));
  at(22.0, (w) => I.pad([55, 59, 62, 66, 69], w, 4.4, 0.035, 1.0));
  [74, 79, 83, 86].forEach((m, i) => at(22.6 + i * 0.5, (w) => I.box(m, w, 0.03)));
  at(24.8, (w) => { I.box(79, w, 0.04); I.box(86, w + 0.3, 0.035); I.box(91, w + 0.7, 0.03); });
}
function stonesCues(S, t, au) {
  const A = au && au.ctx && au.sfxOn ? au : null;
  const mh = toWorld({ x: 395, y: 944, s: 0.9 }, P(80, -70));
  STONE_TAPS.forEach((tk, i) => {
    cue(S, 'sd' + i, t, tk, () => S.drops.push({ x: mh.x + 4, y: mh.y + 6, t0: t }));
    cue(S, 'sl' + i, t, tk + 0.39, () => { S.ripples.push({ x: mh.x + 4, t0: t }); splash(S, mh.x + 4, WL, 5, t, 0.35); A && A.drop(0.2, 0.7); });
    cue(S, 'sb' + i, t, tk + 0.64, () => { splash(S, 628, WL - 10, 6, t, 0.5); A && A.bump(140); });
  });
  cue(S, 'leaf', t, 8.3, () => { A && A.bell(1500, 0, 0.02, null, 0.3); });
  [[16.9, 250, 990], [18.9, 610, 820]].forEach(([at, x, y], i) => cue(S, 'tt' + i, t, at, () => { S.topRipples.push({ x, y, t0: t }); splash(S, x, y, 8, t, 0.5); A && A.drop(i ? 0.3 : -0.3, 0.8); }));
  cue(S, 'tdock', t, 21.0, () => { sparkBurst(S, 360, 330, 18, t); A && A.bump(70); });
}


// ══ Film 3: "The Light Comes to the Still" (before Chapter 3: Moonlight) ══
// Mira's first night at the pond. She grabs at a firefly and it flees; sitting still, the light comes to her.
const MOON_LINES = [
  { who: 'mira', t0: 1.4, t1: 3.9, text: "It's so dark… I can't see anything!", mood: 'calm', x: 440, y: 600, tx: 405, ty: 705 },
  { who: 'mira', t0: 5.3, t1: 6.8, text: 'Wait! Come back!', mood: 'hurry', x: 470, y: 600, tx: 410, ty: 705 },
  { who: 'nani', t0: 6.9, t1: 9.5, text: 'Shh. Sit still, and let the night come to you.', mood: 'calm', x: 270, y: 545, tx: 232, ty: 585 },
  { who: 'mira', t0: 21.4, t1: 23.4, text: "It's glowing…", mood: 'joy', x: 450, y: 600, tx: 405, ty: 705 },
  { who: 'nani', t0: 24.0, t1: 26.6, text: 'Gentle hands find their way, even in the dark.', mood: 'calm', x: 270, y: 545, tx: 232, ty: 585 },
];
const MOON_CAPS = [
  [0.4, 2.6, 'That night…', 420],
  [10.0, 12.6, 'Be still…', 420], [13.0, 16.8, '…and the light finds you.', 420],
  [26.8, 28.8, 'Chapter 3 · Moonlight', 430],
];
const MO3 = { x: 395, y: 944, s: 0.9 }, NO3 = { x: 230, y: 915 - 0.9 * 100, s: 0.9 };
const stillness = (t) => ease(t, 9.6, 12.5) * (1 - 0.6 * ease(t, 20.9, 21.6) + 0.6 * ease(t, 24, 26));
// fireflies that gather once Mira is still: [appear time, home x, home y, wander phase]
const FLIES3 = [[12.6, 520, 820], [13.1, 300, 700], [13.5, 620, 760], [13.9, 450, 650], [14.3, 180, 760], [14.7, 560, 900], [15.1, 350, 600],
  [15.5, 660, 650], [15.9, 250, 880], [16.3, 480, 760], [16.7, 140, 640], [17.1, 600, 560], [17.5, 400, 830], [17.9, 700, 860]].map(([t0, x, y], i) => ({ t0, x, y, ph: i * 1.7 }));
const moonBoatX = (t) => keys(t, [[19.6, 470], [20.95, 470], [22.6, 600], [29.6, 612]], out);

function nightPond(c, t, still) {
  const g = c.createLinearGradient(0, -600, 0, 760); g.addColorStop(0, '#2d4290'); g.addColorStop(0.65, '#5a72bd'); g.addColorStop(1, '#8396d0');
  c.fillStyle = g; c.fillRect(-500, -700, 1720, 1500);
  c.fillStyle = '#2d5a63'; c.beginPath(); c.moveTo(-500, 770);
  for (let x = -500; x <= 1220; x += 40) c.lineTo(x, 724 - Math.abs(Math.sin(x * 0.02)) * 40 - (x % 80 === 0 ? 14 : 0));
  c.lineTo(1220, 780); c.closePath(); c.fill();
  c.fillStyle = '#244d55'; for (let x = -480; x < 1220; x += 56) { c.beginPath(); c.ellipse(x, 756, 38, 34 + (x % 3) * 6, 0, Math.PI, 0); c.fill(); }
  c.fillStyle = '#3b4b6e'; poly(c, [P(130, 706), P(160, 654), P(190, 706)]); c.fill(); c.fillStyle = '#4b5c80'; c.fillRect(140, 706, 40, 30);
  const w = c.createLinearGradient(0, 760, 0, 1400); w.addColorStop(0, '#6a8cca'); w.addColorStop(1, '#294b86');
  c.fillStyle = w; c.fillRect(-500, 760, 1720, 1400);
  c.strokeStyle = 'rgba(200,220,255,0.25)'; c.lineWidth = 3; c.lineCap = 'round';
  const amp = 1 - still;
  for (let i = 0; i < 22; i++) { const x = ((i * 211 + t * 18) % 1500) - 400, y = 790 + ((i * 97) % 520); c.globalAlpha = 0.4 * amp + 0.08; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26, y); c.stroke(); }
  c.globalAlpha = 1;
  c.fillStyle = '#7c8fa8'; for (const px of [770, 830, 890]) c.fillRect(px, 960, 12, 120);
  c.fillStyle = '#9a8e86'; c.fillRect(750, 936, 400, 26);
  for (const [lx, ly, r] of [[620, 1130, 40], [520, 1230, 30], [760, 1080, 24], [300, 1180, 34]]) { c.fillStyle = '#3f7a55'; c.beginPath(); c.ellipse(lx, ly, r, r * 0.36, 0, 0.3, Math.PI * 2 - 0.1); c.lineTo(lx, ly); c.fill(); }
}
function nightGrade(c) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(64,80,160,0.68)'; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.restore();
}
function glow(c, x, y, r, rgb, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}
function nightLights(c, t, S, still, extraFlies) {
  c.save(); c.globalCompositeOperation = 'lighter';
  // stars
  for (let i = 0; i < 60; i++) {
    const x = (i * 197) % 1500 - 400, y = -500 + (i * 131) % 1180, tw = 0.5 + 0.5 * Math.sin(t * (1.5 + (i % 5) * 0.4) + i);
    c.fillStyle = `rgba(255,250,230,${0.35 + 0.55 * tw})`; c.beginPath(); c.arc(x, y, 1.6 + (i % 3) * 0.8, 0, 7); c.fill();
  }
  // the moon and its reflection, which sharpens as the water stills
  const mx = 560, my = 330 - ease(t, 0, 10) * 30;
  glow(c, mx, my, 220, '190,210,255', 0.35); c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(mx, my, 54, 0, 7); c.fill();
  c.fillStyle = 'rgba(200,190,160,0.35)'; for (const [dx, dy, r] of [[-14, -10, 10], [16, 8, 7], [6, -24, 5]]) { c.beginPath(); c.arc(mx + dx, my + dy, r, 0, 7); c.fill(); }
  const wob = lerp(16, 2, still);
  for (let i = 0; i < 26; i++) {
    const y = 772 + i * 15, wdt = (64 - i * 1.4) * (0.7 + 0.3 * still);
    c.fillStyle = `rgba(255,244,210,${(0.55 - i * 0.016) * (0.55 + 0.45 * still)})`;
    c.fillRect(mx - wdt / 2 + Math.sin(y * 0.05 + t * 3) * wob, y, wdt, 5 - (1 - still) * 2);
  }
  // the diya on the step
  const fl = 1 + Math.sin(t * 19) * 0.08 + Math.sin(t * 31) * 0.05;
  glow(c, 240, 893, 150 * fl, '255,170,80', 0.3); glow(c, 240, 893, 34 * fl, '255,200,120', 0.45);
  // glowing ripples (only over open water: the steps and the girl hide the near side)
  c.save(); c.beginPath(); c.rect(452, 700, 1400, 1500); c.clip();
  for (const r of S.ripples) {
    const age = t - r.t0, life = r.glow ? 3.4 : 1.6; if (age < 0 || age > life) continue;
    const sp = r.glow ? 175 : 150;
    for (let k = 0; k < 3; k++) {
      const rad = age * sp - k * 26; if (rad <= 0) continue;
      const a = (1 - age / life) * (0.95 - k * 0.25);
      c.strokeStyle = `rgba(150,230,255,${a})`; c.lineWidth = (r.glow ? 7 : 4) - k * 1.5;
      c.beginPath(); c.ellipse(r.x, WL + 3, rad, rad * 0.24, 0, 0, 7); c.stroke();
      if (r.glow && k === 0) { c.strokeStyle = `rgba(120,200,255,${a * 0.35})`; c.lineWidth = 22; c.stroke(); }
    }
    // lily pads light up as the ring passes
    if (r.glow) for (const [lx, ly, rr2] of [[620, 1130, 40], [520, 1230, 30], [760, 1080, 24], [300, 1180, 34]]) {
      const d = Math.hypot(lx - r.x, (ly - WL) / 0.24), pass = 1 - Math.min(1, Math.abs(d - age * sp) / 60);
      if (pass > 0) glow(c, lx, ly, rr2 * 2.4, '140,255,180', 0.4 * pass * (1 - age / life));
    }
  }
  c.restore();
  // fireflies
  const fly = (x, y, a, seed) => { const p = 0.7 + 0.3 * Math.sin(t * 5 + seed); glow(c, x, y, 34, '255,220,110', 0.55 * a * p); c.fillStyle = `rgba(255,250,200,${a})`; c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.fill(); };
  // the shy first firefly: drifts in, then darts away when grabbed
  if (t > 3.4 && t < 6.2) {
    const a = seg(t, 3.4, 3.9) * (1 - seg(t, 5.6, 6.2));
    const base = mix(P(600, 760), P(500, 800), ease(t, 3.4, 4.7));
    const flee = ease(t, 4.85, 5.8, (x) => x * x);
    fly(base.x + Math.sin(t * 3) * 14 + flee * 320, base.y + Math.cos(t * 2.3) * 10 - flee * 420, a, 1);
  }
  for (const f of FLIES3) {
    const a = seg(t, f.t0, f.t0 + 0.8); if (a <= 0) continue;
    const up = ease(t, 21.0, 24.0) * 120;
    fly(f.x + Math.sin(t * 0.9 + f.ph) * 30, f.y + Math.cos(t * 0.7 + f.ph) * 22 - up * ((f.ph * 7) % 1), a, f.ph);
  }
  for (const e of extraFlies) fly(e.x, e.y, e.a, 9);
  // warm light falling on the two of them
  glow(c, 330, 820, 230, '255,200,130', 0.08 + 0.12 * seg(t, 13, 17));
  c.restore();
}
function sceneMoon(c, t, S) {
  const still = stillness(t);
  nightPond(c, t, still);
  const onWater = t >= 19.6;
  const bx = moonBoatX(t);
  if (onWater) sideBoat(c, bx, surfaceY(bx, t, 3 * (1 - still)) - 15, 0.45, Math.sin(t * 2.2) * 0.04 * (1 - still * 0.7));
  waterFront(c, t, 3 * (1 - still));
  steps(c, t);
  // Nani on the upper step, wrapped in her shawl
  const pat = t > 24 ? toLocal(NO3, toWorld({ x: 395, y: 944, s: 0.9 }, P(-36, -112))) : null;
  shadow(c, NO3.x, 917, 64, 0.3);
  drawNani(c, {
    ...NO3, lap: true, tilt: t > 6.9 && t < 9.5 ? 0.05 : t > 24 ? 0.07 : 0,
    hands: pat ? [P(-26, -64), mix(P(26, -66), pat, ease(t, 24, 24.8))] : [P(-26, -64), P(26, -66)],
    face: { eyes: t > 9.6 && t < 13 ? 'closed' : 'happy', mouth: 'smile' },
  }, t);
  // Mira
  const lunge = ease(t, 4.55, 4.85) - ease(t, 5.3, 5.9), place = ease(t, 18.5, 19.5), tapK = ease(t, 20.2, 20.6) - ease(t, 20.8, 21.3);
  let hands = [P(-22, -86), P(22, -86)], face, lean = 0.22 * lunge, tilt = 0;
  if (t < 3.4) face = { eyes: 'wide', brows: 'worried', mouth: 'frown', look: P(Math.sin(t * 1.3) * 0.9, -0.3) };
  else if (t < 4.55) face = { eyes: 'wide', brows: 'up', mouth: 'o', look: P(1, -0.2) };
  else if (t < 5.3) { hands = [mix(P(-22, -86), P(80, -130), lunge), mix(P(22, -86), P(110, -120), lunge)]; face = { eyes: 'wide', brows: 'angry', mouth: 'grit', look: P(1, -0.5) }; }
  else if (t < 6.9) { hands = [mix(P(-22, -86), P(80, -130), lunge), mix(P(22, -86), P(110, -120), lunge)]; face = { eyes: 'open', brows: 'worried', mouth: 'frown', look: P(1, -1) }; }
  else if (t < 9.6) face = { eyes: 'open', brows: 'worried', mouth: 'frown', look: P(-1, -0.6) };
  else if (t < 15.6) { face = { eyes: 'closed', mouth: 'smile', brows: 'neutral' }; tilt = Math.sin(t * 1.4) * 0.02; }
  else if (t < 18.5) face = { eyes: 'wide', brows: 'up', mouth: t > 16.4 ? 'smile' : 'o', look: P(Math.sin(t * 0.8), -0.6) };
  else if (t < 20.0) { lean = 0.38 * (place - ease(t, 19.45, 19.8)); const w = toLocal({ ...MO3, lean: 0.38 * place }, P(468, 958)); hands = [mix(P(-22, -86), P(w.x - 30, w.y - 6), place), mix(P(22, -86), w, place)]; face = { eyes: 'open', brows: 'up', mouth: 'tongue', look: P(1, 0.6) }; }
  else if (t < 24.0) { hands = [P(-40, -60), mix(P(46, -60), P(80, -70), tapK)]; face = t < 21.2 ? { eyes: 'open', brows: 'neutral', mouth: 'tongue', look: P(1, 0.5) } : { eyes: 'wide', brows: 'up', mouth: 'grin', look: P(1, 0.2) }; }
  else { hands = [P(-40, -60), P(46, -60)]; face = { eyes: 'happy', brows: 'up', mouth: 'grin' }; tilt = -0.1 * ease(t, 24, 24.8); }
  const breathe = t > 9.6 && t < 15.6 ? Math.sin(t * 1.5) * 0.015 : 0;
  shadow(c, MO3.x, 973, 64, 0.3);
  drawMira(c, { ...MO3, lean, tilt, sy: 1 + breathe, legs: 'kneel', hands, face, sweat: false,
    hold: (cc) => { if (t < 19.5) sideBoat(cc, (hands[0].x + hands[1].x) / 2, (hands[0].y + hands[1].y) / 2 - 18 + (t > 18.5 ? 30 * place : 0), 0.36 + 0.14 * place, 0); } }, t);
  for (const d of S.drops) {
    const dt = t - d.t0; if (dt < 0) continue; const y = d.y + 650 * dt * dt; if (y > WL) continue;
    c.fillStyle = '#d8f6ff'; c.beginPath(); c.moveTo(d.x, y - 12); c.quadraticCurveTo(d.x + 7, y + 2, d.x, y + 6); c.quadraticCurveTo(d.x - 7, y + 2, d.x, y - 12); c.fill();
  }
  nightGrade(c);
  // a firefly settles on the boat's sail
  const extra = [];
  if (t > 16.2) {
    const held = t < 19.5;
    const sail = held ? toWorld({ ...MO3, lean }, P((hands[0].x + hands[1].x) / 2, (hands[0].y + hands[1].y) / 2 - 18 + (t > 18.5 ? 30 * place : 0) - 40))
      : P(bx, surfaceY(bx, t, 0) - 15 - 46);
    const k = ease(t, 16.2, 17.2), from = P(560, 700);
    extra.push({ x: lerp(from.x, sail.x, k) + Math.sin(t * 4) * 10 * (1 - k), y: lerp(from.y, sail.y - 6, k) + Math.cos(t * 3) * 8 * (1 - k), a: seg(t, 16.2, 16.6) });
  }
  nightLights(c, t, S, still, extra);
}
function moonScore(at, I) {
  for (let x = 0.2; x < 12; x += 0.75) at(x, (w) => I.cricket(w));
  for (let x = 20.0; x < 29; x += 0.8) at(x, (w) => I.cricket(w));
  at(0.3, (w) => I.pad([50, 57, 62, 65], w, 3.8, 0.03, 1.0));
  [74, 72, 69, 72].forEach((m, i) => at(0.8 + i * 0.7, (w) => I.box(m, w, 0.03)));
  at(3.6, (w) => I.box(88, w, 0.03)); at(3.9, (w) => I.box(91, w, 0.025));
  at(4.85, (w) => { I.pluck(45, w, 0.08); I.wood(w, 0.04); });
  [91, 88, 84, 79].forEach((m, i) => at(5.0 + i * 0.09, (w) => I.box(m, w, 0.03)));
  at(5.6, (w) => I.box(69, w, 0.035)); at(6.1, (w) => I.box(67, w, 0.035));
  at(6.9, (w) => I.pad([53, 57, 60, 64], w, 2.8, 0.035, 0.8));
  [72, 69, 67, 69, 72].forEach((m, i) => at(7.2 + i * 0.45, (w) => I.box(m, w, 0.03)));
  at(9.6, (w) => I.pad([45, 52, 59, 64], w, 3.4, 0.03, 2.0));
  const tw = [84, 88, 91, 86, 93, 89, 84, 91, 96, 88, 93, 86, 91, 98];
  FLIES3.forEach((f, i) => at(f.t0, (w) => I.box(tw[i], w, 0.022)));
  at(13.0, (w) => I.pad([48, 55, 64, 67], w, 2.6, 0.035, 1.2)); at(15.5, (w) => I.pad([53, 60, 64, 69], w, 3.0, 0.035, 1.0));
  at(15.6, (w) => I.shimmer(w, 84, 7, 0.8, 0.025));
  at(18.6, (w) => I.box(76, w, 0.035)); at(19.0, (w) => I.box(79, w, 0.035));
  at(21.0, (w) => { I.shimmer(w, 79, 9, 1.2, 0.035); I.pad([48, 55, 62, 64, 71], w, 3.0, 0.04, 0.6); });
  [72, 76, 79, 81, 79, 76, 79, 84].forEach((m, i) => at(21.6 + i * 0.4, (w) => I.box(m, w, 0.032)));
  at(24.0, (w) => I.pad([43, 55, 59, 62], w, 2.6, 0.035, 0.8));
  at(26.7, (w) => { I.pad([48, 55, 64, 67, 72], w, 2.6, 0.04, 0.6); I.box(84, w + 0.2, 0.035); I.box(88, w + 0.5, 0.03); I.box(91, w + 0.9, 0.025); });
}
function moonCues(S, t, au) {
  const A = au && au.ctx && au.sfxOn ? au : null;
  cue(S, 'flee', t, 4.9, () => A && A.fly(5));
  cue(S, 'place', t, 19.55, () => { splash(S, 470, WL, 5, t, 0.35); A && A.drop(0.1, 0.45); });
  const mh = toWorld(MO3, P(80, -70));
  cue(S, 'mdrop', t, 20.6, () => S.drops.push({ x: mh.x + 4, y: mh.y + 6, t0: t }));
  cue(S, 'mland', t, 20.6 + dropLand(mh.y + 6), () => { S.ripples.push({ x: mh.x + 4, t0: t, glow: true }); A && A.drop(0.2, 0.55); A && A.bell(1320, 0, 0.03, null, 2.4); });
}

// ══ Film 4: "A Gentle Nudge" (before Chapter 4: Lily Pads) ═════════
// A frog called Tiku sits on a lily pad in the boat's way. Shouting scares him off and back again;
// a gentle ripple drifts his pad aside, and he becomes Mira's friend.
const LILY_LINES = [
  { who: 'mira', t0: 2.0, t1: 4.1, text: 'Hey, frog! Out of my way!', mood: 'angry', x: 450, y: 600, tx: 405, ty: 705 },
  { who: 'tiku', t0: 5.3, t1: 6.3, text: 'RIBBIT!', mood: 'angry', x: 650, y: 800, tx: 770, ty: 925 },
  { who: 'mira', t0: 6.2, t1: 7.2, text: 'Oops…', mood: 'calm', x: 440, y: 610, tx: 405, ty: 705 },
  { who: 'nani', t0: 7.3, t1: 9.9, text: 'Nobody likes to be shoved, little one. Ask the water gently.', mood: 'calm', x: 270, y: 530, tx: 232, ty: 585 },
  { who: 'tiku', t0: 17.9, t1: 18.8, text: 'Ribbit!', mood: 'joy', x: 560, y: 560, tx: 540, ty: 650 },
  { who: 'mira', t0: 18.6, t1: 19.8, text: 'Thank you, Tiku!', mood: 'joy', x: 360, y: 1110, tx: 360, ty: 1260 },
  { who: 'tiku', t0: 22.2, t1: 23.0, text: 'Ribbit!', mood: 'joy', x: 560, y: 650, tx: 470, ty: 800 },
  { who: 'nani', t0: 23.2, t1: 25.8, text: 'See? A gentle nudge makes a friend.', mood: 'calm', x: 270, y: 530, tx: 232, ty: 585 },
];
const LILY_CAPS = [
  [0.4, 2.0, 'A sunny morning…', 420],
  [10.6, 13.6, 'A gentle nudge…', 1140], [13.8, 17.0, '…makes room for everyone.', 1140],
  [26.0, 27.8, 'Chapter 4 · Lily Pads', 430],
];
const SIDE_PADS = [[610, 46, true], [540, 26, false], [690, 26, true], [770, 40, false]];
function frog(c, x, y, s, o, t) {
  // o: dir (1 faces right), look, blink, talk, crossed, angry, stretch (0..1 mid-jump)
  const dir = o.dir || 1, st = o.stretch || 0, talk = talkAmt('tiku', t), bl = blinkAt(t, 2.6);
  c.save(); c.translate(x, y); c.scale(s * dir * (1 - st * 0.12), s * (1 + st * 0.18));
  c.fillStyle = 'rgba(20,60,40,0.22)'; c.beginPath(); c.ellipse(0, 2, 32, 6, 0, 0, 7); c.fill();
  if (st > 0.2) { c.strokeStyle = '#58a83c'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-18, -10); c.lineTo(-44, 6 + st * 10); c.stroke(); }
  else { c.fillStyle = '#58a83c'; c.beginPath(); c.ellipse(-20, -9, 17, 11, 0.2, 0, 7); c.fill(); }
  c.fillStyle = '#6cc24a'; c.beginPath(); c.ellipse(0, -22, 30, 22, 0, 0, 7); c.fill();
  c.fillStyle = '#5bb03d'; c.beginPath(); c.ellipse(-4, -30, 24, 12, 0, Math.PI, 0); c.fill();
  c.fillStyle = '#dff5b8'; c.beginPath(); c.ellipse(8, -14, 17, 12, 0, 0, 7); c.fill();
  for (const [ex, ey] of [[-8, -44], [14, -46]]) {
    c.fillStyle = '#6cc24a'; c.beginPath(); c.arc(ex, ey, 11, 0, 7); c.fill();
    if (bl > 0.85) { c.strokeStyle = '#1f3a1a'; c.lineWidth = 3; c.beginPath(); c.arc(ex, ey, 6, 0.2, Math.PI - 0.2); c.stroke(); continue; }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, 7.5, 0, 7); c.fill();
    const lk = o.look || P(1, 0);
    c.fillStyle = '#1f2a1a'; c.beginPath(); c.arc(ex + lk.x * 2.5, ey + lk.y * 2.5, 3.8, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + lk.x * 2.5 - 1.2, ey + lk.y * 2.5 - 1.5, 1.3, 0, 7); c.fill();
  }
  if (o.angry) { c.strokeStyle = '#1f3a1a'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-15, -57); c.lineTo(-2, -53); c.moveTo(21, -59); c.lineTo(8, -55); c.stroke(); }
  c.fillStyle = 'rgba(255,130,140,0.45)'; c.beginPath(); c.ellipse(20, -30, 6, 4, 0, 0, 7); c.fill();
  if (talk > 0) { c.fillStyle = '#7a2a3a'; c.beginPath(); c.ellipse(12, -27, 9, 2 + talk * 7, 0, 0, 7); c.fill(); }
  else { c.strokeStyle = '#2d5a22'; c.lineWidth = 2.5; c.beginPath(); if (o.angry) { c.moveTo(0, -24); c.quadraticCurveTo(12, -30, 24, -25); } else { c.moveTo(-2, -30); c.quadraticCurveTo(12, -22, 26, -30); } c.stroke(); }
  if (o.tongue) { c.strokeStyle = '#ff7f95'; c.lineWidth = 3; c.beginPath(); c.moveTo(22, -27); c.lineTo(22 + o.tongue * 40, -40); c.stroke(); }
  if (o.crossed) { c.fillStyle = '#58a83c'; rr(c, -8, -20, 34, 9, 4.5); c.fill(); rr(c, -6, -14, 32, 9, 4.5); c.fill(); }
  else { c.fillStyle = '#5bb03d'; c.beginPath(); c.ellipse(16, -4, 7, 5, 0, 0, 7); c.ellipse(-2, -3, 7, 5, 0, 0, 7); c.fill(); }
  c.restore();
}
function sidePad(c, x, r, lotus, bob) {
  const y = WL - 2 + bob;
  c.fillStyle = 'rgba(20,70,60,0.25)'; c.beginPath(); c.ellipse(x + 4, y + 5, r, r * 0.28, 0, 0, 7); c.fill();
  c.fillStyle = '#6fb45f'; c.beginPath(); c.ellipse(x, y, r, r * 0.28, 0, 0.25, Math.PI * 2 - 0.05); c.lineTo(x, y); c.fill();
  c.fillStyle = '#8ccc77'; c.beginPath(); c.ellipse(x - r * 0.15, y - 2, r * 0.6, r * 0.14, 0, 0, 7); c.fill();
  if (lotus) { const lx = x - r * 0.45; c.fillStyle = '#f59ab9'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(lx + (k - 2) * 6, y - 10 - Math.abs(k - 2) * -3, 5, 11, (k - 2) * 0.35, 0, 7); c.fill(); } c.fillStyle = '#ffd45a'; c.beginPath(); c.arc(lx, y - 8, 3.5, 0, 7); c.fill(); }
}
// Tiku's position in the side scenes: sitting on pads, leaping, hopping onto Mira's palm
function tikuSide(t) {
  const hop = (t0, d, a, b, h) => ({ t0, d, a, b, h });
  const PAD = P(610, WL - 4), FAR = P(770, WL - 4), STEP = P(458, 968);
  const MO = { x: 395, y: 944, s: 0.9 }, PALM = toWorld(MO, P(70, -84));
  const hops = [hop(4.62, 0.6, PAD, FAR, 120), hop(6.55, 0.55, FAR, PAD, 100), hop(20.4, 0.6, PAD, STEP, 110), hop(21.55, 0.5, STEP, PALM, 90)];
  let pos = t < 19.8 ? PAD : PAD, stretch = 0, dir = -1;
  for (const hp of hops) {
    if (t < hp.t0) break;
    const k = (t - hp.t0) / hp.d;
    if (k >= 1) { pos = hp.b; continue; }
    pos = P(lerp(hp.a.x, hp.b.x, k), lerp(hp.a.y, hp.b.y, k) - Math.sin(k * Math.PI) * hp.h); stretch = Math.sin(k * Math.PI); dir = hp.b.x > hp.a.x ? 1 : -1;
    return { pos, stretch, dir };
  }
  if (t > 5.2 && t < 6.55) dir = -1;
  return { pos, stretch, dir };
}
function sceneLilySide(c, t, S) {
  const A = 3 + (t > 5.1 && t < 7 ? 8 * (1 - seg(t, 5.1, 7)) : 0);
  pondSide(c, t, A);
  const bx = t < 19.8 ? keys(t, [[5.2, 480], [5.9, 462], [7.5, 478]]) : -999;
  if (bx > 0) sideBoat(c, bx, surfaceY(bx, t, A) - 15, 0.45, Math.sin(t * 2.2) * 0.04 + (t > 5.2 && t < 6.5 ? Math.sin(t * 9) * 0.12 : 0));
  waterFront(c, t, A);
  for (const [px, r, lotus] of SIDE_PADS) {
    let bob = Math.sin(t * 1.5 + px) * 1.5;
    for (const [lt, x0] of [[5.22, 770], [7.1, 610], [21.0, 458]]) if (Math.abs(px - x0) < 2 && t > lt) bob += Math.sin((t - lt) * 14) * 7 * Math.exp(-(t - lt) * 3);
    sidePad(c, px, r, lotus, bob);
  }
  steps(c, t);
  // Nani
  const NO = { x: 230, y: 915 - 0.9 * 100, s: 0.9 };
  const laugh = t > 7.2 && t < 7.8 ? Math.sin((t - 7.2) * 20) * 0.04 : 0;
  shadow(c, NO.x, 917, 64);
  drawNani(c, { ...NO, lap: true, tilt: laugh + (t > 23 ? 0.05 : 0), hands: [P(-26, -64), P(26, -66)], face: { eyes: 'happy', mouth: t > 5.3 && t < 7.3 ? 'grin' : 'smile' } }, t);
  // Mira
  const MO = { x: 395, y: 944, s: 0.9 };
  const clapK = Math.max(ease(t, 4.15, 4.3) - ease(t, 4.32, 4.45), ease(t, 4.42, 4.55) - ease(t, 4.58, 4.75));
  let hands = [P(-40, -60), P(46, -60)], face = { eyes: 'open', brows: 'neutral', mouth: 'smile', look: P(1, 0.3) }, tilt = 0;
  if (t > 1.6 && t < 4.1) { hands = [P(-40, -60), mix(P(46, -60), P(118, -150), ease(t, 1.6, 2.0))]; face = { eyes: 'open', brows: 'angry', mouth: 'frown', look: P(1, 0.2) }; }
  else if (t >= 4.1 && t < 4.9) { hands = [mix(P(-40, -110), P(-6, -118), clapK), mix(P(40, -110), P(6, -118), clapK)]; face = { eyes: 'closed', brows: 'angry', mouth: 'grit' }; }
  else if (t >= 4.9 && t < 6.2) face = { eyes: 'wide', brows: 'up', mouth: 'o', look: P(1, 0) };
  else if (t >= 6.2 && t < 7.3) { hands = [P(-30, -150), P(30, -150)]; face = { eyes: 'open', brows: 'worried', mouth: 'frown', look: P(1, 0.2) }; tilt = -0.06; }
  else if (t >= 7.3 && t < 10) face = { eyes: 'open', brows: 'worried', mouth: 'frown', look: P(-1, -0.5) };
  else if (t >= 19.8) {
    const offer = ease(t, 20.9, 21.4);
    hands = [P(-40, -60), mix(P(46, -60), P(70, -72), offer)];
    face = t > 22.1 ? { eyes: 'happy', brows: 'up', mouth: 'grin' } : { eyes: 'wide', brows: 'up', mouth: 'smile', look: P(1, 0.4) };
    tilt = t > 22.1 ? Math.sin(t * 9) * 0.03 : 0;
  }
  shadow(c, MO.x, 973, 64);
  drawMira(c, { ...MO, legs: 'kneel', tilt, hands, face }, t);
  // Tiku
  const tk = tikuSide(t), onPalm = t > 22.05;
  frog(c, tk.pos.x, tk.pos.y, 0.9, {
    dir: onPalm ? -1 : tk.dir, stretch: tk.stretch, crossed: t > 7.1 && t < 10, angry: (t > 5.2 && t < 7.0) || (t > 7.1 && t < 10),
    look: t < 2 ? P(1, -0.6) : P(-1, 0), tongue: t > 1.2 && t < 1.45 ? Math.sin(seg(t, 1.2, 1.45) * Math.PI) : 0,
  }, t);
}
const LILY_PAD = (t) => keys(t, [[12.55, P(360, 680)], [14.6, P(540, 690)]], out);
const LILY_BOAT = (t) => keys(t, [[15.6, P(360, 1000)], [17.6, P(372, 362)], [17.75, P(378, 378)], [18.0, P(374, 370)]], out);
function topPad(c, x, y, r, rot, lotus) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = 'rgba(20,80,90,0.25)'; c.beginPath(); c.arc(7, 9, r, 0, 7); c.fill();
  const g = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r); g.addColorStop(0, '#a8d68f'); g.addColorStop(1, '#6fae6a');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, 0.32, Math.PI * 2 - 0.02); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(40,90,50,0.25)'; c.lineWidth = 2; c.beginPath();
  for (let v = 0; v < 8; v++) { const a = 0.6 + v / 8 * (Math.PI * 2 - 0.9); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); } c.stroke();
  if (lotus) { c.fillStyle = '#f6b8c8'; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; c.beginPath(); c.ellipse(-r * 0.35 + Math.cos(a) * 8, r * 0.1 + Math.sin(a) * 8, 8, 4.5, a, 0, 7); c.fill(); } c.fillStyle = '#fbe08a'; c.beginPath(); c.arc(-r * 0.35, r * 0.1, 4.5, 0, 7); c.fill(); }
  c.restore();
}
function topFrog(c, x, y, a, t, happy) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = 'rgba(20,60,40,0.25)'; c.beginPath(); c.ellipse(5, 7, 24, 20, 0, 0, 7); c.fill();
  c.fillStyle = '#58a83c'; for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(-12, sd * 18, 14, 7, sd * 0.5, 0, 7); c.fill(); c.beginPath(); c.ellipse(12, sd * 15, 7, 5, -sd * 0.6, 0, 7); c.fill(); }
  c.fillStyle = '#6cc24a'; c.beginPath(); c.ellipse(0, 0, 22, 18, 0, 0, 7); c.fill();
  c.fillStyle = '#5bb03d'; c.beginPath(); c.arc(-6, -4, 3, 0, 7); c.arc(-10, 6, 2.5, 0, 7); c.fill();
  for (const sd of [-1, 1]) {
    c.fillStyle = '#6cc24a'; c.beginPath(); c.arc(14, sd * 9, 8, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(16, sd * 9, 5.5, 0, 7); c.fill();
    if (happy && Math.sin(t * 4) > 0.6) { c.strokeStyle = '#1f2a1a'; c.lineWidth = 2; c.beginPath(); c.arc(16, sd * 9, 3, -1.2, 1.2); c.stroke(); }
    else { c.fillStyle = '#1f2a1a'; c.beginPath(); c.arc(17.5, sd * 9, 2.8, 0, 7); c.fill(); }
  }
  c.restore();
}
function sceneLilyTop(c, t, S) {
  topWater(c, t);
  for (const r of S.topRipples) {
    const age = t - r.t0; if (age < 0 || age > 1.7) continue;
    for (let k = 0; k < 3; k++) { const rad = age * 260 - k * 20; if (rad <= 0) continue; c.strokeStyle = `rgba(255,255,255,${(1 - age / 1.7) * (0.9 - k * 0.25)})`; c.lineWidth = 5 - k * 1.4; c.beginPath(); c.arc(r.x, r.y, rad, 0, 7); c.stroke(); }
  }
  for (const [t0, x, y] of [[12.3, 205, 700], [15.2, 360, 1125]]) {
    const k = seg(t, t0 - 0.45, t0); if (k <= 0 || t > t0 + 0.2) continue;
    c.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * k})`; c.beginPath(); c.arc(x, y, 34 - k * 18, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 48 - k * 20, 0, 7); c.stroke();
  }
  for (const [x, y, r, lotus] of [[180, 520, 58, true], [570, 470, 52, false], [600, 900, 48, true], [140, 880, 44, false]]) topPad(c, x + Math.sin(t * 0.5 + x) * 4, y + Math.cos(t * 0.4 + y) * 4, r, x * 0.01 + Math.sin(t * 0.3 + x) * 0.05, lotus);
  const pad = LILY_PAD(t), rot = 0.3 + ease(t, 12.55, 14.6, out) * 0.8;
  topPad(c, pad.x, pad.y, 88, rot, true);
  const hop = t > 14.1 && t < 14.5 ? Math.sin(seg(t, 14.1, 14.5) * Math.PI) : 0;
  c.save(); c.translate(pad.x + 10, pad.y - 6); c.scale(1 + hop * 0.25, 1 + hop * 0.25); topFrog(c, 0, 0, -Math.PI / 2 + Math.sin(t * 0.8) * 0.15 + (t > 15.6 ? -0.9 * ease(t, 15.6, 16.6) : 0), t, t > 13 && t < 19); c.restore();
  const b = LILY_BOAT(t); topBoat(c, b.x, b.y, -Math.PI / 2, t);
}
function lilyScore(at, I) {
  at(0.3, (w) => I.pad([48, 55, 64, 67], w, 2.0, 0.03, 0.5));
  [72, 76, 79, 84].forEach((m, i) => at(0.4 + i * 0.3, (w) => I.marimba(m, w, 0.045)));
  [48, 43].forEach((m, i) => at(0.4 + i * 0.6, (w) => I.pluck(m, w, 0.07)));
  at(1.25, (w) => I.box(96, w, 0.03));
  for (let x = 2.0; x < 4.0; x += 0.25) { const m = Math.round((x - 2) * 4) % 2 ? 47 : 48; at(x, (w) => I.pluck(m, w, 0.06)); }
  at(4.3, (w) => I.clap(w, 0.14)); at(4.55, (w) => I.clap(w, 0.14));
  [79, 83, 86, 91].forEach((m, i) => at(4.62 + i * 0.07, (w) => I.box(m, w, 0.03)));
  at(5.22, (w) => I.pluck(40, w, 0.1));
  [[62, 0.2], [59, 0.5]].forEach(([m, d], i) => at(6.2 + i * 0.22, (w) => I.wah(m, w, d, 0.055)));
  at(6.6, (w) => I.box(84, w, 0.03)); at(6.85, (w) => I.box(79, w, 0.03));
  at(7.3, (w) => I.pad([45, 52, 60, 64], w, 2.7, 0.035, 0.8));
  [72, 69, 67, 69, 72].forEach((m, i) => at(7.6 + i * 0.42, (w) => I.box(m, w, 0.03)));
  at(10.2, (w) => I.shimmer(w, 79, 7, 0.6, 0.03));
  at(10.6, (w) => I.pad([53, 60, 64, 69], w, 4.4, 0.03, 1.0));
  const nudge = [67, 71, 74, 71, 72, 76, 79, 76];
  for (let i = 0, x = 10.6; x < 15.0; i++, x += 0.35) { const m = nudge[i % 8]; at(x, (w) => I.marimba(m, w, 0.035)); }
  at(12.6, (w) => I.shimmer(w, 84, 5, 0.5, 0.02));
  at(14.15, (w) => { I.box(88, w, 0.03); I.box(91, w + 0.12, 0.03); });
  [72, 74, 76, 79, 81, 84, 86, 88].forEach((m, i) => at(15.6 + i * 0.25, (w) => I.marimba(m, w, 0.045)));
  at(17.6, (w) => I.shimmer(w, 86, 7, 0.6, 0.03));
  [72, 76, 79, 76, 74, 77, 81, 77, 76, 79, 84, 79, 77, 81, 84, 88].forEach((m, i) => at(20.0 + i * 0.3, (w) => I.marimba(m, w, 0.045)));
  [48, 53, 55, 48, 53].forEach((m, i) => at(20.0 + i * 1.2, (w) => I.pluck(m, w, 0.07)));
  at(21.0, (w) => { I.box(79, w, 0.03); I.box(86, w + 0.1, 0.03); });
  at(22.05, (w) => { I.box(88, w, 0.03); I.box(91, w + 0.1, 0.03); I.box(96, w + 0.2, 0.025); });
  at(23.2, (w) => I.pad([43, 55, 59, 62], w, 2.6, 0.035, 0.8));
  at(26.0, (w) => { I.pad([48, 55, 64, 67, 72], w, 2.4, 0.04, 0.6); I.box(84, w + 0.2, 0.035); I.box(88, w + 0.5, 0.03); I.box(91, w + 0.9, 0.025); });
}
function lilyCues(S, t, au) {
  const A = au && au.ctx && au.sfxOn ? au : null;
  cue(S, 'leap', t, 4.62, () => A && A.bell(700, 0, 0.03, null, 0.25));
  cue(S, 'land', t, 5.22, () => { splash(S, 770, WL, 14, t, 0.9); S.ripples.push({ x: 770, t0: t }); A && A.drop(0.5, 1.0); });
  cue(S, 'back', t, 7.1, () => { splash(S, 610, WL, 6, t, 0.5); A && A.drop(0.3, 0.5); });
  [[12.3, 205, 700], [15.2, 360, 1125]].forEach(([at, x, y], i) => cue(S, 'lt' + i, t, at, () => { S.topRipples.push({ x, y, t0: t }); splash(S, x, y, 6, t, 0.4); A && A.drop(i ? 0 : -0.3, 0.55); }));
  cue(S, 'ldock', t, 17.6, () => { sparkBurst(S, 360, 330, 18, t); A && A.bump(70); });
  cue(S, 'step', t, 21.0, () => { splash(S, 458, 970, 4, t, 0.3); A && A.bump(60); });
  cue(S, 'palm', t, 22.05, () => sparkBurst(S, 455, 860, 10, t));
}

const FILMS = {
  first: {
    title: 'The First Fold', eyebrow: 'A story before you sail', duration: 50.6, lines: FIRST_LINES, caps: FIRST_CAPS, score: firstScore, cues: (S, t, A) => runCues(S, t, A),
    camera(t) {
      if (t < 9.8) { const push = ease(t, 9.0, 9.8); return { zoom: 1.18 + ease(t, 0, 9, (x) => x) * 0.05 + push * 1.6, fx: lerp(392, 300, push), fy: lerp(835, 965, push) }; }
      if (t < 21.6) return { zoom: 1.02 + Math.sin(t * 0.5) * 0.01 - ease(t, 20.6, 21.6) * 0.25, fx: 360, fy: 640 };
      if (t < 27.5) return { zoom: lerp(1.7, 1.18, ease(t, 21.6, 22.8, out)) + ease(t, 25.8, 27.5) * 0.3, fx: lerp(330, 392, ease(t, 21.6, 22.8)), fy: lerp(720, 780, ease(t, 21.6, 22.8)) };
      return { zoom: 1.38 - ease(t, 43.5, 47.5) * 0.13, fx: lerp(410, 525, ease(t, 38.6, 44.6)), fy: lerp(845, 830, ease(t, 43.5, 47.5)) };
    },
    draw(c, t, S) {
      if (t < 9.8 || (t >= 21.6 && t < 27.5)) scenePorch(c, t);
      else if (t < 21.6) sceneFold(c, t);
      else scenePond(c, t, S);
    },
    petals: (t) => t < 27.5,
    fade: (t) => Math.max(1 - seg(t, 0, 0.9), tri(t, 9.4, 9.8, 10.2), tri(t, 21.1, 21.6, 22.0), tri(t, 27.0, 27.5, 27.9), seg(t, 49.3, 50.4)),
  },
  stones: {
    title: 'The Stone in the Way', eyebrow: 'Chapter 2', duration: 27.2, lines: STONES_LINES, caps: STONES_CAPS, score: stonesScore, cues: stonesCues,
    camera(t) {
      if (t < 9.0) return { zoom: 1.12 + ease(t, 0, 9, (x) => x) * 0.04 + ease(t, 8.4, 9.0) * 0.3, fx: 482, fy: 815 };
      if (t < 21.8) return { zoom: lerp(1.12, 1.0, ease(t, 9.0, 10.5, out)) + Math.sin(t * 0.4) * 0.008, fx: 360, fy: 660 };
      return { zoom: lerp(1.55, 1.42, ease(t, 21.8, 23.5, out)), fx: 300, fy: 800 };
    },
    draw(c, t, S) { if (t < 9.0 || t >= 21.8) sceneStoneSide(c, t, S); else sceneStoneTop(c, t, S); },
    petals: () => false,
    fade: (t) => Math.max(1 - seg(t, 0, 0.9), tri(t, 8.6, 9.0, 9.4), tri(t, 21.4, 21.8, 22.2), seg(t, 26.1, 27.1)),
  },
  moon: {
    title: 'The Light Comes to the Still', eyebrow: 'Chapter 3', duration: 29.8, lines: MOON_LINES, caps: MOON_CAPS, score: moonScore, cues: moonCues,
    fadeColor: '14,22,52',
    camera(t) {
      const push = ease(t, 9.6, 13.0), wide = ease(t, 20.6, 22.0), end = ease(t, 24.0, 26.0);
      return { zoom: 1.15 + push * 0.12 - wide * 0.16 + end * 0.12, fx: lerp(lerp(470, 420, push), 500, wide) - end * 120, fy: lerp(815, 830, push) };
    },
    draw: (c, t, S) => sceneMoon(c, t, S),
    petals: () => false,
    fade: (t) => Math.max(1 - seg(t, 0, 1.2), seg(t, 28.6, 29.7)),
  },
  lily: {
    title: 'A Gentle Nudge', eyebrow: 'Chapter 4', duration: 28.8, lines: LILY_LINES, caps: LILY_CAPS, score: lilyScore, cues: lilyCues,
    camera(t) {
      if (t < 10.2) return { zoom: 1.1 + ease(t, 0, 10, (x) => x) * 0.03, cx: 470, fy: 820 };
      if (t < 19.8) return { zoom: lerp(1.12, 1.0, ease(t, 10.2, 11.6, out)) + Math.sin(t * 0.4) * 0.008, fx: 360, fy: 660 };
      return { zoom: lerp(1.5, 1.4, ease(t, 19.8, 21.5, out)), cx: 360, fy: 810 };
    },
    draw(c, t, S) { if (t < 10.2 || t >= 19.8) sceneLilySide(c, t, S); else sceneLilyTop(c, t, S); },
    petals: (t) => t < 10.2 || t >= 19.8,
    fade: (t) => Math.max(1 - seg(t, 0, 0.9), tri(t, 9.8, 10.2, 10.6), tri(t, 19.4, 19.8, 20.2), seg(t, 27.7, 28.7)),
  },
};
export const STORY_FILMS = Object.keys(FILMS);
export const filmFor = (id) => FILMS[id]; // used by tests / tools

// ── player ────────────────────────────────────────────────────
// opts: { audio, onDone(skipped), gate } — gate: show a "Begin" card first (needed to start sound on first launch)
export function playStory(opts) {
  film = FILMS[opts.film] || FILMS.first;
  const root = document.createElement('div');
  root.id = 'story';
  root.innerHTML = `
    <canvas></canvas>
    <button class="story-skip" type="button">Skip <svg><use href="#i-next"/></svg></button>
    <div class="story-gate ${opts.gate && !new URLSearchParams(location.search).get('storyAt') ? 'on' : ''}">
      <p class="eyebrow">${film.eyebrow}</p>
      <h3>${film.title}</h3>
      <button class="btn primary big" type="button"><svg><use href="#i-play"/></svg><span>Begin</span></button>
    </div>`;
  document.body.appendChild(root);
  const cv = root.querySelector('canvas'), c = cv.getContext('2d');
  let W, H, dpr, k, ox, oy;
  const fit = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    k = Math.min(W / SW, H / SH) * dpr; ox = (W * dpr - SW * k) / 2; oy = (H * dpr - SH * k) / 2;
  };
  fit(); addEventListener('resize', fit);
  const S = makeFX();
  const qs = new URLSearchParams(location.search);
  const startT = Number(qs.get('storyAt')) || 0, freeze = qs.has('storyFreeze'); // dev: jump to / hold a moment
  let t = startT, last = performance.now(), playing = !opts.gate || startT > 0, ended = false, raf = 0, snd = null, musicWas = null;
  if (startT) { root.querySelector('.story-gate').classList.remove('on'); for (let x = 0; x < startT; x += 0.05) film.cues(S, x, null); }

  // while the story plays, its own score replaces the game music
  function startSound() {
    const au = opts.audio; if (!au) return;
    au.unlock();
    if (musicWas === null) { musicWas = au.musicOn; au.setMusic(false); }
    if (!snd) snd = createStoryAudio(au, film);
  }
  function finish(skipped) {
    if (ended) return; ended = true;
    root.classList.add('out');
    if (snd) snd.stop();
    if (opts.audio && musicWas !== null) opts.audio.setMusic(musicWas);
    setTimeout(() => { cancelAnimationFrame(raf); removeEventListener('resize', fit); root.remove(); }, 700);
    opts.onDone && opts.onDone(skipped);
  }
  root.querySelector('.story-skip').onclick = () => finish(true);
  root.querySelector('.story-gate .btn').onclick = () => {
    startSound();
    root.querySelector('.story-gate').classList.remove('on');
    playing = true; last = performance.now();
  };
  if (playing) startSound();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (playing && !freeze) t += dt;
    if (playing) { film.cues(S, t, opts.audio); if (snd && !freeze) snd.update(t); }
    const shownT = t; if (!playing) t = 1.6; // still frame behind the Begin card
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#fff6e6'; c.fillRect(0, 0, cv.width, cv.height);
    c.setTransform(k, 0, 0, k, ox, oy);
    // camera: zoom about (fx, fy); or, when cx is given, centre the view horizontally on cx
    const { zoom, fx, fy, cx } = film.camera(t), sx = cx === undefined ? fx : SW / 2, wx = cx === undefined ? fx : cx;
    c.translate(sx, fy); c.scale(zoom, zoom); c.translate(-wx, -fy);
    const cam = (p) => P((p.x - wx) * zoom + sx, (p.y - fy) * zoom + fy);
    const vis = { x: -ox / k, y: -oy / k, w: cv.width / k, h: cv.height / k };
    film.draw(c, t, S);
    drawParts(c, S, t, playing ? dt : 0);
    if (film.petals(t)) petals(c, t);
    c.setTransform(k, 0, 0, k, ox, oy);
    drawUI(c, t, cam, vis);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const fade = film.fade(t);
    if (fade > 0) { c.fillStyle = `rgba(${film.fadeColor || '255,246,230'},${fade})`; c.fillRect(0, 0, cv.width, cv.height); }
    if (t >= film.duration - 0.2) finish(false);
    if (!playing) t = shownT;
    if (!ended) raf = requestAnimationFrame(frame);
  }
  const go = () => { last = performance.now(); raf = requestAnimationFrame(frame); };
  (document.fonts && document.fonts.load
    ? Promise.all([document.fonts.load(FONT_B), document.fonts.load(FONT_C), document.fonts.load(FONT_N)]).catch(() => {})
    : Promise.resolve()).then(go);
  return { skip: () => finish(true) };
}
