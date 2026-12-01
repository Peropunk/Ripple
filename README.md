# Ripple

A pond puzzle voyage for Android. Tap the water: each ripple pushes a paper boat away from where you tapped. Guide Pip, a tiny paper sailor, from pond to pond and land to land until he gets home.

- 145 stops in 17 chapters: 118 pond levels and 27 islands. Chapters: Still Water, Stones, Moonlight (an early, gentle night), Lily Pads, Whirlpools, Breeze, Koi (10 levels), Fishing Net, Archers, Pirate Cove, Streams (10 levels), Tides (7 levels), Golden Hour (mixed challenges at sunset), Fireflies (night), Lighthouse (night), Rapids (hard) and The Storm (hard, rain).
- Lands: after every chapter's ponds, Pip goes ashore on an island (`land` entries in `levels.js`, logic and drawing in `www/js/land.js`). Tap the ground to walk (A* pathfinding around trees, rocks and pools). Tap a monster to throw a pebble. Missions (`mission` on the land): gather (every treasure, and the boss if there is one), hunt (beat every monster), beacons (stand beside each stone brazier until it catches) and survive (hold out for `time` seconds while monsters keep arriving from `spawn`). Then walk back to the boat at the jetty. The longer chapters also have an island halfway through (`mid: true`). Pip has 3 hearts, and the hearts he has left are the stars. Monsters: crabs (patrol, snap when close), slimes (hop after you), beetles (wind up, then charge in a line and get dazed if they hit something), bats (fly over everything), thorn flowers (spit seeds, blocked by trees and rocks). Bosses: the Crab King, the Stone Golem, the Shadow Wolf (lunges) and the Storm Kraken (rings and aimed volleys). Heart berries restore a heart. Night islands are lit only around Pip.
- Pirate Cove: cannons fire straight down a marked lane; mortars lob shells at where the boat was (red target circle). A landing shell sinks a boat inside the circle, and its splash is a strong ripple.
- Streams: a level can be split into stepped ponds by stone ledges (`ledges: [{ y, gap: [x, width] }]`, or `gaps` for several). The upper pond is drawn raised. A ripple only pushes things in the pond you tapped. The only way down is a stream in a gap, which pours one way: the boat can't be pushed back up it. Ledges also stop arrows and cannonballs.
- Tides: `tides: [{ dx, dy, s, period, tier? }]` rocks every boat and lily pad back and forth along (dx, dy). Optionally this only applies on one tier. Drifting streaks show its direction and strength.
- Briefings: a level's story, chapter intro or tip appears in a card before play, with the level frozen until you tap. During play, short notes sit low on the screen, out of the way of incoming attacks.
- 8 boat skins unlocked with stars (Boats screen on the title): Paper, Maple Leaf, Newspaper, Lotus, Origami Crane, Diya (lights up night levels), Rubber Duck, Golden Boat.
- 4 generated soundtracks picked in Settings or Pause: Still Pond, Rain Garden, Lantern Night, Golden Breeze.
- Fishing Net: sail into every silver fish to catch it. The dock stays locked until the net is full.
- Archers: they aim at the boat (red line), lock on, then fire. Rocks, lily pads and islands stop arrows.
- Lighthouse: a rotating beam lights up the dark water on the hardest night levels.
- Koi swim set paths and tip the boat over if they touch it. A tap close to a koi makes it dive out of the way for 2 seconds.
- Up to 3 stars per level, based on taps. Fireflies add a bonus star.
- All sound is generated in code: water drops, chimes and a soft ambient score. There are no audio files.
- No accounts, ads or tracking yet. Progress is saved on the device.

## Story

The game opens with **The First Fold** (`www/js/story.js`), a 50-second hand-animated canvas cartoon shown on first launch. Mira rushes to fold a paper boat and crumples it. Her grandmother, Nani, teaches her to fold slowly, one breath at a time. At the pond, splashing only tips the boat, but one gentle touch sends it gliding to the dock: "Patience moves the water, and the water carries the boat." It leads straight into level 1, can be skipped, and can be replayed from Settings. It has its own score (`www/js/storysound.js`) that follows each scene, and Mira and Nani speak in synthesized babble voices timed to their speech bubbles. Nothing is loaded from files: no video, images or recordings.

Chapters can open with their own short film. **The Stone in the Way** (27 seconds) plays the first time you enter Chapter 2: Mira keeps pushing her boat into a rock until Nani shows her a leaf that simply flows around it, and a top-down sequence teaches tapping beside the boat. **The Light Comes to the Still** (30 seconds) opens Chapter 3: on Mira's first night at the pond she grabs at a firefly and it flees, then sits still with Nani until the fireflies come to her and one gentle drop sends a glowing ripple across the dark water. **A Gentle Nudge** (29 seconds) opens Chapter 4 and introduces Tiku, a frog who sits on a lily pad in the boat's way: shouting scares him off and right back, while a gentle ripple drifts his pad aside and makes him Mira's friend. Each film is an entry in `FILMS` in `story.js` (script, captions, camera, scenes, score) and is mapped to a chapter in `CHAPTER_FILMS` in `main.js`. Every film can be replayed from the **Story** button on its chapter card in Levels.

Dev shortcuts: `?story` forces it to play, `?storyAt=36` starts it at 36 seconds, adding `&storyFreeze` holds that frame, and `&film=stones` picks a different film, and `?level=5&devwin` jumps straight to that level's win card.

## Project layout

| Path | What it is |
| --- | --- |
| `www/` | The game (plain HTML/CSS/JS with no build step). This folder is what ships inside the app. |
| `www/js/sim.js` | Deterministic physics: ripples, drag, collisions, whirlpools, wind, koi. Shared with the solver. |
| `www/js/levels.js` | All level layouts. Edit this to add or change levels. |
| `www/js/par.js` | Generated per-level "par" (fewest taps found by the solver). |
| `www/js/render.js` | Canvas drawing: water, ripples, boat, night lighting. |
| `www/js/audio.js` | Synthesized sound and music (Web Audio). |
| `www/js/main.js` | Screens, input, saving, progression. |
| `www/js/story.js` | The opening cartoon: characters, scenes, timeline, sound cues. |
| `tools/solve.mjs` | Beam-search solver. Proves every level is beatable and sets par. Exact solutions go to `tools/solutions.json`. |
| `tools/verify.mjs` | Replays every stored solution through the physics and checks that each level docks at par. Also checks that every treasure, heart berry and the boat on each land can be walked to. |
| `tools/landbot.mjs` | A bot that plays every land (dodges seeds, throws at anything close) and reports wins and hearts left. Use it to tune monster difficulty. |
| `tools/make_icons.py`, `tools/android_icons.py` | Generate the app icon and adaptive icon. |
| `tools/make_splash.py` | Paints the illustrated launch art (`www/img/splash.jpg` is a copy shown by the game while it starts). |
| `android/` | Native Android project (Capacitor 8, targetSdk 36). |

## Run it in a browser

```powershell
npm run dev
```

Open http://localhost:5173 (the dev server disables caching, so a reload always picks up edits). Dev shortcuts: `?all` unlocks every level, `?level=12` jumps straight into level 12, and `&ff=3` fast-forwards that level by 3 seconds.

## After changing levels

```powershell
npm run solve
```

This solves any new or changed levels (results are cached per level in `tools/solved.json`, keyed by the level's layout and the physics code) and rewrites `www/js/par.js`. Add `--all` to re-solve everything. Three stars means par + 1 taps or fewer, and two stars means par + 3 or fewer. Solve a single level with `node tools/solve.mjs 12`. Run `node tools/verify.mjs` afterwards to replay every solution.

Then copy the web files into the Android project:

```powershell
npx cap sync android
```

## Build for Android

You need **JDK 21** and the Android SDK (already installed at `%LOCALAPPDATA%\Android\Sdk`). The easiest route is Android Studio, which bundles the JDK.

1. `npx cap open android` (or open the `android/` folder in Android Studio).
2. Test on a phone: **Run ▶** with USB debugging on.
3. Make the store bundle: **Build → Generate Signed App Bundle / APK → Android App Bundle**.
   - Create a new upload keystore when asked. **Back it up and keep the passwords safe.** You need the same key for every future update.
   - The output is `android/app/release/app-release.aab`.

Command-line alternative (JDK 21 is installed at `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot`):

```powershell
$env:JAVA_HOME = 'C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot'; cd android; .\gradlew.bat assembleDebug
```

The debug APK lands in `android/app/build/outputs/apk/debug/`.

## Before the first upload

- **Package name**: currently `app.ripplepond.game` (in `capacitor.config.json` and `android/app/build.gradle`). It is permanent once uploaded and must be unique on Google Play, so change it now if you want your own, for example `com.yourname.ripple`.
- **Version**: bump `versionCode` (an integer) and `versionName` in `android/app/build.gradle` for every release.
- **Store graphics**: `assets/play-icon-512.png` is the 512×512 store icon. You still need a 1024×500 feature graphic and at least 2 phone screenshots, which you can take from the running game.
- **Data safety form**: the app collects no data and has no network calls, ads or analytics.
- **Testing requirement**: new personal developer accounts must run a closed test with at least 12 testers opted in for 14 days in a row before applying for production.

## Ideas for later

- A rewarded-ad hint (the solver's solutions are saved in `tools/solutions.json`) and a one-time "Remove ads" purchase
- A daily challenge pond and unlockable boat skins (lotus, leaf, crane, diya)


