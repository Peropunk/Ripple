// Ripple — the lands between ponds. Pip, the little paper sailor, goes ashore: gather the treasures,
// fend off the island's monsters with pebbles, and walk back to the boat to sail on.
// Logic (prepareLand / createLand / landTap / landStep) is pure; drawLand paints with the game's Renderer.
import { POND, pondSD } from './sim.js';
import { pondPath, drawSkin } from './render.js';

export const LP = {
  pipR: 18, speed: 215, hearts: 3, inv: 1.3,
  throwCd: 0.36, pebbleSpeed: 800, pebbleRange: 580,
  pickR: 38, shipR: 82, seedSpeed: 300,
  lightR: 66, lightT: 1.2, // stand this close to a beacon for this long to light it
};

const FOE = {
  crab:   { r: 22, hp: 1, speed: 90 },
  slime:  { r: 23, hp: 2, speed: 80 },
  beetle: { r: 24, hp: 2, speed: 70 },
  bat:    { r: 18, hp: 1, speed: 128, fly: true },
  thorn:  { r: 24, hp: 2, speed: 0, still: true },
  boss:   { r: 50, hp: 10, speed: 62 },
};

export const ITEMS = {
  shell: 'sea shells', crystal: 'crystals', berry: 'glowberries', lotus: 'lotus seeds', conch: 'conch shells',
  feather: 'feathers', jade: 'jade coins', pearl: 'pearls', acorn: 'acorns', coin: 'gold coins', stone: 'river stones',
  star: 'starfish', sun: 'sunstones', fly: 'fireflies', oil: 'lamp oils', gift: 'gifts for home',
};

export const BOSSES = { crab: 'the Crab King', golem: 'the Stone Golem', wolf: 'the Shadow Wolf', kraken: 'the Storm Kraken' };

// ── geometry ────────────────────────────────────────────────
const CELL = 25, GW = 36, GH = 64;
const nrm = { nx: 0, ny: 0 };

function solidAt(d, x, y, pad, pools = true) {
  for (const s of d._solid) if ((x - s.x) ** 2 + (y - s.y) ** 2 < (s.r + pad) ** 2) return true;
  if (pools) for (const [px, py, pr] of d.pools) if ((x - px) ** 2 + (y - py) ** 2 < (pr + pad) ** 2) return true;
  return false;
}
export function landFree(d, x, y, pad = LP.pipR) { return pondSD(x, y) < -pad && !solidAt(d, x, y, pad); }

export function prepareLand(L) {
  const d = L.land;
  if (d._ready) return L;
  for (const k of ['trees', 'rocks', 'pools', 'foes', 'items', 'heals', 'beacons']) d[k] = d[k] || [];
  // mission: gather (treasures), hunt (every monster), beacons (light them all), survive (hold out while monsters keep coming)
  d.mission = d.mission || 'gather';
  d.item = d.item || 'shell';
  d.ship = d.ship || { x: 450, y: 1590 };
  d.start = d.start || { x: d.ship.x, y: POND.y + POND.h - 64 };
  d._solid = [
    ...d.trees.map(([x, y, r]) => ({ x, y, r: r * 0.55 })), // the trunk and the base of the canopy
    ...d.rocks.map(([x, y, r]) => ({ x, y, r })),
    ...d.foes.filter(f => f.kind === 'thorn').map(f => ({ x: f.x, y: f.y, r: FOE.thorn.r })),
    ...(d.tower ? [{ x: d.tower.x, y: d.tower.y, r: 46 }] : []),
    ...d.beacons.map(([x, y]) => ({ x, y, r: 16 })),
  ];
  d._grid = new Uint8Array(GW * GH);
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++)
    d._grid[gy * GW + gx] = landFree(d, gx * CELL + CELL / 2, gy * CELL + CELL / 2, LP.pipR + 3) ? 0 : 1;
  d._ready = true;
  return L;
}

function clearLine(d, ax, ay, bx, by, pad, pools = true, from = 0) {
  const len = Math.hypot(bx - ax, by - ay), n = Math.ceil(len / 8);
  for (let k = 1; k <= n; k++) {
    if (k / n * len < from) continue; // skip the shooter's own body
    const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n;
    if (pad ? !landFreeP(d, x, y, pad, pools) : solidAt(d, x, y, 0, false)) return false;
  }
  return true;
}
const landFreeP = (d, x, y, pad, pools) => pondSD(x, y) < -pad && !solidAt(d, x, y, pad, pools);

// A* on a coarse grid, then string-pulled into a few straight legs.
export function findPath(d, sx, sy, tx, ty) {
  if (clearLine(d, sx, sy, tx, ty, LP.pipR + 1) && landFree(d, tx, ty)) return [{ x: tx, y: ty }];
  const cl = (v, m) => Math.max(0, Math.min(m - 1, v));
  const near = (x, y) => {
    const cx = cl(Math.floor(x / CELL), GW), cy = cl(Math.floor(y / CELL), GH);
    let best = -1, bd = 1e9;
    for (let r = 0; r <= 7 && best < 0; r++) for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      const gx = cx + ox, gy = cy + oy;
      if (gx < 0 || gy < 0 || gx >= GW || gy >= GH || d._grid[gy * GW + gx]) continue;
      const dd = (gx * CELL + CELL / 2 - x) ** 2 + (gy * CELL + CELL / 2 - y) ** 2;
      if (dd < bd) { bd = dd; best = gy * GW + gx; }
    }
    return best;
  };
  const s = near(sx, sy), g = near(tx, ty);
  if (s < 0 || g < 0) return null;
  const gs = new Float64Array(GW * GH).fill(1e9), from = new Int32Array(GW * GH).fill(-1), closed = new Uint8Array(GW * GH);
  const hx = g % GW, hy = (g / GW) | 0;
  const h = (i) => { const dx = Math.abs(i % GW - hx), dy = Math.abs(((i / GW) | 0) - hy); return (dx + dy - 0.586 * Math.min(dx, dy)) * CELL; };
  const heap = [[h(s), s]]; gs[s] = 0;
  const push = (e) => { heap.push(e); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  while (heap.length) {
    const [, i] = pop();
    if (closed[i]) continue; closed[i] = 1;
    if (i === g) break;
    const gx = i % GW, gy = (i / GW) | 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if (!ox && !oy) continue;
      const nx = gx + ox, ny = gy + oy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const j = ny * GW + nx;
      if (d._grid[j] || closed[j]) continue;
      if (ox && oy && (d._grid[gy * GW + nx] || d._grid[ny * GW + gx])) continue; // no corner cutting
      const ng = gs[i] + (ox && oy ? 1.414 : 1) * CELL;
      if (ng < gs[j]) { gs[j] = ng; from[j] = i; push([ng + h(j), j]); }
    }
  }
  if (!closed[g]) return null;
  const cells = [];
  for (let i = g; i >= 0; i = from[i]) cells.push({ x: (i % GW) * CELL + CELL / 2, y: ((i / GW) | 0) * CELL + CELL / 2 });
  cells.reverse();
  if (landFree(d, tx, ty)) cells.push({ x: tx, y: ty });
  const pts = [{ x: sx, y: sy }, ...cells], out = [];
  for (let i = 0; i < pts.length - 1;) {
    let j = pts.length - 1;
    while (j > i + 1 && !clearLine(d, pts[i].x, pts[i].y, pts[j].x, pts[j].y, LP.pipR + 1)) j--;
    out.push(pts[j]); i = j;
  }
  return out;
}

// Every treasure, every heart berry and the boat can be walked to from the landing spot.
export function landReachable(L) {
  prepareLand(L);
  const d = L.land, bad = [];
  const goals = [...d.items.map((p, i) => ['item ' + i, p]), ...d.heals.map((p, i) => ['heal ' + i, p]), ...d.beacons.map((p, i) => ['beacon ' + i, p]), ['boat', [d.ship.x, Math.min(d.ship.y, POND.y + POND.h - LP.pipR - 6)]]];
  for (const [name, [x, y]] of goals) {
    const path = findPath(d, d.start.x, d.start.y, x, y);
    const end = path && path[path.length - 1];
    if (!end || Math.hypot(end.x - x, end.y - y) > (name === 'boat' ? LP.shipR : name.startsWith('beacon') ? LP.lightR : LP.pickR) - 4) bad.push(name);
  }
  if (!landFree(d, d.start.x, d.start.y)) bad.push('start');
  return bad;
}

// ── state ───────────────────────────────────────────────────
export function createLand(L) {
  prepareLand(L);
  const d = L.land;
  fx.length = 0;
  return {
    t: 0, land: true, mission: d.mission, goalTime: d.time || 0, spawnT: d.first ?? 2.5, lastSec: -1, killed: 0,
    lit: d.beacons.map(() => false), charge: d.beacons.map(() => 0),
    pip: { x: d.start.x, y: d.start.y, kx: 0, ky: 0, face: 1, walk: 0, moving: false, hearts: LP.hearts, inv: 0, path: [] },
    foes: d.foes.map(mkFoe),
    got: d.items.map(() => false), healed: d.heals.map(() => false),
    pebbles: [], seeds: [], cd: 0, mark: null, throws: 0,
    won: false, failed: null, taps: 0, events: [],
  };
}

function mkFoe(f) {
  const b = FOE[f.kind];
  return { ...f, ax: f.x, ay: f.y, r: f.r ?? b.r, hp: f.hp ?? b.hp, hp0: f.hp ?? b.hp, speed: f.speed ?? b.speed,
    st: 'idle', sT: Math.random() * 0.5, tgt: 0, dx: 0, dy: 1, hurt: 0, dead: false, shot: f.phase ?? 1.6, kx: 0, ky: 0, wx: f.x, wy: f.y, ph: 0, spin: 0 };
}

// What the HUD shows for the island's mission: [count, label].
export function landGoal(st, L) {
  const d = L.land;
  if (st.mission === 'hunt') return [`${st.foes.filter(f => f.dead).length}/${st.foes.length}`, 'monsters'];
  if (st.mission === 'beacons') return [`${st.lit.filter(Boolean).length}/${d.beacons.length}`, 'beacons'];
  if (st.mission === 'survive') { const left = Math.max(0, Math.ceil(st.goalTime - st.t)); return left ? [`${left}s`, 'hold on'] : ['0s', 'go!']; }
  return [`${st.got.filter(Boolean).length}/${d.items.length}`, ITEMS[d.item].split(' ').slice(-1)[0]];
}

// Where the boat is drawn: moored beside the jetty (the walk-back goal is still the jetty, d.ship).
export const boatSpot = (d) => ({ x: d.ship.x + 62, y: d.ship.y + 44 });

const ready = (st) => st.got.every(Boolean) && st.lit.every(Boolean)
  && (st.mission === 'hunt' ? st.foes.every(f => f.dead) : st.foes.every(f => f.kind !== 'boss' || f.dead))
  && (st.mission !== 'survive' || st.t >= st.goalTime);

export function landTap(st, L, x, y) {
  if (st.won || st.failed) return null;
  const d = L.land, p = st.pip;
  let best = null, bd = 1e9;
  for (const f of st.foes) if (!f.dead) { const dd = Math.hypot(f.x - x, f.y - y); if (dd < f.r + 48 && dd < bd) { bd = dd; best = f; } }
  if (best) {
    if (st.cd > 0) return 'cool';
    const dx = best.x - p.x, dy = best.y - 6 - p.y, dl = Math.hypot(dx, dy) || 1;
    st.pebbles.push({ x: p.x + dx / dl * 14, y: p.y - 8 + dy / dl * 14, vx: dx / dl * LP.pebbleSpeed, vy: dy / dl * LP.pebbleSpeed, d: 0, len: dl });
    st.cd = LP.throwCd; st.throws++;
    if (Math.abs(dx) > 2) p.face = dx > 0 ? 1 : -1;
    p.toss = 0.25;
    st.events.push({ type: 'throw', x: p.x, y: p.y });
    return 'throw';
  }
  if (Math.hypot(x - d.ship.x, y - d.ship.y) < 100) { x = d.ship.x; y = Math.min(y, POND.y + POND.h - LP.pipR - 8); }
  for (const [bx, by] of d.beacons) if (Math.hypot(x - bx, y - by) < 50) { // tapped a beacon: stand right beside it, on Pip's side
    const a0 = Math.atan2(p.y - by, p.x - bx);
    for (let k = 0; k < 12; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, tx = bx + Math.cos(a) * 40, ty = by + Math.sin(a) * 40; if (landFree(d, tx, ty)) { x = tx; y = ty; break; } }
    break;
  }
  const path = findPath(d, p.x, p.y, x, y);
  if (!path) return null;
  p.path = path;
  const e = path[path.length - 1];
  st.mark = { x: e.x, y: e.y, t: st.t };
  return 'walk';
}

function pushOut(d, b, r, pools) {
  let hit = false;
  for (const s of d._solid) {
    const dx = b.x - s.x, dy = b.y - s.y, rr = s.r + r, d2 = dx * dx + dy * dy;
    if (d2 < rr * rr && d2 > 1e-6) { const dl = Math.sqrt(d2); b.x = s.x + dx / dl * rr; b.y = s.y + dy / dl * rr; hit = true; }
  }
  if (pools) for (const [px, py, pr] of d.pools) {
    const dx = b.x - px, dy = b.y - py, rr = pr + r, d2 = dx * dx + dy * dy;
    if (d2 < rr * rr && d2 > 1e-6) { const dl = Math.sqrt(d2); b.x = px + dx / dl * rr; b.y = py + dy / dl * rr; hit = true; }
  }
  const sd = pondSD(b.x, b.y, nrm);
  if (sd > -r) { b.x -= nrm.nx * (sd + r); b.y -= nrm.ny * (sd + r); hit = true; }
  return hit;
}

function hurtPip(st, fx, fy) {
  const p = st.pip;
  if (p.inv > 0 || st.won || st.failed) return false;
  p.hearts--; p.inv = LP.inv;
  const dx = p.x - fx, dy = p.y - fy, dl = Math.hypot(dx, dy) || 1;
  p.kx = dx / dl * 330; p.ky = dy / dl * 330; p.path = [];
  st.events.push({ type: 'hurt', x: p.x, y: p.y, hearts: p.hearts });
  if (p.hearts <= 0) { st.failed = 'down'; st.events.push({ type: 'fail', cause: 'down', x: p.x, y: p.y }); }
  return true;
}

function hitFoe(st, f, ux, uy) {
  f.hp--; f.hurt = 0.22;
  const kb = f.kind === 'boss' ? 50 : f.kind === 'thorn' ? 0 : 220;
  f.kx += ux * kb; f.ky += uy * kb;
  if (f.kind === 'beetle' && f.st === 'wind') { f.st = 'stun'; f.sT = 0; }
  st.events.push({ type: 'smack', x: f.x, y: f.y, boss: f.kind === 'boss' });
  if (f.hp <= 0) {
    f.dead = true; f.deadT = st.t;
    st.events.push({ type: 'kill', x: f.x, y: f.y, boss: f.kind === 'boss', kind: f.kind });
  }
}

function shoot(st, x, y, ang, speed, big = 0, off = 32) {
  st.seeds.push({ x: x + Math.cos(ang) * off, y: y + Math.sin(ang) * off, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: 0, big });
}

function toward(f, tx, ty, sp) {
  const dx = tx - f.x, dy = ty - f.y, dl = Math.hypot(dx, dy);
  if (dl < 1) return [0, 0];
  const s = Math.min(sp, dl * 8);
  return [dx / dl * s, dy / dl * s];
}

function wander(f, rad) {
  if (Math.hypot(f.wx - f.x, f.wy - f.y) < 10 || f.sT > 3.5) {
    const a = Math.random() * 6.283, r = Math.random() * rad;
    f.wx = f.ax + Math.cos(a) * r; f.wy = f.ay + Math.sin(a) * r; f.sT = 0;
  }
}

export function landStep(st, L, dt) {
  st.t += dt;
  if (st.won || st.failed) return;
  const d = L.land, p = st.pip;
  st.cd = Math.max(0, st.cd - dt); p.inv = Math.max(0, p.inv - dt); p.toss = Math.max(0, (p.toss || 0) - dt);

  // Pip walks his path; knockback rides on top.
  let mvx = 0, mvy = 0;
  while (p.path.length) {
    const q = p.path[0], dx = q.x - p.x, dy = q.y - p.y, dl = Math.hypot(dx, dy);
    if (dl < 4) { p.path.shift(); continue; }
    const sp = Math.min(LP.speed, dl / dt);
    mvx = dx / dl * sp; mvy = dy / dl * sp;
    if (Math.abs(dx) > 2) p.face = dx > 0 ? 1 : -1;
    break;
  }
  p.moving = !!(mvx || mvy);
  if (p.moving) p.walk += dt;
  const kd = Math.exp(-7 * dt); p.kx *= kd; p.ky *= kd;
  p.x += (mvx + p.kx) * dt; p.y += (mvy + p.ky) * dt;
  pushOut(d, p, LP.pipR, true);

  // treasures, heart berries, the boat
  d.items.forEach(([x, y], i) => {
    if (st.got[i] || Math.hypot(p.x - x, p.y - y) > LP.pickR) return;
    st.got[i] = true;
    const n = st.got.filter(Boolean).length;
    st.events.push({ type: 'item', i, x, y, n });
  });
  d.heals.forEach(([x, y], i) => {
    if (st.healed[i] || p.hearts >= LP.hearts || Math.hypot(p.x - x, p.y - y) > LP.pickR) return;
    st.healed[i] = true; p.hearts++;
    st.events.push({ type: 'heal', x, y, hearts: p.hearts });
  });
  // beacons catch fire while Pip stands beside them
  d.beacons.forEach(([x, y], i) => {
    if (st.lit[i]) return;
    const near = Math.hypot(p.x - x, p.y - y) < LP.lightR;
    st.charge[i] = near ? st.charge[i] + dt : Math.max(0, st.charge[i] - dt * 0.6);
    if (st.charge[i] >= LP.lightT) { st.lit[i] = true; st.events.push({ type: 'lit', i, x, y, n: st.lit.filter(Boolean).length }); }
  });
  // hold out: monsters keep arriving from the shore until the time is up
  if (st.mission === 'survive') {
    const left = Math.max(0, Math.ceil(st.goalTime - st.t));
    if (left !== st.lastSec) { st.lastSec = left; st.events.push({ type: 'tick', left }); }
    if (st.t < st.goalTime) {
      st.spawnT -= dt;
      const alive = st.foes.filter(f => !f.dead).length;
      if (st.spawnT <= 0 && alive < (d.max ?? 6)) {
        st.spawnT = d.every ?? 3.5;
        const kinds = d.spawn || ['crab'], kind = kinds[(Math.random() * kinds.length) | 0];
        for (let n = 0; n < 30; n++) {
          const x = POND.x + 80 + Math.random() * (POND.w - 160), y = POND.y + 80 + Math.random() * (POND.h - 220);
          if (!landFree(d, x, y, 28) || Math.hypot(x - p.x, y - p.y) < 380) continue;
          st.foes.push(mkFoe({ kind, x, y, aggro: 2000 }));
          st.events.push({ type: 'spawn', x, y, kind });
          break;
        }
      }
    }
  }
  if (!st.readyFired && ready(st)) { st.readyFired = true; const b = boatSpot(d); st.events.push({ type: 'allfound', x: b.x, y: b.y }); }
  if (st.readyFired && Math.hypot(p.x - d.ship.x, p.y - d.ship.y) < LP.shipR) {
    st.won = true; p.path = [];
    st.events.push({ type: 'win' });
    return;
  }

  // monsters
  for (const f of st.foes) {
    if (f.dead) continue;
    f.hurt = Math.max(0, f.hurt - dt); f.sT += dt;
    const dxp = p.x - f.x, dyp = p.y - f.y, dp = Math.hypot(dxp, dyp) || 1;
    let vx = 0, vy = 0, harmless = false;
    if (f.kind === 'crab') {
      let tx, ty;
      if (dp < (f.aggro ?? 130)) { tx = p.x; ty = p.y; }
      else if (f.to) { const tg = f.tgt ? [f.ax, f.ay] : f.to; tx = tg[0]; ty = tg[1]; if (Math.hypot(tx - f.x, ty - f.y) < 8) f.tgt ^= 1; }
      else { const rad = f.rad ?? 80, a = f.sT * (f.speed / rad) + (f.phase ?? 0); tx = f.ax + Math.cos(a) * rad; ty = f.ay + Math.sin(a) * rad * 0.7; }
      [vx, vy] = toward(f, tx, ty, f.speed * (dp < (f.aggro ?? 130) ? 1.5 : 1));
    } else if (f.kind === 'slime') {
      f.ph = (f.sT % 0.9) / 0.9;
      const chase = dp < (f.aggro ?? 300);
      if (!chase) wander(f, f.rad ?? 110);
      if (f.ph < 0.5) [vx, vy] = toward(f, chase ? p.x : f.wx, chase ? p.y : f.wy, f.speed * 2 * Math.sin(f.ph / 0.5 * Math.PI));
    } else if (f.kind === 'beetle' || (f.kind === 'boss' && f.lunge)) {
      const boss = f.kind === 'boss';
      if (f.st === 'idle' || f.st === 'chase') {
        if (boss) [vx, vy] = toward(f, p.x, p.y, f.speed * (f.hp <= f.hp0 / 2 ? 1.35 : 1));
        else { wander(f, f.rad ?? 120); [vx, vy] = toward(f, f.wx, f.wy, f.speed * 0.55); }
        const ready = boss ? (f.lungeT = (f.lungeT ?? 2.5) - dt) <= 0 : true;
        if (ready && dp < (f.aggro ?? 380) && clearLine(d, f.x, f.y, p.x, p.y, 0, false, f.r + 4)) { f.st = 'wind'; f.sT = 0; f.cdx = dxp / dp; f.cdy = dyp / dp; }
      } else if (f.st === 'wind') {
        f.dx = f.cdx; f.dy = f.cdy;
        if (f.sT > (boss ? 0.55 : 0.6)) { f.st = 'charge'; f.sT = 0; st.events.push({ type: 'charge', x: f.x, y: f.y }); }
      } else if (f.st === 'charge') {
        vx = f.cdx * (boss ? 500 : 430); vy = f.cdy * (boss ? 500 : 430);
        if (f.sT > (boss ? 0.75 : 0.95)) { f.st = 'rest'; f.sT = 0; }
      } else if (f.st === 'stun') {
        harmless = true;
        if (f.sT > 1.4) { f.st = 'idle'; f.sT = 0; }
      } else if (f.st === 'rest') {
        if (f.sT > 0.7) { f.st = 'idle'; f.sT = 0; f.lungeT = 3.2 + Math.random(); }
      }
    } else if (f.kind === 'bat') {
      if (f.st === 'back') {
        [vx, vy] = toward(f, f.ax, f.ay, f.speed);
        if (f.sT > 1.8) { f.st = 'idle'; f.sT = 0; }
      } else if (dp < (f.aggro ?? 290)) [vx, vy] = toward(f, p.x, p.y, f.speed);
      else [vx, vy] = toward(f, f.ax + Math.sin(f.sT * 1.3) * 70, f.ay + Math.sin(f.sT * 2.6) * 34, f.speed * 0.8);
    } else if (f.kind === 'thorn') {
      f.shot -= dt;
      f.wind = f.shot < 0.45 ? 1 - Math.max(0, f.shot) / 0.45 : 0;
      if (f.shot <= 0) {
        f.shot = f.every ?? 2.4;
        if (dp < (f.aggro ?? 560) && clearLine(d, f.x, f.y, p.x, p.y, 0, false, f.r + 8)) { shoot(st, f.x, f.y, Math.atan2(dyp, dxp), LP.seedSpeed); st.events.push({ type: 'spit', x: f.x, y: f.y }); }
      }
    }
    if (f.kind === 'boss') {
      const rage = f.hp <= f.hp0 / 2;
      if (!f.lunge) [vx, vy] = toward(f, p.x, p.y, f.speed * (f.drift ? 0.4 : 1) * (rage ? 1.35 : 1));
      f.shot -= dt;
      f.wind = f.shot < 0.6 ? 1 - Math.max(0, f.shot) / 0.6 : 0;
      if (f.shot <= 0) {
        f.shot = (f.every ?? 3.2) * (rage ? 0.75 : 1);
        const n = (f.ring ?? 10) + (rage ? 4 : 0), off = (f.spin += 0.37);
        for (let k = 0; k < n; k++) shoot(st, f.x, f.y, off + k / n * Math.PI * 2, 230, 1);
        if (f.triple) for (const da of [-0.22, 0, 0.22]) shoot(st, f.x, f.y, Math.atan2(dyp, dxp) + da, 330, 1);
        st.events.push({ type: 'roar', x: f.x, y: f.y });
      }
    }
    const fd = Math.exp(-6 * dt); f.kx *= fd; f.ky *= fd;
    f.x += (vx + f.kx) * dt; f.y += (vy + f.ky) * dt;
    if (vx || vy) { const vl = Math.hypot(vx, vy); f.dx = vx / vl; f.dy = vy / vl; }
    if (FOE[f.kind].fly) { const sd = pondSD(f.x, f.y, nrm); if (sd > -f.r) { f.x -= nrm.nx * (sd + f.r); f.y -= nrm.ny * (sd + f.r); } }
    else if (!FOE[f.kind].still) {
      const bonk = pushOut(d, f, f.r, true);
      if (bonk && f.st === 'charge') { f.st = 'stun'; f.sT = 0; st.events.push({ type: 'bonk', x: f.x, y: f.y }); }
    }
    if (!harmless && dp < f.r + LP.pipR - 4) {
      if (hurtPip(st, f.x, f.y) && f.kind === 'bat') { f.st = 'back'; f.sT = 0; }
      if (st.failed) return;
    }
  }
  // monsters don't stack on top of each other
  for (let i = 0; i < st.foes.length; i++) for (let j = i + 1; j < st.foes.length; j++) {
    const a = st.foes[i], b = st.foes[j];
    if (a.dead || b.dead || FOE[a.kind].still || FOE[b.kind].still) continue;
    const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r, d2 = dx * dx + dy * dy;
    if (d2 < rr * rr && d2 > 1e-6) { const dl = Math.sqrt(d2), push = (rr - dl) / 2; a.x -= dx / dl * push; a.y -= dy / dl * push; b.x += dx / dl * push; b.y += dy / dl * push; }
  }

  // pebbles
  for (let i = st.pebbles.length - 1; i >= 0; i--) {
    const pb = st.pebbles[i];
    pb.x += pb.vx * dt; pb.y += pb.vy * dt; pb.d += LP.pebbleSpeed * dt;
    let gone = false;
    for (const f of st.foes) {
      if (f.dead || (pb.x - f.x) ** 2 + (pb.y - f.y) ** 2 > (f.r + 8) ** 2) continue;
      hitFoe(st, f, pb.vx / LP.pebbleSpeed, pb.vy / LP.pebbleSpeed); gone = true; break;
    }
    if (!gone && solidAt(d, pb.x, pb.y, 0, false)) { gone = true; st.events.push({ type: 'plink', x: pb.x, y: pb.y }); }
    if (!gone && (pb.d > LP.pebbleRange || pondSD(pb.x, pb.y) > 30)) { gone = true; st.events.push({ type: 'drop', x: pb.x, y: pb.y }); }
    if (gone) st.pebbles.splice(i, 1);
  }
  // seeds and spines
  for (let i = st.seeds.length - 1; i >= 0; i--) {
    const s = st.seeds[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.life += dt;
    let gone = s.life > 4 || pondSD(s.x, s.y) > 40 || solidAt(d, s.x, s.y, 0, false);
    if (!gone && (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < (LP.pipR + 6 + s.big * 2) ** 2) { gone = true; hurtPip(st, s.x - s.vx, s.y - s.vy); if (st.failed) return; }
    if (gone) st.seeds.splice(i, 1);
  }
}

export const landStars = (st) => Math.max(1, st.pip.hearts);

// ── drawing ─────────────────────────────────────────────────
// path: trail colour. deco: which scenery the island is dressed with.
export const GROUNDS = {
  meadow:   { grass: ['#a8de80', '#84c761'], sand: '#f5e1aa', path: '#e8d39e', tree: ['#4fa85a', '#3b8c49', '#72c46c'], style: 'round', sea: ['#47c9da', '#1589b0'], pool: ['#8be8ea', '#2aa7c9'], specks: ['#ffffff', '#ff9fb4', '#ffd75e', '#c9a8ff'], deco: 'meadow', amb: 'butterfly' },
  rocky:    { grass: ['#b9d98f', '#97c06e'], sand: '#efe0b8', path: '#dcd2b8', tree: ['#5a9a5c', '#46804b', '#78b371'], style: 'round', sea: ['#4fb8e0', '#1a78b5'], pool: ['#8adff5', '#2a98dc'], specks: ['#ffffff', '#ffd75e'], deco: 'rocky', amb: 'butterfly' },
  marsh:    { grass: ['#9cc884', '#78ab66'], sand: '#dcd7a6', path: '#bdb68e', tree: ['#3f8a5a', '#2f7049', '#5ea36f'], style: 'round', sea: ['#47c4b4', '#14877f'], pool: ['#9ad8b4', '#3c917c'], specks: ['#ffffff', '#ff9fd0', '#fff07a'], deco: 'marsh', amb: 'dragonfly', lilies: true },
  desert:   { grass: ['#f2d99c', '#e3bf78'], sand: '#fbecc6', path: '#e2bc7c', tree: ['#9bb65e', '#7b9847', '#b4cf72'], style: 'palm', sea: ['#4fd0d8', '#1a95b4'], pool: ['#97eef0', '#2cbfcf'], specks: ['#e0a860', '#ffffff'], deco: 'desert', amb: 'wisp' },
  garden:   { grass: ['#a3dc93', '#7fc47a'], sand: '#f3e6c2', path: '#e4dccb', tree: ['#f29abd', '#dc74a0', '#f8bfd6'], style: 'round', sea: ['#45c2d6', '#1484ae'], pool: ['#7fe3dc', '#15a0b6'], specks: ['#ffffff', '#ffb6d0', '#ffd75e'], deco: 'garden', amb: 'petal', lilies: true, stones: true },
  beach:    { grass: ['#f4e2ae', '#e8cd8c'], sand: '#fff1cc', path: '#fff4d8', tree: ['#3f9a56', '#2f7d45', '#62bf6e'], style: 'palm', sea: ['#3fd2df', '#0f93bd'], pool: ['#8ff0ee', '#1fb2c8'], specks: ['#ffffff', '#ff9a8a'], deco: 'beach', amb: 'gull' },
  autumn:   { grass: ['#dcc47c', '#c6a55c'], sand: '#f3e2b8', path: '#b89262', tree: ['#dd6a2c', '#b6502a', '#f2a142'], style: 'round', sea: ['#4ab8c9', '#16809e'], pool: ['#8fe6d2', '#25a0b4'], specks: ['#ffffff', '#ffb24d', '#d94f2b'], deco: 'autumn', amb: 'leaf' },
  volcanic: { grass: ['#78645c', '#5e4d47'], sand: '#a59284', path: '#4a3e3a', tree: ['#46403c', '#332d2a', '#5d544c'], style: 'round', sea: ['#3a7fa3', '#1b4f74'], pool: ['#ffc25a', '#e0481c'], lava: true, specks: ['#ffb347', '#ff7a3a'], deco: 'volcanic', amb: 'ember' },
  night:    { grass: ['#3c6466', '#2c4f52'], sand: '#7b8aa0', path: '#55707a', tree: ['#22504c', '#183c3a', '#2f6660'], style: 'round', sea: ['#24467a', '#11264d'], pool: ['#3b6ea8', '#1a3a6b'], specks: ['#cfe3ff', '#fff3a0'], night: true, deco: 'night', amb: 'firefly' },
  golden:   { grass: ['#e6d98c', '#cdbd68'], sand: '#fbe6bd', path: '#f3dcaa', tree: ['#e0913a', '#c46e2a', '#f2b45a'], style: 'round', sea: ['#f5a98a', '#8a7fd6'], pool: ['#ffd1b8', '#9a8ae0'], specks: ['#ffffff', '#ffd75e', '#ff9fb4'], deco: 'meadow', amb: 'butterfly', warm: true },
};

const fx = [];
function burst(x, y, color, n = 10, sp = 120, r = 4, life = 0.6) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = sp * (0.4 + Math.random() * 0.8);
    fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: life * (0.7 + Math.random() * 0.6), r: r * (0.6 + Math.random() * 0.8), color });
  }
}
function ring(x, y, color, r0 = 10, r1 = 70, life = 0.5) { fx.push({ ring: true, x, y, t: 0, life, r0, r1, color }); }
export function landFx(e) {
  if (e.type === 'item') { burst(e.x, e.y, '255,226,120', 18, 170, 4.5); ring(e.x, e.y, '255,240,180'); ring(e.x, e.y, '255,255,255', 6, 40, 0.35); }
  else if (e.type === 'heal') { burst(e.x, e.y, '255,120,140', 14, 140, 4); ring(e.x, e.y, '255,170,180'); }
  else if (e.type === 'smack') { burst(e.x, e.y, '255,255,255', e.boss ? 10 : 7, 150, 3.5, 0.35); ring(e.x, e.y, '255,255,255', 6, 34, 0.22); }
  else if (e.type === 'kill') { burst(e.x, e.y, '255,255,255', e.boss ? 40 : 16, e.boss ? 260 : 150, e.boss ? 9 : 6, 0.8); burst(e.x, e.y, '255,214,120', e.boss ? 20 : 6, 200, 3, 0.7); ring(e.x, e.y, '255,255,255', 10, e.boss ? 200 : 80, 0.6); }
  else if (e.type === 'hurt') { burst(e.x, e.y, '255,110,110', 10, 150, 4, 0.5); }
  else if (e.type === 'plink' || e.type === 'drop') burst(e.x, e.y, '230,225,210', 5, 80, 2.5, 0.35);
  else if (e.type === 'bonk') { burst(e.x, e.y, '255,240,170', 8, 120, 3, 0.5); }
  else if (e.type === 'allfound') { ring(e.x, e.y, '255,236,150', 20, 140, 0.9); ring(e.x, e.y, '255,255,255', 10, 90, 0.6); }
  else if (e.type === 'roar') ring(e.x, e.y, '255,120,120', 40, 160, 0.5);
  else if (e.type === 'lit') { burst(e.x, e.y - 30, '255,190,90', 22, 180, 4.5, 0.8); ring(e.x, e.y - 20, '255,214,120', 10, 110, 0.7); }
  else if (e.type === 'spawn') { burst(e.x, e.y, '200,170,255', 14, 110, 4, 0.6); ring(e.x, e.y, '190,160,255', 8, 60, 0.5); }
}

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
function rgbOf(hex) { const n = parseInt(hex.slice(1), 16); return `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; }
function mix(hex, to, t) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = (sh) => Math.round((a >> sh & 255) * (1 - t) + (b >> sh & 255) * t);
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}
const lighten = (h, t) => mix(h, '#ffffff', t), darken = (h, t) => mix(h, '#10141a', t);
function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, 7); }
function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, 7); }

// point on the island outline (the pond's rounded rect), inset by `off`
function rimPoint(t, off) {
  const x0 = POND.x + off, y0 = POND.y + off, w = POND.w - off * 2, h = POND.h - off * 2, r = POND.r - off;
  const sw = w - 2 * r, sh = h - 2 * r, arc = Math.PI * r / 2, per = 2 * sw + 2 * sh + 4 * arc;
  let dd = (t % 1) * per;
  const segs = [
    [sw, (u) => [x0 + r + u, y0]], [arc, (u) => { const a = -Math.PI / 2 + u / r; return [x0 + w - r + Math.cos(a) * r, y0 + r + Math.sin(a) * r]; }],
    [sh, (u) => [x0 + w, y0 + r + u]], [arc, (u) => { const a = u / r; return [x0 + w - r + Math.cos(a) * r, y0 + h - r + Math.sin(a) * r]; }],
    [sw, (u) => [x0 + w - r - u, y0 + h]], [arc, (u) => { const a = Math.PI / 2 + u / r; return [x0 + r + Math.cos(a) * r, y0 + h - r + Math.sin(a) * r]; }],
    [sh, (u) => [x0, y0 + h - r - u]], [arc, (u) => { const a = Math.PI + u / r; return [x0 + r + Math.cos(a) * r, y0 + r + Math.sin(a) * r]; }],
  ];
  for (const [len, f] of segs) { if (dd <= len) return f(dd); dd -= len; }
  return [x0 + r, y0];
}

const mkCanvas = () => (typeof document !== 'undefined' ? document.createElement('canvas') : null);
const bakeCv = mkCanvas();
let bakeKey = '';
let scenery = [];             // trees and the lighthouse: pre-rendered, drawn depth-sorted with the characters
let glows = [], vents = [], sparks = [], amb = [];

const M = 160; // sea margin baked around the island (world units)
function bake(R, L, G, k) {
  const d = L.land, c = bakeCv.getContext('2d');
  bakeCv.width = Math.ceil((900 + M * 2) * k); bakeCv.height = Math.ceil((1600 + M * 2) * k);
  c.setTransform(1, 0, 0, 1, 0, 0);
  const sg = c.createLinearGradient(0, 0, 0, bakeCv.height); sg.addColorStop(0, G.sea[0]); sg.addColorStop(1, G.sea[1]);
  c.fillStyle = sg; c.fillRect(0, 0, bakeCv.width, bakeCv.height);
  c.setTransform(k, 0, 0, k, M * k, M * k);
  const Rn = rng(7 + L.name.length * 31 + (L.index ?? 0));
  glows = []; vents = []; sparks = [];

  // deep water darkens away from the island
  const vg = c.createRadialGradient(450, 870, 520, 450, 870, 1250);
  vg.addColorStop(0, 'rgba(0,30,60,0)'); vg.addColorStop(1, G.night ? 'rgba(0,4,20,0.5)' : 'rgba(0,40,90,0.3)');
  c.fillStyle = vg; c.fillRect(-M, -M, 900 + 2 * M, 1600 + 2 * M);
  c.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = -M + Rn() * (900 + 2 * M), y = -M + Rn() * (1600 + 2 * M);
    c.strokeStyle = `rgba(255,255,255,${0.06 + Rn() * 0.12})`; c.lineWidth = 2 + Rn() * 1.5;
    c.beginPath(); c.arc(x, y, 12 + Rn() * 20, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  }
  for (let i = 0; i < 40; i++) { // glints, animated in drawLand
    const t = Rn(), [x, y] = rimPoint(t, -70 - Rn() * 120);
    sparks.push([x, y, Rn() * 10, 0.8 + Rn() * 1.2]);
  }
  // shallows: light bands of turquoise toward the beach
  for (const [off, a] of [[-78, 0.07], [-56, 0.12], [-36, 0.2]]) { pondPath(c, off); c.fillStyle = G.night ? `rgba(120,170,230,${a * 0.8})` : `rgba(210,255,250,${a * 1.3})`; c.fill(); }
  // beach with a soft drop shadow, wet sand at the waterline, grains and pebbles
  c.save(); c.shadowColor = 'rgba(0,30,60,0.35)'; c.shadowBlur = 26 * k; c.shadowOffsetY = 8 * k;
  pondPath(c, -16); c.fillStyle = G.sand; c.fill(); c.restore();
  pondPath(c, -12); c.strokeStyle = hexA(darken(G.sand, 0.22), 0.5); c.lineWidth = 9; c.stroke();
  pondPath(c, -4); c.strokeStyle = hexA(lighten(G.sand, 0.5), 0.5); c.lineWidth = 3; c.stroke();
  for (let i = 0; i < 260; i++) { const [x, y] = rimPoint(Rn(), -6 + Rn() * 26); c.fillStyle = `rgba(150,120,80,${0.1 + Rn() * 0.15})`; circ(c, x, y, 1.2 + Rn() * 2.4); c.fill(); }
  for (let i = 0; i < 26; i++) { const [x, y] = rimPoint(Rn(), Rn() * 18); c.fillStyle = Rn() < 0.5 ? '#ffffff' : lighten(G.sand, 0.4); ell(c, x, y, 3 + Rn() * 3, 2 + Rn() * 2, Rn() * 3); c.fill(); }

  // the grass is a raised plateau: draw its side face, then the top
  const rag = [];
  for (let i = 0; i < 170; i++) { const [x, y] = rimPoint(i / 170 + Rn() * 0.003, 30 + (Rn() - 0.5) * 10); rag.push([x, y, 11 + Rn() * 12]); }
  const plateau = (dy) => {
    c.beginPath();
    const x0 = POND.x + 30, y0 = POND.y + 30 + dy, w = POND.w - 60, h = POND.h - 60, r = POND.r - 30;
    c.moveTo(x0 + r, y0); c.lineTo(x0 + w - r, y0); c.arcTo(x0 + w, y0, x0 + w, y0 + r, r);
    c.lineTo(x0 + w, y0 + h - r); c.arcTo(x0 + w, y0 + h, x0 + w - r, y0 + h, r);
    c.lineTo(x0 + r, y0 + h); c.arcTo(x0, y0 + h, x0, y0 + h - r, r);
    c.lineTo(x0, y0 + r); c.arcTo(x0, y0, x0 + r, y0, r); c.closePath();
    for (const [x, y, rr] of rag) { c.moveTo(x + rr, y + dy); c.arc(x, y + dy, rr, 0, 6.2832); }
  };
  c.fillStyle = 'rgba(40,40,20,0.22)'; plateau(18); c.fill();
  c.fillStyle = darken(G.grass[1], G.night ? 0.3 : 0.32); plateau(11); c.fill();
  c.fillStyle = darken(G.grass[1], 0.16); plateau(6); c.fill();
  const gg = c.createLinearGradient(0, POND.y, 0, POND.y + POND.h); gg.addColorStop(0, G.grass[0]); gg.addColorStop(1, G.grass[1]);
  c.fillStyle = gg; plateau(0); c.fill();

  c.save(); plateau(0); c.clip();
  // light from the top-left, big soft patches, fine mottling
  const lg = c.createLinearGradient(POND.x, POND.y, POND.x + POND.w, POND.y + POND.h);
  lg.addColorStop(0, 'rgba(255,255,230,0.14)'); lg.addColorStop(1, 'rgba(0,30,10,0.1)');
  c.fillStyle = lg; c.fillRect(POND.x, POND.y, POND.w, POND.h);
  for (let i = 0; i < 26; i++) {
    const x = POND.x + Rn() * POND.w, y = POND.y + Rn() * POND.h, r = 60 + Rn() * 150;
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(Rn() < 0.5 ? lighten(G.grass[0], 0.12) : darken(G.grass[1], 0.08), 0.55)); g.addColorStop(1, hexA(G.grass[1], 0));
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 700; i++) {
    const x = POND.x + Rn() * POND.w, y = POND.y + Rn() * POND.h;
    c.fillStyle = Rn() < 0.5 ? hexA(lighten(G.grass[0], 0.25), 0.12) : hexA(darken(G.grass[1], 0.25), 0.1);
    ell(c, x, y, 3 + Rn() * 6, 2 + Rn() * 3, Rn() * 3); c.fill();
  }
  drawTrails(c, d, G, Rn);
  // grass tufts, two-tone
  for (let i = 0; i < 420; i++) {
    const x = POND.x + 30 + Rn() * (POND.w - 60), y = POND.y + 30 + Rn() * (POND.h - 60), h = 6 + Rn() * 8;
    c.lineWidth = 2;
    for (const [col, ox] of [[darken(G.grass[1], 0.22), 1], [lighten(G.grass[0], 0.15), -0.5]]) {
      c.strokeStyle = hexA(col, G.night ? 0.6 : 0.85); c.beginPath();
      for (let b = -1; b <= 1; b++) { c.moveTo(x + ox, y); c.lineTo(x + ox + b * 3.5, y - h * (b ? 0.7 : 1)); }
      c.stroke();
    }
  }
  decorate(c, d, G, Rn);
  c.restore();

  drawJetty(c, d, G, Rn);
  drawPools(c, d, G, Rn);
  for (const [x, y, r] of d.rocks) drawBoulder(c, x, y, r, G, Rn);
  // tree shadows fall to the lower right; the trees themselves are drawn depth-sorted each frame
  for (const [x, y, r] of d.trees) { c.fillStyle = G.night ? 'rgba(0,10,20,0.35)' : 'rgba(30,45,20,0.24)'; ell(c, x + r * 0.45, y + 2, r * 1.05, r * 0.42, -0.15); c.fill(); }
  if (d.tower) { c.fillStyle = 'rgba(0,0,0,0.25)'; ell(c, d.tower.x + 80, d.tower.y + 14, 120, 30, -0.2); c.fill(); }
  scenery = d.trees.map(([x, y, r]) => treeSprite(x, y, r, G, Rn, k));
  if (d.tower) scenery.push(towerSprite(d.tower.x, d.tower.y, k));
  amb = makeAmbient(G, d, Rn);
  bakeKey = L.name + ':' + k;
}

// A trail from the landing to each treasure in turn, routed around everything solid.
function drawTrails(c, d, G, Rn) {
  const pts = [[d.ship.x, POND.y + POND.h - 10], [d.start.x, d.start.y]];
  let cur = { x: d.start.x, y: d.start.y };
  const left = d.items.slice();
  while (left.length) {
    left.sort((a, b) => Math.hypot(a[0] - cur.x, a[1] - cur.y) - Math.hypot(b[0] - cur.x, b[1] - cur.y));
    const it = left.shift(), path = findPath(d, cur.x, cur.y, it[0], it[1]);
    if (path) for (const q of path) pts.push([q.x, q.y]);
    cur = { x: it[0], y: it[1] };
  }
  const trail = () => {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  };
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (G.stones) { // stepping stones
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay);
      for (let s = acc; s < len; s += 38) {
        const x = ax + (bx - ax) * s / len + (Rn() - 0.5) * 8, y = ay + (by - ay) * s / len + (Rn() - 0.5) * 8;
        c.fillStyle = 'rgba(40,50,30,0.22)'; ell(c, x + 2, y + 3, 15, 11); c.fill();
        c.fillStyle = mix(G.path, '#b8b2a2', Rn() * 0.5); ell(c, x, y, 14, 10, Rn()); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.3)'; ell(c, x - 3, y - 3, 6, 3); c.fill();
      }
      acc = ((acc - len) % 38 + 38) % 38;
    }
    return;
  }
  const a = G.night ? 0.5 : 1;
  trail(); c.strokeStyle = hexA(darken(G.grass[1], 0.3), 0.25 * a); c.lineWidth = 48; c.stroke();
  trail(); c.strokeStyle = hexA(G.path, 0.9 * a); c.lineWidth = 36; c.stroke();
  trail(); c.strokeStyle = hexA(lighten(G.path, 0.35), 0.45 * a); c.lineWidth = 14; c.stroke();
  for (let i = 1; i < pts.length; i++) { // pebbles along the trail
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay);
    for (let s = 0; s < len; s += 16) {
      if (Rn() < 0.5) continue;
      const x = ax + (bx - ax) * s / len + (Rn() - 0.5) * 30, y = ay + (by - ay) * s / len + (Rn() - 0.5) * 30;
      c.fillStyle = hexA(darken(G.path, 0.25), 0.4 * a); ell(c, x, y, 1.5 + Rn() * 2.5, 1.2 + Rn() * 1.6, Rn() * 3); c.fill();
    }
  }
}

// Island dressing: flowers, mushrooms, reeds, cacti, shells... kept clear of everything you walk into.
function decorate(c, d, G, Rn) {
  const free = (x, y, pad) => pondSD(x, y) < -50 && !solidAt(d, x, y, pad) && !d.items.some(([ix, iy]) => Math.hypot(ix - x, iy - y) < 34);
  const spot = (pad = 14) => { for (let n = 0; n < 30; n++) { const x = POND.x + 50 + Rn() * (POND.w - 100), y = POND.y + 50 + Rn() * (POND.h - 100); if (free(x, y, pad)) return [x, y]; } return null; };
  const flower = (x, y, col, r = 3.2) => { c.fillStyle = col; for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283; circ(c, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.8); c.fill(); } c.fillStyle = '#f6c443'; circ(c, x, y, r * 0.55); c.fill(); };
  const clump = (x, y, cols) => {
    c.fillStyle = hexA(darken(G.grass[1], 0.25), 0.3); ell(c, x, y + 4, 22, 9); c.fill();
    for (let i = 0; i < 4 + (Rn() * 4 | 0); i++) {
      const fx = x + (Rn() - 0.5) * 34, fy = y + (Rn() - 0.5) * 20;
      c.strokeStyle = darken(G.grass[1], 0.2); c.lineWidth = 1.6; c.beginPath(); c.moveTo(fx, fy + 8); c.lineTo(fx, fy); c.stroke();
      flower(fx, fy, cols[(Rn() * cols.length) | 0], 2.8 + Rn() * 1.4);
    }
  };
  const mushroom = (x, y, cap, glow) => {
    c.fillStyle = 'rgba(0,0,0,0.2)'; ell(c, x + 2, y + 3, 9, 3.5); c.fill();
    c.fillStyle = '#f4ead8'; c.fillRect(x - 2.5, y - 8, 5, 10);
    c.fillStyle = cap; c.beginPath(); c.ellipse(x, y - 8, 9, 7, 0, Math.PI, 0); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.85)'; circ(c, x - 3, y - 11, 1.6); c.fill(); circ(c, x + 3.5, y - 10, 1.2); c.fill();
    if (glow) glows.push([x, y - 8, 34, glow]);
  };
  const bush = (x, y, r, col) => {
    c.fillStyle = 'rgba(30,40,20,0.22)'; ell(c, x + r * 0.3, y + r * 0.5, r * 1.1, r * 0.5); c.fill();
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + Rn(); c.fillStyle = darken(col, 0.18); circ(c, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.35, r * 0.6); c.fill(); }
    c.fillStyle = col; circ(c, x - r * 0.1, y - r * 0.2, r * 0.7); c.fill();
    c.fillStyle = lighten(col, 0.25); circ(c, x - r * 0.35, y - r * 0.45, r * 0.3); c.fill();
  };
  const pebbles = (x, y, n) => { for (let i = 0; i < n; i++) { const px = x + (Rn() - 0.5) * 30, py = y + (Rn() - 0.5) * 18, r = 2 + Rn() * 4; c.fillStyle = 'rgba(0,0,0,0.15)'; ell(c, px + 1, py + 1.5, r, r * 0.7); c.fill(); c.fillStyle = mix('#b8b6ae', '#8d918f', Rn()); ell(c, px, py, r, r * 0.7); c.fill(); } };
  const reeds = (x, y) => {
    for (let i = 0; i < 6; i++) {
      const rx = x + (Rn() - 0.5) * 26, h = 22 + Rn() * 18, lean = (Rn() - 0.5) * 8;
      c.strokeStyle = darken(G.grass[1], 0.25); c.lineWidth = 2.2; c.beginPath(); c.moveTo(rx, y); c.quadraticCurveTo(rx + lean * 0.4, y - h * 0.6, rx + lean, y - h); c.stroke();
      if (Rn() < 0.5) { c.fillStyle = '#7a5130'; ell(c, rx + lean, y - h - 4, 2.6, 7); c.fill(); }
    }
  };
  const cactus = (x, y) => {
    c.fillStyle = 'rgba(80,60,20,0.25)'; ell(c, x + 10, y + 3, 16, 6, -0.2); c.fill();
    const body = (bx, by, w, h) => { c.fillStyle = '#5f9a4a'; c.beginPath(); c.roundRect(bx - w / 2, by - h, w, h, w / 2); c.fill(); c.fillStyle = '#7fbf62'; c.beginPath(); c.roundRect(bx - w / 2 + 2, by - h + 2, w * 0.4, h - 4, w / 4); c.fill(); };
    body(x, y, 14, 42); body(x - 12, y - 14, 9, 20); body(x + 12, y - 20, 9, 16);
    c.fillStyle = '#ff8fae'; circ(c, x, y - 42, 3.5); c.fill();
  };
  const shell = (x, y) => { c.fillStyle = Rn() < 0.5 ? '#ffd0c0' : '#fff2e0'; c.beginPath(); c.moveTo(x, y + 5); for (let k = 0; k <= 5; k++) { const a = Math.PI + k / 5 * Math.PI; c.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7 + 1); } c.closePath(); c.fill(); };
  const starfish = (x, y) => { c.fillStyle = '#ff9a6a'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283 + x, r = k % 2 ? 4 : 10; k ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill(); };
  const driftwood = (x, y) => { c.fillStyle = 'rgba(80,60,30,0.2)'; ell(c, x + 3, y + 5, 34, 7, 0.3); c.fill(); c.fillStyle = '#b89a76'; ell(c, x, y, 34, 6.5, 0.3); c.fill(); c.strokeStyle = '#8f7556'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 20, y - 6); c.lineTo(x + 22, y + 7); c.stroke(); };
  const leafDecal = (x, y, col) => { c.fillStyle = col; c.save(); c.translate(x, y); c.rotate(Rn() * 6.28); ell(c, 0, 0, 7, 3.6); c.fill(); c.strokeStyle = 'rgba(80,40,10,0.35)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.stroke(); c.restore(); };
  const lantern = (x, y) => {
    c.fillStyle = 'rgba(0,0,0,0.25)'; ell(c, x + 10, y + 4, 18, 7); c.fill();
    c.fillStyle = '#9d9a90'; c.fillRect(x - 10, y - 6, 20, 8); c.fillRect(x - 4, y - 26, 8, 22);
    c.fillStyle = '#b9b5aa'; c.fillRect(x - 11, y - 38, 22, 14);
    c.fillStyle = '#ffe9a0'; c.fillRect(x - 6, y - 35, 12, 8);
    c.fillStyle = '#8a877e'; c.beginPath(); c.moveTo(x - 16, y - 38); c.lineTo(x, y - 50); c.lineTo(x + 16, y - 38); c.closePath(); c.fill();
    glows.push([x, y - 31, 40, '255,220,140']);
  };
  const crack = (x, y) => {
    let px = x, py = y;
    c.lineCap = 'round';
    const segs = [];
    for (let i = 0; i < 5; i++) { const nx = px + (Rn() - 0.5) * 40, ny = py + (Rn() - 0.3) * 26; segs.push([px, py, nx, ny]); px = nx; py = ny; }
    for (const [w, col] of [[7, 'rgba(255,120,40,0.35)'], [3, '#ffb347'], [1.2, '#fff0b0']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const [a, b, e, f] of segs) { c.moveTo(a, b); c.lineTo(e, f); } c.stroke(); }
    glows.push([x, y, 50, '255,140,60']);
  };
  const S = G.specks;
  switch (G.deco) {
    case 'meadow': for (let i = 0; i < 16; i++) { const p = spot(); if (p) clump(p[0], p[1], S); } for (let i = 0; i < 5; i++) { const p = spot(); if (p) mushroom(p[0], p[1], '#e24b3b'); } for (let i = 0; i < 6; i++) { const p = spot(24); if (p) bush(p[0], p[1], 14 + Rn() * 8, G.tree[0]); } break;
    case 'rocky': for (let i = 0; i < 18; i++) { const p = spot(); if (p) pebbles(p[0], p[1], 4 + (Rn() * 5 | 0)); } for (let i = 0; i < 6; i++) { const p = spot(); if (p) clump(p[0], p[1], S); } for (let i = 0; i < 5; i++) { const p = spot(24); if (p) bush(p[0], p[1], 12 + Rn() * 6, G.tree[1]); } break;
    case 'marsh': for (const [px, py, pr] of d.pools) for (let i = 0; i < 5; i++) { const a = Rn() * 6.283, x = px + Math.cos(a) * (pr + 16), y = py + Math.sin(a) * (pr + 16) + 10; if (pondSD(x, y) < -40) reeds(x, y); } for (let i = 0; i < 8; i++) { const p = spot(); if (p) clump(p[0], p[1], S); } for (let i = 0; i < 6; i++) { const p = spot(); if (p) mushroom(p[0], p[1], '#c98a4a'); } break;
    case 'desert': {
      c.strokeStyle = hexA(darken(G.grass[1], 0.15), 0.5); c.lineWidth = 2.5;
      for (let i = 0; i < 40; i++) { const x = POND.x + Rn() * POND.w, y = POND.y + Rn() * POND.h; c.beginPath(); c.arc(x, y + 60, 64 + Rn() * 30, Math.PI * 1.35, Math.PI * 1.65); c.stroke(); }
      for (let i = 0; i < 6; i++) { const p = spot(24); if (p) cactus(p[0], p[1]); }
      for (let i = 0; i < 12; i++) { const p = spot(); if (p) pebbles(p[0], p[1], 3); }
      break;
    }
    case 'garden': for (let i = 0; i < 160; i++) { const x = POND.x + Rn() * POND.w, y = POND.y + Rn() * POND.h; c.fillStyle = Rn() < 0.6 ? 'rgba(255,170,200,0.7)' : 'rgba(255,255,255,0.7)'; ell(c, x, y, 3, 2, Rn() * 3); c.fill(); }
      for (let i = 0; i < 10; i++) { const p = spot(); if (p) clump(p[0], p[1], ['#ffb6d0', '#ffffff', '#ff8fb8']); }
      for (let i = 0; i < 4; i++) { const p = spot(30); if (p) lantern(p[0], p[1]); } break;
    case 'beach': for (let i = 0; i < 14; i++) { const p = spot(); if (p) shell(p[0], p[1]); } for (let i = 0; i < 6; i++) { const p = spot(); if (p) starfish(p[0], p[1]); } for (let i = 0; i < 4; i++) { const p = spot(36); if (p) driftwood(p[0], p[1]); }
      for (let i = 0; i < 10; i++) { const p = spot(); if (p) reeds(p[0], p[1] + 8); } break;
    case 'autumn': for (let i = 0; i < 200; i++) { const x = POND.x + Rn() * POND.w, y = POND.y + Rn() * POND.h; leafDecal(x, y, hexA(G.tree[(Rn() * 3) | 0], 0.75)); }
      for (let i = 0; i < 7; i++) { const p = spot(); if (p) mushroom(p[0], p[1], '#b8502a'); } for (let i = 0; i < 4; i++) { const p = spot(24); if (p) bush(p[0], p[1], 14, G.tree[2]); } break;
    case 'volcanic': for (let i = 0; i < 14; i++) { const x = POND.x + Rn() * POND.w, y = POND.y + Rn() * POND.h, r = 40 + Rn() * 60; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(40,30,30,0.35)'); g.addColorStop(1, 'rgba(40,30,30,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
      for (let i = 0; i < 9; i++) { const p = spot(); if (p) crack(p[0], p[1]); }
      for (let i = 0; i < 5; i++) { const p = spot(20); if (p) { c.fillStyle = '#2d2422'; ell(c, p[0], p[1], 12, 7); c.fill(); c.fillStyle = '#ff7a3a'; ell(c, p[0], p[1], 5, 3); c.fill(); vents.push(p); } } break;
    case 'night': for (let i = 0; i < 14; i++) { const p = spot(); if (p) mushroom(p[0], p[1], '#5fd6e8', '120,230,255'); } for (let i = 0; i < 8; i++) { const p = spot(); if (p) clump(p[0], p[1], S); } for (let i = 0; i < 6; i++) { const p = spot(24); if (p) bush(p[0], p[1], 14, G.tree[2]); } break;
  }
}

// The little port: a plank jetty from the beach out into the water, with a lantern at the end.
function drawJetty(c, d, G, Rn) {
  const x = d.ship.x, y0 = POND.y + POND.h - 26, y1 = POND.y + POND.h + 130, hw = 28;
  const wood = G.night ? ['#7d6a5a', '#6c5a4c'] : G.lava ? ['#6a5548', '#5a4639'] : ['#c49563', '#b0814f'];
  c.fillStyle = 'rgba(0,30,50,0.28)'; c.fillRect(x - hw + 8, y0 + 30, hw * 2, y1 - y0 - 18);
  for (let py = y0 + 40; py <= y1; py += 52) for (const sx of [-1, 1]) { // posts standing in the water
    c.fillStyle = 'rgba(0,30,50,0.25)'; ell(c, x + sx * (hw + 3) + 4, py + 10, 8, 4); c.fill();
    c.fillStyle = darken(wood[1], 0.35); c.fillRect(x + sx * (hw + 3) - 5, py - 6, 10, 16);
    c.fillStyle = darken(wood[0], 0.15); circ(c, x + sx * (hw + 3), py - 6, 5.5); c.fill();
  }
  for (let py = y0; py < y1; py += 13) { // planks
    c.fillStyle = wood[(py / 13 | 0) % 2]; c.fillRect(x - hw + (Rn() - 0.5) * 2, py, hw * 2, 11.5);
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(x - hw, py, hw * 2, 2);
    c.fillStyle = 'rgba(60,35,15,0.5)'; circ(c, x - hw + 6, py + 6, 1.3); c.fill(); circ(c, x + hw - 6, py + 6, 1.3); c.fill();
  }
  c.fillStyle = 'rgba(70,40,20,0.35)'; c.fillRect(x - hw, y0, 4, y1 - y0); c.fillRect(x + hw - 4, y0, 4, y1 - y0);
  // mooring post with a rope out to the boat
  const b = boatSpot(d), mx = x + hw + 3, my = y0 + 92;
  c.strokeStyle = '#d8c7a0'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(mx, my - 6); c.quadraticCurveTo((mx + b.x) / 2, my + 18, b.x - 8, b.y - 30); c.stroke();
  // lantern on the end of the jetty
  const lx = x - hw + 8, ly = y1 - 8;
  c.fillStyle = 'rgba(0,0,0,0.25)'; ell(c, lx + 8, ly + 4, 8, 3); c.fill();
  c.fillStyle = '#4a3a2e'; c.fillRect(lx - 2.5, ly - 46, 5, 48);
  c.fillStyle = '#3a4152'; c.fillRect(lx - 8, ly - 62, 16, 4); c.fillRect(lx - 7, ly - 44, 14, 3);
  c.fillStyle = '#ffe39a'; c.fillRect(lx - 6, ly - 58, 12, 14);
  glows.push([lx, ly - 51, 70, '255,214,130']);
}

function drawPools(c, d, G, Rn) {
  for (const [x, y, r] of d.pools) {
    c.fillStyle = G.lava ? 'rgba(60,20,10,0.45)' : 'rgba(50,70,40,0.3)'; circ(c, x + 4, y + 8, r + 14); c.fill();
    if (G.lava) { const og = c.createRadialGradient(x, y, r * 0.8, x, y, r + 40); og.addColorStop(0, 'rgba(255,120,40,0.45)'); og.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = og; circ(c, x, y, r + 40); c.fill(); }
    const n = Math.round(2 * Math.PI * (r + 8) / 15);
    for (let i = 0; i < n; i++) { // ring of rim stones
      const a = i / n * 6.283 + Rn() * 0.1, sr = 6 + Rn() * 4, sx = x + Math.cos(a) * (r + 7), sy = y + Math.sin(a) * (r + 7);
      c.fillStyle = 'rgba(0,0,0,0.18)'; ell(c, sx + 1, sy + 2, sr, sr * 0.8); c.fill();
      c.fillStyle = G.lava ? mix('#4d3a33', '#2e2421', Rn()) : G.night ? mix('#6f7f90', '#4f5d6c', Rn()) : mix('#d8cfb4', '#a9a38e', Rn()); ell(c, sx, sy, sr, sr * 0.8, a); c.fill();
    }
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, 0, x, y, r);
    g.addColorStop(0, G.pool[0]); g.addColorStop(1, G.pool[1]);
    c.fillStyle = g; circ(c, x, y, r); c.fill();
    c.save(); circ(c, x, y, r); c.clip(); // inner shade along the top edge = depth
    c.strokeStyle = G.lava ? 'rgba(120,20,0,0.35)' : 'rgba(0,40,60,0.28)'; c.lineWidth = 14; circ(c, x + 3, y + 7, r + 4); c.stroke(); c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 0.72, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
    if (G.lava) { for (let i = 0; i < 4; i++) { const a = Rn() * 6.283, rr = Rn() * r * 0.6; c.fillStyle = 'rgba(70,30,20,0.55)'; ell(c, x + Math.cos(a) * rr, y + Math.sin(a) * rr, 10 + Rn() * 10, 6 + Rn() * 5, Rn() * 3); c.fill(); } }
    else if (G.lilies || (!G.night && r > 60)) {
      for (let i = 0; i < 2 + (r > 70 ? 1 : 0); i++) {
        const a = Rn() * 6.283, rr = Rn() * r * 0.55, lx = x + Math.cos(a) * rr, ly = y + Math.sin(a) * rr, s = 9 + Rn() * 6;
        c.fillStyle = 'rgba(0,40,30,0.2)'; circ(c, lx + 1.5, ly + 2.5, s); c.fill();
        c.fillStyle = '#4fae5c'; c.beginPath(); c.moveTo(lx, ly); c.arc(lx, ly, s, a + 0.35, a + 6.0); c.closePath(); c.fill();
        if (Rn() < 0.5) { c.fillStyle = '#ffb6d0'; circ(c, lx - 2, ly - 2, 3.5); c.fill(); }
      }
    }
  }
}

// Boulders in a 3/4 view: dark sides, a lit top, moss.
function drawBoulder(c, x, y, r, G, Rn) {
  c.fillStyle = G.night ? 'rgba(0,5,15,0.35)' : 'rgba(30,35,20,0.28)'; ell(c, x + r * 0.25, y + r * 0.55, r * 1.1, r * 0.45); c.fill();
  const pts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; pts.push([Math.cos(a) * r * (0.9 + Rn() * 0.14), Math.sin(a) * r * (0.9 + Rn() * 0.14)]); }
  const shape = (ox, oy, sx, sy) => { c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(x + ox + px * sx, y + oy + py * sy) : c.moveTo(x + ox + px * sx, y + oy + py * sy)); c.closePath(); };
  const base = G.night ? '#56637a' : G.lava ? '#4a3f3b' : '#8e989a', top = G.night ? '#8a97ad' : G.lava ? '#7d716b' : '#d3d8d4';
  c.fillStyle = darken(base, 0.15); shape(0, r * 0.1, 1, 0.82); c.fill();
  const g = c.createLinearGradient(x - r, y - r, x + r * 0.6, y + r * 0.4); g.addColorStop(0, top); g.addColorStop(1, base);
  c.fillStyle = g; shape(0, -r * 0.12, 0.92, 0.7); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.25)'; ell(c, x - r * 0.3, y - r * 0.38, r * 0.4, r * 0.18, -0.3); c.fill();
  c.strokeStyle = 'rgba(40,40,40,0.25)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - r * 0.1, y - r * 0.4); c.lineTo(x + r * 0.05, y - r * 0.1); c.lineTo(x - r * 0.05, y + r * 0.15); c.stroke();
  if (!G.lava && !G.night && Rn() < 0.75) { c.fillStyle = 'rgba(118,170,96,0.75)'; ell(c, x + r * 0.2, y - r * 0.5, r * 0.35, r * 0.14, 0.2); c.fill(); }
}

// Trees in a 3/4 view, pre-rendered once per island; trunk base sits at (x, y).
function treeSprite(x, y, r, G, Rn, k) {
  const w = r * 3, h = r * 3.4, ox = w / 2, oy = h - r * 0.4;
  const cv = mkCanvas(); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, ox * k, oy * k);
  if (G.style === 'palm') {
    const tx = r * 0.35, ty = -r * 1.45;
    c.strokeStyle = '#8a6a44'; c.lineWidth = 10; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * 0.05, ty * 0.5, tx, ty); c.stroke();
    c.strokeStyle = '#a7845a'; c.lineWidth = 3;
    for (let i = 1; i < 6; i++) { const t = i / 6, px = r * 0.05 * 2 * t * (1 - t) + tx * t * t, py = ty * 0.5 * 2 * t * (1 - t) + ty * t * t; c.beginPath(); c.moveTo(px - 5, py); c.lineTo(px + 5, py); c.stroke(); }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.283 + Rn() * 0.3, len = r * (1.05 + Rn() * 0.2), droop = 0.35;
      const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * 0.6 + len * droop;
      c.fillStyle = i % 2 ? G.tree[1] : G.tree[0];
      c.beginPath(); c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + Math.cos(a + 0.35) * len * 0.6, ty + Math.sin(a + 0.35) * len * 0.4 - 8, ex, ey);
      c.quadraticCurveTo(tx + Math.cos(a - 0.35) * len * 0.6, ty + Math.sin(a - 0.35) * len * 0.4 - 8, tx, ty); c.fill();
      c.strokeStyle = hexA(darken(G.tree[1], 0.3), 0.5); c.lineWidth = 1.2; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * len * 0.6, ty + Math.sin(a) * len * 0.4 - 8, ex, ey); c.stroke();
    }
    c.fillStyle = '#7a5a34'; for (const [cx, cy] of [[-5, 4], [5, 5], [0, 9]]) { circ(c, tx + cx, ty + cy, 4.5); c.fill(); }
    return { x, y, img: cv, ox, oy, w, h, sway: Rn() * 6 };
  }
  // trunk with a little root flare
  const tg = c.createLinearGradient(-r * 0.16, 0, r * 0.16, 0); tg.addColorStop(0, '#8a6440'); tg.addColorStop(1, '#5e422a');
  c.fillStyle = tg; c.beginPath(); c.moveTo(-r * 0.12, -r * 0.75); c.lineTo(r * 0.12, -r * 0.75); c.lineTo(r * 0.16, -2); c.quadraticCurveTo(r * 0.3, 2, r * 0.22, 3); c.lineTo(-r * 0.22, 3); c.quadraticCurveTo(-r * 0.3, 2, -r * 0.16, -2); c.closePath(); c.fill();
  // canopy: dark back layer, main mass, sunlit top-left, shaded bottom
  const cy = -r * 1.25;
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + Rn() * 0.4; c.fillStyle = darken(G.tree[1], 0.12); circ(c, Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.42, r * (0.46 + Rn() * 0.14)); c.fill(); }
  c.fillStyle = G.tree[1]; circ(c, 0, cy + r * 0.08, r * 0.78); c.fill();
  for (let i = 0; i < 5; i++) { const a = -2.4 + i * 0.5; c.fillStyle = G.tree[0]; circ(c, Math.cos(a) * r * 0.32, cy - r * 0.08 + Math.sin(a) * r * 0.3, r * (0.36 + Rn() * 0.1)); c.fill(); }
  c.fillStyle = lighten(G.tree[2], 0.08); circ(c, -r * 0.3, cy - r * 0.32, r * 0.3); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.18)'; circ(c, -r * 0.38, cy - r * 0.42, r * 0.13); c.fill();
  c.save(); circ(c, 0, cy + r * 0.08, r * 0.95); c.clip();
  const sh = c.createLinearGradient(0, cy - r * 0.2, 0, cy + r * 0.9); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,20,10,0.28)');
  c.fillStyle = sh; c.fillRect(-r * 1.2, cy - r, r * 2.4, r * 2.2); c.restore();
  // leaf flecks and blossoms
  for (let i = 0; i < 18; i++) { const a = Rn() * 6.283, rr = Rn() * r * 0.75; c.fillStyle = Rn() < 0.5 ? hexA(lighten(G.tree[0], 0.25), 0.5) : hexA(darken(G.tree[1], 0.25), 0.4); ell(c, Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, 3.5, 2, a); c.fill(); }
  if (G.deco === 'garden' || G.deco === 'meadow') for (let i = 0; i < (G.deco === 'garden' ? 10 : 4); i++) { const a = Rn() * 6.283, rr = Rn() * r * 0.7; c.fillStyle = G.deco === 'garden' ? '#fff0f6' : '#ffffff'; circ(c, Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, 2.6); c.fill(); }
  if (G.deco === 'meadow' && Rn() < 0.5) for (let i = 0; i < 3; i++) { const a = Rn() * 6.283, rr = Rn() * r * 0.6; c.fillStyle = '#e8473a'; circ(c, Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, 3.2); c.fill(); }
  if (G.night) { c.strokeStyle = 'rgba(140,200,255,0.25)'; c.lineWidth = 2; c.beginPath(); c.arc(0, cy, r * 0.8, Math.PI * 1.05, Math.PI * 1.6); c.stroke(); }
  return { x, y, img: cv, ox, oy, w, h, sway: Rn() * 6 };
}

// The lighthouse on its rocky base, drawn standing up.
function towerSprite(x, y, k) {
  const w = 140, h = 260, ox = w / 2, oy = h - 50;
  const cv = mkCanvas(); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, ox * k, oy * k);
  c.fillStyle = '#6b7280'; ell(c, 0, 8, 58, 26); c.fill(); c.fillStyle = '#8b93a0'; ell(c, 0, 2, 54, 22); c.fill();
  const H = 170, bw = 38, tw = 28;
  c.save(); c.beginPath(); c.moveTo(-bw, 0); c.lineTo(-tw, -H); c.lineTo(tw, -H); c.lineTo(bw, 0); c.closePath(); c.clip();
  for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#d0473a' : '#f6f1e8'; c.fillRect(-bw, -H + i * (H / 6), bw * 2, H / 6 + 1); }
  const sg = c.createLinearGradient(-bw, 0, bw, 0); sg.addColorStop(0, 'rgba(255,255,255,0.25)'); sg.addColorStop(0.55, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.3)');
  c.fillStyle = sg; c.fillRect(-bw, -H, bw * 2, H); c.restore();
  c.fillStyle = '#3a4152'; c.beginPath(); c.roundRect(-tw - 8, -H - 6, (tw + 8) * 2, 8, 3); c.fill();
  c.fillStyle = '#ffe9a0'; c.fillRect(-tw + 4, -H - 34, (tw - 4) * 2, 28);
  c.strokeStyle = '#3a4152'; c.lineWidth = 3; for (const lx of [-12, 0, 12]) { c.beginPath(); c.moveTo(lx, -H - 34); c.lineTo(lx, -H - 6); c.stroke(); }
  c.fillStyle = '#d0473a'; c.beginPath(); c.moveTo(-tw - 2, -H - 34); c.quadraticCurveTo(0, -H - 66, tw + 2, -H - 34); c.closePath(); c.fill();
  c.fillStyle = '#3a4152'; circ(c, 0, -H - 52, 4); c.fill();
  c.fillStyle = '#5a4030'; c.beginPath(); c.roundRect(-8, -24, 16, 24, [8, 8, 0, 0]); c.fill();
  glows.push([x, y - H - 20, 120, '255,226,150']);
  return { x, y, img: cv, ox, oy, w, h, sway: 0, rigid: true };
}

// Ambient life: butterflies, dragonflies, falling leaves and petals, embers, fireflies, gulls, sand wisps.
function makeAmbient(G, d, Rn) {
  const n = { butterfly: 6, dragonfly: 5, leaf: 14, petal: 16, ember: 22, firefly: 18, gull: 3, wisp: 10 }[G.amb] || 0;
  return Array.from({ length: n }, () => ({ x: POND.x + Rn() * POND.w, y: POND.y + Rn() * POND.h, p: Rn() * 10, s: 0.6 + Rn() * 0.8, c: [G.specks[(Rn() * G.specks.length) | 0], '#ffd75e', '#9fd8ff', '#ff9fb4'][(Rn() * 4) | 0] }));
}
function drawAmbient(c, G, now, dt) {
  for (const a of amb) {
    const t = now * a.s + a.p;
    if (G.amb === 'butterfly') {
      const x = a.x + Math.sin(t * 0.7) * 120 + Math.sin(t * 2.3) * 20, y = a.y + Math.cos(t * 0.5) * 90 + Math.sin(t * 3.1) * 14 - 30, fl = Math.abs(Math.sin(t * 14));
      c.fillStyle = 'rgba(0,0,0,0.12)'; ell(c, x + 10, y + 34, 5, 2); c.fill();
      c.fillStyle = a.c; ell(c, x - 4 * fl, y, 5 * fl + 1, 4); c.fill(); ell(c, x + 4 * fl, y, 5 * fl + 1, 4); c.fill();
      c.fillStyle = '#4a3a3a'; ell(c, x, y, 1.2, 3.5); c.fill();
    } else if (G.amb === 'dragonfly') {
      const x = a.x + Math.sin(t * 0.9) * 160 + (Math.floor(t * 1.5) % 2) * 20, y = a.y + Math.cos(t * 0.6) * 100;
      c.fillStyle = 'rgba(200,240,255,0.55)'; ell(c, x - 6, y - 2, 7, 2.4, -0.3); c.fill(); ell(c, x + 6, y - 2, 7, 2.4, 0.3); c.fill();
      c.fillStyle = '#3a8fb0'; ell(c, x, y + 2, 1.6, 9); c.fill();
    } else if (G.amb === 'leaf' || G.amb === 'petal') {
      a.y += dt * 30 * a.s; a.x += Math.sin(t) * dt * 25; if (a.y > POND.y + POND.h) { a.y = POND.y - 20; a.x = POND.x + Math.random() * POND.w; }
      c.save(); c.translate(a.x, a.y); c.rotate(t * 2); c.fillStyle = G.amb === 'leaf' ? ['#dd6a2c', '#f2a142', '#b6502a'][Math.floor(a.p) % 3] : 'rgba(255,190,215,0.9)';
      ell(c, 0, 0, G.amb === 'leaf' ? 6 : 4, G.amb === 'leaf' ? 3 : 2.6); c.fill(); c.restore();
    } else if (G.amb === 'ember') {
      a.y -= dt * 40 * a.s; a.x += Math.sin(t * 2) * dt * 20; if (a.y < POND.y - 30) { a.y = POND.y + POND.h; a.x = POND.x + Math.random() * POND.w; }
      c.fillStyle = `rgba(255,${150 + Math.sin(t * 5) * 60 | 0},60,${0.5 + Math.sin(t * 3) * 0.3})`; circ(c, a.x, a.y, 2 + a.s); c.fill();
    } else if (G.amb === 'gull') {
      const x = ((a.x + now * 40 * a.s) % 1400) - 250, y = a.y + Math.sin(t * 0.5) * 60, fl = Math.sin(t * 6) * 6;
      c.strokeStyle = 'rgba(20,40,60,0.16)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 22, y + fl); c.quadraticCurveTo(x - 10, y - 8, x, y); c.quadraticCurveTo(x + 10, y - 8, x + 22, y + fl); c.stroke();
    } else if (G.amb === 'wisp') {
      const x = ((a.x + now * 60 * a.s) % 1100) - 100, y = a.y + Math.sin(t) * 10;
      c.strokeStyle = 'rgba(255,245,220,0.3)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 40, y); c.quadraticCurveTo(x - 20, y - 6, x, y); c.stroke();
    }
  }
}
function drawFireflies(c, now) {
  for (const a of amb) {
    const t = now * a.s + a.p, x = a.x + Math.sin(t * 0.6) * 70, y = a.y + Math.cos(t * 0.45) * 50, on = 0.4 + Math.sin(t * 3) * 0.4;
    const g = c.createRadialGradient(x, y, 0, x, y, 22); g.addColorStop(0, `rgba(255,245,160,${0.7 * on})`); g.addColorStop(1, 'rgba(255,235,140,0)');
    c.fillStyle = g; circ(c, x, y, 22); c.fill();
    c.fillStyle = `rgba(255,255,220,${on + 0.2})`; circ(c, x, y, 2.4); c.fill();
  }
}

// The camera zooms in on the island and follows Pip (clamped so it never shows too much open sea).
export const ZOOM = 1.4;
function camera(R, p, dt, snap) {
  const kz = R.k * ZOOM, vw = R.cv.width / kz, vh = R.cv.height / kz;
  const fit = (v, lo, hi, view) => view >= hi - lo ? (lo + hi) / 2 : Math.max(lo + view / 2, Math.min(hi - view / 2, v));
  const tx = fit(p.x, -50, 950, vw), ty = fit(p.y, -40, 1760, vh);
  const cam = R.landCam || (R.landCam = { x: tx, y: ty });
  if (snap) { cam.x = tx; cam.y = ty; } else { const a = Math.min(1, dt * 4); cam.x += (tx - cam.x) * a; cam.y += (ty - cam.y) * a; }
  R.landView = { kz, ox: R.cv.width / 2 - cam.x * kz, oy: R.cv.height / 2 - cam.y * kz };
  return R.landView;
}
// screen (CSS px) → island coordinates, for taps
export function landToWorld(R, cx, cy) {
  const v = R.landView; if (!v) return R.toWorld(cx, cy);
  return { x: (cx * R.dpr - v.ox) / v.kz, y: (cy * R.dpr - v.oy) / v.kz };
}

let lastDust = 0;
export function drawLand(R, st, L, now, dt, opts = {}) {
  const c = R.c, d = L.land, G = GROUNDS[d.ground] || GROUNDS.meadow, p = st.pip;
  const v = camera(R, p, dt, st.t < 0.05 || R.landFor !== st), k = v.kz;
  R.landFor = st;
  if (R.shake > 0.01) {
    R.shake *= Math.exp(-dt * 7);
    const m = R.shake * 9;
    R.cv.style.transform = `translate(${(Math.random() - 0.5) * m}px, ${(Math.random() - 0.5) * m}px)`;
  } else if (R.shake) { R.shake = 0; R.cv.style.transform = ''; }
  if (L.name + ':' + k !== bakeKey) bake(R, L, G, k);
  c.setTransform(1, 0, 0, 1, 0, 0);
  const sg = c.createLinearGradient(0, 0, 0, R.cv.height); sg.addColorStop(0, G.sea[0]); sg.addColorStop(1, G.sea[1]);
  c.fillStyle = sg; c.fillRect(0, 0, R.cv.width, R.cv.height);
  c.drawImage(bakeCv, Math.round(v.ox - M * k), Math.round(v.oy - M * k));
  c.setTransform(k, 0, 0, k, v.ox, v.oy);

  // sea glints and surf rolling onto the beach
  c.lineCap = 'round';
  for (const [x, y, ph, sp] of sparks) {
    const a = Math.pow(Math.max(0, Math.sin(now * sp + ph)), 8);
    if (a < 0.04) continue;
    c.strokeStyle = `rgba(255,255,255,${a * (G.night ? 0.4 : 0.85)})`; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.stroke();
  }
  const breathe = 0.5 + Math.sin(now * 1.1) * 0.5;
  pondPath(c, -26 - breathe * 6); c.strokeStyle = G.night ? `rgba(180,210,255,${0.12 + breathe * 0.08})` : `rgba(255,255,255,${0.25 + breathe * 0.2})`; c.lineWidth = 7; c.stroke();
  c.setLineDash([22, 26]);
  c.lineDashOffset = -now * 14; pondPath(c, -20); c.strokeStyle = G.night ? 'rgba(180,210,255,0.25)' : 'rgba(255,255,255,0.65)'; c.lineWidth = 4; c.stroke();
  c.lineDashOffset = now * 9; pondPath(c, -40); c.strokeStyle = G.night ? 'rgba(180,210,255,0.12)' : 'rgba(255,255,255,0.3)'; c.lineWidth = 3; c.stroke();
  c.setLineDash([]);
  // pools ripple; lava bubbles
  for (const [x, y, r] of d.pools) {
    if (G.lava) { for (let i = 0; i < 4; i++) { const ph = (now * 0.7 + i * 0.25 + x * 0.01) % 1; c.fillStyle = `rgba(255,230,150,${0.75 * (1 - ph)})`; circ(c, x + Math.cos(i * 2.1 + x) * r * 0.5, y + Math.sin(i * 2.1 + y) * r * 0.4, 3 + ph * 8); c.fill(); } }
    else {
      const ph = (now * 0.35 + x * 0.003) % 1;
      c.strokeStyle = `rgba(255,255,255,${0.35 * (1 - ph)})`; c.lineWidth = 1.5; circ(c, x + r * 0.2, y + r * 0.1, 6 + ph * r * 0.5); c.stroke();
      const a = Math.pow(Math.max(0, Math.sin(now * 1.3 + x)), 6); c.strokeStyle = `rgba(255,255,255,${a * 0.8})`; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 8, y + r * 0.3); c.lineTo(x + 8, y + r * 0.3); c.stroke();
    }
  }
  for (const [x, y] of vents) { // volcanic vents puff smoke
    for (let i = 0; i < 3; i++) { const ph = (now * 0.4 + i / 3 + x * 0.01) % 1; c.fillStyle = `rgba(120,110,110,${0.35 * (1 - ph)})`; circ(c, x + Math.sin(ph * 6 + i) * 6, y - ph * 70, 6 + ph * 16); c.fill(); }
  }

  // the boat, waiting at the shore (with a wake ring)
  const isReady = ready(st);
  const bs = boatSpot(d);
  c.strokeStyle = G.night ? 'rgba(180,210,255,0.2)' : 'rgba(255,255,255,0.45)'; c.lineWidth = 2.5; ell(c, bs.x, bs.y + 4, 24, 62 + Math.sin(now * 1.8) * 4); c.stroke();
  c.save(); c.translate(bs.x + Math.sin(now * 1.8) * 2, bs.y); c.rotate(Math.PI / 2 + Math.sin(now * 1.1) * 0.04); c.scale(1.35, 1.35);
  drawSkin(c, R.skin || 'paper', now, !!G.night);
  c.restore();
  if (isReady && !st.won) {
    const ph = (now * 0.8) % 1;
    c.strokeStyle = `rgba(255,236,150,${0.8 * (1 - ph)})`; c.lineWidth = 4; circ(c, bs.x, bs.y, 40 + ph * 50); c.stroke();
    const ay = d.ship.y - 70 + Math.sin(now * 5) * 7; // arrow over the jetty: walk here
    c.fillStyle = '#ffd75e'; c.strokeStyle = 'rgba(120,80,0,0.5)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(d.ship.x - 15, ay - 10); c.lineTo(d.ship.x + 15, ay - 10); c.lineTo(d.ship.x, ay + 8); c.closePath(); c.fill(); c.stroke();
  }

  // tap marker
  if (st.mark && st.t - st.mark.t < 0.6) {
    const t = (st.t - st.mark.t) / 0.6;
    c.strokeStyle = `rgba(255,255,255,${0.85 * (1 - t)})`; c.lineWidth = 3; ell(c, st.mark.x, st.mark.y + 14, 24 * (1 - t * 0.5), 10 * (1 - t * 0.5)); c.stroke();
    c.fillStyle = `rgba(255,255,255,${0.35 * (1 - t)})`; ell(c, st.mark.x, st.mark.y + 14, 10, 4); c.fill();
  }

  // treasures & heart berries
  d.items.forEach(([x, y], i) => { if (!st.got[i]) drawItem(c, d.item, x, y, now, i, G); });
  d.heals.forEach(([x, y], i) => { if (!st.healed[i]) drawItem(c, 'heart', x, y, now, i + 9, G); });

  // dust kicked up while walking
  if (p.moving && now - lastDust > 0.14) { lastDust = now; fx.push({ x: p.x - p.face * 6 + (Math.random() - 0.5) * 6, y: p.y + 16, vx: -p.face * 18, vy: -14, t: 0, life: 0.5, r: 4 + Math.random() * 2, color: rgbOf(darken(G.path, 0.05)), dust: true }); }

  // trees, the lighthouse and every character, back to front
  const list = st.foes.filter(f => !f.dead).map(f => [f.y + (FOE[f.kind].fly ? 70 : 10), () => drawFoe(c, f, st, now)]);
  for (const s of scenery) list.push([s.y, () => {
    c.save(); c.translate(s.x, s.y); if (!s.rigid) c.rotate(Math.sin(now * 0.8 + s.sway) * 0.012);
    // fade a tree that hides Pip
    if (!s.rigid && p.y < s.y && p.y > s.y - s.h * 0.75 && Math.abs(p.x - s.x) < s.w * 0.33) c.globalAlpha = 0.55;
    c.drawImage(s.img, -s.ox, -s.oy, s.w, s.h); c.restore();
  }]);
  d.beacons.forEach(([x, y], i) => list.push([y, () => drawBeacon(c, x, y, st.lit[i], st.charge[i] / LP.lightT, now, G)]));
  const blink = p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0;
  if (!(opts.hidePip)) list.push([p.y + 14, () => drawPip(c, p, now, blink ? 0.35 : 1, opts.pipScale ?? 1)]);
  list.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());

  // pebbles fly in a little arc; seeds spin
  for (const pb of st.pebbles) {
    const t = Math.min(1, pb.d / Math.max(60, pb.len || 300)), hgt = Math.sin(Math.PI * t) * 22;
    c.fillStyle = 'rgba(0,0,0,0.2)'; ell(c, pb.x, pb.y + 6, 5, 2.2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 3; c.beginPath(); c.moveTo(pb.x - pb.vx * 0.03, pb.y - hgt - pb.vy * 0.03 + 2); c.lineTo(pb.x, pb.y - hgt); c.stroke();
    c.fillStyle = '#8d8a84'; circ(c, pb.x, pb.y - hgt, 6); c.fill(); c.fillStyle = '#d4d1ca'; circ(c, pb.x - 1.8, pb.y - hgt - 1.8, 2.6); c.fill();
  }
  for (const s of st.seeds) {
    const r = s.big ? 9 : 7;
    c.fillStyle = s.big ? 'rgba(255,90,120,0.25)' : 'rgba(160,40,80,0.2)'; circ(c, s.x, s.y, r + 6); c.fill();
    c.save(); c.translate(s.x, s.y); c.rotate(s.life * 9);
    c.fillStyle = s.big ? '#c23656' : '#6a1f3a';
    c.beginPath(); for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283, rr = q % 2 ? r * 0.7 : r * 1.35; q ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill();
    c.fillStyle = s.big ? '#ff5a7a' : '#a8325a'; circ(c, 0, 0, r * 0.75); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.6)'; circ(c, -2, -2, r * 0.28); c.fill();
    c.restore();
  }

  // particles
  for (let i = fx.length - 1; i >= 0; i--) {
    const q = fx[i]; q.t += dt;
    if (q.t > q.life) { fx.splice(i, 1); continue; }
    const t = q.t / q.life;
    if (q.ring) { c.strokeStyle = `rgba(${q.color},${0.8 * (1 - t)})`; c.lineWidth = 4 * (1 - t) + 1; circ(c, q.x, q.y, q.r0 + (q.r1 - q.r0) * t); c.stroke(); continue; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.94; q.vy *= 0.94;
    if (q.dust) { c.fillStyle = `rgba(${q.color},${0.45 * (1 - t)})`; circ(c, q.x, q.y, q.r * (1 + t * 1.4)); c.fill(); continue; }
    c.fillStyle = `rgba(${q.color},${1 - t})`; circ(c, q.x, q.y, q.r * (1 - t * 0.5)); c.fill();
  }

  if (G.amb !== 'firefly') drawAmbient(c, G, now, dt);
  // drifting cloud shadows on sunny islands
  if (!G.night) {
    for (let i = 0; i < 3; i++) {
      const x = ((now * (9 + i * 3) + i * 520) % 1700) - 400, y = 300 + i * 480 + Math.sin(now * 0.05 + i) * 60, r = 230 + i * 40;
      const g = c.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, 'rgba(20,40,60,0.1)'); g.addColorStop(1, 'rgba(20,40,60,0)');
      c.fillStyle = g; ell(c, x, y, r * 1.3, r); c.fill();
    }
  }

  // night: only the area around Pip is lit; treasures, mushrooms, fireflies and lanterns glow through
  if (G.night) {
    const g = c.createRadialGradient(p.x, p.y, 170, p.x, p.y, 620);
    g.addColorStop(0, 'rgba(5,10,28,0)'); g.addColorStop(1, 'rgba(5,10,28,0.7)');
    c.fillStyle = g; c.fillRect(-900, -900, 2700, 3400);
  }
  c.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, col, a) => { const gg = c.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, `rgba(${col},${a})`); gg.addColorStop(1, `rgba(${col},0)`); c.fillStyle = gg; circ(c, x, y, r); c.fill(); };
  d.beacons.forEach(([x, y], i) => { if (st.lit[i]) glow(x, y - 34, 110, '255,170,70', 0.45 + Math.sin(now * 9 + i) * 0.06); });
  for (const [x, y, r, col] of glows) glow(x, y, r, col, (G.night ? 0.45 : G.lava ? 0.3 : 0.18) + Math.sin(now * 2 + x) * 0.06);
  if (G.night) {
    d.items.forEach(([x, y], i) => { if (!st.got[i]) glow(x, y + Math.sin(now * 2.4 + i) * 4, 60, '255,220,130', 0.55 + Math.sin(now * 3 + i) * 0.15); });
    d.heals.forEach(([x, y], i) => { if (!st.healed[i]) glow(x, y, 40, '255,130,150', 0.4); });
    glow(bs.x, bs.y, 90, '255,200,120', isReady ? 0.7 : 0.35);
    for (const f of st.foes) if (!f.dead) glow(f.x, f.y - f.r * 0.3, f.r * 1.6, f.kind === 'boss' ? '255,110,110' : '255,230,120', f.kind === 'boss' ? 0.32 : 0.2);
    glow(p.x, p.y - 10, 70, '255,240,210', 0.12);
  }
  if (G.amb === 'firefly') drawFireflies(c, now);
  c.globalCompositeOperation = 'source-over';

  // screen-space finish: warm light on golden islands, and a soft vignette
  c.setTransform(1, 0, 0, 1, 0, 0);
  const W = R.cv.width, H = R.cv.height;
  if (G.warm) { c.globalCompositeOperation = 'soft-light'; c.fillStyle = 'rgba(255,160,80,0.35)'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
  const vg = c.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.45, W / 2, H * 0.48, Math.hypot(W, H) * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, G.night ? 'rgba(0,0,10,0.45)' : 'rgba(10,30,40,0.22)');
  c.fillStyle = vg; c.fillRect(0, 0, W, H);
  c.setTransform(k, 0, 0, k, v.ox, v.oy);
}

// A stone brazier: dark until Pip stands by it long enough, then it burns.
function drawBeacon(c, x, y, lit, charge, now, G) {
  c.fillStyle = 'rgba(0,0,0,0.25)'; ell(c, x + 6, y + 6, 22, 8); c.fill();
  c.fillStyle = G.night ? '#56637a' : '#8e8a80'; c.beginPath(); c.moveTo(x - 14, y + 4); c.lineTo(x - 9, y - 22); c.lineTo(x + 9, y - 22); c.lineTo(x + 14, y + 4); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x - 9, y - 20, 5, 22);
  c.fillStyle = G.night ? '#6f7f96' : '#a8a398'; ell(c, x, y - 24, 20, 8); c.fill();
  c.fillStyle = '#3a2c24'; ell(c, x, y - 25, 15, 5); c.fill();
  if (lit) {
    for (let i = 0; i < 3; i++) {
      const fl = Math.sin(now * 13 + i * 2) * 3, h = 34 - i * 8, w = 13 - i * 3;
      c.fillStyle = ['#ff7a2a', '#ffb347', '#fff2a8'][i];
      c.beginPath(); c.moveTo(x - w, y - 25); c.quadraticCurveTo(x - w * 0.6, y - 25 - h * 0.6, x + fl, y - 25 - h); c.quadraticCurveTo(x + w * 0.6, y - 25 - h * 0.6, x + w, y - 25); c.closePath(); c.fill();
    }
  } else if (charge > 0) {
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.arc(x, y - 6, 38, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); c.stroke();
    c.fillStyle = `rgba(255,190,90,${0.5 + Math.sin(now * 20) * 0.3})`; circ(c, x + Math.sin(now * 17) * 4, y - 30, 3 + charge * 4); c.fill();
  } else {
    const a = 0.35 + Math.sin(now * 3 + x) * 0.2; // waiting to be lit
    c.strokeStyle = `rgba(255,236,150,${a})`; c.lineWidth = 2.5; c.setLineDash([6, 7]); c.beginPath(); c.arc(x, y - 6, 38, 0, 7); c.stroke(); c.setLineDash([]);
  }
}

// ── Pip, the paper sailor ───────────────────────────────────
export function drawPip(c, p, now, alpha = 1, scale = 1) {
  scale *= 1.15;
  const ph = p.walk * 11, bob = p.moving ? Math.abs(Math.sin(ph)) * 3 : Math.sin(now * 2) * 0.6;
  c.save(); c.globalAlpha = alpha;
  c.fillStyle = 'rgba(0,0,0,0.22)'; ell(c, p.x, p.y + 16, 15 * scale, 5.5 * scale); c.fill();
  c.translate(p.x, p.y - bob); c.scale(p.face * scale, scale);
  const lg = p.moving ? Math.sin(ph) * 5 : 0;
  c.strokeStyle = '#2f4f86'; c.lineWidth = 4.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-4, 7); c.lineTo(-4 + lg, 15); c.moveTo(4, 7); c.lineTo(4 - lg, 15); c.stroke();
  // paper tunic
  c.fillStyle = '#fbfaf4'; c.strokeStyle = '#cfc9b8'; c.lineWidth = 1.3;
  c.beginPath(); c.moveTo(-10, -5); c.lineTo(10, -5); c.lineTo(12.5, 9); c.lineTo(-12.5, 9); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(160,150,130,0.6)'; c.beginPath(); c.moveTo(0, -5); c.lineTo(0, 9); c.stroke();
  // arm (throwing arm swings when tossing)
  const sw = p.toss ? -1.4 * (p.toss / 0.25) : Math.sin(ph) * 0.4;
  c.save(); c.translate(9, -2); c.rotate(sw); c.fillStyle = '#fbfaf4'; c.strokeStyle = '#cfc9b8';
  c.beginPath(); c.roundRect(-2.5, 0, 5, 10, 2.5); c.fill(); c.stroke(); c.fillStyle = '#ffd9bd'; circ(c, 0, 11, 2.8); c.fill(); c.restore();
  // scarf
  c.fillStyle = '#ff7a59'; c.beginPath(); c.roundRect(-9.5, -8, 19, 5, 2.5); c.fill();
  c.beginPath(); c.moveTo(-7, -5); c.lineTo(-15, 2 + Math.sin(now * 6) * 1.5); c.lineTo(-10, -2); c.closePath(); c.fill();
  // head
  c.fillStyle = '#ffdcc0'; circ(c, 0, -16, 10.5); c.fill();
  c.fillStyle = '#5a3b2a'; c.beginPath(); c.arc(-3, -18, 9.5, Math.PI * 0.75, Math.PI * 1.35); c.lineTo(-3, -18); c.fill();
  c.fillStyle = 'rgba(255,140,130,0.5)'; circ(c, 6, -12.5, 2.4); c.fill();
  c.fillStyle = '#2b2a33'; circ(c, 2, -16.5, 1.6); c.fill(); circ(c, 7, -16.5, 1.6); c.fill();
  c.strokeStyle = '#2b2a33'; c.lineWidth = 1.2; c.beginPath(); c.arc(4.5, -13, 2.2, 0.3, Math.PI - 0.3); c.stroke();
  // folded paper hat
  c.fillStyle = '#ffffff'; c.strokeStyle = '#c9c2ae'; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(-13, -22); c.lineTo(13, -22); c.lineTo(10, -25); c.lineTo(0, -38); c.lineTo(-10, -25); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-12, -23.5); c.lineTo(12, -23.5); c.stroke();
  c.strokeStyle = 'rgba(150,140,120,0.5)'; c.beginPath(); c.moveTo(0, -37); c.lineTo(0, -25); c.stroke();
  c.restore();
}

// ── monsters ────────────────────────────────────────────────
function drawFoe(c, f, st, now) {
  const look = f.kind === 'boss' ? f.look : f.kind;
  c.save();
  let sx = 0;
  if (f.st === 'wind' || (f.kind === 'thorn' && f.wind > 0.5)) sx = (Math.random() - 0.5) * 3;
  c.translate(f.x + sx, f.y);
  const s = f.r / (FOE[look]?.r ?? 22);
  if (look === 'crab') drawCrab(c, f, now, s);
  else if (look === 'slime') drawSlime(c, f, now, s);
  else if (look === 'beetle') drawBeetle(c, f, now, s);
  else if (look === 'bat') drawBat(c, f, now, s);
  else if (look === 'thorn') drawThorn(c, f, now, s);
  else if (look === 'golem') drawGolem(c, f, now);
  else if (look === 'wolf') drawWolf(c, f, now);
  else if (look === 'kraken') drawKraken(c, f, now);
  if (f.hurt > 0) { c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,255,255,${f.hurt * 2.4})`; circ(c, 0, 0, f.r * 1.05); c.fill(); c.globalCompositeOperation = 'source-over'; }
  c.restore();
  if (f.st === 'stun') { // stars circling a dazed monster
    for (let i = 0; i < 3; i++) { const a = now * 5 + i * 2.09; c.fillStyle = '#ffe066'; star(c, f.x + Math.cos(a) * f.r * 0.8, f.y - f.r - 8 + Math.sin(a) * 5, 5); }
  }
  if (f.kind === 'boss') {
    const w = 96, x = f.x - w / 2, y = f.y - f.r - 30;
    c.fillStyle = 'rgba(30,20,30,0.55)'; c.beginPath(); c.roundRect(x - 2, y - 2, w + 4, 11, 5.5); c.fill();
    c.fillStyle = f.hp <= f.hp0 / 2 ? '#ff5a5a' : '#ff8a5a'; c.beginPath(); c.roundRect(x, y, Math.max(0, w * f.hp / f.hp0), 7, 3.5); c.fill();
  }
}
function star(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill();
}

function drawCrab(c, f, now, s) {
  c.scale(s, s);
  const crown = f.kind === 'boss', col = f.color || (crown ? '#e8452f' : '#ff6b4a');
  c.fillStyle = 'rgba(0,0,0,0.2)'; ell(c, 0, 10, 26, 9); c.fill();
  c.strokeStyle = '#c8402a'; c.lineWidth = 3; c.lineCap = 'round';
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) {
    const w = Math.sin(now * 16 + k * 1.7 + sd) * 3;
    c.beginPath(); c.moveTo(sd * 13, -1 + k * 5); c.lineTo(sd * 22, 2 + k * 6 + w); c.lineTo(sd * 27, 6 + k * 6 + w); c.stroke();
  }
  const pinch = Math.max(0, Math.sin(now * 7 + f.ax)) * 0.5;
  for (const sd of [-1, 1]) {
    c.beginPath(); c.moveTo(sd * 10, -8); c.lineTo(sd * 18, -17); c.stroke();
    c.fillStyle = col;
    for (const half of [-1, 1]) { c.save(); c.translate(sd * 21, -20); c.rotate(half * (0.15 + pinch) * sd); ell(c, 0, half * 3.5, 7.5, 4.6); c.fill(); c.restore(); }
  }
  const g = c.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, '#ff9a6a'); g.addColorStop(1, col);
  c.fillStyle = g; ell(c, 0, 0, 20, 14); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.25)'; ell(c, -6, -6, 7, 3.5, -0.3); c.fill();
  c.strokeStyle = '#c8402a'; c.lineWidth = 2;
  for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * 5, -11); c.lineTo(sd * 6, -18); c.stroke(); c.fillStyle = '#fff'; circ(c, sd * 6, -20, 4); c.fill(); c.fillStyle = '#2b2a33'; circ(c, sd * 6 + Math.sign(f.dx || 0.01), -20.5, 2); c.fill(); }
  if (crown) {
    c.fillStyle = '#ffd34d'; c.strokeStyle = '#b8860b'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-10, -26); c.lineTo(-10, -34); c.lineTo(-5, -29); c.lineTo(0, -36); c.lineTo(5, -29); c.lineTo(10, -34); c.lineTo(10, -26); c.closePath(); c.fill(); c.stroke();
  }
}

function drawSlime(c, f, now, s) {
  c.scale(s, s);
  const hop = Math.sin((f.ph ?? 0) * Math.PI * 2), sq = 1 + hop * 0.13, lift = Math.max(0, Math.sin((f.ph ?? 0) / 0.5 * Math.PI)) * ((f.ph ?? 0) < 0.5 ? 8 : 0);
  const col = f.color || '#6fd35a';
  c.fillStyle = 'rgba(0,0,0,0.2)'; ell(c, 0, 13, 20 - lift * 0.6, 6); c.fill();
  c.translate(0, -lift);
  const g = c.createRadialGradient(-6, -8, 2, 0, 0, 26); g.addColorStop(0, '#d6ffb8'); g.addColorStop(1, col);
  c.fillStyle = g; c.globalAlpha *= 0.94;
  c.beginPath(); c.moveTo(-22 * sq, 12); c.bezierCurveTo(-24 * sq, -14 / sq, 24 * sq, -14 / sq, 22 * sq, 12); c.closePath(); c.fill();
  c.globalAlpha = 1;
  c.fillStyle = 'rgba(255,255,255,0.5)'; ell(c, -8, -4, 5, 3, -0.5); c.fill();
  c.fillStyle = '#20301c'; ell(c, -6, 1, 2.6, 3.6); c.fill(); ell(c, 6, 1, 2.6, 3.6); c.fill();
  c.fillStyle = '#fff'; circ(c, -5.4, -0.2, 1); c.fill(); circ(c, 6.6, -0.2, 1); c.fill();
  c.strokeStyle = '#20301c'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 6, 3, 0.2, Math.PI - 0.2); c.stroke();
}

function drawBeetle(c, f, now, s) {
  c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.22)'; ell(c, 3, 8, 22, 26); c.fill();
  c.rotate(Math.atan2(f.dy, f.dx) + Math.PI / 2);
  const run = f.st === 'charge' ? 26 : f.st === 'stun' ? 0 : 12;
  c.strokeStyle = '#2a2140'; c.lineWidth = 3; c.lineCap = 'round';
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { const w = Math.sin(now * run + k * 2 + sd) * 4; c.beginPath(); c.moveTo(sd * 12, -8 + k * 9); c.lineTo(sd * 24, -10 + k * 10 + w); c.stroke(); }
  const angry = f.st === 'wind' || f.st === 'charge';
  const g = c.createLinearGradient(-18, 0, 18, 0); g.addColorStop(0, f.color || '#7a62c9'); g.addColorStop(0.5, '#9c86e8'); g.addColorStop(1, f.color || '#4a3790');
  c.fillStyle = g; ell(c, 0, 4, 17, 21); c.fill();
  c.strokeStyle = 'rgba(30,20,60,0.6)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -16); c.lineTo(0, 24); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.25)'; ell(c, -7, -2, 4, 8); c.fill();
  c.fillStyle = '#2a2140'; circ(c, 0, -19, 9); c.fill();
  c.fillStyle = '#3d3060'; c.beginPath(); c.moveTo(-4, -25); c.lineTo(0, -38); c.lineTo(4, -25); c.closePath(); c.fill();
  c.fillStyle = angry ? '#ff4d4d' : '#ffe066'; circ(c, -4, -21, 2.3); c.fill(); circ(c, 4, -21, 2.3); c.fill();
}

function drawBat(c, f, now, s) {
  c.scale(s, s);
  const fl = Math.sin(now * 18 + f.ax);
  c.fillStyle = 'rgba(0,0,0,0.15)'; ell(c, 0, 58, 16, 5); c.fill();
  c.fillStyle = f.color || '#5b3f8c';
  for (const sd of [-1, 1]) {
    c.beginPath(); c.moveTo(sd * 5, -2);
    c.quadraticCurveTo(sd * 18, -16 * fl - 8, sd * 32, -6 * fl - 2);
    c.lineTo(sd * 25, 3); c.lineTo(sd * 19, -1); c.lineTo(sd * 13, 5); c.lineTo(sd * 6, 4); c.closePath(); c.fill();
  }
  c.fillStyle = '#3d2a66'; ell(c, 0, 0, 9, 11); c.fill();
  c.beginPath(); c.moveTo(-7, -7); c.lineTo(-5, -16); c.lineTo(-1, -9); c.moveTo(7, -7); c.lineTo(5, -16); c.lineTo(1, -9); c.fill();
  c.fillStyle = '#ffd34d'; circ(c, -3.4, -3, 2.2); c.fill(); circ(c, 3.4, -3, 2.2); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-2, 3); c.lineTo(-1, 6); c.lineTo(0, 3); c.moveTo(0, 3); c.lineTo(1, 6); c.lineTo(2, 3); c.fill();
}

function drawThorn(c, f, now, s) {
  c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.2)'; ell(c, 3, 8, 28, 12); c.fill();
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * 6.283 + Math.sin(now * 1.5 + i) * 0.05;
    c.fillStyle = i % 2 ? '#3f8f45' : '#5cae55';
    c.beginPath(); c.moveTo(Math.cos(a - 0.3) * 10, Math.sin(a - 0.3) * 10); c.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); c.lineTo(Math.cos(a + 0.3) * 10, Math.sin(a + 0.3) * 10); c.closePath(); c.fill();
  }
  const w = f.wind || 0, r = 13 * (1 + w * 0.3);
  const g = c.createRadialGradient(-4, -4, 1, 0, 0, r); g.addColorStop(0, '#ff8fae'); g.addColorStop(1, f.color || '#c2304f');
  c.fillStyle = g; circ(c, 0, 0, r); c.fill();
  c.fillStyle = '#5a1024'; circ(c, 0, 1, 3 + w * 4); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.5)'; circ(c, -5, -5, 2.5); c.fill();
}

function drawGolem(c, f, now) {
  const s = f.r / 50; c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.25)'; ell(c, 6, 30, 52, 18); c.fill();
  const sw = Math.sin(now * 3) * 4;
  c.fillStyle = '#6f7480';
  circ(c, -46, 4 + sw, 16); c.fill(); circ(c, 46, 4 - sw, 16); c.fill();
  const g = c.createLinearGradient(-40, -40, 40, 40); g.addColorStop(0, '#b4b9c2'); g.addColorStop(1, '#585d68');
  c.fillStyle = g; c.beginPath();
  const pts = [[-38, -24], [-14, -44], [18, -42], [40, -20], [44, 14], [26, 38], [-20, 40], [-44, 16]];
  pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(40,40,50,0.5)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-20, -10); c.lineTo(-6, 6); c.lineTo(-14, 22); c.moveTo(16, -26); c.lineTo(22, -6); c.stroke();
  c.fillStyle = 'rgba(110,160,90,0.7)'; ell(c, 10, -34, 16, 6); c.fill();
  const glow = f.wind > 0 ? '#ffec80' : '#ff9a3c';
  c.fillStyle = glow; circ(c, -12, -12, 5.5); c.fill(); circ(c, 12, -12, 5.5); c.fill();
}

function drawWolf(c, f, now) {
  const s = f.r / 50; c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.3)'; ell(c, 4, 12, 40, 54); c.fill();
  c.rotate(Math.atan2(f.dy, f.dx) + Math.PI / 2);
  const run = f.st === 'charge' ? 24 : 9;
  c.fillStyle = '#2c2840';
  for (const [x, y, k] of [[-20, -18, 0], [20, -18, 1], [-20, 22, 1], [20, 22, 0]]) { circ(c, x, y + Math.sin(now * run + k * 3) * 5, 8); c.fill(); }
  c.beginPath(); c.moveTo(-8, 34); c.quadraticCurveTo(Math.sin(now * 6) * 14, 62, Math.sin(now * 6) * 18, 70); c.quadraticCurveTo(10, 50, 8, 34); c.fill();
  const g = c.createLinearGradient(-26, 0, 26, 0); g.addColorStop(0, '#3a3552'); g.addColorStop(0.5, '#56507a'); g.addColorStop(1, '#3a3552');
  c.fillStyle = g; ell(c, 0, 6, 24, 34); c.fill();
  c.fillStyle = '#3a3552'; circ(c, 0, -34, 18); c.fill();
  c.beginPath(); c.moveTo(-15, -42); c.lineTo(-12, -62); c.lineTo(-3, -48); c.moveTo(15, -42); c.lineTo(12, -62); c.lineTo(3, -48); c.fill();
  c.fillStyle = '#2c2840'; ell(c, 0, -48, 8, 10); c.fill();
  const angry = f.st === 'wind' || f.st === 'charge';
  c.fillStyle = angry ? '#ff4d4d' : '#ffe066'; ell(c, -8, -36, 3.4, 2.4, 0.4); c.fill(); ell(c, 8, -36, 3.4, 2.4, -0.4); c.fill();
}

function drawKraken(c, f, now) {
  const s = f.r / 50; c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.25)'; ell(c, 4, 20, 60, 24); c.fill();
  c.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283 + 0.2, w = Math.sin(now * 2.5 + i * 1.3);
    c.strokeStyle = '#7b3fb0'; c.lineWidth = 13 - (i % 2) * 2;
    c.beginPath(); c.moveTo(Math.cos(a) * 20, Math.sin(a) * 20 + 6);
    c.bezierCurveTo(Math.cos(a) * 45 + w * 10, Math.sin(a) * 45 + 6, Math.cos(a + w * 0.5) * 62, Math.sin(a + w * 0.5) * 62, Math.cos(a + w * 0.7) * 76, Math.sin(a + w * 0.7) * 72 + 6);
    c.stroke();
    c.fillStyle = '#e8b8ff'; circ(c, Math.cos(a) * 46 + w * 6, Math.sin(a) * 46 + 6, 2.4); c.fill();
  }
  const g = c.createRadialGradient(-12, -20, 4, 0, -4, 46); g.addColorStop(0, '#c48ae8'); g.addColorStop(1, '#6a2fa0');
  c.fillStyle = g; ell(c, 0, -6, 40, 44); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.2)'; ell(c, -14, -26, 10, 6, -0.5); c.fill();
  c.fillStyle = '#fff6c8'; circ(c, -14, 4, 9); c.fill(); circ(c, 14, 4, 9); c.fill();
  c.fillStyle = f.wind > 0 ? '#ff3a3a' : '#2b1840'; ell(c, -14, 5, 3, 6); c.fill(); ell(c, 14, 5, 3, 6); c.fill();
}

// ── treasures ───────────────────────────────────────────────
function drawItem(c, kind, x, y, now, i, G) {
  const bob = Math.sin(now * 2.4 + i) * 4;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.18)'; ell(c, x, y + 15, 12, 4); c.fill();
  if (kind !== 'heart') { // a soft beam of light marks treasure from afar
    const bg = c.createLinearGradient(0, y - 90, 0, y + 10); bg.addColorStop(0, 'rgba(255,245,190,0)'); bg.addColorStop(1, `rgba(255,245,190,${0.22 + Math.sin(now * 2 + i) * 0.06})`);
    c.fillStyle = bg; c.beginPath(); c.moveTo(x - 9, y + 10); c.lineTo(x - 14, y - 90); c.lineTo(x + 14, y - 90); c.lineTo(x + 9, y + 10); c.closePath(); c.fill();
  }
  const hg = c.createRadialGradient(x, y + bob, 0, x, y + bob, 30); hg.addColorStop(0, 'rgba(255,250,210,0.55)'); hg.addColorStop(1, 'rgba(255,250,210,0)');
  c.fillStyle = hg; circ(c, x, y + bob, 30); c.fill();
  c.translate(x, y + bob);
  switch (kind) {
    case 'shell': case 'pearl': {
      c.fillStyle = kind === 'pearl' ? '#c9b8e8' : '#ffa8b8';
      c.beginPath(); c.moveTo(0, 9); for (let k = 0; k <= 6; k++) { const a = Math.PI + k / 6 * Math.PI; c.lineTo(Math.cos(a) * 13, Math.sin(a) * 13 + 2); } c.closePath(); c.fill();
      c.strokeStyle = 'rgba(160,60,90,0.45)'; c.lineWidth = 1.3; c.beginPath(); for (let k = 1; k < 6; k++) { const a = Math.PI + k / 6 * Math.PI; c.moveTo(0, 9); c.lineTo(Math.cos(a) * 12, Math.sin(a) * 12 + 2); } c.stroke();
      if (kind === 'pearl') { c.fillStyle = '#fffdf6'; circ(c, 0, 1, 6); c.fill(); c.fillStyle = 'rgba(200,190,255,0.6)'; circ(c, 1.8, 2.5, 2.5); c.fill(); }
      break;
    }
    case 'conch': {
      c.fillStyle = '#ffc89a'; c.beginPath(); c.moveTo(-12, 6); c.quadraticCurveTo(-4, -14, 13, -8); c.quadraticCurveTo(6, 2, 6, 10); c.closePath(); c.fill();
      c.strokeStyle = '#d98a5a'; c.lineWidth = 1.5; c.beginPath(); c.arc(-2, 1, 5, 0, 5); c.stroke(); break;
    }
    case 'crystal': case 'sun': case 'stone': {
      if (kind === 'stone') { c.fillStyle = '#8fa8c0'; ell(c, 0, 0, 12, 9); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(-10, 2); c.quadraticCurveTo(0, -4, 10, 2); c.stroke(); break; }
      const [a, b] = kind === 'sun' ? ['#ffd27a', '#ff7a2a'] : ['#b8f6ff', '#3ab8e0'];
      c.fillStyle = b; c.beginPath(); c.moveTo(0, -15); c.lineTo(10, -4); c.lineTo(0, 13); c.lineTo(-10, -4); c.closePath(); c.fill();
      c.fillStyle = a; c.beginPath(); c.moveTo(0, -15); c.lineTo(10, -4); c.lineTo(0, -1); c.lineTo(-10, -4); c.closePath(); c.fill();
      break;
    }
    case 'berry': case 'heart': {
      const col = kind === 'heart' ? ['#ff6f8a', '#e2365a'] : ['#c49bff', '#7a4fd8'];
      for (const [bx, by] of [[-5, 3], [5, 3], [0, -5]]) { const g = c.createRadialGradient(bx - 2, by - 2, 0.5, bx, by, 7); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g; circ(c, bx, by, 6.5); c.fill(); }
      c.fillStyle = '#4caa58'; c.beginPath(); c.ellipse(4, -12, 6, 2.6, -0.5, 0, 7); c.fill();
      if (kind === 'heart') { c.fillStyle = '#fff'; c.font = 'bold 9px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('+', 0, 3); }
      break;
    }
    case 'lotus': { c.fillStyle = '#6dbb5a'; circ(c, 0, 0, 11); c.fill(); c.fillStyle = '#3d7a34'; for (const [bx, by] of [[0, 0], [-5, -3], [5, -3], [-4, 5], [4, 5]]) { circ(c, bx, by, 2); c.fill(); } break; }
    case 'feather': {
      c.rotate(-0.6); c.fillStyle = '#e8f6ff'; ell(c, 0, 0, 5.5, 15); c.fill(); c.fillStyle = '#7cc8e8'; ell(c, 0, -6, 4.5, 7); c.fill();
      c.strokeStyle = '#7a8a99'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 18); c.stroke(); break;
    }
    case 'jade': case 'coin': {
      const [a, b] = kind === 'jade' ? ['#9ae6b4', '#3aa86a'] : ['#ffe58a', '#e0a92a'];
      const sq = Math.abs(Math.cos(now * 2 + i)) * 0.7 + 0.3;
      c.scale(sq, 1); c.fillStyle = b; circ(c, 0, 0, 12); c.fill(); c.fillStyle = a; circ(c, -1, -1, 9.5); c.fill();
      if (kind === 'jade') { c.fillStyle = b; c.fillRect(-3, -3, 6, 6); } else { c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(-1.5, -6, 3, 9); }
      break;
    }
    case 'acorn': { c.fillStyle = '#c9843e'; ell(c, 0, 3, 8, 10); c.fill(); c.fillStyle = '#7a5130'; c.beginPath(); c.ellipse(0, -4, 10, 6, 0, Math.PI, 0); c.fill(); c.fillRect(-1.2, -14, 2.4, 6); break; }
    case 'star': {
      c.rotate(now * 0.5 + i); c.fillStyle = '#ff9a5a';
      c.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, r = k % 2 ? 6 : 15; k ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
      c.fillStyle = '#ffd0a8'; circ(c, 0, 0, 3); c.fill(); break;
    }
    case 'fly': {
      const fl = Math.sin(now * 20 + i) * 0.5;
      c.fillStyle = 'rgba(220,240,255,0.7)'; ell(c, -5, -3, 6, 3, -0.6 + fl); c.fill(); ell(c, 5, -3, 6, 3, 0.6 - fl); c.fill();
      c.fillStyle = '#fff6a0'; circ(c, 0, 2, 5); c.fill(); c.fillStyle = '#5a4a30'; circ(c, 0, -3, 3); c.fill(); break;
    }
    case 'oil': {
      c.fillStyle = '#ffd05a'; c.beginPath(); c.roundRect(-8, -6, 16, 18, 5); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(-5, -3, 3, 10);
      c.fillStyle = '#8a5a30'; c.fillRect(-4, -12, 8, 6); break;
    }
    case 'gift': {
      c.fillStyle = '#ff6f8a'; c.beginPath(); c.roundRect(-11, -8, 22, 18, 3); c.fill();
      c.fillStyle = '#ffd75e'; c.fillRect(-2, -8, 4, 18); c.fillRect(-11, -1, 22, 4);
      c.beginPath(); c.ellipse(-5, -11, 5, 3, -0.5, 0, 7); c.ellipse(5, -11, 5, 3, 0.5, 0, 7); c.fill(); break;
    }
  }
  c.restore();
  // occasional glint
  const gl = Math.pow(Math.max(0, Math.sin(now * 1.7 + i * 2.3)), 14);
  if (gl > 0.05) { c.fillStyle = `rgba(255,255,255,${gl})`; star(c, x + 10, y + bob - 12, 6 * gl + 2); }
}
