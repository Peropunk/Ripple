// Replays every stored solution (tools/solutions.json) through the real physics and checks the boat docks,
// and checks that everything on each land can be walked to.
// Usage: node tools/verify.mjs
import { readFileSync } from 'node:fs';
import { LEVELS } from '../www/js/levels.js';
import { createState, step, tap, prepareLevel } from '../www/js/sim.js';
import { landReachable } from '../www/js/land.js';

const sols = JSON.parse(readFileSync(new URL('./solutions.json', import.meta.url), 'utf8'));
const bad = [];
LEVELS.forEach((lv, i) => {
  if (lv.land) { // lands: every treasure, heart berry and the boat must be walkable from the landing spot
    const miss = landReachable(lv);
    if (miss.length) bad.push(`${lv.name}: can't reach ${miss.join(', ')}`);
    return;
  }
  const L = prepareLevel(lv), sol = sols[i];
  if (!sol) { bad.push(`${i + 1} ${L.name}: no solution`); return; }
  const s = createState(L);
  let k = 0, n = 0;
  while (n < 120 * 60 && !s.won && !s.failed) {
    while (k < sol.length && sol[k][2] === n) { tap(s, sol[k][0], sol[k][1]); k++; }
    step(s, L); s.events.length = 0; n++;
  }
  if (!s.won) bad.push(`${i + 1} ${L.name}: ${s.failed ? 'failed (' + s.failed + ')' : 'never docked'}`);
  else if (s.taps !== L.par) bad.push(`${i + 1} ${L.name}: won in ${s.taps} taps but par is ${L.par}`);
});
console.log(`replayed ${LEVELS.length} levels, ${LEVELS.length - bad.length} OK`);
for (const b of bad) console.log('  ' + b);
process.exit(bad.length ? 1 : 0);
