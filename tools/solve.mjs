// Beam-search solver: finds a low tap count for every level using the real game physics.
// Usage: node tools/solve.mjs [levelNumber]   (writes www/js/par.js + tools/solutions.json when run on all)
import { writeFileSync } from 'node:fs';
import { LEVELS } from '../www/js/levels.js';
import { createState, cloneState, step, tap, atRest, pondSD, isWater, prepareLevel, fishPos, P, WORLD, DT } from '../www/js/sim.js';

const CELL = 15, GW = Math.ceil(WORLD.w / CELL), GH = Math.ceil(WORLD.h / CELL);

function distField(L) {
  const cost = new Float32Array(GW * GH), blocked = new Uint8Array(GW * GH);
  const d = L.dock;
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const x = gx * CELL + CELL / 2, y = gy * CELL + CELL / 2, i = gy * GW + gx;
    let b = pondSD(x, y) > -P.boatR;
    for (const r of L._solids) if (Math.hypot(x - r.x, y - r.y) < r.r + P.boatR) b = true;
    for (const w of L._walls) if (x > w.x0 - P.boatR && x < w.x1 + P.boatR && y > w.y0 - P.boatR && y < w.y1 + P.boatR) b = true;
    const ex = d.bx - d.tx, ey = d.by - d.ty; let t = ((x - d.tx) * ex + (y - d.ty) * ey) / (ex * ex + ey * ey);
    t = Math.max(0, Math.min(1, t));
    if (Math.hypot(x - d.tx - ex * t, y - d.ty - ey * t) < P.dockHalf + P.boatR) b = true;
    if (Math.hypot(x - d.gx, y - d.gy) < P.goalR) b = false;
    blocked[i] = b ? 1 : 0;
    let c = 1;
    for (const w of L.whirls) { const dd = Math.hypot(x - w.x, y - w.y); if (dd < w.r) c += 3 * (1 - dd / w.r); }
    cost[i] = c;
  }
  const dist = new Float64Array(GW * GH).fill(1e9); // full precision: float32 rounding made Dijkstra skip valid cells
  const gi = Math.floor(d.gy / CELL) * GW + Math.floor(d.gx / CELL);
  dist[gi] = 0;
  // simple Dijkstra with binary heap
  const heap = [[0, gi]];
  const push = (e) => { heap.push(e); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (heap.length) {
    const [dv, i] = pop(); if (dv > dist[i]) continue;
    const gx = i % GW, gy = (i / GW) | 0;
    for (const [ox, oy, w] of nb) {
      const nx = gx + ox, ny = gy + oy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const j = ny * GW + nx; if (blocked[j]) continue;
      const nd = dv + w * CELL * cost[j];
      if (nd < dist[j]) { dist[j] = nd; push([nd, j]); }
    }
  }
  return (x, y) => {
    const gx = Math.max(0, Math.min(GW - 1, Math.floor(x / CELL))), gy = Math.max(0, Math.min(GH - 1, Math.floor(y / CELL)));
    let best = dist[gy * GW + gx];
    if (best >= 1e9) for (let r = 1; r < 4 && best >= 1e9; r++) for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      const nx = gx + ox, ny = gy + oy; if (nx >= 0 && ny >= 0 && nx < GW && ny < GH) best = Math.min(best, dist[ny * GW + nx] + r * CELL);
    }
    return best;
  };
}

const ANGLES = 24, DISTS = [70, 105, 150, 210, 300, 420];

function runUntilRest(s, L) {
  for (let k = 0; k < 720; k++) {
    step(s, L);
    if (s.won || s.failed) return;
    if (k > 30 && atRest(s)) return;
    if ((L.archers.length || L.cannons.length) && k >= 180) return; // shooters: decide again while still moving
    if (L.tides.length && k >= 240) return; // tides never let the boat rest
  }
}

function solve(L, maxDepth = 10, beamW = 36) {
  prepareLevel(L);
  const df = distField(L);
  // Net levels: head for the nearest uncaught fish first, the dock only once the net is full.
  const score = (s) => {
    const left = s.caught.map((c, i) => c ? null : fishPos(L.catch[i], s.t)).filter(Boolean);
    if (!left.length) return df(s.boat.x, s.boat.y);
    return 5000 * left.length + Math.min(...left.map(f => Math.hypot(f.x - s.boat.x, f.y - s.boat.y)));
  };
  let beam = [{ s: createState(L), taps: [], score: 1e9 }];
  for (let depth = 1; depth <= maxDepth; depth++) {
    const next = new Map();
    let win = null;
    // With koi, timing matters: also try waiting a moment before tapping.
    const waits = L.fish.length || L.catch.length || L.tides.length ? [0, 0.7, 1.4, 2.2] : L.archers.length || L.cannons.length ? [0, 0.6, 1.2] : [0];
    const starts = [];
    for (const node of beam) for (const w of waits) {
      if (!w) { starts.push(node); continue; }
      const s0 = cloneState(node.s);
      for (let k = 0; k < Math.round(w / DT) && !s0.failed; k++) step(s0, L);
      if (!s0.failed && !s0.won) starts.push({ ...node, s: s0 });
    }
    for (const node of starts) {
      const b = node.s.boat;
      for (let ai = 0; ai < ANGLES; ai++) {
        const ang = ai / ANGLES * Math.PI * 2;
        for (const dist of DISTS) {
          const tx = b.x - Math.cos(ang) * dist, ty = b.y - Math.sin(ang) * dist;
          if (!isWater(L, tx, ty, 4)) continue;
          const s = cloneState(node.s);
          tap(s, tx, ty);
          runUntilRest(s, L);
          if (s.failed) continue;
          const taps = node.taps.concat([[tx, ty, Math.round(node.s.t / DT)]]); // exact tap + step index, so replays are exact
          if (s.won) { win = taps; break; }
          const sc = score(s);
          const key = Math.round(s.boat.x / 22) + ',' + Math.round(s.boat.y / 22) + s.pads.map(p => ',' + Math.round(p.x / 40) + ':' + Math.round(p.y / 40)).join('') + '|' + s.caught.map(Number).join('');
          const prev = next.get(key);
          if (!prev || prev.score > sc) next.set(key, { s, taps, score: sc });
        }
        if (win) break;
      }
      if (win) break;
    }
    if (win) return { taps: win.length, solution: win };
    beam = [...next.values()].sort((a, b) => a.score - b.score).slice(0, beamW);
    if (!beam.length) break;
  }
  return { taps: null, best: beam[0]?.score };
}

// Results are cached per level (by name) with a fingerprint of the level and of the physics,
// so adding or editing a few levels only re-solves those. Pass --all to ignore the cache.
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
const CACHE = new URL('./solved.json', import.meta.url);
const simHash = createHash('sha1').update(readFileSync(new URL('../www/js/sim.js', import.meta.url))).digest('hex').slice(0, 12);
const fingerprint = (L) => createHash('sha1').update(JSON.stringify({
  boat: L.boat, dock: { side: L.dock.side, at: L.dock.at, len: L.dock.len }, rocks: L.rocks, pads: L.pads, whirls: L.whirls, winds: L.winds,
  flies: L.flies, fish: L.fish, catch: L.catch, archers: L.archers, lights: L.lights, cannons: L.cannons,
  ...(L.ledges.length ? { ledges: L.ledges.map(l => [l.y, l.gaps]) } : {}), ...(L.tides.length ? { tides: L.tides } : {}),
})).digest('hex').slice(0, 12);
let cache = { sim: simHash, levels: {} };
if (existsSync(CACHE) && !process.argv.includes('--all')) { try { const c = JSON.parse(readFileSync(CACHE, 'utf8')); if (c.sim === simHash) cache = c; } catch {} }

const arg = process.argv.slice(2).find(a => /^\d+$/.test(a));
const only = arg ? [Number(arg) - 1] : LEVELS.map((_, i) => i);
const results = [];
for (const i of only) {
  if (LEVELS[i].land) { results[i] = { taps: 0, solution: null, land: true }; continue; } // lands are walked, not rippled
  const L = prepareLevel(LEVELS[i]), fp = fingerprint(L), hit = cache.levels[L.name];
  if (!arg && hit && hit.fp === fp) { results[i] = hit; continue; }
  const t0 = Date.now();
  const r = solve(L);
  results[i] = { fp, taps: r.taps, solution: r.solution || null };
  if (r.taps) cache.levels[L.name] = results[i];
  console.log(`L${String(i + 1).padStart(2)} ${L.name.padEnd(18)} taps=${r.taps ?? 'UNSOLVED (best ' + Math.round(r.best) + ')'}  ${(Date.now() - t0) / 1000}s`);
}
if (!arg) {
  writeFileSync(CACHE, JSON.stringify(cache));
  writeFileSync(new URL('../www/js/par.js', import.meta.url), '// Generated by tools/solve.mjs — fewest taps the solver found per level.\nexport const PAR = ' + JSON.stringify(results.map(r => r.taps ?? 6)) + ';\n');
  writeFileSync(new URL('./solutions.json', import.meta.url), JSON.stringify(results.map(r => r.solution ?? null)));
  const sea = results.filter(r => !r.land);
  console.log(`${sea.filter(r => r.taps).length}/${sea.length} pond levels solved`);
}
