// Ripple — deterministic pond physics. Pure module (no DOM) so the level solver can share it.

export const WORLD = { w: 900, h: 1600 };
export const POND = { x: 30, y: 170, w: 840, h: 1400, r: 120 };
export const DT = 1 / 120;

export const P = {
  rippleSpeed: 560,     // ring growth, units/s
  rippleMax: 980,       // ring dies past this radius
  pushStrength: 1.25e7, // force = strength / distance²
  soft: 100,            // softening so taps right next to the boat don't explode
  maxImpulse: 640,
  pushTime: 0.14,       // impulse is spread over the ring's thickness
  boatR: 26,
  boatDrag: 0.95,
  padDrag: 1.8,
  padPush: 0.6,
  restitution: 0.45,
  goalR: 66,
  flyR: 50,
  dockHalf: 24,
  koiR: 22,        // koi head radius: touching the boat tips it over
  scareR: 300,     // a ripple starting this close makes a koi dive
  diveTime: 2.0,   // seconds a startled koi stays deep (harmless)
  platR: 40,       // archer's wooden platform
  aimT: 1.3,       // archer starts drawing the bow this long before a shot
  lockT: 0.45,     // ...and fixes the aim this long before letting go
  arrowSpeed: 720,
  catchR: 20,      // silver fish radius for the net
  fortR: 44,       // stone fort a cannon or mortar sits on
  shellTime: 1.5,  // mortar shell flight time
  blastR: 62,      // boat this close to a landing shell sinks
  shellPower: 1.5, // landing shells make a strong ripple
  warnT: 0.8,      // cannons smoke and glow this long before firing
  ballSpeed: 380, ballR: 15,
  ledgeHalf: 22,   // half-thickness of a stone ledge between pond tiers
  fallSpeed: 170,  // water pours down a stream at least this fast: streams are one-way
};

const CX = POND.x + POND.w / 2, CY = POND.y + POND.h / 2;
const HX = POND.w / 2 - POND.r, HY = POND.h / 2 - POND.r;

// Signed distance to the pond's rounded-rect edge (negative inside) + outward normal.
export function pondSD(x, y, out) {
  const sx = x < CX ? -1 : 1, sy = y < CY ? -1 : 1;
  const qx = Math.abs(x - CX) - HX, qy = Math.abs(y - CY) - HY;
  if (qx > 0 && qy > 0) {
    const l = Math.hypot(qx, qy);
    if (out) { out.nx = sx * qx / l; out.ny = sy * qy / l; }
    return l - POND.r;
  }
  if (qx > qy) { if (out) { out.nx = sx; out.ny = 0; } return qx - POND.r; }
  if (out) { out.nx = 0; out.ny = sy; }
  return qy - POND.r;
}

export function inPond(x, y, margin = 0) { return pondSD(x, y) < -margin; }

// Tiered ponds: ledges are horizontal stone lips; tier 0 is the highest pond, counting down.
export function tierAt(ys, y) { let t = 0; for (const ly of ys) if (y > ly) t++; return t; }

// Open water you can tap on: inside the pond and not on a stone ledge.
export function isWater(L, x, y, margin = 0) {
  if (!inPond(x, y, margin)) return false;
  for (const w of L._walls || []) if (x > w.x0 - margin && x < w.x1 + margin && y > w.y0 - margin && y < w.y1 + margin) return false;
  return true;
}

// Fill derived geometry for a level (dock endpoints, goal point).
export function prepareLevel(L) {
  if (L._ready) return L;
  L.rocks = L.rocks || []; L.pads = L.pads || []; L.whirls = L.whirls || [];
  L.winds = L.winds || []; L.flies = L.flies || []; L.fish = L.fish || [];
  L.archers = L.archers || []; L.catch = L.catch || []; L.lights = L.lights || [];
  // everything solid and round: rocks, lighthouse islands, archer platforms
  L.cannons = L.cannons || [];
  L.tides = L.tides || [];
  // Ledges split the pond into tiers; each gap in a ledge is a stream spilling to the tier below.
  L.ledges = (L.ledges || []).map(l => ({ ...l, gaps: l.gaps || [l.gap] })).sort((a, b) => a.y - b.y);
  L._walls = []; L._streams = [];
  for (const l of L.ledges) {
    let x0 = POND.x - 40;
    const y0 = l.y - P.ledgeHalf, y1 = l.y + P.ledgeHalf;
    for (const [gx, gw] of l.gaps.slice().sort((a, b) => a[0] - b[0])) {
      if (gx > x0) L._walls.push({ x0, x1: gx, y0, y1 });
      L._streams.push({ x: gx + gw / 2, w: gw, y: l.y, x0: gx, x1: gx + gw });
      x0 = gx + gw;
    }
    L._walls.push({ x0, x1: POND.x + POND.w + 40, y0, y1 });
  }
  L._solids = L.rocks.concat(L.lights.map(l => ({ x: l.x, y: l.y, r: l.r ?? 58 })), L.archers.map(a => ({ x: a.x, y: a.y, r: P.platR })),
    L.cannons.map(k => ({ x: k.x, y: k.y, r: P.fortR })));
  const d = L.dock, len = d.len || 150;
  let tx, ty, a;
  if (d.side === 'top') { tx = d.at; ty = POND.y + len; a = -Math.PI / 2; }
  else if (d.side === 'bottom') { tx = d.at; ty = POND.y + POND.h - len; a = Math.PI / 2; }
  else if (d.side === 'left') { tx = POND.x + len; ty = d.at; a = Math.PI; }
  else { tx = POND.x + POND.w - len; ty = d.at; a = 0; }
  const ux = Math.cos(a), uy = Math.sin(a);
  d.tx = tx; d.ty = ty; d.a = a; d.ux = ux; d.uy = uy;
  d.bx = tx + ux * (len + 60); d.by = ty + uy * (len + 60);
  d.gx = tx - ux * 34; d.gy = ty - uy * 34;
  L._ready = true;
  return L;
}

// Koi swim fixed loops as a function of time: 'loop' (ellipse) or 'eight' (figure eight).
export function fishPos(f, t, out = {}) {
  const dir = f.dir ?? 1;
  const w = f.speed / ((f.rx + f.ry) / 2);
  const th = (f.phase ?? 0) + dir * w * t;
  let x, y, dx, dy;
  if (f.path === 'eight') {
    x = f.x + f.rx * Math.sin(th); y = f.y + f.ry * Math.sin(th) * Math.cos(th);
    dx = f.rx * Math.cos(th); dy = f.ry * Math.cos(2 * th);
  } else {
    x = f.x + f.rx * Math.cos(th); y = f.y + f.ry * Math.sin(th);
    dx = -f.rx * Math.sin(th); dy = f.ry * Math.cos(th);
  }
  out.x = x; out.y = y; out.a = Math.atan2(dy * dir, dx * dir);
  out.hx = x + Math.cos(out.a) * 34; out.hy = y + Math.sin(out.a) * 34;
  return out;
}

export function createState(L) {
  prepareLevel(L);
  return {
    t: 0,
    boat: { x: L.boat.x, y: L.boat.y, vx: 0, vy: 0, a: L.boat.a ?? -Math.PI / 2 },
    pads: L.pads.map(p => ({ x: p.x, y: p.y, vx: 0, vy: 0, r: p.r, m: 2.4 * (p.r / 40) ** 2 })),
    ripples: [],
    pushes: [],
    flies: L.flies.map(() => false),
    dive: L.fish.map(() => 0),
    shot: L.archers.map(() => 0), lock: L.archers.map(() => null), arrows: [],
    cshot: L.cannons.map(() => 0), shells: [], balls: [],
    caught: L.catch.map(() => false), inGoal: false,
    ly: L.ledges.map(l => l.y),
    won: false, failed: null, taps: 0,
    events: [],
  };
}

export function cloneState(s) {
  return {
    t: s.t,
    boat: { ...s.boat },
    pads: s.pads.map(p => ({ ...p })),
    ripples: s.ripples.map(r => ({ ...r, hit: r.hit.slice(), fhit: r.fhit.slice() })),
    pushes: s.pushes.map(p => ({ ...p })),
    flies: s.flies.slice(),
    dive: s.dive.slice(),
    shot: s.shot.slice(), lock: s.lock.map(l => l && { ...l }), arrows: s.arrows.map(a => ({ ...a })),
    cshot: s.cshot.slice(), shells: s.shells.map(x => ({ ...x })), balls: s.balls.map(x => ({ ...x })),
    caught: s.caught.slice(), inGoal: s.inGoal, ly: s.ly,
    won: s.won, failed: s.failed, taps: s.taps,
    events: [],
  };
}

export function tap(s, x, y) {
  s.ripples.push({ x, y, age: 0, tier: tierAt(s.ly, y), hit: new Uint8Array(1 + s.pads.length), fhit: new Uint8Array(s.dive.length) });
  s.taps++;
}

function body(s, i) { return i === 0 ? s.boat : s.pads[i - 1]; }

const n = { nx: 0, ny: 0 };
const _fp = {};

function collideStatic(b, r, L, isBoat, s) {
  // pond banks
  const sd = pondSD(b.x, b.y, n);
  if (sd > -r) {
    const pen = sd + r;
    b.x -= n.nx * pen; b.y -= n.ny * pen;
    const vn = b.vx * n.nx + b.vy * n.ny;
    if (vn > 0) {
      b.vx -= (1 + P.restitution) * vn * n.nx; b.vy -= (1 + P.restitution) * vn * n.ny;
      if (isBoat && vn > 40) s.events.push({ type: 'bump', v: vn });
    }
  }
  // rocks
  for (const k of L._solids) bounceCircle(b, r, k.x, k.y, k.r, isBoat, s);
  // stone ledges between tiers
  for (const w of L._walls) bounceRect(b, r, w, isBoat, s);
  // dock (capsule)
  const d = L.dock;
  const ex = d.bx - d.tx, ey = d.by - d.ty, el = ex * ex + ey * ey;
  let t = ((b.x - d.tx) * ex + (b.y - d.ty) * ey) / el;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  bounceCircle(b, r, d.tx + ex * t, d.ty + ey * t, P.dockHalf, isBoat, s);
}

function bounceRect(b, r, w, isBoat, s) {
  const cx = b.x < w.x0 ? w.x0 : b.x > w.x1 ? w.x1 : b.x;
  const cy = b.y < w.y0 ? w.y0 : b.y > w.y1 ? w.y1 : b.y;
  const dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return;
  let nx, ny, pen;
  if (d2 > 1e-9) { const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; pen = r - d; }
  else { // centre inside the stone: leave by the nearest face
    const up = b.y - w.y0, dn = w.y1 - b.y, lf = b.x - w.x0, rt = w.x1 - b.x, m = Math.min(up, dn, lf, rt);
    if (m === up) { nx = 0; ny = -1; } else if (m === dn) { nx = 0; ny = 1; } else if (m === lf) { nx = -1; ny = 0; } else { nx = 1; ny = 0; }
    pen = m + r;
  }
  b.x += nx * pen; b.y += ny * pen;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + P.restitution) * vn * nx; b.vy -= (1 + P.restitution) * vn * ny;
    if (isBoat && vn < -40) s.events.push({ type: 'bump', v: -vn });
  }
}

// A ripple only moves things on its own tier (or in the stream joining it to the next one).
function tierOk(s, L, b, t) {
  const bt = tierAt(s.ly, b.y);
  if (bt === t) return true;
  for (const st of L._streams) if (Math.abs(b.x - st.x) < st.w / 2 + 10 && Math.abs(b.y - st.y) < 50) {
    const lt = tierAt(s.ly, st.y - 1);
    if (t === lt || t === lt + 1) return true;
  }
  return false;
}

function bounceCircle(b, r, cx, cy, cr, isBoat, s) {
  const dx = b.x - cx, dy = b.y - cy, rr = r + cr;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, pen = rr - d;
  b.x += nx * pen; b.y += ny * pen;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + P.restitution) * vn * nx; b.vy -= (1 + P.restitution) * vn * ny;
    if (isBoat && vn < -40) s.events.push({ type: 'bump', v: -vn });
  }
}

function collidePair(a, ar, am, b, br, bm, s, isBoat) {
  const dx = b.x - a.x, dy = b.y - a.y, rr = ar + br;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, pen = rr - d;
  const ia = 1 / am, ib = 1 / bm, it = ia + ib;
  a.x -= nx * pen * ia / it; a.y -= ny * pen * ia / it;
  b.x += nx * pen * ib / it; b.y += ny * pen * ib / it;
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rv < 0) {
    const j = -(1 + 0.3) * rv / it;
    a.vx -= j * nx * ia; a.vy -= j * ny * ia;
    b.vx += j * nx * ib; b.vy += j * ny * ib;
    if (isBoat && rv < -40) s.events.push({ type: 'bump', v: -rv, soft: true });
  }
}

export function step(s, L) {
  const dt = DT;
  s.t += dt;
  if (s.won || s.failed) return;
  const boat = s.boat;
  const nb = 1 + s.pads.length;

  // Ripples expand; when the ring front reaches a body it starts a short push.
  for (let k = s.ripples.length - 1; k >= 0; k--) {
    const rp = s.ripples[k];
    rp.age += dt;
    const R = rp.age * P.rippleSpeed;
    for (let i = 0; i < nb; i++) {
      if (rp.hit[i]) continue;
      const b = body(s, i);
      const dx = b.x - rp.x, dy = b.y - rp.y;
      const d = Math.hypot(dx, dy);
      if (d > R) continue;
      rp.hit[i] = 1;
      if (d < 1) continue;
      if (s.ly.length && !tierOk(s, L, b, rp.tier)) continue;
      const pw = rp.power || 1;
      let J = Math.min(P.maxImpulse * pw, pw * P.pushStrength / (d * d + P.soft * P.soft));
      if (i > 0) J *= P.padPush / b.m;
      const a = J / P.pushTime;
      s.pushes.push({ i, ax: dx / d * a, ay: dy / d * a, left: P.pushTime });
      if (i === 0) s.events.push({ type: 'hit', j: J, x: rp.x, y: rp.y });
    }
    for (let f = 0; f < L.fish.length; f++) {
      if (rp.fhit[f]) continue;
      const fp = fishPos(L.fish[f], s.t, _fp);
      const d = Math.hypot(fp.x - rp.x, fp.y - rp.y);
      if (d > R) continue;
      rp.fhit[f] = 1;
      if (s.ly.length && tierAt(s.ly, fp.y) !== rp.tier) continue;
      if (d < P.scareR) { if (s.dive[f] <= 0) s.events.push({ type: 'dive', i: f, x: fp.x, y: fp.y }); s.dive[f] = P.diveTime; }
    }
    if (R > P.rippleMax) s.ripples.splice(k, 1);
  }

  for (let k = s.pushes.length - 1; k >= 0; k--) {
    const p = s.pushes[k];
    const b = body(s, p.i);
    const h = Math.min(dt, p.left);
    b.vx += p.ax * h; b.vy += p.ay * h;
    p.left -= h;
    if (p.left <= 1e-9) s.pushes.splice(k, 1);
  }

  // Force fields: whirlpools and wind.
  for (let i = 0; i < nb; i++) {
    const b = body(s, i);
    for (const w of L.whirls) {
      const dx = w.x - b.x, dy = w.y - b.y;
      const d = Math.hypot(dx, dy);
      if (d >= w.r || d < 1) continue;
      const f = 1 - d / w.r;
      if (i > 0 && d < w.core + b.r * 0.6) { b.vx *= 0.97; b.vy *= 0.97; continue; }
      const pull = (w.pull ?? 300) * f + 40;
      const swirl = (w.spin ?? 1) * 200 * f;
      const ux = dx / d, uy = dy / d;
      b.vx += (ux * pull - uy * swirl) * dt;
      b.vy += (uy * pull + ux * swirl) * dt;
      if (i === 0 && d < w.core) { s.failed = 'whirl'; s.events.push({ type: 'fail', cause: 'whirl', x: w.x, y: w.y }); return; }
    }
    for (const w of L.winds) {
      if (b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y < w.y + w.h) {
        const sc = i > 0 ? 0.6 : 1;
        b.vx += w.dx * w.s * sc * dt; b.vy += w.dy * w.s * sc * dt;
      }
    }
    // Streams: the lip above draws you in, the fall only pours down, the plunge pool pushes you on.
    for (const st of L._streams) {
      const hw = st.w / 2, ox = b.x - st.x, oy = b.y - st.y;
      if (Math.abs(ox) > hw + 50 || oy < -120 || oy > 130) continue;
      const sc = i > 0 ? 0.7 : 1;
      if (oy < -P.ledgeHalf) {
        const f = 1 - (-oy - P.ledgeHalf) / (120 - P.ledgeHalf);
        b.vx += -ox * 2.2 * f * sc * dt; b.vy += 260 * f * sc * dt;
      } else if (oy <= P.ledgeHalf) {
        if (Math.abs(ox) < hw) {
          const k = Math.min(1, 30 * dt);
          if (b.vy < P.fallSpeed) b.vy += (P.fallSpeed - b.vy) * k;
          b.vx *= 1 - Math.min(1, 4 * dt);
        }
      } else {
        const f = 1 - (oy - P.ledgeHalf) / (130 - P.ledgeHalf);
        b.vy += 320 * f * sc * dt;
      }
    }
    // Tides rock the water back and forth (optionally only on one tier).
    for (const td of L.tides) {
      if (td.tier != null && tierAt(s.ly, b.y) !== td.tier) continue;
      const f = td.s * Math.cos(2 * Math.PI * s.t / td.period + (td.phase ?? 0)) * (i > 0 ? 0.6 : 1);
      b.vx += (td.dx ?? 0) * f * dt; b.vy += (td.dy ?? 0) * f * dt;
    }
  }

  // Integrate with water drag.
  const bd = Math.exp(-P.boatDrag * dt), pd = Math.exp(-P.padDrag * dt);
  const py = boat.y;
  boat.vx *= bd; boat.vy *= bd;
  boat.x += boat.vx * dt; boat.y += boat.vy * dt;
  for (const p of s.pads) { p.vx *= pd; p.vy *= pd; p.x += p.vx * dt; p.y += p.vy * dt; }

  // Collisions (two passes for stability).
  for (let pass = 0; pass < 2; pass++) {
    for (const p of s.pads) collidePair(boat, P.boatR, 1, p, p.r, p.m, s, pass === 0);
    for (let i = 0; i < s.pads.length; i++)
      for (let j = i + 1; j < s.pads.length; j++)
        collidePair(s.pads[i], s.pads[i].r, s.pads[i].m, s.pads[j], s.pads[j].r, s.pads[j].m, s, false);
    for (const p of s.pads) collideStatic(p, p.r, L, false, s);
    collideStatic(boat, P.boatR, L, pass === 0, s);
  }

  for (const st of L._streams) if (py < st.y && boat.y >= st.y && Math.abs(boat.x - st.x) < st.w / 2 + 6) s.events.push({ type: 'fall', x: boat.x, y: st.y + P.ledgeHalf });

  // Heading follows motion; faster boats turn quicker.
  const sp = Math.hypot(boat.vx, boat.vy);
  if (sp > 18) {
    const target = Math.atan2(boat.vy, boat.vx);
    let da = target - boat.a;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    boat.a += da * Math.min(1, (sp / 220) * 5 * dt);
  }

  // Koi: a surfaced koi touching the boat tips it over.
  for (let f = 0; f < L.fish.length; f++) {
    if (s.dive[f] > 0) { s.dive[f] -= dt; continue; }
    if (L.menu) continue;
    const fp = fishPos(L.fish[f], s.t, _fp);
    const r = P.boatR + P.koiR;
    if ((boat.x - fp.hx) ** 2 + (boat.y - fp.hy) ** 2 < r * r || (boat.x - fp.x) ** 2 + (boat.y - fp.y) ** 2 < r * r) {
      s.failed = 'koi'; s.events.push({ type: 'fail', cause: 'koi', x: boat.x, y: boat.y }); return;
    }
  }

  // Archers: aim at the boat, fix the aim shortly before letting go, then fire.
  for (let k = 0; k < L.archers.length; k++) {
    const a = L.archers[k];
    const next = (a.phase ?? 1.6) + s.shot[k] * (a.period ?? 3.6);
    if (!s.lock[k] && s.t >= next - P.lockT) s.lock[k] = { x: boat.x, y: boat.y };
    if (s.t >= next) {
      const lk = s.lock[k] || boat, dx = lk.x - a.x, dy = lk.y - a.y, d = Math.hypot(dx, dy);
      if (d > 1) {
        const ux = dx / d, uy = dy / d;
        s.arrows.push({ x: a.x + ux * (P.platR + 8), y: a.y + uy * (P.platR + 8), vx: ux * P.arrowSpeed, vy: uy * P.arrowSpeed, st: -1, pad: -1 });
        s.events.push({ type: 'shoot', k, x: a.x, y: a.y });
      }
      s.shot[k]++; s.lock[k] = null;
    }
  }
  for (let i = s.arrows.length - 1; i >= 0; i--) {
    const ar = s.arrows[i];
    if (ar.st >= 0) { if (s.t - ar.st > 3) s.arrows.splice(i, 1); continue; }
    ar.x += ar.vx * dt; ar.y += ar.vy * dt;
    if ((ar.x - boat.x) ** 2 + (ar.y - boat.y) ** 2 < (P.boatR + 4) ** 2) {
      s.failed = 'arrow'; s.events.push({ type: 'fail', cause: 'arrow', x: boat.x, y: boat.y }); return;
    }
    let stuck = pondSD(ar.x, ar.y) > -4;
    for (const k of L._solids) if (!stuck && (ar.x - k.x) ** 2 + (ar.y - k.y) ** 2 < (k.r + 2) ** 2) stuck = true;
    for (const w of L._walls) if (!stuck && ar.x > w.x0 && ar.x < w.x1 && ar.y > w.y0 && ar.y < w.y1) stuck = true;
    if (!stuck) {
      const dk = L.dock, ex = dk.bx - dk.tx, ey = dk.by - dk.ty;
      let t = ((ar.x - dk.tx) * ex + (ar.y - dk.ty) * ey) / (ex * ex + ey * ey); t = t < 0 ? 0 : t > 1 ? 1 : t;
      if ((ar.x - dk.tx - ex * t) ** 2 + (ar.y - dk.ty - ey * t) ** 2 < (P.dockHalf + 2) ** 2) stuck = true;
    }
    if (!stuck) s.pads.forEach((p, pi) => {
      if (!stuck && (ar.x - p.x) ** 2 + (ar.y - p.y) ** 2 < p.r * p.r * 0.8) { stuck = true; ar.pad = pi; ar.ox = ar.x - p.x; ar.oy = ar.y - p.y; }
    });
    if (stuck) { ar.st = s.t; s.events.push({ type: 'thunk', x: ar.x, y: ar.y }); }
  }

  // Mortars lob shells at where the boat was; cannons fire balls straight down their lane.
  for (let k = 0; k < L.cannons.length; k++) {
    const cn = L.cannons[k], next = (cn.phase ?? 1.6) + s.cshot[k] * (cn.period ?? 4);
    if (s.t < next) continue;
    s.cshot[k]++;
    if (cn.type === 'mortar') {
      s.shells.push({ x0: cn.x, y0: cn.y, tx: boat.x, ty: boat.y, t0: s.t });
    } else {
      const a = cannonAngle(cn, s.t), ux = Math.cos(a), uy = Math.sin(a);
      s.balls.push({ x: cn.x + ux * (P.fortR + P.ballR + 6), y: cn.y + uy * (P.fortR + P.ballR + 6), vx: ux * P.ballSpeed, vy: uy * P.ballSpeed });
    }
    s.events.push({ type: 'fire', k, kind: cn.type || 'cannon', x: cn.x, y: cn.y });
  }
  for (let i = s.shells.length - 1; i >= 0; i--) {
    const sh = s.shells[i];
    if (s.t - sh.t0 < P.shellTime) continue;
    s.shells.splice(i, 1);
    s.events.push({ type: 'boom', x: sh.tx, y: sh.ty });
    if ((boat.x - sh.tx) ** 2 + (boat.y - sh.ty) ** 2 < P.blastR * P.blastR) {
      s.failed = 'cannon'; s.events.push({ type: 'fail', cause: 'cannon', x: boat.x, y: boat.y }); return;
    }
    s.ripples.push({ x: sh.tx, y: sh.ty, age: 0, tier: tierAt(s.ly, sh.ty), hit: new Uint8Array(1 + s.pads.length), fhit: new Uint8Array(s.dive.length), power: P.shellPower });
  }
  for (let i = s.balls.length - 1; i >= 0; i--) {
    const b = s.balls[i];
    b.x += b.vx * dt; b.y += b.vy * dt;
    if ((b.x - boat.x) ** 2 + (b.y - boat.y) ** 2 < (P.boatR + P.ballR) ** 2) {
      s.failed = 'cannon'; s.events.push({ type: 'fail', cause: 'cannon', x: boat.x, y: boat.y }); return;
    }
    let gone = pondSD(b.x, b.y) > -P.ballR;
    for (const k of L._solids) if (!gone && (b.x - k.x) ** 2 + (b.y - k.y) ** 2 < (k.r + P.ballR) ** 2) gone = true;
    for (const w of L._walls) if (!gone && b.x > w.x0 - P.ballR && b.x < w.x1 + P.ballR && b.y > w.y0 - P.ballR && b.y < w.y1 + P.ballR) gone = true;
    if (!gone) {
      const dk = L.dock, ex = dk.bx - dk.tx, ey = dk.by - dk.ty;
      let t = ((b.x - dk.tx) * ex + (b.y - dk.ty) * ey) / (ex * ex + ey * ey); t = t < 0 ? 0 : t > 1 ? 1 : t;
      if ((b.x - dk.tx - ex * t) ** 2 + (b.y - dk.ty - ey * t) ** 2 < (P.dockHalf + P.ballR) ** 2) gone = true;
    }
    for (const p of s.pads) if (!gone && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (p.r + P.ballR) ** 2) {
      gone = true; p.vx += b.vx * 0.5 / p.m; p.vy += b.vy * 0.5 / p.m; // the pad soaks it up and drifts
    }
    if (gone) { s.balls.splice(i, 1); s.events.push({ type: 'plop', x: b.x, y: b.y }); }
  }

  // Silver fish for the net: touch them to catch them.
  for (let i = 0; i < L.catch.length; i++) {
    if (s.caught[i]) continue;
    const fp = fishPos(L.catch[i], s.t, _fp), r = P.boatR + P.catchR;
    if ((boat.x - fp.x) ** 2 + (boat.y - fp.y) ** 2 < r * r) { s.caught[i] = true; s.events.push({ type: 'catch', i, x: fp.x, y: fp.y }); }
  }

  // Fireflies and goal.
  for (let i = 0; i < L.flies.length; i++) {
    if (s.flies[i]) continue;
    const f = L.flies[i];
    if ((boat.x - f.x) ** 2 + (boat.y - f.y) ** 2 < P.flyR * P.flyR) {
      s.flies[i] = true; s.events.push({ type: 'fly', i, x: f.x, y: f.y });
    }
  }
  const d = L.dock;
  const inGoal = (boat.x - d.gx) ** 2 + (boat.y - d.gy) ** 2 < P.goalR * P.goalR;
  if (inGoal) {
    if (s.caught.every(Boolean)) { s.won = true; s.events.push({ type: 'win' }); }
    else if (!s.inGoal) s.events.push({ type: 'locked' });
  }
  s.inGoal = inGoal;
}

export function cannonAngle(cn, t) { return (cn.a ?? 0) + (cn.sweep ?? 0) * Math.sin(t * (cn.sweepSpeed ?? 0.6)); }

export function atRest(s) {
  if (s.ripples.length || s.pushes.length) return false;
  if (Math.hypot(s.boat.vx, s.boat.vy) > 10) return false;
  for (const p of s.pads) if (Math.hypot(p.vx, p.vy) > 10) return false;
  return true;
}

// Star rating: the solver's par is pixel-perfect, so 3 stars allow one spare tap. Fireflies add a bonus star.
export function starsFor(taps, par, fliesAll, hasFlies) {
  let st = taps <= par + 1 ? 3 : taps <= par + 3 ? 2 : 1;
  if (hasFlies && fliesAll) st = Math.min(3, st + 1);
  return st;
}
