// Ripple — game controller: screens, input, loop, progress.
import { createState, step, tap, inPond, isWater, prepareLevel, starsFor, cannonAngle, DT, P } from './sim.js';
import { LEVELS, CHAPTERS, levelLabel } from './levels.js';
import { Renderer, THEMES, SKINS, drawSkin, drawPipTop } from './render.js';
import { createLand, landStep, landTap, drawLand, landFx, landStars, landToWorld, boatSpot, landGoal, ITEMS, BOSSES, GROUNDS, LP } from './land.js';
import { Audio, TRACKS } from './audio.js';
import { Capacitor, registerPlugin, SystemBars } from '../vendor/capacitor-core.js';
import { playStory } from './story.js';

// Story films that open a chapter (the first one plays at first launch instead).
const CHAPTER_FILMS = { calm: 'first', stones: 'stones', moon: 'moon', lilies: 'lily' };

const native = Capacitor.isNativePlatform();
const App = native ? registerPlugin('App') : null;
const Haptics = native ? registerPlugin('Haptics') : null;

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const R = new Renderer(canvas);
const audio = new Audio();

// ── save data ───────────────────────────────────────────────
const SAVE_KEY = 'ripple.save.v1';
const save = (() => {
  const def = { best: {}, seen: {}, settings: { music: true, sfx: true, haptics: true, track: 'pond', skin: 'paper' } };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s ? { ...def, ...s, settings: { ...def.settings, ...s.settings } } : def; }
  catch { return def; }
})();
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };
// v2: progress is keyed by level name so adding or reordering levels never shifts stars.
if (save.v !== 2) {
  const OLD = ["First Drift", "Off Centre", "Side Door", "The Long Way", "Homeward", "Stepping Stone", "Narrow Gate", "Slalom", "Breakwater", "Rock Garden", "Lily Pad", "Crowded Dock", "Green Gate", "Lily Hedge", "Lotus Maze", "Swirl", "Slingshot", "Twin Eddies", "Stone and Swirl", "The Drain", "Crosswind", "Headwind", "Leeward Stone", "Gust and Eddy", "Tailwind", "Koi Pond", "Figure Eight", "Two Koi", "Koi at the Dock", "Koi Current", "Golden Gate", "Lotus Labyrinth", "Eddy Garden", "The Gauntlet", "Homecoming", "First Light", "Hidden Stones", "Lantern Lilies", "Night Breeze", "Moonlit Pond"];
  const best = {};
  for (const [k, v] of Object.entries(save.best)) best[/^\d+$/.test(k) ? OLD[+k] : k] = v;
  save.best = best; save.seen = {}; save.v = 2; persist();
}
const bestOf = (i) => save.best[LEVELS[i].name];
audio.sfxOn = save.settings.sfx; audio.musicOn = save.settings.music; audio.setTrack(save.settings.track);

const qs = new URLSearchParams(location.search); // dev helpers: ?all unlocks everything, ?level=N jumps in
// a level you've already beaten stays open (new chapters can be inserted before ones you've played)
const unlocked = (i) => i === 0 || !!bestOf(i - 1) || !!bestOf(i) || qs.has('all');
const totalStars = () => LEVELS.reduce((a, l) => a + (save.best[l.name]?.stars || 0), 0);

// ── menu pond (title background) ────────────────────────────
const MENU = prepareLevel({ index: 99, menu: true, boat: { x: 450, y: 980, a: -0.4 }, dock: { side: 'top', at: 450, len: -200 }, noDock: true,
  fish: [{ x: 450, y: 900, rx: 290, ry: 520, speed: 95, dir: 1, look: 0 }, { x: 430, y: 1000, rx: 230, ry: 300, speed: 80, dir: -1, phase: 2, look: 1 }] });

// ── state ───────────────────────────────────────────────────
let mode = 'title';      // title | levels | play | won | failing
let paused = false;
let L = MENU, S = createState(MENU), li = -1;
let gt = 0, acc = 0, last = performance.now();
let nextAuto = 1.2, endAnim = null, hint = null, coachTimer = 0, coachIntro = false;

R.skin = save.settings.skin;
R.setLevel(MENU, 'calm');
setChrome('calm');

function setChrome(theme) {
  const T = THEMES[theme];
  document.body.style.backgroundColor = T.bank;
  document.body.classList.toggle('night', !!T.night);
  document.querySelector('meta[name=theme-color]').content = T.bank;
  if (native) SystemBars.setStyle({ style: T.night ? 'DARK' : 'LIGHT' }).catch(() => {});
}

function haptic(kind = 'LIGHT') {
  if (!save.settings.haptics) return;
  if (Haptics) Haptics.impact({ style: kind }).catch(() => {});
  else if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(kind === 'LIGHT' ? 8 : 18);
}

// ── screens ─────────────────────────────────────────────────
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
}
function modal(id, on) { $(id).classList.toggle('on', on); }
const anyModal = () => document.querySelector('.modal.on');

function wipe(x, y, mid) {
  const w = $('wipe');
  w.style.setProperty('--x', x + 'px'); w.style.setProperty('--y', y + 'px');
  w.classList.add('on');
  setTimeout(() => { mid(); requestAnimationFrame(() => requestAnimationFrame(() => w.classList.remove('on'))); }, 440);
}
const centerOf = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

function toast(text, ms = 1800) {
  const t = $('toast'); t.textContent = text; t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), ms);
}
// A short note low on the screen during play (never over the action).
function note(text, ms = 2000) {
  const n = $('note'); n.textContent = text; n.classList.add('on');
  clearTimeout(n._h); n._h = setTimeout(() => n.classList.remove('on'), ms);
}
// The briefing card: the level waits, frozen, until you tap. Shown once per level per session.
let briefOpen = false;
const briefed = new Set();
function brief(key, title, text) {
  if (briefed.has(key)) return;
  briefed.add(key);
  briefOpen = true; paused = true;
  $('briefTitle').textContent = title; $('briefText').textContent = text;
  $('brief').classList.add('on');
}
function closeBrief() {
  if (!briefOpen) return;
  briefOpen = false; paused = false; last = performance.now();
  $('brief').classList.remove('on');
}
$('brief').addEventListener('pointerdown', (e) => { e.preventDefault(); audio.unlock(); audio.click(); closeBrief(); });

function coach(text, ms = 0, title = '') {
  const c = $('coach'); clearTimeout(coachTimer);
  if (!text) { c.classList.remove('on'); return; }
  c.innerHTML = `<b>${title}</b><span>${text}</span>`;
  c.classList.add('on');
  if (ms) coachTimer = setTimeout(() => c.classList.remove('on'), ms);
}

function goTitle() { mode = 'title'; paused = false; toMenuPond(); updateTitle(); show('title'); }
function goLevels() {
  mode = 'levels'; paused = false; toMenuPond(); buildLevels(); show('levels');
  const cur = document.querySelector('.lv.current');
  if (cur) requestAnimationFrame(() => cur.closest('.chapter').scrollIntoView({ block: 'center', behavior: 'instant' }));
}
function toMenuPond() {
  briefOpen = false; $('brief').classList.remove('on');
  document.body.classList.remove('on-land'); R.cv.style.transform = '';
  if (L !== MENU) { L = MENU; S = createState(MENU); R.setLevel(MENU, 'calm'); setChrome('calm'); }
  coach(''); hint = null;
}

// ── level select ────────────────────────────────────────────
function starIcons(n, total = 3, cls = '') {
  let h = '';
  for (let i = 0; i < total; i++) h += `<svg class="${i < n ? 'on' : ''} ${cls}"><use href="#i-star"/></svg>`;
  return h;
}
function buildLevels() {
  $('totalStars').textContent = `${totalStars()} / ${LEVELS.length * 3}`;
  const firstOpen = LEVELS.findIndex((_, i) => unlocked(i) && !bestOf(i));
  let html = '';
  CHAPTERS.forEach((ch, ci) => {
    const T = THEMES[ch.theme], idx = chapterLevels(ci);
    const got = idx.reduce((a, i) => a + (bestOf(i)?.stars || 0), 0), done = idx.filter(i => bestOf(i)).length;
    const open = unlocked(idx[0]), complete = done === idx.length, perfect = got === idx.length * 3;
    const accent = T.night ? '#ffd66b' : T.deep;
    const bg = T.night ? `linear-gradient(150deg, #2a3f68, #141f3a)` : `linear-gradient(150deg, ${T.w1}, ${T.w2})`;
    html += `<section class="chapter ${T.night ? 'dark' : ''} ${open ? '' : 'locked'}" style="background:${bg};--a:${accent}">
      <header class="ch-head"><div class="ch-icon"><svg><use href="#ic-${ch.id}"/></svg></div>
        <div class="ch-title"><div class="num">Chapter ${ci + 1}</div><h3>${ch.name}</h3></div>
        <div class="cs"><svg><use href="#i-star"/></svg>${got}/${idx.length * 3}</div></header>`;
    if (!open) {
      html += `<div class="ch-lock"><svg><use href="#i-lock"/></svg>Finish ${CHAPTERS[ci - 1].name} to unlock</div></section>`;
      return;
    }
    html += `<div class="ch-bar"><i style="width:${(done / idx.length) * 100}%"></i></div>
      <div class="ch-meta"><span>${done} of ${idx.length} levels</span>${perfect ? '<span class="ch-badge gold">★ Mastered</span>' : complete ? '<span class="ch-badge">✓ Complete</span>' : ''}</div>
      <p>${ch.blurb}</p>${CHAPTER_FILMS[ch.id] ? `<button class="story-chip" data-film="${CHAPTER_FILMS[ch.id]}"><svg><use href="#i-play"/></svg>Story</button>` : ''}<div class="lv-row">`;
    let landHtml = '';
    for (const i of idx) {
      const b = bestOf(i);
      if (LEVELS[i].land) { // the chapter's island, as a wide card under its ponds
        const lcls = !unlocked(i) ? 'locked' : [i === firstOpen ? 'current' : '', b ? 'done' : ''].join(' ');
        landHtml = unlocked(i)
          ? `<button class="land-btn ${lcls}" data-i="${i}"><svg class="li"><use href="#i-isle"/></svg><span class="ln"><small>${MISSION_NAMES[LEVELS[i].land.mission || 'gather']}</small>${LEVELS[i].name}</span><span class="ls">${starIcons(b?.stars || 0)}</span></button>`
          : `<button class="land-btn locked" aria-label="Locked"><svg class="li"><use href="#i-isle"/></svg><span class="ln"><small>Island</small>${LEVELS[i].name}</span><svg class="lk"><use href="#i-lock"/></svg></button>`;
        continue;
      }
      const cls = !unlocked(i) ? 'locked' : [i === firstOpen ? 'current' : '', b ? 'done' : '', b?.stars === 3 ? 'perfect' : ''].join(' ');
      html += unlocked(i)
        ? `<button class="lv ${cls}" data-i="${i}" aria-label="Level ${LEVELS[i].num}">${LEVELS[i].num}<span class="ls">${starIcons(b?.stars || 0)}</span></button>`
        : `<button class="lv locked" aria-label="Locked"><svg><use href="#i-lock"/></svg></button>`;
    }
    html += `</div>${landHtml}</section>`;
  });
  $('chapters').innerHTML = html;
}
$('chapters').addEventListener('click', (e) => {
  const sc = e.target.closest('.story-chip');
  if (sc) { audio.unlock(); audio.click(); playStory({ audio, film: sc.dataset.film, gate: false }); return; }
  const b = e.target.closest('.lv[data-i], .land-btn[data-i]'); if (!b) return;
  audio.unlock(); audio.click();
  const [x, y] = centerOf(b);
  wipe(x, y, () => startLevel(+b.dataset.i));
});

// ── play ────────────────────────────────────────────────────
function startLevel(i) {
  if (LEVELS[i].land) return startLand(i);
  li = i; L = prepareLevel(LEVELS[i]); S = createState(L);
  const ch = CHAPTERS[L.ch];
  R.setLevel(L, ch.theme); setChrome(ch.theme);
  mode = 'play'; paused = false; endAnim = null; acc = 0;
  modal('complete', false); modal('pause', false);
  if (qs.has('ff')) { for (let n = 0; n < +qs.get('ff') / DT && !S.failed; n++) { step(S, L); S.events.length = 0; } } // dev: fast-forward
  $('hudName').innerHTML = `<svg class="hud-ic"><use href="#ic-${ch.id}"/></svg>${L.num} · ${L.name}`;
  updateHud();
  show('hud');
  hint = null; coach(''); coachIntro = false;
  if (i === 0 && !bestOf(0)) {
    hint = { x: L.boat.x, y: L.boat.y + 80 };
    coach('Tap gently, just behind the boat. Just like Nani showed you.', 0, 'Your turn');
  } else if (LEVELS.findIndex(l => l.ch === L.ch) === i) {
    // first level of a chapter: introduce the new element (stays up for a while; taps don't dismiss it)
    const intro = () => {
      coachIntro = true;
      brief('ch:' + ch.id, `New · ${ch.name}`, ch.blurb);
      save.seen[ch.id] = true; persist();
    };
    const film = CHAPTER_FILMS[ch.id];
    save.films = save.films || {};
    if (film && film !== 'first' && !save.films[film]) {
      // the chapter's story plays first; the level waits underneath
      paused = true;
      playStory({ audio, film, gate: false, onDone: () => { save.films[film] = true; persist(); paused = false; last = performance.now(); intro(); } });
    } else intro();
  } else if (L.tip) {
    coachIntro = true;
    brief('tip:' + L.name, `${L.num} · ${L.name}`, L.tip);
  }
}

// A land: Pip goes ashore. Gather every treasure (and beat the boss), then walk back to the boat.
function questOf(L) {
  const d = L.land, boss = d.foes.find(f => f.kind === 'boss');
  const extra = d.items.length && d.mission !== 'gather' ? ` Grab the ${d.items.length} ${ITEMS[d.item]} too.` : '';
  if (d.mission === 'hunt') return `Drive off all ${d.foes.length} monsters, then walk back to the boat.${extra}`;
  if (d.mission === 'beacons') return `Light all ${d.beacons.length} beacons: stand beside each one until it catches. Then back to the boat.${extra}`;
  if (d.mission === 'survive') return `Hold out for ${d.time} seconds while monsters keep coming, then run for the boat.${extra}`;
  return `Gather ${d.items.length} ${ITEMS[d.item]}${boss ? ` and defeat ${BOSSES[boss.look]}` : ''}, then walk back to the boat.`;
}
const MISSION_NAMES = { gather: 'Treasure hunt', hunt: 'Monster hunt', beacons: 'Beacons', survive: 'Hold out' };
function startLand(i) {
  li = i; L = LEVELS[i]; S = createLand(L);
  const ch = CHAPTERS[L.ch], G = GROUNDS[L.land.ground] || GROUNDS.meadow;
  R.theme = THEMES[ch.theme]; R.shake = 0;
  setChrome(ch.theme);
  document.body.style.backgroundColor = G.sea[0];
  document.body.classList.toggle('night', !!G.night);
  mode = 'play'; paused = false; endAnim = null; acc = 0;
  modal('complete', false); modal('pause', false);
  $('hudName').innerHTML = `<svg class="hud-ic"><use href="#i-isle"/></svg>${L.name}`;
  updateHud();
  show('hud');
  hint = null; coach(''); coachIntro = true;
  const first = !LEVELS.slice(0, i).some(l => l.land);
  const how = first || !save.seen.land ? ' Tap the ground to walk. Tap a monster to throw a pebble.' : '';
  save.seen.land = true; persist();
  brief('land:' + L.name, `Land ho! · ${L.name}`, `${L.land.story} ${questOf(L)}${how}`);
}

function updateHud() {
  document.body.classList.toggle('on-land', !!L.land);
  if (L.land) {
    const [count, label] = landGoal(S, L);
    $('hudTaps').textContent = count;
    $('hudTapsLbl').textContent = label;
    $('hudStars').innerHTML = [0, 1, 2].map(k => `<svg class="heart ${k < S.pip.hearts ? '' : 'off'}"><use href="#i-heart"/></svg>`).join('');
    $('hudFlies').innerHTML = ''; $('hudCatch').innerHTML = '';
    return;
  }
  $('hudTaps').textContent = S.taps;
  $('hudTapsLbl').textContent = S.taps === 1 ? 'tap' : 'taps';
  const st = starsFor(S.taps, L.par, false, false);
  $('hudStars').innerHTML = [0, 1, 2].map(k => `<svg class="${k < st ? '' : 'off'}"><use href="#i-star"/></svg>`).join('');
  const nf = L.flies.length;
  $('hudFlies').innerHTML = nf ? `<svg><use href="#i-fly"/></svg>${S.flies.filter(Boolean).length}/${nf}` : '';
  const nc = L.catch.length;
  $('hudCatch').innerHTML = nc ? `<svg><use href="#i-net"/></svg>${S.caught.filter(Boolean).length}/${nc}` : '';
}

function restart(fromBtn) {
  if (li < 0) return;
  const [x, y] = fromBtn ? centerOf(fromBtn) : [innerWidth / 2, innerHeight / 2];
  wipe(x, y, () => startLevel(li));
}

function onWin() {
  mode = 'won';
  const isLand = !!L.land;
  const flyAll = !isLand && L.flies.length > 0 && S.flies.every(Boolean);
  const stars = isLand ? landStars(S) : starsFor(S.taps, L.par, flyAll, L.flies.length > 0);
  const score = isLand ? LP.hearts - S.pip.hearts : S.taps; // lower is better: taps, or hearts lost on land
  const prev = bestOf(li);
  const newBest = !prev || score < prev.taps;
  const chapterWasDone = chapterLevels(L.ch).every(k => bestOf(k));
  const before = totalStars();
  save.best[L.name] = { stars: Math.max(stars, prev?.stars || 0), taps: Math.min(score, prev?.taps ?? 1e9) };
  const after = totalStars();
  const fresh = SKINS.filter(k => k.stars > before && k.stars <= after);
  if (fresh.length) setTimeout(() => toast(`New boat unlocked: ${fresh.map(k => k.name).join(', ')}! Try it in Boats`, 3200), 2400);
  persist();
  if (isLand) endAnim = { t0: gt, land: true, x0: S.pip.x, y0: S.pip.y };
  else { const b = S.boat; endAnim = { t0: gt, x0: b.x, y0: b.y, a0: b.a }; }
  audio.win(); haptic('MEDIUM');
  setTimeout(() => {
    if (mode !== 'won') return;
    $('cTitle').textContent = isLand ? (stars === 3 ? 'Not a scratch' : 'Back aboard') : stars === 3 ? 'Perfect' : stars === 2 ? 'Lovely' : 'Docked';
    $('cLine').textContent = isLand ? `${S.pip.hearts} ${S.pip.hearts === 1 ? 'heart' : 'hearts'} left` : `${S.taps} ${S.taps === 1 ? 'tap' : 'taps'}`;
    let sub = '';
    if (isLand) {
      const d = L.land, boss = d.foes.find(f => f.kind === 'boss');
      sub = stars < 3 ? 'Lose no hearts for three stars' : boss ? `You beat ${BOSSES[boss.look]}!`
        : d.mission === 'hunt' ? 'Not a monster left' : d.mission === 'beacons' ? 'Every beacon burning' : d.mission === 'survive' ? 'Held out to the end' : `All ${d.items.length} ${ITEMS[d.item]} aboard`;
    }
    else if (L.flies.length) sub = flyAll ? `All ${L.flies.length} fireflies · bonus star` : `Fireflies ${S.flies.filter(Boolean).length}/${L.flies.length}`;
    else if (stars < 3) sub = `Try ${L.par + 1} ${L.par + 1 === 1 ? 'tap' : 'taps'} for three stars`;
    else if (newBest && prev) sub = 'New best!';
    $('cSub').textContent = sub;
    const idx = chapterLevels(L.ch), doneCount = idx.filter(k => bestOf(k)).length, ch = CHAPTERS[L.ch];
    const chapterDone = doneCount === idx.length && !chapterWasDone;
    $('cCard').classList.toggle('chapter-done', chapterDone);
    $('cBadgeIcon').setAttribute('href', `#ic-${ch.id}`);
    if (chapterDone) {
      $('cTitle').textContent = 'Chapter complete!';
      const got = idx.reduce((a, k) => a + (bestOf(k)?.stars || 0), 0);
      $('cSub').textContent = `${ch.name} · ★ ${got} of ${idx.length * 3}`;
    }
    $('cProg').style.width = '0%';
    requestAnimationFrame(() => requestAnimationFrame(() => { $('cProg').style.width = `${(doneCount / idx.length) * 100}%`; }));
    const nx = LEVELS[li + 1];
    $('cNextName').innerHTML = !nx ? 'Pip is home. The voyage is complete' : nx.land ? `Land ho! · <b>${nx.name}</b>` : nx.ch !== L.ch ? `Set sail · <b>${CHAPTERS[nx.ch].name}</b>` : `Up next · <b>${nx.num}. ${nx.name}</b>`;
    if (stars === 3 || chapterDone) confetti($('cCard'), chapterDone ? 46 : 28);
    const svgs = $('cStars').querySelectorAll('svg');
    svgs.forEach(s => s.classList.remove('got'));
    $('cNext').querySelector('span').textContent = li + 1 < LEVELS.length ? 'Next' : 'Finish';
    modal('complete', true);
    svgs.forEach((s, k) => {
      if (k < stars) setTimeout(() => { s.style.animationDelay = '0s'; s.classList.add('got'); audio.star(k); haptic('LIGHT'); }, 380 + k * 260);
    });
  }, 900);
}

function confetti(card, n) {
  const cols = ['#f5b445', '#ff7aa8', '#5ec8c6', '#8f7bff', '#ffd66b', '#7fd07a'];
  for (let k = 0; k < n; k++) {
    const el = document.createElement('i'); el.className = 'confetti';
    const a = (Math.random() - 0.5) * Math.PI * 1.1, v = 120 + Math.random() * 220;
    el.style.cssText = `background:${cols[k % cols.length]};--dx:${Math.sin(a) * v}px;--dy:${-60 + Math.random() * 380}px;--r:${(Math.random() - 0.5) * 900}deg;animation-delay:${0.35 + Math.random() * 0.4}s`;
    card.appendChild(el); setTimeout(() => el.remove(), 2600);
  }
}

function onFail(ev) {
  mode = 'failing';
  if (L.land) {
    endAnim = { t0: gt, land: true, fail: true };
    audio.fail(); haptic('HEAVY');
    setTimeout(() => toast('Pip needs a rest. Try again', 1900), 400);
    setTimeout(() => { if (mode === 'failing') restart(); }, 1700);
    return;
  }
  const koi = ev.cause === 'koi' || ev.cause === 'arrow' || ev.cause === 'cannon';
  endAnim = { t0: gt, x0: S.boat.x, y0: S.boat.y, cx: koi ? S.boat.x : ev.x, cy: koi ? S.boat.y : ev.y, fail: true, koi };
  if (koi) { R.splash(S.boat.x, S.boat.y, gt); R.addRipple(S.boat.x, S.boat.y, gt, true); }
  audio.fail(); haptic('HEAVY');
  setTimeout(() => toast(ev.cause === 'cannon' ? 'A cannonball sank the boat. Try again' : ev.cause === 'arrow' ? 'An arrow sank the boat. Try again' : koi ? 'A koi tipped the boat over. Try again' : 'Pulled under. Try again', 1900), 500);
  setTimeout(() => { if (mode === 'failing') restart(); }, 1500);
}

function handleEvents() {
  for (const e of S.events) {
    if (e.type === 'hit') { R.hit(e.j); if (mode === 'play') haptic('LIGHT'); }
    else if (e.type === 'bump' && mode === 'play') { audio.bump(e.v); if (!e.soft) haptic('LIGHT'); }
    else if (e.type === 'dive') { R.bubbles(e.x, e.y, gt); if (mode === 'play') audio.dive(); }
    else if (e.type === 'shoot') audio.twang();
    else if (e.type === 'thunk') { audio.thunk(); R.splash(e.x, e.y, gt, 6); }
    else if (e.type === 'fire') {
      const cn = L.cannons[e.k], mortar = e.kind === 'mortar';
      audio.cannon(mortar);
      R.smoke(e.x, e.y, mortar ? Math.atan2(S.boat.y - e.y, S.boat.x - e.x) : cannonAngle(cn, S.t), gt);
    }
    else if (e.type === 'boom') { R.explode(e.x, e.y, gt); audio.boom(); if (mode === 'play') haptic('HEAVY'); }
    else if (e.type === 'fall') { R.splash(e.x, e.y + 10, gt, 14); R.addRipple(e.x, e.y + 20, gt, true); if (mode === 'play') { audio.drop(0, 0.5); haptic('LIGHT'); } }
    else if (e.type === 'plop') { R.splash(e.x, e.y, gt, 10); audio.thunk(); }
    else if (e.type === 'catch') {
      audio.fly(S.caught.filter(Boolean).length + 1); R.splash(e.x, e.y, gt); haptic('MEDIUM'); updateHud();
      if (S.caught.every(Boolean)) note('Net full! Head to the dock');
    }
    else if (e.type === 'locked' && mode === 'play') { audio.bump(120); note('Catch every fish in the net first', 1600); }
    else if (e.type === 'fly') { audio.fly(e.i); R.burst(e.x, e.y, gt); updateHud(); haptic('LIGHT'); }
    else if (e.type === 'item') { audio.fly(e.n - 1); landFx(e); haptic('LIGHT'); updateHud(); }
    else if (e.type === 'heal') { audio.fly(4); landFx(e); haptic('LIGHT'); updateHud(); note('Heart berry! +1 heart', 1400); }
    else if (e.type === 'allfound') { audio.chime(); landFx(e); if (mode === 'play') note('All done! Back to the boat'); }
    else if (e.type === 'throw') audio.toss();
    else if (e.type === 'smack') { audio.thunk(); landFx(e); }
    else if (e.type === 'kill') { landFx(e); updateHud(); if (e.boss) { audio.boom(); R.shake = 1; haptic('HEAVY'); } else { audio.poof(); haptic('LIGHT'); } }
    else if (e.type === 'hurt') { audio.ouch(); landFx(e); R.shake = 0.7; haptic('HEAVY'); updateHud(); }
    else if (e.type === 'spit') audio.spit();
    else if (e.type === 'roar') { audio.roar(); landFx(e); }
    else if (e.type === 'charge') audio.bump(180);
    else if (e.type === 'lit') { audio.chime(); landFx(e); haptic('MEDIUM'); updateHud(); }
    else if (e.type === 'spawn') { audio.spit(); landFx(e); }
    else if (e.type === 'tick') { updateHud(); if (e.left === 0 && mode === 'play') note('You held out! Back to the boat'); }
    else if (e.type === 'bonk') { audio.thunk(); landFx(e); }
    else if (e.type === 'plink' || e.type === 'drop') landFx(e);
    else if (e.type === 'win' && mode === 'play') onWin();
    else if (e.type === 'fail' && mode === 'play') onFail(e);
  }
  S.events.length = 0;
}

// ── input ───────────────────────────────────────────────────
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  if (anyModal() || paused) return;
  const w = R.toWorld(e.clientX, e.clientY);
  if (L.land) {
    if (mode !== 'play') return;
    const lw = landToWorld(R, e.clientX, e.clientY), r = landTap(S, L, lw.x, lw.y);
    if (r === 'walk') audio.click();
    return;
  }
  if (!inPond(w.x, w.y, 6)) return;
  if (mode === 'play') {
    if (!isWater(L, w.x, w.y, 4)) return; // tapping the stone ledge does nothing
    tap(S, w.x, w.y);
    R.addRipple(w.x, w.y, gt);
    audio.drop((w.x - 450) / 450);
    haptic('LIGHT');
    updateHud();
    if (hint) { hint = null; coach('Nice. Keep nudging it to the dock', 2600); }
    else if (S.taps === 1 && !coachIntro) coach('');
  } else if (mode === 'title' || mode === 'levels' || mode === 'boats') {
    tap(S, w.x, w.y); R.addRipple(w.x, w.y, gt); audio.drop((w.x - 450) / 450, 0.8);
    nextAuto = gt + 4;
  }
}, { passive: false });

$('playBtn').onclick = () => {
  audio.unlock(); audio.click();
  const [x, y] = centerOf($('playBtn'));
  wipe(x, y, () => startLevel(nextLevel()));
};
// first unlocked level you haven't finished (or the last one, once everything is done)
function nextLevel() { const i = LEVELS.findIndex((_, k) => unlocked(k) && !bestOf(k)); return i < 0 ? LEVELS.length - 1 : i; }
function updateTitle() {
  $('titleStars').textContent = `${totalStars()} / ${LEVELS.length * 3}`;
  const started = !!bestOf(0), i = nextLevel(), ch = CHAPTERS[LEVELS[i].ch];
  $('playMain').textContent = started ? 'Continue' : 'Play';
  $('playSub').textContent = started ? `${ch.name} · ${levelLabel(LEVELS[i])}` : 'Start the story';
}
const chapterLevels = (ci) => LEVELS.map((l, i) => i).filter(i => LEVELS[i].ch === ci);
$('levelsBtn').onclick = () => { audio.unlock(); audio.click(); goLevels(); };
$('boatsBtn').onclick = () => { audio.unlock(); audio.click(); goBoats(); };
$('boatsBack').onclick = () => { audio.click(); goTitle(); };

// ── boats ───────────────────────────────────────────────────
function goBoats() { mode = 'boats'; paused = false; toMenuPond(); buildBoats(); show('boats'); }
function buildBoats() {
  const total = totalStars();
  $('boatStars').textContent = `${total}`;
  $('boatGrid').innerHTML = SKINS.map(k => {
    const open = total >= k.stars, sel = save.settings.skin === k.id;
    const stat = sel ? 'Sailing' : open ? (k.note || 'Tap to sail') : `<svg><use href="#i-star"/></svg>${k.stars} to unlock`;
    return `<button class="boat-card ${sel ? 'sel' : ''} ${open ? '' : 'locked'}" data-skin="${k.id}">
      <canvas width="280" height="200"></canvas><div class="bname">${k.name}</div><div class="bstat">${stat}</div></button>`;
  }).join('');
}
function drawBoatPreviews(now) {
  for (const card of document.querySelectorAll('.boat-card')) {
    const cv = card.querySelector('canvas'), c = cv.getContext('2d'), id = card.dataset.skin;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, '#86eadf'); g.addColorStop(1, '#22b3c8');
    c.fillStyle = g; c.fillRect(0, 0, 280, 200);
    const r = (now * 40) % 60;
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
    for (const rr of [r + 40, r + 100]) { c.globalAlpha = Math.max(0, 1 - rr / 160); c.beginPath(); c.arc(140, 100, rr, 0, 7); c.stroke(); }
    c.globalAlpha = 1;
    c.translate(140, 100 + Math.sin(now * 2 + id.length) * 3); c.rotate(-0.35 + Math.sin(now * 1.3 + id.length) * 0.05); c.scale(1.45, 1.45);
    drawSkin(c, id, now, false);
    drawPipTop(c, now);
  }
}
$('boatGrid').addEventListener('click', (e) => {
  const card = e.target.closest('.boat-card'); if (!card) return;
  const k = SKINS.find(s => s.id === card.dataset.skin);
  if (totalStars() < k.stars) { audio.bump(80); toast(`Earn ${k.stars - totalStars()} more stars to unlock the ${k.name}`, 2200); return; }
  save.settings.skin = k.id; R.skin = k.id; persist();
  audio.drop(0, 0.8); haptic('LIGHT'); buildBoats();
});
$('levelsBack').onclick = () => { audio.click(); goTitle(); };
$('pauseBtn').onclick = () => openPause();
$('restartBtn').onclick = (e) => { audio.click(); if (mode === 'play' || mode === 'won') restart(e.currentTarget); };
$('pResume').onclick = () => closePause();
$('pRestart').onclick = (e) => { audio.click(); modal('pause', false); paused = false; restart(e.currentTarget); };
$('pLevels').onclick = (e) => { audio.click(); modal('pause', false); const [x, y] = centerOf(e.currentTarget); wipe(x, y, goLevels); };
$('cReplay').onclick = (e) => { audio.click(); modal('complete', false); restart(e.currentTarget); };
$('cLevels').onclick = (e) => { audio.click(); modal('complete', false); const [x, y] = centerOf(e.currentTarget); wipe(x, y, goLevels); };
$('cNext').onclick = (e) => {
  audio.click(); modal('complete', false);
  const [x, y] = centerOf(e.currentTarget);
  if (li + 1 < LEVELS.length) wipe(x, y, () => startLevel(li + 1));
  else wipe(x, y, () => { goLevels(); toast('Pip made it home. Thank you for sailing with him', 3400); });
};
$('titleSettings').onclick = () => { audio.unlock(); audio.click(); buildToggles(); modal('settings', true); };
$('settingsClose').onclick = () => { audio.click(); modal('settings', false); };
$('resetBtn').onclick = () => { audio.click(); modal('settings', false); modal('confirm', true); };
$('storyBtn').onclick = () => { audio.unlock(); audio.click(); modal('settings', false); openStory(false); };

// ── the opening story ───────────────────────────────────────
// First launch: the story plays after the splash (with a Begin card so sound can start), then sails
// straight into level 1. From Settings it can be watched again and returns to where you were.
function openStory(firstTime) {
  playStory({
    audio, gate: firstTime, film: qs.get('film') || 'first', // ?film= is a dev shortcut
    onDone: () => {
      if (firstTime) { save.storySeen = true; persist(); startLevel(0); }
    },
  });
}
$('confirmNo').onclick = () => { audio.click(); modal('confirm', false); };
$('confirmYes').onclick = () => {
  save.best = {}; save.seen = {}; persist();
  modal('confirm', false); toast('Progress reset');
};

function openPause() {
  if (mode !== 'play') return;
  audio.click(); paused = true;
  $('pName').textContent = L.land ? L.name : `${L.num} · ${L.name}`;
  $('pGoal').innerHTML = L.land
    ? `${questOf(L)}<br><br>Tap the ground to walk, tap a monster to throw a pebble. Lose no hearts for three stars.`
    : `${CHAPTERS[L.ch].blurb}<br><br>Three stars in ${L.par + 1} ${L.par + 1 === 1 ? 'tap' : 'taps'} or fewer.`;
  buildToggles(); modal('pause', true);
}
function closePause() { audio.click(); modal('pause', false); paused = false; last = performance.now(); }

const TOGGLES = [['music', 'Music'], ['sfx', 'Sound'], ['haptics', 'Vibration']];
function buildToggles() {
  for (const box of document.querySelectorAll('[data-toggles]')) {
    box.innerHTML = TOGGLES.map(([k, label]) => `<button class="toggle ${save.settings[k] ? 'on' : ''}" data-k="${k}"><span>${label}</span><span class="switch"></span></button>`).join('');
  }
  for (const box of document.querySelectorAll('[data-tracks]')) {
    box.innerHTML = Object.entries(TRACKS).map(([id, t]) => `<button class="track ${save.settings.track === id ? 'on' : ''}" data-track="${id}">${t.name}</button>`).join('');
  }
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('.track'); if (!t) return;
  save.settings.track = t.dataset.track; persist();
  audio.unlock(); audio.setTrack(save.settings.track);
  if (!save.settings.music) { save.settings.music = true; persist(); audio.setMusic(true); }
  buildToggles(); audio.click();
});
document.addEventListener('click', (e) => {
  const t = e.target.closest('.toggle'); if (!t) return;
  const k = t.dataset.k; save.settings[k] = !save.settings[k]; persist();
  if (k === 'music') audio.setMusic(save.settings.music);
  if (k === 'sfx') audio.setSfx(save.settings.sfx);
  if (k === 'haptics' && save.settings.haptics) haptic('MEDIUM');
  buildToggles(); audio.click();
});

// ── system: back button, background, resize ────────────────
function back() {
  if (briefOpen) { closeBrief(); return openPause(); }
  if ($('confirm').classList.contains('on')) return modal('confirm', false);
  if ($('settings').classList.contains('on')) return modal('settings', false);
  if ($('pause').classList.contains('on')) return closePause();
  if ($('complete').classList.contains('on')) return $('cLevels').click();
  if (mode === 'play') return openPause();
  if (mode === 'levels' || mode === 'boats') return goTitle();
  if (mode === 'title' && App) App.exitApp();
}
if (App) {
  App.addListener('backButton', back);
  App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) { audio.resume(); last = performance.now(); }
    else { audio.suspend(); if (mode === 'play' && !paused) openPause(); }
  });
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') back(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { audio.suspend(); if (mode === 'play' && !paused) openPause(); }
  else { audio.resume(); last = performance.now(); }
});
addEventListener('resize', () => R.resize());

// ── loop ────────────────────────────────────────────────────
function angLerp(a, b, t) { let d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * t; }
const ease = (t) => 1 - Math.pow(1 - Math.min(1, t), 3);

function frame(t) {
  requestAnimationFrame(frame); // schedule first, so one bad frame can never stop the game
  if (R.cv.width < 2 && innerWidth > 1) R.resize(); // the window got its real size after we started
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (!paused) {
    gt += dt;
    if (mode === 'play' || mode === 'title' || mode === 'levels' || mode === 'boats') {
      acc += dt;
      while (acc >= DT) { if (L.land) landStep(S, L, DT); else step(S, L); handleEvents(); acc -= DT; }
    }
    // gentle self-driving boat on the menu pond
    if ((mode === 'title' || mode === 'levels' || mode === 'boats') && gt > nextAuto) {
      const b = S.boat, toC = Math.atan2(870 - b.y, 450 - b.x);
      const ang = toC + (Math.random() - 0.5) * 2.2, dist = 170 + Math.random() * 120;
      const x = b.x - Math.cos(ang) * dist, y = b.y - Math.sin(ang) * dist;
      if (inPond(x, y, 10)) { tap(S, x, y); R.addRipple(x, y, gt); if (mode === 'title') audio.drop((x - 450) / 450, 0.35); }
      nextAuto = gt + 3 + Math.random() * 2.5;
    }
  }
  if (L.land) {
    const lo = {};
    if (endAnim && !endAnim.fail) { // Pip hops back into the boat
      const k = ease((gt - endAnim.t0) / 0.9), d = boatSpot(L.land);
      S.pip.x = endAnim.x0 + (d.x - endAnim.x0) * k; S.pip.y = endAnim.y0 + (d.y - 10 - endAnim.y0) * k; S.pip.moving = k < 1;
      lo.pipScale = 1 - k * 0.45; if (k >= 1) lo.hidePip = true;
    } else if (endAnim && endAnim.fail) lo.pipScale = Math.max(0.2, 1 - (gt - endAnim.t0) * 0.6);
    drawLand(R, S, L, gt, paused ? 0 : dt, lo);
    return;
  }
  const opts = { hint };
  if (endAnim && !endAnim.fail) {
    const k = ease((gt - endAnim.t0) / 0.9), d = L.dock, b = S.boat;
    b.x = endAnim.x0 + (d.gx - d.ux * 8 - endAnim.x0) * k; b.y = endAnim.y0 + (d.gy - d.uy * 8 - endAnim.y0) * k;
    b.a = angLerp(endAnim.a0, d.a, k); b.vx = b.vy = 0;
  } else if (endAnim && endAnim.fail) {
    const k = Math.min(1, (gt - endAnim.t0) / 1.1), b = S.boat;
    b.x = endAnim.x0 + (endAnim.cx - endAnim.x0) * ease(k); b.y = endAnim.y0 + (endAnim.cy - endAnim.y0) * ease(k);
    if (endAnim.koi) { opts.boatScale = 1 - k * 0.35; opts.boatAlpha = 1 - k; opts.boatSpin = Math.sin(k * 9) * 0.5 * (1 - k) + k * 1.2; }
    else { opts.boatScale = 1 - k * 0.75; opts.boatAlpha = 1 - k * 0.85; opts.boatSpin = k * k * 12; }
  }
  R.draw(S, gt, paused ? 0 : dt, opts);
  if (mode === 'boats') drawBoatPreviews(gt);
}

// Launch: the native splash (teal + boat mark) cross-fades into the illustrated intro,
// which then dissolves into the live title pond. Tap to skip.
(function intro() {
  const el = $('intro'), img = el.querySelector('img');
  const Splash = native ? registerPlugin('SplashScreen') : null;
  let gone = false;
  const needStory = (!save.storySeen && !bestOf(0)) || qs.has('story');
  const leave = () => {
    if (gone) return; gone = true;
    if (needStory) openStory(true); // sits under the fading splash art
    el.classList.add('out'); setTimeout(() => el.remove(), 1000);
  };
  if (qs.has('level')) { el.remove(); Splash?.hide({ fadeOutDuration: 200 }).catch(() => {}); return; }
  if (qs.has('storyAt')) { el.remove(); openStory(true); return; } // dev: review the story
  const ready = img.decode ? img.decode().catch(() => {}) : Promise.resolve();
  ready.then(() => {
    Splash?.hide({ fadeOutDuration: 350 }).catch(() => {});
    setTimeout(leave, 1500);
  });
  setTimeout(() => Splash?.hide({ fadeOutDuration: 350 }).catch(() => {}), 2500); // safety net
  el.addEventListener('pointerdown', () => { audio.unlock(); leave(); });
})();
if (qs.has('level')) startLevel(Math.max(0, Math.min(LEVELS.length - 1, +qs.get('level') - 1)));
if (qs.has('devwin')) setTimeout(() => { S.taps = L.par; onWin(); }, 600); // dev: preview the win card
else if (!qs.has('level')) { updateTitle(); show('title'); }
requestAnimationFrame(frame);
