// A simple bot that plays every land like an eager player: sidestep seeds, throw at anything close, otherwise
// walk to the nearest treasure (or the boss), then back to the boat. Reports wins and hearts left.
// Usage: node tools/landbot.mjs [runs]
import { LEVELS } from '../www/js/levels.js';
import { createLand, landStep, landTap } from '../www/js/land.js';

const DT = 1 / 120, runs = +(process.argv[2] || 6);
let allOk = true;
for (const L of LEVELS.filter(l => l.land)) {
  const res = [], times = [], why = [];
  for (let r = 0; r < runs; r++) {
    const st = createLand(L), d = L.land;
    let next = 0, hurts = 0;
    while (st.t < 240 && !st.won && !st.failed) {
      if (st.t >= next) {
        next = st.t + 0.12;
        const p = st.pip, foes = st.foes.filter(f => !f.dead);
        const close = foes.map(f => [Math.hypot(f.x - p.x, f.y - p.y), f]).sort((a, b) => a[0] - b[0])[0];
        const boss = foes.find(f => f.kind === 'boss');
        const left = d.items.map((it, i) => st.got[i] ? null : it).filter(Boolean);
        // sidestep a seed that's about to hit
        const threat = st.seeds.find(sd => { const rx = p.x - sd.x, ry = p.y - sd.y, v = Math.hypot(sd.vx, sd.vy); const along = (rx * sd.vx + ry * sd.vy) / v; return along > 0 && along < 150 && Math.abs(rx * sd.vy - ry * sd.vx) / v < 34; });
        if (threat) { const v = Math.hypot(threat.vx, threat.vy), side = Math.random() < 0.5 ? 1 : -1; landTap(st, L, p.x - threat.vy / v * 70 * side, p.y + threat.vx / v * 70 * side); }
        else if (close && close[0] < 340 && st.cd <= 0) landTap(st, L, close[1].x, close[1].y);
        else if (!st.pip.path.length || st.t % 1 < 0.13) {
          if (left.length) { const it = left.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y))[0]; landTap(st, L, it[0], it[1]); }
          else if (boss) { const dx = p.x - boss.x, dy = p.y - boss.y, dl = Math.hypot(dx, dy) || 1; landTap(st, L, boss.x + dx / dl * 300, boss.y + dy / dl * 300); }
          else landTap(st, L, d.ship.x, d.ship.y);
        }
      }
      landStep(st, L, DT);
      for (const e of st.events) if (e.type === 'hurt') hurts++;
      st.events.length = 0;
    }
    res.push(st.won ? st.pip.hearts : 0); times.push(st.won ? Math.round(st.t) : '-'); why.push(st.won ? '' : st.failed ? 'down' : 'timeout');
  }
  const wins = res.filter(Boolean).length;
  if (!wins) allOk = false;
  console.log(`${L.name.padEnd(20)} won ${wins}/${runs}  hearts left ${res.join(' ')}  secs ${times.join(' ')} ${why.filter(Boolean).join(',')}`);
}
process.exit(allOk ? 0 : 1);
